import { SubscriptionLifecycleService } from "@calcart/subscriptions";
import {
  ApiHttpError,
  apiSuccess,
  handleApiError,
  resolveRequestContext,
} from "@/lib/api";
import { resolveMerchantBillingOrganization } from "@/lib/api/billing-auth";

const lifecycleService = new SubscriptionLifecycleService();

interface RouteContext {
  params: Promise<{ subscriptionId: string }>;
}

export async function POST(req: Request, context: RouteContext) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const { subscriptionId } = await Promise.resolve(context.params);
    const body = (await req.json()) as {
      organizationId?: string;
      targetPlanId?: string;
    };

    if (!body.targetPlanId || typeof body.targetPlanId !== "string") {
      throw new ApiHttpError(400, "VALIDATION_ERROR", "targetPlanId is required.");
    }

    const org = await resolveMerchantBillingOrganization(ctx, {
      organizationId: body.organizationId ?? null,
    });
    const result = await lifecycleService.scheduleDowngradeOrPlanChange(ctx.db, {
      organizationId: org!.organizationId,
      subscriptionId,
      targetPlanId: body.targetPlanId,
    });

    return apiSuccess(result, { requestId });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
