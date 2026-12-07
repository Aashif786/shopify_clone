import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requirePlatformAdmin, formatAuthErrorResponse } from "@/lib/platform-auth";
import { extractClientMetadata } from "@/lib/query-params";
import { PlatformGovernanceService } from "@calcart/platform-admin";

export async function GET(req: NextRequest) {
  try {
    await requirePlatformAdmin("subscriptions:read");
    const includeDemo = req.nextUrl.searchParams.get("includeDemo") === "true";

    const governanceService = new PlatformGovernanceService(getDb());
    const data = await governanceService.getSubscriptionsOverview({ includeDemo });

    return NextResponse.json({ data });
  } catch (error) {
    return formatAuthErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requirePlatformAdmin("subscriptions:write");
    const body = (await req.json()) as Record<string, unknown>;
    const reason =
      typeof body.reason === "string" && body.reason.trim().length >= 5
        ? body.reason.trim()
        : "Created subscription plan via platform admin console";

    const { ipAddress, userAgent } = extractClientMetadata(req);
    const governanceService = new PlatformGovernanceService(getDb());
    const plan = await governanceService.createPlan({
      input: body,
      reason,
      actorId: admin.userId,
      actorRole: admin.role,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ data: { plan } }, { status: 201 });
  } catch (error) {
    return formatAuthErrorResponse(error);
  }
}
