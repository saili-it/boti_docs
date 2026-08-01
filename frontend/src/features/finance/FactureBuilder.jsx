import { useEffect, useMemo, useState } from 'react';
import { Receipt, Check, Lock, RefreshCw, X, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import {
  computeRemises,
  isLineDiscountable,
  remiseLabel,
  TUITION_DISCOUNT_POLICY,
} from '@/lib/remise';
import { useGrilleServices, useGenerateFacture, discountsResource } from './finance.api';
import { toast } from '@/stores/toast.store';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

/**
 * The scolarité is not a Service, so it has no serviceId to target a remise
 * with. It is addressed by SCOPE instead: a remise dropped on this row is sent
 * with recurrence "monthly", which is what restricts it to months of scolarité
 * (the 1er/dernier mois billed here, then every échéance).
 */
const TUITION_TARGET = '__scolarite__';

/**
 * Every month this dossier can be billed for: from the élève's entry month (or
 * the année's start, whichever is later) through the année's end. Mirrors
 * monthRange in billing.service — the server filters what it is sent against
 * exactly this range, so the two must agree on which months exist.
 */
function dossierMonths(inscription, teaching) {
  // The teaching calendar (périodes of the niveau's cycle) is the real school
  // year: an année may open in juillet so dossiers can be taken over the summer
  // while classes only start in septembre. Falls back to the année's own dates
  // when no période is configured for the cycle.
  const from = teaching?.start ?? inscription?.academicYear?.startDate;
  const to = teaching?.end ?? inscription?.academicYear?.endDate;
  if (!from || !to) return [];

  const monthStart = (d) => {
    const x = new Date(d);
    return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), 1));
  };
  const start = monthStart(from);
  const end = monthStart(to);
  const entry = inscription.entryDate ? monthStart(inscription.entryDate) : start;

  const out = [];
  let m = entry > start ? entry : start;
  while (m <= end && out.length < 24) {
    out.push({
      iso: m.toISOString(),
      // UTC-pinned: these are month starts at 00:00 UTC and a behind-UTC
      // timezone would name the previous month.
      label: m.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    });
    m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1));
  }
  return out;
}

/** What a computed remise actually reduced, for the totals readout. */
function scopeLabel(remise, lines) {
  if (remise.serviceId) {
    return (
      lines.find((l) => l.serviceId === remise.serviceId)?.label ??
      remise.serviceName ??
      'service'
    );
  }
  return remise.recurrence === 'monthly' ? 'scolarité, chaque mois' : 'toute la facture';
}

/**
 * Finance step: build the facture for a not-yet-billed inscription. The finance
 * team picks the optionnel services (obligatoires pre-checked from the grille),
 * assigns a remise SERVICE BY SERVICE, sees the live total, then generates the
 * facture. After that the dossier moves to the payment/signature stage.
 * `inscription` = the pending dossier; `onGenerated` runs after a successful
 * generation.
 *
 * Remises are granted per line, not on the total: "frais d'inscription → remise
 * A, transport → remise B, restaurant → remise A" is three separate grants, each
 * computed on its own line. A percentage therefore reduces the service it was
 * dropped on and nothing else, and a fixed amount is clamped to that line.
 *
 * Each remise is sent as an id + a target: the server re-reads its value, type
 * and motif from the catalogue, so nothing here can invent a percentage.
 */
export default function FactureBuilder({ inscription, canWrite, onGenerated }) {
  const levelId = inscription.level?.id ?? inscription.levelId;
  const academicYearId = inscription.academicYear?.id ?? inscription.academicYearId;
  const { data: grille } = useGrilleServices(levelId, academicYearId);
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
  const discountById = useMemo(
    () => new Map(discounts.map((d) => [d.id, d])),
    [discounts]
  );
  const hiddenAdminCount = useMemo(
    () =>
      canDiscountAdmin
        ? 0
        : (allDiscounts || []).filter((d) => d.isActive !== false && d.tier === 'admin').length,
    [allDiscounts, canDiscountAdmin]
  );

  // The année's months, and the ones being collected up front on this facture.
  // Default: the 1er + dernier mois, which is what every facture billed before
  // the months became selectable. A parent settling a trimestre — or the whole
  // année — just ticks more.
  const months = useMemo(
    () => dossierMonths(inscription, grille?.teaching),
    [inscription, grille?.teaching]
  );
  const [billedIso, setBilledIso] = useState(() => new Set());
  const [monthsTouched, setMonthsTouched] = useState(false);
  const defaultIso = useMemo(() => {
    if (!months.length) return [];
    return months.length > 1 ? [months[0].iso, months[months.length - 1].iso] : [months[0].iso];
  }, [months]);
  const billedMonths = useMemo(() => {
    const picked = monthsTouched ? billedIso : new Set(defaultIso);
    return months.filter((m) => picked.has(m.iso));
  }, [months, billedIso, monthsTouched, defaultIso]);

  const toggleMonth = (iso) => {
    const current = monthsTouched ? billedIso : new Set(defaultIso);
    const next = new Set(current);
    next.has(iso) ? next.delete(iso) : next.add(iso);
    setBilledIso(next);
    setMonthsTouched(true);
  };
  const setMonths = (isos) => {
    setBilledIso(new Set(isos));
    setMonthsTouched(true);
  };

  const [chosen, setChosen] = useState(() => new Set()); // optionnel serviceIds
  // target (serviceId | TUITION_TARGET) -> the remise ids granted on it. A line
  // may carry several (fratrie + personnel), each computed on that line alone.
  const [byTarget, setByTarget] = useState(() => ({}));
  // Remises reception already granted that this per-service picker cannot
  // express (aimed at the whole facture, at a service outside this niveau's
  // grille, or reserved to an administrateur). Kept verbatim rather than
  // dropped: a remise agreed with the parent must not vanish at facture time.
  const [inherited, setInherited] = useState([]);
  // Whether the clerk touched the remises at all. Untouched, the payload omits
  // `discounts` entirely and the server keeps what the dossier already carries.
  const [touched, setTouched] = useState(false);
  const [seeded, setSeeded] = useState(false);

  /**
   * Seed the screen from what the dossier already carries, once the grille and
   * the catalogue are known (targets have to be matched against both).
   *
   * Services: the optionnels reception ticked come pre-selected. They are what
   * the échéancier already bills monthly, so starting from a blank slate here
   * made the facture and the échéancier disagree about the same dossier. Finance
   * stays free to untick any of them.
   *
   * Remises: each lands back on its line when this screen can express it, and in
   * `inherited` when it cannot.
   */
  useEffect(() => {
    if (seeded || !grille || !allDiscounts) return;
    const known = new Set((grille.services || []).map((s) => s.serviceId));
    setChosen(
      new Set(
        (inscription.services || [])
          .map((s) => s.serviceId)
          .filter((id) => known.has(id))
      )
    );
    const next = {};
    const rest = [];
    for (const g of inscription.discounts || []) {
      const row = {
        discountId: g.discountId ?? null,
        serviceId: g.serviceId ?? null,
        recurrence: g.recurrence ?? 'facture',
        label: g.label,
        value: Number(g.value),
        type: g.type,
        tier: g.tier ?? 'standard',
        serviceName: g.service?.name ?? null,
      };
      // Only a catalogue remise this user may re-grant can go back on a line —
      // the row re-states its recurrence, so one whose scope would change is
      // left alone too.
      const grantable = row.discountId && discountById.has(row.discountId);
      if (grantable && row.serviceId && known.has(row.serviceId) && row.recurrence === 'facture') {
        (next[row.serviceId] ||= []).push(row.discountId);
      } else if (grantable && !row.serviceId && row.recurrence === 'monthly') {
        (next[TUITION_TARGET] ||= []).push(row.discountId);
      } else {
        rest.push(row);
      }
    }
    setByTarget(next);
    setInherited(rest);
    setSeeded(true);
  }, [seeded, grille, allDiscounts, discountById, inscription.discounts, inscription.services]);

  const toggle = (id) => {
    const removing = chosen.has(id);
    setChosen((s) => {
      const next = new Set(s);
      removing ? next.delete(id) : next.add(id);
      return next;
    });
    // Unticking a service drops the remises that were sitting on it, so
    // re-ticking it later never resurrects a grant the clerk had removed.
    if (removing && (byTarget[id] || []).length) {
      setByTarget((m) => ({ ...m, [id]: [] }));
      setTouched(true);
    }
  };

  const addRemise = (target, discountId) => {
    setTouched(true);
    setByTarget((m) =>
      (m[target] || []).includes(discountId)
        ? m
        : { ...m, [target]: [...(m[target] || []), discountId] }
    );
  };
  const dropRemise = (target, discountId) => {
    setTouched(true);
    setByTarget((m) => ({ ...m, [target]: (m[target] || []).filter((x) => x !== discountId) }));
  };
  const dropInherited = (i) => {
    setTouched(true);
    setInherited((rows) => rows.filter((_, idx) => idx !== i));
  };

  /**
   * The billed lines, mirroring what the server builds: the retained services
   * plus one scolarité line per month collected up front. Each carries its
   * service's discountPolicy so the remise base matches the backend exactly.
   */
  const lines = useMemo(() => {
    // Services are billed once each — they are their own thing, never folded
    // into the months collected up front (see billing.service).
    const out = (services || [])
      .filter((s) => s.obligatoire || chosen.has(s.serviceId))
      .map((s) => ({
        key: s.serviceId,
        // serviceId is what a remise targets — the whole point of this screen.
        serviceId: s.serviceId,
        label: s.name,
        amount: Number(s.price) || 0,
        obligatoire: s.obligatoire,
        discountPolicy: s.discountPolicy ?? 'standard',
      }));
    if (monthlyTuition > 0) {
      for (const m of billedMonths) {
        out.push({
          key: `mois:${m.iso}`,
          serviceId: null,
          label: `Scolarité — ${m.label}`,
          amount: Number(monthlyTuition) || 0,
          obligatoire: true,
          discountPolicy: TUITION_DISCOUNT_POLICY,
          // These ARE échéancier months, collected up front — so a remise
          // dropped on the scolarité row reduces them here too.
          monthlyScope: true,
          // Which month this line is. A fixed "chaque mois" remise is an amount
          // PER MONTH, so the calculation needs to tell the months apart.
          period: m.iso,
        });
      }
    }
    return out;
  }, [services, chosen, monthlyTuition, billedMonths]);

  const subtotal = useMemo(() => lines.reduce((sum, l) => sum + l.amount, 0), [lines]);
  const servicesSubtotal = useMemo(
    () =>
      (services || [])
        .filter((s) => s.obligatoire || chosen.has(s.serviceId))
        .reduce((sum, s) => sum + (Number(s.price) || 0), 0),
    [services, chosen]
  );
  /** The scolarité collected up front — kept apart from the services total. */
  const scolariteSubtotal = billedMonths.length * (Number(monthlyTuition) || 0);

  /**
   * The grants, in the exact shape the server persists them: a catalogue id plus
   * the target it was dropped on.
   *
   * `recurrence` is forced rather than inherited from the catalogue, because the
   * target already says which lines are meant:
   *   - on a service → "facture". A catalogue remise flagged "chaque mois" would
   *     otherwise reduce nothing at all here (a service line is not a month).
   *   - on the scolarité → "monthly", the only scope that means "the months and
   *     nothing else"; it then comes back on every échéance, which is what a
   *     remise on the scolarité is for.
   */
  const grants = useMemo(() => {
    const out = [];
    for (const [target, ids] of Object.entries(byTarget)) {
      const isTuition = target === TUITION_TARGET;
      // A service that was unticked in the meantime carries no line any more.
      if (!isTuition && !lines.some((l) => l.serviceId === target)) continue;
      for (const id of ids || []) {
        const d = discountById.get(id);
        if (!d) continue;
        out.push({
          key: `${id}:${target}`,
          target,
          discountId: id,
          serviceId: isTuition ? null : target,
          recurrence: isTuition ? 'monthly' : 'facture',
          label: d.reason?.name ?? d.name,
          value: Number(d.value),
          type: d.type,
          tier: d.tier,
        });
      }
    }
    // The dossier's own remises this picker cannot express, re-sent verbatim
    // from their snapshot so nothing granted earlier is lost.
    inherited.forEach((r, i) => {
      out.push({ ...r, key: `inherited:${i}`, target: null });
    });
    // The server grants one catalogue remise per target at most (see
    // remiseService.resolve) — drop the repeats here too, or the preview would
    // count a remise the facture will only apply once. The explicit grants come
    // first, so a clerk's choice always outranks the inherited row it replaces.
    const seen = new Set();
    return out.filter((g) => {
      if (!g.discountId) return true; // a remise négociée has no catalogue key
      const key = `${g.discountId}::${g.serviceId ?? ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [byTarget, lines, discountById, inherited]);

  /**
   * Priced exactly as the server will: each remise on its own line's original
   * amount, the sum clamped so no line can go negative.
   */
  const { remises: applied, total: remise, clamped } = useMemo(
    () => computeRemises(lines, grants),
    [lines, grants]
  );
  // What each line knocked off, for the per-row readout. Keyed on the target the
  // clerk dropped it on — an inherited remise has none, so it stays out of the
  // per-line figures and is reported on its own.
  const appliedByTarget = useMemo(() => {
    const m = {};
    for (const r of applied) {
      if (!r.target) continue;
      m[r.target] = (m[r.target] ?? 0) + r.amount;
    }
    return m;
  }, [applied]);

  const monthlyOnly = useMemo(
    () => (byTarget[TUITION_TARGET] || []).map((id) => discountById.get(id)).filter(Boolean),
    [byTarget, discountById]
  );

  const submit = () => {
    generate.mutate(
      {
        inscriptionId: inscription.id,
        serviceIds: [...chosen],
        // The scolarité months collected up front. The server re-checks each one
        // against the dossier's année, so this can only ever narrow the range.
        tuitionPeriods: billedMonths.map((m) => m.iso),
        // Sending `discounts` REPLACES what the dossier carries, so it is only
        // sent once the clerk has actually touched a remise. Untouched, the
        // field is omitted and the server keeps what reception granted.
        //
        // Each entry is an id + a target — the server re-reads the value, type
        // and motif from the catalogue. A remise négociée inherited from the
        // dossier has no catalogue row, so it re-states its own snapshot.
        ...(touched
          ? {
              discounts: grants.map((g) =>
                g.discountId
                  ? { discountId: g.discountId, serviceId: g.serviceId, recurrence: g.recurrence }
                  : {
                      serviceId: g.serviceId,
                      recurrence: g.recurrence,
                      label: g.label,
                      value: g.value,
                      type: g.type,
                    }
              ),
            }
          : {}),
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

      <div>
        <Label>Services & remises</Label>
        <p className="mb-2 text-xs text-muted-foreground">
          Les services obligatoires sont inclus. Cochez les services optionnels, puis
          accordez la remise <strong>service par service</strong> : chaque remise ne réduit
          que la ligne sur laquelle elle est posée.
        </p>

        {!services?.length && monthlyTuition <= 0 ? (
          <p className="rounded-md border p-3 text-sm text-muted-foreground">
            Aucun service tarifé ni scolarité pour ce niveau.
          </p>
        ) : (
          <div className="overflow-hidden rounded-md border">
            {(services || []).map((s) => {
              const checked = s.obligatoire || chosen.has(s.serviceId);
              return (
                <ServiceRow
                  key={s.serviceId}
                  name={s.name}
                  price={s.price}
                  checked={checked}
                  disabled={s.obligatoire || !canWrite}
                  onToggle={() => toggle(s.serviceId)}
                  badge={
                    <>
                      {s.obligatoire
                        ? <Badge variant="secondary">Obligatoire</Badge>
                        : <Badge variant="warning">Optionnel</Badge>}
                      {/* A "mensuel" service is billed once here and then on
                          every échéance — worth saying, so the single line is
                          not mistaken for the whole year. */}
                      {s.frequency === 'mensuel' && (
                        <Badge variant="muted">
                          <RefreshCw className="mr-1 h-3 w-3" /> puis chaque mois
                        </Badge>
                      )}
                    </>
                  }
                  policy={s.discountPolicy ?? 'standard'}
                  discounts={discounts}
                  picked={byTarget[s.serviceId] || []}
                  reduction={appliedByTarget[s.serviceId] ?? 0}
                  canWrite={canWrite}
                  onAdd={(id) => addRemise(s.serviceId, id)}
                  onDrop={(id) => dropRemise(s.serviceId, id)}
                />
              );
            })}

            {monthlyTuition > 0 && (
              <ServiceRow
                name={
                  billedMonths.length
                    ? `Scolarité — ${billedMonths.map((m) => m.label).join(', ')}`
                    : 'Scolarité — aucun mois réglé d’avance'
                }
                price={monthlyTuition * billedMonths.length}
                checked
                disabled
                onToggle={() => {}}
                badge={
                  <Badge variant="secondary">
                    {billedMonths.length} mois × {money(monthlyTuition)}
                  </Badge>
                }
                policy={TUITION_DISCOUNT_POLICY}
                discounts={discounts}
                picked={byTarget[TUITION_TARGET] || []}
                reduction={appliedByTarget[TUITION_TARGET] ?? 0}
                canWrite={canWrite}
                onAdd={(id) => addRemise(TUITION_TARGET, id)}
                onDrop={(id) => dropRemise(TUITION_TARGET, id)}
                hint="Une remise posée ici suit le MOIS, pas la facture : elle réduit les mois facturés ci-dessus, puis chaque échéance restante de l'année (scolarité et services mensuels compris). Les frais d'inscription et les services ponctuels ne sont pas touchés."
                recurring
              >
                <MonthPicker
                  months={months}
                  billed={billedMonths}
                  price={monthlyTuition}
                  canWrite={canWrite}
                  onToggle={toggleMonth}
                  onSet={setMonths}
                  defaultIso={defaultIso}
                />
              </ServiceRow>
            )}

            <div className="flex justify-between bg-muted/40 px-3 py-2 text-sm font-semibold">
              <span>Sous-total services (avant remises)</span>
              <span>{money(servicesSubtotal)}</span>
            </div>
          </div>
        )}

        {/* Remises the dossier already carried that no line above can express —
            aimed at the whole facture, at a service hors grille, or réservées à
            l'administrateur. Kept and re-facturées telles quelles; the clerk can
            drop one, but new grants are made service par service. */}
        {inherited.length > 0 && (
          <div className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-3">
            <p className="text-xs font-medium text-amber-900">
              Remises déjà accordées sur le dossier
            </p>
            <p className="mb-2 text-xs text-amber-800">
              Elles ne visent pas un service de cette grille et sont reprises telles quelles.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {inherited.map((r, i) => (
                <Badge key={`${r.discountId ?? r.label}:${i}`} variant="warning" className="gap-1">
                  {r.label} · {remiseLabel(r.value, r.type)}
                  <span className="font-normal opacity-70">— {scopeLabel(r, lines)}</span>
                  {canWrite && (
                    <button type="button" title="Retirer" onClick={() => dropInherited(i)}>
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {!discounts.length && (
          <p className="mt-2 text-xs text-muted-foreground">
            Aucune remise disponible. Créez-en une dans Tarification → Remises.
          </p>
        )}
        {hiddenAdminCount > 0 && (
          <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="h-3 w-3" />
            {hiddenAdminCount} remise(s) réservée(s) à l'administrateur ne sont pas listées.
          </p>
        )}
        {clamped && (
          <p className="mt-2 text-xs text-amber-700">
            Les remises cumulées dépassent le montant remisable : elles ont été
            ramenées au total facturable.
          </p>
        )}
        {monthlyOnly.length > 0 && (
          <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
            <RefreshCw className="h-3 w-3" />
            {monthlyOnly.map((d) => d.name).join(', ')} — reconduite(s) sur la scolarité
            de chaque mois de l'échéancier.
          </p>
        )}
      </div>

      {/* Total */}
      <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
        {/* Services and scolarité are two different things the parent is paying
            for — the facture states each on its own rather than one blended
            subtotal, so it is always clear which part is which. */}
        <div className="flex justify-between">
          <span className="text-muted-foreground">Services (frais, transport…)</span>
          <span>{money(servicesSubtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">
            Scolarité réglée d'avance
            {billedMonths.length > 0 && ` — ${billedMonths.length} mois`}
          </span>
          <span>{money(scolariteSubtotal)}</span>
        </div>
        <div className="mt-1 flex justify-between border-t pt-1">
          <span className="text-muted-foreground">Sous-total</span>
          <span>{money(subtotal)}</span>
        </div>
        {/* One line per remise, naming exactly what it reduced. */}
        {applied.map((r) => (
          <div key={r.key} className="flex justify-between text-green-700">
            <span>
              Remise — {r.label}
              <span className="ml-1 text-xs text-green-700/70">({scopeLabel(r, lines)})</span>
            </span>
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

/**
 * One billable line: the service itself plus the remises granted ON IT. The
 * remise picker only offers what this line's discountPolicy accepts, so a
 * service flagged "aucune remise" (les frais d'inscription, typiquement) simply
 * has none to offer.
 */
function ServiceRow({
  name, price, checked, disabled, onToggle, badge, policy, discounts, picked,
  reduction, canWrite, onAdd, onDrop, hint, recurring, children,
}) {
  // Remises this line's policy accepts, minus the ones already on it.
  const eligible = discounts.filter(
    (d) => isLineDiscountable(policy, d.tier) && !picked.includes(d.id)
  );
  const pickedRows = picked
    .map((id) => discounts.find((d) => d.id === id))
    .filter(Boolean);
  const discountable = policy !== 'none';

  return (
    <div className={cn('border-b px-3 py-2 last:border-0', !checked && 'opacity-60')}>
      <label className={cn('flex items-center justify-between',
        disabled ? '' : 'cursor-pointer')}>
        <span className="flex flex-wrap items-center gap-2 text-sm">
          <input type="checkbox" checked={checked} disabled={disabled} onChange={onToggle} />
          {name}
          {badge}
          {!discountable && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Lock className="h-3 w-3" /> hors remise
            </span>
          )}
          {recurring && (
            <Badge variant="success">
              <RefreshCw className="mr-1 h-3 w-3" /> chaque mois
            </Badge>
          )}
        </span>
        <span className="text-sm font-medium">
          {reduction > 0 && (
            <span className="mr-2 text-xs text-muted-foreground line-through">{money(price)}</span>
          )}
          {money(price - reduction)}
        </span>
      </label>

      {checked && discountable && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-5">
          {pickedRows.map((d) => (
            <Badge key={d.id} variant="success" className="gap-1">
              {d.name} · {remiseLabel(d.value, d.type)}
              {canWrite && (
                <button type="button" title="Retirer" onClick={() => onDrop(d.id)}>
                  <X className="h-3 w-3" />
                </button>
              )}
            </Badge>
          ))}
          {canWrite && eligible.length > 0 && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Plus className="h-3 w-3" />
              <select
                className="rounded border bg-background px-1.5 py-0.5 text-xs"
                value=""
                onChange={(e) => e.target.value && onAdd(e.target.value)}
              >
                <option value="">Ajouter une remise…</option>
                {/* The catalogue's own recurrence is not shown: this row
                    imposes its scope (see `grants`), so quoting the default
                    would announce something that will not happen here. */}
                {eligible.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — {remiseLabel(d.value, d.type)}
                    {d.tier === 'admin' ? ' (admin)' : ''}
                  </option>
                ))}
              </select>
            </span>
          )}
          {!pickedRows.length && !eligible.length && (
            <span className="text-xs text-muted-foreground">Aucune remise applicable.</span>
          )}
        </div>
      )}

      {/* Extra controls owned by the row (the scolarité month picker). */}
      {checked && children && <div className="mt-2 pl-5">{children}</div>}

      {checked && hint && (
        <p className="mt-1 pl-5 text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

/**
 * Which months of scolarité the parent settles on this facture.
 *
 * Every month of the année is offered, from the élève's entry month onwards.
 * The default is the 1er + dernier mois — what the facture always billed — but
 * a parent paying a trimestre up front, or the whole année, is ordinary, so the
 * months are ticked individually and the shortcuts cover the usual asks.
 *
 * Whatever is NOT ticked stays on the échéancier and is collected month by
 * month, so no month is ever lost by leaving it out.
 */
function MonthPicker({ months, billed, price, canWrite, onToggle, onSet, defaultIso }) {
  if (!months.length) {
    return (
      <p className="text-xs text-muted-foreground">
        L'année scolaire n'a pas de dates : impossible de lister les mois.
      </p>
    );
  }
  const isBilled = new Set(billed.map((m) => m.iso));
  const all = months.map((m) => m.iso);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted-foreground">Mois réglés d'avance :</span>
        {months.map((m) => {
          const on = isBilled.has(m.iso);
          return (
            <button
              key={m.iso}
              type="button"
              disabled={!canWrite}
              onClick={() => onToggle(m.iso)}
              className={cn(
                'rounded-full border px-2 py-0.5 text-xs transition-colors',
                on
                  ? 'border-primary bg-primary/10 font-medium text-primary'
                  : 'border-border text-muted-foreground hover:bg-muted',
                !canWrite && 'cursor-not-allowed opacity-60'
              )}
              title={on ? `${m.label} — sur la facture` : `${m.label} — sur l'échéancier`}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {canWrite && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">Raccourcis :</span>
          <Shortcut onClick={() => onSet(defaultIso)}>1er + dernier</Shortcut>
          <Shortcut onClick={() => onSet(all.slice(0, 1))}>1er mois</Shortcut>
          <Shortcut onClick={() => onSet(all.slice(0, 3))}>3 mois</Shortcut>
          <Shortcut onClick={() => onSet(all.slice(0, 6))}>6 mois</Shortcut>
          <Shortcut onClick={() => onSet(all)}>Toute l'année ({all.length})</Shortcut>
          <Shortcut onClick={() => onSet([])}>Aucun</Shortcut>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {billed.length
          ? `${billed.length} mois × ${money(price)} sur la facture — les ${
              months.length - billed.length
            } autres mois restent sur l'échéancier.`
          : "Aucun mois réglé d'avance : toute la scolarité sera collectée sur l'échéancier."}
      </p>
    </div>
  );
}

function Shortcut({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded border px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-muted"
    >
      {children}
    </button>
  );
}
