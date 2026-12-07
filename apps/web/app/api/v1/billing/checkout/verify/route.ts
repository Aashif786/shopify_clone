import { BillingCheckoutService } from "@calcart/subscriptions";
import { apiSuccess, handleApiError, resolveRequestContext } from "@/lib/api";
import { resolveMerchantBillingOrganization } from "@/lib/api/billing-auth";

const billingService = new BillingCheckoutService();

export async function POST(req: Request) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const body = (await req.json()) as Record<string, unknown>;
    const org = await resolveMerchantBillingOrganization(ctx, {
      organizationId:
        typeof body.organizationId === "string" ? body.organizationId : null,
      storeId: typeof body.storeId === "string" ? body.storeId : null,
    });

    const result = await billingService.verifyCheckout(
      ctx.db,
      body,
      org!.organizationId,
    );
    return apiSuccess(result, { requestId });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
