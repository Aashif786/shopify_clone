import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { assertDemoPaymentEnabled } from "../application/payment-environment.js";
import type {
  CreateProviderOrderInput,
  CreateProviderRefundInput,
  PaymentProvider,
  ProviderOrderResult,
  ProviderPaymentResult,
  ProviderRefundResult,
  VerifySignatureInput,
} from "./payment-provider.js";

export type DemoPaymentScenario = "SUCCESS" | "FAIL" | "CANCEL";

const EPHEMERAL_FALLBACK_KEY = randomBytes(32).toString("hex");

function hexTimingSafeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

/**
 * Isolated simulated payment provider for local/non-production verification.
 *
 * Fail-closed: strictly disabled by default (`DEMO_PAYMENT_ENABLED=false`)
 * and unconditionally rejected in production and staging environments.
 *
 * Removal procedure: delete this file, remove `demoPaymentEnabled` / DEMO branch
 * from payment helper + checkout/verify routes + `demo-payment-panel.tsx`.
 */
export class DemoPaymentProvider implements PaymentProvider {
  readonly name = "demo";
  readonly isDemo = true;
  private readonly env: NodeJS.ProcessEnv;
  private readonly signingKey: string;
  private readonly simulatedPayments = new Map<string, ProviderPaymentResult>();

  constructor(env: NodeJS.ProcessEnv = process.env) {
    this.env = env;
    assertDemoPaymentEnabled(this.env);
    this.signingKey =
      this.env.DEMO_PAYMENT_SECRET?.trim() ||
      this.env.AUTH_SECRET?.trim() ||
      EPHEMERAL_FALLBACK_KEY;
  }

  getClientKey(): string {
    return "";
  }

  private assertActive(): void {
    assertDemoPaymentEnabled(this.env);
  }

  computePaymentSignature(orderId: string, paymentId: string): string {
    this.assertActive();
    return createHmac("sha256", this.signingKey)
      .update(`demo:${orderId}|${paymentId}`)
      .digest("hex");
  }

  verifyPaymentSignature(input: VerifySignatureInput): boolean {
    this.assertActive();
    const expected = this.computePaymentSignature(input.orderId, input.paymentId);
    return hexTimingSafeEqual(expected, input.signature.trim());
  }

  /**
   * Issues a one-time server challenge token bound to the provider order & attempt.
   * Only the SHA-256 hash is persisted in `payment_attempts.metadata.demoTokenHash`.
   */
  issueSessionChallenge(params: {
    paymentId: string;
    attemptId: string;
    providerOrderId: string;
    amount: number;
    currency: string;
  }): { demoToken: string; demoTokenHash: string } {
    this.assertActive();
    const nonce = randomBytes(16).toString("hex");
    const mac = createHmac("sha256", this.signingKey)
      .update(
        `challenge:${params.paymentId}|${params.attemptId}|${params.providerOrderId}|${params.amount}|${params.currency}|${nonce}`,
      )
      .digest("hex");
    const demoToken = `demo_tok_${nonce}_${mac}`;
    const demoTokenHash = createHash("sha256").update(demoToken).digest("hex");
    return { demoToken, demoTokenHash };
  }

  verifySessionChallenge(submittedToken: string, expectedHash: string | null | undefined): boolean {
    this.assertActive();
    if (!submittedToken || !expectedHash) {
      return false;
    }
    const actualHash = createHash("sha256").update(submittedToken.trim()).digest("hex");
    return hexTimingSafeEqual(actualHash, expectedHash.trim());
  }

  async createOrder(input: CreateProviderOrderInput): Promise<ProviderOrderResult> {
    this.assertActive();
    if (!Number.isInteger(input.amount) || input.amount <= 0) {
      throw new Error("Order amount must be a positive integer in minor currency units");
    }
    if (!input.currency || !/^[A-Z]{3}$/.test(input.currency)) {
      throw new Error("Order currency must be a valid 3-letter ISO code");
    }

    const providerOrderId = `demo_ord_${randomBytes(10).toString("hex")}`;
    return {
      providerOrderId,
      amount: input.amount,
      currency: input.currency,
      status: "created",
      receipt: input.receipt.slice(0, 40),
    };
  }

  simulateScenarioPayment(params: {
    providerOrderId: string;
    amount: number;
    currency: string;
    scenario: DemoPaymentScenario;
  }): {
    providerPaymentId: string;
    signature: string;
    result: ProviderPaymentResult;
  } {
    this.assertActive();
    const providerPaymentId = `demo_pay_${randomBytes(10).toString("hex")}`;
    const signature = this.computePaymentSignature(params.providerOrderId, providerPaymentId);

    let result: ProviderPaymentResult;
    if (params.scenario === "SUCCESS") {
      result = {
        providerPaymentId,
        providerOrderId: params.providerOrderId,
        amount: params.amount,
        currency: params.currency,
        status: "captured",
        method: "demo_simulator",
        captured: true,
        errorCode: null,
        errorMessage: null,
      };
    } else if (params.scenario === "CANCEL") {
      result = {
        providerPaymentId,
        providerOrderId: params.providerOrderId,
        amount: params.amount,
        currency: params.currency,
        status: "failed",
        method: "demo_simulator",
        captured: false,
        errorCode: "DEMO_PAYMENT_CANCELLED",
        errorMessage: "Simulated payment was cancelled before capture.",
      };
    } else {
      result = {
        providerPaymentId,
        providerOrderId: params.providerOrderId,
        amount: params.amount,
        currency: params.currency,
        status: "failed",
        method: "demo_simulator",
        captured: false,
        errorCode: "DEMO_PAYMENT_FAILED",
        errorMessage: "Simulated payment failure in Demo Payment mode.",
      };
    }

    this.simulatedPayments.set(providerPaymentId, result);
    return { providerPaymentId, signature, result };
  }

  async getPayment(providerPaymentId: string): Promise<ProviderPaymentResult> {
    this.assertActive();
    const existing = this.simulatedPayments.get(providerPaymentId);
    if (existing) {
      return existing;
    }
    throw new Error(`Demo payment '${providerPaymentId}' not found in active simulator session`);
  }

  async createRefund(input: CreateProviderRefundInput): Promise<ProviderRefundResult> {
    this.assertActive();
    if (!Number.isInteger(input.amount) || input.amount <= 0) {
      throw new Error("Refund amount must be a positive integer in minor currency units");
    }
    return {
      providerRefundId: `demo_rfnd_${randomBytes(10).toString("hex")}`,
      amount: input.amount,
      currency: input.currency,
      status: "succeeded",
    };
  }
}
