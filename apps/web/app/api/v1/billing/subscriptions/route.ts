import { getPlatformBillingConfig } from "@calcart/config";
import { isDemoPaymentEnabled, isProtectedPaymentEnvironment } from "@calcart/payments";
import {
  EntitlementService,
  PlatformInvoiceService,
  SubscriptionPlanService,
  SubscriptionRepository,
} from "@calcart/subscriptions";
import { apiSuccess, handleApiError, resolveRequestContext } from "@/lib/api";
import { resolveMerchantBillingOrganization } from "@/lib/api/billing-auth";

const repo = new SubscriptionRepository();
const planService = new SubscriptionPlanService(repo);
const entitlementService = new EntitlementService(repo);
const invoiceService = new PlatformInvoiceService(repo);

export async function GET(req: Request) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const { searchParams } = new URL(req.url);
    const requestedOrgId = searchParams.get("organizationId");
    const requestedStoreId = searchParams.get("storeId");

    const org = await resolveMerchantBillingOrganization(ctx, {
      organizationId: requestedOrgId,
      storeId: requestedStoreId,
      allowMissing: true,
    });

    const billingCfg = getPlatformBillingConfig();
    const plans = await planService.listPlans(ctx.db, { publicOnly: true });

    if (!org) {
      return apiSuccess(
        {
          organizationId: null,
          organizationName: null,
          plans,
          organizationSubscription: null,
          organizationPlan: null,
          activeOrgCoveredStores: 0,
          maxStores: 0,
          storeSubscriptions: [],
          stores: [],
          invoices: [],
          transactions: [],
          capabilities: {
            demoPaymentEnabled: isDemoPaymentEnabled(),
            razorpayConfigured: Boolean(
              billingCfg.razorpayKeyId && billingCfg.razorpayKeySecret,
            ),
            isProtectedEnvironment: isProtectedPaymentEnvironment(),
          },
        },
        { requestId },
      );
    }

    const [summary, invoices, transactions, orgStoresRes] = await Promise.all([
      entitlementService.resolveOrganizationEntitlementSummary(ctx.db, org.organizationId),
      invoiceService.listOrganizationInvoices(ctx.db, org.organizationId, 50),
      repo.listOrganizationPayments(ctx.db, org.organizationId, 25),
      ctx.db.query<{ id: string; name: string; slug: string; status: string }>(
        `SELECT id, name, slug, status FROM stores WHERE organization_id = $1 ORDER BY created_at ASC`,
        [org.organizationId],
      ),
    ]);

    const storesWithEntitlements = await Promise.all(
      orgStoresRes.rows.map(async (s) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
        status: s.status,
        entitlement: await entitlementService.resolveStoreEntitlement(ctx.db, s.id),
      })),
    );

    return apiSuccess(
      {
        organizationId: org.organizationId,
        organizationName: org.organizationName,
        plans,
        organizationSubscription: summary.organizationSubscription,
        organizationPlan: summary.organizationPlan,
        activeOrgCoveredStores: summary.activeOrgCoveredStores,
        maxStores: summary.maxStores,
        storeSubscriptions: summary.storeSubscriptions,
        entitlementReason: summary.entitlementReason,
        stores: storesWithEntitlements,
        invoices,
        transactions,
        capabilities: {
          demoPaymentEnabled: isDemoPaymentEnabled(),
          razorpayConfigured: Boolean(
            billingCfg.razorpayKeyId && billingCfg.razorpayKeySecret,
          ),
          isProtectedEnvironment: isProtectedPaymentEnvironment(),
        },
      },
      { requestId },
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
