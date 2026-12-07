import { generateUuidV7, type DatabaseClient } from "@calcart/db";

export async function seedActiveTestSubscription(
  db: DatabaseClient,
  options: {
    organizationId: string;
    planCode?: "starter" | "growth" | "enterprise" | "store-launch" | "store-pro";
    storeId?: string | null;
    scope?: "ORGANIZATION" | "STORE";
    status?: "TRIAL" | "ACTIVE" | "PAST_DUE";
    source?: "BILLING" | "ADMIN_GRANT" | "LEGACY_MIGRATION" | "DEMO" | "SEED";
    isDemo?: boolean;
    periodDays?: number;
  },
): Promise<{ subscriptionId: string; planId: string }> {
  const planCode = options.planCode ?? (options.scope === "STORE" ? "store-pro" : "enterprise");
  const scope = options.scope ?? (options.storeId ? "STORE" : "ORGANIZATION");
  const status = options.status ?? "ACTIVE";
  const source = options.source ?? "BILLING";
  const isDemo = options.isDemo ?? false;
  const periodDays = options.periodDays ?? 30;

  const planRes = await db.query<{ id: string }>(
    `SELECT id FROM platform_plans WHERE code = $1`,
    [planCode],
  );
  const planId = planRes.rows[0]?.id;
  if (!planId) {
    throw new Error(`Seed test plan "${planCode}" not found in platform_plans`);
  }

  const subId = generateUuidV7();
  await db.query(
    `INSERT INTO platform_subscriptions (
       id, organization_id, store_id, plan_id, scope, status, billing_interval,
       source, is_demo, current_period_start, current_period_end, grace_period_ends_at
     ) VALUES (
       $1, $2, $3, $4, $5, $6, 'MONTHLY',
       $7, $8, NOW(), NOW() + ($9 || ' days')::interval, NOW() + ($10 || ' days')::interval
     )`,
    [
      subId,
      options.organizationId,
      scope === "STORE" ? options.storeId ?? null : null,
      planId,
      scope,
      status,
      source,
      isDemo,
      String(periodDays),
      String(periodDays + 3),
    ],
  );

  return { subscriptionId: subId, planId };
}
