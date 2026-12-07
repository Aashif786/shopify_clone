import { StoreService } from "@calcart/stores";
import { OrderService } from "@calcart/orders";
import { CheckoutService } from "@calcart/checkout";
import { ReservationReleaseService } from "@calcart/inventory";
import { ProviderPaymentService } from "@calcart/payments";
import {
  ApiHttpError,
  apiSuccess,
  handleApiError,
  resolveRequestContext,
  type RequestContext,
  validateUuid,
  verifyPaymentValidator,
} from "@/lib/api";
import {
  assertCheckoutOwnership,
  extractGuestToken,
  resolveStorefrontCustomer,
} from "@/lib/storefront-auth-helpers";
import {
  assertDemoPaymentEnabled,
  getDemoPaymentProvider,
  getRazorpayProviderForStore,
} from "@/lib/payment-provider-helper";
import {
  PAYMENT_VERIFY_RATE_LIMIT,
  enforceRateLimit,
  getClientIp,
} from "@/lib/rate-limiter";

const storeService = new StoreService();
const orderService = new OrderService();
const checkoutService = new CheckoutService();

interface RouteContext {
  params: Promise<{ storeSlug: string; checkoutId: string }>;
}

export async function POST(req: Request, context: RouteContext) {
  let requestId: string | undefined;
  let ctx: RequestContext | undefined;
  try {
    ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const { storeSlug, checkoutId } = await Promise.resolve(context.params);
    if (!storeSlug) {
      throw new ApiHttpError(400, "INVALID_STORE_SLUG", "Store slug is required");
    }
    if (!checkoutId) {
      throw new ApiHttpError(400, "INVALID_CHECKOUT_ID", "Checkout ID is required");
    }
    validateUuid(checkoutId, "checkoutId");

    // Protect verification endpoint from brute-force floods across multiple checkouts
    const ip = getClientIp(req);
    const ipRateLimit = enforceRateLimit(
      `payment:verify:ip:${ip}`,
      30,
      60_000,
      requestId,
    );
    if (ipRateLimit) {
      return ipRateLimit;
    }

    const store = await storeService.getPublicStoreBySlug(ctx.db, storeSlug);
    if (store.status !== "ACTIVE") {
      throw new ApiHttpError(
        404,
        "STOREFRONT_NOT_FOUND",
        "Store is not publicly available",
      );
    }

    // 1. Fetch checkout and verify store association
    const checkout = await checkoutService.getCheckout(ctx.db, store.id, checkoutId);
    if (!checkout || checkout.storeId !== store.id) {
      throw new ApiHttpError(404, "CHECKOUT_NOT_FOUND", "Checkout not found");
    }

    // 2. Server-side authorization check: caller must own this checkout
    // This MUST precede checkout-specific rate limiting so unauthorized callers
    // cannot consume another customer's rate-limit budget!
    const customer = await resolveStorefrontCustomer(ctx, store.id);
    const guestToken = extractGuestToken(req);
    assertCheckoutOwnership(checkout, { customer, guestToken });

    // 3. Verify checkout is not in terminal/cancelled/expired status
    if (checkout.status === "CANCELLED" || checkout.status === "EXPIRED" || checkout.status === "FAILED") {
      throw new ApiHttpError(
        400,
        "CHECKOUT_IMMUTABLE",
        `Cannot verify payment because checkout is in '${checkout.status}' status`,
      );
    }

    // 4. Enforce checkout-specific rate limit (only for authorized owner)
    const checkoutRateLimit = enforceRateLimit(
      `checkout:payment:verify:${checkoutId}`,
      PAYMENT_VERIFY_RATE_LIMIT.limit,
      PAYMENT_VERIFY_RATE_LIMIT.windowMs,
      requestId,
    );
    if (checkoutRateLimit) {
      return checkoutRateLimit;
    }

    // 4. Parse JSON body and dispatch either DEMO or RAZORPAY verification
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      throw new ApiHttpError(
        400,
        "INVALID_JSON",
        "Request body must be valid JSON",
      );
    }

    const bodyRecord =
      rawBody && typeof rawBody === "object" && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    const requestedMethod =
      typeof bodyRecord?.method === "string"
        ? bodyRecord.method.trim().toUpperCase()
        : typeof bodyRecord?.provider === "string"
          ? bodyRecord.provider.trim().toUpperCase()
          : "RAZORPAY";

    if (requestedMethod === "DEMO") {
      // Fail-closed server guard before touching any DB payment records
      assertDemoPaymentEnabled();

      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const paymentId =
        typeof bodyRecord?.paymentId === "string" ? bodyRecord.paymentId.trim() : "";
      const attemptId =
        typeof bodyRecord?.attemptId === "string" ? bodyRecord.attemptId.trim() : "";
      const demoOrderIdRaw =
        typeof bodyRecord?.demoOrderId === "string"
          ? bodyRecord.demoOrderId
          : typeof bodyRecord?.providerOrderId === "string"
            ? bodyRecord.providerOrderId
            : "";
      const demoOrderId = demoOrderIdRaw.trim();
      const demoTokenRaw =
        typeof bodyRecord?.demoToken === "string"
          ? bodyRecord.demoToken
          : typeof bodyRecord?.sessionToken === "string"
            ? bodyRecord.sessionToken
            : "";
      const demoToken = demoTokenRaw.trim();
      const scenarioRaw =
        typeof bodyRecord?.scenario === "string"
          ? bodyRecord.scenario.trim().toUpperCase()
          : "";

      const demoErrors: Array<{ field: string; message: string }> = [];
      if (!uuidRegex.test(paymentId)) {
        demoErrors.push({ field: "paymentId", message: "paymentId must be a valid UUID" });
      }
      if (!uuidRegex.test(attemptId)) {
        demoErrors.push({ field: "attemptId", message: "attemptId must be a valid UUID" });
      }
      if (!demoOrderId || demoOrderId.length > 100) {
        demoErrors.push({ field: "demoOrderId", message: "demoOrderId is required" });
      }
      if (!demoToken || demoToken.length > 512) {
        demoErrors.push({ field: "demoToken", message: "demoToken is required" });
      }
      if (scenarioRaw !== "SUCCESS" && scenarioRaw !== "FAIL" && scenarioRaw !== "CANCEL") {
        demoErrors.push({
          field: "scenario",
          message: "scenario must be SUCCESS, FAIL, or CANCEL",
        });
      }
      if (demoErrors.length > 0) {
        throw new ApiHttpError(400, "VALIDATION_ERROR", "Validation failed", {
          details: demoErrors,
        });
      }

      const demoProvider = getDemoPaymentProvider();
      const demoService = new ProviderPaymentService(demoProvider);
      const demoResult = await demoService.verifyAndProcessDemoCallback(ctx.db, {
        storeId: store.id,
        checkoutId: checkout.id,
        paymentId,
        attemptId,
        demoOrderId,
        demoToken,
        scenario: scenarioRaw as "SUCCESS" | "FAIL" | "CANCEL",
      });

      if (demoResult.payment.status !== "CAPTURED") {
        try {
          const releaseService = new ReservationReleaseService();
          await releaseService.releaseOrderReservations(ctx.db, {
            storeId: store.id,
            checkoutId: checkout.id,
          });
        } catch (releaseErr) {
          console.warn(
            "[checkout:payment:verify] Failed to release reservations on demo fail/cancel:",
            releaseErr,
          );
        }

        return apiSuccess(
          {
            verified: false,
            isDemo: true,
            outcome: scenarioRaw,
            paymentStatus: demoResult.payment.status,
            attemptStatus: demoResult.attempt.status,
            failureReason: demoResult.attempt.failureMessage ?? null,
            paymentId: demoResult.payment.id,
            order: null,
          },
          { requestId, timing: ctx.timing, status: 200 },
        );
      }

      const order = await orderService.getOrderByCheckoutId(
        ctx.db,
        store.id,
        checkoutId,
      );

      return apiSuccess(
        {
          verified: true,
          isDemo: true,
          outcome: scenarioRaw,
          paymentStatus: demoResult.payment.status,
          attemptStatus: demoResult.attempt.status,
          paymentId: demoResult.payment.id,
          order: order
            ? {
                id: order.id,
                orderNumber: order.orderNumber,
                status: order.status,
                paymentStatus: order.paymentStatus,
                total: order.total,
                currency: order.currency,
              }
            : null,
        },
        { requestId, timing: ctx.timing, status: 200 },
      );
    }

    const validation = verifyPaymentValidator.validate(rawBody);
    if (!validation.success) {
      throw new ApiHttpError(400, "VALIDATION_ERROR", "Validation failed", {
        details: validation.errors,
      });
    }
    const validated = validation.data;

    // 4b. Authoritative verification via ProviderPaymentService using configured RAZORPAY_KEY_SECRET for store
    // And validate that the payment record is strictly bound to this checkoutId
    const provider = await getRazorpayProviderForStore(ctx.db, store.id);
    const providerService = new ProviderPaymentService(provider);

    const result = await providerService.verifyAndProcessCallback(ctx.db, {
      storeId: store.id,
      checkoutId: checkout.id,
      paymentId: validated.paymentId,
      attemptId: validated.attemptId,
      razorpayPaymentId: validated.razorpayPaymentId,
      razorpayOrderId: validated.razorpayOrderId,
      razorpaySignature: validated.razorpaySignature,
    });

    // 5. Resolve resulting order if payment is captured
    let order = null;
    if (result.payment.status === "CAPTURED") {
      order = await orderService.getOrderByCheckoutId(ctx.db, store.id, checkoutId);
    }

    return apiSuccess(
      {
        verified: result.payment.status === "CAPTURED",
        paymentStatus: result.payment.status,
        paymentId: result.payment.id,
        order: order
          ? {
              id: order.id,
              orderNumber: order.orderNumber,
              status: order.status,
              paymentStatus: order.paymentStatus,
              total: order.total,
              currency: order.currency,
            }
          : null,
      },
      { requestId, timing: ctx.timing, status: 200 },
    );
  } catch (error) {
    return handleApiError(error, requestId, ctx?.timing);
  }
}
