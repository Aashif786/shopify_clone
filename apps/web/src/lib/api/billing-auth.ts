import { ApiHttpError, requireAuth, type RequestContext } from "@/lib/api";

export async function resolveMerchantBillingOrganization(
  ctx: RequestContext,
  options?: {
    organizationId?: string | null;
    storeId?: string | null;
    allowMissing?: boolean;
  },
): Promise<{ organizationId: string; organizationName: string } | null> {
  const auth = requireAuth(ctx);

  let targetOrgId = options?.organizationId?.trim() || null;

  if (!targetOrgId && options?.storeId?.trim()) {
    const storeRes = await ctx.db.query<{ organization_id: string }>(
      `SELECT organization_id FROM stores WHERE id = $1`,
      [options.storeId.trim()],
    );
    targetOrgId = storeRes.rows[0]?.organization_id ?? null;
  }

  if (targetOrgId) {
    if (auth.user.isPlatformAdmin) {
      const orgRes = await ctx.db.query<{ id: string; name: string }>(
        `SELECT id, name FROM organizations WHERE id = $1`,
        [targetOrgId],
      );
      const org = orgRes.rows[0];
      if (!org) {
        throw new ApiHttpError(404, "ORGANIZATION_NOT_FOUND", "Organization not found.");
      }
      return { organizationId: org.id, organizationName: org.name };
    }

    const memberRes = await ctx.db.query<{ id: string; name: string }>(
      `SELECT o.id, o.name
       FROM organizations o
       WHERE o.id = $1
         AND (
           EXISTS (
             SELECT 1 FROM organization_memberships om
             WHERE om.organization_id = o.id
               AND om.user_id = $2
               AND om.status = 'ACTIVE'
               AND LOWER(om.role) IN ('owner', 'admin')
           )
           OR EXISTS (
             SELECT 1 FROM stores s
             JOIN store_memberships sm ON sm.store_id = s.id
             WHERE s.organization_id = o.id
               AND sm.user_id = $2
               AND sm.status = 'ACTIVE'
               AND LOWER(sm.role) = 'owner'
           )
         )`,
      [targetOrgId, auth.user.id],
    );
    const org = memberRes.rows[0];
    if (!org) {
      throw new ApiHttpError(
        403,
        "FORBIDDEN",
        "You do not have billing permissions for this organization.",
      );
    }
    return { organizationId: org.id, organizationName: org.name };
  }

  const fallbackRes = await ctx.db.query<{ id: string; name: string }>(
    `SELECT o.id, o.name
     FROM organizations o
     JOIN organization_memberships om ON om.organization_id = o.id
     WHERE om.user_id = $1
       AND om.status = 'ACTIVE'
       AND LOWER(om.role) IN ('owner', 'admin')
     ORDER BY CASE LOWER(om.role) WHEN 'owner' THEN 0 ELSE 1 END, om.created_at ASC
     LIMIT 1`,
    [auth.user.id],
  );
  if (fallbackRes.rows[0]) {
    return {
      organizationId: fallbackRes.rows[0].id,
      organizationName: fallbackRes.rows[0].name,
    };
  }

  const storeFallbackRes = await ctx.db.query<{ id: string; name: string }>(
    `SELECT o.id, o.name
     FROM organizations o
     JOIN stores s ON s.organization_id = o.id
     JOIN store_memberships sm ON sm.store_id = s.id
     WHERE sm.user_id = $1
       AND sm.status = 'ACTIVE'
       AND LOWER(sm.role) = 'owner'
     ORDER BY s.created_at ASC
     LIMIT 1`,
    [auth.user.id],
  );
  if (storeFallbackRes.rows[0]) {
    return {
      organizationId: storeFallbackRes.rows[0].id,
      organizationName: storeFallbackRes.rows[0].name,
    };
  }

  if (options?.allowMissing) {
    return null;
  }

  throw new ApiHttpError(
    404,
    "ORGANIZATION_NOT_FOUND",
    "Create a store first before configuring billing.",
  );
}
