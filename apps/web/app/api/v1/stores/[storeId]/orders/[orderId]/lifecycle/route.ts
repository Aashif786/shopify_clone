import { OrderService, ShipmentService } from "@calcart/orders";
import { PaymentService, RefundService } from "@calcart/payments";
import { ReturnService } from "@calcart/returns";
import {
  ApiHttpError,
  apiSuccess,
  handleApiError,
  requireAuth,
  requireStoreOrNotFound,
  resolveRequestContext,
  validateUuid,
} from "@/lib/api";
import type { OrderLifecycleResponse } from "@/lib/merchant-order-helpers";

const orderService = new OrderService();
const shipmentService = new ShipmentService({
  async dispatch(input) {
    return {
      providerCode: input.providerCode || "MANUAL",
      carrierName: input.carrierName,
      trackingNumber: input.trackingNumber ?? null,
      trackingUrl: input.trackingUrl ?? null,
      carrierStatus: input.carrierStatus ?? null,
    };
  },
});
const refundService = new RefundService();
const paymentService = new PaymentService();
const returnService = new ReturnService();

interface RouteContext {
  params: Promise<{ storeId: string; orderId: string }>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolveActorNames(
  db: Parameters<OrderService["getOrderById"]>[0],
  storeId: string,
  candidateIds: string[],
): Promise<Record<string, string>> {
  const uniqueIds = Array.from(
    new Set(candidateIds.filter((id) => UUID_REGEX.test(id))),
  );
  if (uniqueIds.length === 0) return {};

  const actorNames: Record<string, string> = {};

  const userRes = await db.query<{
    id: string;
    name: string | null;
    email: string | null;
  }>(
    `SELECT DISTINCT u.id, u.name, u.email
       FROM users u
       LEFT JOIN store_memberships sm
         ON sm.store_id = $2 AND sm.user_id = u.id
       LEFT JOIN stores s
         ON s.id = $2
       LEFT JOIN organization_memberships om
         ON om.organization_id = s.organization_id AND om.user_id = u.id
       LEFT JOIN customers c
         ON c.store_id = $2 AND c.user_id = u.id
      WHERE u.id = ANY($1::uuid[])
        AND (sm.user_id IS NOT NULL OR om.user_id IS NOT NULL OR c.user_id IS NOT NULL)`,
    [uniqueIds, storeId],
  );
  for (const row of userRes.rows) {
    const label = row.name?.trim() || row.email?.trim();
    if (label) {
      actorNames[row.id] = label;
    }
  }

  const remainingIds = uniqueIds.filter((id) => !actorNames[id]);
  if (remainingIds.length > 0) {
    const customerRes = await db.query<{
      id: string;
      first_name: string | null;
      last_name: string | null;
      email: string | null;
    }>(
      `SELECT id, first_name, last_name, email
         FROM customers
        WHERE store_id = $1 AND id = ANY($2::uuid[])`,
      [storeId, remainingIds],
    );
    for (const row of customerRes.rows) {
      const fullName = [row.first_name?.trim(), row.last_name?.trim()]
        .filter(Boolean)
        .join(" ");
      const label = fullName || row.email?.trim();
      if (label) {
        actorNames[row.id] = label;
      }
    }
  }

  return actorNames;
}

export async function GET(req: Request, context: RouteContext) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    requireAuth(ctx);
    const { storeId, orderId } = await Promise.resolve(context.params);
    validateUuid(storeId, "storeId");
    validateUuid(orderId, "orderId");

    await requireStoreOrNotFound(ctx, storeId, "staff");

    const order = await orderService.getOrderById(ctx.db, storeId, orderId);
    if (!order) {
      throw new ApiHttpError(
        404,
        "ORDER_NOT_FOUND",
        `Order '${orderId}' not found`,
      );
    }

    const [shipment, refundSummary, paymentSummary, returnsResult] =
      await Promise.all([
        shipmentService.findByOrder(ctx.db, storeId, orderId),
        refundService.getOrderRefundSummary(ctx.db, storeId, orderId),
        paymentService.getOrderPaymentSummary(ctx.db, storeId, orderId),
        returnService.listReturnRequests(ctx.db, {
          storeId,
          orderId,
          limit: 50,
          offset: 0,
        }),
      ]);

    const actorIds: string[] = [];
    if (order.customerId) actorIds.push(order.customerId);
    for (const entry of order.statusHistory ?? []) {
      if (entry.actorId) actorIds.push(entry.actorId);
    }
    for (const ret of returnsResult.returns) {
      if (ret.customerId) actorIds.push(ret.customerId);
      if (ret.decidedByUserId) actorIds.push(ret.decidedByUserId);
      for (const ev of ret.events ?? []) {
        if (ev.actorId) actorIds.push(ev.actorId);
      }
    }

    const actorNames = await resolveActorNames(ctx.db, storeId, actorIds);

    const payload: OrderLifecycleResponse = {
      order,
      shipment,
      refundSummary,
      paymentSummary,
      returns: returnsResult.returns,
      actorNames,
    };

    return apiSuccess(payload, { requestId });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
