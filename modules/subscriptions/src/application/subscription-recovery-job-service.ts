import { NotificationOutboxRepository, type Database, type DatabaseClient } from "@calcart/db";
import type { SubscriptionInvoiceProps } from "@calcart/email";
import type { SubscriptionRecoverySummary } from "../domain/types.js";
import { SubscriptionRepository } from "../infrastructure/subscription-repository.js";

interface ExpiringRow {
  subscription_id: string;
  organization_id: string;
  plan_name: string;
  billing_interval: string;
  currency: string;
  monthly_price_cents: number;
  current_period_end: Date;
  is_demo: boolean;
}

interface ExpiredOrgRow {
  subscription_id: string;
  organization_id: string;
  plan_name: string;
  is_demo: boolean;
  grace_period_ends_at: Date | null;
}

interface ExpiredStoreRow {
  subscription_id: string;
  organization_id: string;
  store_id: string;
  plan_name: string;
  is_demo: boolean;
}

export class SubscriptionRecoveryJobService {
  constructor(
    private readonly repo = new SubscriptionRepository(),
    private readonly outboxRepo = new NotificationOutboxRepository(),
  ) {}

  async runLifecycleSweep(db: Database): Promise<SubscriptionRecoverySummary> {
    const summary: SubscriptionRecoverySummary = {
      expiringNotifiedCount: 0,
      transitionedToPastDueCount: 0,
      expiredSubscriptionsCount: 0,
      suspendedStoresCount: 0,
    };

    // 1. Notify subscriptions expiring within 3 days (once per period via idempotency key)
    const expiringRes = await db.query<ExpiringRow>(
      `SELECT ps.id AS subscription_id, ps.organization_id, pp.name AS plan_name,
              ps.billing_interval, pp.currency, pp.monthly_price_cents,
              ps.current_period_end, ps.is_demo
       FROM platform_subscriptions ps
       JOIN platform_plans pp ON pp.id = ps.plan_id
       WHERE ps.status IN ('TRIAL', 'ACTIVE')
         AND ps.cancel_at_period_end = FALSE
         AND ps.current_period_end > NOW()
         AND ps.current_period_end <= NOW() + INTERVAL '3 days'
       LIMIT 100`,
    );

    for (const row of expiringRes.rows) {
      const contact = await this.repo.findOrganizationBillingContact(db, row.organization_id);
      if (!contact?.ownerEmail) continue;
      const appUrl = process.env.APP_URL?.trim() || "http://localhost:3000";
      const props: SubscriptionInvoiceProps = {
        to: contact.ownerEmail,
        organizationId: row.organization_id,
        organizationName: contact.organizationName,
        recipientName: contact.ownerName ?? contact.organizationName,
        notificationKind: "SUBSCRIPTION_EXPIRING",
        invoiceNumber: `REM-${row.subscription_id.slice(0, 8).toUpperCase()}`,
        planName: row.plan_name,
        billingCycle: row.billing_interval,
        currency: row.currency,
        totalAmount: Number(row.monthly_price_cents),
        status: "EXPIRING",
        isDemo: Boolean(row.is_demo),
        periodEnd: row.current_period_end,
        billingPortalUrl: `${appUrl.replace(/\/$/, "")}/merchant/billing`,
      };
      const inserted = await this.outboxRepo.createForOrganization(db, {
        organizationId: row.organization_id,
        notificationType: "SUBSCRIPTION_EXPIRING",
        recipientEmail: contact.ownerEmail,
        referenceType: "platform_subscription",
        referenceId: row.subscription_id,
        idempotencyKey: `sub_expiring:${row.subscription_id}:${row.current_period_end.toISOString().slice(0, 10)}`,
        payload: props as unknown as Record<string, unknown>,
      });
      if (inserted) {
        summary.expiringNotifiedCount += 1;
      }
    }

    // 2. Transition lapsed TRIAL/ACTIVE -> PAST_DUE when grace window remains, or CANCELLED/EXPIRED immediately
    await db.withTransaction(async (client: DatabaseClient) => {
      const pastDueRes = await client.query<{ id: string }>(
        `UPDATE platform_subscriptions
         SET status = 'PAST_DUE', updated_at = NOW()
         WHERE status IN ('TRIAL', 'ACTIVE')
           AND current_period_end < NOW()
           AND cancel_at_period_end = FALSE
           AND grace_period_ends_at IS NOT NULL
           AND grace_period_ends_at >= NOW()
         RETURNING id`,
      );
      summary.transitionedToPastDueCount = pastDueRes.rowCount;

      const cancelAtEndRes = await client.query<{ id: string }>(
        `UPDATE platform_subscriptions
         SET status = 'CANCELLED', updated_at = NOW()
         WHERE status IN ('TRIAL', 'ACTIVE')
           AND current_period_end < NOW()
           AND cancel_at_period_end = TRUE
         RETURNING id`,
      );
      summary.expiredSubscriptionsCount += cancelAtEndRes.rowCount;

      // 3. Expire subscriptions past grace period (or without grace period)
      const expiredSubsRes = await client.query<{
        id: string;
        organization_id: string;
        store_id: string | null;
        scope: "STORE" | "ORGANIZATION";
      }>(
        `UPDATE platform_subscriptions
         SET status = 'EXPIRED', updated_at = NOW()
         WHERE status IN ('TRIAL', 'ACTIVE', 'PAST_DUE')
           AND COALESCE(grace_period_ends_at, current_period_end) < NOW()
         RETURNING id, organization_id, store_id, scope`,
      );
      summary.expiredSubscriptionsCount += expiredSubsRes.rowCount;

      // 4. Suspend ACTIVE store-scoped stores whose STORE subscription just lapsed (and lack org fallback)
      const storeRows = await client.query<ExpiredStoreRow>(
        `SELECT ps.id AS subscription_id, ps.organization_id, ps.store_id, pp.name AS plan_name, ps.is_demo
         FROM platform_subscriptions ps
         JOIN platform_plans pp ON pp.id = ps.plan_id
         JOIN stores s ON s.id = ps.store_id
         WHERE ps.scope = 'STORE'
           AND ps.status IN ('EXPIRED', 'CANCELLED')
           AND s.status = 'ACTIVE'
           AND NOT EXISTS (
             SELECT 1 FROM platform_subscriptions org_ps
             WHERE org_ps.organization_id = ps.organization_id
               AND org_ps.scope = 'ORGANIZATION'
               AND org_ps.status IN ('TRIAL', 'ACTIVE', 'PAST_DUE')
               AND COALESCE(org_ps.grace_period_ends_at, org_ps.current_period_end) >= NOW()
           )`,
      );

      for (const row of storeRows.rows) {
        const susp = await client.query(
          `UPDATE stores SET status = 'SUSPENDED', updated_at = NOW()
           WHERE id = $1 AND status = 'ACTIVE'`,
          [row.store_id],
        );
        if (susp.rowCount > 0) {
          summary.suspendedStoresCount += susp.rowCount;
          await this.enqueueSuspensionNotice(client, row.organization_id, row.subscription_id, row.plan_name, row.is_demo);
        }
      }

      // 5. Suspend ACTIVE stores whose organization subscription expired and lack active store subscription
      const orgRows = await client.query<ExpiredOrgRow>(
        `SELECT ps.id AS subscription_id, ps.organization_id, pp.name AS plan_name, ps.is_demo, ps.grace_period_ends_at
         FROM platform_subscriptions ps
         JOIN platform_plans pp ON pp.id = ps.plan_id
         WHERE ps.scope = 'ORGANIZATION'
           AND ps.status IN ('EXPIRED', 'CANCELLED')
           AND NOT EXISTS (
             SELECT 1 FROM platform_subscriptions alt_ps
             WHERE alt_ps.organization_id = ps.organization_id
               AND alt_ps.scope = 'ORGANIZATION'
               AND alt_ps.status IN ('TRIAL', 'ACTIVE', 'PAST_DUE')
               AND COALESCE(alt_ps.grace_period_ends_at, alt_ps.current_period_end) >= NOW()
           )
           AND EXISTS (
             SELECT 1 FROM stores s
             WHERE s.organization_id = ps.organization_id
               AND s.status = 'ACTIVE'
           )
         LIMIT 50`,
      );

      for (const row of orgRows.rows) {
        const susp = await client.query(
          `UPDATE stores s
           SET status = 'SUSPENDED', updated_at = NOW()
           WHERE s.organization_id = $1
             AND s.status = 'ACTIVE'
             AND NOT EXISTS (
               SELECT 1 FROM platform_subscriptions st_ps
               WHERE st_ps.store_id = s.id
                 AND st_ps.scope = 'STORE'
                 AND st_ps.status IN ('TRIAL', 'ACTIVE', 'PAST_DUE')
                 AND COALESCE(st_ps.grace_period_ends_at, st_ps.current_period_end) >= NOW()
             )`,
          [row.organization_id],
        );
        if (susp.rowCount > 0) {
          summary.suspendedStoresCount += susp.rowCount;
          await this.enqueueSuspensionNotice(
            client,
            row.organization_id,
            row.subscription_id,
            row.plan_name,
            row.is_demo,
          );
        }
      }
    });

    return summary;
  }

  private async enqueueSuspensionNotice(
    client: DatabaseClient,
    organizationId: string,
    subscriptionId: string,
    planName: string,
    isDemo: boolean,
  ): Promise<void> {
    const contact = await this.repo.findOrganizationBillingContact(client, organizationId);
    if (!contact?.ownerEmail) return;
    const appUrl = process.env.APP_URL?.trim() || "http://localhost:3000";
    const props: SubscriptionInvoiceProps = {
      to: contact.ownerEmail,
      organizationId,
      organizationName: contact.organizationName,
      recipientName: contact.ownerName ?? contact.organizationName,
      notificationKind: "STORE_SUSPENDED",
      invoiceNumber: `SUS-${subscriptionId.slice(0, 8).toUpperCase()}`,
      planName,
      currency: "INR",
      totalAmount: 0,
      status: "SUSPENDED",
      isDemo,
      billingPortalUrl: `${appUrl.replace(/\/$/, "")}/merchant/billing`,
    };
    await this.outboxRepo.createForOrganization(client, {
      organizationId,
      notificationType: "STORE_SUSPENDED",
      recipientEmail: contact.ownerEmail,
      referenceType: "platform_subscription",
      referenceId: subscriptionId,
      idempotencyKey: `store_suspended:${subscriptionId}:${new Date().toISOString().slice(0, 10)}`,
      payload: props as unknown as Record<string, unknown>,
    });
  }
}
