import type { Database } from "@calcart/db";
import type { CreatePlanInput, PlatformPlanDTO, UpdatePlanInput } from "../domain/types.js";
import { PlanNotFoundError, SubscriptionConflictError } from "../domain/errors.js";
import { validateCreatePlanInput, validateUpdatePlanInput } from "../domain/validation.js";
import { SubscriptionRepository } from "../infrastructure/subscription-repository.js";

export class SubscriptionPlanService {
  constructor(private readonly repo = new SubscriptionRepository()) {}

  async listPlans(
    db: Database,
    filters?: {
      scope?: "STORE" | "ORGANIZATION";
      includeArchived?: boolean;
      publicOnly?: boolean;
    },
  ): Promise<PlatformPlanDTO[]> {
    return this.repo.listPlans(db, filters);
  }

  async getPlanById(db: Database, planId: string): Promise<PlatformPlanDTO> {
    const plan = await this.repo.findPlanById(db, planId);
    if (!plan) {
      throw new PlanNotFoundError(planId);
    }
    return plan;
  }

  async createPlan(db: Database, rawInput: unknown): Promise<PlatformPlanDTO> {
    const input: CreatePlanInput = validateCreatePlanInput(rawInput);
    const existing = await this.repo.findPlanByCode(db, input.code);
    if (existing) {
      throw new SubscriptionConflictError(`A plan with code "${input.code}" already exists`);
    }
    return this.repo.createPlan(db, input);
  }

  async updatePlan(
    db: Database,
    planId: string,
    rawInput: unknown,
  ): Promise<PlatformPlanDTO> {
    const existing = await this.repo.findPlanById(db, planId);
    if (!existing) {
      throw new PlanNotFoundError(planId);
    }
    const input: UpdatePlanInput = validateUpdatePlanInput(rawInput);
    if (existing.billingScope === "STORE" && input.maxStores !== undefined && input.maxStores !== 1) {
      throw new SubscriptionConflictError("STORE-scoped plans must keep maxStores = 1");
    }
    const updated = await this.repo.updatePlan(db, planId, input);
    if (!updated) {
      throw new PlanNotFoundError(planId);
    }
    return updated;
  }

  async archivePlan(db: Database, planId: string): Promise<PlatformPlanDTO> {
    return this.updatePlan(db, planId, { status: "ARCHIVED", isPublic: false });
  }
}
