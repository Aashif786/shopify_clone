import { getPlatformBillingConfig } from "@calcart/config";
import { generateUuidV7, type Database, type DatabaseClient } from "@calcart/db";
import {
  DemoPaymentProvider,
  RazorpayPaymentProvider,
  isDemoPaymentEnabled,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "@calcart/payments";
import type {
  BillingWebhookResult,
  CreateBillingCheckoutResult,
  PlatformInvoiceDTO,
  PlatformPaymentTransactionDTO,
  PlatformPlanDTO,
  PlatformSubscriptionDTO,
  VerifyBillingCheckoutResult,
} from "../domain/types.js";
import {
  BillingPaymentError,
  BillingValidationError,
  DemoPaymentNotAllowedError,
  PlanNotFoundError,
} from "../domain/errors.js";
import {
  validateCreateBillingCheckoutInput,
  validateVerifyBillingCheckoutInput,
} from "../domain/validation.js";
import { SubscriptionRepository } from "../infrastructure/subscription-repository.js";
import { PlatformInvoiceService } from "./platform-invoice-service.js";

function computePeriodBounds(
  interval: "MONTHLY" | "YEARLY",
  plan: PlatformPlanDTO,
  now: Date,
): { start: Date; end: Date; graceEnd: Date } {
  const start = new Date(now.getTime());
  const end = new Date(now.getTime());
  if (interval === "YEARLY") {
    end.setUTCFullYear(end.getUTCFullYear() + 1);
  } else {
    end.setUTCMonth(end.getUTCMonth() + 1);
  }
  const graceEnd = new Date(end.getTime());
  graceEnd.setUTCDate(graceEnd.getUTCDate() + Math.max(0, plan.gracePeriodDays));
  return { start, end, graceEnd };
}

function resolvePlanAmountCents(
  plan: PlatformPlanDTO,
  interval: "MONTHLY" | "YEARLY",
): number {
  if (interval === "YEARLY") {
    return plan.annualPriceCents !== null
      ? plan.annualPriceCents
      : plan.monthlyPriceCents * 12;
  }
  return plan.monthlyPriceCents;
}

export interface BillingRazorpayProviderLike {
  createOrder(input: {
    paymentId: string;
    attemptId: string;
    storeId: string;
    amount: number;
    currency: string;
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<{ providerOrderId: string }>;
}

export interface BillingCheckoutServiceOptions {
  repo?: SubscriptionRepository;
  invoiceService?: PlatformInvoiceService;
  razorpayProviderFactory?: (cfg: {
    keyId: string;
    keySecret: string;
  }) => BillingRazorpayProviderLike;
}

export class BillingCheckoutService {
  private readonly repo: SubscriptionRepository;
  private readonly invoiceService: PlatformInvoiceService;
  private readonly razorpayProviderFactory: (cfg: {
    keyId: string;
    keySecret: string;
  }) => BillingRazorpayProviderLike;

  constructor(options?: BillingCheckoutServiceOptions) {
    this.repo = options?.repo ?? new SubscriptionRepository();
    this.invoiceService = options?.invoiceService ?? new PlatformInvoiceService(this.repo);
    this.razorpayProviderFactory =
      options?.razorpayProviderFactory ??
      ((cfg) => new RazorpayPaymentProvider({ keyId: cfg.keyId, keySecret: cfg.keySecret }));
  }

  async createCheckout(
    db: Database,
    rawInput: unknown,
    organizationId: string,
  ): Promise<CreateBillingCheckoutResult> {
    const input = validateCreateBillingCheckoutInput(rawInput, organizationId);

    const plan = await this.repo.findPlanById(db, input.planId);
    if (!plan || plan.status !== "ACTIVE") {
      throw new PlanNotFoundError(input.planId);
    }

    let storeName: string | null = null;
    if (plan.billingScope === "STORE") {
      if (!input.storeId) {
        throw new BillingValidationError(
          "storeId is required when purchasing a store-scoped subscription plan",
          { field: "storeId" },
        );
      }
      const storeCtx = await this.repo.findStoreAndOrg(db, input.storeId);
      if (!storeCtx || storeCtx.organizationId !== organizationId) {
        throw new BillingValidationError("Store does not belong to this organization", {
          field: "storeId",
        });
      }
      storeName = storeCtx.storeName;
    } else if (input.storeId) {
      throw new BillingValidationError(
        "storeId must not be specified for an organization-scoped subscription plan",
        { field: "storeId" },
      );
    }

    const existing = await this.repo.findPaymentByIdempotencyKey(
      db,
      organizationId,
      input.idempotencyKey,
    );
    if (existing) {
      return this.buildExistingCheckoutResult(db, existing, plan);
    }

    const amountCents = resolvePlanAmountCents(plan, input.billingInterval);
    if (amountCents <= 0) {
      throw new BillingValidationError(
        "Selected plan does not have a billable price configured",
      );
    }

    if (input.provider === "DEMO") {
      if (!isDemoPaymentEnabled()) {
        throw new DemoPaymentNotAllowedError();
      }
      return this.executeDemoCheckout(db, {
        organizationId,
        storeId: input.storeId ?? null,
        storeName,
        plan,
        billingInterval: input.billingInterval,
        amountCents,
        demoScenario: input.demoScenario ?? "SUCCESS",
        idempotencyKey: input.idempotencyKey,
        buyerEmail: input.buyerEmail ?? null,
        buyerName: input.buyerName ?? null,
      });
    }

    // Platform Razorpay checkout (uses PLATFORM_RAZORPAY_* credentials, never merchant store gateways)
    const config = getPlatformBillingConfig();
    if (!config.razorpayKeyId || !config.razorpayKeySecret) {
      throw new BillingPaymentError(
        "Platform Razorpay billing credentials are not configured.",
        503,
      );
    }

    const txId = generateUuidV7();
    const provider = this.razorpayProviderFactory({
      keyId: config.razorpayKeyId,
      keySecret: config.razorpayKeySecret,
    });
    const order = await provider.createOrder({
      paymentId: txId,
      attemptId: txId,
      storeId: input.storeId ?? organizationId,
      amount: amountCents,
      currency: plan.currency,
      receipt: `sub_${txId.replace(/-/g, "").slice(0, 32)}`,
      notes: {
        organizationId,
        storeId: input.storeId ?? "",
        planId: plan.id,
        planCode: plan.code,
        scope: plan.billingScope,
        billingInterval: input.billingInterval,
        transactionId: txId,
      },
    });

    const orgContact = await this.repo.findOrganizationBillingContact(db, organizationId);

    const txRecord = await db.withTransaction(async (client) => {
      const raceExisting = await this.repo.findPaymentByIdempotencyKey(
        client,
        organizationId,
        input.idempotencyKey,
      );
      if (raceExisting) {
        return raceExisting;
      }

      return this.repo.createPaymentTransaction(client, {
        id: txId,
        organizationId,
        storeId: input.storeId ?? null,
        planId: plan.id,
        scope: plan.billingScope,
        billingInterval: input.billingInterval,
        amountCents,
        currency: plan.currency,
        status: "CREATED",
        provider: "RAZORPAY",
        providerOrderId: order.providerOrderId,
        idempotencyKey: input.idempotencyKey,
        isDemo: false,
        metadata: {
          planCode: plan.code,
          planName: plan.name,
          storeName,
          buyerEmail: input.buyerEmail || orgContact?.ownerEmail || null,
          buyerName: input.buyerName || orgContact?.organizationName || null,
        },
      });
    });

    if (txRecord.status === "CAPTURED") {
      return this.buildExistingCheckoutResult(db, txRecord, plan);
    }

    return {
      transaction: txRecord,
      subscription: null,
      invoice: null,
      requiresClientCheckout: true,
      razorpay: {
        keyId: config.razorpayKeyId,
        orderId: txRecord.providerOrderId!,
        amountCents: txRecord.amountCents,
        currency: txRecord.currency,
        name: "CALCart Platform Billing",
        description: `${plan.name} (${input.billingInterval})`,
        prefillEmail: input.buyerEmail || orgContact?.ownerEmail || null,
      },
    };
  }

  async verifyCheckout(
    db: Database,
    rawInput: unknown,
    organizationId: string,
  ): Promise<VerifyBillingCheckoutResult> {
    const input = validateVerifyBillingCheckoutInput(rawInput, organizationId);
    const config = getPlatformBillingConfig();

    return db.withTransaction(async (client) => {
      const txRow = await this.repo.findPaymentById(client, input.transactionId, true);
      if (!txRow || txRow.organizationId !== organizationId) {
        throw new BillingPaymentError("Billing payment transaction not found", 404);
      }

      if (txRow.status === "CAPTURED" && txRow.subscriptionId) {
        const sub = await this.repo.findSubscriptionById(client, txRow.subscriptionId);
        const inv = await this.repo.findInvoiceByPaymentTransactionId(client, txRow.id);
        if (sub) {
          return { transaction: txRow, subscription: sub, invoice: inv };
        }
      }

      if (txRow.provider === "DEMO") {
        if (!isDemoPaymentEnabled()) {
          throw new DemoPaymentNotAllowedError();
        }
        return this.finalizeCapturedPayment(client, {
          txRow,
          providerPaymentId: txRow.providerPaymentId ?? `demo_pay_${txRow.id.slice(0, 12)}`,
          providerSignature: txRow.providerSignature ?? null,
        });
      }

      if (!config.razorpayKeySecret) {
        throw new BillingPaymentError(
          "Platform Razorpay key secret is not configured",
          503,
        );
      }

      if (
        !input.providerOrderId ||
        !input.providerPaymentId ||
        !input.providerSignature
      ) {
        throw new BillingValidationError(
          "providerOrderId, providerPaymentId, and providerSignature are required to verify Razorpay billing checkout",
        );
      }

      if (txRow.providerOrderId && txRow.providerOrderId !== input.providerOrderId) {
        throw new BillingPaymentError("Razorpay order ID mismatch", 400);
      }

      const valid = verifyRazorpayPaymentSignature({
        orderId: input.providerOrderId,
        paymentId: input.providerPaymentId,
        signature: input.providerSignature,
        keySecret: config.razorpayKeySecret,
      });
      if (!valid) {
        throw new BillingPaymentError("Invalid Razorpay payment signature", 400);
      }

      return this.finalizeCapturedPayment(client, {
        txRow,
        providerPaymentId: input.providerPaymentId,
        providerSignature: input.providerSignature,
      });
    });
  }

  async handleRazorpayWebhook(
    db: Database,
    input: { rawBody: string | Buffer; signature: string },
  ): Promise<BillingWebhookResult> {
    const config = getPlatformBillingConfig();
    if (!config.razorpayWebhookSecret) {
      throw new BillingPaymentError(
        "Platform Razorpay webhook secret is not configured",
        503,
      );
    }

    const isValidSig = verifyRazorpayWebhookSignature({
      rawBody: input.rawBody,
      signature: input.signature,
      webhookSecret: config.razorpayWebhookSecret,
    });
    if (!isValidSig) {
      throw new BillingPaymentError("Invalid platform billing webhook signature", 401);
    }

    let payload: Record<string, unknown>;
    try {
      const bodyStr = Buffer.isBuffer(input.rawBody)
        ? input.rawBody.toString("utf8")
        : input.rawBody;
      payload = JSON.parse(bodyStr) as Record<string, unknown>;
    } catch {
      throw new BillingValidationError("Malformed webhook JSON payload");
    }

    const eventType = typeof payload.event === "string" ? payload.event : "unknown";
    const eventPayload = (payload.payload ?? {}) as Record<string, unknown>;
    const paymentEntity = ((eventPayload.payment as Record<string, unknown> | undefined)?.entity ??
      {}) as Record<string, unknown>;
    const orderEntity = ((eventPayload.order as Record<string, unknown> | undefined)?.entity ??
      {}) as Record<string, unknown>;

    const providerOrderId =
      (typeof paymentEntity.order_id === "string" ? paymentEntity.order_id : null) ??
      (typeof orderEntity.id === "string" ? orderEntity.id : null);
    const providerPaymentId =
      typeof paymentEntity.id === "string" ? paymentEntity.id : null;

    if (!providerOrderId) {
      return { handled: false, eventType, reason: "missing_order_id" };
    }

    if (eventType === "payment.captured" || eventType === "order.paid") {
      return db.withTransaction(async (client) => {
        const txRow = await this.repo.findPaymentByProviderOrderId(
          client,
          providerOrderId,
          true,
        );
        if (!txRow) {
          return { handled: false, eventType, reason: "transaction_not_found" };
        }
        if (txRow.isDemo) {
          return {
            handled: false,
            eventType,
            transactionId: txRow.id,
            reason: "demo_transaction_ignored_on_webhook",
          };
        }

        const entityAmount =
          typeof paymentEntity.amount === "number"
            ? paymentEntity.amount
            : typeof orderEntity.amount === "number"
              ? orderEntity.amount
              : null;
        if (entityAmount !== null && entityAmount !== txRow.amountCents) {
          await this.repo.updatePaymentTransaction(client, txRow.id, {
            status: "REQUIRES_RECONCILIATION",
            failureReason: `Webhook amount mismatch: expected ${txRow.amountCents}, got ${entityAmount}`,
          });
          return {
            handled: true,
            eventType,
            transactionId: txRow.id,
            reason: "amount_mismatch",
          };
        }

        const finalized = await this.finalizeCapturedPayment(client, {
          txRow,
          providerPaymentId: providerPaymentId ?? txRow.providerPaymentId ?? `rzp_wh_${txRow.id}`,
          providerSignature: txRow.providerSignature,
        });

        return {
          handled: true,
          eventType,
          transactionId: finalized.transaction.id,
          subscriptionId: finalized.subscription.id,
          invoiceId: finalized.invoice?.id,
        };
      });
    }

    if (eventType === "payment.failed") {
      return db.withTransaction(async (client) => {
        const txRow = await this.repo.findPaymentByProviderOrderId(
          client,
          providerOrderId,
          true,
        );
        if (!txRow) {
          return { handled: false, eventType, reason: "transaction_not_found" };
        }
        if (txRow.status === "CREATED" || txRow.status === "PENDING") {
          const reason =
            typeof paymentEntity.error_description === "string"
              ? paymentEntity.error_description
              : "Payment failed";
          await this.repo.updatePaymentTransaction(client, txRow.id, {
            status: "FAILED",
            providerPaymentId: providerPaymentId ?? txRow.providerPaymentId,
            failureReason: reason,
          });
        }
        return {
          handled: true,
          eventType,
          transactionId: txRow.id,
        };
      });
    }

    return { handled: false, eventType, reason: "ignored_event" };
  }

  private async executeDemoCheckout(
    db: Database,
    params: {
      organizationId: string;
      storeId: string | null;
      storeName: string | null;
      plan: PlatformPlanDTO;
      billingInterval: "MONTHLY" | "YEARLY";
      amountCents: number;
      demoScenario: "SUCCESS" | "FAIL" | "CANCEL";
      idempotencyKey: string;
      buyerEmail: string | null;
      buyerName: string | null;
    },
  ): Promise<CreateBillingCheckoutResult> {
    const demoProvider = new DemoPaymentProvider();
    const txId = generateUuidV7();
    const order = await demoProvider.createOrder({
      paymentId: txId,
      attemptId: txId,
      storeId: params.storeId ?? params.organizationId,
      amount: params.amountCents,
      currency: params.plan.currency,
      receipt: `demosub_${txId.slice(0, 28)}`,
    });
    const sim = demoProvider.simulateScenarioPayment({
      providerOrderId: order.providerOrderId,
      amount: params.amountCents,
      currency: params.plan.currency,
      scenario: params.demoScenario,
    });

    const orgContact = await this.repo.findOrganizationBillingContact(
      db,
      params.organizationId,
    );

    const finalized = await db.withTransaction<{
      transaction: PlatformPaymentTransactionDTO;
      subscription: PlatformSubscriptionDTO | null;
      invoice: PlatformInvoiceDTO | null;
    }>(async (client) => {
      const existing = await this.repo.findPaymentByIdempotencyKey(
        client,
        params.organizationId,
        params.idempotencyKey,
      );
      if (existing && existing.status === "CAPTURED" && existing.subscriptionId) {
        const sub = (await this.repo.findSubscriptionById(client, existing.subscriptionId))!;
        const inv = await this.repo.findInvoiceByPaymentTransactionId(client, existing.id);
        return { transaction: existing, subscription: sub, invoice: inv };
      }
      if (
        existing &&
        (existing.status === "FAILED" || existing.status === "CANCELLED")
      ) {
        return { transaction: existing, subscription: null, invoice: null };
      }

      const txRow =
        existing ??
        (await this.repo.createPaymentTransaction(client, {
          id: txId,
          organizationId: params.organizationId,
          storeId: params.storeId,
          planId: params.plan.id,
          scope: params.plan.billingScope,
          billingInterval: params.billingInterval,
          amountCents: params.amountCents,
          currency: params.plan.currency,
          status: "PENDING",
          provider: "DEMO",
          providerOrderId: order.providerOrderId,
          idempotencyKey: params.idempotencyKey,
          isDemo: true,
          metadata: {
            planCode: params.plan.code,
            planName: params.plan.name,
            storeName: params.storeName,
            demoScenario: params.demoScenario,
            buyerEmail: params.buyerEmail || orgContact?.ownerEmail || null,
            buyerName: params.buyerName || orgContact?.organizationName || null,
          },
        }));

      if (!sim.result.captured) {
        const failedStatus = params.demoScenario === "CANCEL" ? "CANCELLED" : "FAILED";
        const updatedTx =
          (await this.repo.updatePaymentTransaction(client, txRow.id, {
            status: failedStatus,
            providerPaymentId: sim.providerPaymentId,
            providerSignature: sim.signature,
            failureReason:
              sim.result.errorMessage ??
              "Simulated demo payment did not capture.",
            metadata: {
              demoScenario: params.demoScenario,
              failureCode: sim.result.errorCode,
            },
          })) ?? txRow;
        return {
          transaction: updatedTx,
          subscription: null,
          invoice: null,
        };
      }

      return this.finalizeCapturedPayment(client, {
        txRow,
        providerPaymentId: sim.providerPaymentId,
        providerSignature: sim.signature,
      });
    });

    return {
      transaction: finalized.transaction,
      subscription: finalized.subscription,
      invoice: finalized.invoice,
      requiresClientCheckout: false,
    };
  }

  private async buildExistingCheckoutResult(
    db: Database,
    existing: PlatformPaymentTransactionDTO,
    plan: PlatformPlanDTO,
  ): Promise<CreateBillingCheckoutResult> {
    if (existing.status === "CAPTURED" && existing.subscriptionId) {
      const sub = await this.repo.findSubscriptionById(db, existing.subscriptionId);
      const inv = await this.repo.findInvoiceByPaymentTransactionId(db, existing.id);
      return {
        transaction: existing,
        subscription: sub,
        invoice: inv,
        requiresClientCheckout: false,
      };
    }

    const config = getPlatformBillingConfig();
    if (
      existing.provider === "RAZORPAY" &&
      existing.providerOrderId &&
      config.razorpayKeyId &&
      existing.status !== "FAILED" &&
      existing.status !== "CANCELLED"
    ) {
      return {
        transaction: existing,
        subscription: null,
        invoice: null,
        requiresClientCheckout: true,
        razorpay: {
          keyId: config.razorpayKeyId,
          orderId: existing.providerOrderId,
          amountCents: existing.amountCents,
          currency: existing.currency,
          name: "CALCart Platform Billing",
          description: `${plan.name} (${existing.billingInterval})`,
          prefillEmail:
            typeof existing.metadata.buyerEmail === "string"
              ? existing.metadata.buyerEmail
              : null,
        },
      };
    }

    return {
      transaction: existing,
      subscription: null,
      invoice: null,
      requiresClientCheckout:
        existing.status === "CREATED" ||
        existing.status === "PENDING" ||
        existing.status === "REQUIRES_RECONCILIATION",
    };
  }

  private async finalizeCapturedPayment(
    client: DatabaseClient,
    params: {
      txRow: PlatformPaymentTransactionDTO;
      providerPaymentId: string;
      providerSignature: string | null;
    },
  ): Promise<VerifyBillingCheckoutResult> {
    if (params.txRow.status === "CAPTURED" && params.txRow.subscriptionId) {
      const sub = await this.repo.findSubscriptionById(client, params.txRow.subscriptionId);
      const inv = await this.repo.findInvoiceByPaymentTransactionId(client, params.txRow.id);
      if (sub) {
        return { transaction: params.txRow, subscription: sub, invoice: inv };
      }
    }

    const plan = await this.repo.findPlanById(client, params.txRow.planId);
    if (!plan) {
      throw new PlanNotFoundError(params.txRow.planId);
    }

    await this.repo.lockOrganization(client, params.txRow.organizationId);

    const now = new Date();
    const interval = params.txRow.billingInterval === "YEARLY" ? "YEARLY" : "MONTHLY";
    const { start, end, graceEnd } = computePeriodBounds(interval, plan, now);

    const subscription = await this.repo.upsertActiveSubscription(client, {
      organizationId: params.txRow.organizationId,
      storeId: params.txRow.storeId,
      planId: plan.id,
      scope: params.txRow.scope,
      status: "ACTIVE",
      billingInterval: interval,
      source: params.txRow.isDemo ? "DEMO" : "BILLING",
      isDemo: params.txRow.isDemo,
      currentPeriodStart: start,
      currentPeriodEnd: end,
      gracePeriodEndsAt: graceEnd,
      lastPaymentTransactionId: params.txRow.id,
      metadata: {
        lastProvider: params.txRow.provider,
        lastPaymentId: params.providerPaymentId,
      },
    });

    const updatedTx = (await this.repo.updatePaymentTransaction(client, params.txRow.id, {
      status: "CAPTURED",
      subscriptionId: subscription.id,
      providerPaymentId: params.providerPaymentId,
      providerSignature: params.providerSignature,
    }))!;

    const invoice: PlatformInvoiceDTO = await this.invoiceService.issueForPayment(client, {
      transaction: updatedTx,
      subscription,
      plan,
      storeName:
        typeof updatedTx.metadata.storeName === "string"
          ? updatedTx.metadata.storeName
          : null,
      buyerEmail:
        typeof updatedTx.metadata.buyerEmail === "string"
          ? updatedTx.metadata.buyerEmail
          : null,
      buyerName:
        typeof updatedTx.metadata.buyerName === "string"
          ? updatedTx.metadata.buyerName
          : null,
    });

    return {
      transaction: updatedTx,
      subscription,
      invoice,
    };
  }
}
