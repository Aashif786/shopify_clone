import { NextRequest, NextResponse } from "next/server";
import { parseHostname } from "@calcart/tenant";
import {
  applySecurityHeaders,
  buildContentSecurityPolicy,
  generateCspNonce,
} from "./src/lib/security-headers";

export const config = {
  matcher: [
    /*
     * The app runs under basePath "/calcart", which Next prefixes onto every matcher.
     * The catch-all below therefore needs "/calcart/<something>", so the bare root
     * ("/calcart") must be listed explicitly or it is served without security headers.
     */
    "/",
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - uploads (uploaded static media)
     * - static file extensions (svg, png, jpg, css, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|uploads|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff|woff2|ttf|eot|webmanifest|map)$).*)",
  ],
};

export interface CachedDomain {
  storeSlug: string | null;
  expiresAt: number;
}

export const MAX_CUSTOM_DOMAIN_CACHE_SIZE = 1000;

// In-memory cache for custom domain resolutions to maintain high performance
export const customDomainCache = new Map<string, CachedDomain>();

export function setCustomDomainCacheEntry(
  domain: string,
  entry: CachedDomain,
  now = Date.now(),
): void {
  // Evict expired entries if approaching or at capacity
  if (customDomainCache.size >= MAX_CUSTOM_DOMAIN_CACHE_SIZE) {
    for (const [key, val] of customDomainCache.entries()) {
      if (now >= val.expiresAt) {
        customDomainCache.delete(key);
      }
    }
  }

  // If still at/above capacity, delete the oldest inserted key
  if (customDomainCache.size >= MAX_CUSTOM_DOMAIN_CACHE_SIZE) {
    const oldestKey = customDomainCache.keys().next().value;
    if (oldestKey !== undefined) {
      customDomainCache.delete(oldestKey);
    }
  }

  customDomainCache.set(domain, entry);
}

async function routeRequest(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // 1. Never rewrite API routes or uploads - pass them through directly with security headers
  if (pathname.startsWith("/api/") || pathname.startsWith("/uploads/")) {
    return applySecurityHeaders(NextResponse.next());
  }

  // 1b. Handle /calcart/stores rewrites to /stores
  if (pathname.startsWith("/calcart/stores")) {
    const targetPath = pathname.replace(/^\/calcart\/stores/, "/stores");
    const rewriteUrl = new URL(`${targetPath}${search}`, req.url);
    return applySecurityHeaders(NextResponse.rewrite(rewriteUrl));
  }

  // 2. Extract and parse host header
  const hostHeader =
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    req.nextUrl.hostname;

  const platformDomain =
    process.env.PLATFORM_DOMAIN ||
    process.env.NEXT_PUBLIC_PLATFORM_DOMAIN ||
    "calcart.com";

  const parsed = parseHostname(hostHeader, platformDomain);

  // 3. If apex platform (e.g. calcart.com, localhost) or reserved subdomain (www, app, admin, api):
  // Do NOT rewrite to a store - let the platform routes handle it normally
  if (parsed.isPlatform || parsed.isReserved) {
    return applySecurityHeaders(NextResponse.next({ request: { headers: req.headers } }));
  }

  // If merchant dashboard path is accessed, pass through
  if (pathname.startsWith("/merchant")) {
    return applySecurityHeaders(NextResponse.next({ request: { headers: req.headers } }));
  }

  let storeSlug: string | null = null;

  // Case A: Platform Subdomain (<store-slug>.calcart.com)
  if (parsed.subdomain) {
    storeSlug = parsed.subdomain;
  } else if (parsed.customDomain) {
    // Case B: Verified Custom Domain (e.g. shop.brand.com or brand.com)
    const cached = customDomainCache.get(parsed.customDomain);
    const now = Date.now();

    if (cached && now < cached.expiresAt) {
      storeSlug = cached.storeSlug;
    } else {
      try {
        const resolveUrl = new URL(
          `/api/v1/domains/resolve?hostname=${encodeURIComponent(parsed.customDomain)}`,
          req.url,
        );
        const res = await fetch(resolveUrl, {
          headers: { "x-internal-resolve": "1" },
        });

        if (res.ok) {
          const json = await res.json();
          storeSlug = (json?.data?.storeSlug as string) || null;
        } else {
          storeSlug = null;
        }
      } catch {
        storeSlug = null;
      }

      // Cache lookup (60 seconds for verified domain, 10 seconds for unverified)
      setCustomDomainCacheEntry(
        parsed.customDomain,
        {
          storeSlug,
          expiresAt: now + (storeSlug ? 60_000 : 10_000),
        },
        now,
      );
    }
  }

  // If domain does not resolve to an active store, pass through
  if (!storeSlug) {
    return applySecurityHeaders(NextResponse.next({ request: { headers: req.headers } }));
  }

  // 4. Cross-store boundary protection:
  // If user is on a tenant host and attempts to visit "/stores/other-store/...",
  // reject cross-tenant access by redirecting to the tenant's own storefront root.
  if (pathname.startsWith("/stores/")) {
    const storePathPrefix = `/stores/${storeSlug}`;
    if (pathname !== storePathPrefix && !pathname.startsWith(`${storePathPrefix}/`)) {
      return applySecurityHeaders(NextResponse.redirect(new URL("/", req.url)));
    }

    // If pathname is already "/stores/[storeSlug]/...", pass through with trusted headers
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("x-store-slug", storeSlug);
    requestHeaders.set("x-store-subdomain", storeSlug);
    requestHeaders.set("x-matched-host", parsed.normalizedHost);
    if (parsed.customDomain) {
      requestHeaders.set("x-custom-domain", parsed.customDomain);
    }

    return applySecurityHeaders(
      NextResponse.next({
        request: {
          headers: requestHeaders,
        },
      }),
    );
  }

  // 5. Merchant storefront rewrite:
  // "https://shop.brand.com/products" -> internal rewrite to "/stores/souled-store/products"
  // "https://shop.brand.com/" -> internal rewrite to "/stores/souled-store"
  const rewritePath = pathname === "/" ? `/stores/${storeSlug}` : `/stores/${storeSlug}${pathname}`;
  const rewriteUrl = new URL(`${rewritePath}${search}`, req.url);

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-store-slug", storeSlug);
  requestHeaders.set("x-store-subdomain", storeSlug);
  requestHeaders.set("x-matched-host", parsed.normalizedHost);
  if (parsed.customDomain) {
    requestHeaders.set("x-custom-domain", parsed.customDomain);
  }

  return applySecurityHeaders(
    NextResponse.rewrite(rewriteUrl, {
      request: {
        headers: requestHeaders,
      },
    }),
  );
}

/**
 * Entry point. Page requests get a per-request CSP nonce: it is forwarded to the app in
 * the `x-nonce` and `Content-Security-Policy` request headers (Next.js reads the latter to
 * nonce its own scripts) and the matching policy replaces the response CSP.
 * API and upload responses carry no HTML, so they keep the nonce-free policy.
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/api/") || pathname.startsWith("/uploads/")) {
    return routeRequest(req);
  }

  const nonce = generateCspNonce();
  const csp = buildContentSecurityPolicy({ nonce });
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);

  const response = await routeRequest(new NextRequest(req, { headers }));
  response.headers.set("Content-Security-Policy", csp);
  return response;
}
