import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requirePlatformAdmin, formatAuthErrorResponse } from "@/lib/platform-auth";
import { extractClientMetadata } from "@/lib/query-params";
import { PlatformGovernanceService } from "@calcart/platform-admin";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ planId: string }> },
) {
  try {
    const admin = await requirePlatformAdmin("subscriptions:write");
    const { planId } = await params;
    const body = (await req.json()) as Record<string, unknown>;
    const reason =
      typeof body.reason === "string" && body.reason.trim().length >= 5
        ? body.reason.trim()
        : "Updated subscription plan configuration via platform admin console";

    const { ipAddress, userAgent } = extractClientMetadata(req);
    const governanceService = new PlatformGovernanceService(getDb());
    const plan = await governanceService.updatePlan({
      planId,
      input: body,
      reason,
      actorId: admin.userId,
      actorRole: admin.role,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ data: { plan } });
  } catch (error) {
    return formatAuthErrorResponse(error);
  }
}
