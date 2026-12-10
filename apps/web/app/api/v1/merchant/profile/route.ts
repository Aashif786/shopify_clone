import { StoreService } from "@calcart/stores";
import {
  apiSuccess,
  handleApiError,
  requireAuth,
  resolveRequestContext,
} from "@/lib/api";
import type { MerchantProfileOverviewResponse } from "@/lib/merchant-profile-helpers";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

const storeService = new StoreService();

interface OrgMembershipRow {
  id: string;
  name: string;
  status: string;
  role: string;
}

export async function GET(req: Request) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const auth = requireAuth(ctx);

    const [userStores, orgMembershipsRes] = await Promise.all([
      storeService.listUserStores(ctx.db, auth.user.id),
      ctx.db.query<OrgMembershipRow>(
        `SELECT o.id, o.name, o.status, om.role
         FROM organization_memberships om
         JOIN organizations o ON o.id = om.organization_id
         WHERE om.user_id = $1 AND om.status = 'ACTIVE'
         ORDER BY o.created_at ASC`,
        [auth.user.id],
      ),
    ]);

    const storeOrgIds = Array.from(
      new Set(userStores.map((s) => s.organizationId)),
    );
    const orgNameMap = new Map<string, string>();
    for (const org of orgMembershipsRes.rows) {
      orgNameMap.set(org.id, org.name);
    }

    const missingOrgIds = storeOrgIds.filter((id) => !orgNameMap.has(id));
    if (missingOrgIds.length > 0) {
      const extraOrgs = await ctx.db.query<{ id: string; name: string }>(
        `SELECT id, name FROM organizations WHERE id = ANY($1::uuid[])`,
        [missingOrgIds],
      );
      for (const row of extraOrgs.rows) {
        orgNameMap.set(row.id, row.name);
      }
    }

    const payload: MerchantProfileOverviewResponse = {
      user: {
        id: auth.user.id,
        email: auth.user.email,
        name: auth.user.name,
        status: auth.user.status,
        isPlatformAdmin: auth.user.isPlatformAdmin,
        createdAt: auth.user.createdAt.toISOString(),
        updatedAt: auth.user.updatedAt.toISOString(),
      },
      session: {
        createdAt: auth.session.createdAt.toISOString(),
        expiresAt: auth.session.expiresAt.toISOString(),
      },
      organizations: orgMembershipsRes.rows.map((row) => ({
        id: row.id,
        name: row.name,
        status: row.status,
        role: row.role,
      })),
      stores: userStores.map((store) => ({
        id: store.id,
        organizationId: store.organizationId,
        organizationName:
          orgNameMap.get(store.organizationId) ?? "Merchant Organization",
        name: store.name,
        slug: store.slug,
        status: store.status,
        currency: store.currency,
        role: store.role ?? "staff",
      })),
    };

    return apiSuccess(payload, {
      status: 200,
      requestId,
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
