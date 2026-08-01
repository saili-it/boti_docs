-- Which month a scolarité line of a facture prepays.
--
-- Before: the facture always billed the "1er mois" and the "dernier mois", and
-- the échéancier recognised them by position — the first Scolarité line meant
-- the entry month, the second meant the année's end. Finance could not collect
-- a trimestre or the whole année up front, and the two lines carried no month
-- of their own beyond a French label.
--
-- After: each scolarité line names its month explicitly, so finance picks any
-- set of months on the facture and the échéancier knows exactly which ones are
-- already settled.
--
-- Left NULL on every existing row: back-filling from labels would mean parsing
-- "Scolarité — 1er mois (septembre 2025)" in SQL. echeancier.service detects the
-- absence of periods on a facture and applies the old 1er/dernier reading
-- instead, so factures raised before today keep valuing their months exactly as
-- they do now.

ALTER TABLE "facture_lines" ADD COLUMN "period" TIMESTAMP(3);
