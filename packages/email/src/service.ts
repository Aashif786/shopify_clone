import { Resend } from "resend";
import {
  resolveEmailConfig,
  type EmailConfig,
  type EmailDeliveryMode,
} from "./config.js";
import {
  categorizeEmailError,
  type EmailErrorCategory,
  MissingEmailProviderConfigurationError,
} from "./errors.js";
import {
  renderCustomerEmailVerificationEmail,
  renderCustomerWelcomeEmail,
  renderMerchantLowStockEmail,
  renderMerchantNewOrderEmail,
  renderMerchantPasswordResetEmail,
  renderMerchantWelcomeEmail,
  renderOrderCancelledEmail,
  renderOrderConfirmationEmail,
  renderOrderFulfillmentEmail,
  renderPasswordChangedEmail,
  renderRefundConfirmationEmail,
  renderReturnRequestedEmail,
  renderReturnApprovedEmail,
  renderReturnRejectedEmail,
  renderAbandonedCartRecoveryEmail,
  renderGiftCardDeliveryEmail,
  renderStaffInvitationAcceptedEmail,
  renderStaffInvitationEmail,
  renderStaffInvitationRevokedEmail,
  renderStorefrontPasswordResetEmail,
  type MerchantLowStockProps,
  type MerchantNewOrderProps,
  type OrderCancelledProps,
  type OrderConfirmationProps,
  type OrderFulfillmentProps,
  type ReturnRequestedProps,
  type ReturnApprovedProps,
  type ReturnRejectedProps,
  type AbandonedCartRecoveryProps,
  type GiftCardDeliveryProps,
  type RefundConfirmationProps,
  type RenderedEmail,
} from "./templates/index.js";
import {
  buildMerchantDashboardUrl,
  buildMerchantPasswordResetUrl,
  buildStaffInvitationUrl,
  buildStorefrontAccountUrl,
  buildStorefrontEmailVerificationUrl,
  buildStorefrontPasswordResetUrl,
} from "./url-builder.js";

import { generateOrderReceiptPdf } from "./receipt-pdf.js";

export interface EmailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
  from?: string;
  replyTo?: string;
  templateName?: string;
  attachments?: EmailAttachment[];
}

export interface EmailSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  errorCategory?: EmailErrorCategory;
  isTransient?: boolean;
  mode: EmailDeliveryMode;
}

export interface StoreEmailSenderOptions {
  from?: string;
  replyTo?: string;
}

export interface CapturedEmail extends SendEmailOptions {
  sentAt: Date;
  id: string;
}

/**
 * Sanitizes an email address for safe logging without exposing full user identity.
 * Example: "aashif@example.com" -> "a***f@example.com"
 */
/**
 * Masks recipient email address to protect customer PII in operational logs and API responses.
 * e.g., 'customer@example.com' -> 'c***r@example.com'
 */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return "***@***";
  const [local, domain] = email.split("@");
  if (!domain || !local) return "***@***";
  if (local.length <= 2) return `${local[0]}*@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

const maskEmailForLogging = maskEmail;

export class EmailService {
  private readonly config: EmailConfig;
  private readonly resendClient?: Resend;
  private capturedEmails: CapturedEmail[] = [];

  constructor(customConfig?: Partial<EmailConfig>) {
    const baseConfig = resolveEmailConfig();
    this.config = {
      ...baseConfig,
      ...customConfig,
    };

    if (this.config.mode === "resend") {
      if (!this.config.apiKey) {
        throw new MissingEmailProviderConfigurationError("RESEND_API_KEY");
      }
      this.resendClient = new Resend(this.config.apiKey);
    }
  }

  public getConfig(): Readonly<EmailConfig> {
    return { ...this.config };
  }

  /**
   * Retrieves emails captured in development or test mode.
   */
  public getCapturedEmails(): CapturedEmail[] {
    return [...this.capturedEmails];
  }

  /**
   * Returns the last captured email, or undefined if none captured.
   */
  public getLastCapturedEmail(): CapturedEmail | undefined {
    return this.capturedEmails[this.capturedEmails.length - 1];
  }

  /**
   * Clears the captured emails array (useful between tests).
   */
  public clearCapturedEmails(): void {
    this.capturedEmails = [];
  }

  /**
   * Core dispatch method. Dispatches through Resend SDK or captures in memory.
   */
  public async sendEmail(options: SendEmailOptions): Promise<EmailSendResult> {
    const fromAddress = options.from || this.config.fromEmail;
    const replyToAddress = options.replyTo || this.config.replyToEmail;
    const maskedTo = maskEmailForLogging(options.to);

    // 1. In Test or Development Mode (without live Resend credentials)
    if (this.config.mode === "test" || this.config.mode === "development" || !this.resendClient) {
      const mockId = `sim_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const record: CapturedEmail = {
        ...options,
        from: fromAddress,
        replyTo: replyToAddress,
        id: mockId,
        sentAt: new Date(),
      };
      this.capturedEmails.push(record);

      if (this.config.mode === "development") {
        console.log(
          `[EmailService:DevSimulation] Template: "${options.templateName || "custom"}" | To: ${maskedTo} | Subject: "${options.subject}"`
        );
      }

      return {
        success: true,
        messageId: mockId,
        mode: this.config.mode,
      };
    }

    // 2. Production Resend Delivery Mode
    let timeoutHandle: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => {
        const timeoutErr = new Error(`Email provider timed out after ${this.config.timeoutMs}ms.`);
        timeoutErr.name = "TimeoutError";
        reject(timeoutErr);
      }, this.config.timeoutMs);
    });

    try {
      try {
        const sendPromise = this.resendClient.emails.send({
          from: fromAddress,
          to: [options.to],
          subject: options.subject,
          html: options.html,
          text: options.text,
          replyTo: replyToAddress,
          attachments: options.attachments?.map((att) => ({
            filename: att.filename,
            content: att.content,
            content_type: att.contentType,
          })),
        });

        const response = await Promise.race([sendPromise, timeoutPromise]);
        clearTimeout(timeoutHandle);

        if (!response || response.error) {
          const safeMessage = response?.error?.message || "Unknown error from email provider";

          // If provider rejects custom sender domain because it is unverified, fall back to platform default sender while preserving replyTo
          const isDomainUnverified =
            fromAddress !== this.config.fromEmail &&
            /domain|verify|not verified|from address|sender/i.test(safeMessage);

          if (isDomainUnverified && this.resendClient) {
            console.warn(
              `[EmailService:Fallback] Custom sender '${fromAddress}' rejected by provider (${safeMessage}). Retrying with platform default sender '${this.config.fromEmail}' and replyTo '${replyToAddress}'.`
            );
            try {
              const fallbackResponse = await this.resendClient.emails.send({
                from: this.config.fromEmail,
                to: [options.to],
                subject: options.subject,
                html: options.html,
                text: options.text,
                replyTo: replyToAddress,
                attachments: options.attachments?.map((att) => ({
                  filename: att.filename,
                  content: att.content,
                  content_type: att.contentType,
                })),
              });
              if (fallbackResponse?.data?.id) {
                console.log(
                  `[EmailService:Sent] Fallback delivered via platform default sender | ID: ${fallbackResponse.data.id}`
                );
                return {
                  success: true,
                  messageId: fallbackResponse.data.id,
                  mode: "resend",
                };
              }
            } catch (fallbackErr) {
              console.error("[EmailService:FallbackError] Fallback send attempt failed:", fallbackErr);
            }
          }

          const categorized = categorizeEmailError(safeMessage);
          console.error(
            `[EmailService:Error] Delivery failed | Template: ${options.templateName || "custom"} | To: ${maskedTo} | Reason: ${safeMessage} | Category: ${categorized.category}`
          );
          return {
            success: false,
            error: safeMessage,
            errorCategory: categorized.category,
            isTransient: categorized.isTransient,
            mode: "resend",
          };
        }

        const messageId = response.data?.id;
        console.log(
          `[EmailService:Sent] Provider accepted email | Template: ${options.templateName || "custom"} | To: ${maskedTo} | ID: ${messageId}`
        );

        return {
          success: true,
          messageId,
          mode: "resend",
        };
      } catch (sendErr: unknown) {
        clearTimeout(timeoutHandle);
        throw sendErr;
      }
    } catch (err: unknown) {
      const isTimeout =
        err instanceof Error &&
        (err.name === "TimeoutError" ||
          err.name === "AbortError" ||
          err.message?.toLowerCase().includes("timeout") ||
          err.message?.toLowerCase().includes("aborted"));

      const categorized = categorizeEmailError(err);
      const safeErrorMessage = isTimeout
        ? `Email provider timed out after ${this.config.timeoutMs}ms.`
        : err instanceof Error
        ? err.message
        : "Failed to dispatch email via Resend.";

      console.error(
        `[EmailService:Exception] Delivery exception | Template: ${options.templateName || "custom"} | To: ${maskedTo} | Error: ${safeErrorMessage} | Category: ${categorized.category}`
      );

      return {
        success: false,
        error: safeErrorMessage,
        errorCategory: isTimeout ? "TIMEOUT" : categorized.category,
        isTransient: isTimeout ? true : categorized.isTransient,
        mode: "resend",
      };
    }
  }

  // --- High-Level Flow Helpers ---

  /**
   * Merchant Password Reset Flow
   */
  public async sendMerchantPasswordReset(params: {
    to: string;
    token: string;
    name?: string;
  }): Promise<EmailSendResult> {
    const resetUrl = buildMerchantPasswordResetUrl(this.config.appUrl, params.token);
    const rendered: RenderedEmail = renderMerchantPasswordResetEmail({
      to: params.to,
      recipientName: params.name,
      resetUrl,
    });

    return this.sendEmail({
      to: params.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateName: "merchant_password_reset",
    });
  }

  /**
   * Storefront Customer Password Reset Flow
   */
  public async sendStorefrontPasswordReset(params: {
    to: string;
    token: string;
    storeName: string;
    storeSlug: string;
    customerName?: string;
    from?: string;
    replyTo?: string;
  }): Promise<EmailSendResult> {
    const resetUrl = buildStorefrontPasswordResetUrl(
      this.config.appUrl,
      params.storeSlug,
      params.token
    );
    const rendered: RenderedEmail = renderStorefrontPasswordResetEmail({
      to: params.to,
      recipientName: params.customerName,
      storeName: params.storeName,
      storeSlug: params.storeSlug,
      resetUrl,
    });

    return this.sendEmail({
      to: params.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: params.from,
      replyTo: params.replyTo,
      templateName: "storefront_password_reset",
    });
  }

  /**
   * Staff Invitation Flow
   */
  public async sendStaffInvitation(params: {
    to: string;
    token: string;
    storeName: string;
    inviterName: string;
    role: string;
    expiresAt: Date | string;
    from?: string;
    replyTo?: string;
  }): Promise<EmailSendResult> {
    const inviteUrl = buildStaffInvitationUrl(this.config.appUrl, params.token);
    const rendered: RenderedEmail = renderStaffInvitationEmail({
      to: params.to,
      inviteUrl,
      storeName: params.storeName,
      inviterName: params.inviterName,
      role: params.role,
      expiresAt: params.expiresAt,
    });

    return this.sendEmail({
      to: params.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: params.from,
      replyTo: params.replyTo,
      templateName: "staff_invitation",
    });
  }

  /**
   * Staff Invitation Accepted Flow
   */
  public async sendStaffInvitationAccepted(params: {
    to: string;
    storeName: string;
    role: string;
    from?: string;
    replyTo?: string;
  }): Promise<EmailSendResult> {
    const dashboardUrl = buildMerchantDashboardUrl(this.config.appUrl);
    const rendered: RenderedEmail = renderStaffInvitationAcceptedEmail({
      to: params.to,
      storeName: params.storeName,
      role: params.role,
      dashboardUrl,
    });

    return this.sendEmail({
      to: params.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: params.from,
      replyTo: params.replyTo,
      templateName: "staff_invitation_accepted",
    });
  }

  /**
   * Staff Invitation Revoked Flow
   */
  public async sendStaffInvitationRevoked(params: {
    to: string;
    storeName: string;
    from?: string;
    replyTo?: string;
  }): Promise<EmailSendResult> {
    const rendered: RenderedEmail = renderStaffInvitationRevokedEmail({
      to: params.to,
      storeName: params.storeName,
    });

    return this.sendEmail({
      to: params.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: params.from,
      replyTo: params.replyTo,
      templateName: "staff_invitation_revoked",
    });
  }

  /**
   * Password Changed Notification Flow
   */
  public async sendPasswordChangedNotification(params: {
    to: string;
    name?: string;
    changedAt?: Date | string;
  }): Promise<EmailSendResult> {
    const rendered: RenderedEmail = renderPasswordChangedEmail({
      to: params.to,
      recipientName: params.name,
      changedAt: params.changedAt,
    });

    return this.sendEmail({
      to: params.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateName: "password_changed",
    });
  }

  /**
   * Customer Registration Welcome Flow
   */
  public async sendCustomerEmailVerification(params: {
    to: string;
    token: string;
    storeName: string;
    storeSlug: string;
    customerName?: string;
    from?: string;
    replyTo?: string;
  }): Promise<EmailSendResult> {
    const verificationUrl = buildStorefrontEmailVerificationUrl(
      this.config.appUrl,
      params.storeSlug,
      params.token,
    );
    const rendered: RenderedEmail = renderCustomerEmailVerificationEmail({
      to: params.to,
      recipientName: params.customerName,
      storeName: params.storeName,
      storeSlug: params.storeSlug,
      verificationUrl,
    });
    return this.sendEmail({
      to: params.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: params.from,
      replyTo: params.replyTo,
      templateName: "customer_email_verification",
    });
  }

  public async sendCustomerWelcome(params: {
    to: string;
    storeName: string;
    storeSlug: string;
    customerName?: string;
    from?: string;
    replyTo?: string;
  }): Promise<EmailSendResult> {
    const accountUrl = buildStorefrontAccountUrl(this.config.appUrl, params.storeSlug);
    const rendered: RenderedEmail = renderCustomerWelcomeEmail({
      to: params.to,
      storeName: params.storeName,
      storeSlug: params.storeSlug,
      accountUrl,
      recipientName: params.customerName,
    });

    return this.sendEmail({
      to: params.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: params.from,
      replyTo: params.replyTo,
      templateName: "customer_welcome",
    });
  }

  /**
   * Customer Order Confirmation Flow with attached receipt PDF
   */
  public async sendOrderConfirmation(
    props: OrderConfirmationProps,
    options?: StoreEmailSenderOptions,
  ): Promise<EmailSendResult> {
    const rendered = renderOrderConfirmationEmail(props);

    // Generate receipt PDF
    let attachments: EmailAttachment[] | undefined;
    try {
      const receiptPdfBuffer = await generateOrderReceiptPdf(props);
      attachments = [
        {
          filename: `Receipt-${props.orderNumber}.pdf`,
          content: receiptPdfBuffer,
          contentType: "application/pdf",
        },
      ];
    } catch (err) {
      console.error(
        `[EmailService:Warning] Failed to generate PDF receipt for order ${props.orderNumber}:`,
        err,
      );
    }

    return this.sendEmail({
      to: props.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: options?.from,
      replyTo: options?.replyTo,
      templateName: "order_confirmation",
      attachments,
    });
  }

  /**
   * Customer Order Fulfillment Flow
   */
  public async sendOrderFulfillment(
    props: OrderFulfillmentProps,
    options?: StoreEmailSenderOptions,
  ): Promise<EmailSendResult> {
    const rendered = renderOrderFulfillmentEmail(props);
    return this.sendEmail({
      to: props.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: options?.from,
      replyTo: options?.replyTo,
      templateName: "order_fulfillment",
    });
  }

  /**
   * Customer Order Cancellation Flow
   */
  public async sendOrderCancelled(
    props: OrderCancelledProps,
    options?: StoreEmailSenderOptions,
  ): Promise<EmailSendResult> {
    const rendered = renderOrderCancelledEmail(props);
    return this.sendEmail({
      to: props.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: options?.from,
      replyTo: options?.replyTo,
      templateName: "order_cancelled",
    });
  }

  /**
   * Customer Refund Confirmation Flow
   */
  public async sendRefundConfirmation(
    props: RefundConfirmationProps,
    options?: StoreEmailSenderOptions,
  ): Promise<EmailSendResult> {
    const rendered = renderRefundConfirmationEmail(props);
    return this.sendEmail({
      to: props.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: options?.from,
      replyTo: options?.replyTo,
      templateName: "refund_confirmation",
    });
  }

  /**
   * Merchant alert: a customer opened a return request (GAP-13)
   */
  public async sendReturnRequested(
    props: ReturnRequestedProps,
    options?: StoreEmailSenderOptions,
  ): Promise<EmailSendResult> {
    const rendered = renderReturnRequestedEmail(props);
    return this.sendEmail({
      to: props.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: options?.from,
      replyTo: options?.replyTo,
      templateName: "return_requested",
    });
  }

  /**
   * Customer Return Approved Flow
   */
  public async sendReturnApproved(
    props: ReturnApprovedProps,
    options?: StoreEmailSenderOptions,
  ): Promise<EmailSendResult> {
    const rendered = renderReturnApprovedEmail(props);
    return this.sendEmail({
      to: props.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: options?.from,
      replyTo: options?.replyTo,
      templateName: "return_approved",
    });
  }

  /**
   * Customer Return Rejected Flow
   */
  public async sendReturnRejected(
    props: ReturnRejectedProps,
    options?: StoreEmailSenderOptions,
  ): Promise<EmailSendResult> {
    const rendered = renderReturnRejectedEmail(props);
    return this.sendEmail({
      to: props.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: options?.from,
      replyTo: options?.replyTo,
      templateName: "return_rejected",
    });
  }

  /**
   * Merchant Registration Welcome Flow
   */
  public async sendMerchantWelcome(params: {
    to: string;
    name?: string;
    merchantName?: string;
  }): Promise<EmailSendResult> {
    const dashboardUrl = buildMerchantDashboardUrl(this.config.appUrl);
    const rendered: RenderedEmail = renderMerchantWelcomeEmail({
      to: params.to,
      recipientName: params.name ?? params.merchantName,
      dashboardUrl,
    });

    return this.sendEmail({
      to: params.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateName: "merchant_welcome",
    });
  }

  /**
   * Merchant New Order Flow
   */
  public async sendMerchantNewOrder(
    props: MerchantNewOrderProps,
    options?: StoreEmailSenderOptions,
  ): Promise<EmailSendResult> {
    const rendered = renderMerchantNewOrderEmail(props);
    return this.sendEmail({
      to: props.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: options?.from,
      replyTo: options?.replyTo,
      templateName: "merchant_new_order",
    });
  }

  /**
   * Merchant Low-Stock Alert Flow
   */
  public async sendMerchantLowStock(
    props: MerchantLowStockProps,
    options?: StoreEmailSenderOptions,
  ): Promise<EmailSendResult> {
    const rendered = renderMerchantLowStockEmail(props);
    return this.sendEmail({
      to: props.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: options?.from,
      replyTo: options?.replyTo,
      templateName: "merchant_low_stock",
    });
  }

  /**
   * Abandoned Cart Recovery Flow (GAP-15)
   */
  public async sendAbandonedCartRecovery(
    props: AbandonedCartRecoveryProps,
    options?: StoreEmailSenderOptions,
  ): Promise<EmailSendResult> {
    const rendered = renderAbandonedCartRecoveryEmail(props);
    return this.sendEmail({
      to: props.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: options?.from,
      replyTo: options?.replyTo,
      templateName: "abandoned_cart_recovery",
    });
  }

  /**
   * Gift Card Delivery Email Flow
   */
  public async sendGiftCardDelivery(
    props: GiftCardDeliveryProps,
    options?: StoreEmailSenderOptions,
  ): Promise<EmailSendResult> {
    const rendered = renderGiftCardDeliveryEmail(props);
    return this.sendEmail({
      to: props.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: options?.from,
      replyTo: options?.replyTo,
      templateName: "gift_card_delivery",
    });
  }
}

/**
 * Global singleton instance for application use.
 */
let defaultEmailService: EmailService | null = null;

export function getEmailService(): EmailService {
  if (!defaultEmailService) {
    defaultEmailService = new EmailService();
  }
  return defaultEmailService;
}

/**
 * Resets the default email service instance (useful in tests).
 */
export function resetEmailService(customInstance?: EmailService): void {
  defaultEmailService = customInstance ?? null;
}
