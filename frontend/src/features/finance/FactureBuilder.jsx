import { useMemo, useState } from 'react';
import { Receipt, Check, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import {
  computeRemise,
  discountableBase,
  isLineDiscountable,
  remiseLabel,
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
  const [discountId, setDiscountId] = useState('');
  const discount = discounts.find((d) => d.id === discountId) || null;

  const toggle = (id) =>
    setChosen((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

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
        label: s.name,
        amount: Number(s.price) || 0,
        obligatoire: s.obligatoire,
        discountPolicy: s.discountPolicy ?? 'standard',
      }));
    if (monthlyTuition > 0) {
      for (const label of ['Scolarité — 1er mois', 'Scolarité — dernier mois']) {
        out.push({
          key: label,
          label,
          amount: Number(monthlyTuition) || 0,
          obligatoire: true,
          discountPolicy: TUITION_DISCOUNT_POLICY,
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

  // The part this remise is allowed to reduce, and the resulting amount.
  const base = useMemo(
    () => (discount ? discountableBase(lines, discount.tier) : 0),
    [lines, discount]
  );
  const remise = useMemo(
    () => (discount ? computeRemise(base, Number(discount.value), discount.type) : 0),
    [base, discount]
  );
  const protectedAmount = subtotal - base;

  const submit = () => {
    generate.mutate(
      { inscriptionId: inscription.id, serviceIds: [...chosen], discountId: discountId || null },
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
              // Flag the lines this remise cannot touch, so the total adds up on screen.
              const excluded =
                discount && checked && !isLineDiscountable(s.discountPolicy, discount.tier);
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

      {/* Remise — picked from the catalogue (Tarification → Remises) */}
      <div className="space-y-2 rounded-md border p-3">
        <Label className="text-xs">Remise</Label>
        <Select value={discountId} disabled={!canWrite}
          onChange={(e) => setDiscountId(e.target.value)}>
          <option value="">Aucune remise</option>
          {discounts.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} — {remiseLabel(d.value, d.type)}
              {d.reason?.name ? ` (${d.reason.name})` : ''}
              {d.tier === 'admin' ? ' · admin' : ''}
            </option>
          ))}
        </Select>
        {!discounts.length ? (
          <p className="text-xs text-muted-foreground">
            Aucune remise disponible. Créez-en une dans Tarification → Remises.
          </p>
        ) : hiddenAdminCount > 0 ? (
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="h-3 w-3" />
            {hiddenAdminCount} remise(s) réservée(s) à l'administrateur ne sont pas listées.
          </p>
        ) : null}
        {discount && protectedAmount > 0 && (
          <p className="text-xs text-muted-foreground">
            {money(protectedAmount)} de services n'acceptent pas cette remise et restent au prix plein.
          </p>
        )}
      </div>

      {/* Total */}
      <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Sous-total (services + scolarité)</span>
          <span>{money(subtotal)}</span>
        </div>
        {remise > 0 && (
          <div className="flex justify-between text-green-700">
            <span>Remise — {discount?.reason?.name ?? discount?.name}</span>
            <span>−{money(remise)}</span>
          </div>
        )}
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
