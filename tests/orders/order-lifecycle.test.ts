import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  generateUuidV7,
  runMigrations,
  type Database,
} from "@calcart/db";
import { serializeSessionCookie } from "@calcart/auth";
import { StoreService } from "@calcart/stores";
import {
  Order,
  OrderItem,
  OrderService,
  ShipmentService,
  toOrderDTO,
} from "@calcart/orders";
import { createIsolatedDatabase } from "../helpers/postgres.js";
import { GET as getOrderLifecycle } from "../../apps/web/app/api/v1/stores/[storeId]/orders/[orderId]/lifecycle/route.js";

declare global {
  var __calcart_web_db: unknown;
}

describe("toOrderDTO unit contract", () => {
  it("preserves explicit tracking and list summary options without dropping values", () => {
    const storeId = generateUuidV7();
    const orderId = generateUuidV7();
    const item = new OrderItem({
      orderId,
      storeId,
      productNameSnapshot: "Canvas Tote",
      variantNameSnapshot: "Natural",
      quantity: 2,
      unitPrice: 2500,
    });
    const order = new Order({
      id: orderId,
      storeId,
      orderNumber: "1099",
      customerId: null,
      checkoutId: generateUuidV7(),
      currency: "USD",
      subtotal: 5000,
      discountTotal: 0,
      shippingTotal: 0,
      taxTotal: 0,
      total: 5000,
      grandTotal: 5000,
      items: [item],
    });

    const dtoWithTracking = toOrderDTO(order, undefined, undefined, undefined, {
      trackingCarrier: "Delhivery Express",
      trackingNumber: "AWB-5511",
      trackingUrl: "https://delhivery.example/AWB-5511",
      itemCount: 2,
      recipientName: "Kavya Iyer",
    });

    expect(dtoWithTracking.trackingCarrier).toBe("Delhivery Express");
    expect(dtoWithTracking.trackingNumber).toBe("AWB-5511");
    expect(dtoWithTracking.trackingUrl).toBe("https://delhivery.example/AWB-5511");
    expect(dtoWithTracking.itemCount).toBe(2);
    expect(dtoWithTracking.recipientName).toBe("Kavya Iyer");

    const dtoDefault = toOrderDTO(order);
    expect(dtoDefault.trackingCarrier).toBeNull();
    expect(dtoDefault.trackingNumber).toBeNull();
    expect(dtoDefault.trackingUrl).toBeNull();
  });
});

describe(
  "Order Lifecycle Aggregation, listOrders Enrichment & markDeliveryFailed History",
  { timeout: 600_000 },
  () => {
    let close: (() => Promise<void>) | undefined;
    let db: Database;
    const storeService = new StoreService();
    const orderService = new OrderService();
    const shipmentService = new ShipmentService({
      async dispatch(input) {
        return {
          providerCode: input.providerCode || "delhivery",
          carrierName: input.carrierName,
          trackingNumber: input.trackingNumber ?? null,
          trackingUrl: input.trackingUrl ?? null,
          carrierStatus: input.carrierStatus ?? "Dispatched",
        };
      },
    });

    beforeEach(async () => {
      const isolated = await createIsolatedDatabase();
      close = isolated.close;
      await runMigrations(isolated.database);
      db = isolated.database;
      global.__calcart_web_db = isolated.database;
    });

    afterEach(async () => {
      global.__calcart_web_db = undefined;
      if (close) {
        await close();
        close = undefined;
      }
    });

    async function createUser(name: string, email: string) {
      const userId = generateUuidV7();
      const sessionId = generateUuidV7();
      await db.query(
        `INSERT INTO users (id, email, name, password_hash, status)
         VALUES ($1, $2, $3, 'scrypt:hash', 'ACTIVE')`,
        [userId, email, name],
      );
      const expiresAt = new Date(Date.now() + 86400000);
      await db.query(
        `INSERT INTO sessions (id, user_id, expires_at, token_hash)
         VALUES ($1, $2, $3, encode(sha256(convert_to($1::uuid::text, 'UTF8')), 'hex'))`,
        [sessionId, userId, expiresAt],
      );
      return {
        userId,
        sessionId,
        cookie: serializeSessionCookie(sessionId, { expires: expiresAt }),
      };
    }

    async function seedOrderWithRelations(storeId: string, customerId: string | null) {
      const cartId = generateUuidV7();
      await db.query(
        `INSERT INTO carts (id, store_id, status) VALUES ($1, $2, 'ACTIVE')`,
        [cartId, storeId],
      );
      const checkoutId = generateUuidV7();
      await db.query(
        `INSERT INTO checkouts (id, store_id, cart_id, total, status, payment_status, currency)
         VALUES ($1, $2, $3, 7500, 'COMPLETED', 'PAID', 'USD')`,
        [checkoutId, storeId, cartId],
      );

      const order = await orderService.createOrderFromCheckout(db, {
        storeId,
        checkout: {
          id: checkoutId,
          storeId,
          customerId,
          currency: "USD",
          items: [
            {
              productNameSnapshot: "Linen Shirt",
              variantNameSnapshot: "White / M",
              skuSnapshot: "LIN-WHT-M",
              unitPrice: 2500,
              quantity: 3,
            },
          ],
          shippingAddress: {
            firstName: "Aarav",
            lastName: "Mehta",
            addressLine1: "42 MG Road",
            city: "Bengaluru",
            postalCode: "560001",
            country: "IN",
          },
        },
        initialStatus: "PROCESSING",
      });

      const paymentId = generateUuidV7();
      await db.query(
        `INSERT INTO payments (
           id, store_id, checkout_id, order_id, amount, currency,
           status, provider, captured_amount, refunded_amount
         ) VALUES ($1, $2, $3, $4, 7500, 'USD', 'CAPTURED', 'DEMO', 7500, 0)`,
        [paymentId, storeId, checkoutId, order.id],
      );
      await db.query(
        `UPDATE orders SET payment_id = $1, payment_status = 'PAID' WHERE id = $2 AND store_id = $3`,
        [paymentId, order.id, storeId],
      );
      await db.query(
        `INSERT INTO payment_attempts (
           id, payment_id, store_id, attempt_number, provider,
           provider_payment_id, amount, currency, status, idempotency_key
         ) VALUES ($1, $2, $3, 1, 'DEMO', 'demo_pay_123', 7500, 'USD', 'CAPTURED', $4)`,
        [generateUuidV7(), paymentId, storeId, `att-${paymentId}`],
      );

      return { order, paymentId };
    }

    it("enriches OrderService.listOrders with recipientName and total itemCount scoped to storeId", async () => {
      const owner = await createUser("Store Owner", "owner-list@test.com");
      const store = await storeService.createStore(db, owner.userId, {
        name: "List Enrichment Store",
        slug: `list-store-${Date.now()}`,
        currency: "USD",
        locale: "en-US",
        timezone: "UTC",
      });

      const { order } = await seedOrderWithRelations(store.id, null);
      const listed = await orderService.listOrders(db, store.id, { limit: 20 });

      expect(listed.items).toHaveLength(1);
      expect(listed.items[0]?.id).toBe(order.id);
      expect(listed.items[0]?.recipientName).toBe("Aarav Mehta");
      expect(listed.items[0]?.itemCount).toBe(3);
    });

    it("records shipment:DELIVERY_FAILED in order_status_history and aggregates /lifecycle securely", async () => {
      const owner = await createUser("Ananya Rao", "ananya@test.com");
      const storeA = await storeService.createStore(db, owner.userId, {
        name: "Lifecycle Store A",
        slug: `lifecycle-a-${Date.now()}`,
        currency: "USD",
        locale: "en-US",
        timezone: "UTC",
      });
      const outsider = await createUser("Store B Owner", "outsider-b@test.com");
      const storeB = await storeService.createStore(db, outsider.userId, {
        name: "Lifecycle Store B",
        slug: `lifecycle-b-${Date.now()}`,
        currency: "USD",
        locale: "en-US",
        timezone: "UTC",
      });

      const { order } = await seedOrderWithRelations(storeA.id, null);

      await shipmentService.dispatch(db, {
        storeId: storeA.id,
        orderId: order.id,
        carrierName: "Delhivery Express",
        providerCode: "delhivery",
        trackingNumber: "DLV-777",
        actorType: "MERCHANT",
        actorId: owner.userId,
      });

      const failedResult = await shipmentService.markDeliveryFailed(db, {
        storeId: storeA.id,
        orderId: order.id,
        carrierStatus: "Recipient unavailable",
        reason: "Gate locked during morning slot",
        actorType: "MERCHANT",
        actorId: owner.userId,
      });

      expect(failedResult.shipment.status).toBe("DELIVERY_FAILED");
      expect(
        failedResult.order.statusHistory?.some(
          (h) =>
            h.toStatus === "shipment:DELIVERY_FAILED" &&
            h.reason === "Gate locked during morning slot",
        ),
      ).toBe(true);

      await db.query(
        `INSERT INTO return_requests (
           id, store_id, order_id, return_number, status, reason, currency, requested_amount
         ) VALUES ($1, $2, $3, 'RMA-2026-0001', 'REQUESTED', 'Size too small', 'USD', 2500)`,
        [generateUuidV7(), storeA.id, order.id],
      );

      // 1. Unauthenticated -> 401
      const unauthReq = new Request(
        `http://localhost:3000/api/v1/stores/${storeA.id}/orders/${order.id}/lifecycle`,
        { method: "GET" },
      );
      const unauthRes = await getOrderLifecycle(unauthReq, {
        params: Promise.resolve({ storeId: storeA.id, orderId: order.id }),
      });
      expect(unauthRes.status).toBe(401);

      // 2. Cross-tenant query -> 404
      const crossReq = new Request(
        `http://localhost:3000/api/v1/stores/${storeB.id}/orders/${order.id}/lifecycle`,
        { method: "GET", headers: { cookie: outsider.cookie } },
      );
      const crossRes = await getOrderLifecycle(crossReq, {
        params: Promise.resolve({ storeId: storeB.id, orderId: order.id }),
      });
      expect(crossRes.status).toBe(404);

      // 3. Authorized aggregated lifecycle payload
      const okReq = new Request(
        `http://localhost:3000/api/v1/stores/${storeA.id}/orders/${order.id}/lifecycle`,
        { method: "GET", headers: { cookie: owner.cookie } },
      );
      const okRes = await getOrderLifecycle(okReq, {
        params: Promise.resolve({ storeId: storeA.id, orderId: order.id }),
      });
      expect(okRes.status).toBe(200);

      const json = await okRes.json();
      expect(json.success).toBe(true);
      expect(json.data.order.id).toBe(order.id);
      expect(json.data.shipment.status).toBe("DELIVERY_FAILED");
      expect(json.data.paymentSummary.isDemo).toBe(true);
      expect(json.data.paymentSummary.attempts).toHaveLength(1);
      expect(json.data.actorNames[owner.userId]).toBe("Ananya Rao");
      expect(json.data.returns).toHaveLength(1);
      expect(json.data.returns[0].returnNumber).toBe("RMA-2026-0001");
    });
  },
);
