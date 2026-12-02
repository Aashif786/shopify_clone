import { StoreService } from "@calcart/stores";
import {
  apiSuccess,
  handleApiError,
  parseJsonBody,
  requireAuth,
  requireStoreOrNotFound,
  resolveRequestContext,
  validateUuid,
} from "@/lib/api";
import { ApiHttpError } from "@/lib/api/errors";

const storeService = new StoreService();

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

interface RouteContext {
  params: Promise<{ storeId: string }>;
}

export async function GET(req: Request, context: RouteContext) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const auth = requireAuth(ctx);
    const { storeId } = await Promise.resolve(context.params);
    validateUuid(storeId, "storeId");

    await requireStoreOrNotFound(ctx, storeId, "staff");
    const domainsData = await storeService.getStoreDomains(
      ctx.db,
      storeId,
      auth.user.id,
    );

    return apiSuccess(domainsData, { requestId, headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function POST(req: Request, context: RouteContext) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const auth = requireAuth(ctx);
    const { storeId } = await Promise.resolve(context.params);
    validateUuid(storeId, "storeId");

    await requireStoreOrNotFound(ctx, storeId, "admin");

    const body = await parseJsonBody<{ domain?: unknown }>(req);
    if (!body || typeof body.domain !== "string" || !body.domain.trim()) {
      throw new ApiHttpError(
        400,
        "VALIDATION_ERROR",
        "Domain is required and must be a valid string",
        {
          fields: {
            domain: "Please provide a valid domain hostname (e.g. shop.example.com or example.com)",
          },
        },
      );
    }

    const created = await storeService.addCustomDomain(
      ctx.db,
      storeId,
      auth.user.id,
      { domain: body.domain.trim() },
    );

    return apiSuccess(created, { status: 201, requestId });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
