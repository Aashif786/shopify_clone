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
import { renderSubscriptionInvoiceEmail } from "./templates/subscription-invoice.js";
import type { SubscriptionInvoiceProps } from "./templates/types.js";
import {
  buildMerchantDashboardUrl,
  buildMerchantPasswordResetUrl,
  buildStaffInvitationUrl,
  buildStorefrontAccountUrl,
  buildStorefrontEmailVerificationUrl,
  buildStorefrontPasswordResetUrl,
} from "./url-builder.js";

import {
  generateOrderReceiptPdf,
  generateSubscriptionInvoicePdf,
} from "./receipt-pdf.js";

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

const SIMPLE_EMAIL_REGEX = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const ANGLE_ADDRESS_REGEX = /^(.*?)<([^<>]+)>$/;

function sanitizeHeaderText(value: string): string {
  return value.replace(/[\r\n\0]+/g, " ").trim();
}

function redactSecrets(message: string): string {
  return message.replace(/\bre_[A-Za-z0-9_-]{6,}\b/g, "re_***");
}

/**
 * Formats an email sender (`Name <addr>` or `addr`) safely for RFC 5322 / Resend.
 * Quotes the display name when it contains RFC 5322 special characters.
 */
export function formatSenderAddress(rawFrom: string): string {
  const cleaned = sanitizeHeaderText(rawFrom);
  const match = cleaned.match(ANGLE_ADDRESS_REGEX);
  if (!match) {
    return cleaned;
  }

  const rawDisplay = match[1]?.trim() ?? "";
  const address = match[2]?.trim() ?? "";
  if (!rawDisplay) {
    return address;
  }

  const unquoted =
    rawDisplay.startsWith('"') && rawDisplay.endsWith('"') && rawDisplay.length >= 2
      ? rawDisplay.slice(1, -1).replace(/\\(["\\])/g, "$1").trim()
      : rawDisplay;

  if (!unquoted) {
    return address;
  }

  if (/[(),.:;<>@[\]\\"]/.test(unquoted)) {
    const escaped = unquoted.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    return `"${escaped}" <${address}>`;
  }

  return `${unquoted} <${address}>`;
}

/**
 * Sanitizes and validates a Reply-To address so malformed settings do not fail sends.
 */
export function sanitizeReplyToAddress(rawReplyTo?: string): string | undefined {
  if (!rawReplyTo) return undefined;
  const cleaned = sanitizeHeaderText(rawReplyTo);
  if (!cleaned) return undefined;

  const angleMatch = cleaned.match(ANGLE_ADDRESS_REGEX);
  if (angleMatch) {
    const address = angleMatch[2]?.trim() ?? "";
    if (!SIMPLE_EMAIL_REGEX.test(address)) return undefined;
    return formatSenderAddress(cleaned);
  }

  return SIMPLE_EMAIL_REGEX.test(cleaned) ? cleaned : undefined;
}

function isCustomSenderRejection(
  fromAddress: string,
  defaultFromAddress: string,
  error?: { message?: string; name?: string } | null
): boolean {
  if (fromAddress === defaultFromAddress || !error) {
    return false;
  }
  const message = error.message || "";
  const name = error.name || "";
  if (/api key/i.test(message)) {
    return false;
  }
  if (/invalid recipient|missing recipient|invalid `to`|`to` field/i.test(message)) {
    return false;
  }
  return (
    name === "invalid_from_address" ||
    /domain|verify|not verified|from address|from field|`from`|\bfrom\b|sender|not allowed|unauthorized/i.test(
      message
    )
  );
}

interface ResendSendPayload {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer | string;
    content_type?: string;
  }>;
}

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

  private async sendViaResendWithTimeout(payload: ResendSendPayload) {
    let timeoutHandle: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => {
        const timeoutErr = new Error(`Email provider timed out after ${this.config.timeoutMs}ms.`);
        timeoutErr.name = "TimeoutError";
        reject(timeoutErr);
      }, this.config.timeoutMs);
    });

    try {
      const sendPromise = this.resendClient!.emails.send(payload);
      return await Promise.race([sendPromise, timeoutPromise]);
    } finally {
      clearTimeout(timeoutHandle);
    }
  }

  private async dispatchFallbackWithDefaultSender(
    payload: ResendSendPayload,
    hadCustomReplyTo: boolean
  ): Promise<{ success: true; messageId: string } | { success: false; error: string }> {
    let fallbackResponse = await this.sendViaResendWithTimeout(payload);

    // Resend defaults to 2 req/s; an immediate fallback after a rejected custom-sender call can hit 429
    if (
      (!fallbackResponse || fallbackResponse.error) &&
      /rate limit|too many requests|429/i.test(fallbackResponse?.error?.message || "")
    ) {
      await new Promise((resolve) => setTimeout(resolve, 650));
      fallbackResponse = await this.sendViaResendWithTimeout(payload);
    }

    // If a custom tenant replyTo field itself caused rejection, retry once with platform replyTo
    if (
      hadCustomReplyTo &&
      (!fallbackResponse || fallbackResponse.error) &&
      /reply_to|replyto|reply-to/i.test(fallbackResponse?.error?.message || "")
    ) {
      fallbackResponse = await this.sendViaResendWithTimeout({
        ...payload,
        replyTo: sanitizeReplyToAddress(this.config.replyToEmail),
      });
    }

    if (fallbackResponse && !fallbackResponse.error && fallbackResponse.data?.id) {
      return { success: true, messageId: fallbackResponse.data.id };
    }

    return {
      success: false,
      error: redactSecrets(
        fallbackResponse?.error?.message || "Fallback delivery failed without a message ID"
      ),
    };
  }

  /**
   * Core dispatch method. Dispatches through Resend SDK or captures in memory.
   */
  public async sendEmail(options: SendEmailOptions): Promise<EmailSendResult> {
    const defaultFromAddress = formatSenderAddress(this.config.fromEmail);
    const fromAddress = options.from ? formatSenderAddress(options.from) : defaultFromAddress;
    const customReplyTo = sanitizeReplyToAddress(options.replyTo);
    const platformReplyTo = sanitizeReplyToAddress(this.config.replyToEmail);
    const replyToAddress = customReplyTo ?? platformReplyTo;
    const subject = sanitizeHeaderText(options.subject);
    const maskedTo = maskEmailForLogging(options.to);

    // 1. In Test or Development Mode (without live Resend credentials)
    if (this.config.mode === "test" || this.config.mode === "development" || !this.resendClient) {
      const mockId = `sim_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const record: CapturedEmail = {
        ...options,
        subject,
        from: fromAddress,
        replyTo: replyToAddress,
        id: mockId,
        sentAt: new Date(),
      };
      this.capturedEmails.push(record);

      if (this.config.mode === "development") {
        console.log(
          `[EmailService:DevSimulation] Template: "${options.templateName || "custom"}" | To: ${maskedTo} | Subject: "${subject}"`
        );
      }

      return {
        success: true,
        messageId: mockId,
        mode: this.config.mode,
      };
    }

    // 2. Production Resend Delivery Mode
    const mappedAttachments = options.attachments?.map((att) => ({
      filename: att.filename,
      content: att.content,
      content_type: att.contentType,
    }));

    try {
      const response = await this.sendViaResendWithTimeout({
        from: fromAddress,
        to: [options.to],
        subject,
        html: options.html,
        text: options.text,
        replyTo: replyToAddress,
        attachments: mappedAttachments,
      });

      if (!response || response.error) {
        const primaryErrorMsg = redactSecrets(
          response?.error?.message || "Unknown error from email provider"
        );
        let finalErrorMessage = primaryErrorMsg;

        // If provider rejects custom sender (unverified domain or invalid display format), fall back to platform default sender while preserving replyTo
        if (
          isCustomSenderRejection(fromAddress, defaultFromAddress, response?.error) &&
          this.resendClient
        ) {
          console.warn(
            `[EmailService:Fallback] Custom sender '${fromAddress}' rejected by provider (${primaryErrorMsg}). Retrying with platform default sender '${defaultFromAddress}' and replyTo '${replyToAddress}'.`
          );
          try {
            const fallbackResult = await this.dispatchFallbackWithDefaultSender(
              {
                from: defaultFromAddress,
                to: [options.to],
                subject,
                html: options.html,
                text: options.text,
                replyTo: replyToAddress,
                attachments: mappedAttachments,
              },
              Boolean(customReplyTo && customReplyTo !== platformReplyTo)
            );
            if (fallbackResult.success) {
              console.log(
                `[EmailService:Sent] Fallback delivered via platform default sender | ID: ${fallbackResult.messageId}`
              );
              return {
                success: true,
                messageId: fallbackResult.messageId,
                mode: "resend",
              };
            }
            finalErrorMessage = fallbackResult.error;
            console.error(
              `[EmailService:FallbackError] Fallback delivery via '${defaultFromAddress}' failed: ${finalErrorMessage}`
            );
          } catch (fallbackErr) {
            console.error("[EmailService:FallbackError] Fallback send attempt failed:", fallbackErr);
            if (fallbackErr instanceof Error && fallbackErr.message) {
              finalErrorMessage = redactSecrets(fallbackErr.message);
            }
          }
        }

        const categorized = categorizeEmailError(finalErrorMessage);
        console.error(
          `[EmailService:Error] Delivery failed | Template: ${options.templateName || "custom"} | To: ${maskedTo} | Reason: ${finalErrorMessage} | Category: ${categorized.category}`
        );
        return {
          success: false,
          error: finalErrorMessage,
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
    } catch (err: unknown) {
      const isTimeout =
        err instanceof Error &&
        (err.name === "TimeoutError" ||
          err.name === "AbortError" ||
          err.message?.toLowerCase().includes("timeout") ||
          err.message?.toLowerCase().includes("aborted"));

      const categorized = categorizeEmailError(err);
      const safeErrorMessage = redactSecrets(
        isTimeout
          ? `Email provider timed out after ${this.config.timeoutMs}ms.`
          : err instanceof Error
          ? err.message
          : "Failed to dispatch email via Resend."
      );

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

  /**
   * Organization Subscription Invoice / Billing Lifecycle Email with attached PDF
   */
  public async sendSubscriptionInvoice(
    props: SubscriptionInvoiceProps,
    options?: StoreEmailSenderOptions,
  ): Promise<EmailSendResult> {
    const rendered = renderSubscriptionInvoiceEmail(props);

    let attachments: EmailAttachment[] | undefined;
    if (
      props.invoiceNumber &&
      (props.notificationKind === undefined ||
        props.notificationKind === "SUBSCRIPTION_INVOICE")
    ) {
      try {
        const pdfBuffer = await generateSubscriptionInvoicePdf(props);
        attachments = [
          {
            filename: `Subscription-Invoice-${props.invoiceNumber.replace(/[^A-Za-z0-9._-]/g, "-")}.pdf`,
            content: pdfBuffer,
            contentType: "application/pdf",
          },
        ];
      } catch (err) {
        console.error(
          `[EmailService:Warning] Failed to generate subscription invoice PDF for ${props.invoiceNumber}:`,
          err,
        );
      }
    }

    return this.sendEmail({
      to: props.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      from: options?.from,
      replyTo: options?.replyTo,
      templateName: (props.notificationKind || "SUBSCRIPTION_INVOICE").toLowerCase(),
      attachments,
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
