import { useMemo, useState } from 'react';
import {
  UserCheck, Star, Trash2, AlertTriangle, Check, Info, Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource } from '@/lib/resources';
import { Input } from '@/components/ui/input';
import {
  useAffectationClasse, useAffectationApercu, useCandidats,
  useAssign, useUnassign, useSetTitulaire,
  useRegleAffectation, useSetRegleAffectation,
} from './affectation-prof.api';

/**
 * L'affectation des professeurs aux classes.
 *
 * L'écran ne part PAS d'une liste vide où l'on ajoute des lignes : il part de
 * la MAQUETTE. « Le CE1 doit 8 h d'arabe » est une ligne à pourvoir, et le
 * professeur la remplit. C'est ce qui permet d'écrire « il manque un
 * professeur de français au CE1 RED » — une liste d'affectations, seule, ne
 * peut jamais dire ce qui manque.
 *
 * LE VOLUME HORAIRE N'EST JAMAIS SAISI : il vient de la maquette. Le service
 * d'un professeur est la somme des unités qu'on lui confie, et ne peut donc
 * pas diverger de la répartition officielle.
 *
 * Deux plafonds cohabitent, et ils ne disent pas la même chose : les HEURES du
 * contrat, et le NOMBRE DE CLASSES que l'école tolère. Un professeur peut tenir
 * ses heures et se retrouver éparpillé sur cinq classes — c'est le second qui
 * use une équipe, et c'est pour ça qu'il apparaît au moment de choisir, dans la
 * liste elle-même, et pas seulement en récapitulatif.
 *
 * Les deux sont SIGNALÉS, jamais bloquants : une école affecte d'abord et
 * négocie ensuite, et le jour où un professeur part en cours d'année il faut
 * pouvoir confier sa classe à quelqu'un qui a déjà son compte.
 *
 * LA LISTE EST FILTRÉE PAR SPÉCIALITÉ : pour les mathématiques, on ne propose
 * que les professeurs de mathématiques. Deux règles précisent ce que « que »
 * veut dire, et elles comptent :
 *
 *  1. Un professeur qui n'a DÉCLARÉ aucune matière reste proposé partout. On
 *     ne sait pas qu'il n'enseigne pas les mathématiques, et le masquer le
 *     rendrait inaffectable — une école remplit ses classes avant ses fiches.
 *
 *     La liste vient de la PERSONNE (« Matières enseignées », sur sa fiche) et
 *     non de son poste : un titulaire de primaire enseigne l'arabe, les
 *     mathématiques et l'activité scientifique, et un poste n'en nomme qu'une.
 *     Le poste sème la première, puis la fiche fait foi.
 *
 *  2. Le professeur DÉJÀ affecté reste toujours dans la liste, même hors
 *     spécialité. Sans ça, une affectation existante s'afficherait vide et le
 *     premier enregistrement l'effacerait sans que personne l'ait demandé.
 *
 * Et « Tous les professeurs » lève le filtre : une école manque de monde et
 * confie régulièrement une unité à quelqu'un dont ce n'est pas le métier.
 */

/**
 * La règle de l'école : combien de classes au plus par professeur.
 *
 * Réglée ICI, sur l'écran où elle sert, et non dans un paramétrage lointain :
 * c'est en affectant qu'on se dit « en fait chez nous c'est trois maximum », et
 * une école qui doit chercher où le saisir ne le saisira pas.
 *
 * Vide = pas de règle. Toutes les écoles n'en ont pas, et un plafond par défaut
 * ferait clignoter des avertissements chez celles qui n'ont rien demandé.
 */
function ReglePlafond({ canWrite }) {
  const { data } = useRegleAffectation();
  const save = useSetRegleAffectation();
  const [value, setValue] = useState(null);

  const courant = data?.maxClassesPerTeacher ?? null;
  const affiche = value ?? (courant == null ? '' : String(courant));
  const dirty = value != null && (value === '' ? courant != null : Number(value) !== courant);

  const submit = () =>
    save.mutate(
      { maxClassesPerTeacher: affiche === '' ? null : Number(affiche) },
      {
        onSuccess: () => { toast.success('Règle enregistrée'); setValue(null); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-2.5 py-2">
      <span className="flex-1 text-xs text-muted-foreground">Maximum de classes par professeur</span>
      <Input
        type="number"
        min="1"
        max="20"
        placeholder="—"
        className="h-8 w-16 text-center tabular-nums"
        value={affiche}
        disabled={!canWrite}
        onChange={(e) => setValue(e.target.value)}
      />
      {canWrite && dirty && (
        <Button size="sm" className="h-8" onClick={submit} disabled={save.isPending}>
          OK
        </Button>
      )}
    </div>
  );
}

export default function AffectationProfPage() {
  const canWrite = useAuthStore((s) => s.can('teaching:write'));
  const { data: years } = academicYearsResource.useList();
  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const yearId = academicYearId || currentYear?.id || '';

  const { data: apercu } = useAffectationApercu(yearId ? { academicYearId: yearId } : undefined);
  const classes = apercu?.classes ?? [];

  const [classId, setClassId] = useState('');
  const active = classes.find((c) => c.id === classId) ?? classes[0];

  const { data, isLoading } = useAffectationClasse(
    active && yearId ? { classId: active.id, academicYearId: yearId } : undefined
  );
  const { data: candidatsData } = useCandidats(yearId ? { academicYearId: yearId } : undefined);

  const assign = useAssign();
  const unassign = useUnassign();
  const setTitulaire = useSetTitulaire();

  const candidats = candidatsData?.candidates ?? [];
  // Le filtre est posé par défaut : c'est la règle demandée. Le lever est un
  // geste explicite, pas un oubli.
  const [tousVisibles, setTousVisibles] = useState(false);
  const plafond = candidatsData?.maxClassesPerTeacher ?? null;
  const nomDe = (e) => (e ? `${e.lastName} ${e.firstName}` : '—');

  /**
   * Les professeurs proposables pour une unité.
   *
   * Masqués : ceux dont le poste porte une AUTRE unité — les seuls dont on
   * sache qu'ils enseignent autre chose. Gardés : les spécialistes, ceux sans
   * unité déclarée, et celui qui est déjà affecté ici.
   */
  const proposables = (uniteId, dejaLa) => {
    if (tousVisibles) return candidats;
    return candidats.filter((c) => {
      if (c.id === dejaLa) return true;
      const siennes = c.unites ?? [];
      // Rien de déclaré = spécialité inconnue = proposé partout.
      return !siennes.length || siennes.some((u) => u.id === uniteId);
    });
  };
  const masques = (uniteId, dejaLa) =>
    candidats.length - proposables(uniteId, dejaLa).length;

  const affecter = (uniteId, employeeId) => {
    if (!employeeId) return;
    assign.mutate(
      { classId: active.id, uniteId, employeeId, academicYearId: yearId },
      {
        onSuccess: () => toast.success('Professeur affecté'),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );
  };

  const retirer = (id) =>
    unassign.mutate(id, {
      onSuccess: () => toast.success('Affectation retirée'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  const designer = (employeeId) =>
    setTitulaire.mutate(
      { classId: active.id, employeeId, academicYearId: yearId },
      {
        onSuccess: () => toast.success(employeeId ? 'Titulaire désigné' : 'Titulaire retiré'),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <UserCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Affectation des professeurs</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Qui enseigne quoi, à quelle classe. Les heures viennent de la maquette.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Année scolaire</Label>
            <Select className="w-auto min-w-32" value={yearId}
              onChange={(e) => setAcademicYearId(e.target.value)}>
              {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Classe</Label>
            <Select className="w-auto min-w-36" value={active?.id ?? ''}
              onChange={(e) => setClassId(e.target.value)}>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
            </Select>
          </div>
        </div>
      </div>

      {!classes.length ? (
        <Card>
          <CardContent className="space-y-2 py-10 text-center text-sm text-muted-foreground">
            <p>Aucune classe pour cette année scolaire.</p>
            <a href="/class-generation" className="inline-block text-primary underline">
              Générer les classes
            </a>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          {/* ------------------------------------------------- la classe */}
          <div className="space-y-3">
            {data?.maquetteVide && (
              <Card className="border-amber-300 bg-amber-50">
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-amber-900">
                  <span>
                    Le niveau <strong>{data.class.level?.labelFr}</strong> n'a pas de maquette
                    horaire. Il n'y a donc rien à pourvoir — cet écran part de ce que la maquette
                    exige.
                  </span>
                  <a
                    href="/settings/maquette"
                    className="whitespace-nowrap rounded-full border border-amber-400 bg-white px-3 py-1.5 text-xs font-medium"
                  >
                    Remplir la maquette
                  </a>
                </CardContent>
              </Card>
            )}

            {canWrite && !!candidats.length && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-current"
                  checked={tousVisibles}
                  onChange={(e) => setTousVisibles(e.target.checked)}
                />
                Afficher tous les professeurs, y compris hors spécialité
              </label>
            )}

            <Card className="overflow-hidden">
              <CardContent className="p-0">
                {isLoading ? (
                  <p className="p-6 text-sm text-muted-foreground">Chargement…</p>
                ) : !data?.lignes?.length ? (
                  !data?.maquetteVide && (
                    <p className="p-10 text-center text-sm text-muted-foreground">
                      Rien à afficher.
                    </p>
                  )
                ) : (
                  <table className="w-full border-separate border-spacing-0 text-sm">
                    <thead>
                      <tr className="[&>th]:border-b [&>th]:bg-muted/50 [&>th]:px-3 [&>th]:py-3 [&>th]:text-[11px] [&>th]:font-bold [&>th]:uppercase [&>th]:tracking-wide [&>th]:text-muted-foreground">
                        <th className="text-left">Unité</th>
                        <th className="w-[80px] text-center">Heures</th>
                        <th className="text-left">Professeur</th>
                        <th className="w-[90px]" />
                      </tr>
                    </thead>
                    <tbody>
                      {data.lignes.map((l) => {
                        const titulaire = data.class.titulaire?.id === l.employee?.id;
                        return (
                          <tr key={l.unite.id} className="border-b last:border-0 hover:bg-muted/20">
                            <td className="px-3 py-2">
                              <span className="flex items-center gap-2">
                                <span
                                  className="h-3 w-3 shrink-0 rounded-sm"
                                  style={{ background: l.unite.colorBg || 'var(--muted)' }}
                                />
                                <span className="font-medium">{l.unite.labelFr}</span>
                                <span className="text-xs text-muted-foreground">
                                  {l.seances} séance{l.seances > 1 ? 's' : ''}
                                </span>
                              </span>
                            </td>
                            <td className="px-3 py-2 text-center tabular-nums">{l.heures} h</td>
                            <td className="px-3 py-2">
                              {canWrite ? (
                                <Select
                                  className={cn('h-9', !l.employee && 'border-amber-400 bg-amber-50')}
                                  value={l.employee?.id ?? ''}
                                  onChange={(e) => affecter(l.unite.id, e.target.value)}
                                >
                                  <option value="">— Personne —</option>
                                  {proposables(l.unite.id, l.employee?.id).map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {nomDe(c)}
                                      {c.poste?.unite?.id === l.unite.id ? ' ★' : ''}
                                      {` · ${c.heuresAffectees} h`}
                                      {c.contractWeeklyHours != null ? `/${c.contractWeeklyHours} h` : ''}
                                      {` · ${c.classesAffectees} cl.`}
                                      {plafond != null ? `/${plafond}` : ''}
                                      {c.depassementClasses ? ' ⚠' : ''}
                                    </option>
                                  ))}
                                </Select>
                              ) : (
                                <span className={cn(!l.employee && 'text-amber-700')}>
                                  {l.employee ? nomDe(l.employee) : 'Personne'}
                                </span>
                              )}
                              {canWrite && !tousVisibles && masques(l.unite.id, l.employee?.id) > 0 && (
                                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                                  {masques(l.unite.id, l.employee?.id)} masqué
                                  {masques(l.unite.id, l.employee?.id) > 1 ? 's' : ''} — autre spécialité
                                </span>
                              )}
                              {canWrite && !proposables(l.unite.id, l.employee?.id).length && (
                                <span className="mt-0.5 block text-[11px] text-amber-700">
                                  Aucun professeur ne déclare cette matière. Cochez « tous les
                                  professeurs » ci-dessus, ou déclarez-la sur la fiche de
                                  l'intéressé.
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              {canWrite && l.employee && (
                                <div className="flex items-center justify-end gap-0.5">
                                  {/* Le titulaire doit enseigner à la classe :
                                      un professeur principal qui n'y met jamais
                                      les pieds ne peut pas signer un bulletin
                                      en connaissance de cause. */}
                                  <button
                                    type="button"
                                    title={titulaire ? 'Retirer le titulaire' : 'Désigner titulaire'}
                                    onClick={() => designer(titulaire ? null : l.employee.id)}
                                    className={cn(
                                      'rounded p-1 transition-colors',
                                      titulaire
                                        ? 'text-amber-500'
                                        : 'text-muted-foreground/40 hover:text-amber-500'
                                    )}
                                  >
                                    <Star className={cn('h-4 w-4', titulaire && 'fill-current')} />
                                  </button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    title="Retirer"
                                    onClick={() => retirer(l.assignmentId)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                                  </Button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="[&>td]:border-t-2 [&>td]:bg-muted/40 [&>td]:px-3 [&>td]:py-3 [&>td]:font-semibold">
                        <td>
                          {data.couvertes} / {data.lignes.length} unités pourvues
                        </td>
                        <td className="text-center tabular-nums">{data.total} h</td>
                        <td colSpan={2} className="font-normal">
                          {data.manquantes > 0 ? (
                            <span className="inline-flex items-center gap-1.5 text-amber-800">
                              <AlertTriangle className="h-4 w-4" />
                              {data.heuresNonCouvertes} h sans professeur
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-emerald-700">
                              <Check className="h-4 w-4" /> Toutes les unités sont pourvues
                            </span>
                          )}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                )}
              </CardContent>
            </Card>

            {data?.class?.titulaire ? (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Star className="h-3.5 w-3.5 fill-current text-amber-500" />
                Titulaire : <strong>{nomDe(data.class.titulaire)}</strong> — il signe les bulletins
                et reçoit les parents.
              </p>
            ) : (
              <p className="flex items-center gap-2 text-xs text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                Aucun titulaire désigné pour cette classe.
              </p>
            )}

            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              La liste ne propose que les professeurs qui déclarent cette matière, d'après
              l'onglet « Matières » de leur fiche. Ceux qui n'en déclarent aucune restent proposés
              partout — on ne sait pas qu'ils n'enseignent pas celle-ci. Décochez le filtre pour
              voir tout le monde.
            </p>
          </div>

          {/* -------------------------------------------------- l'aperçu */}
          <div className="space-y-4">
            <Card className="h-fit">
              <CardContent className="space-y-3 p-4">
                <div>
                  <p className="text-sm font-semibold">Toutes les classes</p>
                  <p className="text-xs text-muted-foreground">
                    Combien d'unités sont pourvues. C'est ici qu'on repère la classe oubliée.
                  </p>
                </div>
                <div className="space-y-1">
                  {classes.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setClassId(c.id)}
                      className={cn(
                        'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors',
                        c.id === active?.id ? 'bg-muted' : 'hover:bg-muted/50'
                      )}
                    >
                      <span className="flex items-center gap-2 truncate">
                        {c.sansMaquette
                          ? <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          : c.manquantes > 0
                            ? <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                            : <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                        <span className="truncate">{c.displayName}</span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {c.sansMaquette ? 'pas de maquette' : `${c.pourvues}/${c.attendues}`}
                      </span>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="h-fit">
              <CardContent className="space-y-3 p-4">
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-semibold">
                    <Users className="h-4 w-4" /> Charge des professeurs
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Heures et nombre de classes. Les deux plafonds sont signalés, jamais bloqués.
                  </p>
                </div>

                <ReglePlafond canWrite={canWrite} />
                <div className="space-y-1">
                  {candidats.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm"
                    >
                      <span className="min-w-0 truncate">
                        {nomDe(c)}
                        {c.contractKind === 'vacataire' && (
                          <Badge variant="secondary" className="ml-1.5">vac.</Badge>
                        )}
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {c.unites?.length
                            ? c.unites.map((u) => u.labelFr).join(', ')
                            : 'aucune matière déclarée'}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 tabular-nums">
                        <span className={cn(
                          c.depassement ? 'font-semibold text-amber-700' : 'text-muted-foreground'
                        )}>
                          {c.heuresAffectees} h
                          {c.contractWeeklyHours != null && `/${c.contractWeeklyHours}`}
                        </span>
                        <span className={cn(
                          'text-xs',
                          c.depassementClasses ? 'font-semibold text-amber-700' : 'text-muted-foreground'
                        )}>
                          {c.classesAffectees}
                          {plafond != null && `/${plafond}`} cl.
                        </span>
                      </span>
                    </div>
                  ))}
                  {plafond != null && candidats.some((c) => c.depassementClasses) && (
                    <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      {candidats.filter((c) => c.depassementClasses).length} professeur(s)
                      au-delà de {plafond} classe{plafond > 1 ? 's' : ''}. La règle est un repère,
                      pas un verrou — mais c'est elle qui use une équipe.
                    </p>
                  )}
                  {!candidats.length && (
                    <p className="space-y-1 py-4 text-center text-xs text-muted-foreground">
                      Aucun employé de nature « Enseignant ».{' '}
                      <a href="/employees" className="text-primary underline">Ouvrir les employés</a>
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
