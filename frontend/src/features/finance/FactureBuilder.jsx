import { useEffect, useMemo, useState } from 'react';
import { Receipt, Check, Lock, RefreshCw, X, Plus, HelpCircle, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import {
  appliesToMonthly,
  computeRemises,
  isLineDiscountable,
  remiseLabel,
  scopesFor,
  SCOPE_LABEL,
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

/*
 * WHEN a remise granted on a service applies — SCOPE_LABEL / scopesFor, shared
 * with the dossier's own remise editor (RemisesSection) via @/lib/remise so the
 * two screens cannot drift:
 *
 *   facture — the one-off billing on this facture only.
 *   monthly — every échéance of the année, and NOT this facture: the service
 *             line here is the one-off, it carries no monthlyScope.
 *   both    — this facture AND every échéance. "Remise transport, toute
 *             l'année" is this one.
 */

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
  // target (serviceId | TUITION_TARGET) -> the remises granted on it, as
  // { id, recurrence }. A line may carry several (fratrie + personnel), each
  // computed on that line alone, each with its own scope.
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
    // Frequency too, not just the id: it decides which scopes a service line can
    // express, and therefore whether a stored grant can go back on it.
    const known = new Map((grille.services || []).map((s) => [s.serviceId, s.frequency]));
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
      // Only a catalogue remise this user may re-grant can go back on a line,
      // and only with a scope that line can actually offer — a stored scope this
      // screen cannot express is left in `inherited` rather than silently
      // rewritten to something else.
      const grantable = row.discountId && discountById.has(row.discountId);
      if (
        grantable &&
        row.serviceId &&
        known.has(row.serviceId) &&
        scopesFor(known.get(row.serviceId)).includes(row.recurrence)
      ) {
        (next[row.serviceId] ||= []).push({ id: row.discountId, recurrence: row.recurrence });
      } else if (grantable && !row.serviceId && row.recurrence === 'monthly') {
        (next[TUITION_TARGET] ||= []).push({ id: row.discountId, recurrence: 'monthly' });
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

  const addRemise = (target, discountId, recurrence) => {
    setTouched(true);
    setByTarget((m) =>
      (m[target] || []).some((r) => r.id === discountId)
        ? m
        : { ...m, [target]: [...(m[target] || []), { id: discountId, recurrence }] }
    );
  };
  const dropRemise = (target, discountId) => {
    setTouched(true);
    setByTarget((m) => ({ ...m, [target]: (m[target] || []).filter((r) => r.id !== discountId) }));
  };
  /** Retarget a grant already on the line: cette facture / chaque mois / les deux. */
  const scopeRemise = (target, discountId, recurrence) => {
    setTouched(true);
    setByTarget((m) => ({
      ...m,
      [target]: (m[target] || []).map((r) => (r.id === discountId ? { ...r, recurrence } : r)),
    }));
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
   * `recurrence` comes from the grant, not from the catalogue default:
   *   - on a service → whatever the clerk chose for THIS dossier (cette facture,
   *     chaque mois, ou les deux). A service billed once offers only "facture",
   *     since a monthly remise would never reach an échéance.
   *   - on the scolarité → "monthly", the only scope that means "the months and
   *     nothing else"; it then comes back on every échéance, which is what a
   *     remise on the scolarité is for.
   */
  const grants = useMemo(() => {
    const out = [];
    for (const [target, rows] of Object.entries(byTarget)) {
      const isTuition = target === TUITION_TARGET;
      // A service that was unticked in the meantime carries no line any more.
      if (!isTuition && !lines.some((l) => l.serviceId === target)) continue;
      for (const row of rows || []) {
        const d = discountById.get(row.id);
        if (!d) continue;
        out.push({
          key: `${row.id}:${target}`,
          target,
          discountId: row.id,
          serviceId: isTuition ? null : target,
          recurrence: isTuition ? 'monthly' : (row.recurrence ?? 'facture'),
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

  /**
   * The grants that come back every month — the scolarité's, and now any service
   * remise the clerk scoped "chaque mois" / "facture + chaque mois". They are
   * worth restating: nothing on THIS facture shows that they recur.
   */
  const recurring = useMemo(
    () => grants.filter((g) => appliesToMonthly(g.recurrence)).map((g) => g.label),
    [grants]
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

  // Remarks that used to sit as four separate paragraphs under the list. They
  // are exceptions, so they are collected and shown only when there is one.
  const remarks = [
    !discounts.length && 'Aucune remise disponible. Créez-en une dans Tarification → Remises.',
    hiddenAdminCount > 0 &&
      `${hiddenAdminCount} remise(s) réservée(s) à l'administrateur ne sont pas listées.`,
    recurring.length > 0 &&
      `${recurring.join(', ')} — reconduite(s) sur chaque mois de l'échéancier.`,
    monthlyTuition <= 0 && 'Aucune scolarité mensuelle configurée pour ce niveau.',
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Receipt className="h-4 w-4" />
        </span>
        <h3 className="font-semibold">Services & facturation</h3>
        <Badge variant="warning">à facturer</Badge>
        {/* The two explanatory paragraphs that opened this screen — one about
            remises service par service, one about the scolarité — were four
            lines of prose above the only thing to do. They are a click away
            instead, for the clerk who needs them. */}
        <HowItWorks />
      </div>

      {!services?.length && monthlyTuition <= 0 ? (
        <p className="rounded-xl border border-dashed bg-muted/20 p-4 text-center text-sm text-muted-foreground">
          Aucun service tarifé ni scolarité pour ce niveau.
        </p>
      ) : (
        <div className="divide-y divide-border/50 overflow-hidden rounded-2xl border border-border/60">
          {(services || []).map((s) => (
            <ServiceRow
              key={s.serviceId}
              name={s.name}
              price={s.price}
              checked={s.obligatoire || chosen.has(s.serviceId)}
              disabled={s.obligatoire || !canWrite}
              onToggle={() => toggle(s.serviceId)}
              // A "mensuel" service is billed once here and then on every
              // échéance — worth saying, so the single line is not mistaken for
              // the whole year.
              meta={s.obligatoire ? 'Inclus d\'office' : 'Optionnel'}
              recurring={s.frequency === 'mensuel' && 'puis chaque mois'}
              policy={s.discountPolicy ?? 'standard'}
              discounts={discounts}
              picked={byTarget[s.serviceId] || []}
              scopes={scopesFor(s.frequency)}
              reduction={appliedByTarget[s.serviceId] ?? 0}
              canWrite={canWrite}
              onAdd={(id, rec) => addRemise(s.serviceId, id, rec)}
              onDrop={(id) => dropRemise(s.serviceId, id)}
              onScope={(id, rec) => scopeRemise(s.serviceId, id, rec)}
            />
          ))}

          {monthlyTuition > 0 && (
            <ServiceRow
              name="Scolarité réglée d'avance"
              price={monthlyTuition * billedMonths.length}
              checked
              disabled
              onToggle={() => {}}
              meta={
                billedMonths.length
                  ? `${billedMonths.length} mois × ${money(monthlyTuition)}`
                  : 'aucun mois réglé d’avance'
              }
              recurring="chaque mois"
              policy={TUITION_DISCOUNT_POLICY}
              discounts={discounts}
              picked={byTarget[TUITION_TARGET] || []}
              // La scolarité EST le mois : une remise posée ici n'a qu'une
              // portée possible, il n'y a rien à choisir.
              scopes={['monthly']}
              reduction={appliedByTarget[TUITION_TARGET] ?? 0}
              canWrite={canWrite}
              onAdd={(id) => addRemise(TUITION_TARGET, id, 'monthly')}
              onDrop={(id) => dropRemise(TUITION_TARGET, id)}
              onScope={() => {}}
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
        </div>
      )}

      {/* Remises the dossier already carried that no line above can express —
          aimed at the whole facture, at a service hors grille, or réservées à
          l'administrateur. Kept and re-facturées telles quelles; the clerk can
          drop one, but new grants are made service par service. */}
      {inherited.length > 0 && (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 p-3">
          <p className="mb-2 text-xs text-amber-900">
            <strong>Remises déjà accordées sur le dossier</strong> — elles ne visent pas un
            service de cette grille et sont reprises telles quelles.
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

      {clamped && (
        <p className="rounded-xl border border-amber-300/70 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Les remises cumulées dépassent le montant remisable : elles ont été ramenées au
          total facturable.
        </p>
      )}

      {remarks.length > 0 && (
        <ul className="space-y-1">
          {remarks.map((r) => (
            <li key={r} className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Lock className="mt-0.5 h-3 w-3 shrink-0 opacity-60" />
              {r}
            </li>
          ))}
        </ul>
      )}

      {/* Le total et le geste qui le valide, ensemble. Le sous-total « services »
          qui fermait la liste disait déjà la première ligne d'ici — il partait à
          l'écran deux totaux pour une seule facture. */}
      <div className="rounded-2xl border border-border/60 bg-muted/25 p-4">
        {/* Services and scolarité are two different things the parent is paying
            for — the facture states each on its own rather than one blended
            subtotal, so it is always clear which part is which. */}
        <div className="space-y-1 text-sm">
          <Line label="Services (frais, transport…)" value={money(servicesSubtotal)} />
          <Line
            label={`Scolarité réglée d'avance${billedMonths.length ? ` — ${billedMonths.length} mois` : ''}`}
            value={money(scolariteSubtotal)}
          />
          <div className="!mt-2 border-t border-border/60 pt-2">
            <Line label="Sous-total" value={money(subtotal)} muted />
          </div>
          {/* One line per remise, naming exactly what it reduced. */}
          {applied.map((r) => (
            <Line
              key={r.key}
              label={
                <>
                  Remise — {r.label}
                  <span className="ml-1 text-xs opacity-70">({scopeLabel(r, lines)})</span>
                </>
              }
              value={`−${money(r.amount)}`}
              className="text-green-700"
            />
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
          <div>
            <div className="text-xs text-muted-foreground">Total à payer</div>
            <div className="text-2xl font-bold tabular-nums">{money(subtotal - remise)}</div>
          </div>
          {canWrite && (
            <Button size="lg" onClick={submit} disabled={generate.isPending}>
              <Check className="h-4 w-4" />
              {generate.isPending ? 'Génération…' : 'Générer la facture'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** One label/value line of the récapitulatif. */
function Line({ label, value, muted, className }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3', className)}>
      <span className={cn('min-w-0', muted || !className ? 'text-muted-foreground' : '')}>
        {label}
      </span>
      <span className="shrink-0 tabular-nums">{value}</span>
    </div>
  );
}

/**
 * How this screen works, folded away. The rules are real and a clerk does need
 * them once — but not on every dossier, above every control.
 */
function HowItWorks() {
  return (
    <details className="group ml-auto">
      <summary className="flex cursor-pointer select-none items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
        <HelpCircle className="h-3.5 w-3.5" />
        Comment ça marche ?
        <ChevronDown className="h-3 w-3 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-2 space-y-2 rounded-xl border border-border/60 bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
        <p>
          Les services obligatoires sont inclus. Cochez les services optionnels, puis accordez
          la remise <strong className="text-foreground">service par service</strong> : chaque
          remise ne réduit que la ligne sur laquelle elle est posée.
        </p>
        <p>
          Sur un service facturé <strong className="text-foreground">chaque mois</strong>
          {' '}(transport, cantine…), dites jusqu'où va la remise :{' '}
          <em className="text-foreground">cette facture</em> la limite au premier règlement,{' '}
          <em className="text-foreground">chaque mois</em> la porte sur les échéances sans
          toucher cette facture, <em className="text-foreground">facture + chaque mois</em>{' '}
          fait les deux. Un service ponctuel n'offre pas le choix : il n'apparaît sur aucune
          échéance.
        </p>
        <p>
          Une remise posée sur la <strong className="text-foreground">scolarité</strong> suit le
          MOIS, pas la facture : elle réduit les mois facturés d'avance, puis chaque échéance
          restante de l'année (scolarité et services mensuels compris). Les frais d'inscription
          et les services ponctuels ne sont pas touchés.
        </p>
      </div>
    </details>
  );
}

/**
 * One billable line: the service itself plus the remises granted ON IT. The
 * remise picker only offers what this line's discountPolicy accepts, so a
 * service flagged "aucune remise" (les frais d'inscription, typiquement) simply
 * has none to offer.
 */
function ServiceRow({
  name, price, checked, disabled, onToggle, meta, policy, discounts, picked,
  scopes = ['facture'], reduction, canWrite, onAdd, onDrop, onScope, recurring, children,
}) {
  // Remises this line's policy accepts, minus the ones already on it.
  const eligible = discounts.filter(
    (d) => isLineDiscountable(policy, d.tier) && !picked.some((r) => r.id === d.id)
  );
  const pickedRows = picked
    .map((r) => ({ ...r, discount: discounts.find((d) => d.id === r.id) }))
    .filter((r) => r.discount);
  const discountable = policy !== 'none';
  // A remise scoped to the months alone reduces nothing on THIS facture: the
  // service line here is the one-off billing, not a month. Worth saying, or the
  // clerk grants it and watches the total not move.
  const offFacture = pickedRows.some((r) => r.recurrence === 'monthly');

  return (
    <div className={cn('px-4 py-3 transition-colors', checked ? 'bg-card' : 'bg-muted/20')}>
      <label
        className={cn('flex items-center gap-3', disabled ? '' : 'cursor-pointer')}
      >
        {/* The native tick was a 13px OS square in the middle of a card layout.
            Same input, kept for the keyboard and the label, drawn to match. */}
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={onToggle}
        />
        <span
          className={cn(
            'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border transition-colors',
            'peer-focus-visible:ring-2 peer-focus-visible:ring-ring/40',
            checked ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card',
            disabled && 'opacity-70'
          )}
        >
          {checked && <Check className="h-3 w-3" strokeWidth={3} />}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{name}</span>
          {/* Obligatoire / optionnel / récurrence : ce qui était trois badges
              colorés par ligne tient sur une ligne de légende. */}
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            {meta && <span>{meta}</span>}
            {recurring && (
              <span className="flex items-center gap-1 text-primary">
                <RefreshCw className="h-3 w-3" /> {recurring}
              </span>
            )}
            {!discountable && (
              <span className="flex items-center gap-1">
                <Lock className="h-3 w-3" /> hors remise
              </span>
            )}
          </span>
        </span>

        <span className="shrink-0 text-right">
          {reduction > 0 && (
            <span className="mr-2 text-xs text-muted-foreground line-through tabular-nums">
              {money(price)}
            </span>
          )}
          <span className="text-sm font-semibold tabular-nums">{money(price - reduction)}</span>
        </span>
      </label>

      {checked && discountable && (
        <div className="mt-2 pl-[30px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {pickedRows.map((r) => (
              <GrantChip
                key={r.id}
                discount={r.discount}
                recurrence={r.recurrence}
                scopes={scopes}
                canWrite={canWrite}
                onScope={(rec) => onScope(r.id, rec)}
                onDrop={() => onDrop(r.id)}
              />
            ))}
            {canWrite && eligible.length > 0 && (
              <RemisePicker eligible={eligible} scopes={scopes} onAdd={onAdd} />
            )}
            {!pickedRows.length && !eligible.length && (
              <span className="text-xs text-muted-foreground">Aucune remise applicable.</span>
            )}
          </div>
          {offFacture && (
            <p className="mt-1 text-xs text-muted-foreground">
              Appliquée sur l'échéancier uniquement — le montant de cette facture ne bouge pas.
            </p>
          )}
        </div>
      )}

      {/* Extra controls owned by the row (the scolarité month picker). */}
      {checked && children && <div className="mt-3 pl-[30px]">{children}</div>}
    </div>
  );
}

/**
 * One remise granted on this line: what it takes off, and WHEN it applies.
 *
 * The scope is only a control where there is a choice to make — on a service
 * billed every month. Elsewhere it is stated, not offered.
 */
function GrantChip({ discount: d, recurrence, scopes, canWrite, onScope, onDrop }) {
  const scope = recurrence ?? 'facture';
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 py-0.5 pl-2.5 pr-1.5 text-xs ring-1 ring-inset ring-green-600/20">
      <span className="font-semibold text-green-700">
        {d.name} · {remiseLabel(d.value, d.type)}
      </span>

      {scopes.length > 1 && canWrite ? (
        <select
          value={scope}
          onChange={(e) => onScope(e.target.value)}
          title="Quand cette remise s'applique"
          className="cursor-pointer rounded-full bg-green-600/10 px-1.5 py-0.5 text-xs text-green-800 outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          {scopes.map((s) => (
            <option key={s} value={s}>{SCOPE_LABEL[s]}</option>
          ))}
        </select>
      ) : (
        <span className="rounded-full bg-green-600/10 px-1.5 py-0.5 text-green-800">
          {SCOPE_LABEL[scope]}
        </span>
      )}

      {canWrite && (
        <button
          type="button"
          title="Retirer"
          onClick={onDrop}
          className="rounded-full p-0.5 text-green-700 transition-colors hover:bg-green-600/20"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}

/**
 * Grant a remise on this line.
 *
 * A dropdown sat open on every discountable row, so a dossier with three
 * services showed three empty selects before the clerk had decided anything.
 * It is a link until asked for.
 *
 * The new grant starts on the catalogue's own recurrence when this line can
 * express it — a remise créée « chaque mois » is meant to recur — and on
 * "cette facture" otherwise. The clerk can change it on the chip either way.
 */
function RemisePicker({ eligible, scopes, onAdd }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
      >
        <Plus className="h-3 w-3" /> Remise
      </button>
    );
  }
  return (
    <select
      autoFocus
      className="select-native h-7 cursor-pointer rounded-lg border border-input bg-card py-0 pl-2 text-xs transition-colors focus-visible:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
      value=""
      onBlur={() => setOpen(false)}
      onChange={(e) => {
        const d = eligible.find((x) => x.id === e.target.value);
        if (d) {
          const wanted = d.defaultRecurrence ?? 'facture';
          onAdd(d.id, scopes.includes(wanted) ? wanted : scopes[0]);
        }
        setOpen(false);
      }}
    >
      <option value="">Choisir une remise…</option>
      {eligible.map((d) => (
        <option key={d.id} value={d.id}>
          {d.name} — {remiseLabel(d.value, d.type)}
          {d.tier === 'admin' ? ' (admin)' : ''}
        </option>
      ))}
    </select>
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
  // Only the month name: "septembre 2026, octobre 2026, …" repeated the year ten
  // times over, and every month here belongs to the same année.
  const short = (label) => label.replace(/\s+\d{4}$/, '');

  return (
    <div className="rounded-xl border border-primary/15 bg-primary/[0.04] p-3">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-xs font-medium">Mois réglés d'avance</span>
        {/* Raccourcis en liens plutôt qu'en boutons encadrés : six cadres de plus
            sous dix cadres de mois, c'était la moitié du bruit du bloc. */}
        {canWrite && (
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <Shortcut onClick={() => onSet(defaultIso)}>1er + dernier</Shortcut>
            <Shortcut onClick={() => onSet(all.slice(0, 3))}>3 mois</Shortcut>
            <Shortcut onClick={() => onSet(all.slice(0, 6))}>6 mois</Shortcut>
            <Shortcut onClick={() => onSet(all)}>toute l'année</Shortcut>
            <Shortcut onClick={() => onSet([])}>aucun</Shortcut>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {months.map((m) => {
          const on = isBilled.has(m.iso);
          return (
            <button
              key={m.iso}
              type="button"
              disabled={!canWrite}
              onClick={() => onToggle(m.iso)}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs capitalize transition-all',
                on
                  ? 'bg-primary font-semibold text-primary-foreground shadow-sm'
                  : 'bg-card text-muted-foreground ring-1 ring-inset ring-border hover:ring-primary/40',
                !canWrite && 'cursor-not-allowed opacity-60'
              )}
              title={on ? `${m.label} — sur la facture` : `${m.label} — sur l'échéancier`}
            >
              {short(m.label)}
            </button>
          );
        })}
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        {billed.length
          ? `${billed.length} mois × ${money(price)} sur la facture — les ${
              months.length - billed.length
            } autres restent sur l'échéancier.`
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
      className="rounded px-1 py-0.5 underline-offset-2 transition-colors hover:text-primary hover:underline"
    >
      {children}
    </button>
  );
}
