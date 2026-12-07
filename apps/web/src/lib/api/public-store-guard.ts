import type { DatabaseClient } from "@calcart/db";
import { StoreService, StoreNotFoundError, type StoreDetailDTO } from "@calcart/stores";
import { EntitlementService } from "@calcart/subscriptions";
import { ApiHttpError } from "./errors";

const storeService = new StoreService();
const entitlementService = new EntitlementService();

export async function requirePublicActiveStoreBySlug(
  client: DatabaseClient & { withTransaction: <T>(cb: (tx: DatabaseClient) => Promise<T>) => Promise<T> },
  storeSlug: string,
): Promise<StoreDetailDTO> {
  const store = await storeService.getPublicActiveStoreBySlug(client as never, storeSlug);
  if (!store) {
    throw new StoreNotFoundError(`Store '${storeSlug}' not found`);
  }
  return store;
}

export async function requirePublicActiveStoreById(
  client: DatabaseClient,
  storeId: string,
): Promise<void> {
  const res = await client.query<{ status: string }>(
    `SELECT status FROM stores WHERE id = $1`,
    [storeId],
  );
  const row = res.rows[0];
  if (!row || row.status !== "ACTIVE") {
    throw new ApiHttpError(404, "STORE_NOT_FOUND", "Store is not active or not found.");
  }
  const entitled = await entitlementService.isStorePubliclyEntitled(client, storeId);
  if (!entitled) {
    throw new ApiHttpError(404, "STORE_NOT_FOUND", "Store is currently unavailable.");
  }
}
