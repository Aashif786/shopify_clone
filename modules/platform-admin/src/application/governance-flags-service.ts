import type { Database } from "@calcart/db";
import {
  SubscriptionPlanService,
  type PlatformInvoiceDTO,
  type PlatformPlanDTO,
} from "@calcart/subscriptions";
import { PlatformAuditService } from "./audit-service.js";
import type { PlatformAdminRole } from "../domain/roles.js";

export interface FeatureFlagRecord {
  id: string;
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  scopeType: "GLOBAL" | "TENANT" | "STORE";
  targetIds: string[];
  rolloutPercentage: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformPlanRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  billingScope: "STORE" | "ORGANIZATION";
  monthlyPriceCents: number;
  annualPriceCents: number | null;
  currency: string;
  maxStores: number;
  maxProductsPerStore: number;
  transactionFeeBasisPoints: number;
  trialDays: number;
  gracePeriodDays: number;
  isPublic: boolean;
  sortOrder: number;
  features: string[];
  status: "ACTIVE" | "ARCHIVED";
}

export class PlatformGovernanceService {
  private readonly auditService: PlatformAuditService;

  constructor(private readonly db: Database) {
    this.auditService = new PlatformAuditService(db);
  }

  async listFeatureFlags(): Promise<FeatureFlagRecord[]> {
    const res = await this.db.query<{
      id: string;
      key: string;
      name: string;
      description: string;
      enabled: boolean;
      scope_type: "GLOBAL" | "TENANT" | "STORE";
      target_ids: string | string[];
      rollout_percentage: number;
      created_at: Date;
      updated_at: Date;
    }>("SELECT * FROM platform_feature_flags ORDER BY key ASC");

    return res.rows.map((r) => ({
      id: r.id,
      key: r.key,
      name: r.name,
      description: r.description,
      enabled: r.enabled,
      scopeType: r.scope_type,
      targetIds: typeof r.target_ids === "string" ? JSON.parse(r.target_ids) : r.target_ids,
      rolloutPercentage: r.rollout_percentage,
      createdAt: r.created_at.toISOString(),
      updatedAt: r.updated_at.toISOString(),
    }));
  }

  async updateFeatureFlag(params: {
    key: string;
    enabled: boolean;
    rolloutPercentage?: number;
    reason: string;
    actorId: string;
    actorRole: PlatformAdminRole;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<void> {
    const existingRes = await this.db.query<{ id: string; enabled: boolean; rollout_percentage: number }>(
      "SELECT id, enabled, rollout_percentage FROM platform_feature_flags WHERE key = $1",
      [params.key]
    );
    const existing = existingRes.rows[0];
    if (!existing) throw new Error("Feature flag not found");

    const rollout = params.rolloutPercentage !== undefined ? params.rolloutPercentage : existing.rollout_percentage;

    await this.db.query(
      `UPDATE platform_feature_flags
       SET enabled = $1, rollout_percentage = $2, updated_at = NOW()
       WHERE key = $3`,
      [params.enabled, rollout, params.key]
    );

    await this.auditService.record({
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: "feature_flag.update",
      resourceType: "platform_feature_flag",
      resourceId: params.key,
      reason: params.reason,
      status: "SUCCESS",
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      details: {
        previousEnabled: existing.enabled,
        newEnabled: params.enabled,
        previousRollout: existing.rollout_percentage,
        newRollout: rollout,
      },
    });
  }

  private readonly planService = new SubscriptionPlanService();

  async listPlans(): Promise<PlatformPlanRecord[]> {
    const res = await this.db.query<{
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
      features: string | string[];
      status: "ACTIVE" | "ARCHIVED";
    }>("SELECT * FROM platform_plans ORDER BY sort_order ASC, monthly_price_cents ASC");

    return res.rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description ?? "",
      billingScope: r.billing_scope ?? "ORGANIZATION",
      monthlyPriceCents: Number(r.monthly_price_cents),
      annualPriceCents:
        r.annual_price_cents === null || r.annual_price_cents === undefined
          ? null
          : Number(r.annual_price_cents),
      currency: r.currency,
      maxStores: Number(r.max_stores),
      maxProductsPerStore: Number(r.max_products_per_store),
      transactionFeeBasisPoints: Number(r.transaction_fee_basis_points),
      trialDays: Number(r.trial_days ?? 0),
      gracePeriodDays: Number(r.grace_period_days ?? 3),
      isPublic: Boolean(r.is_public ?? true),
      sortOrder: Number(r.sort_order ?? 0),
      features: typeof r.features === "string" ? JSON.parse(r.features) : r.features,
      status: r.status,
    }));
  }

  async createPlan(params: {
    input: unknown;
    reason: string;
    actorId: string;
    actorRole: PlatformAdminRole;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<PlatformPlanDTO> {
    const plan = await this.planService.createPlan(this.db, params.input);
    await this.auditService.record({
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: "plan.created",
      resourceType: "platform_plan",
      resourceId: plan.id,
      reason: params.reason,
      status: "SUCCESS",
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      details: { code: plan.code, name: plan.name, billingScope: plan.billingScope },
    });
    return plan;
  }

  async updatePlan(params: {
    planId: string;
    input: unknown;
    reason: string;
    actorId: string;
    actorRole: PlatformAdminRole;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<PlatformPlanDTO> {
    const plan = await this.planService.updatePlan(this.db, params.planId, params.input);
    await this.auditService.record({
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: "plan.updated",
      resourceType: "platform_plan",
      resourceId: plan.id,
      reason: params.reason,
      status: "SUCCESS",
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      details: { code: plan.code, status: plan.status },
    });
    return plan;
  }

  async getSubscriptionsOverview(options?: { includeDemo?: boolean }): Promise<{
    plans: PlatformPlanRecord[];
    activeSubscriptions: number;
    paidSubscriptions: number;
    demoSubscriptions: number;
    legacySubscriptions: number;
    mrrCents: number;
    subscribersByPlan: Record<string, number>;
    recentInvoices: Array<
      Pick<
        PlatformInvoiceDTO,
        | "id"
        | "organizationId"
        | "storeId"
        | "invoiceNumber"
        | "currency"
        | "grandTotal"
        | "status"
        | "isDemo"
        | "issuedAt"
        | "description"
      >
    >;
  }> {
    const includeDemo = Boolean(options?.includeDemo);
    const plans = await this.listPlans();
    const countRes = await this.db.query<{
      plan_code: string;
      total_active_count: string;
      paid_count: string;
      demo_count: string;
      legacy_count: string;
      paid_mrr_cents: string;
      demo_mrr_cents: string;
    }>(
      `SELECT
         pp.code AS plan_code,
         COUNT(ps.id) FILTER (WHERE ps.status IN ('ACTIVE', 'TRIAL'))::text AS total_active_count,
         COUNT(ps.id) FILTER (WHERE ps.status = 'ACTIVE' AND ps.is_demo = FALSE AND ps.source = 'BILLING')::text AS paid_count,
         COUNT(ps.id) FILTER (WHERE ps.status IN ('ACTIVE', 'TRIAL') AND ps.is_demo = TRUE)::text AS demo_count,
         COUNT(ps.id) FILTER (WHERE ps.status IN ('ACTIVE', 'TRIAL') AND ps.source = 'LEGACY_MIGRATION')::text AS legacy_count,
         COALESCE(SUM(
           CASE
             WHEN ps.status = 'ACTIVE' AND ps.is_demo = FALSE AND ps.source = 'BILLING' THEN
               CASE WHEN ps.billing_interval = 'YEARLY' AND pp.annual_price_cents IS NOT NULL
                    THEN ROUND(pp.annual_price_cents / 12.0)
                    ELSE pp.monthly_price_cents
               END
             ELSE 0
           END
         ), 0)::text AS paid_mrr_cents,
         COALESCE(SUM(
           CASE
             WHEN ps.status = 'ACTIVE' AND ps.is_demo = TRUE THEN
               CASE WHEN ps.billing_interval = 'YEARLY' AND pp.annual_price_cents IS NOT NULL
                    THEN ROUND(pp.annual_price_cents / 12.0)
                    ELSE pp.monthly_price_cents
               END
             ELSE 0
           END
         ), 0)::text AS demo_mrr_cents
       FROM platform_plans pp
       LEFT JOIN platform_subscriptions ps ON ps.plan_id = pp.id
       GROUP BY pp.id, pp.code`
    );

    let activeSubscriptions = 0;
    let paidSubscriptions = 0;
    let demoSubscriptions = 0;
    let legacySubscriptions = 0;
    let mrrCents = 0;
    const subscribersByPlan: Record<string, number> = {};

    for (const row of countRes.rows) {
      const totalActive = parseInt(row.total_active_count, 10);
      const paidCnt = parseInt(row.paid_count, 10);
      const demoCnt = parseInt(row.demo_count, 10);
      const legacyCnt = parseInt(row.legacy_count, 10);
      subscribersByPlan[row.plan_code] = includeDemo ? totalActive : Math.max(0, totalActive - demoCnt);
      activeSubscriptions += includeDemo ? totalActive : Math.max(0, totalActive - demoCnt);
      paidSubscriptions += paidCnt;
      demoSubscriptions += demoCnt;
      legacySubscriptions += legacyCnt;
      mrrCents += parseInt(row.paid_mrr_cents, 10) + (includeDemo ? parseInt(row.demo_mrr_cents, 10) : 0);
    }

    const invRes = await this.db.query<{
      id: string;
      organization_id: string;
      store_id: string | null;
      invoice_number: string;
      currency: string;
      grand_total: string | number;
      status: "ISSUED" | "VOID";
      is_demo: boolean;
      issued_at: Date;
      description: string;
    }>(
      `SELECT id, organization_id, store_id, invoice_number, currency, grand_total, status, is_demo, issued_at, description
       FROM platform_invoices
       ${includeDemo ? "" : "WHERE is_demo = FALSE"}
       ORDER BY issued_at DESC
       LIMIT 30`
    );

    return {
      plans,
      activeSubscriptions,
      paidSubscriptions,
      demoSubscriptions,
      legacySubscriptions,
      mrrCents,
      subscribersByPlan,
      recentInvoices: invRes.rows.map((r) => ({
        id: r.id,
        organizationId: r.organization_id,
        storeId: r.store_id,
        invoiceNumber: r.invoice_number,
        currency: r.currency,
        grandTotal: Number(r.grand_total),
        status: r.status,
        isDemo: Boolean(r.is_demo),
        issuedAt: new Date(r.issued_at),
        description: r.description,
      })),
    };
  }

  async updateTenantSubscription(params: {
    tenantId: string;
    planCode: string;
    scope?: "ORGANIZATION" | "STORE";
    storeId?: string | null;
    status?: "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELLED" | "EXPIRED";
    periodDays?: number;
    reason: string;
    actorId: string;
    actorRole: PlatformAdminRole;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<void> {
    const planRes = await this.db.query<{
      id: string;
      name: string;
      billing_scope: "STORE" | "ORGANIZATION";
      grace_period_days: number;
    }>("SELECT id, name, billing_scope, grace_period_days FROM platform_plans WHERE code = $1", [
      params.planCode,
    ]);
    const plan = planRes.rows[0];
    if (!plan) throw new Error("Plan not found");

    const scope = params.scope ?? plan.billing_scope ?? "ORGANIZATION";
    const storeId = scope === "STORE" ? params.storeId ?? null : null;
    if (scope === "STORE" && !storeId) {
      throw new Error("storeId is required for a STORE-scoped subscription grant");
    }
    if (plan.billing_scope !== scope) {
      throw new Error(`Plan "${params.planCode}" is ${plan.billing_scope}-scoped, not ${scope}-scoped`);
    }

    const targetStatus = params.status ?? "ACTIVE";
    const periodDays = Math.max(1, Math.min(params.periodDays ?? 30, 3650));

    const subRes =
      scope === "STORE"
        ? await this.db.query<{ id: string }>(
            `SELECT id FROM platform_subscriptions
             WHERE store_id = $1 AND scope = 'STORE' AND status IN ('TRIAL', 'ACTIVE', 'PAST_DUE')
             LIMIT 1`,
            [storeId]
          )
        : await this.db.query<{ id: string }>(
            `SELECT id FROM platform_subscriptions
             WHERE organization_id = $1 AND scope = 'ORGANIZATION' AND status IN ('TRIAL', 'ACTIVE', 'PAST_DUE')
             LIMIT 1`,
            [params.tenantId]
          );
    const existingSub = subRes.rows[0];

    if (existingSub) {
      await this.db.query(
        `UPDATE platform_subscriptions
         SET plan_id = $1,
             status = $2,
             source = 'ADMIN_GRANT',
             is_demo = FALSE,
             current_period_start = NOW(),
             current_period_end = NOW() + ($3 || ' days')::interval,
             grace_period_ends_at = NOW() + ($4 || ' days')::interval,
             cancel_at_period_end = FALSE,
             canceled_at = NULL,
             updated_at = NOW()
         WHERE id = $5`,
        [
          plan.id,
          targetStatus,
          String(periodDays),
          String(periodDays + (plan.grace_period_days ?? 3)),
          existingSub.id,
        ]
      );
    } else {
      await this.db.query(
        `INSERT INTO platform_subscriptions (
           id, organization_id, store_id, plan_id, scope, status, billing_interval,
           source, is_demo, current_period_start, current_period_end, grace_period_ends_at
         ) VALUES (
           gen_random_uuid(), $1, $2, $3, $4, $5, 'CUSTOM',
           'ADMIN_GRANT', FALSE, NOW(), NOW() + ($6 || ' days')::interval, NOW() + ($7 || ' days')::interval
         )`,
        [
          params.tenantId,
          storeId,
          plan.id,
          scope,
          targetStatus,
          String(periodDays),
          String(periodDays + (plan.grace_period_days ?? 3)),
        ]
      );
    }

    await this.auditService.record({
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: "subscription.plan_changed",
      resourceType: "platform_subscription",
      resourceId: storeId ?? params.tenantId,
      tenantId: params.tenantId,
      reason: params.reason,
      status: "SUCCESS",
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      details: {
        newPlanCode: params.planCode,
        newPlanName: plan.name,
        scope,
        storeId,
        status: targetStatus,
        periodDays,
      },
    });
  }

  async getSystemSettings(): Promise<Record<string, unknown>> {
    const res = await this.db.query<{ key: string; value: string | Record<string, unknown> }>(
      "SELECT key, value FROM platform_system_settings"
    );

    const settings: Record<string, unknown> = {};
    for (const row of res.rows) {
      settings[row.key] = typeof row.value === "string" ? JSON.parse(row.value) : row.value;
    }
    return settings;
  }
}
