import { useEffect, useMemo, useState } from 'react';
import {
  Receipt, Search, Download, Eye, Ban, Check, X, Clock, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { formatDate as fmt, cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import {
  usePaymentsJournal, useValidateReglement, useCancelReglement,
} from './finance.api';
import { levelsResource, academicYearsResource } from '@/lib/resources';
import { downloadCsv, csvMontant } from '@/lib/csv';
import ReceiptDocument from './ReceiptDocument';
import Periodes from './Periodes';

const money = (n) =>
  `${(Number(n) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const METHOD_LABEL = { cash: 'Espèce', cheque: 'Chèque', virement: 'Virement', carte: 'Carte' };
const METHODS = Object.keys(METHOD_LABEL);

const STATUS = [
  { code: '', label: 'Tous' },
  { code: 'validated', label: 'Réglés' },
  { code: 'pending', label: 'En attente' },
  { code: 'cancelled', label: 'Annulés' },
];

/**
 * Les trois états, en APLAT PLEIN.
 *
 * Sur un journal comptable, « réglé », « en attente » et « annulé » ne sont pas
 * des nuances : ce sont trois natures d'argent différentes, dont une n'est pas
 * de l'argent du tout. Une teinte pâle les rapprochait alors que tout le travail
 * consiste à ne pas les confondre.
 */
const ETAT = {
  validated: { label: 'Réglé', pastille: 'bg-emerald-600', rail: 'border-l-transparent' },
  pending: { label: 'En attente', pastille: 'bg-amber-500', rail: 'border-l-amber-500' },
  cancelled: { label: 'Annulé', pastille: 'bg-red-600', rail: 'border-l-red-600' },
};

const PAGE = 25;

/**
 * Journal des paiements — le registre comptable de l'école.
 *
 * Un journal, pas une liste de recettes : il porte TOUT ce qui a été saisi, y
 * compris ce qui a été annulé et ce qui attend d'être constaté en banque. C'est
 * ce qui le rend consultable en fin de mois — « pourquoi ce chèque de 34 200
 * n'est-il pas sur le compte ? » se répond ici, avec un motif et une date, ou
 * ne se répond pas du tout.
 *
 * D'où les trois sommes du récapitulatif plutôt qu'un total unique. « 427 750 »
 * ne dit pas si les 35 600 de chèques annulés sont dedans, et c'est exactement
 * la question qu'on pose au comptable.
 *
 * ------------------------------------------------------------------------
 * CE QU'IL N'EST PAS : « SUIVI FINANCIER ».
 * ------------------------------------------------------------------------
 * L'autre écran regroupe ce qu'on va CHERCHER — un reçu à réimprimer, un impayé
 * à relancer, un rapport, un avoir. Celui-ci ne répond qu'à une question :
 * qu'est-ce qui est entré, et qu'est-il devenu. Les deux se recoupent sur les
 * règlements en attente, que les deux affichent : ici noyés dans le registre,
 * là-bas seuls et triés par ancienneté, parce qu'un chèque oublié dans un
 * tiroir n'apparaît dans aucune liste de recettes.
 */
export default function PaymentsJournalPage() {
  const canValidate = useAuthStore((s) => s.can('finance:validate'));
  const me = useAuthStore((s) => s.user);

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('');
  const [levelId, setLevelId] = useState('');
  const [academicYearId, setAcademicYearId] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [skip, setSkip] = useState(0);

  // Le champ de recherche ne doit pas déclencher une requête par frappe.
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const filters = { from, to, method, status, levelId, academicYearId, q };
  useEffect(() => setSkip(0), [from, to, method, status, levelId, academicYearId, q]);

  const { data, isLoading } = usePaymentsJournal(filters);
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();

  const [receipt, setReceipt] = useState(null); // le document à ouvrir
  const [cancelling, setCancelling] = useState(null); // la ligne à annuler

  const validate = useValidateReglement();
  // Mémoïsé : `?? []` fabrique un tableau neuf à chaque rendu tant que la
  // requête n'a rien retourné, ce qui relançait le découpage en pages en boucle.
  const rows = useMemo(() => data?.payments ?? [], [data]);
  const totals = data?.totals ?? { regle: 0, attente: 0, annule: 0, total: 0 };
  const byMethod = data?.byMethod ?? {};

  // La pagination est côté écran : le serveur renvoie l'ensemble filtré parce
  // que les récapitulatifs du bas portent sur TOUT, pas sur la page affichée.
  const page = useMemo(() => rows.slice(skip, skip + PAGE), [rows, skip]);

  const active = from || to || method || status || levelId || academicYearId || search;
  const reset = () => {
    setFrom(''); setTo(''); setMethod(''); setStatus('');
    setLevelId(''); setAcademicYearId(''); setSearch('');
  };

  const doValidate = (r) =>
    validate.mutate(
      { kind: r.kind, id: r.id, actorLabel: me?.name ?? me?.email ?? null },
      {
        onSuccess: () => toast.success('Règlement validé'),
        onError: (e) => toast.error(e.message || 'Échec de la validation'),
      }
    );

  /** L'export : ce que le comptable ouvre dans son tableur. */
  /**
   * L'export, pour un tableur FRANÇAIS.
   *
   * Les montants passent par `csvMontant` : écrits `1234.5`, avec un point,
   * ils étaient lus comme du TEXTE par un Excel français et la colonne ne
   * s'additionnait pas — or additionner la colonne est toute la raison
   * d'exporter ce journal.
   */
  const exportCsv = () => {
    downloadCsv(
      'journal-reglements',
      [
        'Matricule', 'Élève', 'Parent', 'N° de reçu', 'Mode de paiement', 'Montant',
        'État', 'Promotion', 'Date de paiement', 'Détails', 'Date de saisie',
        'Saisi par', "Motif d'annulation",
      ],
      rows.map((r) => [
        r.matricule ?? '', r.student ?? '', r.parentName ?? '', r.label ?? '',
        METHOD_LABEL[r.method] ?? r.method,
        // Une annulation s'exporte en NÉGATIF, comme elle s'affiche : un
        // tableur qui additionne la colonne doit retomber sur le résultat.
        csvMontant(r.status === 'cancelled' ? -r.amount : r.amount),
        STATUS.find((s) => s.code === r.status)?.label ?? r.status,
        r.promotion ?? '', r.paidAt ? fmt(r.paidAt) : '', r.detail ?? '',
        r.recordedAt ? fmt(r.recordedAt) : '', r.recordedByLabel ?? '',
        r.cancelReason ?? '',
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* ================================================= l'en-tête du journal
          Le total acquis, ce qui attend la banque et ce qui a été annulé, dans
          l'ordre où le comptable les cite. Un total unique se lit vite et se
          lit faux : il ne dit pas ce qu'il contient. */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            {/* L'ÉCRAN PORTE LE NOM QU'IL A DANS LE MENU.
                Le titre disait « Suivi des encaissements » sous une entrée de
                menu « Journal des paiements », à côté d'un autre écran nommé
                « Suivi financier » : trois noms pour deux écrans, et l'on ne
                savait plus lequel on regardait. Le titre reprend donc le libellé
                du menu, mot pour mot, et la phrase dit ce que celui-ci fait DE
                PLUS que l'autre. */}
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <Receipt className="h-4 w-4" /> Gestion financière
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                Journal des paiements
              </h1>
              <p className="mt-1 max-w-2xl text-sm opacity-90">
                Le registre comptable : <strong>tout</strong> ce qui a été saisi, y compris ce qui
                attend la banque et ce qui a été annulé. Pour retrouver un reçu ou relancer un
                impayé, allez dans Suivi financier.
              </p>
            </div>
            <Button
              variant="outline"
              className="border-white/30 bg-white/15 text-primary-foreground hover:bg-white/25 hover:text-primary-foreground"
              onClick={exportCsv}
              disabled={!rows.length}
            >
              <Download className="h-4 w-4" /> Exporter
            </Button>
          </div>

          {/* LES TROIS SOMMES SONT TOUJOURS LÀ, MÊME À ZÉRO.
              Elles n'apparaissaient que non nulles : l'écran affichait alors un
              chiffre unique, qu'on lisait comme le total de tout — sans moyen de
              savoir si les chèques en attente étaient dedans. Une case à zéro
              n'est pas du bruit, c'est la réponse « rien n'attend la banque ».
              Elles se lisent comme une soustraction, dans cet ordre. */}
          {!isLoading && rows.length > 0 && (
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <Somme
                principal
                label="Acquis à l'école"
                aide="Encaissé et constaté, annulations déduites"
                montant={money(totals.total)}
              />
              <Somme
                icone={Clock}
                label="En attente de banque"
                aide="Chèques et virements pas encore constatés — ce n'est pas encore de l'argent"
                montant={money(totals.attente)}
                ton={totals.attente > 0 ? 'attente' : null}
              />
              <Somme
                label="Annulé"
                aide="Déjà déduit du montant acquis"
                montant={totals.annule ? `−${money(Math.abs(totals.annule))}` : money(0)}
                ton={totals.annule ? 'annule' : null}
              />
            </div>
          )}
        </div>
      </Card>

      {/* ============================================== chercher, puis affiner
          L'ÉTAT PASSE DEVANT, ET HORS DE SA LISTE DÉROULANTE. C'est la question
          qu'on pose au journal neuf fois sur dix — « montre-moi ce qui attend »,
          « montre-moi les annulés » — et c'est aussi la seule qui change le sens
          de tous les chiffres au-dessus. Repliée dans un menu parmi six, elle ne
          disait pas quelle vue on regardait ; en boutons, l'état courant se lit
          sans rien ouvrir. Le reste ne sert qu'à réduire, et reste en retrait. */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-56 flex-1 space-y-1">
              <Label className="text-xs">Chercher un règlement</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="h-11 pl-9"
                  placeholder="Élève, parent, matricule ou n° de reçu…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">État</Label>
              <div className="flex flex-wrap gap-1 rounded-xl bg-muted p-1">
                {STATUS.map((s) => (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => setStatus(s.code)}
                    className={cn(
                      'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition',
                      status === s.code
                        ? 'bg-card text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {s.code && (
                      <span className={cn('h-2 w-2 rounded-full', ETAT[s.code]?.pastille)} />
                    )}
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3 border-t border-border/60 pt-3">
            <div className="space-y-1">
              <Label className="text-xs">Année scolaire</Label>
              <Select className="h-10 w-auto min-w-36" value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)}>
                <option value="">Toutes</option>
                {(years ?? []).map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Classe / niveau</Label>
              <Select className="h-10 w-auto min-w-36" value={levelId} onChange={(e) => setLevelId(e.target.value)}>
                <option value="">Tous</option>
                {(levels ?? []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Mode de paiement</Label>
              <Select className="h-10 w-auto min-w-32" value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="">Tous</option>
                {METHODS.map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
              </Select>
            </div>
            {/* Les deux dates forment UNE période : séparées par deux libellés
                « Du » et « Au » posés comme deux filtres distincts, elles se
                remplissaient à moitié. */}
            <div className="space-y-1">
              <Label className="text-xs">Période de paiement</Label>
              <div className="flex items-center gap-1.5">
                <Input type="date" className="h-10 w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
                <span className="text-sm text-muted-foreground">→</span>
                <Input type="date" className="h-10 w-40" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
            </div>
            {active && (
              <Button variant="outline" size="sm" onClick={reset}>
                <X className="h-3.5 w-3.5" /> Réinitialiser
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-2.5">
          <div className="h-16 animate-pulse rounded-2xl bg-muted/60" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-muted/60" />
          ))}
        </div>
      ) : !rows.length ? (
        <Card className="rounded-2xl">
          <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
            <Receipt className="h-10 w-10 opacity-40" />
            <p className="text-base font-semibold">
              Aucun règlement {active ? 'pour ces critères' : 'enregistré'}
            </p>
            <p className="max-w-lg text-sm text-muted-foreground">
              {active
                ? "Le journal ne retient que ce qui a été saisi : élargissez la période ou retirez un filtre — l'état « Annulés », en particulier, exclut tout le reste."
                : "Une ligne apparaît ici dès qu'un paiement est encaissé au comptoir. Rien n'a encore été enregistré."}
            </p>
            {active && (
              <Button variant="outline" className="mt-2" onClick={reset}>
                Réinitialiser les filtres
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden rounded-2xl">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    {/* ONZE COLONNES NE TENAIENT PAS, ET C'EST LA DERNIÈRE —
                        celle qui porte « Valider » — qui sortait de l'écran.
                        Huit tiennent, parce que ce qui se lit ensemble est
                        rangé ensemble : le matricule sous le nom de l'élève, la
                        promotion sous le n° de reçu, la saisie sous le paiement.
                        Rien n'a disparu, tout a changé de place. */}
                    <TableRow>
                      <TableHead className="w-[21%]">Élève</TableHead>
                      <TableHead className="w-[11%]">N° de reçu</TableHead>
                      <TableHead className="w-[9%]">Mode / état</TableHead>
                      <TableHead className="w-[10%] text-right">Montant (DH)</TableHead>
                      <TableHead className="w-[15%]">Ce que ça couvre</TableHead>
                      <TableHead className="w-[13%]">Payé le</TableHead>
                      <TableHead className="w-[10%]">Annulation</TableHead>
                      {/* La colonne des boutons a une largeur À ELLE : sans
                          elle, « Valider » était poussé hors du cadre — le seul
                          endroit du tableau où l'on agit. */}
                      <TableHead className="w-[11%] text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {page.map((r) => {
                      const cancelled = r.status === 'cancelled';
                      const pending = r.status === 'pending';
                      const etat = ETAT[r.status] ?? ETAT.validated;
                      return (
                        <TableRow
                          key={`${r.kind}-${r.id}`}
                          className={cancelled ? 'bg-destructive/[0.03]' : ''}
                        >
                          {/* Le liseré ne s'allume que sur l'exception : un rail
                              sur chaque ligne ne distinguerait plus rien. */}
                          <TableCell className={cn('border-l-4 text-sm', etat.rail)}>
                            <div className="font-semibold leading-tight">{r.student ?? '—'}</div>
                            <div className="mt-0.5 text-xs leading-tight text-muted-foreground">
                              {/* Un chèque tendu pour plusieurs enfants est UNE
                                  ligne : le dire, sinon le montant surprend. Et
                                  dans ce cas on tait les matricules — deux ou
                                  trois d'affilée faisaient trois lignes de plus
                                  pour un numéro qu'on ne lit pas ici. */}
                              {r.childCount > 1 ? (
                                <>
                                  <span className="font-semibold text-foreground">
                                    {r.childCount} enfants
                                  </span>
                                  {r.parentName && <> · {r.parentName}</>}
                                </>
                              ) : (
                                <>
                                  {r.matricule && <span className="tabular-nums">{r.matricule}</span>}
                                  {r.matricule && r.parentName ? ' · ' : ''}
                                  {r.parentName ?? ''}
                                </>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs">
                            <div className="font-medium">{r.label ?? '—'}</div>
                            {r.reference && (
                              <div className="text-muted-foreground">N° {r.reference}</div>
                            )}
                            {r.promotion && (
                              <div className="text-muted-foreground tabular-nums">{r.promotion}</div>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs">
                            <div>{METHOD_LABEL[r.method] ?? r.method}</div>
                            {/* L'état en aplat plein, sous le mode : les deux se
                                lisent ensemble — « chèque, en attente » est une
                                seule information au comptoir. */}
                            <span
                              className={cn(
                                'mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold text-white',
                                etat.pastille
                              )}
                            >
                              {etat.label}
                            </span>
                          </TableCell>
                          {/* Le montant d'une annulation est NÉGATIF : c'est ce
                              qu'il faut soustraire pour retomber sur la caisse. */}
                          <TableCell
                            className={cn(
                              'whitespace-nowrap text-right text-[15px] font-bold tabular-nums',
                              cancelled && 'text-destructive',
                              pending && 'text-amber-600'
                            )}
                          >
                            {cancelled ? `−${money(r.amount)}` : money(r.amount)}
                          </TableCell>
                          {/* Les dix mois d'un échéancier tenaient en toutes
                              lettres et faisaient à eux seuls la hauteur de la
                              ligne. Le compte et les bornes suffisent ; la liste
                              entière reste dans l'infobulle. */}
                          <TableCell className="text-xs text-muted-foreground">
                            <Periodes detail={r.detail} />
                          </TableCell>
                          <TableCell className="text-xs">
                            <div className="whitespace-nowrap font-medium tabular-nums">
                              {fmt(r.paidAt)}
                            </div>
                            {/* La saisie sous le paiement : deux dates qui ne
                                disent pas la même chose, mais qu'on ne compare
                                que l'une à côté de l'autre.
                                Cette sous-ligne a le DROIT de revenir à la ligne :
                                insécable, « saisi le … · Caissier test » imposait
                                sa longueur à toute la colonne et poussait les
                                boutons hors du cadre. */}
                            <div className="text-[11px] leading-tight text-muted-foreground">
                              saisi le {fmt(r.recordedAt)}
                              {r.recordedByLabel && <> · {r.recordedByLabel}</>}
                            </div>
                          </TableCell>
                          <TableCell className="max-w-48 text-xs">
                            {cancelled ? (
                              <>
                                <div className="font-semibold text-destructive">
                                  {r.cancelReason || 'Motif non renseigné'}
                                </div>
                                {/* La date d'annulation suit son motif : « quand,
                                    et pourquoi » est une seule question. */}
                                {r.cancelledAt && (
                                  <div className="text-[11px] text-muted-foreground">
                                    {fmt(r.cancelledAt)}
                                  </div>
                                )}
                              </>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              {r.kind !== 'facture' && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Voir le document"
                                  onClick={() => setReceipt({ kind: r.kind, id: r.id })}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {canValidate && pending && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  title="Constater l'encaissement"
                                  onClick={() => doValidate(r)}
                                  disabled={validate.isPending}
                                >
                                  <Check className="h-3.5 w-3.5" /> Valider
                                </Button>
                              )}
                              {canValidate && !cancelled && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Annuler ce règlement"
                                  onClick={() => setCancelling(r)}
                                >
                                  <Ban className="h-3.5 w-3.5 text-destructive" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-4 py-2.5 text-xs text-muted-foreground">
                <span className="tabular-nums">
                  {skip + 1}–{skip + page.length} sur {rows.length} règlements
                </span>
                {(skip > 0 || skip + PAGE < rows.length) && (
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" disabled={skip === 0} onClick={() => setSkip(Math.max(0, skip - PAGE))}>
                      <ChevronLeft className="h-3.5 w-3.5" /> Précédent
                    </Button>
                    <Button size="sm" variant="outline" disabled={skip + PAGE >= rows.length} onClick={() => setSkip(skip + PAGE)}>
                      Suivant <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <SummaryByMethod byMethod={byMethod} totals={totals} />
        </>
      )}

      {receipt && <ReceiptDocument {...receipt} onClose={() => setReceipt(null)} />}
      {cancelling && (
        <CancelDialog row={cancelling} actorLabel={me?.name ?? me?.email ?? null} onClose={() => setCancelling(null)} />
      )}
    </div>
  );
}

/**
 * Le récapitulatif par mode de règlement.
 *
 * Trois colonnes, parce qu'un total unique ne dit pas ce qu'il contient. Ce qui
 * est RÉGLÉ est de l'argent en caisse ; ce qui est ANNULÉ est ce qu'il faut en
 * retrancher ; ce qui est EN ATTENTE n'est encore rien, et figure à part pour
 * qu'on ne le confonde pas avec une recette.
 */
/**
 * Une des trois sommes de l'en-tête.
 *
 * Chacune porte sa définition en toutes lettres sous le montant. « Acquis à
 * l'école » et « En attente de banque » se ressemblent assez pour qu'on
 * additionne mentalement les deux — ce qui est précisément l'erreur : un chèque
 * en attente n'est pas encore de l'argent. Une ligne d'explication vaut mieux
 * qu'une infobulle que personne ne survole.
 */
function Somme({ label, aide, montant, principal, ton, icone: Icone }) {
  return (
    <div
      className={cn(
        'rounded-xl px-3.5 py-2.5',
        principal ? 'bg-white/20' : 'bg-white/10',
        ton === 'attente' && 'ring-1 ring-inset ring-amber-300/60',
        ton === 'annule' && 'ring-1 ring-inset ring-red-300/50'
      )}
    >
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide opacity-80">
        {Icone && <Icone className="h-3.5 w-3.5" />} {label}
      </p>
      <p
        className={cn(
          'mt-0.5 font-bold leading-none tabular-nums',
          principal ? 'text-3xl' : 'text-xl'
        )}
      >
        {montant} <span className={cn('font-semibold opacity-80', principal ? 'text-base' : 'text-sm')}>DH</span>
      </p>
      <p className="mt-1 text-[11px] leading-snug opacity-75">{aide}</p>
    </div>
  );
}

function SummaryByMethod({ byMethod, totals }) {
  const rows = METHODS.filter((m) => byMethod[m]).map((m) => ({ method: m, ...byMethod[m] }));
  if (!rows.length) return null;

  return (
    <Card className="overflow-hidden rounded-2xl">
      <CardContent className="p-0">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/60 px-5 py-3">
          <span className="text-sm font-semibold">Récapitulatif par mode de règlement</span>
          <span className="text-xs text-muted-foreground">Montants en DH</span>
        </div>
        {/* `Table` porte déjà son propre conteneur de défilement horizontal. */}
        <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mode de règlement</TableHead>
                <TableHead className="text-right">Réglé</TableHead>
                <TableHead className="text-right">En attente</TableHead>
                <TableHead className="text-right">Annulé</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.method}>
                  <TableCell className="whitespace-nowrap font-medium">
                    {METHOD_LABEL[r.method] ?? r.method}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{money(r.regle)}</TableCell>
                  <TableCell className="text-right tabular-nums text-amber-600">
                    {r.attente ? money(r.attente) : '—'}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-destructive">
                    {r.annule ? `−${money(r.annule)}` : '—'}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{money(r.total)}</TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/60">
                <TableCell className="whitespace-nowrap font-bold">Total des recettes</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{money(totals.regle)}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums text-amber-600">
                  {totals.attente ? money(totals.attente) : '—'}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums text-destructive">
                  {totals.annule ? `−${money(totals.annule)}` : '—'}
                </TableCell>
                <TableCell className="text-right text-base font-bold tabular-nums">
                  {money(totals.total)}
                </TableCell>
              </TableRow>
            </TableBody>
        </Table>
        <p className="border-t border-border/60 px-5 py-3 text-xs text-muted-foreground">
          Le total est ce qui est acquis à l'école : les annulations en sont déduites, et les
          règlements en attente n'y figurent pas — un chèque non constaté n'est pas une recette.
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * Annuler un règlement.
 *
 * Le motif est obligatoire, ici comme côté serveur. Un journal d'annulations
 * sans motifs ne répond à aucune des questions pour lesquelles on le consulte.
 */
function CancelDialog({ row, actorLabel, onClose }) {
  const cancel = useCancelReglement();
  const [reason, setReason] = useState('');
  const valid = reason.trim().length >= 3;

  const submit = () =>
    cancel.mutate(
      { kind: row.kind, id: row.id, reason: reason.trim(), actorLabel },
      {
        onSuccess: () => { toast.success('Règlement annulé'); onClose?.(); },
        onError: (e) => toast.error(e.message || "Échec de l'annulation"),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-md">
      <DialogHeader
        title="Annuler ce règlement"
        description={`${row.label ?? ''} — ${row.student ?? ''}`}
      />

      <div className="space-y-3">
        {/* La somme en grand, avant tout le reste : c'est elle qu'on vérifie
            deux fois avant d'annuler, et elle se perdait dans la phrase de
            l'en-tête. */}
        <div className="rounded-2xl border border-destructive/30 bg-destructive/[0.04] px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Montant annulé
          </p>
          <p className="text-2xl font-bold tabular-nums text-destructive">
            −{money(row.amount)} <span className="text-base font-semibold">DH</span>
          </p>
        </div>

        <div className="rounded-2xl border border-border/60 bg-muted/25 p-3 text-sm">
          <p>
            La ligne ne sera pas supprimée : elle restera au journal, éteinte, avec ce motif.
          </p>
          <p className="mt-1 text-muted-foreground">
            {row.status === 'validated'
              ? "La somme retournera au solde de la famille, qui redeviendra exigible."
              : "La réservation sera levée : le montant redeviendra encaissable."}
          </p>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Motif d'annulation</Label>
          <Input
            autoFocus
            className="h-11"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Chèque sans provision, erreur de date de paiement…"
          />
          <p className="text-xs text-muted-foreground">
            Trois caractères au minimum — le motif est ce qu'on relira dans six mois.
          </p>
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={cancel.isPending}>
          <X className="h-4 w-4" /> Fermer
        </Button>
        <Button variant="destructive" onClick={submit} disabled={!valid || cancel.isPending}>
          <Ban className="h-4 w-4" />
          {cancel.isPending ? 'Annulation…' : "Annuler le règlement"}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
