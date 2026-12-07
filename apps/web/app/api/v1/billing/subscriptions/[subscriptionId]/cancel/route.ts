import { SubscriptionLifecycleService } from "@calcart/subscriptions";
import { apiSuccess, handleApiError, resolveRequestContext } from "@/lib/api";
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
    let body: { organizationId?: string; immediate?: boolean } = {};
    try {
      body = (await req.json()) as { organizationId?: string; immediate?: boolean };
    } catch {
      body = {};
    }

    const org = await resolveMerchantBillingOrganization(ctx, {
      organizationId: body.organizationId ?? null,
    });
    const subscription = await lifecycleService.cancelAtPeriodEnd(
      ctx.db,
      org!.organizationId,
      subscriptionId,
      { immediate: Boolean(body.immediate) },
    );

    return apiSuccess({ subscription }, { requestId });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
