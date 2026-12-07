import { ProductService, ReviewService } from "@calcart/products";
import { StoreService } from "@calcart/stores";
import { ApiHttpError, apiSuccess, handleApiError, resolveRequestContext } from "@/lib/api";
import { resolveStorefrontCustomer } from "@/lib/storefront-auth-helpers";

const storeService = new StoreService();
const productService = new ProductService();
const reviewService = new ReviewService();

interface RouteContext {
  params: Promise<{
    storeSlug: string;
    productSlug: string;
  }>;
}

export async function GET(req: Request, context: RouteContext) {
  let requestId: string | undefined;
  try {
    const ctx = await resolveRequestContext(req);
    requestId = ctx.requestId;

    const { storeSlug, productSlug } = await context.params;
    const store = await storeService.getPublicStoreBySlug(ctx.db, storeSlug);
    if (store.status !== "ACTIVE") {
      throw new ApiHttpError(404, "STOREFRONT_NOT_FOUND", "Store is not publicly available");
    }
    const product = await productService.getProductBySlug(ctx.db, store.id, productSlug);

    const customer = await resolveStorefrontCustomer(ctx, store.id);
    const customerId = customer ? customer.id : null;

    const url = new URL(req.url);
    const orderId = url.searchParams.get("orderId");

    const eligibility = await reviewService.checkEligibility(
      ctx.db,
      store.id,
      product.id,
      customerId,
      orderId,
    );

    return apiSuccess(
      {
        ...eligibility,
        isAuthenticated: Boolean(ctx.auth?.user?.id),
      },
      { status: 200, requestId },
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
