import {
  type Database,
  type DatabaseClient,
  PaymentAttemptRepository,
  PaymentRepository,
} from "@calcart/db";
import {
  CrossStorePaymentAccessError,
  InvalidPaymentStateTransitionError,
  PaymentAmountMismatchError,
  PaymentAttemptNotFoundError,
  PaymentCurrencyMismatchError,
  PaymentNotFoundError,
  PaymentValidationError,
} from "../domain/payment-errors.js";
import { Payment } from "../domain/payment.js";
import { PaymentAttempt } from "../domain/payment-attempt.js";
import type { PaymentProvider } from "../providers/payment-provider.js";
import {
  DemoPaymentProvider,
  type DemoPaymentScenario,
} from "../providers/demo-provider.js";
import { RazorpayApiError, RazorpayTimeoutError } from "../providers/razorpay-types.js";
import { OrderService, type OrderDTO } from "@calcart/orders";
import {
  toPaymentAttemptDTO,
  toPaymentDTO,
  type PaymentAttemptDTO,
  type PaymentDTO,
} from "./dtos.js";
import type {
  DemoSessionDTO,
  RazorpayOrderDTO,
  VerifyRazorpayCallbackInput,
} from "../dto/razorpay-dto.js";
import {
  assertDemoPaymentEnabled,
  isMockPaymentTransportEnabled,
} from "./payment-environment.js";
import { runInTransaction } from "./payment-service.js";
import { PaymentOrderIntegration } from "./payment-order-integration.js";

export interface ProcessedPaymentCallbackResult {
  payment: PaymentDTO;
  attempt: PaymentAttemptDTO;
  requiresReconciliation?: boolean;
}

export interface VerifyDemoPaymentCallbackInput {
  storeId: string;
  checkoutId?: string;
  paymentId: string;
  attemptId: string;
  demoOrderId: string;
  demoToken: string;
  scenario: DemoPaymentScenario;
}

export class ProviderPaymentService {
  constructor(
    private readonly provider: PaymentProvider,
    private readonly paymentRepo: PaymentRepository = new PaymentRepository(),
    private readonly attemptRepo: PaymentAttemptRepository = new PaymentAttemptRepository(),
    private readonly orderIntegration: PaymentOrderIntegration = new PaymentOrderIntegration(),
    private readonly orderService: OrderService = new OrderService(),
  ) {}

  private getClientKey(): string {
    return this.provider.getClientKey?.() ?? "";
  }

  private assertProviderAlignment(paymentProvider: string, paymentIsDemo?: boolean): boolean {
    const isPaymentDemo = Boolean(
      paymentIsDemo || paymentProvider.trim().toUpperCase() === "DEMO",
    );
    const isProviderDemo = Boolean(
      this.provider.isDemo || this.provider.name.trim().toUpperCase() === "DEMO",
    );
    if (isPaymentDemo !== isProviderDemo) {
      throw new PaymentValidationError(
        `Provider mismatch: payment uses '${paymentProvider}', which is incompatible with '${this.provider.name}'`,
      );
    }
    if (isProviderDemo) {
      assertDemoPaymentEnabled();
    }
    return isProviderDemo;
  }

  private async issueAndPersistDemoSession(
    clientOrDb: Database | DatabaseClient,
    storeId: string,
    paymentId: string,
    attemptId: string,
    providerOrderId: string,
    amount: number,
    currency: string,
    nextStatus?: "PENDING",
  ): Promise<DemoSessionDTO> {
    if (!(this.provider instanceof DemoPaymentProvider)) {
      throw new PaymentValidationError("Demo session requested on non-demo provider");
    }
    const { demoToken, demoTokenHash } = this.provider.issueSessionChallenge({
      paymentId,
      attemptId,
      providerOrderId,
      amount,
      currency,
    });
    await runInTransaction(clientOrDb, async (tx) => {
      await this.attemptRepo.updateStatus(
        tx,
        storeId,
        attemptId,
        nextStatus ?? "PENDING",
        {
          providerOrderId,
          metadata: { isDemo: true, simulated: true, demoTokenHash },
        },
      );
      if (nextStatus === "PENDING") {
        const currentPayment = await this.paymentRepo.findById(tx, storeId, paymentId);
        if (currentPayment?.status === "CREATED") {
          await this.paymentRepo.updateStatus(tx, storeId, paymentId, "PENDING");
        }
      }
    });
    return {
      providerOrderId,
      demoToken,
      amount,
      currency,
      paymentId,
      attemptId,
    };
  }

  async createProviderOrder(
    clientOrDb: Database | DatabaseClient,
    storeId: string,
    paymentId: string,
    attemptId: string,
  ): Promise<RazorpayOrderDTO> {
    // 1. Load payment and attempt
    const paymentRow = await this.paymentRepo.findById(clientOrDb, storeId, paymentId);
    if (!paymentRow) {
      const anyStore = await clientOrDb.query<{ store_id: string }>(
        `SELECT store_id FROM payments WHERE id = $1`,
        [paymentId],
      );
      if (anyStore.rows.length > 0 && anyStore.rows[0]?.store_id !== storeId) {
        throw new CrossStorePaymentAccessError(
          `Payment '${paymentId}' does not belong to store '${storeId}'`,
        );
      }
      throw new PaymentNotFoundError(`Payment '${paymentId}' not found in store '${storeId}'`);
    }

    const attemptRow = await this.attemptRepo.findById(clientOrDb, storeId, attemptId);
    if (!attemptRow || attemptRow.payment_id !== paymentId) {
      throw new PaymentAttemptNotFoundError(
        `Payment attempt '${attemptId}' not found for payment '${paymentId}' in store '${storeId}'`,
      );
    }

    const isDemoProvider = this.assertProviderAlignment(
      paymentRow.provider,
      paymentRow.is_demo,
    );

    if (
      paymentRow.status === "FAILED" ||
      paymentRow.status === "CANCELLED" ||
      paymentRow.status === "CAPTURED" ||
      paymentRow.status === "REFUNDED"
    ) {
      throw new InvalidPaymentStateTransitionError(
        paymentRow.status,
        "PENDING",
        { reason: `Cannot create provider order for payment in '${paymentRow.status}' status` },
      );
    }

    if (
      attemptRow.status === "FAILED" ||
      attemptRow.status === "CANCELLED" ||
      attemptRow.status === "CAPTURED"
    ) {
      throw new InvalidPaymentStateTransitionError(
        attemptRow.status,
        "PENDING",
        { reason: `Cannot create provider order for attempt in '${attemptRow.status}' status` },
      );
    }

    // Idempotent return if provider order was already created
    // Ignore legacy/cached mock order IDs when not running in automated mock/test mode
    const isMockPermitted = isMockPaymentTransportEnabled();
    const isMockOrder = attemptRow.provider_order_id?.toLowerCase().startsWith("order_mock_");

    if (isDemoProvider && attemptRow.provider_order_id) {
      const demoSession = await this.issueAndPersistDemoSession(
        clientOrDb,
        storeId,
        paymentId,
        attemptId,
        attemptRow.provider_order_id,
        Number(attemptRow.amount),
        attemptRow.currency,
        "PENDING",
      );
      return {
        providerOrderId: attemptRow.provider_order_id,
        amount: Number(attemptRow.amount),
        currency: attemptRow.currency,
        razorpayKeyId: this.getClientKey(),
        paymentId,
        attemptId,
        provider: "DEMO",
        isDemo: true,
        demoSession,
      };
    }

    if (attemptRow.provider_order_id && (!isMockOrder || isMockPermitted)) {
      if (!isMockOrder && this.provider.getOrder) {
        try {
          const remoteOrder = await this.provider.getOrder(attemptRow.provider_order_id);
          if (remoteOrder.status === "paid") {
            const recon = await this.reconcilePaymentWithGateway(clientOrDb, storeId, paymentId);
            return {
              providerOrderId: attemptRow.provider_order_id,
              amount: Number(attemptRow.amount),
              currency: attemptRow.currency,
              razorpayKeyId: this.getClientKey(),
              paymentId,
              attemptId,
              provider: paymentRow.provider,
              isDemo: false,
              alreadyCaptured: recon.payment.status === "CAPTURED",
              orderId: recon.order?.id,
            };
          }
          return {
            providerOrderId: attemptRow.provider_order_id,
            amount: Number(attemptRow.amount),
            currency: attemptRow.currency,
            razorpayKeyId: this.getClientKey(),
            paymentId,
            attemptId,
            provider: paymentRow.provider,
            isDemo: false,
          };
        } catch (err) {
          if (
            err instanceof RazorpayApiError &&
            (err.statusCode === 400 || err.statusCode === 404 || err.statusCode === 401)
          ) {
            // Invalidate stale attempt under old key and create fresh attempt under active key
            await runInTransaction(clientOrDb, async (tx) => {
              await this.attemptRepo.updateStatus(tx, storeId, attemptId, "FAILED", {
                failureCode: "INVALID_GATEWAY_ORDER",
                failureMessage: "Previous gateway order is not recognized by active gateway credentials",
              });
            });
            const nextAttemptNum = (attemptRow.attempt_number ?? 1) + 1;
            const newAttempt = PaymentAttempt.create({
              paymentId,
              storeId,
              attemptNumber: nextAttemptNum,
              amount: Number(paymentRow.amount),
              currency: paymentRow.currency,
              provider: paymentRow.provider || this.provider.name,
            });
            const newAttemptRow = await this.attemptRepo.create(clientOrDb, {
              id: newAttempt.id,
              paymentId: newAttempt.paymentId,
              storeId: newAttempt.storeId,
              attemptNumber: newAttempt.attemptNumber,
              amount: newAttempt.amount,
              currency: newAttempt.currency,
              provider: newAttempt.provider,
              status: newAttempt.status,
            });
            attemptId = newAttemptRow.id;
          } else {
            return {
              providerOrderId: attemptRow.provider_order_id,
              amount: Number(attemptRow.amount),
              currency: attemptRow.currency,
              razorpayKeyId: this.getClientKey(),
              paymentId,
              attemptId,
              provider: paymentRow.provider,
              isDemo: false,
            };
          }
        }
      } else {
        return {
          providerOrderId: attemptRow.provider_order_id,
          amount: Number(attemptRow.amount),
          currency: attemptRow.currency,
          razorpayKeyId: this.getClientKey(),
          paymentId,
          attemptId,
          provider: paymentRow.provider,
          isDemo: false,
        };
      }
    }

    // Check if provider order was already created on the gateway (e.g. after ambiguous network timeout)
    if (attemptRow.status === "REQUIRES_RECONCILIATION" && this.provider.findOrderByReceipt) {
      const recoveredOrder = await this.provider.findOrderByReceipt(attemptId);
      if (recoveredOrder) {
        await runInTransaction(clientOrDb, async (tx) => {
          await this.attemptRepo.updateStatus(tx, storeId, attemptId, "PENDING", {
            providerOrderId: recoveredOrder.providerOrderId,
          });
          if (paymentRow.status === "CREATED") {
            await this.paymentRepo.updateStatus(tx, storeId, paymentId, "PENDING");
          }
        });

        return {
          providerOrderId: recoveredOrder.providerOrderId,
          amount: recoveredOrder.amount,
          currency: recoveredOrder.currency,
          razorpayKeyId: this.getClientKey(),
          paymentId,
          attemptId,
          provider: paymentRow.provider,
          isDemo: false,
        };
      }
    }

    // 2. Call Provider API outside database transaction
    let orderResult;
    try {
      orderResult = await this.provider.createOrder({
        paymentId,
        attemptId,
        storeId,
        amount: Number(attemptRow.amount),
        currency: attemptRow.currency,
        receipt: attemptId,
        notes: {
          store_id: storeId,
          payment_id: paymentId,
          attempt_id: attemptId,
        },
      });
    } catch (error) {
      if (error instanceof RazorpayTimeoutError) {
        // Do NOT fail the payment on network timeout; mark attempt as uncertain
        await runInTransaction(clientOrDb, async (tx) => {
          await this.attemptRepo.updateStatus(tx, storeId, attemptId, "REQUIRES_RECONCILIATION");
        });
      }
      throw error;
    }

    if (isDemoProvider) {
      const demoSession = await this.issueAndPersistDemoSession(
        clientOrDb,
        storeId,
        paymentId,
        attemptId,
        orderResult.providerOrderId,
        orderResult.amount,
        orderResult.currency,
        "PENDING",
      );
      return {
        providerOrderId: orderResult.providerOrderId,
        amount: orderResult.amount,
        currency: orderResult.currency,
        razorpayKeyId: this.getClientKey(),
        paymentId,
        attemptId,
        provider: "DEMO",
        isDemo: true,
        demoSession,
      };
    }

    // 3. Persist provider order ID in database transaction
    await runInTransaction(clientOrDb, async (tx) => {
      await this.attemptRepo.updateStatus(tx, storeId, attemptId, "PENDING", {
        providerOrderId: orderResult.providerOrderId,
      });

      if (paymentRow.status === "CREATED") {
        await this.paymentRepo.updateStatus(tx, storeId, paymentId, "PENDING");
      }
    });

    return {
      providerOrderId: orderResult.providerOrderId,
      amount: orderResult.amount,
      currency: orderResult.currency,
      razorpayKeyId: this.getClientKey(),
      paymentId,
      attemptId,
      provider: paymentRow.provider,
      isDemo: false,
    };
  }

  async verifyAndProcessCallback(
    clientOrDb: Database | DatabaseClient,
    input: VerifyRazorpayCallbackInput,
  ): Promise<ProcessedPaymentCallbackResult> {
    if (!input) {
      throw new PaymentValidationError("Callback input is required");
    }
    if (!input.storeId || typeof input.storeId !== "string" || !input.storeId.trim()) {
      throw new PaymentValidationError("storeId is required");
    }
    if (!input.paymentId || typeof input.paymentId !== "string" || !input.paymentId.trim()) {
      throw new PaymentValidationError("paymentId is required");
    }
    if (!input.attemptId || typeof input.attemptId !== "string" || !input.attemptId.trim()) {
      throw new PaymentValidationError("attemptId is required");
    }
    if (!input.razorpayPaymentId || typeof input.razorpayPaymentId !== "string" || !input.razorpayPaymentId.trim()) {
      throw new PaymentValidationError("razorpayPaymentId is required");
    }
    if (!input.razorpayOrderId || typeof input.razorpayOrderId !== "string" || !input.razorpayOrderId.trim()) {
      throw new PaymentValidationError("razorpayOrderId is required");
    }
    if (!input.razorpaySignature || typeof input.razorpaySignature !== "string" || !input.razorpaySignature.trim()) {
      throw new PaymentValidationError("razorpaySignature is required");
    }

    // 1. Authoritative record and tenant validation
    const paymentRow = await this.paymentRepo.findById(clientOrDb, input.storeId, input.paymentId);
    if (!paymentRow) {
      const anyStore = await clientOrDb.query<{ store_id: string }>(
        `SELECT store_id FROM payments WHERE id = $1`,
        [input.paymentId],
      );
      if (anyStore.rows.length > 0 && anyStore.rows[0]?.store_id !== input.storeId) {
        throw new CrossStorePaymentAccessError(
          `Payment '${input.paymentId}' does not belong to store '${input.storeId}'`,
        );
      }
      throw new PaymentNotFoundError(
        `Payment '${input.paymentId}' not found in store '${input.storeId}'`,
      );
    }

    if (input.checkoutId && paymentRow.checkout_id !== input.checkoutId) {
      throw new PaymentValidationError(
        `Payment '${input.paymentId}' is associated with checkout '${paymentRow.checkout_id}', not '${input.checkoutId}'`,
      );
    }

    const isDemoProvider = this.assertProviderAlignment(
      paymentRow.provider,
      paymentRow.is_demo,
    );
    if (isDemoProvider) {
      throw new PaymentValidationError(
        "Demo payments must be verified through the Demo Payment verification workflow",
      );
    }

    const attemptRow = await this.attemptRepo.findById(clientOrDb, input.storeId, input.attemptId);
    if (!attemptRow || attemptRow.payment_id !== input.paymentId) {
      throw new PaymentAttemptNotFoundError(
        `Payment attempt '${input.attemptId}' not found for payment '${input.paymentId}'`,
      );
    }

    if (!attemptRow.provider_order_id) {
      throw new PaymentValidationError(
        `Payment attempt '${input.attemptId}' has no associated provider order ID`,
      );
    }

    // 2. Confirm callback order ID matches the persisted order ID originally returned to Razorpay Checkout
    // Reject immediately if the order ID differs or if an internal checkout ID was substituted
    if (input.razorpayOrderId.trim() !== attemptRow.provider_order_id.trim()) {
      throw new PaymentValidationError(
        `Callback order ID '${input.razorpayOrderId}' does not match attempt provider order ID '${attemptRow.provider_order_id}'`,
      );
    }

    // 3. Verify frontend HMAC signature against the authoritative persisted provider order ID
    const isSignatureValid = this.provider.verifyPaymentSignature({
      orderId: attemptRow.provider_order_id,
      paymentId: input.razorpayPaymentId.trim(),
      signature: input.razorpaySignature.trim(),
    });

    if (!isSignatureValid) {
      throw new PaymentValidationError("Invalid Razorpay payment callback signature");
    }

    // 3. Authoritative gateway status lookup outside database transaction
    let gatewayPayment;
    try {
      gatewayPayment = await this.provider.getPayment(input.razorpayPaymentId);
    } catch (error) {
      if (
        error instanceof RazorpayTimeoutError ||
        (error instanceof Error && (error.name === "AbortError" || error.message.includes("timed out")))
      ) {
        // Record payment attempt as REQUIRES_RECONCILIATION so payment signature & paymentId are not lost!
        await runInTransaction(clientOrDb, async (tx) => {
          await this.attemptRepo.updateStatus(tx, input.storeId, input.attemptId, "REQUIRES_RECONCILIATION", {
            providerPaymentId: input.razorpayPaymentId.trim(),
            providerSignature: input.razorpaySignature.trim(),
          });
          await this.paymentRepo.updateStatus(tx, input.storeId, input.paymentId, "REQUIRES_RECONCILIATION");
        });

        const lockedPayment = await this.paymentRepo.findById(clientOrDb, input.storeId, input.paymentId);
        const lockedAttempt = await this.attemptRepo.findById(clientOrDb, input.storeId, input.attemptId);

        return {
          payment: toPaymentDTO(lockedPayment!),
          attempt: toPaymentAttemptDTO(lockedAttempt!),
          requiresReconciliation: true,
        };
      }
      throw error;
    }

    // Verify returned gateway payment belongs to expected order
    if (
      gatewayPayment.providerOrderId &&
      attemptRow.provider_order_id &&
      gatewayPayment.providerOrderId !== attemptRow.provider_order_id
    ) {
      await runInTransaction(clientOrDb, async (tx) => {
        await this.paymentRepo.updateStatus(tx, input.storeId, input.paymentId, "REQUIRES_RECONCILIATION");
        await this.attemptRepo.updateStatus(tx, input.storeId, input.attemptId, "REQUIRES_RECONCILIATION");
      });
      throw new PaymentValidationError(
        `Gateway order ID '${gatewayPayment.providerOrderId}' does not match attempt provider order ID '${attemptRow.provider_order_id}'`,
      );
    }

    // 4. Verify amounts and currency match
    if (gatewayPayment.amount !== Number(attemptRow.amount)) {
      await runInTransaction(clientOrDb, async (tx) => {
        await this.paymentRepo.updateStatus(tx, input.storeId, input.paymentId, "REQUIRES_RECONCILIATION");
        await this.attemptRepo.updateStatus(tx, input.storeId, input.attemptId, "REQUIRES_RECONCILIATION");
      });
      throw new PaymentAmountMismatchError(
        `Gateway amount (${gatewayPayment.amount}) does not match expected amount (${attemptRow.amount})`,
      );
    }

    if (gatewayPayment.currency.toUpperCase() !== attemptRow.currency.toUpperCase()) {
      await runInTransaction(clientOrDb, async (tx) => {
        await this.paymentRepo.updateStatus(tx, input.storeId, input.paymentId, "REQUIRES_RECONCILIATION");
        await this.attemptRepo.updateStatus(tx, input.storeId, input.attemptId, "REQUIRES_RECONCILIATION");
      });
      throw new PaymentCurrencyMismatchError(
        `Gateway currency (${gatewayPayment.currency}) does not match expected currency (${attemptRow.currency})`,
      );
    }

    // 5. Update state in database transaction
    const result = await runInTransaction(clientOrDb, async (tx) => {
      const lockedPayment = await this.paymentRepo.findByIdForUpdate(
        tx,
        input.storeId,
        input.paymentId,
      );
      if (!lockedPayment) {
        throw new PaymentNotFoundError(`Payment '${input.paymentId}' not found`);
      }

      const lockedAttempt = await this.attemptRepo.findById(tx, input.storeId, input.attemptId);
      if (!lockedAttempt) {
        throw new PaymentAttemptNotFoundError(`Attempt '${input.attemptId}' not found`);
      }

      const payment = Payment.reconstitute({
        id: lockedPayment.id,
        storeId: lockedPayment.store_id,
        checkoutId: lockedPayment.checkout_id,
        orderId: lockedPayment.order_id,
        amount: Number(lockedPayment.amount),
        currency: lockedPayment.currency,
        status: lockedPayment.status,
        provider: lockedPayment.provider,
        capturedAmount: Number(lockedPayment.captured_amount),
        refundedAmount: Number(lockedPayment.refunded_amount),
        createdAt: new Date(lockedPayment.created_at),
        updatedAt: new Date(lockedPayment.updated_at),
      });

      const attempt = PaymentAttempt.reconstitute({
        id: lockedAttempt.id,
        paymentId: lockedAttempt.payment_id,
        storeId: lockedAttempt.store_id,
        attemptNumber: lockedAttempt.attempt_number,
        provider: lockedAttempt.provider,
        providerOrderId: lockedAttempt.provider_order_id,
        providerPaymentId: lockedAttempt.provider_payment_id,
        providerSignature: lockedAttempt.provider_signature,
        amount: Number(lockedAttempt.amount),
        currency: lockedAttempt.currency,
        status: lockedAttempt.status,
        failureCode: lockedAttempt.failure_code,
        failureMessage: lockedAttempt.failure_message,
        idempotencyKey: lockedAttempt.idempotency_key,
        createdAt: new Date(lockedAttempt.created_at),
        updatedAt: new Date(lockedAttempt.updated_at),
      });

      // Stale event protection: do not regress CAPTURED or REFUNDED
      if (!payment.isCaptured() && payment.status !== "REFUNDED") {
        if (gatewayPayment.status === "captured") {
          payment.markCaptured(gatewayPayment.amount);
          attempt.markCaptured(input.razorpayPaymentId, input.razorpaySignature);
        } else if (gatewayPayment.status === "authorized") {
          payment.markAuthorized();
          attempt.markAuthorized(input.razorpayPaymentId);
        } else if (gatewayPayment.status === "failed") {
          payment.markFailed();
          attempt.markFailed(
            gatewayPayment.errorCode ?? undefined,
            gatewayPayment.errorMessage ?? undefined,
          );
        } else {
          payment.markRequiresReconciliation();
          attempt.markRequiresReconciliation();
        }
      }

      const updatedPaymentRow = await this.paymentRepo.updateStatus(
        tx,
        input.storeId,
        payment.id,
        payment.status,
        { capturedAmount: payment.capturedAmount },
      );

      const updatedAttemptRow = await this.attemptRepo.updateStatus(
        tx,
        input.storeId,
        attempt.id,
        attempt.status,
        {
          providerPaymentId: attempt.providerPaymentId,
          providerSignature: attempt.providerSignature,
          failureCode: attempt.failureCode,
          failureMessage: attempt.failureMessage,
        },
      );

      return {
        payment: toPaymentDTO(updatedPaymentRow ?? lockedPayment),
        attempt: toPaymentAttemptDTO(updatedAttemptRow ?? lockedAttempt),
      };
    });

    // Order creation runs after capture is committed. A blocked checkout is recorded
    // for reconciliation and does not undo the capture. Transient errors propagate.
    if (result.payment.status === "CAPTURED") {
      await this.orderIntegration.finalizeCapturedPurchase(clientOrDb, {
        storeId: input.storeId,
        paymentId: input.paymentId,
      });
    }

    return result;
  }

  async verifyAndProcessDemoCallback(
    clientOrDb: Database | DatabaseClient,
    input: VerifyDemoPaymentCallbackInput,
  ): Promise<ProcessedPaymentCallbackResult> {
    assertDemoPaymentEnabled();
    if (!(this.provider instanceof DemoPaymentProvider)) {
      throw new PaymentValidationError("ProviderPaymentService requires DemoPaymentProvider");
    }

    if (!input.storeId?.trim() || !input.paymentId?.trim() || !input.attemptId?.trim()) {
      throw new PaymentValidationError("storeId, paymentId, and attemptId are required");
    }
    if (!input.demoOrderId?.trim() || !input.demoToken?.trim()) {
      throw new PaymentValidationError("demoOrderId and demoToken are required");
    }
    if (input.scenario !== "SUCCESS" && input.scenario !== "FAIL" && input.scenario !== "CANCEL") {
      throw new PaymentValidationError("Demo scenario must be SUCCESS, FAIL, or CANCEL");
    }

    const paymentRow = await this.paymentRepo.findById(clientOrDb, input.storeId, input.paymentId);
    if (!paymentRow) {
      const anyStore = await clientOrDb.query<{ store_id: string }>(
        `SELECT store_id FROM payments WHERE id = $1`,
        [input.paymentId],
      );
      if (anyStore.rows.length > 0 && anyStore.rows[0]?.store_id !== input.storeId) {
        throw new CrossStorePaymentAccessError(
          `Payment '${input.paymentId}' does not belong to store '${input.storeId}'`,
        );
      }
      throw new PaymentNotFoundError(
        `Payment '${input.paymentId}' not found in store '${input.storeId}'`,
      );
    }

    if (input.checkoutId && paymentRow.checkout_id !== input.checkoutId) {
      throw new PaymentValidationError(
        `Payment '${input.paymentId}' is associated with checkout '${paymentRow.checkout_id}', not '${input.checkoutId}'`,
      );
    }

    const isPaymentDemo = Boolean(
      paymentRow.is_demo || paymentRow.provider.trim().toUpperCase() === "DEMO",
    );
    if (!isPaymentDemo) {
      throw new PaymentValidationError(
        `Payment '${input.paymentId}' is not a Demo Payment session`,
      );
    }

    const attemptRow = await this.attemptRepo.findById(clientOrDb, input.storeId, input.attemptId);
    if (!attemptRow || attemptRow.payment_id !== input.paymentId) {
      throw new PaymentAttemptNotFoundError(
        `Payment attempt '${input.attemptId}' not found for payment '${input.paymentId}'`,
      );
    }

    if (!attemptRow.provider_order_id) {
      throw new PaymentValidationError(
        `Payment attempt '${input.attemptId}' has no associated demo order ID`,
      );
    }
    if (input.demoOrderId.trim() !== attemptRow.provider_order_id.trim()) {
      throw new PaymentValidationError(
        `Callback order ID '${input.demoOrderId}' does not match attempt demo order ID '${attemptRow.provider_order_id}'`,
      );
    }

    const expectedHash =
      typeof attemptRow.metadata?.demoTokenHash === "string"
        ? attemptRow.metadata.demoTokenHash
        : null;
    if (!this.provider.verifySessionChallenge(input.demoToken, expectedHash)) {
      throw new PaymentValidationError("Invalid or expired Demo Payment session token");
    }

    const simulated = this.provider.simulateScenarioPayment({
      providerOrderId: attemptRow.provider_order_id,
      amount: Number(attemptRow.amount),
      currency: attemptRow.currency,
      scenario: input.scenario,
    });
    const simulatedAt = new Date().toISOString();

    const result = await runInTransaction(clientOrDb, async (tx) => {
      const lockedPayment = await this.paymentRepo.findByIdForUpdate(
        tx,
        input.storeId,
        input.paymentId,
      );
      if (!lockedPayment) {
        throw new PaymentNotFoundError(`Payment '${input.paymentId}' not found`);
      }

      const lockedAttempt = await this.attemptRepo.findById(tx, input.storeId, input.attemptId);
      if (!lockedAttempt) {
        throw new PaymentAttemptNotFoundError(`Attempt '${input.attemptId}' not found`);
      }

      const payment = Payment.reconstitute({
        id: lockedPayment.id,
        storeId: lockedPayment.store_id,
        checkoutId: lockedPayment.checkout_id,
        orderId: lockedPayment.order_id,
        amount: Number(lockedPayment.amount),
        currency: lockedPayment.currency,
        status: lockedPayment.status,
        provider: lockedPayment.provider,
        capturedAmount: Number(lockedPayment.captured_amount),
        refundedAmount: Number(lockedPayment.refunded_amount),
        isDemo: true,
        metadata: lockedPayment.metadata ?? { isDemo: true },
        createdAt: new Date(lockedPayment.created_at),
        updatedAt: new Date(lockedPayment.updated_at),
      });

      const attempt = PaymentAttempt.reconstitute({
        id: lockedAttempt.id,
        paymentId: lockedAttempt.payment_id,
        storeId: lockedAttempt.store_id,
        attemptNumber: lockedAttempt.attempt_number,
        provider: lockedAttempt.provider,
        providerOrderId: lockedAttempt.provider_order_id,
        providerPaymentId: lockedAttempt.provider_payment_id,
        providerSignature: lockedAttempt.provider_signature,
        amount: Number(lockedAttempt.amount),
        currency: lockedAttempt.currency,
        status: lockedAttempt.status,
        failureCode: lockedAttempt.failure_code,
        failureMessage: lockedAttempt.failure_message,
        idempotencyKey: lockedAttempt.idempotency_key,
        isDemo: true,
        metadata: lockedAttempt.metadata ?? { isDemo: true },
        createdAt: new Date(lockedAttempt.created_at),
        updatedAt: new Date(lockedAttempt.updated_at),
      });

      const simMetadata = {
        isDemo: true,
        simulated: true,
        demoScenario: input.scenario,
        simulatedAt,
      };

      if (!payment.isCaptured() && payment.status !== "REFUNDED") {
        if (input.scenario === "SUCCESS") {
          payment.markCaptured(simulated.result.amount);
          attempt.markCaptured(simulated.providerPaymentId, simulated.signature);
        } else if (input.scenario === "CANCEL") {
          payment.markCancelled();
          attempt.markCancelled();
        } else {
          payment.markFailed();
          attempt.markFailed(
            simulated.result.errorCode ?? "DEMO_PAYMENT_FAILED",
            simulated.result.errorMessage ?? "Simulated payment failure in Demo Payment mode.",
          );
        }
      }

      const updatedPaymentRow = await this.paymentRepo.updateStatus(
        tx,
        input.storeId,
        payment.id,
        payment.status,
        {
          capturedAmount: payment.capturedAmount,
          isDemo: true,
          metadata: simMetadata,
        },
      );

      const updatedAttemptRow = await this.attemptRepo.updateStatus(
        tx,
        input.storeId,
        attempt.id,
        attempt.status,
        {
          providerPaymentId: attempt.providerPaymentId ?? simulated.providerPaymentId,
          providerSignature: attempt.providerSignature ?? simulated.signature,
          failureCode:
            input.scenario === "CANCEL"
              ? "DEMO_PAYMENT_CANCELLED"
              : attempt.failureCode,
          failureMessage:
            input.scenario === "CANCEL"
              ? "Simulated payment was cancelled before capture."
              : attempt.failureMessage,
          metadata: simMetadata,
        },
      );

      return {
        payment: toPaymentDTO(updatedPaymentRow ?? lockedPayment),
        attempt: toPaymentAttemptDTO(updatedAttemptRow ?? lockedAttempt),
      };
    });

    if (result.payment.status === "CAPTURED") {
      await this.orderIntegration.finalizeCapturedPurchase(clientOrDb, {
        storeId: input.storeId,
        paymentId: input.paymentId,
      });
    }

    return result;
  }

  async reconcilePaymentWithGateway(
    clientOrDb: Database | DatabaseClient,
    storeId: string,
    paymentId: string,
  ): Promise<{
    reconciled: boolean;
    payment: PaymentDTO;
    attempt: PaymentAttemptDTO;
    order?: OrderDTO | null;
  }> {
    const paymentRow = await this.paymentRepo.findById(clientOrDb, storeId, paymentId);
    if (!paymentRow) {
      throw new PaymentNotFoundError(`Payment '${paymentId}' not found in store '${storeId}'`);
    }

    const attempts = await this.attemptRepo.findByPaymentId(clientOrDb, storeId, paymentId);
    const latestAttempt = attempts[attempts.length - 1];
    if (!latestAttempt) {
      throw new PaymentAttemptNotFoundError(`No attempts found for payment '${paymentId}'`);
    }

    // 1. If payment is already captured, ensure purchase workflow is finalized
    if (paymentRow.status === "CAPTURED") {
      let order = null;
      if (paymentRow.order_id) {
        order = await this.orderService.getOrderById(clientOrDb, storeId, paymentRow.order_id).catch(() => null);
      } else {
        const finalized = await this.orderIntegration.finalizeCapturedPurchase(clientOrDb, {
          storeId,
          paymentId,
        });
        order = finalized.status === "completed" ? finalized.workflow.order : null;
      }
      return {
        reconciled: true,
        payment: toPaymentDTO(paymentRow),
        attempt: toPaymentAttemptDTO(latestAttempt),
        order,
      };
    }

    // Demo payments are never reconciled against external Razorpay APIs.
    if (paymentRow.is_demo || paymentRow.provider.trim().toUpperCase() === "DEMO") {
      return {
        reconciled: false,
        payment: toPaymentDTO(paymentRow),
        attempt: toPaymentAttemptDTO(latestAttempt),
      };
    }

    // 2. If attempt has provider_order_id, query gateway order status
    if (latestAttempt.provider_order_id && this.provider.getOrder) {
      try {
        const remoteOrder = await this.provider.getOrder(latestAttempt.provider_order_id);
        if (remoteOrder.status === "paid") {
          const isAmountMatch = remoteOrder.amount === Number(paymentRow.amount);
          const isCurrencyMatch =
            !remoteOrder.currency ||
            remoteOrder.currency.toUpperCase() === paymentRow.currency.toUpperCase();

          if (!isAmountMatch || !isCurrencyMatch) {
            return {
              reconciled: false,
              payment: toPaymentDTO(paymentRow),
              attempt: toPaymentAttemptDTO(latestAttempt),
            };
          }

          let capturedPaymentId: string | null = latestAttempt.provider_payment_id || null;
          const capturedSignature: string = latestAttempt.provider_signature || "reconciled_via_gateway_status";

          if (this.provider.getOrderPayments) {
            const payments = await this.provider.getOrderPayments(latestAttempt.provider_order_id);
            const captured = payments.find((p) => p.status === "captured" || p.status === "authorized");
            if (captured) {
              capturedPaymentId = captured.providerPaymentId;
            }
          }

          if (!capturedPaymentId) {
            return {
              reconciled: false,
              payment: toPaymentDTO(paymentRow),
              attempt: toPaymentAttemptDTO(latestAttempt),
            };
          }

          await runInTransaction(clientOrDb, async (tx) => {
            await this.attemptRepo.updateStatus(tx, storeId, latestAttempt.id, "CAPTURED", {
              providerPaymentId: capturedPaymentId,
              providerSignature: capturedSignature,
            });
            await this.paymentRepo.updateStatus(tx, storeId, paymentId, "CAPTURED", {
              capturedAmount: remoteOrder.amount,
            });
          });

          const finalized = await this.orderIntegration.finalizeCapturedPurchase(clientOrDb, {
            storeId,
            paymentId,
          });
          const wf = finalized.status === "completed" ? finalized.workflow : null;

          const updatedPayment = await this.paymentRepo.findById(clientOrDb, storeId, paymentId);
          const updatedAttempt = await this.attemptRepo.findById(clientOrDb, storeId, latestAttempt.id);

          return {
            reconciled: true,
            payment: toPaymentDTO(updatedPayment ?? paymentRow),
            attempt: toPaymentAttemptDTO(updatedAttempt ?? latestAttempt),
            order: wf?.order ?? null,
          };
        }
      } catch {
        // Safe swallow
      }
    }

    // 3. If attempt has provider_payment_id, query gateway payment status directly
    if (latestAttempt.provider_payment_id) {
      try {
        const remotePayment = await this.provider.getPayment(latestAttempt.provider_payment_id);
        if (remotePayment.status === "captured") {
          const isAmountMatch = remotePayment.amount === Number(paymentRow.amount);
          const isCurrencyMatch =
            !remotePayment.currency ||
            remotePayment.currency.toUpperCase() === paymentRow.currency.toUpperCase();

          if (!isAmountMatch || !isCurrencyMatch) {
            return {
              reconciled: false,
              payment: toPaymentDTO(paymentRow),
              attempt: toPaymentAttemptDTO(latestAttempt),
            };
          }

          await runInTransaction(clientOrDb, async (tx) => {
            await this.attemptRepo.updateStatus(tx, storeId, latestAttempt.id, "CAPTURED");
            await this.paymentRepo.updateStatus(tx, storeId, paymentId, "CAPTURED", {
              capturedAmount: remotePayment.amount,
            });
          });

          const finalized = await this.orderIntegration.finalizeCapturedPurchase(clientOrDb, {
            storeId,
            paymentId,
          });
          const wf = finalized.status === "completed" ? finalized.workflow : null;

          const updatedPayment = await this.paymentRepo.findById(clientOrDb, storeId, paymentId);
          const updatedAttempt = await this.attemptRepo.findById(clientOrDb, storeId, latestAttempt.id);

          return {
            reconciled: true,
            payment: toPaymentDTO(updatedPayment ?? paymentRow),
            attempt: toPaymentAttemptDTO(updatedAttempt ?? latestAttempt),
            order: wf?.order ?? null,
          };
        } else if (remotePayment.status === "failed") {
          await runInTransaction(clientOrDb, async (tx) => {
            await this.attemptRepo.updateStatus(tx, storeId, latestAttempt.id, "FAILED", {
              failureCode: remotePayment.errorCode ?? undefined,
              failureMessage: remotePayment.errorMessage ?? undefined,
            });
            await this.paymentRepo.updateStatus(tx, storeId, paymentId, "FAILED");
          });

          const updatedPayment = await this.paymentRepo.findById(clientOrDb, storeId, paymentId);
          const updatedAttempt = await this.attemptRepo.findById(clientOrDb, storeId, latestAttempt.id);

          return {
            reconciled: true,
            payment: toPaymentDTO(updatedPayment ?? paymentRow),
            attempt: toPaymentAttemptDTO(updatedAttempt ?? latestAttempt),
          };
        }
      } catch {
        // Safe swallow
      }
    }

    return {
      reconciled: false,
      payment: toPaymentDTO(paymentRow),
      attempt: toPaymentAttemptDTO(latestAttempt),
    };
  }
}
