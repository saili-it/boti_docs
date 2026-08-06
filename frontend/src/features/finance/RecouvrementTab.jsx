import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Search, Phone, AlertTriangle, Clock, Users, Trash2, HandCoins, PhoneCall, X,
  CalendarClock, Check, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { formatDate as fmt, cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import {
  useArrears, useArrearsSummary, useRecouvrementActions, useRecouvrementVocab,
  useLogRecouvrement, useRemoveRecouvrement, useUpdateRecouvrement,
  useRecouvrementAgenda, useRecouvrementSettings,
} from './finance.api';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

/**
 * Combien de lignes par page.
 *
 * Le recouvrement est le seul écran finance qui balaie toute l'école : une
 * école de 400 élèves en retard de deux mois, ce sont 400 lignes. Le serveur
 * en renvoyait 50 et l'écran les affichait sans rien dire, pendant que la
 * tuile annonçait le vrai total — le clerc travaillait une liste qu'il croyait
 * complète.
 */
const PAGE = 50;

const VIEWS = [
  { key: 'agenda', label: "Aujourd'hui" },
  { key: 'impayes', label: 'À relancer' },
  { key: 'journal', label: 'Historique' },
];

/** Une issue qui appelle une suite, et une qui clôt. */
const RESULT_TONE = {
  regle: 'success',
  promesse: 'info',
  joint: 'secondary',
  injoignable: 'muted',
  refus: 'warning',
  litige: 'warning',
  sans_suite: 'muted',
};

/**
 * Recouvrement — la liste des impayés et le journal des relances.
 *
 * Qui est en retard n'est jamais stocké : c'est le reste sur la facture plus
 * les échéances échues, recalculé à chaque affichage. Un statut « en
 * recouvrement » en base serait une seconde vérité sur l'argent, que chaque
 * encaissement devrait tenir à jour.
 *
 * Ce qui est stocké, c'est ce qu'un humain a fait : appelé, écrit, convoqué —
 * et ce que ça a donné.
 */
export default function RecouvrementTab() {
  // L'agenda ouvre l'écran : la première question du matin est « qui dois-je
  // rappeler ? », pas « qui doit de l'argent ? ».
  const [view, setView] = useState('agenda');
  const canWrite = useAuthStore((s) => s.can('finance:write'));
  const [relance, setRelance] = useState(null); // le dossier à relancer

  // Le badge compte ce qui est en retard sur l'agenda, pas ce qu'il contient :
  // un chiffre qui ne descend jamais à zéro cesse d'être lu.
  const { data: agenda } = useRecouvrementAgenda();
  const todo = (agenda?.scheduled?.length ?? 0) + (agenda?.broken?.length ?? 0);

  return (
    <div className="space-y-4">
      <div className="inline-flex items-center gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            onClick={() => setView(v.key)}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors',
              view === v.key
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {v.label}
            {v.key === 'agenda' && todo > 0 && (
              <span className="rounded-full bg-amber-100 px-1.5 text-xs font-semibold text-amber-700">
                {todo}
              </span>
            )}
          </button>
        ))}
      </div>

      {view === 'agenda' && <Agenda canWrite={canWrite} onRelance={setRelance} />}
      {view === 'impayes' && <Impayes canWrite={canWrite} onRelance={setRelance} />}
      {view === 'journal' && <Journal canWrite={canWrite} />}

      {relance && <RelanceDialog dossier={relance} onClose={() => setRelance(null)} />}
    </div>
  );
}

/* --------------------------------------------------------------- agenda --- */

/**
 * Ce qu'on s'est engagé à faire aujourd'hui, et ce qu'on nous avait promis.
 *
 * Le clerc notait « je rappelle le 12 » et « le parent promet 2 000 DH le 15 » à
 * chaque appel ; le 12 et le 15, rien ne le lui rappelait. Deux listes rendent
 * ces deux dates vivantes. Les retards d'hier restent affichés : une relance
 * oubliée ne doit pas s'effacer au changement de journée.
 */
function Agenda({ canWrite, onRelance }) {
  const navigate = useNavigate();
  const { data, isLoading } = useRecouvrementAgenda();
  const update = useUpdateRecouvrement();

  const scheduled = data?.scheduled ?? [];
  const broken = data?.broken ?? [];

  const close = (row) =>
    update.mutate(
      { id: row.id, state: 'done' },
      {
        onSuccess: () => toast.success('Relance clôturée'),
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  if (!scheduled.length && !broken.length) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Rien à faire aujourd'hui — aucune relance programmée, aucune promesse dépassée.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {broken.length > 0 && (
        <AgendaList
          title="Promesses non tenues"
          hint="La date promise est passée et la famille doit toujours."
          tone="warn"
          rows={broken}
          hidden={data?.hiddenBroken ?? 0}
          dateOf={(a) => a.promisedAt}
          dateLabel="promis pour le"
          canWrite={canWrite}
          onRelance={onRelance}
          onClose={close}
          onCollect={() => navigate('/finance/nouveau-paiement')}
        />
      )}

      {scheduled.length > 0 && (
        <AgendaList
          title="À rappeler"
          hint="Les relances dont la date de rappel est arrivée, retards compris."
          tone="neutral"
          rows={scheduled}
          hidden={data?.hiddenScheduled ?? 0}
          dateOf={(a) => a.nextActionAt}
          dateLabel="à rappeler le"
          canWrite={canWrite}
          onRelance={onRelance}
          onClose={close}
          onCollect={() => navigate('/finance/nouveau-paiement')}
        />
      )}
    </div>
  );
}

function AgendaList({
  title, hint, tone, rows, hidden = 0, dateOf, dateLabel, canWrite, onRelance, onClose, onCollect,
}) {
  const today = new Date().setHours(0, 0, 0, 0);

  return (
    <div className="space-y-2">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <span
            className={cn(
              'flex h-6 w-6 items-center justify-center rounded-md',
              tone === 'warn' ? 'bg-amber-100 text-amber-700' : 'bg-primary/10 text-primary'
            )}
          >
            {tone === 'warn' ? <AlertTriangle className="h-3.5 w-3.5" /> : <CalendarClock className="h-3.5 w-3.5" />}
          </span>
          {title}
          <span className="font-normal text-muted-foreground">{rows.length}</span>
        </h3>
        <p className="ml-8 text-xs text-muted-foreground">{hint}</p>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="divide-y divide-border/50 p-0">
          {rows.map((a) => {
            const when = dateOf(a);
            const late = when && new Date(when).setHours(0, 0, 0, 0) < today;
            const settled = a.totalRest <= 0.01;
            return (
              <div key={a.id} className="flex flex-wrap items-center gap-3 p-3">
                <div className="min-w-44 flex-1">
                  <div className="font-semibold">{a.studentLabel ?? '—'}</div>
                  <div className="text-xs text-muted-foreground">
                    {a.parentLabel ?? '—'}
                    {a.parentPhone && (
                      <>
                        {' · '}
                        <a href={`tel:${a.parentPhone}`} className="hover:text-primary">
                          {a.parentPhone}
                        </a>
                      </>
                    )}
                  </div>
                </div>

                <div className="text-xs">
                  <Badge variant={late ? 'warning' : 'muted'}>
                    {dateLabel} {fmt(when)}
                  </Badge>
                  {a.promisedAmount != null && (
                    <div className="mt-0.5 text-muted-foreground tabular-nums">
                      promis {money(a.promisedAmount)}
                    </div>
                  )}
                </div>

                <div className="w-28 text-right">
                  {settled ? (
                    <Badge variant="success">Réglé</Badge>
                  ) : (
                    <span className="font-semibold tabular-nums text-amber-600">
                      {money(a.totalRest)}
                    </span>
                  )}
                </div>

                {canWrite && (
                  <div className="flex gap-1.5">
                    {/* Une ligne réglée n'appelle pas une relance, elle appelle
                        sa clôture — sinon elle reste sur l'agenda pour toujours. */}
                    {settled ? (
                      <Button size="sm" variant="outline" onClick={() => onClose(a)}>
                        <Check className="h-3.5 w-3.5" /> Clôturer
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onRelance({
                            inscriptionId: a.inscriptionId,
                            student: a.studentLabel,
                            parentName: a.parentLabel,
                            parentPhone: a.parentPhone,
                            totalRest: a.totalRest,
                          })}
                        >
                          <PhoneCall className="h-3.5 w-3.5" /> Relancer
                        </Button>
                        <Button size="sm" onClick={onCollect} title="Encaisser">
                          <HandCoins className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {/* Ce que la page ne montre pas. Le traiter en silence donnerait le
              sentiment d'avoir fini la journée. */}
          {hidden > 0 && (
            <p className="px-3 py-2.5 text-xs text-muted-foreground">
              et {hidden} de plus — traitez celles-ci pour voir la suite.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/* --------------------------------------------------------------- impayés -- */

function Impayes({ canWrite, onRelance }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [graceDays, setGraceDays] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [skip, setSkip] = useState(0);

  // Changer un filtre change la liste : rester à la page 4 y afficherait du
  // vide, ou pire, une page 4 qui n'a plus rien à voir avec la question posée.
  useEffect(() => setSkip(0), [q, graceDays, minAmount]);

  const filters = { q, graceDays, minAmount };
  const params = { ...filters, take: PAGE, skip };
  const { data, isLoading } = useArrears(params);
  // Les totaux portent sur TOUTE la liste, pas sur la page : ils n'ont pas à
  // bouger quand on tourne une page.
  const { data: summary } = useArrearsSummary(filters);
  const { data: settings } = useRecouvrementSettings();
  const rows = data?.arrears ?? [];

  // La tolérance réellement appliquée par le serveur, et si c'est la politique
  // de l'école ou une vue ponctuelle.
  const applied = data?.graceDays ?? settings?.paymentGraceDays ?? 0;
  const overridden = graceDays !== '';

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={AlertTriangle} tone="warn" label="Reste à recouvrer" value={money(summary?.totalDue ?? 0)} />
        <Kpi icon={Users} tone="neutral" label="Dossiers en retard" value={summary?.count ?? 0} />
        <Kpi icon={PhoneCall} tone="neutral" label="Relances en cours" value={summary?.openActions ?? 0} />
        <Kpi
          icon={Clock}
          tone={summary?.neverChased ? 'warn' : 'good'}
          label="Jamais relancés"
          value={summary?.neverChased ?? 0}
        />
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-52 flex-1 space-y-1">
            <Label className="text-xs">Rechercher</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Élève, parent, téléphone…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Tolérance</Label>
            {/* La valeur vide n'est plus « aucune tolérance » mais « celle de
                l'école » : c'est la règle, les autres options ne sont qu'un
                coup d'œil ponctuel. */}
            <Select className="w-auto min-w-44" value={graceDays} onChange={(e) => setGraceDays(e.target.value)}>
              <option value="">
                Règle de l'école ({settings?.paymentGraceDays ?? 0} j)
              </option>
              <option value="0">Aucune (dès le 1er)</option>
              <option value="5">5 jours</option>
              <option value="10">10 jours</option>
              <option value="15">15 jours</option>
              <option value="30">30 jours</option>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Montant min.</Label>
            <Input type="number" min={0} className="w-28" placeholder="0" value={minAmount} onChange={(e) => setMinAmount(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Aucun impayé — rien à relancer.
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Élève</TableHead>
                  <TableHead>Parent</TableHead>
                  <TableHead>Retard</TableHead>
                  <TableHead className="text-right">Reste dû</TableHead>
                  <TableHead>Dernière relance</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((a) => (
                  <TableRow key={a.inscriptionId}>
                    <TableCell>
                      <div className="font-semibold">{a.student}</div>
                      <div className="text-xs text-muted-foreground">
                        {[a.matricule, a.level, a.academicYear].filter(Boolean).join(' · ')}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      <div>{a.parentName ?? '—'}</div>
                      {a.parentPhone && (
                        <a href={`tel:${a.parentPhone}`} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary">
                          <Phone className="h-3 w-3" /> {a.parentPhone}
                        </a>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={a.monthsLate >= 3 ? 'warning' : 'muted'}>
                        {a.monthsLate} mois
                      </Badge>
                      {a.oldestDuePeriod && (
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          depuis {fmt(a.oldestDuePeriod)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="font-semibold tabular-nums text-amber-600">{money(a.totalRest)}</div>
                      <div className="text-xs text-muted-foreground tabular-nums">
                        {a.factureRest > 0 && `facture ${money(a.factureRest)}`}
                        {a.factureRest > 0 && a.echeanceRest > 0 && ' · '}
                        {a.echeanceRest > 0 && `mois ${money(a.echeanceRest)}`}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      {a.lastAction ? (
                        <>
                          <Badge variant={RESULT_TONE[a.lastAction.result] ?? 'muted'}>
                            {a.lastAction.result}
                          </Badge>
                          <div className="mt-0.5 text-muted-foreground">
                            {fmt(a.lastAction.actedAt)}
                            {a.actionsCount > 1 && ` · ${a.actionsCount} relances`}
                          </div>
                        </>
                      ) : (
                        <span className="text-muted-foreground">jamais relancé</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {canWrite && (
                          <Button size="sm" variant="outline" onClick={() => onRelance(a)}>
                            <PhoneCall className="h-3.5 w-3.5" /> Relancer
                          </Button>
                        )}
                        {canWrite && (
                          <Button size="sm" onClick={() => navigate('/finance/nouveau-paiement')} title="Encaisser">
                            <HandCoins className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pager
              skip={skip}
              count={data?.count ?? rows.length}
              shown={rows.length}
              onSkip={setSkip}
              noun="dossier"
            />
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-muted-foreground">
        {applied > 0 ? (
          <>Un mois compte comme en retard à partir du {applied + 1} de son propre mois.</>
        ) : (
          <>Un mois compte comme en retard dès le 1er de son propre mois.</>
        )}{' '}
        {overridden
          ? "Vue ponctuelle : la règle de l'établissement n'est pas modifiée."
          : "Réglable dans Tarification › Recouvrement."}{' '}
        L'échéancier est généré pour toute l'année d'avance — sans ce seuil, toute l'école
        apparaîtrait en impayé dès septembre.
      </p>
    </div>
  );
}

/* --------------------------------------------------------------- journal -- */

function Journal({ canWrite }) {
  const [q, setQ] = useState('');
  const [action, setAction] = useState('');
  const [state, setState] = useState('');
  const [skip, setSkip] = useState(0);
  useEffect(() => setSkip(0), [q, action, state]);

  const { data: vocab } = useRecouvrementVocab();
  const { data, isLoading } = useRecouvrementActions({ q, action, state, take: PAGE, skip });
  const remove = useRemoveRecouvrement();
  const rows = data?.actions ?? [];

  const del = (row) =>
    remove.mutate(row.id, {
      onSuccess: () => toast.success('Relance supprimée'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-52 flex-1 space-y-1">
            <Label className="text-xs">Rechercher</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Élève, parent…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Action</Label>
            <Select className="w-auto min-w-40" value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="">Toutes</option>
              {(vocab?.actions ?? []).map((a) => (
                <option key={a.code} value={a.code}>{a.label}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">État</Label>
            <Select className="w-auto min-w-32" value={state} onChange={(e) => setState(e.target.value)}>
              <option value="">Tous</option>
              {(vocab?.states ?? []).map((s) => (
                <option key={s.code} value={s.code}>{s.label}</option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !rows.length ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Aucune relance enregistrée.
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Élève</TableHead>
                  <TableHead>Parent</TableHead>
                  <TableHead>Collaborateur</TableHead>
                  <TableHead>Résultat</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Remarque</TableHead>
                  {canWrite && <TableHead />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.action}</TableCell>
                    <TableCell>
                      <div>{a.studentLabel ?? '—'}</div>
                      {a.amountDue != null && (
                        <div className="text-xs text-muted-foreground tabular-nums">
                          dû alors : {money(a.amountDue)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      <div>{a.parentLabel ?? '—'}</div>
                      {a.parentPhone && (
                        <div className="text-xs text-muted-foreground">{a.parentPhone}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {a.collaboratorLabel ?? '—'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={RESULT_TONE[a.result] ?? 'muted'}>{a.result}</Badge>
                      {a.promisedAmount != null && (
                        <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                          promis {money(a.promisedAmount)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {fmt(a.actedAt)}
                    </TableCell>
                    <TableCell className="max-w-xs text-xs text-muted-foreground">
                      {a.remark ?? '—'}
                    </TableCell>
                    {canWrite && (
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" title="Supprimer" onClick={() => del(a)}>
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pager
              skip={skip}
              count={data?.count ?? rows.length}
              shown={rows.length}
              onSkip={setSkip}
              noun="relance"
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/* -------------------------------------------------------------- relance --- */

function RelanceDialog({ dossier, onClose }) {
  const { data: vocab } = useRecouvrementVocab();
  const log = useLogRecouvrement();
  const [action, setAction] = useState('appel');
  const [result, setResult] = useState('injoignable');
  const [remark, setRemark] = useState('');
  const [promisedAmount, setPromisedAmount] = useState('');
  const [promisedAt, setPromisedAt] = useState('');
  const [nextActionAt, setNextActionAt] = useState('');
  const [collaboratorLabel, setCollaboratorLabel] = useState('');

  const submit = () =>
    log.mutate(
      {
        inscriptionId: dossier.inscriptionId,
        action,
        result,
        remark: remark || null,
        promisedAmount: promisedAmount ? Number(promisedAmount) : null,
        promisedAt: promisedAt || null,
        nextActionAt: nextActionAt || null,
        collaboratorLabel: collaboratorLabel || null,
      },
      {
        onSuccess: () => { toast.success('Relance enregistrée'); onClose?.(); },
        onError: (e) => toast.error(e.message || "Échec de l'enregistrement"),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader
        title="Enregistrer une relance"
        description={`${dossier.student} — reste ${money(dossier.totalRest)}`}
      />

      <div className="space-y-3">
        <div className="rounded-xl border border-border/60 bg-muted/25 p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Parent</span>
            <span className="font-medium">{dossier.parentName ?? '—'}</span>
          </div>
          {dossier.parentPhone && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Téléphone</span>
              <a href={`tel:${dossier.parentPhone}`} className="font-medium hover:text-primary">
                {dossier.parentPhone}
              </a>
            </div>
          )}
          {/* Absent quand la relance est ouverte depuis l'agenda, où la ligne
              porte une date de rappel plutôt qu'un nombre de mois. */}
          {dossier.monthsLate != null && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Retard</span>
              <span className="font-medium">{dossier.monthsLate} mois</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Action</Label>
            <Select value={action} onChange={(e) => setAction(e.target.value)}>
              {(vocab?.actions ?? []).map((a) => (
                <option key={a.code} value={a.code}>{a.label}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Résultat</Label>
            <Select value={result} onChange={(e) => setResult(e.target.value)}>
              {(vocab?.results ?? []).map((r) => (
                <option key={r.code} value={r.code}>{r.label}</option>
              ))}
            </Select>
          </div>
        </div>

        {/* Une promesse de paiement est l'issue la plus utile d'un appel : elle
            donne une date à laquelle revenir. */}
        {result === 'promesse' && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Montant promis</Label>
              <Input type="number" min={0} value={promisedAmount} onChange={(e) => setPromisedAmount(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Promis pour le</Label>
              <Input type="date" value={promisedAt} onChange={(e) => setPromisedAt(e.target.value)} />
            </div>
          </div>
        )}

        {/* La date de rappel est ce qui fait revenir le dossier tout seul :
            elle alimente l'agenda du jour. Sans elle, la relance disparaît dans
            l'historique et c'est à quelqu'un de se souvenir. */}
        <div className="space-y-1">
          <Label className="text-xs">Rappeler le</Label>
          <Input type="date" value={nextActionAt} onChange={(e) => setNextActionAt(e.target.value)} />
          <p className="text-xs text-muted-foreground">
            Le dossier réapparaîtra dans « Aujourd'hui » à cette date.
          </p>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Collaborateur</Label>
          <Input
            placeholder="Qui a fait la relance"
            value={collaboratorLabel}
            onChange={(e) => setCollaboratorLabel(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Remarque</Label>
          <Input value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Optionnel" />
        </div>

        <p className="text-xs text-muted-foreground">
          Le montant dû est enregistré automatiquement ({money(dossier.totalRest)}) : c'est ce que
          la famille devait au moment de la relance, et le journal doit rester lisible une fois
          qu'elle aura payé.
        </p>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={log.isPending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={log.isPending}>
          <PhoneCall className="h-4 w-4" />
          {log.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

/**
 * « 51–100 sur 213 », et de quoi avancer.
 *
 * Affiché même sur une page unique : « 12 sur 12 » est l'information qui manque
 * le plus quand on doute d'avoir tout vu. Les boutons, eux, disparaissent
 * quand il n'y a nulle part où aller.
 */
function Pager({ skip, count, shown, onSkip, noun }) {
  const from = count === 0 ? 0 : skip + 1;
  const to = skip + shown;
  const more = to < count;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-4 py-2.5 text-xs text-muted-foreground">
      <span className="tabular-nums">
        {from}–{to} sur {count} {noun}
        {count > 1 ? 's' : ''}
      </span>
      {(skip > 0 || more) && (
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" disabled={skip === 0} onClick={() => onSkip(Math.max(0, skip - PAGE))}>
            <ChevronLeft className="h-3.5 w-3.5" /> Précédent
          </Button>
          <Button size="sm" variant="outline" disabled={!more} onClick={() => onSkip(skip + PAGE)}>
            Suivant <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}

const KPI_TONE = {
  good: 'bg-green-100 text-green-700',
  warn: 'bg-amber-100 text-amber-700',
  neutral: 'bg-primary/10 text-primary',
};

function Kpi({ icon: Icon, label, value, tone = 'neutral' }) {
  return (
    <Card>
      <CardContent className="flex items-start gap-3 p-4">
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', KPI_TONE[tone])}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="truncate text-2xl font-bold tabular-nums">{value}</div>
        </div>
      </CardContent>
    </Card>
  );
}
