import { generateUuidV7, type DatabaseClient } from "@calcart/db";
import type {
  BillingInterval,
  CreatePlanInput,
  PlatformInvoiceDTO,
  PlatformInvoiceParty,
  PlatformPaymentProviderType,
  PlatformPaymentStatus,
  PlatformPaymentTransactionDTO,
  PlatformPlanDTO,
  PlatformSubscriptionDTO,
  SubscriptionScope,
  SubscriptionSource,
  SubscriptionStatus,
  UpdatePlanInput,
} from "../domain/types.js";

interface PlanRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  billing_scope: "STORE" | "ORGANIZATION";
  monthly_price_cents: number;
  annual_price_cents: number | null;
  currency: string;
  max_stores: number;
  max_products_per_store: number;
  transaction_fee_basis_points: number;
  trial_days: number;
  grace_period_days: number;
  is_public: boolean;
  sort_order: number;
  features: unknown;
  status: "ACTIVE" | "ARCHIVED";
  created_at: Date;
  updated_at: Date;
}

interface SubscriptionRow {
  id: string;
  organization_id: string;
  store_id: string | null;
  plan_id: string;
  plan_code: string;
  plan_name: string;
  scope: SubscriptionScope;
  status: SubscriptionStatus;
  billing_interval: BillingInterval;
  source: SubscriptionSource;
  is_demo: boolean;
  current_period_start: Date;
  current_period_end: Date;
  grace_period_ends_at: Date | null;
  cancel_at_period_end: boolean;
  canceled_at: Date | null;
  last_payment_transaction_id: string | null;
  created_at: Date;
  updated_at: Date;
}

interface PaymentTransactionRow {
  id: string;
  organization_id: string;
  store_id: string | null;
  subscription_id: string | null;
  plan_id: string;
  scope: SubscriptionScope;
  billing_interval: BillingInterval;
  amount_cents: number;
  currency: string;
  status: PlatformPaymentStatus;
  provider: PlatformPaymentProviderType;
  provider_order_id: string | null;
  provider_payment_id: string | null;
  provider_signature: string | null;
  idempotency_key: string;
  is_demo: boolean;
  failure_reason: string | null;
  metadata: Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

interface InvoiceRow {
  id: string;
  organization_id: string;
  store_id: string | null;
  subscription_id: string | null;
  payment_transaction_id: string | null;
  invoice_number: string;
  financial_year: string;
  sequence_number: number;
  issued_at: Date;
  currency: string;
  sac_code: string;
  seller: PlatformInvoiceParty;
  buyer: PlatformInvoiceParty;
  description: string;
  subtotal: string | number;
  tax_total: string | number;
  grand_total: string | number;
  status: "ISSUED" | "VOID";
  is_demo: boolean;
  metadata: Record<string, unknown> | null;
  created_at: Date;
}

function parseFeatures(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === "string");
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === "string")
        : [];
    } catch {
      return [];
    }
  }
  return [];
}

function mapPlanRow(row: PlanRow): PlatformPlanDTO {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description ?? "",
    billingScope: row.billing_scope,
    monthlyPriceCents: Number(row.monthly_price_cents),
    annualPriceCents:
      row.annual_price_cents === null || row.annual_price_cents === undefined
        ? null
        : Number(row.annual_price_cents),
    currency: row.currency,
    maxStores: Number(row.max_stores),
    maxProductsPerStore: Number(row.max_products_per_store),
    transactionFeeBasisPoints: Number(row.transaction_fee_basis_points),
    trialDays: Number(row.trial_days ?? 0),
    gracePeriodDays: Number(row.grace_period_days ?? 3),
    isPublic: Boolean(row.is_public),
    sortOrder: Number(row.sort_order ?? 0),
    features: parseFeatures(row.features),
    status: row.status,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function mapSubscriptionRow(row: SubscriptionRow): PlatformSubscriptionDTO {
  return {
    id: row.id,
    organizationId: row.organization_id,
    storeId: row.store_id ?? null,
    planId: row.plan_id,
    planCode: row.plan_code,
    planName: row.plan_name,
    scope: row.scope,
    status: row.status,
    billingInterval: row.billing_interval,
    source: row.source,
    isDemo: Boolean(row.is_demo),
    currentPeriodStart: new Date(row.current_period_start),
    currentPeriodEnd: new Date(row.current_period_end),
    gracePeriodEndsAt: row.grace_period_ends_at ? new Date(row.grace_period_ends_at) : null,
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    canceledAt: row.canceled_at ? new Date(row.canceled_at) : null,
    lastPaymentTransactionId: row.last_payment_transaction_id ?? null,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function mapPaymentRow(row: PaymentTransactionRow): PlatformPaymentTransactionDTO {
  return {
    id: row.id,
    organizationId: row.organization_id,
    storeId: row.store_id ?? null,
    subscriptionId: row.subscription_id ?? null,
    planId: row.plan_id,
    scope: row.scope,
    billingInterval: row.billing_interval,
    amountCents: Number(row.amount_cents),
    currency: row.currency,
    status: row.status,
    provider: row.provider,
    providerOrderId: row.provider_order_id ?? null,
    providerPaymentId: row.provider_payment_id ?? null,
    providerSignature: row.provider_signature ?? null,
    idempotencyKey: row.idempotency_key,
    isDemo: Boolean(row.is_demo),
    failureReason: row.failure_reason ?? null,
    metadata: row.metadata ?? {},
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function mapInvoiceRow(row: InvoiceRow): PlatformInvoiceDTO {
  return {
    id: row.id,
    organizationId: row.organization_id,
    storeId: row.store_id ?? null,
    subscriptionId: row.subscription_id ?? null,
    paymentTransactionId: row.payment_transaction_id ?? null,
    invoiceNumber: row.invoice_number,
    financialYear: row.financial_year,
    sequenceNumber: Number(row.sequence_number),
    issuedAt: new Date(row.issued_at),
    currency: row.currency,
    sacCode: row.sac_code,
    seller: row.seller,
    buyer: row.buyer,
    description: row.description,
    subtotal: Number(row.subtotal),
    taxTotal: Number(row.tax_total),
    grandTotal: Number(row.grand_total),
    status: row.status,
    isDemo: Boolean(row.is_demo),
    metadata: row.metadata ?? {},
    createdAt: new Date(row.created_at),
  };
}

export class SubscriptionRepository {
  // ─── Plans ────────────────────────────────────────────────────────────────

  async listPlans(
    client: DatabaseClient,
    filters?: {
      scope?: "STORE" | "ORGANIZATION";
      includeArchived?: boolean;
      publicOnly?: boolean;
    },
  ): Promise<PlatformPlanDTO[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (!filters?.includeArchived) {
      conditions.push(`status = 'ACTIVE'`);
    }
    if (filters?.publicOnly) {
      conditions.push(`is_public = TRUE`);
    }
    if (filters?.scope) {
      params.push(filters.scope);
      conditions.push(`billing_scope = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const res = await client.query<PlanRow>(
      `SELECT * FROM platform_plans ${whereClause} ORDER BY sort_order ASC, monthly_price_cents ASC, created_at ASC`,
      params,
    );
    return res.rows.map(mapPlanRow);
  }

  async findPlanById(client: DatabaseClient, planId: string): Promise<PlatformPlanDTO | null> {
    const res = await client.query<PlanRow>(`SELECT * FROM platform_plans WHERE id = $1`, [planId]);
    return res.rows[0] ? mapPlanRow(res.rows[0]) : null;
  }

  async findPlanByCode(client: DatabaseClient, code: string): Promise<PlatformPlanDTO | null> {
    const res = await client.query<PlanRow>(`SELECT * FROM platform_plans WHERE code = $1`, [
      code.toLowerCase(),
    ]);
    return res.rows[0] ? mapPlanRow(res.rows[0]) : null;
  }

  async createPlan(client: DatabaseClient, input: CreatePlanInput): Promise<PlatformPlanDTO> {
    const id = generateUuidV7();
    const res = await client.query<PlanRow>(
      `INSERT INTO platform_plans (
         id, code, name, description, billing_scope, monthly_price_cents, annual_price_cents,
         currency, max_stores, max_products_per_store, transaction_fee_basis_points,
         trial_days, grace_period_days, is_public, sort_order, features, status, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16::jsonb, 'ACTIVE', NOW(), NOW())
       RETURNING *`,
      [
        id,
        input.code,
        input.name,
        input.description ?? "",
        input.billingScope,
        input.monthlyPriceCents,
        input.annualPriceCents ?? null,
        input.currency ?? "INR",
        input.maxStores,
        input.maxProductsPerStore,
        input.transactionFeeBasisPoints ?? 0,
        input.trialDays ?? 0,
        input.gracePeriodDays ?? 3,
        input.isPublic ?? true,
        input.sortOrder ?? 0,
        JSON.stringify(input.features ?? []),
      ],
    );
    return mapPlanRow(res.rows[0]!);
  }

  async updatePlan(
    client: DatabaseClient,
    planId: string,
    input: UpdatePlanInput,
  ): Promise<PlatformPlanDTO | null> {
    const sets: string[] = [];
    const params: unknown[] = [];

    const push = (col: string, val: unknown, cast = "") => {
      params.push(val);
      sets.push(`${col} = $${params.length}${cast}`);
    };

    if (input.name !== undefined) push("name", input.name);
    if (input.description !== undefined) push("description", input.description);
    if (input.monthlyPriceCents !== undefined) push("monthly_price_cents", input.monthlyPriceCents);
    if (input.annualPriceCents !== undefined) push("annual_price_cents", input.annualPriceCents);
    if (input.maxStores !== undefined) push("max_stores", input.maxStores);
    if (input.maxProductsPerStore !== undefined) push("max_products_per_store", input.maxProductsPerStore);
    if (input.transactionFeeBasisPoints !== undefined) {
      push("transaction_fee_basis_points", input.transactionFeeBasisPoints);
    }
    if (input.trialDays !== undefined) push("trial_days", input.trialDays);
    if (input.gracePeriodDays !== undefined) push("grace_period_days", input.gracePeriodDays);
    if (input.isPublic !== undefined) push("is_public", input.isPublic);
    if (input.sortOrder !== undefined) push("sort_order", input.sortOrder);
    if (input.features !== undefined) push("features", JSON.stringify(input.features), "::jsonb");
    if (input.status !== undefined) push("status", input.status);

    if (sets.length === 0) {
      return this.findPlanById(client, planId);
    }

    sets.push("updated_at = NOW()");
    params.push(planId);

    const res = await client.query<PlanRow>(
      `UPDATE platform_plans SET ${sets.join(", ")} WHERE id = $${params.length} RETURNING *`,
      params,
    );
    return res.rows[0] ? mapPlanRow(res.rows[0]) : null;
  }

  // ─── Store & Organization Lookups ─────────────────────────────────────────

  async findStoreAndOrg(
    client: DatabaseClient,
    storeId: string,
  ): Promise<{
    storeId: string;
    organizationId: string;
    storeStatus: string;
    storeName: string;
    organizationStatus: string;
    organizationName: string;
  } | null> {
    const res = await client.query<{
      store_id: string;
      organization_id: string;
      store_status: string;
      store_name: string;
      org_status: string;
      org_name: string;
    }>(
      `SELECT s.id AS store_id, s.organization_id, s.status AS store_status, s.name AS store_name,
              o.status AS org_status, o.name AS org_name
       FROM stores s
       JOIN organizations o ON o.id = s.organization_id
       WHERE s.id = $1`,
      [storeId],
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      storeId: row.store_id,
      organizationId: row.organization_id,
      storeStatus: row.store_status,
      storeName: row.store_name,
      organizationStatus: row.org_status,
      organizationName: row.org_name,
    };
  }

  async lockOrganization(
    client: DatabaseClient,
    organizationId: string,
  ): Promise<{ id: string; name: string; status: string } | null> {
    const res = await client.query<{ id: string; name: string; status: string }>(
      `SELECT id, name, status FROM organizations WHERE id = $1 FOR UPDATE`,
      [organizationId],
    );
    return res.rows[0] ?? null;
  }

  async findOrganizationBillingContact(
    client: DatabaseClient,
    organizationId: string,
  ): Promise<{
    organizationId: string;
    organizationName: string;
    ownerEmail: string | null;
    ownerName: string | null;
  } | null> {
    const res = await client.query<{
      id: string;
      name: string;
      owner_email: string | null;
      owner_name: string | null;
    }>(
      `SELECT o.id, o.name, u.email AS owner_email, u.name AS owner_name
       FROM organizations o
       LEFT JOIN LATERAL (
         SELECT usr.email, usr.name
         FROM organization_memberships om
         JOIN users usr ON usr.id = om.user_id
         WHERE om.organization_id = o.id
           AND om.status = 'ACTIVE'
         ORDER BY CASE om.role WHEN 'OWNER' THEN 0 WHEN 'ADMIN' THEN 1 ELSE 2 END, om.created_at ASC
         LIMIT 1
       ) u ON TRUE
       WHERE o.id = $1`,
      [organizationId],
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      organizationId: row.id,
      organizationName: row.name,
      ownerEmail: row.owner_email,
      ownerName: row.owner_name,
    };
  }

  async countActiveOrgCoveredStores(
    client: DatabaseClient,
    organizationId: string,
    excludeDemoSubscriptions: boolean,
  ): Promise<number> {
    const res = await client.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt
       FROM stores s
       WHERE s.organization_id = $1
         AND s.status = 'ACTIVE'
         AND NOT EXISTS (
           SELECT 1
           FROM platform_subscriptions ps
           WHERE ps.store_id = s.id
             AND ps.scope = 'STORE'
             AND ps.status IN ('TRIAL', 'ACTIVE', 'PAST_DUE')
             AND (
               (ps.status IN ('TRIAL', 'ACTIVE') AND GREATEST(ps.current_period_end, COALESCE(ps.grace_period_ends_at, ps.current_period_end)) >= NOW())
               OR (ps.status = 'PAST_DUE' AND ps.grace_period_ends_at IS NOT NULL AND ps.grace_period_ends_at >= NOW())
             )
             AND ($2::boolean = FALSE OR ps.is_demo = FALSE)
         )`,
      [organizationId, excludeDemoSubscriptions],
    );
    return Number(res.rows[0]?.cnt ?? 0);
  }

  // ─── Subscriptions ────────────────────────────────────────────────────────

  async findLatestStoreSubscription(
    client: DatabaseClient,
    storeId: string,
  ): Promise<{ subscription: PlatformSubscriptionDTO; plan: PlatformPlanDTO } | null> {
    const res = await client.query<SubscriptionRow>(
      `SELECT ps.*, pp.code AS plan_code, pp.name AS plan_name
       FROM platform_subscriptions ps
       JOIN platform_plans pp ON pp.id = ps.plan_id
       WHERE ps.store_id = $1 AND ps.scope = 'STORE'
       ORDER BY
         CASE WHEN ps.status IN ('ACTIVE', 'TRIAL', 'PAST_DUE') THEN 0 ELSE 1 END,
         ps.current_period_end DESC,
         ps.created_at DESC
       LIMIT 1`,
      [storeId],
    );
    const row = res.rows[0];
    if (!row) return null;
    const plan = await this.findPlanById(client, row.plan_id);
    if (!plan) return null;
    return { subscription: mapSubscriptionRow(row), plan };
  }

  async findLatestOrganizationSubscription(
    client: DatabaseClient,
    organizationId: string,
  ): Promise<{ subscription: PlatformSubscriptionDTO; plan: PlatformPlanDTO } | null> {
    const res = await client.query<SubscriptionRow>(
      `SELECT ps.*, pp.code AS plan_code, pp.name AS plan_name
       FROM platform_subscriptions ps
       JOIN platform_plans pp ON pp.id = ps.plan_id
       WHERE ps.organization_id = $1 AND ps.scope = 'ORGANIZATION'
       ORDER BY
         CASE WHEN ps.status IN ('ACTIVE', 'TRIAL', 'PAST_DUE') THEN 0 ELSE 1 END,
         ps.current_period_end DESC,
         ps.created_at DESC
       LIMIT 1`,
      [organizationId],
    );
    const row = res.rows[0];
    if (!row) return null;
    const plan = await this.findPlanById(client, row.plan_id);
    if (!plan) return null;
    return { subscription: mapSubscriptionRow(row), plan };
  }

  async findSubscriptionById(
    client: DatabaseClient,
    subscriptionId: string,
    forUpdate = false,
  ): Promise<PlatformSubscriptionDTO | null> {
    const res = await client.query<SubscriptionRow>(
      `SELECT ps.*, pp.code AS plan_code, pp.name AS plan_name
       FROM platform_subscriptions ps
       JOIN platform_plans pp ON pp.id = ps.plan_id
       WHERE ps.id = $1 ${forUpdate ? "FOR UPDATE OF ps" : ""}`,
      [subscriptionId],
    );
    return res.rows[0] ? mapSubscriptionRow(res.rows[0]) : null;
  }

  async listOrganizationSubscriptions(
    client: DatabaseClient,
    organizationId: string,
  ): Promise<PlatformSubscriptionDTO[]> {
    const res = await client.query<SubscriptionRow>(
      `SELECT ps.*, pp.code AS plan_code, pp.name AS plan_name
       FROM platform_subscriptions ps
       JOIN platform_plans pp ON pp.id = ps.plan_id
       WHERE ps.organization_id = $1
       ORDER BY
         CASE WHEN ps.status IN ('ACTIVE', 'TRIAL', 'PAST_DUE') THEN 0 ELSE 1 END,
         ps.scope ASC,
         ps.created_at DESC`,
      [organizationId],
    );
    return res.rows.map(mapSubscriptionRow);
  }

  async findOpenSubscriptionForScope(
    client: DatabaseClient,
    organizationId: string,
    scope: SubscriptionScope,
    storeId: string | null,
  ): Promise<PlatformSubscriptionDTO | null> {
    const res =
      scope === "STORE"
        ? await client.query<SubscriptionRow>(
            `SELECT ps.*, pp.code AS plan_code, pp.name AS plan_name
             FROM platform_subscriptions ps
             JOIN platform_plans pp ON pp.id = ps.plan_id
             WHERE ps.store_id = $1 AND ps.scope = 'STORE'
               AND ps.status IN ('TRIAL', 'ACTIVE', 'PAST_DUE')
             FOR UPDATE OF ps`,
            [storeId],
          )
        : await client.query<SubscriptionRow>(
            `SELECT ps.*, pp.code AS plan_code, pp.name AS plan_name
             FROM platform_subscriptions ps
             JOIN platform_plans pp ON pp.id = ps.plan_id
             WHERE ps.organization_id = $1 AND ps.scope = 'ORGANIZATION'
               AND ps.status IN ('TRIAL', 'ACTIVE', 'PAST_DUE')
             FOR UPDATE OF ps`,
            [organizationId],
          );
    return res.rows[0] ? mapSubscriptionRow(res.rows[0]) : null;
  }

  async upsertActiveSubscription(
    client: DatabaseClient,
    input: {
      organizationId: string;
      storeId: string | null;
      planId: string;
      scope: SubscriptionScope;
      status: SubscriptionStatus;
      billingInterval: BillingInterval;
      source: SubscriptionSource;
      isDemo: boolean;
      currentPeriodStart: Date;
      currentPeriodEnd: Date;
      gracePeriodEndsAt: Date | null;
      lastPaymentTransactionId: string | null;
      metadata?: Record<string, unknown>;
    },
  ): Promise<PlatformSubscriptionDTO> {
    const existing = await this.findOpenSubscriptionForScope(
      client,
      input.organizationId,
      input.scope,
      input.storeId,
    );

    if (existing) {
      await client.query(
        `UPDATE platform_subscriptions
         SET plan_id = $2,
             status = $3,
             billing_interval = $4,
             source = $5,
             is_demo = $6,
             current_period_start = $7,
             current_period_end = $8,
             grace_period_ends_at = $9,
             cancel_at_period_end = FALSE,
             canceled_at = NULL,
             last_payment_transaction_id = COALESCE($10, last_payment_transaction_id),
             metadata = metadata || $11::jsonb,
             updated_at = NOW()
         WHERE id = $1`,
        [
          existing.id,
          input.planId,
          input.status,
          input.billingInterval,
          input.source,
          input.isDemo,
          input.currentPeriodStart,
          input.currentPeriodEnd,
          input.gracePeriodEndsAt,
          input.lastPaymentTransactionId,
          JSON.stringify(input.metadata ?? {}),
        ],
      );
      return (await this.findSubscriptionById(client, existing.id))!;
    }

    const id = generateUuidV7();
    await client.query(
      `INSERT INTO platform_subscriptions (
         id, organization_id, store_id, plan_id, scope, status, billing_interval, source, is_demo,
         current_period_start, current_period_end, grace_period_ends_at,
         cancel_at_period_end, canceled_at, last_payment_transaction_id, metadata, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, FALSE, NULL, $13, $14::jsonb, NOW(), NOW())`,
      [
        id,
        input.organizationId,
        input.storeId,
        input.planId,
        input.scope,
        input.status,
        input.billingInterval,
        input.source,
        input.isDemo,
        input.currentPeriodStart,
        input.currentPeriodEnd,
        input.gracePeriodEndsAt,
        input.lastPaymentTransactionId,
        JSON.stringify(input.metadata ?? {}),
      ],
    );
    return (await this.findSubscriptionById(client, id))!;
  }

  async updateSubscriptionLifecycle(
    client: DatabaseClient,
    subscriptionId: string,
    patch: {
      status?: SubscriptionStatus;
      cancelAtPeriodEnd?: boolean;
      canceledAt?: Date | null;
      gracePeriodEndsAt?: Date | null;
      currentPeriodStart?: Date;
      currentPeriodEnd?: Date;
      planId?: string;
    },
  ): Promise<PlatformSubscriptionDTO | null> {
    const sets: string[] = [];
    const params: unknown[] = [];

    const push = (col: string, val: unknown) => {
      params.push(val);
      sets.push(`${col} = $${params.length}`);
    };

    if (patch.status !== undefined) push("status", patch.status);
    if (patch.cancelAtPeriodEnd !== undefined) push("cancel_at_period_end", patch.cancelAtPeriodEnd);
    if (patch.canceledAt !== undefined) push("canceled_at", patch.canceledAt);
    if (patch.gracePeriodEndsAt !== undefined) push("grace_period_ends_at", patch.gracePeriodEndsAt);
    if (patch.currentPeriodStart !== undefined) push("current_period_start", patch.currentPeriodStart);
    if (patch.currentPeriodEnd !== undefined) push("current_period_end", patch.currentPeriodEnd);
    if (patch.planId !== undefined) push("plan_id", patch.planId);

    if (sets.length === 0) {
      return this.findSubscriptionById(client, subscriptionId);
    }

    sets.push("updated_at = NOW()");
    params.push(subscriptionId);
    await client.query(
      `UPDATE platform_subscriptions SET ${sets.join(", ")} WHERE id = $${params.length}`,
      params,
    );
    return this.findSubscriptionById(client, subscriptionId);
  }

  // ─── Payment Transactions ─────────────────────────────────────────────────

  async findPaymentByIdempotencyKey(
    client: DatabaseClient,
    organizationId: string,
    idempotencyKey: string,
  ): Promise<PlatformPaymentTransactionDTO | null> {
    const res = await client.query<PaymentTransactionRow>(
      `SELECT * FROM platform_payment_transactions WHERE organization_id = $1 AND idempotency_key = $2`,
      [organizationId, idempotencyKey],
    );
    return res.rows[0] ? mapPaymentRow(res.rows[0]) : null;
  }

  async findPaymentById(
    client: DatabaseClient,
    transactionId: string,
    forUpdate = false,
  ): Promise<PlatformPaymentTransactionDTO | null> {
    const res = await client.query<PaymentTransactionRow>(
      `SELECT * FROM platform_payment_transactions WHERE id = $1 ${forUpdate ? "FOR UPDATE" : ""}`,
      [transactionId],
    );
    return res.rows[0] ? mapPaymentRow(res.rows[0]) : null;
  }

  async findPaymentByProviderOrderId(
    client: DatabaseClient,
    providerOrderId: string,
    forUpdate = false,
  ): Promise<PlatformPaymentTransactionDTO | null> {
    const res = await client.query<PaymentTransactionRow>(
      `SELECT * FROM platform_payment_transactions WHERE provider_order_id = $1 ${forUpdate ? "FOR UPDATE" : ""}`,
      [providerOrderId],
    );
    return res.rows[0] ? mapPaymentRow(res.rows[0]) : null;
  }

  async listOrganizationPayments(
    client: DatabaseClient,
    organizationId: string,
    limit = 25,
  ): Promise<PlatformPaymentTransactionDTO[]> {
    const res = await client.query<PaymentTransactionRow>(
      `SELECT * FROM platform_payment_transactions
       WHERE organization_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [organizationId, limit],
    );
    return res.rows.map(mapPaymentRow);
  }

  async createPaymentTransaction(
    client: DatabaseClient,
    input: {
      id?: string;
      organizationId: string;
      storeId: string | null;
      subscriptionId?: string | null;
      planId: string;
      scope: SubscriptionScope;
      billingInterval: BillingInterval;
      amountCents: number;
      currency: string;
      status: PlatformPaymentStatus;
      provider: PlatformPaymentProviderType;
      providerOrderId: string | null;
      providerPaymentId?: string | null;
      providerSignature?: string | null;
      idempotencyKey: string;
      isDemo: boolean;
      metadata?: Record<string, unknown>;
    },
  ): Promise<PlatformPaymentTransactionDTO> {
    const id = input.id ?? generateUuidV7();
    const res = await client.query<PaymentTransactionRow>(
      `INSERT INTO platform_payment_transactions (
         id, organization_id, store_id, subscription_id, plan_id, scope, billing_interval,
         amount_cents, currency, status, provider, provider_order_id, provider_payment_id,
         provider_signature, idempotency_key, is_demo, failure_reason, metadata, created_at, updated_at
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NULL, $17::jsonb, NOW(), NOW()
       )
       RETURNING *`,
      [
        id,
        input.organizationId,
        input.storeId,
        input.subscriptionId ?? null,
        input.planId,
        input.scope,
        input.billingInterval,
        input.amountCents,
        input.currency,
        input.status,
        input.provider,
        input.providerOrderId,
        input.providerPaymentId ?? null,
        input.providerSignature ?? null,
        input.idempotencyKey,
        input.isDemo,
        JSON.stringify(input.metadata ?? {}),
      ],
    );
    return mapPaymentRow(res.rows[0]!);
  }

  async updatePaymentTransaction(
    client: DatabaseClient,
    transactionId: string,
    patch: {
      status?: PlatformPaymentStatus;
      subscriptionId?: string | null;
      providerOrderId?: string | null;
      providerPaymentId?: string | null;
      providerSignature?: string | null;
      failureReason?: string | null;
      metadata?: Record<string, unknown>;
    },
  ): Promise<PlatformPaymentTransactionDTO | null> {
    const sets: string[] = [];
    const params: unknown[] = [];

    const push = (col: string, val: unknown, cast = "") => {
      params.push(val);
      sets.push(`${col} = $${params.length}${cast}`);
    };

    if (patch.status !== undefined) push("status", patch.status);
    if (patch.subscriptionId !== undefined) push("subscription_id", patch.subscriptionId);
    if (patch.providerOrderId !== undefined) push("provider_order_id", patch.providerOrderId);
    if (patch.providerPaymentId !== undefined) push("provider_payment_id", patch.providerPaymentId);
    if (patch.providerSignature !== undefined) push("provider_signature", patch.providerSignature);
    if (patch.failureReason !== undefined) push("failure_reason", patch.failureReason);
    if (patch.metadata !== undefined) {
      params.push(JSON.stringify(patch.metadata));
      sets.push(`metadata = metadata || $${params.length}::jsonb`);
    }

    if (sets.length === 0) {
      return this.findPaymentById(client, transactionId);
    }
    sets.push("updated_at = NOW()");
    params.push(transactionId);

    const res = await client.query<PaymentTransactionRow>(
      `UPDATE platform_payment_transactions SET ${sets.join(", ")} WHERE id = $${params.length} RETURNING *`,
      params,
    );
    return res.rows[0] ? mapPaymentRow(res.rows[0]) : null;
  }

  // ─── Platform Invoices ────────────────────────────────────────────────────

  async findInvoiceById(client: DatabaseClient, invoiceId: string): Promise<PlatformInvoiceDTO | null> {
    const res = await client.query<InvoiceRow>(`SELECT * FROM platform_invoices WHERE id = $1`, [
      invoiceId,
    ]);
    return res.rows[0] ? mapInvoiceRow(res.rows[0]) : null;
  }

  async findInvoiceByPaymentTransactionId(
    client: DatabaseClient,
    paymentTransactionId: string,
  ): Promise<PlatformInvoiceDTO | null> {
    const res = await client.query<InvoiceRow>(
      `SELECT * FROM platform_invoices WHERE payment_transaction_id = $1`,
      [paymentTransactionId],
    );
    return res.rows[0] ? mapInvoiceRow(res.rows[0]) : null;
  }

  async listOrganizationInvoices(
    client: DatabaseClient,
    organizationId: string,
    limit = 50,
  ): Promise<PlatformInvoiceDTO[]> {
    const res = await client.query<InvoiceRow>(
      `SELECT * FROM platform_invoices
       WHERE organization_id = $1
       ORDER BY issued_at DESC, created_at DESC
       LIMIT $2`,
      [organizationId, limit],
    );
    return res.rows.map(mapInvoiceRow);
  }

  async allocateNextInvoiceSequence(
    client: DatabaseClient,
    financialYear: string,
    series: "SUBSCRIPTION" | "DEMO_SUBSCRIPTION",
  ): Promise<number> {
    const res = await client.query<{ last_number: number }>(
      `INSERT INTO platform_invoice_sequences (financial_year, series, last_number)
       VALUES ($1, $2, 1)
       ON CONFLICT (financial_year, series)
       DO UPDATE SET last_number = platform_invoice_sequences.last_number + 1,
                     updated_at = NOW()
       RETURNING last_number`,
      [financialYear, series],
    );
    return Number(res.rows[0]!.last_number);
  }

  async insertInvoice(
    client: DatabaseClient,
    input: {
      organizationId: string;
      storeId: string | null;
      subscriptionId: string | null;
      paymentTransactionId: string | null;
      invoiceNumber: string;
      financialYear: string;
      sequenceNumber: number;
      issuedAt: Date;
      currency: string;
      sacCode?: string;
      seller: PlatformInvoiceParty;
      buyer: PlatformInvoiceParty;
      description: string;
      subtotal: number;
      taxTotal: number;
      grandTotal: number;
      isDemo: boolean;
      metadata?: Record<string, unknown>;
    },
  ): Promise<PlatformInvoiceDTO> {
    const id = generateUuidV7();
    const res = await client.query<InvoiceRow>(
      `INSERT INTO platform_invoices (
         id, organization_id, store_id, subscription_id, payment_transaction_id,
         invoice_number, financial_year, sequence_number, issued_at, currency, sac_code,
         seller, buyer, description, subtotal, tax_total, grand_total, status, is_demo,
         metadata, created_at
       ) VALUES (
         $1, $2, $3, $4, $5,
         $6, $7, $8, $9, $10, $11,
         $12::jsonb, $13::jsonb, $14, $15, $16, $17, 'ISSUED', $18,
         $19::jsonb, NOW()
       )
       RETURNING *`,
      [
        id,
        input.organizationId,
        input.storeId,
        input.subscriptionId,
        input.paymentTransactionId,
        input.invoiceNumber,
        input.financialYear,
        input.sequenceNumber,
        input.issuedAt,
        input.currency,
        input.sacCode ?? "998314",
        JSON.stringify(input.seller),
        JSON.stringify(input.buyer),
        input.description,
        input.subtotal,
        input.taxTotal,
        input.grandTotal,
        input.isDemo,
        JSON.stringify(input.metadata ?? {}),
      ],
    );
    return mapInvoiceRow(res.rows[0]!);
  }
}
