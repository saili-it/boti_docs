import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  GraduationCap, Search, Eye, FileSpreadsheet, AlertTriangle, WifiOff, Users,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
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

const NAVY = '#0f1b3d';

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
            style={{ background: NAVY }}
          >
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-bold leading-tight tracking-tight">Base d'enseignants</h1>
            <p className="text-xs text-muted-foreground">
              {tous.length} enseignant{tous.length > 1 ? 's' : ''}
              {rows.length !== tous.length ? ` · ${rows.length} affiché${rows.length > 1 ? 's' : ''}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-[11px]">Année</Label>
            <Select className="h-9 w-auto min-w-28" value={yearId}
              onChange={(e) => setAcademicYearId(e.target.value)}>
              {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
          <button
            type="button"
            onClick={exporter}
            disabled={!rows.length}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted/60 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel
          </button>
        </div>
      </div>

      {/* Les trois questions qu'on vient poser à cette liste, en un clic. */}
      <div className="flex flex-wrap gap-2">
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

        <div className="relative ml-auto">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-9 w-56 pl-8"
            placeholder="Nom, classe, matière…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="overflow-x-auto p-0">
          {isLoading ? (
            <p className="p-6 text-sm text-muted-foreground">Chargement…</p>
          ) : !rows.length ? (
            <p className="p-10 text-center text-sm text-muted-foreground">
              {tous.length
                ? 'Aucun enseignant ne correspond.'
                : 'Aucun employé de nature « Enseignant ». Créez-en un depuis Employés.'}
            </p>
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
                    className="cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/30"
                  >
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="relative shrink-0">
                          <span
                            className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white"
                            style={{ background: NAVY }}
                          >
                            {initiales(e)}
                          </span>
                          {/* La pastille dit si le COMPTE sert, pas si la
                              personne est là : verte s'il s'est connecté,
                              ambre s'il ne l'a jamais fait, grise s'il n'a
                              aucun compte. */}
                          <span
                            className={cn(
                              'absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-card',
                              !e.comptes ? 'bg-muted-foreground/40'
                                : e.jamaisConnecte ? 'bg-amber-500' : 'bg-emerald-500'
                            )}
                            title={!e.comptes
                              ? 'Aucun compte de connexion'
                              : e.derniereConnexion
                                ? `Dernière connexion le ${fr(e.derniereConnexion)}`
                                : 'Compte jamais utilisé'}
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold">
                            {e.lastName} {e.firstName}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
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

                    <td className="px-3 py-2.5">
                      <Puces
                        items={e.unitesEnseignees.map((u) => ({ id: u.id, label: u.labelFr, couleur: u.colorBg }))}
                        vide="—"
                      />
                    </td>

                    <td className="px-3 py-2.5 text-right">
                      <span className="tabular-nums">{e.heuresAffectees} h</span>
                      {e.contractWeeklyHours != null && (
                        <span className="block text-[11px] text-muted-foreground tabular-nums">
                          / {e.contractWeeklyHours} h
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-2.5 text-right">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted">
                        <Eye className="h-4 w-4" />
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
function Puces({ items, vide, alerte }) {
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
          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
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

function Filtre({ actif, onClick, ton, icone: Icone, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors',
        actif
          ? 'border-transparent text-white'
          : ton === 'amber'
            ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
            : 'border-border bg-card hover:bg-muted/60'
      )}
      style={actif ? { background: NAVY } : undefined}
    >
      {Icone && <Icone className="h-3.5 w-3.5" />}
      {children}
    </button>
  );
}
