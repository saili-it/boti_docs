import {
  prisma,
  NotFoundError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  assertYearWritable,
} from '@boti/core';
import { FACTURE_STATUS } from '../schemas/billing.schema.js';

export const FACTURE_INCLUDE = {
  lines: true,
  payments: { orderBy: { paidAt: 'asc' } },
  receipt: true,
  inscription: {
    select: { id: true, firstName: true, lastName: true, levelId: true, academicYearId: true },
  },
};

/** Round to 2 decimals to avoid float drift when comparing balances. */
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export const billingService = {
  /** Fetch a facture (scoped) with its lines, payments and receipt. */
  async getFacture(scope, id) {
    const f = await prisma.facture.findUnique({ where: { id }, include: FACTURE_INCLUDE });
    if (!f) throw new NotFoundError('Facture introuvable');
    if (f.schoolId !== scope) throw new ForbiddenError('Facture appartient à un autre établissement');
    return f;
  },

  /**
   * Payments journal — every payment recorded across the école, most recent
   * first, with the facture number + the élève/candidat it belongs to. Optional
   * date-range and method filters. Also returns totals (global + per method).
   */
  async listPayments(scope, { from, to, method, q } = {}) {
    const paidAt = {};
    if (from) paidAt.gte = from;
    if (to) {
      // Make `to` inclusive of the whole day.
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      paidAt.lte = end;
    }

    // Search by student (inscription name) OR parent (contact snapshot or the
    // linked prospect's name/phone).
    const search = q?.trim();
    const inscriptionFilter = search
      ? {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { contactName: { contains: search, mode: 'insensitive' } },
            { contactPhone: { contains: search, mode: 'insensitive' } },
            { prospect: { firstName: { contains: search, mode: 'insensitive' } } },
            { prospect: { lastName: { contains: search, mode: 'insensitive' } } },
            { prospect: { phone: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : undefined;

    const payments = await prisma.payment.findMany({
      where: {
        facture: {
          schoolId: scope,
          ...(inscriptionFilter ? { inscription: inscriptionFilter } : {}),
        },
        ...(Object.keys(paidAt).length ? { paidAt } : {}),
        ...(method ? { method } : {}),
      },
      orderBy: { paidAt: 'desc' },
      include: {
        facture: {
          select: {
            number: true,
            inscription: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                contactName: true,
                contactPhone: true,
                prospect: {
                  select: { id: true, firstName: true, lastName: true, phone: true },
                },
              },
            },
          },
        },
      },
    });

    const rows = payments.map((p) => {
      const ins = p.facture?.inscription;
      const pr = ins?.prospect;
      // Parent = the prospect when linked, else the contact snapshot.
      const parentName = pr
        ? `${pr.lastName} ${pr.firstName}`.trim()
        : ins?.contactName || null;
      const parentPhone = pr?.phone ?? ins?.contactPhone ?? null;
      return {
        id: p.id,
        paidAt: p.paidAt,
        amount: p.amount,
        method: p.method,
        reference: p.reference,
        note: p.note,
        factureNumber: p.facture?.number ?? null,
        inscriptionId: ins?.id ?? null,
        student: ins ? `${ins.lastName} ${ins.firstName}`.trim() : null,
        parentId: pr?.id ?? null,
        parentName,
        parentPhone,
      };
    });

    const total = round2(rows.reduce((s, r) => s + r.amount, 0));
    const byMethod = {};
    for (const r of rows) byMethod[r.method] = round2((byMethod[r.method] ?? 0) + r.amount);

    return { payments: rows, total, count: rows.length, byMethod };
  },

  /** Fetch the facture for an inscription (the dossier's commande). */
  async getFactureForInscription(scope, inscriptionId) {
    const f = await prisma.facture.findUnique({
      where: { inscriptionId },
      include: FACTURE_INCLUDE,
    });
    if (!f) throw new NotFoundError('Aucune facture pour cette inscription');
    if (f.schoolId !== scope) throw new ForbiddenError('Facture appartient à un autre établissement');
    return f;
  },

  /**
   * Record one installment against a facture. Recomputes paidAmount and the
   * status (unpaid -> partial -> paid). Cannot pay a signed facture or overpay.
   */
  async addPayment(scope, factureId, data) {
    const facture = await this.getFacture(scope, factureId);
    if (facture.status === FACTURE_STATUS.SIGNED) {
      throw new ConflictError('La facture est déjà signée ; aucun paiement supplémentaire autorisé');
    }
    await assertYearWritable(facture.inscription?.academicYearId, scope);
    const amount = round2(data.amount);
    if (amount <= 0) throw new BadRequestError('Le montant du paiement doit être positif');

    const balance = round2(facture.totalAmount - facture.paidAmount);
    if (amount > balance + 0.001) {
      throw new BadRequestError(
        `Le paiement ${amount} dépasse le solde restant ${balance}`
      );
    }

    return prisma.$transaction(async (tx) => {
      await tx.payment.create({
        data: {
          factureId,
          amount,
          method: data.method ?? 'cash',
          reference: data.reference ?? null,
          paidAt: data.paidAt ?? new Date(),
          note: data.note ?? null,
        },
      });

      const paidAmount = round2(facture.paidAmount + amount);
      const status =
        paidAmount >= round2(facture.totalAmount)
          ? FACTURE_STATUS.PAID
          : paidAmount > 0
            ? FACTURE_STATUS.PARTIAL
            : FACTURE_STATUS.UNPAID;

      return tx.facture.update({
        where: { id: factureId },
        data: { paidAmount, status },
        include: FACTURE_INCLUDE,
      });
    });
  },

  /** Remove a payment (correction). Recomputes the facture totals/status. */
  async removePayment(scope, paymentId) {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: { facture: true },
    });
    if (!payment) throw new NotFoundError('Paiement introuvable');
    if (payment.facture.schoolId !== scope) {
      throw new ForbiddenError('Paiement appartient à un autre établissement');
    }
    if (payment.facture.status === FACTURE_STATUS.SIGNED) {
      throw new ConflictError("Impossible de modifier les paiements d'une facture signée");
    }
    const insc = await prisma.inscription.findUnique({
      where: { id: payment.facture.inscriptionId },
      select: { academicYearId: true },
    });
    await assertYearWritable(insc?.academicYearId, scope);

    return prisma.$transaction(async (tx) => {
      await tx.payment.delete({ where: { id: paymentId } });
      const paidAmount = round2(payment.facture.paidAmount - payment.amount);
      const status =
        paidAmount >= round2(payment.facture.totalAmount)
          ? FACTURE_STATUS.PAID
          : paidAmount > 0
            ? FACTURE_STATUS.PARTIAL
            : FACTURE_STATUS.UNPAID;
      return tx.facture.update({
        where: { id: payment.factureId },
        data: { paidAmount, status },
        include: FACTURE_INCLUDE,
      });
    });
  },

};
