/**
 * Centralized Storefront URL & Next.js basePath helpers.
 *
 * All storefront routes in `apps/web` live under `/stores/[storeSlug]/...` and Next.js
 * is configured with `basePath: "/calcart"`. Next.js `<Link>` and `useRouter()` prepend
 * `basePath` automatically, while raw browser navigations (`window.location.href`,
 * `window.open`, raw `<a>`, raw `fetch`) must explicitly respect `basePath`.
 */

export const APP_BASE_PATH = "/calcart";

const EXTERNAL_SCHEME_REGEX = /^(https?:|\/\/|mailto:|tel:|#)/i;

const STOREFRONT_SUBROUTES = new Set([
  "products",
  "collections",
  "cart",
  "checkout",
  "account",
  "orders",
  "about",
  "wishlist",
  "gift-cards",
  "login",
  "register",
  "forgot-password",
  "reset-password",
  "verify-email",
]);

function stripAppBasePath(path: string): string {
  let result = path.trim();
  while (result === APP_BASE_PATH || result.startsWith(`${APP_BASE_PATH}/`)) {
    result = result.slice(APP_BASE_PATH.length) || "/";
  }
  return result;
}

/**
 * Builds an app-relative storefront route (`/stores/<slug>` or `/stores/<slug>/<subpath>`)
 * suitable for Next.js `<Link href>` and `router.push(...)` without duplicating `basePath`.
 */
export function buildStorefrontPath(storeSlug: string, subpath?: string): string {
  const cleanSlug = storeSlug.trim();
  if (!cleanSlug) {
    if (!subpath || subpath === "/") return "/";
    return subpath.startsWith("/") ? subpath : `/${subpath}`;
  }

  const base = `/stores/${encodeURIComponent(cleanSlug)}`;
  if (!subpath) return base;

  const trimmedSub = subpath.trim();
  if (!trimmedSub || trimmedSub === "/") return base;

  if (trimmedSub.startsWith("?") || trimmedSub.startsWith("#")) {
    return `${base}${trimmedSub}`;
  }

  const normalizedSub = trimmedSub.replace(/^\/+/, "");
  return `${base}/${normalizedSub}`;
}

/**
 * Builds the human-readable storefront route label displayed in merchant UI
 * (e.g. `/stores/acme-gear`) so all merchant pages present one consistent URL format.
 */
export function buildStorefrontDisplayPath(storeSlug: string, subpath?: string): string {
  const cleanSlug = storeSlug.trim() || "your-store";
  const base = `/stores/${cleanSlug}`;
  if (!subpath) return base;

  const normalizedSub = subpath.trim().replace(/^\/+/, "");
  return normalizedSub ? `${base}/${normalizedSub}` : base;
}

/**
 * Builds a consistent storefront auth route (`/stores/<slug>/login|register?redirect=...`)
 * encoding both the store slug and the return path.
 */
export function buildStorefrontAuthUrl(
  storeSlug: string,
  authPage: "login" | "register" | "forgot-password",
  redirectPath?: string,
): string {
  const base = buildStorefrontPath(storeSlug, authPage);
  if (!redirectPath) return base;
  return `${base}?redirect=${encodeURIComponent(redirectPath)}`;
}

/**
 * Resolves a raw browser path (`window.location.href`, `window.open`, raw `<a>`, raw `fetch`)
 * against Next.js `basePath: "/calcart"` when running under `/calcart` (or SSR fallback
 * when `includeBasePathWhenUnset` is enabled), while guarding against double-prefixing.
 */
export function resolveAppBrowserHref(
  rawHref: string,
  options?: { pathname?: string; alwaysPrefixBasePath?: boolean },
): string {
  const trimmed = typeof rawHref === "string" ? rawHref.trim() : "";
  if (!trimmed || EXTERNAL_SCHEME_REGEX.test(trimmed)) {
    return trimmed;
  }
  if (!trimmed.startsWith("/")) {
    return trimmed;
  }

  // Collapse any accidental double `/calcart/calcart/...`
  const stripped = stripAppBasePath(trimmed);
  const currentPathname =
    options?.pathname ??
    (typeof window !== "undefined" ? window.location.pathname : undefined);

  const isServedUnderBasePath =
    Boolean(options?.alwaysPrefixBasePath) ||
    currentPathname === APP_BASE_PATH ||
    Boolean(currentPathname?.startsWith(`${APP_BASE_PATH}/`));

  if (isServedUnderBasePath) {
    return stripped === "/" ? APP_BASE_PATH : `${APP_BASE_PATH}${stripped}`;
  }

  return stripped;
}

/**
 * Sanitizes a `?redirect=` URL on customer auth pages so it stays first-party
 * and scoped safely for browser or router navigation.
 */
export function resolveSafeStorefrontRedirect(
  rawRedirect: string | null | undefined,
  storeSlug: string,
  fallbackSubpath: string = "account",
): string {
  const fallback = buildStorefrontPath(storeSlug, fallbackSubpath);
  if (!rawRedirect) return fallback;

  const trimmed = rawRedirect.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }

  const stripped = stripAppBasePath(trimmed);
  if (!stripped.startsWith("/")) {
    return fallback;
  }

  return stripped;
}

/**
 * Resolves a landing-page CTA / banner / element link into a valid Next.js `<Link>`
 * storefront URL (`/stores/<currentSlug>/...`), handling:
 * - Relative section defaults (`"/products"`, `"/about"`, `"collections/featured"`)
 * - Full/basePath storefront links (`"/stores/<oldSlug>/products"`, `"/calcart/stores/<slug>/products"`)
 * - Legacy editor-prefixed links (`"/<oldSlug>/products"`, `"/<slug>/<slug>/products"`)
 * - External URLs (`https://...`, `mailto:`, `#anchor`, etc.) left untouched.
 */
export function resolveStorefrontCmsLink(
  rawLink: string | null | undefined,
  storeSlug: string,
  fallbackSubpath?: string,
): string {
  const trimmed = typeof rawLink === "string" ? rawLink.trim() : "";
  if (!trimmed) {
    return fallbackSubpath ? buildStorefrontPath(storeSlug, fallbackSubpath) : "";
  }

  if (EXTERNAL_SCHEME_REGEX.test(trimmed)) {
    return trimmed;
  }

  let path = stripAppBasePath(trimmed);
  if (!path.startsWith("/")) {
    path = `/${path}`;
  }

  if (path === "/") {
    return buildStorefrontPath(storeSlug);
  }

  const segments = path.split("/").filter(Boolean);
  if (segments.length === 0) {
    return buildStorefrontPath(storeSlug);
  }

  // Strip `/stores/<slug>` or `/storefront/<slug>` prefix so store renames never leave stale slugs behind
  if ((segments[0] === "stores" || segments[0] === "storefront") && segments.length >= 2) {
    const rest = segments.slice(2).join("/");
    return buildStorefrontPath(storeSlug, rest || undefined);
  }

  // Strip one or more leading storeSlug segments baked by previous editor versions (`/<slug>/products`, `/<slug>/<slug>/products`)
  let slugPrefixCount = 0;
  while (
    slugPrefixCount < segments.length &&
    storeSlug &&
    segments[slugPrefixCount]?.toLowerCase() === storeSlug.toLowerCase()
  ) {
    slugPrefixCount++;
  }
  if (slugPrefixCount > 0) {
    const rest = segments.slice(slugPrefixCount).join("/");
    return buildStorefrontPath(storeSlug, rest || undefined);
  }

  // Detect `/<legacySlug>/<knownStorefrontSubroute>(/...)` from pre-rename editor links
  if (
    segments.length >= 2 &&
    !STOREFRONT_SUBROUTES.has(segments[0]!) &&
    STOREFRONT_SUBROUTES.has(segments[1]!)
  ) {
    const rest = segments.slice(1).join("/");
    return buildStorefrontPath(storeSlug, rest);
  }

  return buildStorefrontPath(storeSlug, path);
}

/**
 * Normalizes internal links entered in the merchant Landing Page Editor into portable,
 * slug-independent storefront paths (e.g. `"/products"`, `"/collections/new"`, `"/"`)
 * so changing the store URL later never breaks existing landing-page links.
 */
export function normalizeStorefrontCmsLinkForStorage(
  rawLink: string,
  storeSlug: string,
): string {
  const trimmed = rawLink.trim();
  if (!trimmed) return "";
  if (EXTERNAL_SCHEME_REGEX.test(trimmed)) {
    return trimmed;
  }

  let path = stripAppBasePath(trimmed);
  if (!path.startsWith("/")) {
    path = `/${path}`;
  }

  const segments = path.split("/").filter(Boolean);
  if ((segments[0] === "stores" || segments[0] === "storefront") && segments.length >= 2) {
    const rest = segments.slice(2).join("/");
    return rest ? `/${rest}` : "/";
  }

  if (storeSlug) {
    let idx = 0;
    while (
      idx < segments.length &&
      segments[idx]?.toLowerCase() === storeSlug.toLowerCase()
    ) {
      idx++;
    }
    if (idx > 0) {
      const rest = segments.slice(idx).join("/");
      return rest ? `/${rest}` : "/";
    }
  }

  return path;
}
