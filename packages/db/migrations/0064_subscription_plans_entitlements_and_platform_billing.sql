-- Migration: 0061_subscription_plans_entitlements_and_platform_billing.sql
-- Description: Extends SaaS subscription plans & subscriptions to support both Store-level and
--              Merchant/Organization-level tiers, adds store-independent platform payment & invoice
--              ledgers, and migrates pre-existing active stores under a bounded 14-day grace policy.

-- 1. Extend platform_plans with store vs organization billing scope, yearly pricing & grace settings
ALTER TABLE platform_plans
  ADD COLUMN IF NOT EXISTS billing_scope TEXT NOT NULL DEFAULT 'ORGANIZATION',
  ADD COLUMN IF NOT EXISTS annual_price_cents INT,
  ADD COLUMN IF NOT EXISTS trial_days INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS grace_period_days INT NOT NULL DEFAULT 7,
  ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;

ALTER TABLE platform_plans
  DROP CONSTRAINT IF EXISTS platform_plans_billing_scope_check;

ALTER TABLE platform_plans
  ADD CONSTRAINT platform_plans_billing_scope_check CHECK (
    billing_scope IN ('STORE', 'ORGANIZATION')
  );

ALTER TABLE platform_plans
  DROP CONSTRAINT IF EXISTS platform_plans_trial_grace_check;

ALTER TABLE platform_plans
  ADD CONSTRAINT platform_plans_trial_grace_check CHECK (
    trial_days >= 0 AND grace_period_days >= 0 AND max_stores >= 1 AND max_products_per_store >= 1
  );

UPDATE platform_plans
SET
  sort_order = CASE code
    WHEN 'starter' THEN 100
    WHEN 'growth' THEN 200
    WHEN 'enterprise' THEN 300
    ELSE sort_order
  END,
  annual_price_cents = COALESCE(annual_price_cents, monthly_price_cents * 10)
WHERE code IN ('starter', 'growth', 'enterprise');

-- Seed store-level plans while preserving starter / growth / enterprise organization plans
INSERT INTO platform_plans (
  id,
  code,
  name,
  description,
  billing_scope,
  monthly_price_cents,
  annual_price_cents,
  currency,
  max_stores,
  max_products_per_store,
  transaction_fee_basis_points,
  trial_days,
  grace_period_days,
  is_public,
  sort_order,
  features,
  status
)
VALUES
  (
    'a0000000-0000-4000-8000-000000000004',
    'store-launch',
    'Store Starter',
    'Single-store entitlement with core catalog, checkout, and standard shipping tools',
    'STORE',
    99900,
    999000,
    'INR',
    1,
    250,
    200,
    0,
    7,
    TRUE,
    10,
    '["single_store", "standard_checkout", "email_support"]'::jsonb,
    'ACTIVE'
  ),
  (
    'a0000000-0000-4000-8000-000000000005',
    'store-pro',
    'Store Pro',
    'Full single-store toolkit with custom domains, staff roles, and analytics',
    'STORE',
    249900,
    2499000,
    'INR',
    1,
    2500,
    150,
    0,
    7,
    TRUE,
    20,
    '["single_store", "custom_domains", "advanced_analytics", "abandoned_cart_recovery", "staff_roles", "priority_support"]'::jsonb,
    'ACTIVE'
  )
ON CONFLICT (code) DO NOTHING;

-- 2. Extend platform_subscriptions for store-level + organization-level coverage & source tracking
ALTER TABLE platform_subscriptions
  ADD COLUMN IF NOT EXISTS scope TEXT NOT NULL DEFAULT 'ORGANIZATION',
  ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES stores (id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS billing_interval TEXT NOT NULL DEFAULT 'MONTHLY',
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'BILLING',
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS grace_period_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS canceled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_payment_transaction_id UUID,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE platform_subscriptions
  DROP CONSTRAINT IF EXISTS platform_subscriptions_scope_check;

ALTER TABLE platform_subscriptions
  ADD CONSTRAINT platform_subscriptions_scope_check CHECK (scope IN ('STORE', 'ORGANIZATION'));

ALTER TABLE platform_subscriptions
  DROP CONSTRAINT IF EXISTS platform_subscriptions_billing_interval_check;

ALTER TABLE platform_subscriptions
  ADD CONSTRAINT platform_subscriptions_billing_interval_check CHECK (
    billing_interval IN ('MONTHLY', 'YEARLY', 'CUSTOM')
  );

ALTER TABLE platform_subscriptions
  DROP CONSTRAINT IF EXISTS platform_subscriptions_source_check;

ALTER TABLE platform_subscriptions
  ADD CONSTRAINT platform_subscriptions_source_check CHECK (
    source IN ('BILLING', 'ADMIN_GRANT', 'LEGACY_MIGRATION', 'DEMO', 'SEED')
  );

ALTER TABLE platform_subscriptions
  DROP CONSTRAINT IF EXISTS platform_subscriptions_scope_store_check;

ALTER TABLE platform_subscriptions
  ADD CONSTRAINT platform_subscriptions_scope_store_check CHECK (
    (scope = 'STORE' AND store_id IS NOT NULL)
    OR (scope = 'ORGANIZATION' AND store_id IS NULL)
  );

-- Deduplicate any pre-existing non-terminal organization subscriptions before enforcing unique partial index
WITH ranked_org_subs AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY organization_id
      ORDER BY current_period_end DESC, created_at DESC, id DESC
    ) AS rn
  FROM platform_subscriptions
  WHERE scope = 'ORGANIZATION'
    AND status IN ('TRIAL', 'ACTIVE', 'PAST_DUE')
)
UPDATE platform_subscriptions ps
SET status = 'EXPIRED',
    updated_at = NOW()
FROM ranked_org_subs r
WHERE ps.id = r.id
  AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS platform_subscriptions_active_org_idx
  ON platform_subscriptions (organization_id)
  WHERE scope = 'ORGANIZATION' AND status IN ('TRIAL', 'ACTIVE', 'PAST_DUE');

CREATE UNIQUE INDEX IF NOT EXISTS platform_subscriptions_active_store_idx
  ON platform_subscriptions (store_id)
  WHERE scope = 'STORE' AND store_id IS NOT NULL AND status IN ('TRIAL', 'ACTIVE', 'PAST_DUE');

CREATE INDEX IF NOT EXISTS platform_subscriptions_store_id_idx
  ON platform_subscriptions (store_id)
  WHERE store_id IS NOT NULL;

-- 3. Controlled legacy backfill / 14-day transition grace policy for pre-existing ACTIVE stores
--    Tag unbilled 0033 rows as LEGACY_MIGRATION (never reported as live paid MRR) and convert any
--    organization holding existing ACTIVE stores to a bounded 14-day grace TRIAL rather than
--    taking live storefronts down or leaving permanent free plans active indefinitely.
UPDATE platform_subscriptions ps
SET
  source = 'LEGACY_MIGRATION',
  status = CASE
    WHEN EXISTS (
      SELECT 1 FROM stores s
      WHERE s.organization_id = ps.organization_id AND s.status = 'ACTIVE'
    ) THEN 'TRIAL'
    WHEN ps.current_period_end <= NOW() THEN 'EXPIRED'
    ELSE ps.status
  END,
  plan_id = CASE
    WHEN (
      SELECT COUNT(*) FROM stores s
      WHERE s.organization_id = ps.organization_id AND s.status = 'ACTIVE'
    ) > 1 AND ps.plan_id = 'a0000000-0000-4000-8000-000000000001'
      THEN 'a0000000-0000-4000-8000-000000000002'
    ELSE ps.plan_id
  END,
  current_period_end = CASE
    WHEN EXISTS (
      SELECT 1 FROM stores s
      WHERE s.organization_id = ps.organization_id AND s.status = 'ACTIVE'
    ) THEN GREATEST(ps.current_period_end, NOW() + INTERVAL '14 days')
    ELSE ps.current_period_end
  END,
  grace_period_ends_at = CASE
    WHEN EXISTS (
      SELECT 1 FROM stores s
      WHERE s.organization_id = ps.organization_id AND s.status = 'ACTIVE'
    ) THEN GREATEST(COALESCE(ps.grace_period_ends_at, ps.current_period_end), NOW() + INTERVAL '14 days')
    ELSE ps.grace_period_ends_at
  END,
  metadata = jsonb_set(COALESCE(ps.metadata, '{}'::jsonb), '{legacyBackfillAt}', to_jsonb(NOW())),
  updated_at = NOW()
WHERE ps.last_payment_transaction_id IS NULL
  AND ps.source = 'BILLING';

-- Ensure any existing org with an ACTIVE store that has no non-terminal subscription row receives the 14-day transition grace
INSERT INTO platform_subscriptions (
  id,
  organization_id,
  plan_id,
  scope,
  status,
  billing_interval,
  source,
  is_demo,
  current_period_start,
  current_period_end,
  grace_period_ends_at,
  metadata
)
SELECT
  gen_random_uuid(),
  o.id,
  CASE
    WHEN (SELECT COUNT(*) FROM stores s2 WHERE s2.organization_id = o.id AND s2.status = 'ACTIVE') > 1
      THEN 'a0000000-0000-4000-8000-000000000002'::uuid
    ELSE 'a0000000-0000-4000-8000-000000000001'::uuid
  END,
  'ORGANIZATION',
  'TRIAL',
  'MONTHLY',
  'LEGACY_MIGRATION',
  FALSE,
  NOW(),
  NOW() + INTERVAL '14 days',
  NOW() + INTERVAL '14 days',
  jsonb_build_object('legacyBackfillAt', NOW())
FROM organizations o
WHERE EXISTS (
  SELECT 1 FROM stores s WHERE s.organization_id = o.id AND s.status = 'ACTIVE'
)
AND NOT EXISTS (
  SELECT 1 FROM platform_subscriptions ps
  WHERE ps.organization_id = o.id
    AND ps.scope = 'ORGANIZATION'
    AND ps.status IN ('TRIAL', 'ACTIVE', 'PAST_DUE')
);

-- 4. Platform Billing Ledger (store-independent SaaS subscription payments & invoices)
CREATE TABLE IF NOT EXISTS platform_payment_transactions (
  id UUID PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE RESTRICT,
  store_id UUID REFERENCES stores (id) ON DELETE RESTRICT,
  subscription_id UUID REFERENCES platform_subscriptions (id) ON DELETE SET NULL,
  plan_id UUID NOT NULL REFERENCES platform_plans (id) ON DELETE RESTRICT,
  scope TEXT NOT NULL CHECK (scope IN ('STORE', 'ORGANIZATION')),
  billing_interval TEXT NOT NULL CHECK (billing_interval IN ('MONTHLY', 'YEARLY', 'CUSTOM')),
  amount_cents BIGINT NOT NULL CHECK (amount_cents >= 0),
  currency TEXT NOT NULL CHECK (currency = UPPER(TRIM(currency)) AND LENGTH(currency) = 3),
  status TEXT NOT NULL DEFAULT 'CREATED' CHECK (status IN (
    'CREATED',
    'PENDING',
    'CAPTURED',
    'FAILED',
    'CANCELLED',
    'REQUIRES_RECONCILIATION',
    'REFUNDED'
  )),
  provider TEXT NOT NULL CHECK (provider IN ('RAZORPAY', 'DEMO')),
  provider_order_id TEXT,
  provider_payment_id TEXT,
  provider_signature TEXT,
  idempotency_key TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  failure_reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT platform_payment_tx_scope_store_check CHECK (
    (scope = 'STORE' AND store_id IS NOT NULL)
    OR (scope = 'ORGANIZATION' AND store_id IS NULL)
  ),
  CONSTRAINT platform_payment_tx_org_idempotency_unique UNIQUE (organization_id, idempotency_key)
);

CREATE UNIQUE INDEX IF NOT EXISTS platform_payment_tx_provider_payment_idx
  ON platform_payment_transactions (provider, provider_payment_id)
  WHERE provider_payment_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS platform_payment_tx_provider_order_idx
  ON platform_payment_transactions (provider, provider_order_id)
  WHERE provider_order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS platform_payment_tx_org_created_idx
  ON platform_payment_transactions (organization_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS platform_invoice_sequences (
  financial_year TEXT NOT NULL,
  series TEXT NOT NULL,
  last_number INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (financial_year, series),
  CONSTRAINT platform_invoice_sequences_fy_check CHECK (financial_year ~ '^[0-9]{4}$'),
  CONSTRAINT platform_invoice_sequences_series_check CHECK (series IN ('SUBSCRIPTION', 'DEMO_SUBSCRIPTION')),
  CONSTRAINT platform_invoice_sequences_num_check CHECK (last_number >= 0)
);

CREATE TABLE IF NOT EXISTS platform_invoices (
  id UUID PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES organizations (id) ON DELETE RESTRICT,
  store_id UUID REFERENCES stores (id) ON DELETE RESTRICT,
  subscription_id UUID NOT NULL REFERENCES platform_subscriptions (id) ON DELETE RESTRICT,
  payment_transaction_id UUID NOT NULL REFERENCES platform_payment_transactions (id) ON DELETE RESTRICT,
  invoice_number TEXT NOT NULL UNIQUE,
  financial_year TEXT NOT NULL,
  sequence_number INT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  currency TEXT NOT NULL CHECK (currency = UPPER(TRIM(currency)) AND LENGTH(currency) = 3),
  sac_code TEXT NOT NULL DEFAULT '998314',
  seller JSONB NOT NULL,
  buyer JSONB NOT NULL,
  description TEXT NOT NULL,
  subtotal BIGINT NOT NULL CHECK (subtotal >= 0),
  tax_total BIGINT NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
  grand_total BIGINT NOT NULL CHECK (grand_total >= 0),
  status TEXT NOT NULL DEFAULT 'ISSUED' CHECK (status IN ('ISSUED', 'VOID')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT platform_invoices_payment_tx_unique UNIQUE (payment_transaction_id),
  CONSTRAINT platform_invoices_fy_series_seq_unique UNIQUE (financial_year, is_demo, sequence_number),
  CONSTRAINT platform_invoices_number_format_check CHECK (invoice_number ~ '^[A-Za-z0-9/-]{1,20}$')
);

CREATE INDEX IF NOT EXISTS platform_invoices_org_issued_idx
  ON platform_invoices (organization_id, issued_at DESC);

CREATE OR REPLACE FUNCTION prevent_platform_invoice_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Platform subscription invoices are immutable and cannot be updated or deleted.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_platform_invoice_mutation ON platform_invoices;
CREATE TRIGGER trg_prevent_platform_invoice_mutation
BEFORE UPDATE OR DELETE ON platform_invoices
FOR EACH ROW
EXECUTE FUNCTION prevent_platform_invoice_mutation();
