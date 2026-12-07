-- Migration: 0060_add_demo_payment_and_unified_invoices.sql
-- Description: Adds isolated demo payment markers across payment/refund/tax invoice records,
--              supports commercial receipts alongside GST tax invoices for non-tax stores,
--              and allows organization-level notifications (subscriptions & invoices) in notification_outbox.

-- 1. Mark simulated / demo payments explicitly across payments, attempts, and refunds
ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS payments_store_demo_idx
  ON payments (store_id, is_demo, created_at DESC);

ALTER TABLE payment_attempts
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE refunds
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Extend tax_invoices to support commercial receipts (non-tax stores) and isolated demo series
--    Note: Keep tax_invoice_sequences untouched for gapless live GST Rule 46 sequential numbering.
CREATE TABLE IF NOT EXISTS tax_document_sequences (
  store_id UUID NOT NULL REFERENCES stores (id) ON DELETE CASCADE,
  financial_year TEXT NOT NULL,
  series TEXT NOT NULL,
  last_number INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, financial_year, series),
  CONSTRAINT tax_document_sequences_fy_check CHECK (financial_year ~ '^[0-9]{4}$'),
  CONSTRAINT tax_document_sequences_series_check CHECK (
    series IN ('COMMERCIAL_RECEIPT', 'DEMO_TAX_INVOICE', 'DEMO_RECEIPT')
  ),
  CONSTRAINT tax_document_sequences_number_check CHECK (last_number >= 0)
);

ALTER TABLE tax_invoices
  ADD COLUMN IF NOT EXISTS document_type TEXT NOT NULL DEFAULT 'TAX_INVOICE',
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE tax_invoices
  DROP CONSTRAINT IF EXISTS tax_invoices_document_type_check;

ALTER TABLE tax_invoices
  ADD CONSTRAINT tax_invoices_document_type_check CHECK (
    document_type IN ('TAX_INVOICE', 'COMMERCIAL_RECEIPT')
  );

ALTER TABLE tax_invoices
  DROP CONSTRAINT IF EXISTS tax_invoices_store_fy_sequence_unique;

ALTER TABLE tax_invoices
  DROP CONSTRAINT IF EXISTS tax_invoices_store_fy_series_seq_unique;

ALTER TABLE tax_invoices
  ADD CONSTRAINT tax_invoices_store_fy_series_seq_unique UNIQUE (
    store_id,
    financial_year,
    document_type,
    is_demo,
    sequence_number
  );

CREATE INDEX IF NOT EXISTS tax_invoices_store_doc_type_idx
  ON tax_invoices (store_id, document_type, is_demo, issued_at DESC);

-- 3. Extend notification_outbox to support organization/platform subscription & billing notifications
ALTER TABLE notification_outbox
  ALTER COLUMN store_id DROP NOT NULL;

ALTER TABLE notification_outbox
  ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations (id) ON DELETE CASCADE;

ALTER TABLE notification_outbox
  DROP CONSTRAINT IF EXISTS notification_outbox_tenant_scope_check;

ALTER TABLE notification_outbox
  ADD CONSTRAINT notification_outbox_tenant_scope_check CHECK (
    store_id IS NOT NULL OR organization_id IS NOT NULL
  );

CREATE UNIQUE INDEX IF NOT EXISTS notification_outbox_org_idempotency_key_idx
  ON notification_outbox (organization_id, idempotency_key)
  WHERE store_id IS NULL;

CREATE INDEX IF NOT EXISTS notification_outbox_org_status_idx
  ON notification_outbox (organization_id, status, created_at DESC)
  WHERE organization_id IS NOT NULL;

ALTER TABLE notification_outbox
  DROP CONSTRAINT IF EXISTS notification_outbox_type_check;

ALTER TABLE notification_outbox
  ADD CONSTRAINT notification_outbox_type_check CHECK (notification_type IN (
    'ORDER_CONFIRMATION',
    'ORDER_FULFILLMENT',
    'ORDER_CANCELLED',
    'REFUND_CONFIRMATION',
    'MERCHANT_NEW_ORDER',
    'LOW_STOCK_ALERT',
    'RETURN_REQUESTED',
    'RETURN_APPROVED',
    'RETURN_REJECTED',
    'ABANDONED_CART_RECOVERY',
    'GIFT_CARD_DELIVERY',
    'SUBSCRIPTION_INVOICE',
    'SUBSCRIPTION_EXPIRING',
    'SUBSCRIPTION_PAYMENT_FAILED',
    'STORE_SUSPENDED'
  ));
