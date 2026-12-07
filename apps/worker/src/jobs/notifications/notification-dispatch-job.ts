import {
  type Database,
  NotificationOutboxRepository,
  type NotificationOutboxRow,
} from "@calcart/db";
import {
  EmailService,
  getEmailService,
  type EmailAddress,
  type EmailOrderItem,
  type EmailSendResult,
  type SubscriptionNotificationKind,
} from "@calcart/email";

export interface NotificationDispatchJobOptions {
  batchSize?: number;
  asOfDate?: Date;
}

export interface NotificationDispatchJobResult {
  job: "notification-dispatch";
  sentCount: number;
  failedCount: number;
  totalProcessed: number;
  durationMs: number;
  success: boolean;
  processedIds: string[];
  error?: string;
}

const BACKOFF_INTERVALS_MS = [
  60_000,      // Attempt 1 -> 1 min
  300_000,     // Attempt 2 -> 5 min
  900_000,     // Attempt 3 -> 15 min
  1_800_000,   // Attempt 4 -> 30 min
  3_600_000,   // Attempt 5 -> 60 min
];

export class NotificationDispatchJob {
  private readonly outboxRepo: NotificationOutboxRepository;
  private readonly emailService: EmailService;

  constructor(
    emailService?: EmailService,
    outboxRepo?: NotificationOutboxRepository,
  ) {
    this.emailService = emailService ?? getEmailService();
    this.outboxRepo = outboxRepo ?? new NotificationOutboxRepository();
  }

  async run(
    database: Database,
    options?: NotificationDispatchJobOptions,
  ): Promise<NotificationDispatchJobResult> {
    const startTime = Date.now();
    const batchSize = Math.max(1, options?.batchSize ?? 50);
    const asOfDate = options?.asOfDate ?? new Date();

    let sentCount = 0;
    let failedCount = 0;
    const processedIds: string[] = [];

    try {
      // 1. Claim pending notifications due for delivery with SKIP LOCKED
      // Concurrency safe: multiple workers never process the same row simultaneously
      const pendingRows = await this.outboxRepo.claimPending(database, {
        limit: batchSize,
        asOf: asOfDate,
      });

      if (pendingRows.length === 0) {
        return {
          job: "notification-dispatch",
          sentCount: 0,
          failedCount: 0,
          totalProcessed: 0,
          durationMs: Date.now() - startTime,
          success: true,
          processedIds: [],
        };
      }

      // 2. Process each claimed notification entry
      for (const row of pendingRows) {
        processedIds.push(row.id);
        const outcome = await this.processRow(database, row);
        if (outcome.success) {
          sentCount++;
        } else {
          failedCount++;
        }
      }

      const durationMs = Date.now() - startTime;
      console.log(
        `[NotificationDispatchJob] Processed ${pendingRows.length} notifications (${sentCount} sent, ${failedCount} failed) in ${durationMs}ms`,
      );

      return {
        job: "notification-dispatch",
        sentCount,
        failedCount,
        totalProcessed: pendingRows.length,
        durationMs,
        success: failedCount === 0,
        processedIds,
      };
    } catch (err) {
      const durationMs = Date.now() - startTime;
      const errorMsg =
        err instanceof Error ? err.message : "Notification dispatch job execution error";
      console.error("[NotificationDispatchJob] Fatal execution error:", err);

      return {
        job: "notification-dispatch",
        sentCount,
        failedCount,
        totalProcessed: processedIds.length,
        durationMs,
        success: false,
        processedIds,
        error: errorMsg,
      };
    }
  }

  private async processRow(
    database: Database,
    row: NotificationOutboxRow,
  ): Promise<{ success: boolean; error?: string }> {
    const rawEmail = row.recipient_email?.trim();

    // Validate recipient email address
    if (!rawEmail || !rawEmail.includes("@") || rawEmail.length < 5) {
      const terminalReason = "Recipient email address is missing or invalid";
      await this.outboxRepo.recordAttemptFailure(
        database,
        row.id,
        terminalReason,
        null,
        true, // Terminal: do not retry invalid email addresses
        "INVALID_ADDRESS",
      );
      return { success: false, error: terminalReason };
    }

    try {
      // Resolve tenant-specific sender email (support_email prioritized over contact_email)
      let storeSender: { from?: string; replyTo?: string } | undefined;
      if (row.store_id) {
        try {
          const storeRes = await database.query<{
            name: string;
            support_email: string | null;
            contact_email: string | null;
          }>(
            `SELECT s.name, ss.support_email, ss.contact_email
             FROM stores s
             LEFT JOIN store_settings ss ON ss.store_id = s.id
             WHERE s.id = $1
             LIMIT 1`,
            [row.store_id],
          );
          if (storeRes.rows.length > 0 && storeRes.rows[0]) {
            const st = storeRes.rows[0];
            const senderEmail = st.support_email?.trim() || st.contact_email?.trim() || null;
            if (senderEmail) {
              storeSender = {
                from: `${st.name} <${senderEmail}>`,
                replyTo: senderEmail,
              };
            }
          }
        } catch (storeLookupErr) {
          console.warn("[NotificationDispatchJob] Could not resolve store sender:", storeLookupErr);
        }
      }

      const enrichedPayload = await this.enrichPayloadFromDatabase(database, row);
      const sendResult = await this.dispatchByNotificationType(
        row,
        rawEmail,
        storeSender,
        enrichedPayload,
      );

      if (sendResult.success) {
        await this.outboxRepo.markSent(database, row.id, sendResult.messageId);
        return { success: true };
      }

      // Provider failure: check if transient or permanent
      const errorMsg = sendResult.error || "Email delivery failed with unknown provider error";
      const isTerminal = sendResult.isTransient === false;
      await this.handleFailure(database, row, errorMsg, isTerminal, sendResult.errorCategory);
      return { success: false, error: errorMsg };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      await this.handleFailure(database, row, errorMsg, false, "UNKNOWN");
      return { success: false, error: errorMsg };
    }
  }

  private async enrichPayloadFromDatabase(
    database: Database,
    row: NotificationOutboxRow,
  ): Promise<Record<string, unknown>> {
    const basePayload = { ...((row.payload ?? {}) as Record<string, unknown>) };

    if (row.notification_type === "ORDER_CONFIRMATION" && row.store_id) {
      const orderId = (basePayload.orderId as string) || row.reference_id;
      try {
        const res = await database.query<{
          payment_status: string | null;
          payment_provider: string | null;
          is_demo: boolean | null;
          invoice_number: string | null;
          document_type: string | null;
        }>(
          `SELECT
             o.payment_status,
             p.provider AS payment_provider,
             COALESCE(p.is_demo, ti.is_demo, FALSE) AS is_demo,
             ti.invoice_number,
             ti.document_type
           FROM orders o
           LEFT JOIN payments p ON p.id = o.payment_id AND p.store_id = o.store_id
           LEFT JOIN tax_invoices ti ON ti.order_id = o.id AND ti.store_id = o.store_id
           WHERE o.id = $1 AND o.store_id = $2
           LIMIT 1`,
          [orderId, row.store_id],
        );
        const info = res.rows[0];
        if (info) {
          if (info.payment_status && !basePayload.paymentStatus) {
            basePayload.paymentStatus = info.payment_status;
          }
          if (info.payment_provider && !basePayload.paymentProvider) {
            basePayload.paymentProvider = info.payment_provider;
          }
          if (typeof info.is_demo === "boolean" && basePayload.isDemo === undefined) {
            basePayload.isDemo = info.is_demo;
          }
          if (info.invoice_number && !basePayload.invoiceNumber) {
            basePayload.invoiceNumber = info.invoice_number;
          }
          if (info.document_type && !basePayload.documentType) {
            basePayload.documentType = info.document_type;
          }
        }
      } catch {
        // Fail-open when partial mock DBs omit joined payment/tax tables
      }
      return basePayload;
    }

    if (
      row.notification_type === "SUBSCRIPTION_INVOICE" ||
      row.notification_type === "SUBSCRIPTION_EXPIRING" ||
      row.notification_type === "SUBSCRIPTION_PAYMENT_FAILED" ||
      row.notification_type === "STORE_SUSPENDED"
    ) {
      const orgId = row.organization_id || (basePayload.organizationId as string | undefined);
      if (orgId && !basePayload.organizationName) {
        try {
          const orgRes = await database.query<{ name: string }>(
            `SELECT name FROM organizations WHERE id = $1 LIMIT 1`,
            [orgId],
          );
          if (orgRes.rows[0]?.name) {
            basePayload.organizationName = orgRes.rows[0].name;
          }
        } catch {
          // Optional lookup
        }
      }
    }

    return basePayload;
  }

  private async dispatchByNotificationType(
    row: NotificationOutboxRow,
    recipientEmail: string,
    sender?: { from?: string; replyTo?: string },
    enrichedPayload?: Record<string, unknown>,
  ): Promise<EmailSendResult> {
    const p = enrichedPayload ?? ((row.payload ?? {}) as Record<string, unknown>);

    switch (row.notification_type) {
      case "ORDER_CONFIRMATION":
        return this.emailService.sendOrderConfirmation({
          to: recipientEmail,
          storeName: (p.storeName as string) || "Store",
          storeSlug: (p.storeSlug as string) || "",
          orderNumber: (p.orderNumber as string) || row.reference_id,
          orderId: (p.orderId as string) || row.reference_id,
          orderDate: (p.orderDate as string | Date) || row.created_at,
          recipientName: (p.recipientName as string) || undefined,
          currency: (p.currency as string) || "USD",
          items: (p.items as EmailOrderItem[]) || [],
          subtotal: (p.subtotal as number) ?? 0,
          discountTotal: (p.discountTotal as number) ?? 0,
          shippingTotal: (p.shippingTotal as number) ?? 0,
          taxTotal: (p.taxTotal as number) ?? 0,
          grandTotal: (p.grandTotal as number) ?? 0,
          shippingAddress: (p.shippingAddress as EmailAddress) || null,
          paymentStatus: (p.paymentStatus as string) || undefined,
          paymentProvider: (p.paymentProvider as string) || null,
          isDemo: typeof p.isDemo === "boolean" ? p.isDemo : undefined,
          invoiceNumber: (p.invoiceNumber as string) || null,
          documentType: (p.documentType as string) || undefined,
          storedValueRedeemed:
            typeof p.storedValueRedeemed === "number" ? p.storedValueRedeemed : undefined,
        }, sender);

      case "ORDER_FULFILLMENT":
        return this.emailService.sendOrderFulfillment({
          to: recipientEmail,
          storeName: (p.storeName as string) || "Store",
          storeSlug: (p.storeSlug as string) || "",
          orderNumber: (p.orderNumber as string) || row.reference_id,
          orderId: (p.orderId as string) || row.reference_id,
          recipientName: (p.recipientName as string) || undefined,
          fulfillmentStatus: (p.fulfillmentStatus as string) || "FULFILLED",
          carrier: (p.carrier as string) || null,
          trackingNumber: (p.trackingNumber as string) || null,
          trackingUrl: (p.trackingUrl as string) || null,
          items: (p.items as EmailOrderItem[]) || [],
        }, sender);

      case "ORDER_CANCELLED":
        return this.emailService.sendOrderCancelled({
          to: recipientEmail,
          storeName: (p.storeName as string) || "Store",
          storeSlug: (p.storeSlug as string) || "",
          orderNumber: (p.orderNumber as string) || row.reference_id,
          orderId: (p.orderId as string) || row.reference_id,
          recipientName: (p.recipientName as string) || undefined,
          cancelReason: (p.cancelReason as string) || null,
          refundStatus: (p.refundStatus as string) || "NOT_APPLICABLE",
          refundAmount: p.refundAmount as number | undefined,
          currency: (p.currency as string) || "USD",
        }, sender);

      case "REFUND_CONFIRMATION":
        return this.emailService.sendRefundConfirmation({
          to: recipientEmail,
          storeName: (p.storeName as string) || "Store",
          storeSlug: (p.storeSlug as string) || "",
          orderNumber: (p.orderNumber as string) || row.reference_id,
          orderId: (p.orderId as string) || row.reference_id,
          refundId: (p.refundId as string) || row.reference_id,
          recipientName: (p.recipientName as string) || undefined,
          amount: (p.amount as number) ?? 0,
          currency: (p.currency as string) || "USD",
          isFullRefund: Boolean(p.isFullRefund),
          reason: (p.reason as string) || null,
        }, sender);

      case "MERCHANT_NEW_ORDER":
        return this.emailService.sendMerchantNewOrder({
          to: recipientEmail,
          storeName: (p.storeName as string) || "Store",
          storeSlug: (p.storeSlug as string) || "",
          orderNumber: (p.orderNumber as string) || row.reference_id,
          orderId: (p.orderId as string) || row.reference_id,
          orderDate: (p.orderDate as string | Date) || row.created_at,
          customerName: (p.customerName as string) || undefined,
          customerEmail: (p.customerEmail as string) || undefined,
          currency: (p.currency as string) || "USD",
          items: (p.items as EmailOrderItem[]) || [],
          subtotal: (p.subtotal as number) ?? 0,
          discountTotal: (p.discountTotal as number) ?? 0,
          shippingTotal: (p.shippingTotal as number) ?? 0,
          taxTotal: (p.taxTotal as number) ?? 0,
          grandTotal: (p.grandTotal as number) ?? 0,
          shippingAddress: (p.shippingAddress as EmailAddress) || null,
          dashboardOrderUrl: (p.dashboardOrderUrl as string) || undefined,
        }, sender);

      case "LOW_STOCK_ALERT":
        return this.emailService.sendMerchantLowStock({
          to: recipientEmail,
          storeName: (p.storeName as string) || "Store",
          storeSlug: (p.storeSlug as string) || "",
          productTitle: (p.productTitle as string) || "Product",
          variantTitle: (p.variantTitle as string) || null,
          sku: (p.sku as string) || null,
          availableQuantity: (p.availableQuantity as number) ?? 0,
          lowStockThreshold: (p.lowStockThreshold as number) ?? 5,
          isOutOfStock: Boolean(p.isOutOfStock),
          dashboardInventoryUrl: (p.dashboardInventoryUrl as string) || undefined,
        }, sender);

      case "RETURN_REQUESTED":
        return this.emailService.sendReturnRequested({
          to: recipientEmail,
          storeName: (p.storeName as string) || "Store",
          storeSlug: (p.storeSlug as string) || "",
          returnNumber: (p.returnNumber as string) || row.reference_id,
          orderNumber: (p.orderNumber as string) || "",
          orderId: (p.orderId as string) || "",
          returnRequestId: (p.returnRequestId as string) || row.reference_id,
          currency: (p.currency as string) || "USD",
          requestedAmount: (p.requestedAmount as number) ?? 0,
          reason: (p.reason as string) || null,
          customerName: (p.recipientName as string) || null,
        }, sender);

      case "RETURN_APPROVED":
        return this.emailService.sendReturnApproved({
          to: recipientEmail,
          storeName: (p.storeName as string) || "Store",
          storeSlug: (p.storeSlug as string) || "",
          returnNumber: (p.returnNumber as string) || row.reference_id,
          orderNumber: (p.orderNumber as string) || "",
          orderId: (p.orderId as string) || "",
          returnRequestId: (p.returnRequestId as string) || row.reference_id,
          currency: (p.currency as string) || "USD",
          requestedAmount: (p.requestedAmount as number) ?? 0,
          reason: (p.reason as string) || null,
          recipientName: (p.recipientName as string) || undefined,
          merchantNote: (p.merchantNote as string) || null,
        }, sender);

      case "RETURN_REJECTED":
        return this.emailService.sendReturnRejected({
          to: recipientEmail,
          storeName: (p.storeName as string) || "Store",
          storeSlug: (p.storeSlug as string) || "",
          returnNumber: (p.returnNumber as string) || row.reference_id,
          orderNumber: (p.orderNumber as string) || "",
          orderId: (p.orderId as string) || "",
          returnRequestId: (p.returnRequestId as string) || row.reference_id,
          currency: (p.currency as string) || "USD",
          requestedAmount: (p.requestedAmount as number) ?? 0,
          reason: (p.reason as string) || null,
          recipientName: (p.recipientName as string) || undefined,
          merchantNote: (p.merchantNote as string) || null,
        }, sender);

      case "ABANDONED_CART_RECOVERY":
        return this.emailService.sendAbandonedCartRecovery({
          to: recipientEmail,
          storeName: (p.storeName as string) || "Store",
          storeSlug: (p.storeSlug as string) || "",
          cartId: (p.cartId as string) || row.reference_id,
          recipientName: (p.recipientName as string) || undefined,
          currency: (p.currency as string) || "USD",
          grandTotal: (p.grandTotal as number) ?? 0,
          items: (p.items as EmailOrderItem[]) || [],
          recoveryUrl: (p.recoveryUrl as string) || undefined,
        }, sender);

      case "GIFT_CARD_DELIVERY":
        return this.emailService.sendGiftCardDelivery({
          to: recipientEmail,
          storeName: (p.storeName as string) || "Store",
          storeSlug: (p.storeSlug as string) || "",
          code: (p.code as string) || "",
          initialBalance: (p.initialBalance as number) ?? 0,
          currency: (p.currency as string) || "USD",
          recipientName: (p.recipientName as string) || undefined,
          message: (p.message as string) || undefined,
          expiresAt: (p.expiresAt as string) || null,
          storeUrl: (p.storeUrl as string) || undefined,
        }, sender);

      case "SUBSCRIPTION_INVOICE":
      case "SUBSCRIPTION_EXPIRING":
      case "SUBSCRIPTION_PAYMENT_FAILED":
      case "STORE_SUSPENDED":
        return this.emailService.sendSubscriptionInvoice({
          to: recipientEmail,
          organizationId:
            row.organization_id || (p.organizationId as string) || row.reference_id,
          organizationName: (p.organizationName as string) || undefined,
          recipientName: (p.recipientName as string) || undefined,
          notificationKind: row.notification_type as SubscriptionNotificationKind,
          invoiceNumber:
            (p.invoiceNumber as string) ||
            (p.subscriptionInvoiceNumber as string) ||
            row.reference_id,
          planName: (p.planName as string) || (p.planCode as string) || "CALCart Plan",
          billingCycle: (p.billingCycle as string) || undefined,
          currency: (p.currency as string) || "INR",
          subtotalAmount:
            typeof p.subtotalAmount === "number" ? p.subtotalAmount : undefined,
          taxAmount: typeof p.taxAmount === "number" ? p.taxAmount : undefined,
          totalAmount:
            (p.totalAmount as number) ??
            (p.amount as number) ??
            0,
          status: (p.status as string) || undefined,
          paymentProvider: (p.paymentProvider as string) || null,
          isDemo: Boolean(p.isDemo),
          periodStart: (p.periodStart as string | Date) || null,
          periodEnd: (p.periodEnd as string | Date) || null,
          issuedAt: (p.issuedAt as string | Date) || row.created_at,
          dueAt: (p.dueAt as string | Date) || null,
          failureReason: (p.failureReason as string) || (p.reason as string) || null,
          billingPortalUrl: (p.billingPortalUrl as string) || undefined,
          sellerName: (p.sellerName as string) || undefined,
          sellerGstin: (p.sellerGstin as string) || null,
          sellerAddress: (p.sellerAddress as string) || null,
          buyerGstin: (p.buyerGstin as string) || null,
          buyerAddress: (p.buyerAddress as string) || null,
        }, sender);

      default:
        throw new Error(`Unsupported notification type: ${row.notification_type}`);
    }
  }

  private async handleFailure(
    database: Database,
    row: NotificationOutboxRow,
    errorMessage: string,
    forceTerminal = false,
    errorCategory?: string,
  ): Promise<void> {
    const nextAttempt = row.attempts + 1;
    const isTerminal = forceTerminal || nextAttempt >= row.max_attempts;

    if (isTerminal) {
      console.warn(
        `[NotificationDispatchJob] Notification ${row.id} marked FAILED (attempts: ${nextAttempt}/${row.max_attempts}, category: ${errorCategory || "UNKNOWN"}). Reason: ${errorMessage}`,
      );
      await this.outboxRepo.recordAttemptFailure(
        database,
        row.id,
        errorMessage,
        null,
        true,
        errorCategory,
      );
    } else {
      const backoffIndex = Math.min(row.attempts, BACKOFF_INTERVALS_MS.length - 1);
      const baseBackoffMs = BACKOFF_INTERVALS_MS[backoffIndex] ?? 60_000;
      // Add up to ±15% jitter to prevent thundering herd
      const jitterMs = Math.floor(baseBackoffMs * (0.85 + Math.random() * 0.3));
      const nextRetryAt = new Date(Date.now() + jitterMs);

      console.info(
        `[NotificationDispatchJob] Notification ${row.id} attempt ${nextAttempt}/${row.max_attempts} failed. Retrying at ${nextRetryAt.toISOString()}. Error: ${errorMessage}`,
      );

      await this.outboxRepo.recordAttemptFailure(
        database,
        row.id,
        errorMessage,
        nextRetryAt,
        false,
        errorCategory,
      );
    }
  }
}
