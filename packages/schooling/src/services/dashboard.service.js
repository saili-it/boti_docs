import { prisma } from '@boti/core';
import { perimetreVide } from '@boti/core/perimetre';
import { filtreClasse, filtreClassId } from './perimetre.service.js';
import { appelService } from './appel.service.js';

/** Short FR month labels for the revenue chart (index 0 = Jan). */
const MONTHS_FR = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

/**
 * Le tableau de bord.
 *
 * ------------------------------------------------------------------------
 * IL NE MONTRE QUE CE QUE LA PERSONNE A LE DROIT DE VOIR — ET RIEN DE PLUS.
 * ------------------------------------------------------------------------
 *
 * C'est la page d'accueil de tout le monde, donc l'endroit où une donnée fuit
 * le plus discrètement : personne ne pense à vérifier les droits d'un chiffre.
 * L'argent était déjà gardé ; les effectifs, les employés et les inscriptions
 * ne l'étaient pas. Un enseignant y lisait le nombre d'employés de
 * l'établissement sans détenir `employee:read`, et le compte des inscriptions
 * en attente sans `enrollment:read`.
 *
 * DEUX FILTRES, et il faut les deux :
 *
 *   la PERMISSION  → le bloc existe-t-il pour cette personne ?
 *   le PÉRIMÈTRE   → sur quelles classes porte-t-il ?
 *
 * Un bloc interdit vaut `null`, jamais zéro. « 0 employé » est un mensonge :
 * l'école en a douze, et l'écran affirmerait le contraire. `null` dit « pas
 * pour vous », et la tuile disparaît au lieu de mentir.
 */
export const dashboardService = {
  async overview(scope, { permissions = [], perimetre } = {}) {
    const peut = (p) => permissions.includes('*') || permissions.includes(p);
    const tout = perimetre?.toutes !== false;

    const currentYear = await prisma.academicYear.findFirst({
      where: { schoolId: scope, isCurrent: true },
      select: { id: true, label: true, startDate: true },
    });
    const yearId = currentYear?.id;

    // Le périmètre porte sur les CLASSES ; les élèves suivent la leur. Un
    // périmètre vide ne rend aucun élève — pas tous, ce qui serait le défaut
    // « échoue ouvert » que le module de périmètre existe pour empêcher.
    const vide = perimetreVide(perimetre ?? { toutes: true });
    const filtreEleves = tout
      ? {}
      : { enrollments: { some: filtreClassId(perimetre) } };

    const [studentsActive, male, female, classesActive] = vide
      ? [0, 0, 0, 0]
      : await Promise.all([
        prisma.student.count({ where: { schoolId: scope, status: 'active', ...filtreEleves } }),
        prisma.student.count({ where: { schoolId: scope, status: 'active', gender: 'M', ...filtreEleves } }),
        prisma.student.count({ where: { schoolId: scope, status: 'active', gender: 'F', ...filtreEleves } }),
        // A Class has no `status` column — it exists for an année or it does
        // not, and filtering on one made Prisma reject the query.
        prisma.class.count({
          where: {
            schoolId: scope,
            ...(yearId ? { academicYearId: yearId } : {}),
            ...filtreClasse(perimetre ?? { toutes: true }),
          },
        }),
      ]);

    // Les employés : leur nombre appartient aux RH, pas à l'accueil.
    const employeesActive = peut('employee:read')
      ? await prisma.employee.count({ where: { schoolId: scope, status: 'active' } })
      : null;

    // Les inscriptions : le travail du secrétariat. Un enseignant n'a pas à
    // savoir combien de dossiers attendent une validation.
    const [inscriptionsPending, enrollmentsThisYear, recents] = peut('enrollment:read')
      ? await Promise.all([
        prisma.inscription.count({ where: { schoolId: scope, status: 'pending_validation' } }),
        yearId
          ? prisma.enrollment.count({ where: { student: { schoolId: scope }, academicYearId: yearId } })
          : Promise.resolve(0),
        recentInscriptions(scope),
      ])
      : [null, null, null];

    const noGender = Math.max(studentsActive - male - female, 0);

    return {
      year: currentYear ?? null,
      // `perimetre` accompagne la réponse : l'écran doit pouvoir dire « vos
      // classes » plutôt que « les classes », sinon un enseignant lit les
      // chiffres de l'école là où ce sont les siens.
      perimetre: { toutes: tout, vide },
      counts: {
        students: studentsActive,
        classes: classesActive,
        employees: employeesActive,
        inscriptionsPending,
        enrollmentsThisYear,
      },
      gender: { male, female, unknown: noGender },
      revenue: peut('finance:read')
        ? await monthlyRevenue(scope, currentYear?.startDate)
        : null,
      recentInscriptions: recents,
      // L'appel du jour : pour un enseignant, c'est la seule chose du tableau
      // de bord sur laquelle il peut AGIR maintenant.
      appel: peut('attendance:read') && yearId
        ? await appelDuJour(scope, yearId, perimetre)
        : null,
    };
  },
};

/**
 * Ce qu'il reste à appeler aujourd'hui.
 *
 * Réutilise le service d'appel plutôt que de recompter : lui seul sait ce que
 * le calendrier ferme et ce que le périmètre laisse passer, et un second
 * comptage finirait par annoncer un chiffre que l'écran d'appel contredit.
 */
async function appelDuJour(scope, academicYearId, perimetre) {
  const date = new Date().toISOString().slice(0, 10);
  try {
    const { seances } = await appelService.seancesDuJour(
      scope, { date, academicYearId }, perimetre ?? { toutes: true, classIds: [] }
    );
    const dues = seances.filter((s) => !s.refus?.length);
    return {
      date,
      dues: dues.length,
      faites: dues.filter((s) => s.faite).length,
      restantes: dues.filter((s) => !s.faite).length,
    };
  } catch {
    // Le tableau de bord ne tombe pas parce qu'une brique annexe a échoué :
    // la page d'accueil doit s'ouvrir même un jour où le calendrier bafouille.
    return null;
  }
}

/**
 * Revenue per month over the 12 months starting at the academic year's start
 * (falls back to the trailing 12 calendar months). Sums Payment.amount by the
 * month the money was actually received (paidAt).
 */
async function monthlyRevenue(scope, yearStart) {
  const start = startOfMonth(yearStart ? new Date(yearStart) : monthsAgo(11));
  const end = addMonths(start, 12);

  // Un paiement ne porte pas l'établissement : il le tient de sa FACTURE.
  const payments = await prisma.payment.findMany({
    where: { facture: { schoolId: scope }, paidAt: { gte: start, lt: end } },
    select: { amount: true, paidAt: true },
  });

  // 12 buckets aligned to the window.
  const buckets = Array.from({ length: 12 }, (_, i) => {
    const d = addMonths(start, i);
    return { key: MONTHS_FR[d.getMonth()], total: 0 };
  });
  for (const p of payments) {
    const idx = monthDiff(start, new Date(p.paidAt));
    if (idx >= 0 && idx < 12) buckets[idx].total += p.amount;
  }
  return buckets;
}

async function recentInscriptions(scope) {
  const rows = await prisma.inscription.findMany({
    where: { schoolId: scope },
    // Départage par `id` : deux inscriptions créées dans la même seconde
    // changeraient d'ordre d'un rafraîchissement à l'autre.
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 6,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      type: true,
      status: true,
      createdAt: true,
      level: { select: { labelFr: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    name: `${r.lastName ?? ''} ${r.firstName ?? ''}`.trim() || '—',
    level: r.level?.labelFr ?? null,
    type: r.type,
    status: r.status,
    createdAt: r.createdAt,
  }));
}

// --- date helpers (UTC-agnostic, local month boundaries) ---
function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function addMonths(d, n) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}
function monthsAgo(n) {
  return addMonths(startOfMonth(new Date()), -n);
}
function monthDiff(from, to) {
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
}
