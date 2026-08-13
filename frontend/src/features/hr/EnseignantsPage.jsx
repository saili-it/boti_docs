import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  GraduationCap, Search, ChevronRight, FileSpreadsheet, AlertTriangle, WifiOff, Users, SearchX,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { downloadCsv } from '@/lib/csv';
import { academicYearsResource } from '@/lib/resources';
import { useEnseignants } from './rh.api';

/**
 * La base d'enseignants.
 *
 * Un écran à part de la liste du personnel, et c'est justifié : « quelles
 * classes ? », « quelles matières ? », « combien d'heures ? » n'ont aucun sens
 * pour une secrétaire ou un agent de sortie. Les afficher pour tout le monde
 * donnerait quatre colonnes vides sur cinq lignes.
 *
 * LES CLASSES SONT NOMMÉES, pas comptées. « 4 classes » oblige à ouvrir la
 * fiche pour savoir lesquelles, alors que la question qu'on se pose devant
 * cette liste est justement « qui a le CE1 ? ». Au-delà de trois, on replie —
 * c'est l'écran qui décide, parce que lui seul sait la place dont il dispose.
 *
 * DEUX SIGNAUX QUI NE SE VOIENT NULLE PART AILLEURS : le professeur qui dépasse
 * la règle de classes de l'école, et celui dont le compte n'a jamais servi. Le
 * second explique la moitié des « votre outil ne marche pas » de novembre.
 */

/** Les initiales, faute de photo. Deux lettres suffisent à distinguer une liste. */
const initiales = (e) =>
  `${(e.lastName ?? '?')[0] ?? ''}${(e.firstName ?? '')[0] ?? ''}`.toUpperCase();

/** « 2026-11-03T08:56:00Z » → « 03/11/2026 ». */
const fr = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : null);

export default function EnseignantsPage() {
  const navigate = useNavigate();
  const { data: years } = academicYearsResource.useList();
  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const yearId = academicYearId || currentYear?.id || '';

  const { data, isLoading } = useEnseignants(yearId ? { academicYearId: yearId } : undefined);
  // Stabilisé : sans `useMemo`, le filtre se recalcule à chaque rendu.
  const tous = useMemo(() => data?.teachers ?? [], [data]);
  const plafond = data?.maxClassesPerTeacher ?? null;

  const [q, setQ] = useState('');
  const [filtre, setFiltre] = useState('tous');

  const rows = useMemo(() => {
    const texte = q.trim().toLowerCase();
    return tous.filter((e) => {
      if (filtre === 'sans-classe' && e.classes.length) return false;
      if (filtre === 'surcharge' && !e.depassementClasses) return false;
      if (filtre === 'jamais-connecte' && !e.jamaisConnecte) return false;
      if (!texte) return true;
      // La recherche porte AUSSI sur les classes et les matières : « qui a le
      // CE1 ? » est la question qu'on pose devant cette liste, et chercher
      // seulement dans les noms y répondrait mal.
      return [
        e.lastName, e.firstName, e.email, e.phone, e.posteLabel,
        ...e.classes.map((c) => c.displayName),
        ...e.unitesEnseignees.map((u) => u.labelFr),
        // ET LES SPÉCIALITÉS DÉCLARÉES. « Qui peut prendre l'arabe ? » est la
        // question qu'on pose AVANT d'affecter — donc précisément quand
        // `unitesEnseignees` est encore vide. Chercher seulement dans
        // l'enseigné répondrait « personne » au moment où la réponse compte.
        ...(e.unites ?? []).map((u) => u.labelFr),
      ].filter(Boolean).join(' ').toLowerCase().includes(texte);
    });
  }, [tous, q, filtre]);

  const sansClasse = tous.filter((e) => !e.classes.length).length;
  const surcharges = tous.filter((e) => e.depassementClasses).length;
  const jamais = tous.filter((e) => e.jamaisConnecte).length;

  const exporter = () =>
    downloadCsv(
      'enseignants.csv',
      ['Nom', 'Prénom', 'Email', 'GSM', 'Poste', 'Contrat', 'Heures', 'Classes', 'Matières'],
      rows.map((e) => [
        e.lastName, e.firstName, e.email ?? '', e.phone ?? '', e.posteLabel ?? '',
        e.contractKind ?? '', e.heuresAffectees,
        e.classes.map((c) => c.displayName).join(' / '),
        e.unitesEnseignees.map((u) => u.labelFr).join(' / '),
      ])
    );

  return (
    <div className="space-y-4">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <GraduationCap className="h-4 w-4" /> Ressources humaines
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                Base d'enseignants
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                <strong className="text-base tabular-nums">{tous.length}</strong> enseignant
                {tous.length > 1 ? 's' : ''}
                {rows.length !== tous.length && (
                  <> · <span className="tabular-nums">{rows.length}</span> affiché
                    {rows.length > 1 ? 's' : ''} par le filtre</>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* L'année dans l'en-tête : elle commande les classes et les heures
                  de toute la liste, ce n'est pas un réglage secondaire. */}
              <select
                value={yearId}
                onChange={(e) => setAcademicYearId(e.target.value)}
                className="rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-semibold outline-none transition hover:bg-white/25 [&>option]:text-foreground"
              >
                {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
              </select>
              <button
                type="button"
                onClick={exporter}
                disabled={!rows.length}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25 disabled:opacity-50"
              >
                <FileSpreadsheet className="h-4 w-4" /> Excel
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Les trois questions qu'on vient poser à cette liste, en un clic. Les
          filtres d'alerte ne s'affichent que s'ils ont matière à exister :
          proposer « sans classe (0) » ferait chercher un problème inexistant. */}
      <div className="flex flex-wrap items-center gap-2">
        <Filtre actif={filtre === 'tous'} onClick={() => setFiltre('tous')} icone={Users}>
          Tous ({tous.length})
        </Filtre>
        {sansClasse > 0 && (
          <Filtre actif={filtre === 'sans-classe'} onClick={() => setFiltre('sans-classe')} ton="amber" icone={AlertTriangle}>
            Sans classe ({sansClasse})
          </Filtre>
        )}
        {surcharges > 0 && (
          <Filtre actif={filtre === 'surcharge'} onClick={() => setFiltre('surcharge')} ton="amber" icone={AlertTriangle}>
            Au-delà de {plafond} classes ({surcharges})
          </Filtre>
        )}
        {jamais > 0 && (
          <Filtre actif={filtre === 'jamais-connecte'} onClick={() => setFiltre('jamais-connecte')} ton="amber" icone={WifiOff}>
            Jamais connecté ({jamais})
          </Filtre>
        )}

        <div className="relative ml-auto min-w-56">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-11 pl-9"
            placeholder="Nom, classe, matière…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="overflow-x-auto p-0">
          {isLoading ? (
            <div className="space-y-2 p-3">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-2xl bg-muted/60" />
              ))}
            </div>
          ) : !rows.length ? (
            <div className="flex flex-col items-center gap-2.5 px-6 py-16 text-center">
              {tous.length ? (
                <>
                  <SearchX className="h-10 w-10 opacity-40" />
                  <p className="text-base font-semibold">Aucun enseignant ne correspond</p>
                  <p className="max-w-lg text-sm text-muted-foreground">
                    La recherche porte sur le nom, la classe et la matière ; le filtre actif
                    restreint encore la liste. Repassez sur « Tous » pour retrouver les{' '}
                    {tous.length} enseignants.
                  </p>
                </>
              ) : (
                <>
                  <GraduationCap className="h-10 w-10 opacity-40" />
                  <p className="text-base font-semibold">Aucun enseignant dans l'établissement</p>
                  <p className="max-w-lg text-sm text-muted-foreground">
                    Cette liste ne montre que les employés dont le poste est de nature
                    « Enseignant » — c'est cette nature, et elle seule, qui rend affectable à une
                    classe. Créez-les depuis Employés.
                  </p>
                </>
              )}
            </div>
          ) : (
            <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="[&>th]:border-b [&>th]:bg-muted/40 [&>th]:px-3 [&>th]:py-2.5 [&>th]:text-left [&>th]:text-[11px] [&>th]:font-bold [&>th]:uppercase [&>th]:tracking-wide [&>th]:text-muted-foreground">
                  <th>Enseignant</th>
                  <th className="w-[130px]">GSM</th>
                  <th className="w-[230px]">Classes</th>
                  <th className="w-[230px]">Matières</th>
                  <th className="w-[90px] text-right">Heures</th>
                  <th className="w-[60px]" />
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr
                    key={e.id}
                    onClick={() => navigate(`/rh/enseignants/${e.id}`)}
                    className="group cursor-pointer border-b transition-colors last:border-0 hover:bg-primary/5"
                  >
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="relative shrink-0">
                          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                            {initiales(e)}
                          </span>
                          {/* La pastille dit si le COMPTE sert, pas si la
                              personne est là : verte s'il s'est connecté,
                              ambre s'il ne l'a jamais fait, grise s'il n'a
                              aucun compte. */}
                          <span
                            className={cn(
                              'absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-card',
                              !e.comptes ? 'bg-muted-foreground/40'
                                : e.jamaisConnecte ? 'bg-amber-500' : 'bg-emerald-600'
                            )}
                            title={!e.comptes
                              ? 'Aucun compte de connexion'
                              : e.derniereConnexion
                                ? `Dernière connexion le ${fr(e.derniereConnexion)}`
                                : 'Compte jamais utilisé'}
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold leading-tight">
                            {e.lastName} {e.firstName}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {e.email || e.posteLabel || '—'}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-2.5 tabular-nums text-muted-foreground">
                      {e.phone || '—'}
                    </td>

                    <td className="px-3 py-2.5">
                      <Puces
                        items={e.classes.map((c) => ({ id: c.id, label: c.displayName }))}
                        vide="Aucune classe"
                        alerte={e.depassementClasses}
                      />
                    </td>

                    {/* DEUX NOTIONS, UN SEUL MOT — d'où le piège.
                        « Matières » sur la fiche employé, c'est ce que la
                        personne PEUT enseigner : sa spécialité, qu'on saisit une
                        fois. Ici, c'est ce qu'elle enseigne RÉELLEMENT cette
                        année, déduit de ses affectations à des classes.
                        N'afficher que la seconde faisait lire « — » à qui venait
                        de renseigner la première, et croire à une saisie perdue.
                        On montre donc la spécialité en repli, en le disant. */}
                    <td className="px-3 py-2.5">
                      {e.unitesEnseignees.length ? (
                        <Puces
                          items={e.unitesEnseignees.map((u) => ({ id: u.id, label: u.labelFr, couleur: u.colorBg }))}
                          vide="—"
                        />
                      ) : e.unites?.length ? (
                        <span className="flex flex-col gap-1">
                          <Puces
                            items={e.unites.map((u) => ({ id: u.id, label: u.labelFr, couleur: u.colorBg }))}
                            vide="—"
                            pale
                          />
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                            spécialité — pas encore affectée
                          </span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>

                    <td className="px-3 py-2.5 text-right">
                      <span className="font-semibold tabular-nums">{e.heuresAffectees} h</span>
                      {e.contractWeeklyHours != null && (
                        <span className="block text-[11px] text-muted-foreground tabular-nums">
                          / {e.contractWeeklyHours} h
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-2.5 text-right">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Les puces d'une cellule.
 *
 * Repliées au-delà de trois : quatre classes tiennent, huit débordent et
 * poussent la ligne à trois hauteurs. Le « +N » porte la liste complète en
 * infobulle, donc rien n'est perdu.
 */
/**
 * `pale` : la même puce, en retrait.
 *
 * Elle sert à montrer une SPÉCIALITÉ là où on attend un ENSEIGNEMENT. Sans
 * différence visuelle, on lirait la spécialité comme une affectation, et le
 * tableau annoncerait un service qui n'existe pas — l'inverse exact de ce
 * qu'on cherchait à corriger.
 */
function Puces({ items, vide, alerte, pale }) {
  if (!items.length) {
    return <span className={cn('text-xs', alerte ? 'text-amber-700' : 'text-muted-foreground')}>{vide}</span>;
  }
  const visibles = items.slice(0, 3);
  const cachees = items.slice(3);

  return (
    <div className="flex flex-wrap items-center gap-1">
      {visibles.map((it) => (
        <span
          key={it.id}
          className={cn(
            'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
            pale && 'border-dashed opacity-70'
          )}
          style={it.couleur
            ? { borderColor: it.couleur, color: it.couleur }
            : { borderColor: 'hsl(var(--border))' }}
        >
          {it.label}
        </span>
      ))}
      {!!cachees.length && (
        <span
          className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
          title={cachees.map((c) => c.label).join(', ')}
        >
          +{cachees.length}
        </span>
      )}
      {alerte && <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />}
    </div>
  );
}

/**
 * Un filtre.
 *
 * Actif, il prend un APLAT PLEIN — celui de sa propre couleur d'alerte quand il
 * en a une. Une bordure épaissie ne suffit pas : on doit voir en diagonale que
 * la liste affichée n'est pas la liste entière.
 */
function Filtre({ actif, onClick, ton, icone: Icone, children }) {
  const amber = ton === 'amber';
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition',
        actif
          ? amber
            ? 'border-transparent bg-amber-500 text-white shadow-sm'
            : 'border-transparent bg-primary text-primary-foreground shadow-sm'
          : amber
            ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
            : 'border-border bg-card hover:bg-muted/60'
      )}
    >
      {Icone && <Icone className="h-3.5 w-3.5" />}
      {children}
    </button>
  );
}
