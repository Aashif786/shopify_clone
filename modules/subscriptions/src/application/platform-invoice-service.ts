import { NotificationOutboxRepository, type DatabaseClient } from "@calcart/db";
import {
  generateSubscriptionInvoicePdf,
  renderSubscriptionInvoiceEmail,
  type SubscriptionInvoiceProps,
} from "@calcart/email";
import type {
  PlatformInvoiceDTO,
  PlatformInvoiceParty,
  PlatformPaymentTransactionDTO,
  PlatformPlanDTO,
  PlatformSubscriptionDTO,
} from "../domain/types.js";
import { PlatformInvoiceNotFoundError } from "../domain/errors.js";
import { SubscriptionRepository } from "../infrastructure/subscription-repository.js";

function computeIndianFinancialYear(date: Date): string {
  const month = date.getUTCMonth() + 1;
  const year = date.getUTCFullYear();
  const startYear = month >= 4 ? year : year - 1;
  const startShort = String(startYear % 100).padStart(2, "0");
  const endShort = String((startYear + 1) % 100).padStart(2, "0");
  return `${startShort}${endShort}`;
}

function defaultSellerInfo(): PlatformInvoiceParty {
  return {
    name: process.env.PLATFORM_SELLER_NAME?.trim() || "CALCart Commerce Platform",
    email: process.env.RESEND_FROM_EMAIL?.trim() || "billing@calcart.com",
    gstin: process.env.PLATFORM_SELLER_GSTIN?.trim() || null,
    address:
      process.env.PLATFORM_SELLER_ADDRESS?.trim() ||
      "CALCart Platform Billing Desk, Bengaluru, Karnataka, India",
  };
}

export class PlatformInvoiceService {
  constructor(
    private readonly repo = new SubscriptionRepository(),
    private readonly outboxRepo = new NotificationOutboxRepository(),
  ) {}

  async issueForPayment(
    client: DatabaseClient,
    params: {
      transaction: PlatformPaymentTransactionDTO;
      subscription: PlatformSubscriptionDTO;
      plan: PlatformPlanDTO;
      storeName?: string | null;
      buyerEmail?: string | null;
      buyerName?: string | null;
    },
  ): Promise<PlatformInvoiceDTO> {
    const existing = await this.repo.findInvoiceByPaymentTransactionId(
      client,
      params.transaction.id,
    );
    if (existing) {
      return existing;
    }

    const now = new Date();
    const financialYear = computeIndianFinancialYear(now);
    const series = params.transaction.isDemo ? "DEMO_SUBSCRIPTION" : "SUBSCRIPTION";
    const sequenceNumber = await this.repo.allocateNextInvoiceSequence(
      client,
      financialYear,
      series,
    );

    const prefix = params.transaction.isDemo ? "DSUB" : "SUB";
    // Keep <= 20 chars as required by migration 0064
    const invoiceNumber = `${prefix}/${financialYear}/${String(sequenceNumber).padStart(6, "0")}`;

    const orgContact = await this.repo.findOrganizationBillingContact(
      client,
      params.transaction.organizationId,
    );

    const seller = defaultSellerInfo();
    const buyerEmail = params.buyerEmail || orgContact?.ownerEmail || null;
    const buyer: PlatformInvoiceParty = {
      name: params.buyerName || orgContact?.organizationName || "CALCart Merchant",
      email: buyerEmail,
      gstin: null,
      address: null,
    };

    const grandTotalCents = params.transaction.amountCents;
    let taxTotalCents = 0;
    let subtotalCents = grandTotalCents;
    if (seller.gstin && params.transaction.currency === "INR" && grandTotalCents > 0) {
      subtotalCents = Math.round(grandTotalCents / 1.18);
      taxTotalCents = grandTotalCents - subtotalCents;
    }

    const scopeLabel =
      params.subscription.scope === "STORE" && params.storeName
        ? `Store Plan (${params.storeName})`
        : "Organization Plan";
    const description = `${params.plan.name} - ${scopeLabel} (${params.subscription.billingInterval})`;

    const invoice = await this.repo.insertInvoice(client, {
      organizationId: params.transaction.organizationId,
      storeId: params.transaction.storeId,
      subscriptionId: params.subscription.id,
      paymentTransactionId: params.transaction.id,
      invoiceNumber,
      financialYear,
      sequenceNumber,
      issuedAt: now,
      currency: params.transaction.currency,
      sacCode: "998314",
      seller,
      buyer,
      description,
      subtotal: subtotalCents,
      taxTotal: taxTotalCents,
      grandTotal: grandTotalCents,
      isDemo: params.transaction.isDemo,
      metadata: {
        planCode: params.plan.code,
        planName: params.plan.name,
        billingInterval: params.subscription.billingInterval,
        provider: params.transaction.provider,
        providerPaymentId: params.transaction.providerPaymentId,
        periodStart: params.subscription.currentPeriodStart.toISOString(),
        periodEnd: params.subscription.currentPeriodEnd.toISOString(),
      },
    });

    if (buyerEmail) {
      const emailProps = this.toEmailProps(invoice, {
        to: buyerEmail,
        organizationName: orgContact?.organizationName || buyer.name,
        recipientName: orgContact?.ownerName || buyer.name,
        planName: params.plan.name,
        billingCycle: params.subscription.billingInterval,
        paymentProvider: params.transaction.provider,
        periodStart: params.subscription.currentPeriodStart,
        periodEnd: params.subscription.currentPeriodEnd,
      });

      await this.outboxRepo.createForOrganization(client, {
        organizationId: params.transaction.organizationId,
        notificationType: "SUBSCRIPTION_INVOICE",
        recipientEmail: buyerEmail,
        referenceType: "platform_invoice",
        referenceId: invoice.id,
        idempotencyKey: `sub_invoice:${invoice.id}`,
        payload: emailProps as unknown as Record<string, unknown>,
      });
    }

    return invoice;
  }

  toEmailProps(
    invoice: PlatformInvoiceDTO,
    overrides?: Partial<SubscriptionInvoiceProps>,
  ): SubscriptionInvoiceProps {
    const subtotalCents = Math.round(invoice.subtotal);
    const taxCents = Math.round(invoice.taxTotal);
    const totalCents = Math.round(invoice.grandTotal);
    const meta = invoice.metadata ?? {};
    const appUrl = process.env.APP_URL?.trim() || "http://localhost:3000";

    return {
      to: overrides?.to || invoice.buyer.email || "merchant@calcart.local",
      organizationId: invoice.organizationId,
      organizationName: overrides?.organizationName || invoice.buyer.name,
      recipientName: overrides?.recipientName || invoice.buyer.name,
      notificationKind: overrides?.notificationKind ?? "SUBSCRIPTION_INVOICE",
      invoiceNumber: invoice.invoiceNumber,
      planName:
        overrides?.planName ||
        (typeof meta.planName === "string" ? meta.planName : invoice.description),
      billingCycle:
        overrides?.billingCycle ||
        (typeof meta.billingInterval === "string" ? meta.billingInterval : "MONTHLY"),
      currency: invoice.currency,
      subtotalAmount: subtotalCents,
      taxAmount: taxCents,
      totalAmount: totalCents,
      status: invoice.status === "VOID" ? "VOID" : "PAID",
      paymentProvider:
        overrides?.paymentProvider ||
        (typeof meta.provider === "string" ? meta.provider : null),
      isDemo: invoice.isDemo,
      periodStart:
        overrides?.periodStart ??
        (typeof meta.periodStart === "string" ? meta.periodStart : null),
      periodEnd:
        overrides?.periodEnd ??
        (typeof meta.periodEnd === "string" ? meta.periodEnd : null),
      issuedAt: invoice.issuedAt,
      billingPortalUrl: `${appUrl.replace(/\/$/, "")}/merchant/billing`,
      sellerName: invoice.seller.name,
      sellerGstin: invoice.seller.gstin ?? null,
      sellerAddress: invoice.seller.address ?? null,
      buyerGstin: invoice.buyer.gstin ?? null,
      buyerAddress: invoice.buyer.address ?? null,
      ...overrides,
    };
  }

  async getOrganizationInvoice(
    client: DatabaseClient,
    organizationId: string,
    invoiceId: string,
  ): Promise<PlatformInvoiceDTO> {
    const invoice = await this.repo.findInvoiceById(client, invoiceId);
    if (!invoice || invoice.organizationId !== organizationId) {
      throw new PlatformInvoiceNotFoundError(invoiceId);
    }
    return invoice;
  }

  async listOrganizationInvoices(
    client: DatabaseClient,
    organizationId: string,
    limit = 50,
  ): Promise<PlatformInvoiceDTO[]> {
    return this.repo.listOrganizationInvoices(client, organizationId, limit);
  }

  renderInvoiceHtml(invoice: PlatformInvoiceDTO): string {
    const rendered = renderSubscriptionInvoiceEmail(this.toEmailProps(invoice));
    return rendered.html;
  }

  async generateInvoicePdf(invoice: PlatformInvoiceDTO): Promise<Buffer> {
    return generateSubscriptionInvoicePdf(this.toEmailProps(invoice));
  }
}
