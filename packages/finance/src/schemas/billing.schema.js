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

// Payments journal filters (all across the école, most recent first). `q`
// searches by student name OR parent name/phone.
export const paymentsJournalQuery = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  method: z.enum(PAYMENT_METHODS).optional(),
  q: z.string().max(120).optional(),
});

// Generate a facture for a pending inscription: the chosen optionnel services
// (obligatoires are auto-added) + mandatory scolarité + an optional remise.
export const generateFactureSchema = z.object({
  serviceIds: z.array(z.string().min(1)).max(50).optional(),
  tuitionMonths: z.coerce.number().int().min(1).max(12).optional(),
  discountValue: z.number().nonnegative().max(1000000).optional().nullable(),
  discountType: z.enum(['percent', 'fixed']).optional().nullable(),
  discountReason: z.string().max(160).optional().nullable(),
});
