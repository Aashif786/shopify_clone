import { PlatformInvoiceService } from "@calcart/subscriptions";
import { apiSuccess, handleApiError, resolveRequestContext } from "@/lib/api";
import { resolveMerchantBillingOrganization } from "@/lib/api/billing-auth";

const invoiceService = new PlatformInvoiceService();

interface RouteContext {
  params: Promise<{ invoiceId: string }>;
}

export async function GET(req: Request, context: RouteContext) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const { invoiceId } = await Promise.resolve(context.params);
    const { searchParams } = new URL(req.url);
    const format = (searchParams.get("format") || "json").toLowerCase();
    const orgIdParam = searchParams.get("organizationId");

    const org = await resolveMerchantBillingOrganization(ctx, {
      organizationId: orgIdParam,
    });

    const invoice = await invoiceService.getOrganizationInvoice(
      ctx.db,
      org!.organizationId,
      invoiceId,
    );

    if (format === "pdf") {
      const pdfBuffer = await invoiceService.generateInvoicePdf(invoice);
      const safeName = invoice.invoiceNumber.replace(/[^A-Za-z0-9._-]/g, "-");
      return new Response(new Uint8Array(pdfBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="CALCart-Invoice-${safeName}.pdf"`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    if (format === "html") {
      const html = invoiceService.renderInvoiceHtml(invoice);
      return new Response(html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "private, no-store",
        },
      });
    }

    return apiSuccess({ invoice }, { requestId });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
