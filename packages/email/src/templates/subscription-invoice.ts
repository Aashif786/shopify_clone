import { escapeHtml, renderEmailBaseLayout } from "./base-layout.js";
import { formatCurrency, formatDate } from "./formatters.js";
import type {
  RenderedEmail,
  SubscriptionInvoiceProps,
  SubscriptionNotificationKind,
} from "./types.js";

function kindCopy(
  kind: SubscriptionNotificationKind,
  planName: string,
  invoiceNumber: string,
  isDemo: boolean,
): { headline: string; subject: string; lead: string; actionText: string } {
  const demoTag = isDemo ? "[DEMO] " : "";
  switch (kind) {
    case "SUBSCRIPTION_EXPIRING":
      return {
        headline: "Subscription Renewal Reminder",
        subject: `${demoTag}Action Needed: Your ${planName} subscription is expiring soon`,
        lead: `Your <strong>${escapeHtml(planName)}</strong> subscription is approaching the end of its current billing period.`,
        actionText: "Manage Subscription",
      };
    case "SUBSCRIPTION_PAYMENT_FAILED":
      return {
        headline: "Subscription Payment Failed",
        subject: `${demoTag}Payment Failed: Action required for ${planName} (${invoiceNumber})`,
        lead: `We could not collect payment for invoice <strong>${escapeHtml(invoiceNumber)}</strong> on your <strong>${escapeHtml(planName)}</strong> plan.`,
        actionText: "Retry Payment",
      };
    case "STORE_SUSPENDED":
      return {
        headline: "Store Billing Grace Period Notice",
        subject: `${demoTag}Store Suspended: Please settle invoice ${invoiceNumber}`,
        lead: `Your storefront has been suspended due to an unpaid balance on invoice <strong>${escapeHtml(invoiceNumber)}</strong> (${escapeHtml(planName)}).`,
        actionText: "Pay Invoice Now",
      };
    case "SUBSCRIPTION_INVOICE":
    default:
      return {
        headline: "Subscription Invoice",
        subject: `${demoTag}Subscription Invoice ${invoiceNumber} for ${planName}`,
        lead: `Here is your billing statement for <strong>${escapeHtml(planName)}</strong> (Invoice <strong>${escapeHtml(invoiceNumber)}</strong>).`,
        actionText: "View Billing & Invoices",
      };
  }
}

export function renderSubscriptionInvoiceEmail(
  props: SubscriptionInvoiceProps,
): RenderedEmail {
  const kind: SubscriptionNotificationKind =
    props.notificationKind ?? "SUBSCRIPTION_INVOICE";
  const isDemo = Boolean(props.isDemo);
  const currency = (props.currency || "INR").toUpperCase();
  const orgName = props.organizationName?.trim() || "CALCart Merchant";
  const recipient = props.recipientName ? escapeHtml(props.recipientName) : "there";
  const copy = kindCopy(kind, props.planName, props.invoiceNumber, isDemo);

  const subtotalStr =
    typeof props.subtotalAmount === "number"
      ? formatCurrency(props.subtotalAmount, currency)
      : formatCurrency(props.totalAmount - (props.taxAmount ?? 0), currency);
  const taxStr =
    typeof props.taxAmount === "number" && props.taxAmount > 0
      ? formatCurrency(props.taxAmount, currency)
      : null;
  const totalStr = formatCurrency(props.totalAmount, currency);

  const periodStr =
    props.periodStart || props.periodEnd
      ? `${props.periodStart ? formatDate(props.periodStart) : "—"} to ${props.periodEnd ? formatDate(props.periodEnd) : "—"}`
      : null;

  const statusBadge = escapeHtml((props.status || "PAID").toUpperCase());

  const demoBanner = isDemo
    ? `<div style="margin: 0 0 16px 0; padding: 12px 14px; background-color: #fef3c7; border: 1px dashed #d97706; border-radius: 6px; color: #78350f; font-size: 13px; font-weight: 600;">
        SIMULATED / DEMO TRANSACTION — Non-production test billing statement. No real funds were charged.
       </div>`
    : "";

  const failureBlock =
    props.failureReason && kind !== "SUBSCRIPTION_INVOICE"
      ? `<div style="margin: 16px 0; padding: 12px 14px; background-color: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; color: #991b1b; font-size: 13px;">
          <strong>Reason:</strong> ${escapeHtml(props.failureReason)}
         </div>`
      : "";

  const contentHtml = `
    ${demoBanner}
    <p>Hello ${recipient},</p>
    <p>${copy.lead}</p>
    ${failureBlock}

    <div style="margin: 20px 0; padding: 16px 20px; background-color: #fafafa; border-radius: 8px; border: 1px solid #f4f4f5;">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
        <tr>
          <td style="color: #71717a; padding: 4px 0;">Organization:</td>
          <td align="right" style="color: #18181b; font-weight: 600; padding: 4px 0;">${escapeHtml(orgName)}</td>
        </tr>
        <tr>
          <td style="color: #71717a; padding: 4px 0;">Invoice Number:</td>
          <td align="right" style="color: #18181b; font-weight: 600; padding: 4px 0;">${escapeHtml(props.invoiceNumber)}</td>
        </tr>
        <tr>
          <td style="color: #71717a; padding: 4px 0;">Plan:</td>
          <td align="right" style="color: #18181b; padding: 4px 0;">${escapeHtml(props.planName)}${props.billingCycle ? ` (${escapeHtml(props.billingCycle)})` : ""}</td>
        </tr>
        <tr>
          <td style="color: #71717a; padding: 4px 0;">Status:</td>
          <td align="right" style="color: #18181b; font-weight: 600; padding: 4px 0;">${statusBadge}${props.paymentProvider ? ` · ${escapeHtml(props.paymentProvider.toUpperCase())}` : ""}</td>
        </tr>
        ${periodStr ? `<tr><td style="color: #71717a; padding: 4px 0;">Billing Period:</td><td align="right" style="color: #52525b; padding: 4px 0;">${escapeHtml(periodStr)}</td></tr>` : ""}
        ${props.issuedAt ? `<tr><td style="color: #71717a; padding: 4px 0;">Issued On:</td><td align="right" style="color: #52525b; padding: 4px 0;">${formatDate(props.issuedAt)}</td></tr>` : ""}
        ${props.dueAt ? `<tr><td style="color: #71717a; padding: 4px 0;">Due By:</td><td align="right" style="color: #52525b; padding: 4px 0;">${formatDate(props.dueAt)}</td></tr>` : ""}
      </table>
    </div>

    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top: 16px; font-size: 14px; color: #52525b;">
      <tr>
        <td style="padding: 4px 0;">Subscription Subtotal</td>
        <td align="right" style="padding: 4px 0; color: #18181b;">${subtotalStr}</td>
      </tr>
      ${taxStr ? `<tr><td style="padding: 4px 0;">GST / Tax</td><td align="right" style="padding: 4px 0; color: #18181b;">${taxStr}</td></tr>` : ""}
      <tr>
        <td style="padding: 12px 0 4px 0; border-top: 2px solid #e4e4e7; font-weight: 700; font-size: 16px; color: #18181b;">Total</td>
        <td align="right" style="padding: 12px 0 4px 0; border-top: 2px solid #e4e4e7; font-weight: 700; font-size: 16px; color: #18181b;">${totalStr}</td>
      </tr>
    </table>
  `;

  const html = renderEmailBaseLayout({
    brandTitle: props.sellerName || "CALCart",
    headline: copy.headline,
    contentHtml,
    actionText: props.billingPortalUrl ? copy.actionText : undefined,
    actionUrl: props.billingPortalUrl,
    preheader: `${copy.headline}: ${props.invoiceNumber} (${totalStr})`,
    footerText: `Sent by <strong>${escapeHtml(props.sellerName || "CALCart")}</strong> Billing.`,
    footerSubtext: isDemo
      ? "Simulated demo billing document for non-production verification."
      : "Questions about your subscription invoice? Reply to this email for billing support.",
  });

  const text = `${copy.headline}
${props.sellerName || "CALCart"} (${orgName})
${isDemo ? "\nSIMULATED / DEMO TRANSACTION - Non-production test billing statement.\n" : ""}
Hello ${props.recipientName || "there"},

Invoice: ${props.invoiceNumber}
Plan: ${props.planName}${props.billingCycle ? ` (${props.billingCycle})` : ""}
Status: ${(props.status || "PAID").toUpperCase()}${props.paymentProvider ? ` (${props.paymentProvider.toUpperCase()})` : ""}
${periodStr ? `Billing Period: ${periodStr}\n` : ""}${props.failureReason ? `Reason: ${props.failureReason}\n` : ""}Subtotal: ${subtotalStr}
${taxStr ? `GST / Tax: ${taxStr}\n` : ""}Total: ${totalStr}
${props.billingPortalUrl ? `\nManage billing: ${props.billingPortalUrl}\n` : ""}`;

  return { subject: copy.subject, html, text };
}
