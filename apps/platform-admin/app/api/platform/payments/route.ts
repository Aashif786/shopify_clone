import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requirePlatformAdmin, formatAuthErrorResponse } from "@/lib/platform-auth";
import { parseIntParam } from "@/lib/query-params";
import { PlatformPaymentsFinancialService } from "@calcart/platform-admin";

export async function GET(req: NextRequest) {
  try {
    await requirePlatformAdmin("payments:read");

    const searchParams = req.nextUrl.searchParams;
    const search = searchParams.get("search") || undefined;
    const storeId = searchParams.get("storeId") || undefined;
    const status = searchParams.get("status") || undefined;
    const isOrphaned = searchParams.get("orphaned") === "true";
    const includeDemo = searchParams.get("includeDemo") === "true";
    const limit = parseIntParam(searchParams.get("limit"), 25, 1, 100);
    const offset = parseIntParam(searchParams.get("offset"), 0, 0);

    const paymentService = new PlatformPaymentsFinancialService(getDb());
    const data = await paymentService.listPayments({ search, storeId, status, isOrphaned, includeDemo, limit, offset });

    return NextResponse.json({ data });
  } catch (error) {
    return formatAuthErrorResponse(error);
  }
}
