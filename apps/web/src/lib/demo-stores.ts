/**
 * Slugs of the showcase storefronts linked from the public marketing pages.
 * Configure via NEXT_PUBLIC_DEMO_STORE_SLUG / NEXT_PUBLIC_DEMO_STORE_NAME (and the
 * *_2 variants) so renaming a store's URL does not leave dead marketing links.
 */
export const DEMO_STORE_SLUG =
  process.env.NEXT_PUBLIC_DEMO_STORE_SLUG?.trim() || "filora-fashion";
export const DEMO_STORE_NAME =
  process.env.NEXT_PUBLIC_DEMO_STORE_NAME?.trim() || "Filora Fashion";

/** Optional second showcase store; its links are omitted when unset. */
export const DEMO_STORE_2_SLUG = process.env.NEXT_PUBLIC_DEMO_STORE_SLUG_2?.trim() || "";
export const DEMO_STORE_2_NAME =
  process.env.NEXT_PUBLIC_DEMO_STORE_NAME_2?.trim() || DEMO_STORE_2_SLUG;

export const DEMO_STORE_PATH = `/stores/${DEMO_STORE_SLUG}`;
