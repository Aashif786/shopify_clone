import { CheckoutService } from "@calcart/checkout";
import { StoreService } from "@calcart/stores";
import { InventoryService, ReservationReleaseService } from "@calcart/inventory";
import { OrderService } from "@calcart/orders";
import {
  PaymentAttemptRepository,
  PaymentRepository,
} from "@calcart/db";
import {
  PaymentCheckoutCoordinator,
  PaymentOrderIntegration,
  ProviderPaymentService,
  type RazorpayPaymentProvider,
} from "@calcart/payments";
import {
  ApiHttpError,
  apiSuccess,
  extractIdempotencyKey,
  handleApiError,
  resolveRequestContext,
  validateUuid,
} from "@/lib/api";
import { enrichStorefrontCheckout } from "@/lib/storefront-checkout-server";
import {
  assertCheckoutOwnership,
  extractGuestToken,
  resolveStorefrontCustomer,
} from "@/lib/storefront-auth-helpers";
import {
  assertDemoPaymentEnabled,
  getDemoPaymentProvider,
  getRazorpayProviderForStore,
  isDemoPaymentEnabled,
  tryGetRazorpayProviderForStore,
} from "@/lib/payment-provider-helper";

const storeService = new StoreService();
const checkoutService = new CheckoutService();
const orderService = new OrderService();
const paymentCoordinator = new PaymentCheckoutCoordinator();
const paymentOrderIntegration = new PaymentOrderIntegration();
const inventoryService = new InventoryService();

interface RouteContext {
  params: Promise<{ storeSlug: string; checkoutId: string }>;
}

export async function GET(req: Request, context: RouteContext) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const { storeSlug, checkoutId } = await Promise.resolve(context.params);
    if (!storeSlug) {
      throw new ApiHttpError(400, "INVALID_STORE_SLUG", "Store slug is required");
    }
    if (!checkoutId) {
      throw new ApiHttpError(400, "INVALID_CHECKOUT_ID", "Checkout ID is required");
    }
    validateUuid(checkoutId, "checkoutId");

    const store = await storeService.getPublicStoreBySlug(ctx.db, storeSlug);
    if (store.status !== "ACTIVE") {
      throw new ApiHttpError(
        404,
        "STOREFRONT_NOT_FOUND",
        "Store is not publicly available",
      );
    }

    const checkout = await checkoutService.getCheckout(ctx.db, store.id, checkoutId);
    if (!checkout || checkout.storeId !== store.id) {
      throw new ApiHttpError(404, "CHECKOUT_NOT_FOUND", "Checkout not found");
    }

    const customer = await resolveStorefrontCustomer(ctx, store.id);
    const guestToken = extractGuestToken(req);
    assertCheckoutOwnership(checkout, { customer, guestToken });

    const paymentRepo = new PaymentRepository();
    const attemptRepo = new PaymentAttemptRepository();
    const activePayment = await paymentRepo.findActiveByCheckoutId(ctx.db, store.id, checkoutId);

    let status = "IDLE";
    let canRetry = true;
    let order: { id: string; orderNumber: string; status: string; paymentStatus: string } | null = null;

    if (checkout.status === "COMPLETED") {
      status = "CAPTURED";
      canRetry = false;
      const orderRow = await orderService.getOrderByCheckoutId(ctx.db, store.id, checkoutId);
      if (orderRow) {
        order = {
          id: orderRow.id,
          orderNumber: orderRow.orderNumber,
          status: orderRow.status,
          paymentStatus: orderRow.paymentStatus,
        };
      }
    } else if (activePayment) {
      const activeProviderUpper = activePayment.provider.trim().toUpperCase();
      if (activeProviderUpper === "COD") {
        status = activePayment.status;
        canRetry = false;
        const orderRow = await orderService.getOrderByCheckoutId(ctx.db, store.id, checkoutId);
        if (orderRow) {
          order = {
            id: orderRow.id,
            orderNumber: orderRow.orderNumber,
            status: orderRow.status,
            paymentStatus: orderRow.paymentStatus,
          };
        }
      } else if (activeProviderUpper === "DEMO" || activePayment.is_demo) {
        if (activePayment.status === "CAPTURED") {
          status = "CAPTURED";
          canRetry = false;
          const orderRow = await orderService.getOrderByCheckoutId(ctx.db, store.id, checkoutId);
          if (orderRow) {
            order = {
              id: orderRow.id,
              orderNumber: orderRow.orderNumber,
              status: orderRow.status,
              paymentStatus: orderRow.paymentStatus,
            };
          }
        } else if (activePayment.status === "FAILED" || activePayment.status === "CANCELLED") {
          status = "FAILED";
          canRetry = true;
        } else {
          status = activePayment.status;
          canRetry = true;
        }
      } else if (activePayment.status === "PENDING" || activePayment.status === "REQUIRES_RECONCILIATION") {
        const provider = await tryGetRazorpayProviderForStore(ctx.db, store.id);
        if (provider) {
          const providerService = new ProviderPaymentService(provider);
          const recon = await providerService.reconcilePaymentWithGateway(ctx.db, store.id, activePayment.id);
          if (recon.payment.status === "CAPTURED") {
            status = "CAPTURED";
            canRetry = false;
            const orderDto = recon.order ?? (await orderService.getOrderByCheckoutId(ctx.db, store.id, checkoutId));
            if (orderDto) {
              order = {
                id: orderDto.id,
                orderNumber: orderDto.orderNumber,
                status: orderDto.status,
                paymentStatus: orderDto.paymentStatus,
              };
            }
          } else {
            status = recon.payment.status;
            canRetry = recon.payment.status === "FAILED";
          }
        } else {
          status = activePayment.status;
          canRetry = false;
        }
      } else if (activePayment.status === "CAPTURED") {
        status = "CAPTURED";
        canRetry = false;
        const orderRow = await orderService.getOrderByCheckoutId(ctx.db, store.id, checkoutId);
        if (orderRow) {
          order = {
            id: orderRow.id,
            orderNumber: orderRow.orderNumber,
            status: orderRow.status,
            paymentStatus: orderRow.paymentStatus,
          };
        }
      } else if (activePayment.status === "FAILED" || activePayment.status === "CANCELLED") {
        status = "FAILED";
        canRetry = true;
      }
    }

    const latestAttempt = activePayment
      ? (await attemptRepo.findByPaymentId(ctx.db, store.id, activePayment.id)).pop()
      : null;

    return apiSuccess(
      {
        status,
        canRetry,
        demoPaymentEnabled: isDemoPaymentEnabled(),
        checkout: {
          id: checkout.id,
          status: checkout.status,
          total: checkout.total,
          currency: checkout.currency,
        },
        payment: activePayment
          ? {
              id: activePayment.id,
              status: activePayment.status,
              provider: activePayment.provider,
              isDemo: Boolean(activePayment.is_demo),
              amount: Number(activePayment.amount),
              currency: activePayment.currency,
            }
          : null,
        attempt: latestAttempt
          ? {
              id: latestAttempt.id,
              status: latestAttempt.status,
              providerOrderId: latestAttempt.provider_order_id,
            }
          : null,
        order,
      },
      { requestId, timing: ctx.timing, status: 200 },
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function POST(req: Request, context: RouteContext) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const { storeSlug, checkoutId } = await Promise.resolve(context.params);
    if (!storeSlug) {
      throw new ApiHttpError(400, "INVALID_STORE_SLUG", "Store slug is required");
    }
    if (!checkoutId) {
      throw new ApiHttpError(400, "INVALID_CHECKOUT_ID", "Checkout ID is required");
    }
    validateUuid(checkoutId, "checkoutId");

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
    const customer = await resolveStorefrontCustomer(ctx, store.id);
    const guestToken = extractGuestToken(req);
    assertCheckoutOwnership(checkout, { customer, guestToken });

    // 3. Early recovery: If checkout is already COMPLETED, return order details immediately
    if (checkout.status === "COMPLETED") {
      const existingOrder = await orderService.getOrderByCheckoutId(ctx.db, store.id, checkoutId);
      const enriched = await enrichStorefrontCheckout(ctx.db, store.id, checkout);
      return apiSuccess(
        {
          alreadyCompleted: true,
          order: existingOrder
            ? {
                id: existingOrder.id,
                orderNumber: existingOrder.orderNumber,
                status: existingOrder.status,
                paymentStatus: existingOrder.paymentStatus,
              }
            : null,
          checkout: enriched,
          store: {
            id: store.id,
            name: store.name,
            slug: store.slug,
            currency: store.currency,
          },
        },
        { requestId, timing: ctx.timing, status: 200 },
      );
    }

    // 4. Early recovery: If active payment is already CAPTURED, complete workflow and return order
    const paymentRepo = new PaymentRepository();
    const activePayment = await paymentRepo.findActiveByCheckoutId(ctx.db, store.id, checkoutId);
    if (activePayment && activePayment.status === "CAPTURED") {
      const wf = await paymentOrderIntegration.completePurchaseWorkflow(ctx.db, {
        storeId: store.id,
        paymentId: activePayment.id,
      });
      const enriched = await enrichStorefrontCheckout(ctx.db, store.id, wf.checkout);
      return apiSuccess(
        {
          alreadyCompleted: true,
          order: {
            id: wf.order.id,
            orderNumber: wf.order.orderNumber,
            status: wf.order.status,
            paymentStatus: wf.order.paymentStatus,
          },
          checkout: enriched,
          store: {
            id: store.id,
            name: store.name,
            slug: store.slug,
            currency: store.currency,
          },
        },
        { requestId, timing: ctx.timing, status: 200 },
      );
    }

    // 5. Verify checkout is in a payable state
    const nonRetryableStatuses = ["CANCELLED", "EXPIRED", "FAILED"];
    if (nonRetryableStatuses.includes(checkout.status)) {
      throw new ApiHttpError(
        400,
        "CHECKOUT_IMMUTABLE",
        `Cannot initiate payment for a checkout in '${checkout.status}' status`,
      );
    }
    if (!checkout.email) {
      throw new ApiHttpError(
        400,
        "CUSTOMER_EMAIL_REQUIRED",
        "Customer email is required before initiating payment",
      );
    }
    if (!checkout.shippingAddress) {
      throw new ApiHttpError(
        400,
        "SHIPPING_ADDRESS_REQUIRED",
        "Shipping address is required before initiating payment",
      );
    }
    if (checkout.items.length === 0) {
      throw new ApiHttpError(
        400,
        "EMPTY_CHECKOUT",
        "Cannot initiate payment for a checkout with no items",
      );
    }

    const idempotencyKey = extractIdempotencyKey(req);

    let selectedMethod: "RAZORPAY" | "COD" | "DEMO" = "RAZORPAY";
    try {
      const body = (await req.json()) as { method?: string };
      if (body && typeof body.method === "string" && body.method.trim().length > 0) {
        const normalized = body.method.trim().toUpperCase();
        if (normalized === "COD" || normalized === "RAZORPAY" || normalized === "DEMO") {
          selectedMethod = normalized;
        } else {
          throw new ApiHttpError(
            400,
            "INVALID_PAYMENT_METHOD",
            `Unsupported payment method '${body.method}'`,
          );
        }
      }
    } catch (parseErr) {
      if (parseErr instanceof ApiHttpError) {
        throw parseErr;
      }
      // Empty or non-JSON body defaults to RAZORPAY
      selectedMethod = "RAZORPAY";
    }

    // 6. Fail-closed validation BEFORE reserving stock
    if (selectedMethod === "DEMO") {
      assertDemoPaymentEnabled();
    }

    if (selectedMethod === "COD") {
      const variantIds = checkout.items.map((it) => it.variantId);
      const codCheckRes = await ctx.db.query<{ cod_enabled: boolean }>(
        `SELECT p.cod_enabled
         FROM product_variants pv
         JOIN products p ON p.id = pv.product_id AND p.store_id = pv.store_id
         WHERE pv.id = ANY($1::uuid[]) AND pv.store_id = $2`,
        [variantIds, store.id],
      );

      const hasIneligibleItem = codCheckRes.rows.some((r) => r.cod_enabled === false);
      if (hasIneligibleItem) {
        throw new ApiHttpError(
          400,
          "COD_INELIGIBLE_ITEMS",
          "Cash on Delivery is not available for one or more items in your cart",
        );
      }
    }

    let razorpayProvider: RazorpayPaymentProvider | null = null;
    if (checkout.total > 0 && selectedMethod === "RAZORPAY") {
      razorpayProvider = await getRazorpayProviderForStore(ctx.db, store.id);
    }

    // 7. Reserve stock for checkout items with fail-safe release on downstream error
    let stockReserved = false;
    try {
      await inventoryService.reserveMany(ctx.db, store.id, {
        referenceType: "checkout",
        referenceId: checkout.id,
        items: checkout.items.map((it) => ({
          variantId: it.variantId,
          quantity: it.quantity,
        })),
      });
      stockReserved = true;

      // 7.5. If payable total is 0 (e.g. 100% covered by gift cards), complete purchase directly without gateway payment
      if (checkout.total === 0) {
        const { order, checkout: completedCheckout } =
          await paymentOrderIntegration.completeZeroPaymentPurchaseWorkflow(ctx.db, {
            storeId: store.id,
            checkoutId,
          });
        const enriched = await enrichStorefrontCheckout(ctx.db, store.id, completedCheckout);
        return apiSuccess(
          {
            alreadyCompleted: true,
            order: {
              id: order.id,
              orderNumber: order.orderNumber,
              status: order.status,
              paymentStatus: order.paymentStatus,
            },
            checkout: enriched,
            store: {
              id: store.id,
              name: store.name,
              slug: store.slug,
              currency: store.currency,
            },
          },
          { requestId, timing: ctx.timing, status: 200 },
        );
      }

      // 7.6. If selected method is Cash on Delivery (COD), complete COD purchase workflow directly
      if (selectedMethod === "COD") {
        const { order, checkout: completedCheckout } =
          await paymentOrderIntegration.completeCodPurchaseWorkflow(ctx.db, {
            storeId: store.id,
            checkoutId,
          });
        const enriched = await enrichStorefrontCheckout(ctx.db, store.id, completedCheckout);
        return apiSuccess(
          {
            alreadyCompleted: true,
            order: {
              id: order.id,
              orderNumber: order.orderNumber,
              status: order.status,
              paymentStatus: order.paymentStatus,
            },
            checkout: enriched,
            store: {
              id: store.id,
              name: store.name,
              slug: store.slug,
              currency: store.currency,
            },
          },
          { requestId, timing: ctx.timing, status: 200 },
        );
      }

      // 8. Initialize Demo Payment session when selectedMethod === "DEMO"
      if (selectedMethod === "DEMO") {
        const initResult = await paymentCoordinator.initializePaymentForCheckout(ctx.db, {
          storeId: store.id,
          checkoutId,
          idempotencyKey: idempotencyKey ?? undefined,
          provider: "DEMO",
          isDemo: true,
          metadata: { mode: "demo", simulated: true },
        });

        const demoProvider = getDemoPaymentProvider();
        const demoService = new ProviderPaymentService(demoProvider);
        const demoOrder = await demoService.createProviderOrder(
          ctx.db,
          store.id,
          initResult.payment.id,
          initResult.attempt.id,
        );

        const currentCheckout = await checkoutService.getCheckout(ctx.db, store.id, checkoutId);
        const enriched = await enrichStorefrontCheckout(ctx.db, store.id, currentCheckout);

        if (demoOrder.alreadyCaptured) {
          let orderDto = null;
          if (demoOrder.orderId) {
            orderDto = await orderService.getOrderById(ctx.db, store.id, demoOrder.orderId);
          }
          return apiSuccess(
            {
              alreadyCompleted: true,
              demoPaymentEnabled: true,
              order: orderDto
                ? {
                    id: orderDto.id,
                    orderNumber: orderDto.orderNumber,
                    status: orderDto.status,
                    paymentStatus: orderDto.paymentStatus,
                  }
                : null,
              checkout: enriched,
              store: {
                id: store.id,
                name: store.name,
                slug: store.slug,
                currency: store.currency,
              },
            },
            { requestId, timing: ctx.timing, status: 200 },
          );
        }

        return apiSuccess(
          {
            demoPaymentEnabled: true,
            payment: initResult.payment,
            attempt: initResult.attempt,
            demoSession: {
              provider: "DEMO" as const,
              isDemo: true as const,
              providerOrderId: demoOrder.providerOrderId,
              demoOrderId: demoOrder.providerOrderId,
              amount: demoOrder.amount,
              currency: demoOrder.currency,
              paymentId: initResult.payment.id,
              attemptId: initResult.attempt.id,
              sessionToken: demoOrder.demoSession?.demoToken ?? "",
              demoToken: demoOrder.demoSession?.demoToken ?? "",
              expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
              scenarios: ["SUCCESS", "FAIL", "CANCEL"] as const,
            },
            checkout: enriched,
            store: {
              id: store.id,
              name: store.name,
              slug: store.slug,
              currency: store.currency,
            },
          },
          { requestId, timing: ctx.timing, status: 200 },
        );
      }

      // 8b. Initialize Razorpay Payment and Attempt
      const initResult = await paymentCoordinator.initializePaymentForCheckout(ctx.db, {
        storeId: store.id,
        checkoutId,
        idempotencyKey: idempotencyKey ?? undefined,
        provider: "RAZORPAY",
      });

      // 9. Create Gateway Order via authoritative Razorpay Provider for this store (fail-closed if unconfigured)
      const provider = razorpayProvider ?? (await getRazorpayProviderForStore(ctx.db, store.id));
      const providerService = new ProviderPaymentService(provider);

      const rzpOrder = await providerService.createProviderOrder(
        ctx.db,
        store.id,
        initResult.payment.id,
        initResult.attempt.id,
      );

      const currentCheckout = await checkoutService.getCheckout(ctx.db, store.id, checkoutId);
      const enriched = await enrichStorefrontCheckout(ctx.db, store.id, currentCheckout);

      if (rzpOrder.alreadyCaptured) {
        let orderDto = null;
        if (rzpOrder.orderId) {
          orderDto = await orderService.getOrderById(ctx.db, store.id, rzpOrder.orderId);
        }
        return apiSuccess(
          {
            alreadyCompleted: true,
            order: orderDto
              ? {
                  id: orderDto.id,
                  orderNumber: orderDto.orderNumber,
                  status: orderDto.status,
                  paymentStatus: orderDto.paymentStatus,
                }
              : null,
            checkout: enriched,
            store: {
              id: store.id,
              name: store.name,
              slug: store.slug,
              currency: store.currency,
            },
          },
          { requestId, timing: ctx.timing, status: 200 },
        );
      }

      return apiSuccess(
        {
          payment: initResult.payment,
          attempt: initResult.attempt,
          razorpayOrder: {
            providerOrderId: rzpOrder.providerOrderId,
            amount: rzpOrder.amount,
            currency: rzpOrder.currency,
            razorpayKeyId: rzpOrder.razorpayKeyId,
            paymentId: initResult.payment.id,
            attemptId: initResult.attempt.id,
          },
          checkout: enriched,
          store: {
            id: store.id,
            name: store.name,
            slug: store.slug,
            currency: store.currency,
          },
        },
        { requestId, timing: ctx.timing, status: 200 },
      );
    } catch (err) {
      if (stockReserved) {
        try {
          const releaseService = new ReservationReleaseService();
          await releaseService.releaseOrderReservations(ctx.db, {
            storeId: store.id,
            checkoutId: checkout.id,
          });
        } catch (releaseErr) {
          console.warn(
            "[checkout:payment] Failed to release reservations on downstream failure:",
            releaseErr,
          );
        }
      }
      throw err;
    }
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
