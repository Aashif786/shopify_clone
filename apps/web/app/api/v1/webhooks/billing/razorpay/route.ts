import { BillingCheckoutService } from "@calcart/subscriptions";
import { RAZORPAY_WEBHOOK_SIGNATURE_HEADER } from "@calcart/payments";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { getDb } from "@/lib/db";

const billingService = new BillingCheckoutService();

export async function POST(req: Request) {
  try {
    const signature =
      req.headers.get(RAZORPAY_WEBHOOK_SIGNATURE_HEADER)?.trim() ?? "";
    if (!signature) {
      return apiError(
        "INVALID_WEBHOOK_SIGNATURE",
        "Missing X-Razorpay-Signature header",
        401,
      );
    }

    const rawBody = await req.text();
    const result = await billingService.handleRazorpayWebhook(getDb(), {
      rawBody,
      signature,
    });

    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
