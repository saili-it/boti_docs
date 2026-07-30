import { z } from 'zod';

// Facture lifecycle: unpaid -> partial -> paid -> signed.
export const FACTURE_STATUS = {
  UNPAID: 'unpaid',
  PARTIAL: 'partial',
  PAID: 'paid',
  SIGNED: 'signed',
};

export const PAYMENT_METHODS = ['cash', 'cheque', 'virement', 'carte'];

// Record one installment against a facture.
export const createPaymentSchema = z.object({
  amount: z.number().positive().max(10000000),
  method: z.enum(PAYMENT_METHODS).default('cash'),
  reference: z.string().max(120).optional().nullable(),
  paidAt: z.coerce.date().optional().nullable(),
  note: z.string().max(500).optional().nullable(),
});

// Record an encaissement of scolarité against a dossier's échéancier. Only an
// AMOUNT is sent — the server spreads it over the unpaid months oldest-first, so
// "3 mois" and "4500 DH" are the same request. Overpaying the balance is refused.
export const createEncaissementSchema = z.object({
  inscriptionId: z.string().min(1),
  amount: z.number().positive().max(10000000),
  method: z.enum(PAYMENT_METHODS).default('cash'),
  reference: z.string().max(120).optional().nullable(),
  paidAt: z.coerce.date().optional().nullable(),
  note: z.string().max(500).optional().nullable(),
});

// Encaissements journal filters (across the école, most recent first).
export const encaissementsQuery = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  method: z.enum(PAYMENT_METHODS).optional(),
  inscriptionId: z.string().min(1).optional(),
  q: z.string().max(120).optional(),
});

// Payments journal filters (all across the école, most recent first). `q`
// searches by student name OR parent name/phone.
export const paymentsJournalQuery = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  method: z.enum(PAYMENT_METHODS).optional(),
  q: z.string().max(120).optional(),
});

/**
 * One remise granted to a dossier. Either a catalogue one (`discountId`, whose
 * value/type/motif are resolved server-side — the client never supplies the
 * amount, so a tampered payload can't invent a 90 % remise) or a remise
 * négociée typed by finance (`value` + `type`).
 *
 *   serviceId  — restrict it to one service; omitted, it works on the whole
 *                eligible base, which is what every remise did before.
 *   recurrence — "facture" (default) | "monthly" | "both". Omitted for a
 *                catalogue remise, the catalogue's defaultRecurrence applies.
 */
export const remiseEntrySchema = z
  .object({
    discountId: z.string().min(1).optional().nullable(),
    serviceId: z.string().min(1).optional().nullable(),
    recurrence: z.enum(['facture', 'monthly', 'both']).optional(),
    value: z.number().positive().max(1000000).optional(),
    type: z.enum(['percent', 'fixed']).optional(),
    label: z.string().max(160).optional(),
    note: z.string().max(500).optional().nullable(),
  })
  // A remise négociée has no catalogue row to take its amount from.
  .refine((v) => v.discountId || (v.value != null && v.type), {
    message: 'Une remise négociée doit préciser un montant et un type',
    path: ['value'],
  });

// Replace the remises granted to a dossier (the picker is a set, so saving it
// is a set operation).
export const setRemisesSchema = z.object({
  discounts: z.array(remiseEntrySchema).max(20),
});

// Generate a facture for a pending inscription: the chosen optionnel services
// (obligatoires are auto-added) + mandatory scolarité + the remises.
export const generateFactureSchema = z.object({
  serviceIds: z.array(z.string().min(1)).max(50).optional(),
  tuitionMonths: z.coerce.number().int().min(1).max(12).optional(),
  // Omitted entirely → whatever reception already granted on the dossier
  // applies. Sent (even empty) → it replaces that set.
  discounts: z.array(remiseEntrySchema).max(20).optional(),
});
