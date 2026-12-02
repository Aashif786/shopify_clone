import { StoreService } from "@calcart/stores";
import {
  apiSuccess,
  handleApiError,
  requireAuth,
  requireStoreOrNotFound,
  resolveRequestContext,
  updateStoreValidator,
  validateBody,
} from "@/lib/api";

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

    await requireStoreOrNotFound(ctx, storeId);
    const store = await storeService.getStoreById(
      ctx.db,
      storeId,
      auth.user.id,
    );

    return apiSuccess(store, { requestId, headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function PATCH(req: Request, context: RouteContext) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const auth = requireAuth(ctx);
    const { storeId } = await Promise.resolve(context.params);

    await requireStoreOrNotFound(ctx, storeId, "admin");
    const validated = await validateBody(req, updateStoreValidator);
    const updated = await storeService.updateStore(
      ctx.db,
      storeId,
      auth.user.id,
      validated,
    );

    return apiSuccess(updated, { requestId, headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
