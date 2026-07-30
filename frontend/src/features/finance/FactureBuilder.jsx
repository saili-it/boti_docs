import { useMemo, useState } from 'react';
import { Receipt, Check, Lock, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import {
  computeRemises,
  isLineDiscountable,
  remiseLabel,
  appliesToMonthly,
  TUITION_DISCOUNT_POLICY,
} from '@/lib/remise';
import { useGrilleServices, useGenerateFacture, discountsResource } from './finance.api';
import { toast } from '@/stores/toast.store';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

/**
 * Finance step: build the facture for a not-yet-billed inscription. The finance
 * team picks the optionnel services (obligatoires pre-checked from the grille),
 * picks a remise from the catalogue (Tarification → Remises), sees the live total
 * (services + mandatory scolarité − remise), then generates the facture. After
 * that the dossier moves to the payment/signature stage. `inscription` = the
 * pending dossier; `onGenerated` runs after a successful generation.
 *
 * The remise is sent as an id only: the server re-reads its value, type and motif
 * from the catalogue, so nothing here can invent a percentage.
 */
export default function FactureBuilder({ inscription, canWrite, onGenerated }) {
  const levelId = inscription.level?.id ?? inscription.levelId;
  const { data: grille } = useGrilleServices(levelId);
  const services = grille?.services;
  const monthlyTuition = grille?.monthlyTuition ?? 0;
  const generate = useGenerateFacture();

  // A remise "admin" may only be granted by a holder of finance:discountAdmin.
  const canDiscountAdmin = useAuthStore((s) => s.can('finance:discountAdmin'));
  const { data: allDiscounts } = discountsResource.useList();

  // Only active remises the current user is actually allowed to grant.
  const discounts = useMemo(
    () =>
      (allDiscounts || []).filter(
        (d) => d.isActive !== false && (d.tier !== 'admin' || canDiscountAdmin)
      ),
    [allDiscounts, canDiscountAdmin]
  );
  const hiddenAdminCount = useMemo(
    () =>
      canDiscountAdmin
        ? 0
        : (allDiscounts || []).filter((d) => d.isActive !== false && d.tier === 'admin').length,
    [allDiscounts, canDiscountAdmin]
  );

  const [chosen, setChosen] = useState(() => new Set()); // optionnel serviceIds
  // Several remises may apply at once (fratrie + personnel…). Each is computed
  // on the original base, so ticking them in any order gives the same total.
  const [picked, setPicked] = useState(() => new Set());

  const toggleIn = (setter) => (id) =>
    setter((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const toggle = toggleIn(setChosen);
  const togglePicked = toggleIn(setPicked);

  const selected = useMemo(
    () => discounts.filter((d) => picked.has(d.id)),
    [discounts, picked]
  );

  /**
   * The billed lines, mirroring what the server builds: the retained services
   * plus the mandatory scolarité (1er + dernier mois). Each carries its service's
   * discountPolicy so the remise base matches the backend exactly — previewing on
   * services alone used to understate the remise on every percentage.
   */
  const lines = useMemo(() => {
    const out = (services || [])
      .filter((s) => s.obligatoire || chosen.has(s.serviceId))
      .map((s) => ({
        key: s.serviceId,
        // serviceId lets a remise target this line specifically.
        serviceId: s.serviceId,
        label: s.name,
        amount: Number(s.price) || 0,
        obligatoire: s.obligatoire,
        discountPolicy: s.discountPolicy ?? 'standard',
      }));
    if (monthlyTuition > 0) {
      for (const label of ['Scolarité — 1er mois', 'Scolarité — dernier mois']) {
        out.push({
          key: label,
          serviceId: null,
          label,
          amount: Number(monthlyTuition) || 0,
          obligatoire: true,
          discountPolicy: TUITION_DISCOUNT_POLICY,
          // These two ARE échéancier months, collected up front — so a remise
          // granted "chaque mois" reduces them here too.
          monthlyScope: true,
        });
      }
    }
    return out;
  }, [services, chosen, monthlyTuition]);

  const subtotal = useMemo(() => lines.reduce((sum, l) => sum + l.amount, 0), [lines]);
  const servicesSubtotal = useMemo(
    () => (services || []).filter((s) => s.obligatoire || chosen.has(s.serviceId))
      .reduce((sum, s) => sum + (Number(s.price) || 0), 0),
    [services, chosen]
  );

  /**
   * The remises billed on THIS facture, priced exactly as the server will: each
   * on the original base, the sum clamped so the total can never go negative.
   * All of them are passed in — computeRemises decides what each one reaches, and
   * a "chaque mois" remise reaches only the 1er/dernier mois lines.
   */
  const { remises: applied, total: remise, clamped } = useMemo(
    () =>
      computeRemises(
        lines,
        selected.map((d) => ({
          id: d.id,
          label: d.reason?.name ?? d.name,
          value: Number(d.value),
          type: d.type,
          tier: d.tier,
          recurrence: d.defaultRecurrence,
          serviceId: d.defaultServiceId ?? null,
        }))
      ),
    [lines, selected]
  );

  // Ticked and recurring: on this facture they only reduce the 1er/dernier mois,
  // then come back on every remaining month of the échéancier.
  const monthlyOnly = useMemo(
    () => selected.filter((d) => d.defaultRecurrence === 'monthly'),
    [selected]
  );
  // Lines no ticked remise may reduce — they stay at full price.
  const protectedAmount = useMemo(
    () =>
      lines.reduce(
        (sum, l) =>
          applied.some((r) => isLineDiscountable(l.discountPolicy, r.tier)) ? sum : sum + l.amount,
        0
      ),
    [lines, applied]
  );

  const submit = () => {
    generate.mutate(
      {
        inscriptionId: inscription.id,
        serviceIds: [...chosen],
        // Ids only: the server re-reads each value/type/motif from the catalogue.
        discounts: [...picked].map((id) => ({ discountId: id })),
      },
      {
        onSuccess: () => { toast.success('Facture générée'); onGenerated?.(); },
        onError: (e) => toast.error(e.message || 'Échec de la génération'),
      }
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Receipt className="h-4 w-4 text-primary" />
        <h3 className="font-semibold">Services & facturation</h3>
        <Badge variant="warning">à facturer</Badge>
      </div>

      {/* Services picker */}
      <div>
        <Label>Services</Label>
        <p className="mb-2 text-xs text-muted-foreground">
          Les services obligatoires sont inclus. Cochez les services optionnels. La scolarité
          obligatoire (1er/dernier mois) est ajoutée automatiquement.
        </p>
        {!services?.length ? (
          <p className="rounded-md border p-3 text-sm text-muted-foreground">
            Aucun service tarifé pour ce niveau (seule la scolarité sera facturée).
          </p>
        ) : (
          <div className="overflow-hidden rounded-md border">
            {services.map((s) => {
              const checked = s.obligatoire || chosen.has(s.serviceId);
              // Flag the lines no ticked remise can touch, so the total adds up
              // on screen instead of looking like a rounding error.
              const excluded =
                checked &&
                applied.length > 0 &&
                !applied.some((r) => isLineDiscountable(s.discountPolicy, r.tier));
              return (
                <label key={s.serviceId}
                  className={cn('flex items-center justify-between border-b px-3 py-2 last:border-0',
                    s.obligatoire ? 'bg-muted/30' : 'cursor-pointer hover:bg-muted/20')}>
                  <span className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={checked} disabled={s.obligatoire || !canWrite}
                      onChange={() => toggle(s.serviceId)} />
                    {s.name}
                    {s.obligatoire ? <Badge variant="secondary">Obligatoire</Badge> : <Badge variant="warning">Optionnel</Badge>}
                    {excluded && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Lock className="h-3 w-3" /> hors remise
                      </span>
                    )}
                  </span>
                  <span className="text-sm font-medium">{money(s.price)}</span>
                </label>
              );
            })}
            <div className="flex justify-between bg-muted/40 px-3 py-2 text-sm font-semibold">
              <span>Sous-total services</span>
              <span>{money(servicesSubtotal)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Remises — several may apply at once (Tarification → Remises) */}
      <div className="space-y-2 rounded-md border p-3">
        <Label className="text-xs">Remises</Label>
        <p className="text-xs text-muted-foreground">
          Cochez toutes les remises accordées. Chacune est calculée sur le montant
          d'origine, donc l'ordre ne change rien au total.
        </p>
        {!discounts.length ? (
          <p className="text-xs text-muted-foreground">
            Aucune remise disponible. Créez-en une dans Tarification → Remises.
          </p>
        ) : (
          <div className="overflow-hidden rounded-md border">
            {discounts.map((d) => (
              <label key={d.id}
                className="flex cursor-pointer items-center justify-between border-b px-3 py-2 last:border-0 hover:bg-muted/20">
                <span className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={picked.has(d.id)} disabled={!canWrite}
                    onChange={() => togglePicked(d.id)} />
                  {d.name}
                  {d.reason?.name ? (
                    <span className="text-xs text-muted-foreground">({d.reason.name})</span>
                  ) : null}
                  {d.tier === 'admin' && <Badge variant="warning">admin</Badge>}
                  {appliesToMonthly(d.defaultRecurrence) && (
                    <Badge variant="success">
                      <RefreshCw className="mr-1 h-3 w-3" />
                      chaque mois
                    </Badge>
                  )}
                </span>
                <span className="text-sm font-medium">{remiseLabel(d.value, d.type)}</span>
              </label>
            ))}
          </div>
        )}
        {hiddenAdminCount > 0 && (
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="h-3 w-3" />
            {hiddenAdminCount} remise(s) réservée(s) à l'administrateur ne sont pas listées.
          </p>
        )}
        {applied.length > 0 && protectedAmount > 0 && (
          <p className="text-xs text-muted-foreground">
            {money(protectedAmount)} de services n'acceptent aucune des remises cochées
            et restent au prix plein.
          </p>
        )}
        {clamped && (
          <p className="text-xs text-amber-700">
            Les remises cumulées dépassent le montant remisable : elles ont été
            ramenées au total facturable.
          </p>
        )}
        {monthlyOnly.length > 0 && (
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <RefreshCw className="h-3 w-3" />
            {monthlyOnly.map((d) => d.name).join(', ')} — appliquée(s) sur la
            scolarité de chaque mois : ici les 1er/dernier mois, puis chaque
            échéance. Les frais d'inscription et les services ponctuels ne sont
            pas réduits.
          </p>
        )}
      </div>

      {/* Total */}
      <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Sous-total (services + scolarité)</span>
          <span>{money(subtotal)}</span>
        </div>
        {/* One line per remise: each states its own real amount. */}
        {applied.map((r) => (
          <div key={r.id} className="flex justify-between text-green-700">
            <span>Remise — {r.label}</span>
            <span>−{money(r.amount)}</span>
          </div>
        ))}
        <div className="mt-1 flex justify-between border-t pt-1 font-semibold">
          <span>Total à payer</span>
          <span>{money(subtotal - remise)}</span>
        </div>
        {monthlyTuition <= 0 && (
          <p className="mt-1 text-xs text-muted-foreground">
            Aucune scolarité mensuelle configurée pour ce niveau.
          </p>
        )}
      </div>

      {canWrite && (
        <div className="flex justify-end">
          <Button onClick={submit} disabled={generate.isPending}>
            <Check className="mr-1 h-4 w-4" /> {generate.isPending ? 'Génération…' : 'Générer la facture'}
          </Button>
        </div>
      )}
    </div>
  );
}
