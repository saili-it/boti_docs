-- Two tiers of remise, and a per-service rule for which tier it accepts.
--
--   discounts.tier            "standard" | "admin"
--     Who may grant it. "admin" requires the new finance:discountAdmin
--     permission; the admin role holds "*" so it gets it automatically.
--
--   services.discountPolicy   "none" | "standard" | "admin"
--     What the service accepts. "none" is never discounted (frais
--     d'inscription…), "standard" accepts a normal remise, "admin" only an
--     admin one. Admin outranks standard, so an admin remise also reduces
--     "standard" services.
--
-- Both default to "standard" so nothing changes for existing rows: every
-- current remise stays grantable by finance, and every current service stays
-- discountable exactly as it is today.

ALTER TABLE "discounts" ADD COLUMN "tier" TEXT NOT NULL DEFAULT 'standard';

ALTER TABLE "services" ADD COLUMN "discountPolicy" TEXT NOT NULL DEFAULT 'standard';
