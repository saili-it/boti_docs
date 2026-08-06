import { useEffect, useMemo, useState } from 'react';
import { Percent, X, Plus, Undo2, Save, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';
import {
  isLineDiscountable,
  remiseLabel,
  scopesFor,
  SCOPE_LABEL,
  TUITION_DISCOUNT_POLICY,
} from '@/lib/remise';
import {
  discountsResource,
  useGrilleServices,
  useRemises,
  useSetRemises,
} from './finance.api';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

/** A target the picker can aim at, beyond the services of the dossier. */
const WHOLE_BASE = '__base__';

/**
 * The remises a dossier carries, editable AFTER the facture is raised.
 *
 * FactureBuilder grants remises, but it only exists while the dossier is
 * unbilled — from the moment the facture is issued there was no way to touch
 * them again, even though a remise's SCOPE decides what the échéancier charges
 * for the ten months still to come. A remise granted "cette facture" on a
 * service billed monthly reduced the inscription and nothing else, and the
 * parent kept paying the full price every month with no screen to correct it.
 *
 * What saving does, and does not do:
 *   - the ÉCHÉANCIER is re-priced, but only the months carrying no money, so a
 *     month already collected never moves (echeancier.applyDiscounts);
 *   - the FACTURE d'inscription is left alone. It has been issued, possibly
 *     paid and signed; a document already handed to a parent is not rewritten
 *     from here.
 *
 * The whole set is sent on save — the endpoint replaces rather than diffs, the
 * same contract the picker in FactureBuilder uses.
 */
export default function RemisesSection({ inscription, canWrite }) {
  const inscriptionId = inscription?.id;
  const { data: granted, isLoading } = useRemises(inscriptionId);
  const { data: grille } = useGrilleServices(inscription?.levelId, inscription?.academicYearId);
  const { data: allDiscounts } = discountsResource.useList();
  const save = useSetRemises();

  const canDiscountAdmin = useAuthStore((s) => s.can('finance:discountAdmin'));

  // Only active remises the current user may actually grant — same gate as the
  // facture builder, so this screen cannot hand out what that one hides.
  const discounts = useMemo(
    () =>
      (allDiscounts || []).filter(
        (d) => d.isActive !== false && (d.tier !== 'admin' || canDiscountAdmin)
      ),
    [allDiscounts, canDiscountAdmin]
  );

  /** serviceId -> { name, frequency, discountPolicy }, for targets and scopes. */
  const serviceById = useMemo(
    () => new Map((grille?.services || []).map((s) => [s.serviceId, s])),
    [grille]
  );

  /** The server's copy, in the shape the editor works on. */
  const fromServer = useMemo(
    () =>
      (granted || []).map((r) => ({
        key: r.id,
        discountId: r.discountId ?? null,
        serviceId: r.serviceId ?? null,
        recurrence: r.recurrence ?? 'facture',
        label: r.label,
        value: Number(r.value),
        type: r.type,
        serviceName: r.service?.name ?? null,
      })),
    [granted]
  );

  // The working copy. Re-seeded whenever the server copy changes identity, so a
  // save (here or elsewhere) is reflected rather than silently overwritten.
  const [rows, setRows] = useState(null);
  // Set when the server reports it could not re-price the facture: the document
  // has been paid against or signed, so a remise aimed at it needs an avoir
  // rather than a rewrite. The clerk has to be told, not left guessing.
  const [factureLocked, setFactureLocked] = useState(null);
  useEffect(() => {
    if (granted) setRows(fromServer);
  }, [granted, fromServer]);

  const initial = useMemo(
    () =>
      (granted || []).map((r) => ({
        discountId: r.discountId ?? null,
        serviceId: r.serviceId ?? null,
        recurrence: r.recurrence ?? 'facture',
      })),
    [granted]
  );
  const dirty = useMemo(() => {
    if (!rows) return false;
    const now = rows.map((r) => ({
      discountId: r.discountId,
      serviceId: r.serviceId,
      recurrence: r.recurrence,
    }));
    return JSON.stringify(now) !== JSON.stringify(initial);
  }, [rows, initial]);

  const setScope = (key, recurrence) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, recurrence } : r)));
  const drop = (key) => setRows((rs) => rs.filter((r) => r.key !== key));

  const add = (discountId, target) => {
    const d = discounts.find((x) => x.id === discountId);
    if (!d) return;
    const serviceId = target === WHOLE_BASE ? null : target;
    if (rows.some((r) => r.discountId === discountId && r.serviceId === serviceId)) {
      return toast.error('Cette remise est déjà accordée sur cette cible');
    }
    const allowed = scopesFor(serviceId ? serviceById.get(serviceId)?.frequency : null);
    const wanted = d.defaultRecurrence ?? 'facture';
    setRows((rs) => [
      ...rs,
      {
        key: `new:${discountId}:${serviceId ?? 'base'}`,
        discountId,
        serviceId,
        recurrence: allowed.includes(wanted) ? wanted : allowed[0],
        label: d.reason?.name ?? d.name,
        value: Number(d.value),
        type: d.type,
        serviceName: serviceId ? serviceById.get(serviceId)?.name ?? null : null,
      },
    ]);
  };

  const submit = () =>
    save.mutate(
      {
        inscriptionId,
        discounts: rows.map((r) =>
          r.discountId
            ? { discountId: r.discountId, serviceId: r.serviceId, recurrence: r.recurrence }
            : {
                // A remise négociée has no catalogue row — it re-states its own
                // snapshot or the server would have nothing to price it from.
                serviceId: r.serviceId,
                recurrence: r.recurrence,
                label: r.label,
                value: r.value,
                type: r.type,
              }
        ),
      },
      {
        onSuccess: (res) => {
          // Say which documents actually moved. "Enregistré" alone was the
          // problem: a remise scoped to an already-issued facture changed
          // nothing, and the toast implied it had.
          const f = res?.facture;
          if (f?.repriced) {
            toast.success(
              `Remises enregistrées — facture recalculée (${money(f.before)} → ${money(f.after)}) et échéances non réglées mises à jour`
            );
          } else if (f?.reason === 'paid' || f?.reason === 'signed') {
            setFactureLocked(f.reason);
            toast.success('Remises enregistrées — échéances non réglées recalculées');
          } else {
            toast.success('Remises enregistrées — échéances non réglées recalculées');
          }
        },
        onError: (e) => toast.error(e.message || "Échec de l'enregistrement"),
      }
    );

  if (isLoading || !rows) return null;

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Percent className="h-4 w-4 text-primary" /> Remises du dossier
          <span className="font-normal text-muted-foreground">
            {rows.length === 0 ? 'aucune' : `${rows.length} accordée${rows.length > 1 ? 's' : ''}`}
          </span>
        </div>
        {dirty && canWrite && (
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={() => setRows(fromServer)} disabled={save.isPending}>
              <Undo2 className="h-3.5 w-3.5" /> Annuler
            </Button>
            <Button size="sm" onClick={submit} disabled={save.isPending}>
              <Save className="h-3.5 w-3.5" />
              {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </div>
        )}
      </div>

      <div className="divide-y divide-border/50 overflow-hidden rounded-xl border border-border/60">
        {rows.map((r) => {
          const svc = r.serviceId ? serviceById.get(r.serviceId) : null;
          // A service outside this niveau's grille can still carry a remise —
          // keep it, but there is no frequency to derive scopes from, so it is
          // shown as it stands rather than offered a choice.
          const known = !r.serviceId || Boolean(svc);
          const allowed = known ? scopesFor(r.serviceId ? svc?.frequency : null) : [r.recurrence];
          return (
            <div key={r.key} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">
                  {r.label}
                  <span className="ml-1.5 font-semibold text-green-700">
                    {remiseLabel(r.value, r.type)}
                  </span>
                  {!r.discountId && (
                    <Badge variant="muted" className="ml-1.5">négociée</Badge>
                  )}
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {r.serviceId
                    ? `sur ${svc?.name ?? r.serviceName ?? 'un service'}`
                    : r.recurrence === 'facture'
                      ? 'sur toute la facture'
                      : 'sur la scolarité de chaque mois'}
                </span>
              </span>

              {allowed.length > 1 && canWrite ? (
                <Select
                  className="h-8 w-auto min-w-40 text-xs"
                  value={r.recurrence}
                  onChange={(e) => setScope(r.key, e.target.value)}
                >
                  {allowed.map((s) => (
                    <option key={s} value={s}>{SCOPE_LABEL[s]}</option>
                  ))}
                </Select>
              ) : (
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                  {SCOPE_LABEL[r.recurrence] ?? r.recurrence}
                </span>
              )}

              {canWrite && (
                <Button variant="ghost" size="icon" title="Retirer" onClick={() => drop(r.key)}>
                  <X className="h-3.5 w-3.5 text-destructive" />
                </Button>
              )}
            </div>
          );
        })}

        {rows.length === 0 && (
          <p className="px-3 py-4 text-center text-xs text-muted-foreground">
            Aucune remise sur ce dossier.
          </p>
        )}

        {canWrite && (
          <AddRemise
            discounts={discounts}
            services={grille?.services || []}
            existing={rows}
            onAdd={add}
          />
        )}
      </div>

      {factureLocked && (
        <p className="mt-2 flex items-start gap-1.5 rounded-xl border border-amber-300/70 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            La facture d'inscription n'a <strong>pas</strong> été recalculée : elle est déjà{' '}
            {factureLocked === 'signed' ? 'signée' : 'partiellement réglée'}. Une remise visant la
            facture à ce stade demande un <strong>avoir</strong> — les échéances non réglées, elles,
            ont bien été mises à jour.
          </span>
        </p>
      )}

      <p className="mt-1.5 text-xs text-muted-foreground">
        L'enregistrement recalcule les <strong>échéances non réglées</strong> et la{' '}
        <strong>facture d'inscription</strong> tant qu'elle n'a rien reçu. Les mois déjà encaissés
        ne sont jamais modifiés.
      </p>
    </div>
  );
}

/**
 * Grant one more remise on this dossier: which one, and on what.
 *
 * The target list is the dossier's own niveau grille — a remise can only reduce
 * a line that exists — plus the untargeted case, which is what a remise on the
 * scolarité of every month is.
 */
function AddRemise({ discounts, services, existing, onAdd }) {
  const [open, setOpen] = useState(false);
  const [discountId, setDiscountId] = useState('');
  const [target, setTarget] = useState(WHOLE_BASE);

  const chosen = discounts.find((d) => d.id === discountId);

  // Targets this remise's tier is actually allowed to reduce. A service flagged
  // "aucune remise" (les frais d'inscription, typiquement) offers nothing.
  const targets = useMemo(() => {
    const out = [{ value: WHOLE_BASE, label: 'Toute la base / scolarité', policy: TUITION_DISCOUNT_POLICY }];
    for (const s of services) {
      out.push({ value: s.serviceId, label: s.name, policy: s.discountPolicy ?? 'standard' });
    }
    return out.filter((t) => !chosen || isLineDiscountable(t.policy, chosen.tier));
  }, [services, chosen]);

  const taken = (id) =>
    existing.some((r) => r.discountId === id && r.serviceId === (target === WHOLE_BASE ? null : target));

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-1.5 px-3 py-2 text-xs text-muted-foreground transition-colors hover:bg-muted/50 hover:text-primary"
      >
        <Plus className="h-3.5 w-3.5" /> Ajouter une remise
      </button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 bg-muted/30 px-3 py-2.5">
      <Select
        className="h-8 w-auto min-w-52 text-xs"
        value={discountId}
        onChange={(e) => setDiscountId(e.target.value)}
      >
        <option value="">— choisir une remise —</option>
        {discounts.map((d) => (
          <option key={d.id} value={d.id} disabled={taken(d.id)}>
            {d.name} — {remiseLabel(d.value, d.type)}
            {d.tier === 'admin' ? ' (admin)' : ''}
            {taken(d.id) ? ' — déjà accordée' : ''}
          </option>
        ))}
      </Select>

      <span className="text-xs text-muted-foreground">sur</span>
      <Select
        className="h-8 w-auto min-w-40 text-xs"
        value={target}
        onChange={(e) => setTarget(e.target.value)}
      >
        {targets.map((t) => (
          <option key={t.value} value={t.value}>{t.label}</option>
        ))}
      </Select>

      <Button
        size="sm"
        disabled={!discountId || taken(discountId)}
        onClick={() => { onAdd(discountId, target); setDiscountId(''); setOpen(false); }}
      >
        Ajouter
      </Button>
      <Button size="sm" variant="ghost" onClick={() => { setDiscountId(''); setOpen(false); }}>
        Annuler
      </Button>

      {!discounts.length && (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Lock className="h-3 w-3" /> Aucune remise disponible.
        </span>
      )}
    </div>
  );
}
