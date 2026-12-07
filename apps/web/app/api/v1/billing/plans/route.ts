import { SubscriptionPlanService } from "@calcart/subscriptions";
import { apiSuccess, handleApiError, resolveRequestContext } from "@/lib/api";

const planService = new SubscriptionPlanService();

export async function GET(req: Request) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const { searchParams } = new URL(req.url);
    const scopeParam = searchParams.get("scope");
    const scope =
      scopeParam === "STORE" || scopeParam === "ORGANIZATION"
        ? scopeParam
        : undefined;

    const plans = await planService.listPlans(ctx.db, {
      scope,
      publicOnly: true,
    });
    return apiSuccess({ plans }, { requestId });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
