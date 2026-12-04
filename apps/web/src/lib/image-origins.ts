/**
 * Trusted remote image origins for the storefront.
 *
 * Merchant uploads are served first-party (`/api/v1/stores/<id>/uploads/...`) and are
 * covered by `'self'`. Images that are *linked* from elsewhere (a CDN, an object store,
 * an imported catalogue) are only allowed when their origin is on this list; otherwise
 * the browser's Content Security Policy blocks them and only the alt text shows.
 *
 * Deployments add their image CDN/object-store origins through the
 * `STOREFRONT_IMAGE_ORIGINS` environment variable (comma separated), for example
 * `https://cdn.shopify.com,https://*.s3.ap-south-1.amazonaws.com`.
 *
 * Only `https:` origins with a concrete host (optionally one leading `*.` label) are
 * accepted. Bare wildcards, `http:`, paths and `data:`/`blob:` are rejected, so this
 * cannot be used to widen `img-src` to `*`.
 */

/** Built-in origins the platform already trusted before this setting existed. */
export const DEFAULT_IMAGE_ORIGINS: readonly string[] = [
  "https://images.unsplash.com",
  "https://*.unsplash.com",
  "https://unsplash.com",
  "https://images.pexels.com",
  "https://*.pexels.com",
  "https://cdn.example.com",
  "https://prod-img.thesouledstore.com",
  "https://*.thesouledstore.com",
  "https://www.thayyilsports.in",
  "https://*.thayyilsports.in",
  "https://cdn.shopify.com",
  "https://*.myshopify.com",
  "https://*.cloudinary.com",
  "https://res.cloudinary.com",
  "https://*.imgur.com",
  "https://i.imgur.com",
  "https://placehold.co",
  "https://*.placehold.co",
  "https://picsum.photos",
  "https://*.picsum.photos",
  "https://fastly.picsum.photos",
  "https://via.placeholder.com",
  "https://*.placeholder.com",
  "https://*.supabase.co",
  "https://*.amazonaws.com",
  "https://*.googleusercontent.com",
  "https://*.githubusercontent.com",
  "https://*.freepik.com",
  "https://img.freepik.com",
  "https://*.pixabay.com",
  "https://cdn.pixabay.com",
];

const HOST_LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/** Normalises one entry to `https://host` / `https://*.host`, or returns null if unsafe. */
export function normalizeImageOrigin(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;

  let wildcard = false;
  let candidate = value;
  if (/^https:\/\/\*\./i.test(candidate)) {
    wildcard = true;
    candidate = candidate.replace(/^https:\/\/\*\./i, "https://");
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }

  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (url.pathname !== "/" || url.search || url.hash) return null;

  const host = url.hostname.toLowerCase();
  const labels = host.split(".");
  // A real registrable name: at least two labels, every label well formed.
  if (labels.length < 2 || !labels.every((label) => HOST_LABEL.test(label))) return null;

  const port = url.port ? `:${url.port}` : "";
  return `https://${wildcard ? "*." : ""}${host}${port}`;
}

/** Parses a comma separated list, dropping (and reporting) anything unsafe. */
export function parseImageOrigins(
  value: string | undefined,
  onRejected?: (entry: string) => void,
): string[] {
  if (!value) return [];
  const accepted: string[] = [];
  for (const entry of value.split(",")) {
    if (!entry.trim()) continue;
    const normalized = normalizeImageOrigin(entry);
    if (normalized) {
      accepted.push(normalized);
    } else {
      onRejected?.(entry.trim());
    }
  }
  return accepted;
}

/** Defaults plus configured origins, de-duplicated, in a stable order. */
export function getImageOrigins(
  env: Record<string, string | undefined> = process.env,
): string[] {
  const configured = parseImageOrigins(env.STOREFRONT_IMAGE_ORIGINS, (entry) => {
    console.warn(
      `[image-origins] Ignoring invalid STOREFRONT_IMAGE_ORIGINS entry "${entry}" (must be an https origin, optionally with a leading *. label).`,
    );
  });
  return Array.from(new Set([...DEFAULT_IMAGE_ORIGINS, ...configured]));
}

/** Converts origins to next/image `remotePatterns` entries. */
export function toRemotePatterns(
  origins: readonly string[],
): Array<{ protocol: "https"; hostname: string; port?: string }> {
  return origins.map((origin) => {
    const url = new URL(origin.replace("https://*.", "https://wildcard."));
    const wildcard = origin.startsWith("https://*.");
    return {
      protocol: "https" as const,
      hostname: wildcard ? `*.${url.hostname.replace(/^wildcard\./, "")}` : url.hostname,
      ...(url.port ? { port: url.port } : {}),
    };
  });
}

/**
 * Dangerous file extensions that indicate executables, scripts, or malware droppers.
 * Any link pointing to these is strictly rejected.
 */
const DANGEROUS_EXTENSIONS = new Set([
  "exe", "bat", "cmd", "sh", "bash", "vbs", "vbe", "js", "jse", "wsf", "wsh",
  "ps1", "psm1", "msi", "msp", "dll", "scr", "pif", "com", "jar", "apk", "dmg",
  "iso", "bin", "app", "php", "php3", "php4", "php5", "phtml", "py", "pyc",
  "pl", "cgi", "asp", "aspx", "jsp", "jspx", "hta", "cpl", "reg", "inf",
  "ins", "sct", "elf", "so", "dylib", "deb", "rpm",
]);

/**
 * Known malicious tracking, IP logging, and exploit domains.
 */
const MALICIOUS_TRACKING_HOSTS = new Set([
  "grabify.link",
  "iplogger.org",
  "2no.co",
  "yip.su",
  "iplis.ru",
  "02ip.ru",
  "blasze.com",
  "ezstat.ru",
]);

export interface ImageSafetyCheckResult {
  ok: boolean;
  reason?: string;
}

/**
 * Deep security scanner for storefront image URLs.
 * Checks for:
 * 1. Protocol security (strictly https: or root-relative path)
 * 2. Embedded credentials (user:password@host)
 * 3. XSS / script injection payloads (<script>, javascript:, onerror=, etc.)
 * 4. Control characters and null bytes (%00, CRLF, backslashes)
 * 5. SSRF / Localhost / Cloud Instance Metadata (169.254.169.254, AWS/GCP/Azure IMDS)
 * 6. Private IP ranges (127.0.0.0/8, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, IPv6 loopback)
 * 7. Obfuscated decimal/hexadecimal/octal IP addresses
 * 8. Malware/virus/executable file extensions, including disguised double extensions (e.g. .jpg.exe, .png.php)
 * 9. Known IP-logger and exploit domains
 */
export function validateSafeImageUrl(rawUrl: string): ImageSafetyCheckResult {
  if (typeof rawUrl !== "string") {
    return { ok: false, reason: "Image URL must be a string" };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, reason: "Image URL cannot be empty" };
  }

  // 1. Control character / null-byte / backslash injection
  if (/[\0\r\n\\]/.test(trimmed) || /%00|%0d|%0a/i.test(trimmed)) {
    return { ok: false, reason: "Forbidden control characters or null bytes in image URL" };
  }

  // 2. Script injection and XSS vectors
  if (/<script|%3cscript|onerror\s*=|onload\s*=|onclick\s*=|javascript:|vbscript:/i.test(trimmed)) {
    return { ok: false, reason: "Malicious script injection detected in image URL" };
  }

  // 3. Handle root-relative paths (first-party uploads, e.g. /api/v1/stores/... or /images/...)
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//")) {
      // Protocol-relative: treat as https
      return validateSafeImageUrl(`https:${trimmed}`);
    }
    // Reject path traversal
    if (trimmed.includes("..")) {
      return { ok: false, reason: "Path traversal is forbidden in relative image URLs" };
    }
    // Check extension
    const pathOnly = trimmed.split("?")[0]?.split("#")[0] || "";
    const filename = pathOnly.split("/").pop() || "";
    const parts = filename.toLowerCase().split(".");
    if (parts.length > 1) {
      for (let i = 1; i < parts.length; i++) {
        if (DANGEROUS_EXTENSIONS.has(parts[i]!)) {
          return { ok: false, reason: `Dangerous file extension '.${parts[i]}' is forbidden` };
        }
      }
    }
    return { ok: true };
  }

  // 4. Parse URL
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "Invalid URL format" };
  }

  // 5. Protocol verification: must be https
  if (parsed.protocol !== "https:") {
    return { ok: false, reason: `Insecure or unsupported protocol '${parsed.protocol}'. Only HTTPS is permitted.` };
  }

  // 6. Embedded credentials check
  if (parsed.username || parsed.password) {
    return { ok: false, reason: "Embedded credentials in image URLs are forbidden" };
  }

  const hostname = parsed.hostname.toLowerCase();

  // 7. SSRF and Localhost checks
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".lan") ||
    hostname.endsWith(".corp") ||
    hostname.endsWith(".test") ||
    hostname.endsWith(".example") ||
    hostname.endsWith(".invalid")
  ) {
    return { ok: false, reason: "Access to local or internal hostnames is blocked" };
  }

  // Cloud Instance Metadata Service (IMDS)
  if (
    hostname === "169.254.169.254" ||
    hostname.startsWith("169.254.") ||
    hostname.includes("metadata.google.internal") ||
    hostname === "instance-data"
  ) {
    return { ok: false, reason: "Access to cloud instance metadata service is blocked" };
  }

  // Obfuscated IP check (decimal, octal, hex)
  if (/^\d+$/.test(hostname) || /^0x[0-9a-f]+$/i.test(hostname) || /^0[0-7]+$/.test(hostname)) {
    return { ok: false, reason: "Obfuscated IP addresses are blocked" };
  }

  // IPv4 Private & Loopback ranges
  if (/^127\./.test(hostname) || hostname === "0.0.0.0") {
    return { ok: false, reason: "Loopback IP addresses are blocked" };
  }
  if (/^10\./.test(hostname)) {
    return { ok: false, reason: "Class A private IP addresses are blocked" };
  }
  if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname)) {
    return { ok: false, reason: "Class B private IP addresses are blocked" };
  }
  if (/^192\.168\./.test(hostname)) {
    return { ok: false, reason: "Class C private IP addresses are blocked" };
  }

  // IPv6 Loopback & link-local
  if (
    hostname === "[::1]" ||
    hostname === "::1" ||
    hostname.startsWith("[fe80:") ||
    hostname.startsWith("[fc00:") ||
    hostname.startsWith("[fd00:")
  ) {
    return { ok: false, reason: "Private IPv6 addresses are blocked" };
  }

  // 8. Known malicious IP-logger and exploit domains
  for (const badHost of MALICIOUS_TRACKING_HOSTS) {
    if (hostname === badHost || hostname.endsWith(`.${badHost}`)) {
      return { ok: false, reason: `Known malicious tracking or exploit domain '${badHost}' is blocked` };
    }
  }

  // 9. Dangerous / executable file extension check (including double extensions)
  const pathname = parsed.pathname.toLowerCase();
  const filename = pathname.split("/").pop() || "";
  const extParts = filename.split(".");
  if (extParts.length > 1) {
    for (let i = 1; i < extParts.length; i++) {
      const part = extParts[i]!;
      if (DANGEROUS_EXTENSIONS.has(part)) {
        return { ok: false, reason: `Dangerous executable/script file type '.${part}' is forbidden` };
      }
    }
  }

  return { ok: true };
}

/**
 * Convenience helper returning boolean for safe image checks.
 */
export function isSafeImageUrl(rawUrl: string): boolean {
  return validateSafeImageUrl(rawUrl).ok;
}

/**
 * Resolves a first-party upload URL (`/api/...` or `/uploads/...`) against Next.js `basePath`
 * (`/calcart`) when running in a browser served under `/calcart`, while keeping SSR and stored
 * database URLs portable.
 */
export function resolveFirstPartyAssetUrl(rawUrl: string): string {
  const trimmed = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!trimmed || !trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return trimmed;
  }
  if (trimmed.startsWith("/calcart/")) {
    return trimmed;
  }
  if (
    typeof window !== "undefined" &&
    window.location.pathname.startsWith("/calcart") &&
    (trimmed.startsWith("/api/") || trimmed.startsWith("/uploads/"))
  ) {
    return `/calcart${trimmed}`;
  }
  return trimmed;
}
