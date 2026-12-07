import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requirePlatformAdmin, formatAuthErrorResponse } from "@/lib/platform-auth";
import { extractClientMetadata } from "@/lib/query-params";
import { PlatformGovernanceService } from "@calcart/platform-admin";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const admin = await requirePlatformAdmin("subscriptions:write");
    const { tenantId } = await params;
    const body = await req.json();
    const { planCode, reason, scope, storeId, status, periodDays } = body;

    if (!planCode) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "Plan code is required." } },
        { status: 400 }
      );
    }

    if (!reason || reason.trim().length < 5) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "An administrative reason is required." } },
        { status: 400 }
      );
    }

    const { ipAddress, userAgent } = extractClientMetadata(req);
    const governanceService = new PlatformGovernanceService(getDb());
    await governanceService.updateTenantSubscription({
      tenantId,
      planCode,
      scope,
      storeId,
      status,
      periodDays: typeof periodDays === "number" ? periodDays : undefined,
      reason: reason.trim(),
      actorId: admin.userId,
      actorRole: admin.role,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ data: { success: true, planCode, scope, storeId } });
  } catch (error) {
    return formatAuthErrorResponse(error);
  }
}
