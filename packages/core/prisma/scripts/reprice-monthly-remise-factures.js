/**
 * One-time fix: re-price factures whose "chaque mois" remise never reached their
 * Scolarité — 1er/dernier mois lines.
 *
 * Those two lines ARE échéancier months, collected up front. A remise granted
 * "monthly" was skipped on the facture entirely, so the facture billed them at
 * full price while the échéancier valued the same months net of the remise. The
 * parent was charged the difference for nothing.
 *
 * Only touches factures with NO payment recorded: re-pricing one the parent has
 * already paid against would move a balance under the clerk's feet. Any it has to
 * skip is listed, with what it would have changed, so it can be settled by hand.
 *
 * The échéances themselves need no repair — they were always priced net. Their
 * prepaid COVERAGE is recomputed by echeancier.applyDiscounts on the next read.
 *
 * Safe to re-run (recomputes and rewrites only what still differs).
 * Run with: npm run reprice:monthly-remises --workspace=@boti/core
 */
import { config as loadEnv } from 'dotenv';
loadEnv();

const { prisma, computeRemises, round2, TUITION_DISCOUNT_POLICY } = await import(
  '../../src/index.js'
);

// Only dossiers carrying a remise that recurs can be affected.
const dossiers = await prisma.inscription.findMany({
  where: { discounts: { some: { recurrence: { in: ['monthly', 'both'] } } } },
  select: {
    id: true,
    firstName: true,
    lastName: true,
    discounts: true,
    facture: {
      select: {
        id: true,
        number: true,
        totalAmount: true,
        lines: true,
        _count: { select: { payments: true } },
      },
    },
  },
});

let fixed = 0;
let skipped = 0;
let alreadyRight = 0;

for (const d of dossiers) {
  const f = d.facture;
  const who = `${d.lastName} ${d.firstName}`;
  if (!f) continue;

  // Rebuild the positive lines exactly as billing.service does, then re-apply
  // every remise through the shared computation — no arithmetic is duplicated
  // here, so this repair can never drift from what the app now bills.
  const positives = f.lines
    .filter((l) => Number(l.amount) > 0)
    .map((l) => ({
      serviceId: l.serviceId,
      label: l.label,
      amount: Number(l.amount),
      obligatoire: l.obligatoire,
      // The facture does not persist discountPolicy; it is a routing hint. Every
      // line that survived the original computation was discountable at standard
      // tier, which is what these dossiers' remises are.
      discountPolicy: TUITION_DISCOUNT_POLICY,
      // The marker the bug was about.
      monthlyScope: l.serviceId === null && l.label.startsWith('Scolarité'),
    }));

  const remises = d.discounts.map((r) => ({
    label: r.label,
    type: r.type,
    value: Number(r.value),
    tier: r.tier ?? 'standard',
    serviceId: r.serviceId ?? null,
    recurrence: r.recurrence ?? 'facture',
  }));

  const { remises: applied } = computeRemises(positives, remises);
  const gross = round2(positives.reduce((s, l) => s + l.amount, 0));
  const total = round2(gross - applied.reduce((s, r) => s + r.amount, 0));

  if (total === round2(Number(f.totalAmount))) {
    alreadyRight++;
    continue;
  }

  const delta = round2(Number(f.totalAmount) - total);
  if (f._count.payments > 0) {
    console.log(
      `  ! ${who} — ${f.number} : ${f.totalAmount} DH devrait être ${total} DH ` +
        `(${delta} DH de trop) mais des paiements existent — à régulariser à la main`
    );
    skipped++;
    continue;
  }

  await prisma.$transaction([
    // Replace the negative lines only; the positive ones are untouched.
    prisma.factureLine.deleteMany({
      where: { factureId: f.id, amount: { lt: 0 } },
    }),
    prisma.factureLine.createMany({
      data: applied.map((r) => ({
        factureId: f.id,
        serviceId: null,
        label: `Remise — ${r.label}`,
        amount: -r.amount,
        obligatoire: false,
      })),
    }),
    prisma.facture.update({ where: { id: f.id }, data: { totalAmount: total } }),
  ]);

  console.log(`  ✓ ${who} — ${f.number} : ${f.totalAmount} → ${total} DH (${delta} DH rendus)`);
  fixed++;
}

console.log(
  `\nRepricing complete. ${fixed} facture(s) corrigée(s), ` +
    `${alreadyRight} déjà juste(s), ${skipped} à régulariser à la main.`
);
await prisma.$disconnect();
