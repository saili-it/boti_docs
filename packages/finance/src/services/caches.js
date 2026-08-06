import { prisma, round2 } from '@boti/core';
import { FACTURE_STATUS } from '../schemas/billing.schema.js';
import { REGLEMENT_STATUS } from '../constants/reglement.js';

/**
 * Les caches d'argent, et la seule façon de les écrire.
 *
 * `paidAmount`, `pendingAmount` et `creditAmount` sont des CACHES. La vérité,
 * ce sont les lignes : les Payment et leur statut, les EcheanceAllocation et le
 * statut de leur encaissement, les AvoirAllocation. Tant qu'un règlement
 * n'avait qu'une vie — créé, puis supprimé — les tenir par arithmétique
 * incrémentale (`ancien + montant`) tenait la route. Avec trois états et deux
 * transitions, chaque chemin oublié laisse un solde faux pour toujours, et rien
 * ne le signale.
 *
 * Ce module recalcule au lieu d'ajuster. Une requête d'agrégat de plus par
 * écriture, et en échange les caches ne peuvent pas dériver : une incohérence,
 * d'où qu'elle vienne, se répare d'elle-même au règlement suivant.
 *
 * Il vit à part parce que TOUT LE MONDE en dépend — billing, échéancier,
 * règlements — et qu'il ne dépend lui-même d'aucun service. C'est ce qui casse
 * le cycle d'import qui existerait sinon entre billing et échéancier.
 *
 * `creditAmount` n'est PAS recalculé ici : les avoirs ont leur propre service
 * et leur propre source. Il est seulement relu, parce que le statut en dépend.
 */

export const ECHEANCE_STATUS = {
  PENDING: 'pending',
  PARTIAL: 'partial',
  PAID: 'paid',
  // Already settled up front on the inscription facture (the 1er/dernier mois).
  // Listed so the clerk sees the whole year, but never collected again here.
  FACTURE: 'facture',
};

/**
 * The statuses an encaissement is allowed to settle.
 *
 * Exported because the recouvrement worklist has to mean the same thing by
 * "encore dû" as the collection engine does. Notably it excludes FACTURE — a
 * month prepaid on the inscription facture is settled, and chasing a family for
 * one would be a bill they have already paid.
 */
export const SETTLEABLE = new Set([ECHEANCE_STATUS.PENDING, ECHEANCE_STATUS.PARTIAL]);

/**
 * The status of a month given how much of it is COVERED.
 *
 * Covered, not paid: since avoirs exist, a month can be settled by cash, by a
 * credit note, or by both. Every caller passes `paidAmount + creditAmount` —
 * the parameter is named `covered` to stop the next reader assuming it is cash.
 *
 * Les chèques en attente n'en font JAMAIS partie : ils réservent la somme, ils
 * ne règlent rien tant que la banque n'a pas confirmé.
 */
export function statusFor(covered, total, fromFacture = false) {
  if (covered >= total - 0.001) {
    return fromFacture ? ECHEANCE_STATUS.FACTURE : ECHEANCE_STATUS.PAID;
  }
  return covered > 0 ? ECHEANCE_STATUS.PARTIAL : ECHEANCE_STATUS.PENDING;
}

/**
 * Keep the reçu in step with what the école has actually received.
 *
 * The reçu is issued at signature for the amount received SO FAR. Since signing
 * no longer waits for full payment, that was routinely 0,00 DH — and the
 * document then never moved, so a facture paid in full still carried a reçu
 * claiming nothing had been collected. A reçu must state the truth, so every
 * payment that changes the facture's total re-states it.
 *
 * On lui passe `paidAmount` SEUL — ni le crédit d'un avoir, ni un chèque en
 * attente : un reçu ne doit jamais affirmer un encaissement qui n'a pas eu lieu.
 *
 * updateMany, not update: a facture that has not been signed has no reçu yet,
 * and that is not an error.
 */
export async function syncReceipt(tx, factureId, paidAmount) {
  await tx.receipt.updateMany({ where: { factureId }, data: { amount: round2(paidAmount) } });
}

/** Recalculer les caches d'une facture à partir de ses règlements. */
export async function refreshFactureCaches(tx, factureId) {
  const f = await tx.facture.findUnique({
    where: { id: factureId },
    select: { id: true, totalAmount: true, creditAmount: true, status: true },
  });
  if (!f) return null;

  const sums = await tx.payment.groupBy({
    by: ['status'],
    where: { factureId },
    _sum: { amount: true },
  });
  const of = (s) => round2(Number(sums.find((r) => r.status === s)?._sum.amount ?? 0));
  const paidAmount = of(REGLEMENT_STATUS.VALIDATED);
  const pendingAmount = of(REGLEMENT_STATUS.PENDING);

  const covered = round2(paidAmount + Number(f.creditAmount ?? 0));
  const total = round2(Number(f.totalAmount));
  // 'signed' est terminal dans les deux sens : ni un règlement tardif ni une
  // annulation ne doivent dé-signer une facture dont l'élève existe déjà.
  const status =
    f.status === FACTURE_STATUS.SIGNED
      ? FACTURE_STATUS.SIGNED
      : covered >= total
        ? FACTURE_STATUS.PAID
        : covered > 0
          ? FACTURE_STATUS.PARTIAL
          : FACTURE_STATUS.UNPAID;

  await tx.facture.update({
    where: { id: factureId },
    data: { paidAmount, pendingAmount, status },
  });
  await syncReceipt(tx, factureId, paidAmount);
  return { paidAmount, pendingAmount, status };
}

/** Idem pour un mois : la vérité, ce sont ses imputations et leur encaissement. */
export async function refreshEcheanceCaches(tx, echeanceId) {
  const e = await tx.echeance.findUnique({
    where: { id: echeanceId },
    select: { id: true, amount: true, paidAmount: true, creditAmount: true, status: true },
  });
  if (!e) return null;

  // UN MOIS PAYÉ D'AVANCE SUR LA FACTURE NE SE RECALCULE PAS.
  //
  // Son argent est passé par les Payment de la facture d'inscription, pas par
  // un Encaissement : il porte un `paidAmount` et ZÉRO imputation. Le recalculer
  // le remettrait à zéro — dans la base de développement, cela effacerait
  // 19 060 DH de scolarité réellement réglée, en silence, et rien ne le
  // signalerait avant qu'une famille reçoive une relance pour un mois qu'elle a
  // payé à l'inscription.
  //
  // Ces mois ne sont jamais imputés (SETTLEABLE les exclut), donc le cas ne se
  // présente pas aujourd'hui. Ce garde-fou est là pour le jour où un appelant
  // passera cette fonction sur tout un échéancier.
  if (e.status === ECHEANCE_STATUS.FACTURE) {
    return { paidAmount: Number(e.paidAmount), pendingAmount: 0, status: e.status };
  }

  const allocations = await tx.echeanceAllocation.findMany({
    where: { echeanceId },
    select: { amount: true, encaissement: { select: { status: true } } },
  });
  const sumOf = (s) =>
    round2(
      allocations
        .filter((a) => a.encaissement?.status === s)
        .reduce((total, a) => total + Number(a.amount), 0)
    );
  const paidAmount = sumOf(REGLEMENT_STATUS.VALIDATED);
  const pendingAmount = sumOf(REGLEMENT_STATUS.PENDING);

  const status = statusFor(round2(paidAmount + Number(e.creditAmount ?? 0)), Number(e.amount));

  await tx.echeance.update({
    where: { id: echeanceId },
    data: { paidAmount, pendingAmount, status },
  });
  return { paidAmount, pendingAmount, status };
}

/** Ce qu'il reste vraiment à réclamer : total − encaissé − crédité − réservé. */
export function stillOwed(row) {
  const total = Number(row.totalAmount ?? row.amount ?? 0);
  return round2(
    total - Number(row.paidAmount ?? 0) - Number(row.creditAmount ?? 0) - Number(row.pendingAmount ?? 0)
  );
}

export { prisma };
