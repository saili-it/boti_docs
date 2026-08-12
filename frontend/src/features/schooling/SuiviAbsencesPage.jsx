import { useMemo, useState } from 'react';
import {
  ListChecks, AlertTriangle, CheckCircle2, XCircle, Clock, FileWarning,
  Gavel, Info, Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import { academicYearsResource } from '@/lib/resources';
import PerimetreNote from '@/components/PerimetreNote';
import {
  useManquantes, useLignes, useDemandes, useJustifier, useDecider,
} from './appel.api';

/**
 * Le suivi des absences.
 *
 * ------------------------------------------------------------------------
 * L'ONGLET « FEUILLES MANQUANTES » EST LE PLUS IMPORTANT, ET IL EST PREMIER.
 * ------------------------------------------------------------------------
 *
 * Le risque de ce module n'est pas technique : c'est qu'on cesse de saisir.
 * Six appels par jour et par classe, c'est six fois la discipline d'un appel
 * par demi-journée. Sans un endroit qui dise « il manque celui de 10 h », la
 * saisie par séance est abandonnée en deux semaines — et le module devient un
 * écran vide dont les compteurs mentent.
 *
 * Ce tableau est CALCULÉ, jamais stocké : une feuille attendue n'existe pas,
 * c'est un manque, et le stocker demanderait de le maintenir à chaque
 * modification de l'emploi du temps.
 *
 * Les deux autres onglets répondent à la question du responsable pédagogique :
 * qui s'absente, et que décide-t-on.
 */

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const ilYA = (jours) =>
  new Date(Date.now() - jours * 86400000).toISOString().slice(0, 10);
const frDate = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');

const ONGLETS = [
  { key: 'manquantes', label: 'Feuilles manquantes', icon: FileWarning },
  { key: 'absences', label: 'Absences', icon: ListChecks },
  { key: 'demandes', label: 'Justificatifs', icon: Gavel },
];

export default function SuiviAbsencesPage() {
  const canJustify = useAuthStore((s) => s.can('attendance:justify'));
  const { data: years } = academicYearsResource.useList();
  const currentYear = useMemo(
    () => (years ?? []).find((y) => y.isCurrent) ?? (years ?? [])[0],
    [years]
  );
  const [academicYearId, setAcademicYearId] = useState('');
  const yearId = academicYearId || currentYear?.id || '';

  const [onglet, setOnglet] = useState('manquantes');
  const [from, setFrom] = useState(ilYA(14));
  const [to, setTo] = useState(aujourdhui());

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <ListChecks className="h-5 w-5" /> Suivi des absences
          </h1>
          <p className="text-sm text-muted-foreground">
            Ce qui manque, qui s'absente, et ce qu'on décide.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-[11px]">Du</Label>
            <Input type="date" className="h-9 w-auto" value={from}
              onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Au</Label>
            <Input type="date" className="h-9 w-auto" value={to}
              onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Année</Label>
            <Select className="h-9 w-auto min-w-28" value={yearId}
              onChange={(e) => setAcademicYearId(e.target.value)}>
              {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </div>
        </div>
      </div>

      <div className="flex w-fit gap-1 rounded-2xl bg-muted/60 p-1">
        {ONGLETS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setOnglet(key)}
            className={cn(
              'flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition',
              onglet === key
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      <PerimetreNote quoi="les absences de vos classes" />

      {onglet === 'manquantes' && <Manquantes from={from} to={to} yearId={yearId} />}
      {onglet === 'absences' && <Absences from={from} to={to} yearId={yearId} canJustify={canJustify} />}
      {onglet === 'demandes' && <Demandes canJustify={canJustify} />}
    </div>
  );
}

/* ================================================ 1. ce qui manque ======= */

function Manquantes({ from, to, yearId }) {
  const { data, isLoading } = useManquantes(
    yearId ? { from, to, academicYearId: yearId } : undefined
  );
  const lignes = data?.manquantes ?? [];
  const attendues = data?.attendues ?? 0;
  const faites = data?.faites ?? 0;
  const taux = attendues ? Math.round((faites / attendues) * 100) : 100;

  return (
    <div className="space-y-3">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <span className={cn(
              'text-3xl font-bold tabular-nums',
              taux >= 95 ? 'text-emerald-600' : taux >= 80 ? 'text-amber-600' : 'text-destructive'
            )}>
              {taux}%
            </span>
            <div className="text-sm">
              <p className="font-semibold">des appels sont faits</p>
              <p className="text-muted-foreground tabular-nums">
                {faites} sur {attendues} séances attendues
              </p>
            </div>
          </div>
          {lignes.length > 0 && (
            <Badge variant="secondary" className="text-sm">
              {lignes.length} feuille{lignes.length > 1 ? 's' : ''} manquante{lignes.length > 1 ? 's' : ''}
            </Badge>
          )}
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !lignes.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <CheckCircle2 className="h-8 w-8 text-emerald-600 opacity-70" />
            <p>Aucune feuille manquante sur la période.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Jour</TableHead>
                  <TableHead>Séance</TableHead>
                  <TableHead>Classe</TableHead>
                  <TableHead>Matière</TableHead>
                  <TableHead>Enseignant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lignes.map((l) => (
                  <TableRow key={l.cle}>
                    <TableCell className="whitespace-nowrap text-sm tabular-nums">
                      {frDate(l.date)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm tabular-nums">
                      {l.startTime}–{l.endTime}
                    </TableCell>
                    <TableCell className="text-sm font-medium">{l.classLabel}</TableCell>
                    <TableCell>
                      <span
                        className="rounded-full border px-2.5 py-0.5 text-xs font-medium"
                        style={l.uniteColorBg
                          ? { borderColor: l.uniteColorBg, color: l.uniteColorBg }
                          : undefined}
                      >
                        {l.uniteLabel}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">
                      {l.enseignant ?? (
                        // Nommée plutôt que masquée : une séance sans enseignant
                        // est justement celle qu'il faut corriger dans l'emploi
                        // du temps, et la cacher la rendrait invisible à jamais.
                        <span className="flex items-center gap-1.5 text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" /> Aucun enseignant
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Calculé depuis l'emploi du temps et le calendrier : jours d'école × séances du jour, moins
        les appels faits. Une classe sans emploi du temps n'attend aucune feuille.
      </p>
    </div>
  );
}

/* ==================================================== 2. les absences ==== */

function Absences({ from, to, yearId, canJustify }) {
  const [nonJustifiees, setNonJustifiees] = useState(false);
  const [recherche, setRecherche] = useState('');
  const { data, isLoading } = useLignes({
    from, to, academicYearId: yearId,
    ...(nonJustifiees ? { justified: 'false' } : {}),
    take: 200,
  });
  const justifier = useJustifier();
  const [aJustifier, setAJustifier] = useState(null);

  const lignes = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    const rows = data?.lignes ?? [];
    if (!q) return rows;
    return rows.filter((l) =>
      `${l.student?.lastName} ${l.student?.firstName} ${l.rollCall?.classLabel}`
        .toLowerCase().includes(q));
  }, [data, recherche]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Élève ou classe…" value={recherche}
            onChange={(e) => setRecherche(e.target.value)} />
        </div>
        <Button
          variant={nonJustifiees ? 'default' : 'outline'}
          onClick={() => setNonJustifiees((v) => !v)}
        >
          Non justifiées seulement
        </Button>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !lignes.length ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Aucune absence sur la période.
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Jour</TableHead>
                  <TableHead>Élève</TableHead>
                  <TableHead>Classe</TableHead>
                  <TableHead>Séance</TableHead>
                  <TableHead>Motif</TableHead>
                  <TableHead>État</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {lignes.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="whitespace-nowrap text-sm tabular-nums">
                      {frDate(l.date)}
                    </TableCell>
                    <TableCell className="text-sm">
                      <strong>{l.student?.lastName}</strong> {l.student?.firstName}
                    </TableCell>
                    <TableCell className="text-sm">{l.rollCall?.classLabel}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {l.rollCall?.uniteLabel} · {l.rollCall?.startTime}
                    </TableCell>
                    <TableCell>
                      {l.kind === 'retard' ? (
                        <Badge variant="muted">
                          <Clock className="h-3 w-3" /> Retard{l.minutes ? ` ${l.minutes} min` : ''}
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Absent</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {l.justified ? (
                        <span className="flex items-center gap-1.5 text-xs text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Justifiée
                        </span>
                      ) : l.requests?.length ? (
                        <span className="flex items-center gap-1.5 text-xs text-sky-700">
                          <Gavel className="h-3.5 w-3.5" /> Demande en attente
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Non justifiée</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {canJustify && (
                        <Button size="sm" variant="outline" onClick={() => setAJustifier(l)}>
                          {l.justified ? 'Revenir dessus' : 'Justifier'}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {aJustifier && (
        <DialogJustifier
          ligne={aJustifier}
          onClose={() => setAJustifier(null)}
          onValider={(body) =>
            justifier.mutate({ id: aJustifier.id, ...body }, {
              onSuccess: () => { toast.success('Enregistré'); setAJustifier(null); },
              onError: (e) => toast.error(e.message || 'Échec'),
            })}
          enCours={justifier.isPending}
        />
      )}
    </div>
  );
}

function DialogJustifier({ ligne, onClose, onValider, enCours }) {
  const [note, setNote] = useState(ligne.justificationNote ?? '');
  const retirer = ligne.justified;

  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title={retirer ? 'Retirer la justification' : 'Justifier l’absence'}
        description={`${ligne.student?.lastName} ${ligne.student?.firstName} — ${frDate(ligne.date)}`}
      />
      {!retirer && (
        <div className="space-y-1">
          <Label className="text-xs">Motif</Label>
          <Input value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="Certificat médical, convocation…" />
        </div>
      )}
      <p className="mt-3 rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        Justifier ne retire pas l'absence : elle change de colonne. Le total de l'élève reste le
        même, et c'est ce qui rend le bulletin honnête.
      </p>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={enCours}>Annuler</Button>
        <Button
          onClick={() => onValider({ justified: !retirer, note: note.trim() || null })}
          disabled={enCours}
        >
          {retirer ? 'Retirer' : 'Justifier'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/* ================================================ 3. les justificatifs === */

function Demandes({ canJustify }) {
  const [state, setState] = useState('pending');
  const { data, isLoading } = useDemandes({ state, take: 100 });
  const decider = useDecider();
  const [aTrancher, setATrancher] = useState(null);

  const rows = data?.demandes ?? [];

  if (!canJustify) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Décider d'un justificatif demande le droit « Décider d'un justificatif ».
          Celui qui saisit l'appel n'est pas celui qui décide si l'absence est excusée.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {[
          { code: 'pending', label: 'En attente' },
          { code: 'accepted', label: 'Acceptées' },
          { code: 'refused', label: 'Refusées' },
        ].map((s) => (
          <Button key={s.code} size="sm" variant={state === s.code ? 'default' : 'outline'}
            onClick={() => setState(s.code)}>
            {s.label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Aucune demande dans cet état.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {rows.map((d) => (
            <Card key={d.id}>
              <CardContent className="flex flex-wrap items-start justify-between gap-3 p-4">
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold">
                    {d.entry?.student?.lastName} {d.entry?.student?.firstName}
                    <span className="ml-2 text-sm font-normal text-muted-foreground">
                      {d.entry?.rollCall?.classLabel} · {frDate(d.entry?.date)} ·{' '}
                      {d.entry?.rollCall?.uniteLabel}
                    </span>
                  </p>
                  <p className="text-sm">{d.reason}</p>
                  <p className="text-xs text-muted-foreground">
                    Déposée par {d.submittedByLabel}
                    {d.decidedByLabel && ` · tranchée par ${d.decidedByLabel}`}
                    {d.decisionNote && ` — ${d.decisionNote}`}
                  </p>
                </div>
                {d.state === 'pending' && (
                  <div className="flex shrink-0 gap-2">
                    <Button size="sm" variant="outline"
                      onClick={() => setATrancher({ demande: d, state: 'refused' })}>
                      <XCircle className="h-3.5 w-3.5" /> Refuser
                    </Button>
                    <Button size="sm"
                      onClick={() => setATrancher({ demande: d, state: 'accepted' })}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Accepter
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {aTrancher && (
        <DialogDecision
          {...aTrancher}
          onClose={() => setATrancher(null)}
          onValider={(note) =>
            decider.mutate({ id: aTrancher.demande.id, state: aTrancher.state, note }, {
              onSuccess: () => { toast.success('Décision enregistrée'); setATrancher(null); },
              onError: (e) => toast.error(e.message || 'Échec'),
            })}
          enCours={decider.isPending}
        />
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Une demande n'est jamais supprimée, même refusée : « pourquoi cette absence n'a-t-elle pas
        été excusée » doit rester répondable en juin.
      </p>
    </div>
  );
}

function DialogDecision({ demande, state, onClose, onValider, enCours }) {
  const [note, setNote] = useState('');
  const accepte = state === 'accepted';
  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title={accepte ? 'Accepter la demande' : 'Refuser la demande'}
        description={`${demande.entry?.student?.lastName} ${demande.entry?.student?.firstName} — ${frDate(demande.entry?.date)}`}
      />
      <p className="rounded-lg bg-muted/40 px-3 py-2 text-sm">{demande.reason}</p>
      <div className="mt-3 space-y-1">
        <Label className="text-xs">Motif de la décision {accepte ? '(facultatif)' : ''}</Label>
        <Input value={note} onChange={(e) => setNote(e.target.value)}
          placeholder={accepte ? 'Certificat vu' : 'Sans justificatif écrit'} />
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={enCours}>Annuler</Button>
        <Button
          variant={accepte ? 'default' : 'destructive'}
          onClick={() => onValider(note.trim() || null)}
          disabled={enCours}
        >
          {accepte ? 'Accepter' : 'Refuser'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
