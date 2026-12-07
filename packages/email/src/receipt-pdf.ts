import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { formatCurrency, formatDate } from "./templates/formatters.js";
import type {
  OrderConfirmationProps,
  SubscriptionInvoiceProps,
} from "./templates/types.js";

/**
 * Standard Helvetica uses WinAnsi encoding which cannot encode characters
 * such as U+20B9 (Indian Rupee ₹). Normalise before drawing PDF text.
 */
function pdfSafeText(value: string): string {
  return value
    .replace(/\u20b9\s?/g, "INR ")
    .replace(/[^\x20-\x7e\xa0-\xff]/g, " ");
}

function formatPdfCurrency(
  cents: number | null | undefined,
  currency: string,
): string {
  return pdfSafeText(formatCurrency(cents, currency));
}

function resolvePdfPaymentStatus(props: OrderConfirmationProps): {
  label: string;
  color: ReturnType<typeof rgb>;
} {
  const status = (props.paymentStatus || "").trim().toUpperCase();
  const provider = (props.paymentProvider || "").trim().toUpperCase();

  if (status === "PAID" || status === "CAPTURED") {
    return {
      label: provider === "COD" ? "PAID (CASH COLLECTED)" : "PAID",
      color: rgb(0.08, 0.6, 0.3),
    };
  }
  if (status === "PARTIALLY_REFUNDED" || status === "REFUNDED") {
    return {
      label: status.replace(/_/g, " "),
      color: rgb(0.35, 0.35, 0.42),
    };
  }
  if (status === "FAILED" || status === "CANCELLED") {
    return {
      label: status,
      color: rgb(0.75, 0.15, 0.15),
    };
  }
  if (status === "PENDING" || status === "AUTHORIZED" || provider === "COD") {
    return {
      label: provider === "COD" ? "PENDING (CASH ON DELIVERY)" : status || "PENDING",
      color: rgb(0.76, 0.45, 0.04),
    };
  }
  // Legacy callers without paymentStatus default to PAID only if an official invoice number exists,
  // otherwise record CONFIRMED without claiming completed payment.
  if (props.invoiceNumber) {
    return { label: "PAID", color: rgb(0.08, 0.6, 0.3) };
  }
  return { label: "CONFIRMED", color: rgb(0.24, 0.24, 0.28) };
}

/**
 * Generates an official, clean, professional PDF order receipt/tax summary.
 * Designed with standard dimensions (A4/Letter), typography, line items table,
 * tax & shipping breakdown, and store identification.
 */
export async function generateOrderReceiptPdf(
  props: OrderConfirmationProps,
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 dimensions in points
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const primaryColor = rgb(0.09, 0.09, 0.11); // #18181b
  const mutedColor = rgb(0.44, 0.44, 0.48); // #71717a
  const borderColor = rgb(0.89, 0.89, 0.91); // #e4e4e7
  const accentColor = rgb(0.12, 0.44, 0.99); // #1f70fa
  const lightBgColor = rgb(0.97, 0.97, 0.98); // #f8f8f9

  const currency = props.currency.toUpperCase();
  const margin = 40;
  let cursorY = height - 45;

  if (props.isDemo) {
    page.drawRectangle({
      x: margin,
      y: cursorY - 6,
      width: width - margin * 2,
      height: 22,
      color: rgb(0.99, 0.95, 0.78),
      borderColor: rgb(0.85, 0.47, 0.02),
      borderWidth: 0.75,
    });
    page.drawText("SIMULATED / DEMO PAYMENT - NON-PRODUCTION TEST RECEIPT (NO LIVE CHARGE)", {
      x: margin + 10,
      y: cursorY + 1,
      size: 8.5,
      font: fontBold,
      color: rgb(0.47, 0.21, 0.06),
    });
    cursorY -= 32;
  }

  // Header Bar / Store Name
  page.drawText(props.storeName.toUpperCase(), {
    x: margin,
    y: cursorY,
    size: 18,
    font: fontBold,
    color: primaryColor,
  });

  const rightHeaderLabel =
    props.documentType === "TAX_INVOICE" ? "TAX INVOICE SUMMARY" : "ORDER RECEIPT";
  page.drawText(rightHeaderLabel, {
    x: width - margin - (rightHeaderLabel.length * 7.2),
    y: cursorY,
    size: 13,
    font: fontBold,
    color: accentColor,
  });

  cursorY -= 20;

  // Divider line
  page.drawLine({
    start: { x: margin, y: cursorY },
    end: { x: width - margin, y: cursorY },
    thickness: 1,
    color: borderColor,
  });

  cursorY -= 25;

  // Metadata block: Order details left, Customer/Shipping right
  const orderDateStr = props.orderDate ? formatDate(props.orderDate) : formatDate(new Date());
  const statusDisplay = resolvePdfPaymentStatus(props);

  // Left Column (Order metadata)
  page.drawText("Order Number:", { x: margin, y: cursorY, size: 9, font: fontRegular, color: mutedColor });
  page.drawText(`#${props.orderNumber}`, { x: margin + 82, y: cursorY, size: 9, font: fontBold, color: primaryColor });

  cursorY -= 15;
  page.drawText("Order Date:", { x: margin, y: cursorY, size: 9, font: fontRegular, color: mutedColor });
  page.drawText(orderDateStr, { x: margin + 82, y: cursorY, size: 9, font: fontRegular, color: primaryColor });

  cursorY -= 15;
  page.drawText("Payment Status:", { x: margin, y: cursorY, size: 9, font: fontRegular, color: mutedColor });
  page.drawText(statusDisplay.label, { x: margin + 82, y: cursorY, size: 9, font: fontBold, color: statusDisplay.color });

  if (props.paymentProvider) {
    cursorY -= 15;
    page.drawText("Method:", { x: margin, y: cursorY, size: 9, font: fontRegular, color: mutedColor });
    page.drawText(props.paymentProvider.toUpperCase(), { x: margin + 82, y: cursorY, size: 9, font: fontRegular, color: primaryColor });
  }

  if (props.invoiceNumber) {
    cursorY -= 15;
    page.drawText("Document No:", { x: margin, y: cursorY, size: 9, font: fontRegular, color: mutedColor });
    page.drawText(props.invoiceNumber, { x: margin + 82, y: cursorY, size: 9, font: fontBold, color: primaryColor });
  }

  // Right Column (Recipient & Shipping)
  let rightY = cursorY + 30;
  const rightX = width / 2 + 30;

  page.drawText("Billed / Shipped To:", { x: rightX, y: rightY, size: 9, font: fontBold, color: primaryColor });
  rightY -= 14;

  const recipient = props.recipientName || props.to;
  page.drawText(recipient, { x: rightX, y: rightY, size: 9, font: fontRegular, color: primaryColor });
  rightY -= 12;

  if (props.shippingAddress) {
    const addr = props.shippingAddress;
    const addrParts = [
      addr.addressLine1,
      addr.addressLine2,
      [addr.city, addr.state, addr.postalCode].filter(Boolean).join(", "),
      addr.country,
    ].filter(Boolean);

    for (const part of addrParts) {
      if (part) {
        page.drawText(part, { x: rightX, y: rightY, size: 8.5, font: fontRegular, color: mutedColor });
        rightY -= 11;
      }
    }
  }

  cursorY = Math.min(cursorY - 25, rightY - 15);

  // Line Items Table Header
  const tableTop = cursorY;
  page.drawRectangle({
    x: margin,
    y: tableTop - 4,
    width: width - margin * 2,
    height: 20,
    color: lightBgColor,
    borderColor: borderColor,
    borderWidth: 0.5,
  });

  page.drawText("ITEM DESCRIPTION", { x: margin + 8, y: tableTop + 2, size: 8, font: fontBold, color: primaryColor });
  page.drawText("QTY", { x: width - margin - 180, y: tableTop + 2, size: 8, font: fontBold, color: primaryColor });
  page.drawText("UNIT PRICE", { x: width - margin - 120, y: tableTop + 2, size: 8, font: fontBold, color: primaryColor });
  page.drawText("TOTAL", { x: width - margin - 50, y: tableTop + 2, size: 8, font: fontBold, color: primaryColor });

  cursorY -= 22;

  // Line items
  for (const item of props.items) {
    const title = pdfSafeText(item.name + (item.variantTitle ? ` (${item.variantTitle})` : ""));
    const truncatedTitle = title.length > 45 ? `${title.slice(0, 42)}...` : title;

    page.drawText(truncatedTitle, { x: margin + 8, y: cursorY, size: 8.5, font: fontRegular, color: primaryColor });
    page.drawText(String(item.quantity), { x: width - margin - 175, y: cursorY, size: 8.5, font: fontRegular, color: primaryColor });
    page.drawText(formatPdfCurrency(item.unitPrice, currency), { x: width - margin - 120, y: cursorY, size: 8.5, font: fontRegular, color: primaryColor });
    page.drawText(formatPdfCurrency(item.lineTotal, currency), { x: width - margin - 50, y: cursorY, size: 8.5, font: fontBold, color: primaryColor });

    cursorY -= 6;
    page.drawLine({
      start: { x: margin, y: cursorY },
      end: { x: width - margin, y: cursorY },
      thickness: 0.5,
      color: borderColor,
    });
    cursorY -= 14;
  }

  cursorY -= 10;

  // Financial Summary Section (Right aligned)
  const summaryLeft = width - margin - 200;
  const summaryRight = width - margin;

  const drawSummaryLine = (label: string, value: string, isTotal = false) => {
    const safeLabel = pdfSafeText(label);
    const safeValue = pdfSafeText(value);
    page.drawText(safeLabel, {
      x: summaryLeft,
      y: cursorY,
      size: isTotal ? 10 : 8.5,
      font: isTotal ? fontBold : fontRegular,
      color: isTotal ? primaryColor : mutedColor,
    });

    const valWidth = fontBold.widthOfTextAtSize(safeValue, isTotal ? 10 : 8.5);
    page.drawText(safeValue, {
      x: summaryRight - valWidth,
      y: cursorY,
      size: isTotal ? 10 : 8.5,
      font: fontBold,
      color: isTotal ? primaryColor : primaryColor,
    });

    cursorY -= isTotal ? 18 : 14;
  };

  drawSummaryLine("Subtotal:", formatPdfCurrency(props.subtotal, currency));

  if (props.discountTotal && props.discountTotal > 0) {
    drawSummaryLine("Discount:", `-${formatPdfCurrency(props.discountTotal, currency)}`);
  }

  if (props.shippingTotal !== undefined) {
    drawSummaryLine("Shipping & Handling:", formatPdfCurrency(props.shippingTotal, currency));
  }

  if (props.taxTotal !== undefined && props.taxTotal > 0) {
    drawSummaryLine("Taxes (GST):", formatPdfCurrency(props.taxTotal, currency));
  }

  cursorY -= 2;
  page.drawLine({
    start: { x: summaryLeft, y: cursorY + 4 },
    end: { x: summaryRight, y: cursorY + 4 },
    thickness: 1,
    color: primaryColor,
  });

  cursorY -= 6;
  drawSummaryLine("Grand Total:", formatPdfCurrency(props.grandTotal, currency), true);

  if (props.storedValueRedeemed && props.storedValueRedeemed > 0) {
    drawSummaryLine(
      "Gift Card / Store Credit:",
      `-${formatPdfCurrency(props.storedValueRedeemed, currency)}`,
    );
  }

  // Footer / Notice
  cursorY = 55;
  page.drawLine({
    start: { x: margin, y: cursorY + 15 },
    end: { x: width - margin, y: cursorY + 15 },
    thickness: 0.5,
    color: borderColor,
  });

  page.drawText(`Thank you for shopping with ${props.storeName}!`, {
    x: margin,
    y: cursorY,
    size: 8.5,
    font: fontBold,
    color: primaryColor,
  });

  page.drawText(
    props.isDemo
      ? "Simulated demo receipt generated in non-production testing mode."
      : "This official electronic receipt serves as proof of purchase and confirmation for your order records.",
    {
      x: margin,
      y: cursorY - 12,
      size: 7.5,
      font: fontRegular,
      color: mutedColor,
    },
  );

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

/**
 * Generates a PDF billing invoice for SaaS / merchant organization subscriptions.
 */
export async function generateSubscriptionInvoicePdf(
  props: SubscriptionInvoiceProps,
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const primaryColor = rgb(0.09, 0.09, 0.11);
  const mutedColor = rgb(0.44, 0.44, 0.48);
  const borderColor = rgb(0.89, 0.89, 0.91);
  const accentColor = rgb(0.12, 0.44, 0.99);
  const lightBgColor = rgb(0.97, 0.97, 0.98);

  const currency = (props.currency || "INR").toUpperCase();
  const margin = 40;
  let cursorY = height - 45;

  if (props.isDemo) {
    page.drawRectangle({
      x: margin,
      y: cursorY - 6,
      width: width - margin * 2,
      height: 22,
      color: rgb(0.99, 0.95, 0.78),
      borderColor: rgb(0.85, 0.47, 0.02),
      borderWidth: 0.75,
    });
    page.drawText(
      "SIMULATED / DEMO SUBSCRIPTION INVOICE - NOT A STATUTORY TAX DOCUMENT",
      {
        x: margin + 10,
        y: cursorY + 1,
        size: 8.5,
        font: fontBold,
        color: rgb(0.47, 0.21, 0.06),
      },
    );
    cursorY -= 32;
  }

  const sellerName = pdfSafeText((props.sellerName || "CALCart").toUpperCase());
  page.drawText(sellerName, {
    x: margin,
    y: cursorY,
    size: 18,
    font: fontBold,
    color: primaryColor,
  });
  page.drawText("SUBSCRIPTION INVOICE", {
    x: width - margin - 155,
    y: cursorY,
    size: 13,
    font: fontBold,
    color: accentColor,
  });

  cursorY -= 20;
  page.drawLine({
    start: { x: margin, y: cursorY },
    end: { x: width - margin, y: cursorY },
    thickness: 1,
    color: borderColor,
  });

  cursorY -= 24;
  page.drawText("Invoice Number:", { x: margin, y: cursorY, size: 9, font: fontRegular, color: mutedColor });
  page.drawText(pdfSafeText(props.invoiceNumber), { x: margin + 90, y: cursorY, size: 9, font: fontBold, color: primaryColor });

  cursorY -= 15;
  page.drawText("Issued Date:", { x: margin, y: cursorY, size: 9, font: fontRegular, color: mutedColor });
  page.drawText(pdfSafeText(formatDate(props.issuedAt ?? new Date())), { x: margin + 90, y: cursorY, size: 9, font: fontRegular, color: primaryColor });

  cursorY -= 15;
  page.drawText("Status:", { x: margin, y: cursorY, size: 9, font: fontRegular, color: mutedColor });
  page.drawText(pdfSafeText((props.status || "PAID").toUpperCase()), { x: margin + 90, y: cursorY, size: 9, font: fontBold, color: primaryColor });

  const rightX = width / 2 + 20;
  let rightY = cursorY + 30;
  page.drawText("Billed Organization:", { x: rightX, y: rightY, size: 9, font: fontBold, color: primaryColor });
  rightY -= 14;
  page.drawText(pdfSafeText(props.organizationName || props.organizationId), { x: rightX, y: rightY, size: 9, font: fontRegular, color: primaryColor });
  if (props.buyerGstin) {
    rightY -= 12;
    page.drawText(pdfSafeText(`GSTIN: ${props.buyerGstin}`), { x: rightX, y: rightY, size: 8.5, font: fontRegular, color: mutedColor });
  }
  if (props.buyerAddress) {
    rightY -= 12;
    page.drawText(pdfSafeText(props.buyerAddress.slice(0, 52)), { x: rightX, y: rightY, size: 8.5, font: fontRegular, color: mutedColor });
  }

  cursorY = Math.min(cursorY - 30, rightY - 20);
  page.drawRectangle({
    x: margin,
    y: cursorY - 4,
    width: width - margin * 2,
    height: 20,
    color: lightBgColor,
    borderColor,
    borderWidth: 0.5,
  });
  page.drawText("SUBSCRIPTION PLAN", { x: margin + 8, y: cursorY + 2, size: 8, font: fontBold, color: primaryColor });
  page.drawText("CYCLE", { x: width - margin - 165, y: cursorY + 2, size: 8, font: fontBold, color: primaryColor });
  page.drawText("AMOUNT", { x: width - margin - 65, y: cursorY + 2, size: 8, font: fontBold, color: primaryColor });

  cursorY -= 22;
  page.drawText(pdfSafeText(props.planName), { x: margin + 8, y: cursorY, size: 9, font: fontBold, color: primaryColor });
  page.drawText(pdfSafeText((props.billingCycle || "MONTHLY").toUpperCase()), { x: width - margin - 165, y: cursorY, size: 8.5, font: fontRegular, color: primaryColor });
  page.drawText(formatPdfCurrency(props.totalAmount, currency), { x: width - margin - 65, y: cursorY, size: 9, font: fontBold, color: primaryColor });

  cursorY -= 32;
  const subtotal =
    typeof props.subtotalAmount === "number"
      ? props.subtotalAmount
      : props.totalAmount - (props.taxAmount ?? 0);
  const summaryLeft = width - margin - 200;
  const summaryRight = width - margin;
  const drawSubLine = (label: string, val: string, bold = false) => {
    const safeLabel = pdfSafeText(label);
    const safeVal = pdfSafeText(val);
    page.drawText(safeLabel, { x: summaryLeft, y: cursorY, size: bold ? 10 : 8.5, font: bold ? fontBold : fontRegular, color: bold ? primaryColor : mutedColor });
    const w = fontBold.widthOfTextAtSize(safeVal, bold ? 10 : 8.5);
    page.drawText(safeVal, { x: summaryRight - w, y: cursorY, size: bold ? 10 : 8.5, font: fontBold, color: primaryColor });
    cursorY -= bold ? 18 : 14;
  };

  drawSubLine("Subtotal:", formatPdfCurrency(subtotal, currency));
  if (props.taxAmount && props.taxAmount > 0) {
    drawSubLine("GST / Tax:", formatPdfCurrency(props.taxAmount, currency));
  }
  drawSubLine("Total:", formatPdfCurrency(props.totalAmount, currency), true);

  cursorY = 55;
  page.drawLine({
    start: { x: margin, y: cursorY + 15 },
    end: { x: width - margin, y: cursorY + 15 },
    thickness: 0.5,
    color: borderColor,
  });
  page.drawText(
    pdfSafeText(
      props.sellerGstin ? `${props.sellerName || "CALCart"} - GSTIN ${props.sellerGstin}` : `${props.sellerName || "CALCart"} Platform Billing`,
    ),
    { x: margin, y: cursorY, size: 8, font: fontRegular, color: mutedColor },
  );

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
