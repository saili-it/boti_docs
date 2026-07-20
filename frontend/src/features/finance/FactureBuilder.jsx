import { useMemo, useState } from 'react';
import { Receipt, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useGrilleServices, useGenerateFacture } from './finance.api';
import { toast } from '@/stores/toast.store';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

/**
 * Finance step: build the facture for a not-yet-billed inscription. The finance
 * team picks the optionnel services (obligatoires pre-checked from the grille),
 * applies an optional remise, sees the live total (services + mandatory scolarité
 * − remise), then generates the facture. After that the dossier moves to the
 * payment/signature stage. `inscription` = the pending dossier; `onGenerated` runs
 * after a successful generation.
 */
export default function FactureBuilder({ inscription, canWrite, onGenerated }) {
  const levelId = inscription.level?.id ?? inscription.levelId;
  const { data: services } = useGrilleServices(levelId);
  const generate = useGenerateFacture();

  const [chosen, setChosen] = useState(() => new Set()); // optionnel serviceIds
  const [discountType, setDiscountType] = useState('percent');
  const [discountValue, setDiscountValue] = useState('');
  const [discountReason, setDiscountReason] = useState('');

  const toggle = (id) =>
    setChosen((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  // Live estimate (services only — mandatory scolarité is added server-side and
  // shown as an informational note, since tuition isn't in the grille list).
  const servicesTotal = useMemo(() => {
    if (!services) return 0;
    return services
      .filter((s) => s.obligatoire || chosen.has(s.serviceId))
      .reduce((sum, s) => sum + (s.price || 0), 0);
  }, [services, chosen]);

  const remise = useMemo(() => {
    const v = Number(discountValue) || 0;
    if (v <= 0) return 0;
    const raw = discountType === 'percent' ? (servicesTotal * v) / 100 : v;
    return Math.min(Math.round(raw * 100) / 100, servicesTotal);
  }, [discountValue, discountType, servicesTotal]);

  const submit = () => {
    generate.mutate(
      {
        inscriptionId: inscription.id,
        serviceIds: [...chosen],
        discountValue: discountValue ? Number(discountValue) : null,
        discountType: discountValue ? discountType : null,
        discountReason: discountValue ? (discountReason || null) : null,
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
              return (
                <label key={s.serviceId}
                  className={cn('flex items-center justify-between border-b px-3 py-2 last:border-0',
                    s.obligatoire ? 'bg-muted/30' : 'cursor-pointer hover:bg-muted/20')}>
                  <span className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={checked} disabled={s.obligatoire || !canWrite}
                      onChange={() => toggle(s.serviceId)} />
                    {s.name}
                    {s.obligatoire ? <Badge variant="secondary">Obligatoire</Badge> : <Badge variant="warning">Optionnel</Badge>}
                  </span>
                  <span className="text-sm font-medium">{money(s.price)}</span>
                </label>
              );
            })}
            <div className="flex justify-between bg-muted/40 px-3 py-2 text-sm font-semibold">
              <span>Sous-total services</span>
              <span>{money(servicesTotal)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Remise */}
      <div className="flex flex-wrap items-end gap-2 rounded-md border p-3">
        <div className="w-24 space-y-1">
          <Label className="text-xs">Remise</Label>
          <Input type="number" min="0" value={discountValue} disabled={!canWrite}
            onChange={(e) => setDiscountValue(e.target.value)} />
        </div>
        <div className="w-24 space-y-1">
          <Label className="text-xs">Type</Label>
          <Select value={discountType} disabled={!canWrite} onChange={(e) => setDiscountType(e.target.value)}>
            <option value="percent">%</option>
            <option value="fixed">DH</option>
          </Select>
        </div>
        <div className="flex-1 space-y-1">
          <Label className="text-xs">Motif</Label>
          <Input value={discountReason} disabled={!canWrite}
            onChange={(e) => setDiscountReason(e.target.value)} placeholder="Ex. Fratrie" />
        </div>
      </div>

      {/* Total note */}
      <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
        <div className="flex justify-between"><span className="text-muted-foreground">Sous-total services</span><span>{money(servicesTotal)}</span></div>
        {remise > 0 && (
          <div className="flex justify-between text-green-700"><span>Remise</span><span>−{money(remise)}</span></div>
        )}
        <div className="mt-1 flex justify-between border-t pt-1 text-xs text-muted-foreground">
          <span>+ Scolarité obligatoire (calculée à la génération)</span>
        </div>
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
