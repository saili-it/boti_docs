import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Wallet, ArrowLeft, FileText, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import { inscriptionsResource } from '@/lib/resources';
import { useAuthStore } from '@/stores/auth.store';
import DossierManager from '@/features/schooling/DossierManager';
import FactureBuilder from './FactureBuilder';
import EncaissementDialog from './EncaissementDialog';
import { useEncaissements, useRemoveEncaissement } from './finance.api';
import { formatDate as fmt } from '@/lib/utils';
import { toast } from '@/stores/toast.store';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

const STATUS_TABS = [
  { value: 'pending_validation', label: 'À facturer' },
  { value: 'validated', label: 'À encaisser' },
  { value: 'completed', label: 'Réglées' },
  { value: 'all', label: 'Toutes' },
  // The scolarité cash journal, not a dossier status — kept in the same strip
  // because it is the same question: "what money came in?".
  { value: 'journal', label: 'Journal scolarité' },
];
const STATUS_LABEL = { pending_validation: 'à facturer', validated: 'à payer', completed: 'réglée' };
const statusVariant = (s) =>
  s === 'completed' ? 'success' : s === 'pending_validation' ? 'secondary' : 'warning';

/**
 * Encaissements — the FINANCE-owned view of validated inscription dossiers. Here
 * the finance team records payments and signs (→ reçu + élève). Separate from the
 * reception's inscription management. Guarded by `finance:read` (write for actions).
 * A dossier can be deep-linked via ?dossier=<inscriptionId> (from the fiche).
 */
export default function EncaissementsPage() {
  const canWrite = useAuthStore((s) => s.can('finance:write'));
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState('pending_validation');
  const openId = params.get('dossier');
  // The dossier whose scolarité we're encaissant, if the dialog is open.
  const [encaissing, setEncaissing] = useState(null);

  const isJournal = status === 'journal';

  // Finance only cares about dossiers that have a facture: validated + completed.
  const { data: inscriptions, isLoading } = inscriptionsResource.useList({
    type: 'new',
    ...(status === 'all' || isJournal ? {} : { status }),
  });

  // When deep-linked to a dossier, make sure it's found regardless of the tab.
  const { data: allDossiers } = inscriptionsResource.useList({ type: 'new' });
  const open = openId ? (allDossiers || []).find((i) => i.id === openId) : null;

  const setDossier = (id) => {
    const next = new URLSearchParams(params);
    if (id) next.set('dossier', id);
    else next.delete('dossier');
    setParams(next);
  };

  // Detail view: one dossier's payment/signature.
  if (openId) {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={() => setDossier(null)} title="Retour">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-lg font-semibold">
              {open ? `${open.lastName} ${open.firstName}` : 'Dossier'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {open ? `${open.level?.labelFr ?? ''} · ${open.academicYear?.label ?? ''}` : ''} — encaissement & signature
            </p>
          </div>
        </div>

        {/* Secretary note (from the prospect) — visible to finance. */}
        {open?.prospect?.note && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <FileText className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-medium">Note du secrétaire</div>
              <div className="whitespace-pre-wrap">{open.prospect.note}</div>
            </div>
          </div>
        )}

        <Card>
          <CardContent className="pt-6">
            {open && !open.facture ? (
              // Not yet billed: finance picks services + remise and generates the facture.
              <FactureBuilder inscription={open} canWrite={canWrite} onGenerated={() => setStatus('validated')} />
            ) : (
              // Billed: record payments + sign.
              <DossierManager inscriptionId={openId} canWrite={canWrite} />
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // List view.
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold">Encaissements</h1>
        <p className="text-sm text-muted-foreground">
          Dossiers reçus de l'accueil : choisissez les services et générez la facture, puis
          enregistrez les paiements et signez pour émettre le reçu et créer l'élève.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => (
          <Button key={t.value} variant={status === t.value ? 'default' : 'outline'} size="sm"
            onClick={() => setStatus(t.value)}>
            {t.label}
          </Button>
        ))}
      </div>

      {isJournal ? (
        <EncaissementsJournal canWrite={canWrite} />
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !inscriptions?.length ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Aucun dossier {status === 'validated' ? 'à encaisser' : status === 'completed' ? 'réglé' : ''}.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Élève</TableHead>
                  <TableHead>Niveau</TableHead>
                  <TableHead>Facture</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Payé</TableHead>
                  <TableHead>Reste</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inscriptions.map((ins) => {
                  const f = ins.facture;
                  const reste = f ? Math.max(0, f.totalAmount - f.paidAmount) : 0;
                  return (
                    <TableRow key={ins.id} className="cursor-pointer hover:bg-muted/40"
                      onClick={() => setDossier(ins.id)}>
                      <TableCell className="font-medium">{ins.lastName} {ins.firstName}</TableCell>
                      <TableCell>{ins.level?.labelFr ?? '—'}</TableCell>
                      <TableCell>{f?.number ?? '—'}</TableCell>
                      <TableCell>{f ? money(f.totalAmount) : '—'}</TableCell>
                      <TableCell>{f ? money(f.paidAmount) : '—'}</TableCell>
                      <TableCell className={reste > 0 ? 'text-amber-600' : 'text-green-700'}>
                        {f ? money(reste) : '—'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(ins.status)}>{STATUS_LABEL[ins.status] ?? ins.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          {/* Scolarité is collected on its own échéancier, so it
                              is available as soon as the dossier is billed. */}
                          {canWrite && f && (
                            <Button size="sm" variant="outline"
                              onClick={(e) => { e.stopPropagation(); setEncaissing(ins); }}>
                              <Plus className="mr-1 h-3.5 w-3.5" /> Encaisser
                            </Button>
                          )}
                          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setDossier(ins.id); }}>
                            <Wallet className="mr-1 h-3.5 w-3.5" /> Ouvrir
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {encaissing && (
        <EncaissementDialog inscription={encaissing} onClose={() => setEncaissing(null)} />
      )}
    </div>
  );
}

/**
 * The scolarité cash journal — every encaissement across the école, most recent
 * first, with the months each one settled. Separate from the facture payments
 * journal (Journal des paiements), which covers the inscription commande.
 */
function EncaissementsJournal({ canWrite }) {
  const { data, isLoading } = useEncaissements();
  const remove = useRemoveEncaissement();

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  if (!data?.encaissements?.length) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Aucun encaissement de scolarité enregistré.
        </CardContent>
      </Card>
    );
  }

  const del = (row) =>
    remove.mutate(row.id, {
      onSuccess: () => toast.success('Encaissement supprimé — les mois redeviennent dus'),
      onError: (e) => toast.error(e.message || 'Échec'),
    });

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="mb-3 flex flex-wrap items-baseline gap-3 text-sm">
          <span className="text-muted-foreground">{data.count} encaissement(s)</span>
          <span className="font-semibold">Total : {money(data.total)}</span>
          {Object.entries(data.byMethod || {}).map(([m, v]) => (
            <Badge key={m} variant="muted">{m} : {money(v)}</Badge>
          ))}
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>N°</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Élève</TableHead>
              <TableHead>Mois réglés</TableHead>
              <TableHead>Méthode</TableHead>
              <TableHead className="text-right">Montant</TableHead>
              {canWrite && <TableHead />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.encaissements.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="font-medium">{e.number}</TableCell>
                <TableCell>{fmt(e.paidAt)}</TableCell>
                <TableCell>
                  {e.inscription?.lastName} {e.inscription?.firstName}
                  <span className="ml-1 text-xs text-muted-foreground">
                    {e.inscription?.level?.labelFr ?? ''}
                  </span>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {(e.allocations || []).map((a) => a.echeance?.label).filter(Boolean).join(' · ') || '—'}
                </TableCell>
                <TableCell>{e.method}</TableCell>
                <TableCell className="text-right font-medium">{money(e.amount)}</TableCell>
                {canWrite && (
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" title="Supprimer" onClick={() => del(e)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
