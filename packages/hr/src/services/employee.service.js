import {
  prisma, NotFoundError, ForbiddenError, BadRequestError, ConflictError, currentContract,
} from '@boti/core';
import { EMPLOYEE_STATUS } from '../schemas/employee.schema.js';

// Show how many login accounts an employee has (an employee may have several).
const INCLUDE = {
  users: { select: { id: true, email: true, isActive: true, role: true } },
  poste: {
    select: {
      id: true, label: true, family: true,
      unite: { select: { id: true, labelFr: true } },
    },
  },
  // Tous les contrats, pas seulement le courant : c'est la règle des dates qui
  // désigne le courant, et elle vit dans `@boti/core/hr`. Demander à Prisma de
  // filtrer ici, ce serait réécrire la règle une seconde fois, à un endroit où
  // personne ne la testerait.
  contracts: { orderBy: [{ startDate: 'desc' }, { id: 'desc' }] },
  // Les matières qu'il enseigne. Sur la PERSONNE et non sur son poste : un
  // titulaire de primaire en enseigne trois, et un poste n'en porte qu'une.
  unites: {
    include: { unite: { select: { id: true, labelFr: true, colorBg: true } } },
    orderBy: { uniteId: 'asc' },
  },
  _count: { select: { users: true, availability: true } },
};

/**
 * Résoudre le poste choisi : recopier son libellé et en DÉDUIRE le type.
 *
 * Le libellé est recopié pour survivre à la suppression du poste — même montage
 * que `Expense.rubriqueLabel`. Le type est déduit parce que faire saisir les
 * deux, c'est demander deux fois la même chose et accepter qu'elles se
 * contredisent : un « Professeur de SVT » enregistré en type `admin` n'aurait
 * jamais reçu de classe, et personne n'aurait su pourquoi.
 */
async function withPoste(scope, data) {
  if (data.posteId === undefined) return data;
  if (!data.posteId) return { ...data, posteId: null, posteLabel: null };

  const poste = await prisma.poste.findUnique({ where: { id: data.posteId } });
  if (!poste) throw new NotFoundError('Poste introuvable');
  if (poste.schoolId !== scope) {
    throw new ForbiddenError('Le poste appartient à un autre établissement');
  }
  return { ...data, posteLabel: poste.label, type: poste.family };
}

/**
 * Semer les matières depuis le poste, UNE SEULE FOIS.
 *
 * Choisir « Professeur d'arabe » pour quelqu'un qui n'a rien de déclaré lui
 * donne l'arabe : c'est ce qu'on voulait dire en choisissant ce poste. Mais une
 * fois la liste écrite, elle fait foi — sans quoi changer un poste changerait
 * ce qu'un professeur a le droit d'enseigner, alors qu'il enseigne peut-être
 * trois matières que ce poste ne nomme pas.
 */
async function semerMatieres(scope, employee) {
  if (!employee?.posteId || employee.type !== 'teacher') return;
  if ((employee.unites ?? []).length) return;

  const poste = await prisma.poste.findUnique({
    where: { id: employee.posteId },
    select: { uniteId: true },
  });
  if (!poste?.uniteId) return;

  await prisma.employeeUnite.createMany({
    data: [{ schoolId: scope, employeeId: employee.id, uniteId: poste.uniteId }],
    skipDuplicates: true,
  });
}

/**
 * Le contrat courant, désigné pour un client qui n'a pas à refaire la règle, et
 * les matières mises à plat — le client n'a pas à déplier une table de liaison
 * pour afficher trois puces.
 */
function withCurrent(employee) {
  if (!employee) return employee;
  return {
    ...employee,
    currentContract: currentContract(employee.contracts ?? []) ?? null,
    unites: (employee.unites ?? []).map((x) => x.unite),
  };
}

/**
 * Employees are HR records scoped to the active établissement (`scope`).
 * A user account points to its employee (User.employeeId); see the user module.
 * Roles live on the User, never on the employee.
 */
export const employeeService = {
  async list(scope, { status } = {}) {
    const statusFilter = status ? { status } : { status: EMPLOYEE_STATUS.ACTIVE };
    const rows = await prisma.employee.findMany({
      where: { schoolId: scope, ...statusFilter },
      // Le `id` départage : deux homonymes sortiraient sinon dans un ordre
      // arbitraire, différent d'une requête à l'autre.
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
      include: INCLUDE,
    });
    return rows.map(withCurrent);
  },

  async getById(scope, id) {
    const emp = await prisma.employee.findUnique({ where: { id }, include: INCLUDE });
    if (!emp) throw new NotFoundError('Employé introuvable');
    if (emp.schoolId !== scope) {
      throw new ForbiddenError("L'employé appartient à un autre établissement");
    }
    return withCurrent(emp);
  },

  async create(scope, data) {
    const resolved = await withPoste(scope, data);
    const emp = await prisma.employee.create({
      data: { ...resolved, schoolId: scope },
      include: INCLUDE,
    });
    await semerMatieres(scope, emp);
    return withCurrent(await prisma.employee.findUnique({ where: { id: emp.id }, include: INCLUDE }));
  },

  async update(scope, id, data) {
    await this.getById(scope, id);
    const { schoolId, ...rest } = data; // école fixed by scope
    const resolved = await withPoste(scope, rest);
    const emp = await prisma.employee.update({ where: { id }, data: resolved, include: INCLUDE });
    await semerMatieres(scope, emp);
    return withCurrent(await prisma.employee.findUnique({ where: { id }, include: INCLUDE }));
  },

  /**
   * Les matières d'un employé, remplacées EN BLOC.
   *
   * Une seule décision — « voilà ce qu'il enseigne » — comme la semaine de
   * disponibilités. Ajouter et retirer par deux requêtes laisserait une liste à
   * moitié écrite si la seconde échouait, et une liste à moitié écrite se lit
   * comme une liste voulue.
   */
  async setUnites(scope, id, uniteIds) {
    await this.getById(scope, id);

    if (uniteIds.length) {
      const connues = await prisma.unite.findMany({
        where: { id: { in: uniteIds }, schoolId: scope },
        select: { id: true },
      });
      if (connues.length !== new Set(uniteIds).size) {
        throw new NotFoundError("Une des matières est introuvable dans cet établissement");
      }
    }

    await prisma.$transaction([
      prisma.employeeUnite.deleteMany({ where: { schoolId: scope, employeeId: id } }),
      ...(uniteIds.length
        ? [prisma.employeeUnite.createMany({
            data: [...new Set(uniteIds)].map((uniteId) => ({ schoolId: scope, employeeId: id, uniteId })),
          })]
        : []),
    ]);

    return this.getById(scope, id);
  },

  /** Archive an employee (soft, reversible) with a motif. */
  async archive(scope, id, reason) {
    const emp = await this.getById(scope, id);
    if (emp.status === EMPLOYEE_STATUS.ARCHIVED) {
      throw new BadRequestError("L'employé est déjà archivé");
    }
    return withCurrent(await prisma.employee.update({
      where: { id },
      data: { status: EMPLOYEE_STATUS.ARCHIVED, archiveReason: reason ?? null, archivedAt: new Date() },
      include: INCLUDE,
    }));
  },

  /** Restore an archived employee to active. */
  async restore(scope, id) {
    await this.getById(scope, id);
    return withCurrent(await prisma.employee.update({
      where: { id },
      data: { status: EMPLOYEE_STATUS.ACTIVE, archiveReason: null, archivedAt: null },
      include: INCLUDE,
    }));
  },

  /**
   * Hard delete — removes the employee permanently. Reserved for records created
   * by mistake: BLOCKED once the employee has login accounts, whose identity link
   * (User.employeeId) would be SetNull'd, leaving orphaned logins that display by
   * email only. Archive (soft, reversible) is the correct path for real staff.
   * The `reason` is for the audit log.
   *
   * Les contrats et disponibilités partent en cascade : ils n'ont aucun sens
   * sans la personne, contrairement aux comptes de connexion.
   */
  async remove(scope, id, reason) {
    const emp = await this.getById(scope, id);
    const accounts = await prisma.user.count({ where: { employeeId: id } });
    if (accounts > 0) {
      throw new ConflictError(
        `Impossible de supprimer définitivement l'employé : il a ${accounts} compte(s) de connexion liés. ` +
          `Archivez-le plutôt pour conserver l'historique et le lien des comptes.`
      );
    }
    console.info(
      `[employee:delete] ${emp.firstName} ${emp.lastName} (${id}) dans l'école ${scope} — motif : ${reason ?? '—'}`
    );
    await prisma.employee.delete({ where: { id } });
  },
};
