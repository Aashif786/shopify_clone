import type { Database } from "@calcart/db";
import {
  SubscriptionRecoveryJobService,
  type SubscriptionRecoverySummary,
} from "@calcart/subscriptions";

export interface SubscriptionLifecycleJobResult extends SubscriptionRecoverySummary {
  job: "subscription-lifecycle";
  durationMs: number;
  success: boolean;
  error?: string;
}

export class SubscriptionLifecycleJob {
  constructor(
    private readonly service: SubscriptionRecoveryJobService = new SubscriptionRecoveryJobService(),
  ) {}

  async run(database: Database): Promise<SubscriptionLifecycleJobResult> {
    const start = Date.now();
    try {
      const summary = await this.service.runLifecycleSweep(database);
      return {
        job: "subscription-lifecycle",
        ...summary,
        durationMs: Date.now() - start,
        success: true,
      };
    } catch (error) {
      return {
        job: "subscription-lifecycle",
        expiringNotifiedCount: 0,
        transitionedToPastDueCount: 0,
        expiredSubscriptionsCount: 0,
        suspendedStoresCount: 0,
        durationMs: Date.now() - start,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}
