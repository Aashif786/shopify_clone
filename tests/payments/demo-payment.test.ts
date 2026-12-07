import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DemoPaymentDisabledError,
  DemoPaymentProvider,
  PaymentService,
  PaymentWebhookProcessor,
  assertDemoPaymentEnabled,
  isDemoPaymentEnabled,
} from "@calcart/payments";
import { EmailService } from "@calcart/email";
import type { Database, NotificationOutboxRow } from "@calcart/db";
import { NotificationDispatchJob } from "../../apps/worker/src/jobs/notifications/notification-dispatch-job.js";

describe("Demo Payment Provider, Webhook Isolation & Unified Notification Dispatch", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  function enableDemoEnv(): NodeJS.ProcessEnv {
    return {
      ...process.env,
      NODE_ENV: "test",
      APP_ENV: "development",
      DEMO_PAYMENT_ENABLED: "true",
      DEMO_PAYMENT_SECRET: "unit-test-demo-secret-1234",
    };
  }

  it("enforces fail-closed DEMO_PAYMENT_ENABLED policy in prod and staging", () => {
    expect(isDemoPaymentEnabled({ ...process.env, NODE_ENV: "development", DEMO_PAYMENT_ENABLED: "false" })).toBe(false);
    expect(() =>
      assertDemoPaymentEnabled({ ...process.env, NODE_ENV: "production", DEMO_PAYMENT_ENABLED: "true" }),
    ).toThrow(DemoPaymentDisabledError);
    expect(() =>
      assertDemoPaymentEnabled({ ...process.env, NODE_ENV: "development", APP_ENV: "staging", DEMO_PAYMENT_ENABLED: "true" }),
    ).toThrow(DemoPaymentDisabledError);
    expect(() => new DemoPaymentProvider({ ...process.env, NODE_ENV: "production", DEMO_PAYMENT_ENABLED: "true" })).toThrow(
      DemoPaymentDisabledError,
    );
  });

  it("issues bound challenge tokens, verifies HMAC signatures, and simulates SUCCESS/FAIL/CANCEL", async () => {
    const provider = new DemoPaymentProvider(enableDemoEnv());
    expect(provider.name).toBe("demo");
    expect(provider.isDemo).toBe(true);

    const order = await provider.createOrder({
      paymentId: "pay-1",
      attemptId: "att-1",
      storeId: "store-1",
      amount: 14_900,
      currency: "INR",
      receipt: "rcpt-demo-1",
    });
    expect(order.providerOrderId).toMatch(/^demo_ord_/);

    const { demoToken, demoTokenHash } = provider.issueSessionChallenge({
      paymentId: "pay-1",
      attemptId: "att-1",
      providerOrderId: order.providerOrderId,
      amount: 14_900,
      currency: "INR",
    });
    expect(provider.verifySessionChallenge(demoToken, demoTokenHash)).toBe(true);
    expect(provider.verifySessionChallenge(`${demoToken}_tamper`, demoTokenHash)).toBe(false);

    const successSim = provider.simulateScenarioPayment({
      providerOrderId: order.providerOrderId,
      amount: 14_900,
      currency: "INR",
      scenario: "SUCCESS",
    });
    expect(successSim.result.captured).toBe(true);
    expect(successSim.result.status).toBe("captured");
    expect(
      provider.verifyPaymentSignature({
        orderId: order.providerOrderId,
        paymentId: successSim.providerPaymentId,
        signature: successSim.signature,
      }),
    ).toBe(true);
    expect(
      provider.verifyPaymentSignature({
        orderId: order.providerOrderId,
        paymentId: successSim.providerPaymentId,
        signature: "0".repeat(64),
      }),
    ).toBe(false);

    const failSim = provider.simulateScenarioPayment({
      providerOrderId: order.providerOrderId,
      amount: 14_900,
      currency: "INR",
      scenario: "FAIL",
    });
    expect(failSim.result.captured).toBe(false);
    expect(failSim.result.errorCode).toBe("DEMO_PAYMENT_FAILED");

    const cancelSim = provider.simulateScenarioPayment({
      providerOrderId: order.providerOrderId,
      amount: 14_900,
      currency: "INR",
      scenario: "CANCEL",
    });
    expect(cancelSim.result.captured).toBe(false);
    expect(cancelSim.result.errorCode).toBe("DEMO_PAYMENT_CANCELLED");

    const refund = await provider.createRefund({
      paymentId: "pay-1",
      providerPaymentId: successSim.providerPaymentId,
      amount: 14_900,
      currency: "INR",
    });
    expect(refund.providerRefundId).toMatch(/^demo_rfnd_/);
    expect(refund.status).toBe("succeeded");
  });

  it("ignores forged webhooks that target isolated demo payment records", async () => {
    const fakePaymentRepo = { findById: vi.fn(), findByIdForUpdate: vi.fn() };
    const fakeAttemptRepo = {
      findByProviderPaymentId: vi.fn().mockResolvedValue(null),
      findByProviderOrderId: vi.fn().mockResolvedValue([
        {
          id: "att-demo-1",
          payment_id: "pay-demo-1",
          store_id: "store-1",
          attempt_number: 1,
          provider: "DEMO",
          provider_order_id: "order_demo_forged",
          provider_payment_id: null,
          provider_signature: null,
          amount: "5000",
          currency: "INR",
          status: "PENDING",
          failure_code: null,
          failure_message: null,
          idempotency_key: null,
          is_demo: true,
          metadata: {},
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]),
      findById: vi.fn(),
    };
    const fakeRefundRepo = { findByProviderRefundId: vi.fn().mockResolvedValue(null), findById: vi.fn() };
    const processor = new PaymentWebhookProcessor(
      fakePaymentRepo as never,
      fakeAttemptRepo as never,
      fakeRefundRepo as never,
    );

    const outcome = await processor.process(
      {} as never,
      {
        event: "payment.captured",
        account_id: "acc_1",
        payload: {
          payment: {
            entity: {
              id: "pay_forged_1",
              entity: "payment",
              order_id: "order_demo_forged",
              amount: 5000,
              currency: "INR",
              status: "captured",
            },
          },
        },
      } as never,
      "evt_forged_demo_1",
    );

    expect(outcome.status).toBe("IGNORED");
    expect(outcome.message).toContain("Demo payment attempts");
  });

  it("exposes OrderPaymentSummaryDTO via PaymentService.getOrderPaymentSummary", async () => {
    const paymentRow = {
      id: "pay-1",
      store_id: "store-1",
      checkout_id: "chk-1",
      order_id: "ord-1",
      amount: "11800",
      currency: "INR",
      status: "CAPTURED",
      provider: "DEMO",
      captured_amount: "11800",
      refunded_amount: "0",
      reconciliation_reason: null,
      is_demo: true,
      metadata: { simulated: true },
      created_at: new Date("2026-12-01T10:00:00Z"),
      updated_at: new Date("2026-12-01T10:01:00Z"),
    };
    const attemptRow = {
      id: "att-1",
      payment_id: "pay-1",
      store_id: "store-1",
      attempt_number: 1,
      provider: "DEMO",
      provider_order_id: "demo_ord_1",
      provider_payment_id: "demo_pay_1",
      provider_signature: "sig_1",
      amount: "11800",
      currency: "INR",
      status: "CAPTURED",
      failure_code: null,
      failure_message: null,
      idempotency_key: null,
      is_demo: true,
      metadata: {},
      created_at: new Date("2026-12-01T10:00:00Z"),
      updated_at: new Date("2026-12-01T10:01:00Z"),
    };

    const paymentService = new PaymentService(
      { findByOrderId: vi.fn().mockResolvedValue(paymentRow) } as never,
      { findByPaymentId: vi.fn().mockResolvedValue([attemptRow]) } as never,
    );

    const summary = await paymentService.getOrderPaymentSummary({} as never, "store-1", "ord-1");
    expect(summary).not.toBeNull();
    expect(summary).toMatchObject({
      paymentId: "pay-1",
      provider: "DEMO",
      status: "CAPTURED",
      amount: 11_800,
      capturedAmount: 11_800,
      refundedAmount: 0,
      currency: "INR",
      isDemo: true,
    });
    expect(summary!.attempts).toHaveLength(1);
    expect(summary!.attempts[0]!.isDemo).toBe(true);
  });

  it("dispatches store_id=NULL organization subscription invoices via NotificationDispatchJob and enriches order payment status", async () => {
    const emailService = new EmailService({ mode: "test" });

    const rows: NotificationOutboxRow[] = [
      {
        id: "notif-sub-1",
        store_id: null,
        organization_id: "org-1",
        notification_type: "SUBSCRIPTION_INVOICE",
        recipient_email: "billing@org.test",
        reference_type: "subscription_invoice",
        reference_id: "sub-inv-1",
        idempotency_key: "sub_inv:sub-inv-1",
        payload: {
          organizationId: "org-1",
          organizationName: "Acme Org",
          invoiceNumber: "SUB/2627/000010",
          planName: "Scale",
          billingCycle: "MONTHLY",
          currency: "INR",
          subtotalAmount: 499_900,
          taxAmount: 89_982,
          totalAmount: 589_882,
          status: "PAID",
          paymentProvider: "DEMO",
          isDemo: true,
        },
        status: "PROCESSING",
        attempts: 0,
        max_attempts: 5,
        last_attempt_at: null,
        next_retry_at: null,
        error_message: null,
        provider_message_id: null,
        error_category: null,
        created_at: new Date(),
        updated_at: new Date(),
        processed_at: null,
      },
      {
        id: "notif-ord-cod-1",
        store_id: "store-1",
        organization_id: null,
        notification_type: "ORDER_CONFIRMATION",
        recipient_email: "shopper@example.com",
        reference_type: "order",
        reference_id: "ord-cod-1",
        idempotency_key: "order_confirmed:ord-cod-1",
        payload: {
          storeName: "Test Store",
          storeSlug: "test-store",
          orderId: "ord-cod-1",
          orderNumber: "ORD-COD-1",
          currency: "INR",
          subtotal: 50_000,
          shippingTotal: 0,
          taxTotal: 0,
          grandTotal: 50_000,
          items: [{ name: "Watch", quantity: 1, unitPrice: 50_000, lineTotal: 50_000 }],
        },
        status: "PROCESSING",
        attempts: 0,
        max_attempts: 5,
        last_attempt_at: null,
        next_retry_at: null,
        error_message: null,
        provider_message_id: null,
        error_category: null,
        created_at: new Date(),
        updated_at: new Date(),
        processed_at: null,
      },
    ];

    const outboxRepo = {
      claimPending: vi.fn().mockResolvedValue(rows),
      markSent: vi.fn().mockResolvedValue(undefined),
      recordAttemptFailure: vi.fn().mockResolvedValue(undefined),
    };

    const fakeDb = {
      query: vi.fn().mockImplementation(async (sql: string) => {
        if (sql.includes("FROM stores s")) {
          return { rows: [{ name: "Test Store", support_email: "support@test.store", contact_email: null }] };
        }
        if (sql.includes("FROM orders o")) {
          return {
            rows: [
              {
                payment_status: "PENDING",
                payment_provider: "COD",
                is_demo: false,
                invoice_number: null,
                document_type: null,
              },
            ],
          };
        }
        return { rows: [] };
      }),
    } as unknown as Database;

    const job = new NotificationDispatchJob(emailService, outboxRepo as never);
    const result = await job.run(fakeDb);

    expect(result.success).toBe(true);
    expect(result.sentCount).toBe(2);
    expect(outboxRepo.markSent).toHaveBeenCalledTimes(2);

    const captured = emailService.getCapturedEmails();
    expect(captured).toHaveLength(2);
    expect(captured[0]!.templateName).toBe("subscription_invoice");
    expect(captured[0]!.attachments?.[0]?.filename).toBe("Subscription-Invoice-SUB-2627-000010.pdf");
    expect(captured[1]!.templateName).toBe("order_confirmation");
    expect(captured[1]!.html).toContain("Pending (Cash on Delivery)");
  });
});
