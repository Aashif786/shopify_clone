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
    let body: { organizationId?: string } = {};
    try {
      body = (await req.json()) as { organizationId?: string };
    } catch {
      body = {};
    }

    const org = await resolveMerchantBillingOrganization(ctx, {
      organizationId: body.organizationId ?? null,
    });
    const subscription = await lifecycleService.reactivateSubscription(
      ctx.db,
      org!.organizationId,
      subscriptionId,
    );

    return apiSuccess({ subscription }, { requestId });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
