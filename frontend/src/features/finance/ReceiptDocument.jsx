import { Printer, X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { formatDate as fmt } from '@/lib/utils';
import { useReceipt } from './finance.api';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

const METHOD_LABEL = {
  cash: 'Espèces',
  cheque: 'Chèque',
  virement: 'Virement',
  carte: 'Carte',
};

/**
 * Le reçu, tel qu'on le remet au parent.
 *
 * Printed by the browser rather than rendered server-side: the app ships no PDF
 * pipeline, and print-to-PDF gives the same document with none of the
 * dependency. `#receipt-print` is the only thing `@media print` keeps on the
 * page (see index.css) — the dialog chrome, the sidebar and the buttons all
 * disappear, so what comes out of the printer is the sheet below and nothing
 * else.
 *
 * A FAMILY payment prints ONE document listing every child under the shared
 * FAM- reference: the parent handed over one sum, and giving them one slip per
 * child would describe the storage rather than what happened at the desk.
 */
export default function ReceiptDocument({ kind, id, onClose }) {
  const { data: receipt, isLoading, isError, error } = useReceipt(kind, id);

  return (
    <Dialog open onClose={onClose} className="max-w-3xl">
      <DialogHeader
        title={receipt?.status === 'pending' ? 'Récépissé' : 'Reçu'}
        description={receipt?.number ?? 'Chargement…'}
      />

      {isLoading ? (
        <p className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Chargement du reçu…
        </p>
      ) : isError ? (
        <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {error?.message || 'Reçu introuvable.'}
        </p>
      ) : (
        <div id="receipt-print" className="rounded-xl border border-border/60 bg-white p-8 text-black">
          {/* En-tête de l'école */}
          <div className="flex items-start justify-between gap-6 border-b border-black/15 pb-5">
            <div>
              <div className="text-lg font-bold">{receipt.school?.name}</div>
              <div className="mt-1 space-y-0.5 text-xs text-black/60">
                {receipt.school?.address && <div>{receipt.school.address}</div>}
                {receipt.school?.ville && <div>{receipt.school.ville}</div>}
                {receipt.school?.phone && <div>Tél. {receipt.school.phone}</div>}
                {receipt.school?.nAutorisation && (
                  <div>Autorisation n° {receipt.school.nAutorisation}</div>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs uppercase tracking-wider text-black/50">
                {receipt.status === 'pending' ? 'Récépissé n°' : 'Reçu n°'}
              </div>
              <div className="text-xl font-bold tabular-nums">{receipt.number}</div>
              <div className="mt-1 text-xs text-black/60">{fmt(receipt.issuedAt)}</div>
            </div>
          </div>

          <h2 className="mt-5 text-base font-semibold">{receipt.title}</h2>

          {/* La mention doit être SUR LE PAPIER, pas seulement à l'écran : c'est
              la feuille que le parent emporte, et elle ne doit pas pouvoir se
              faire passer pour la preuve d'un encaissement qui n'a pas eu lieu. */}
          {receipt.status === 'pending' && (
            <div className="mt-3 rounded-md border-2 border-black/25 bg-black/[0.04] p-3 text-sm">
              <div className="font-bold uppercase tracking-wide">
                Récépissé — encaissement non constaté
              </div>
              <div className="mt-1 text-black/70">
                L'établissement accuse réception du règlement ci-dessous. Il ne vaut pas
                quittance : le compte de la famille ne sera crédité qu'après encaissement
                effectif auprès de la banque.
              </div>
            </div>
          )}

          {receipt.status === 'cancelled' && (
            <div className="mt-3 rounded-md border-2 border-black/40 p-3 text-sm">
              <div className="font-bold uppercase tracking-wide">Règlement annulé</div>
              <div className="mt-1 text-black/70">
                {receipt.cancelReason ? `Motif : ${receipt.cancelReason}` : 'Ce règlement a été annulé.'}
              </div>
            </div>
          )}

          {/* Qui */}
          <div className="mt-3 grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
            <Field label="Reçu de" value={receipt.parentName || '—'} />
            {receipt.parentPhone && <Field label="Téléphone" value={receipt.parentPhone} />}
            {receipt.children?.length > 1 ? (
              <Field label="Élèves" value={`${receipt.children.length} enfants`} />
            ) : (
              <Field label="Élève" value={receipt.student || '—'} />
            )}
            {receipt.level && <Field label="Niveau" value={receipt.level} />}
            {receipt.method && (
              <Field label="Mode de paiement" value={METHOD_LABEL[receipt.method] ?? receipt.method} />
            )}
            {receipt.reference && <Field label="Référence" value={receipt.reference} />}
          </div>

          {/*
            Ce qui est réglé — scolarité.

            Un bloc par enfant, et sous chaque mois le DÉTAIL de ce que la somme
            couvre : scolarité, transport, cantine, et la remise en négatif. Le
            document se contentait du mois et d'un total, si bien qu'un parent
            recevant « octobre 2026 — 1 900 DH » ne pouvait pas savoir ce qu'il
            payait. Il affichait même « octobre 2026 · octobre 2026 », parce
            qu'un mois porte deux échéances.
          */}
          {receipt.children?.length > 0 && (
            <table className="mt-6 w-full text-sm">
              <thead>
                <tr className="border-y border-black/15 text-left text-xs uppercase tracking-wider text-black/50">
                  <th className="py-2">Élève</th>
                  <th className="py-2">Détail du règlement</th>
                  <th className="py-2 text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {receipt.children.map((c) => (
                  <tr key={c.number} className="border-b border-black/10 align-top">
                    <td className="py-2 pr-3">
                      <div className="font-medium">{c.student}</div>
                      <div className="text-xs text-black/50">
                        {[c.level, c.number].filter(Boolean).join(' · ')}
                      </div>
                    </td>
                    <td className="py-2 pr-3">
                      {c.months?.length ? (
                        <div className="space-y-1.5">
                          {c.months.map((m) => (
                            <div key={m.label}>
                              <div className="flex items-baseline justify-between gap-3">
                                <span className="font-medium capitalize">{m.label}</span>
                                <span className="tabular-nums text-black/70">{money(m.amount)}</span>
                              </div>
                              {m.parts?.length > 0 && (
                                <div className="mt-0.5 space-y-0.5 pl-3 text-xs text-black/60">
                                  {m.parts.map((p) => (
                                    <div
                                      key={p.label}
                                      className="flex items-baseline justify-between gap-3"
                                    >
                                      <span>{p.label}</span>
                                      <span className="tabular-nums">{money(p.amount)}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-black/70">Scolarité</span>
                      )}
                    </td>
                    <td className="py-2 text-right font-semibold tabular-nums">{money(c.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Ce qui est réglé — facture d'inscription : ses lignes. */}
          {receipt.lines?.length > 0 && (
            <table className="mt-6 w-full text-sm">
              <thead>
                <tr className="border-y border-black/15 text-left text-xs uppercase tracking-wider text-black/50">
                  <th className="py-2">Désignation</th>
                  <th className="py-2 text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {receipt.lines.map((l, i) => (
                  <tr key={`${l.label}-${i}`} className="border-b border-black/10">
                    <td className="py-2">{l.label}</td>
                    <td className="py-2 text-right tabular-nums">{money(l.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Le total. Sur un reçu de facture, il récapitule TOUT ce que la
              facture a reçu — c'est ce que Receipt.amount signifie. */}
          <div className="mt-6 flex justify-end">
            <div className="w-64 space-y-1">
              {receipt.kind === 'facture' && (
                <>
                  <Row label="Total facturé" value={money(receipt.factureTotal)} />
                  <Row label="Déjà réglé" value={money(receipt.facturePaid)} />
                </>
              )}
              <div className="flex items-baseline justify-between border-t border-black/20 pt-2 text-base font-bold">
                <span>Montant reçu</span>
                <span className="tabular-nums">{money(receipt.amount)}</span>
              </div>
            </div>
          </div>

          {receipt.note && (
            <p className="mt-4 text-xs text-black/60">Remarque : {receipt.note}</p>
          )}

          <div className="mt-10 flex justify-between text-xs text-black/50">
            <span>Reçu émis le {fmt(receipt.issuedAt)}</span>
            <span className="border-t border-black/30 pt-1">Cachet et signature</span>
          </div>
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          <X className="h-4 w-4" /> Fermer
        </Button>
        <Button onClick={() => window.print()} disabled={isLoading || isError}>
          <Printer className="h-4 w-4" /> Imprimer
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-black/45">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-baseline justify-between text-sm text-black/70">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
