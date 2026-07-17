-- Money columns move from DOUBLE PRECISION (binary float, rounding drift) to
-- DECIMAL(10,2) (exact). Values are rounded to 2 decimals on conversion — the
-- app always displayed/computed money at 2 decimals already.

ALTER TABLE "factures"
  ALTER COLUMN "totalAmount" TYPE DECIMAL(10,2) USING ROUND("totalAmount"::numeric, 2),
  ALTER COLUMN "paidAmount"  TYPE DECIMAL(10,2) USING ROUND("paidAmount"::numeric, 2);

ALTER TABLE "facture_lines"
  ALTER COLUMN "amount" TYPE DECIMAL(10,2) USING ROUND("amount"::numeric, 2);

ALTER TABLE "payments"
  ALTER COLUMN "amount" TYPE DECIMAL(10,2) USING ROUND("amount"::numeric, 2);

ALTER TABLE "receipts"
  ALTER COLUMN "amount" TYPE DECIMAL(10,2) USING ROUND("amount"::numeric, 2);

ALTER TABLE "grille_tarifs"
  ALTER COLUMN "price" TYPE DECIMAL(10,2) USING ROUND("price"::numeric, 2);

ALTER TABLE "level_tuitions"
  ALTER COLUMN "amount" TYPE DECIMAL(10,2) USING ROUND("amount"::numeric, 2);

ALTER TABLE "discounts"
  ALTER COLUMN "value" TYPE DECIMAL(10,2) USING ROUND("value"::numeric, 2);

ALTER TABLE "expenses"
  ALTER COLUMN "amount" TYPE DECIMAL(10,2) USING ROUND("amount"::numeric, 2);
