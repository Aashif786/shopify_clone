import type { Database } from "@calcart/db";
import type { PlatformSubscriptionDTO } from "../domain/types.js";
import {
  BillingValidationError,
  PlanNotFoundError,
  SubscriptionConflictError,
  SubscriptionNotFoundError,
} from "../domain/errors.js";
import { SubscriptionRepository } from "../infrastructure/subscription-repository.js";

export class SubscriptionLifecycleService {
  constructor(private readonly repo = new SubscriptionRepository()) {}

  async listOrganizationSubscriptions(
    db: Database,
    organizationId: string,
  ): Promise<PlatformSubscriptionDTO[]> {
    return this.repo.listOrganizationSubscriptions(db, organizationId);
  }

  async cancelAtPeriodEnd(
    db: Database,
    organizationId: string,
    subscriptionId: string,
    options?: { immediate?: boolean },
  ): Promise<PlatformSubscriptionDTO> {
    return db.withTransaction(async (client) => {
      const sub = await this.repo.findSubscriptionById(client, subscriptionId, true);
      if (!sub || sub.organizationId !== organizationId) {
        throw new SubscriptionNotFoundError(subscriptionId);
      }

      if (sub.status === "CANCELLED" || sub.status === "EXPIRED") {
        throw new SubscriptionConflictError(
          `Cannot cancel subscription in ${sub.status} status`,
        );
      }

      const now = new Date();
      if (options?.immediate) {
        return (await this.repo.updateSubscriptionLifecycle(client, sub.id, {
          status: "CANCELLED",
          cancelAtPeriodEnd: false,
          canceledAt: now,
        }))!;
      }

      return (await this.repo.updateSubscriptionLifecycle(client, sub.id, {
        cancelAtPeriodEnd: true,
        canceledAt: now,
      }))!;
    });
  }

  async reactivateSubscription(
    db: Database,
    organizationId: string,
    subscriptionId: string,
  ): Promise<PlatformSubscriptionDTO> {
    return db.withTransaction(async (client) => {
      const sub = await this.repo.findSubscriptionById(client, subscriptionId, true);
      if (!sub || sub.organizationId !== organizationId) {
        throw new SubscriptionNotFoundError(subscriptionId);
      }

      if (sub.status === "EXPIRED" || sub.status === "CANCELLED") {
        throw new SubscriptionConflictError(
          "Expired or cancelled subscriptions must be renewed via checkout",
        );
      }

      if (sub.currentPeriodEnd.getTime() < Date.now()) {
        throw new SubscriptionConflictError(
          "Billing period has already ended; complete a renewal checkout instead",
        );
      }

      return (await this.repo.updateSubscriptionLifecycle(client, sub.id, {
        cancelAtPeriodEnd: false,
        canceledAt: null,
      }))!;
    });
  }

  async scheduleDowngradeOrPlanChange(
    db: Database,
    input: {
      organizationId: string;
      subscriptionId: string;
      targetPlanId: string;
    },
  ): Promise<{
    requiresCheckout: boolean;
    subscription: PlatformSubscriptionDTO;
    targetPlanPriceCents: number;
  }> {
    return db.withTransaction(async (client) => {
      const sub = await this.repo.findSubscriptionById(client, input.subscriptionId, true);
      if (!sub || sub.organizationId !== input.organizationId) {
        throw new SubscriptionNotFoundError(input.subscriptionId);
      }
      if (sub.status !== "ACTIVE" && sub.status !== "TRIAL") {
        throw new SubscriptionConflictError(
          "Only active or trial subscriptions can change plans directly",
        );
      }

      const currentPlan = await this.repo.findPlanById(client, sub.planId);
      const targetPlan = await this.repo.findPlanById(client, input.targetPlanId);
      if (!targetPlan || targetPlan.status !== "ACTIVE") {
        throw new PlanNotFoundError(input.targetPlanId);
      }

      if (targetPlan.billingScope !== sub.scope) {
        throw new BillingValidationError(
          `Cannot change a ${sub.scope} subscription to a ${targetPlan.billingScope} plan`,
        );
      }

      if (currentPlan && targetPlan.monthlyPriceCents > currentPlan.monthlyPriceCents) {
        // Upgrades go through paid checkout so Razorpay / Demo payment + invoice is recorded.
        return {
          requiresCheckout: true,
          subscription: sub,
          targetPlanPriceCents: targetPlan.monthlyPriceCents,
        };
      }

      const updated = (await this.repo.updateSubscriptionLifecycle(client, sub.id, {
        planId: targetPlan.id,
      }))!;

      return {
        requiresCheckout: false,
        subscription: updated,
        targetPlanPriceCents: targetPlan.monthlyPriceCents,
      };
    });
  }
}
