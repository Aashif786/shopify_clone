import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_IMAGE_ORIGINS,
  getImageOrigins,
  isSafeImageUrl,
  normalizeImageOrigin,
  parseImageOrigins,
  toRemotePatterns,
  validateSafeImageUrl,
} from "../../apps/web/src/lib/image-origins";
import { buildContentSecurityPolicy } from "../../apps/web/src/lib/security-headers";

function imgSrc(csp: string): string[] {
  const directive = csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("img-src "));
  expect(directive).toBeDefined();
  return directive!.slice("img-src ".length).split(" ");
}

describe("normalizeImageOrigin", () => {
  it.each([
    ["https://cdn.shopify.com", "https://cdn.shopify.com"],
    ["  HTTPS://Images.Example.COM  ", "https://images.example.com"],
    ["https://*.s3.ap-south-1.amazonaws.com", "https://*.s3.ap-south-1.amazonaws.com"],
    ["https://cdn.example.com:8443", "https://cdn.example.com:8443"],
  ])("accepts %s", (input, expected) => {
    expect(normalizeImageOrigin(input)).toBe(expected);
  });

  it.each([
    "*",
    "https://*",
    "https:",
    "http://cdn.example.com",
    "data:",
    "blob:",
    "https://cdn.example.com/path",
    "https://cdn.example.com?x=1",
    "https://user:pw@cdn.example.com",
    "https://localhost",
    "https://*.com",
    "https://-bad-.example.com",
    "javascript:alert(1)",
    "",
  ])("rejects %s", (input) => {
    expect(normalizeImageOrigin(input)).toBeNull();
  });
});

describe("parseImageOrigins / getImageOrigins", () => {
  it("keeps valid entries, drops and reports invalid ones", () => {
    const rejected: string[] = [];
    const parsed = parseImageOrigins(
      "https://cdn.shopify.com, *, http://insecure.example.com , https://img.example.org",
      (entry) => rejected.push(entry),
    );
    expect(parsed).toEqual(["https://cdn.shopify.com", "https://img.example.org"]);
    expect(rejected).toEqual(["*", "http://insecure.example.com"]);
  });

  it("returns the platform defaults when nothing is configured", () => {
    expect(getImageOrigins({})).toEqual([...DEFAULT_IMAGE_ORIGINS]);
  });

  it("adds configured origins to the defaults without duplicates", () => {
    const origins = getImageOrigins({
      STOREFRONT_IMAGE_ORIGINS: "https://cdn.shopify.com,https://images.unsplash.com",
    });
    expect(origins).toContain("https://cdn.shopify.com");
    expect(origins.filter((o) => o === "https://images.unsplash.com")).toHaveLength(1);
  });

  it("warns (without throwing) about an invalid configured entry", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    getImageOrigins({ STOREFRONT_IMAGE_ORIGINS: "*" });
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it("maps origins to next/image remote patterns, including wildcard hosts", () => {
    expect(toRemotePatterns(["https://cdn.shopify.com", "https://*.cdn.example.com"])).toEqual([
      { protocol: "https", hostname: "cdn.shopify.com" },
      { protocol: "https", hostname: "*.cdn.example.com" },
    ]);
  });
});

describe("Content-Security-Policy universal img-src", () => {
  const original = process.env.STOREFRONT_IMAGE_ORIGINS;
  function withEnv<T>(value: string | undefined, fn: () => T): T {
    if (value === undefined) delete process.env.STOREFRONT_IMAGE_ORIGINS;
    else process.env.STOREFRONT_IMAGE_ORIGINS = value;
    try {
      return fn();
    } finally {
      if (original === undefined) delete process.env.STOREFRONT_IMAGE_ORIGINS;
      else process.env.STOREFRONT_IMAGE_ORIGINS = original;
    }
  }

  it("allows universal https: images and configured origins", () => {
    const sources = withEnv("https://prod-img.thesouledstore.com,https://www.thayyilsports.in,https://cdn.shopify.com", () =>
      imgSrc(buildContentSecurityPolicy({ isDevelopment: false })),
    );
    expect(sources).toContain("https:");
    expect(sources).toContain("https://prod-img.thesouledstore.com");
    expect(sources).toContain("https://www.thayyilsports.in");
    expect(sources).toContain("https://cdn.shopify.com");
  });

  it("rejects insecure http: and bare * wildcards from CSP directives", () => {
    const sources = withEnv("https://cdn.shopify.com", () =>
      imgSrc(buildContentSecurityPolicy({ isDevelopment: false })),
    );
    expect(sources).not.toContain("*");
    expect(sources).not.toContain("http:");
  });

  it("keeps first-party, data: and blob: sources and the existing defaults in every environment", () => {
    for (const isDevelopment of [true, false]) {
      const sources = withEnv(undefined, () => imgSrc(buildContentSecurityPolicy({ isDevelopment })));
      expect(sources).toEqual(expect.arrayContaining(["'self'", "data:", "blob:", "https:"]));
      expect(sources).toEqual(expect.arrayContaining([...DEFAULT_IMAGE_ORIGINS]));
      expect(sources).toContain("https://*.razorpay.com");
    }
  });
});

describe("Deep Image Safety Scanner (validateSafeImageUrl / isSafeImageUrl)", () => {
  it("approves safe universal HTTPS images and CDN links", () => {
    const validUrls = [
      "https://prod-img.thesouledstore.com/public/theSoul/uploads/catalog/product/sample.jpg",
      "https://www.thayyilsports.in/cdn/shop/files/cricket-bat.png?v=171000",
      "https://cdn.shopify.com/s/files/1/0001/products/tee.webp",
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=1000",
      "https://res.cloudinary.com/demo/image/upload/sample.jpg",
      "https://custom-brand-bucket.s3.amazonaws.com/images/catalog/autumn-coat.avif",
      "/api/v1/stores/01934567-89ab-7cde-8000-000000000001/uploads/hero.jpg",
      "/images/storefront/banner.png",
      "//cdn.shopify.com/files/image.jpg",
    ];

    for (const url of validUrls) {
      const result = validateSafeImageUrl(url);
      expect(result.ok, `Expected '${url}' to be safe: ${result.reason}`).toBe(true);
      expect(isSafeImageUrl(url)).toBe(true);
    }
  });

  it("rejects virus droppers, executables, scripts, and binaries", () => {
    const maliciousExtensions = [
      "https://evil.com/malware.exe",
      "https://cdn.example.com/payload.bat",
      "https://cdn.example.com/install.cmd",
      "https://attacker.org/dropper.sh",
      "https://evil.com/macro.vbs",
      "https://cdn.example.com/script.js",
      "https://evil.com/setup.msi",
      "https://evil.com/hook.dll",
      "https://badsite.com/exploit.scr",
      "https://evil.com/trojan.apk",
      "https://attacker.org/webshell.php",
      "https://evil.com/shell.phtml",
      "https://badsite.com/backdoor.py",
      "https://evil.com/app.jar",
    ];

    for (const url of maliciousExtensions) {
      const result = validateSafeImageUrl(url);
      expect(result.ok, `Expected '${url}' to be rejected as executable`).toBe(false);
      expect(result.reason).toMatch(/dangerous|executable/i);
      expect(isSafeImageUrl(url)).toBe(false);
    }
  });

  it("rejects disguised double-extension attacks", () => {
    const doubleExtensions = [
      "https://evil.com/picture.jpg.exe",
      "https://cdn.com/logo.png.php",
      "https://evil.com/banner.gif.vbs",
      "https://cdn.com/product.webp.sh",
      "https://evil.com/invoice.pdf.bat",
      "/uploads/avatar.jpg.exe",
    ];

    for (const url of doubleExtensions) {
      const result = validateSafeImageUrl(url);
      expect(result.ok, `Expected double-extension '${url}' to be rejected`).toBe(false);
      expect(isSafeImageUrl(url)).toBe(false);
    }
  });

  it("blocks SSRF, loopback, private networks, and cloud instance metadata (IMDS)", () => {
    const ssrfUrls = [
      "https://localhost/secret.jpg",
      "https://app.localhost/photo.png",
      "https://server.local/internal.jpg",
      "https://db.internal/image.png",
      "https://nas.lan/family.png",
      "https://127.0.0.1/admin.png",
      "https://127.0.0.2/test.jpg",
      "https://0.0.0.0/bind.png",
      "https://169.254.169.254/latest/meta-data/iam/security-credentials",
      "https://169.254.1.1/metadata.json",
      "https://metadata.google.internal/computeMetadata/v1/",
      "https://instance-data/meta-data",
      "https://10.0.0.1/infra.png",
      "https://172.16.0.1/private.png",
      "https://172.31.255.255/internal.png",
      "https://192.168.1.1/admin-panel.png",
      "https://[::1]/private.jpg",
    ];

    for (const url of ssrfUrls) {
      const result = validateSafeImageUrl(url);
      expect(result.ok, `Expected SSRF link '${url}' to be blocked`).toBe(false);
      expect(isSafeImageUrl(url)).toBe(false);
    }
  });

  it("blocks obfuscated decimal and hex IP notations", () => {
    const obfuscated = [
      "https://2130706433/pic.jpg", // 127.0.0.1 in decimal
      "https://0x7f000001/pic.jpg", // 127.0.0.1 in hex
      "https://017700000001/pic.jpg", // octal
    ];

    for (const url of obfuscated) {
      const result = validateSafeImageUrl(url);
      expect(result.ok, `Expected obfuscated IP '${url}' to be rejected`).toBe(false);
      expect(isSafeImageUrl(url)).toBe(false);
    }
  });

  it("blocks embedded credentials, control characters, null bytes, and script injection", () => {
    const badVectors = [
      "https://admin:secret@cdn.example.com/pic.jpg",
      "https://cdn.example.com/pic.jpg\0.exe",
      "https://cdn.example.com/pic.jpg%00.exe",
      "https://cdn.example.com/pic.jpg\r\nSet-Cookie:bad=1",
      "https://cdn.example.com/pic.jpg%0d%0a",
      "javascript:alert('xss')",
      "https://cdn.example.com/pic.jpg<script>alert(1)</script>",
      "https://cdn.example.com/pic.jpg%3Cscript%3E",
      'https://cdn.example.com/pic.jpg" onerror="alert(1)',
      "http://insecure.example.com/cleartext.png", // Insecure cleartext HTTP
      "",
      "   ",
    ];

    for (const url of badVectors) {
      const result = validateSafeImageUrl(url);
      expect(result.ok, `Expected '${url}' to be rejected`).toBe(false);
      expect(isSafeImageUrl(url)).toBe(false);
    }
  });

  it("blocks known IP-logger and exploit domains", () => {
    const loggerUrls = [
      "https://grabify.link/track123.jpg",
      "https://iplogger.org/2abc.png",
      "https://2no.co/3xyz.webp",
      "https://subdomain.iplogger.org/image.gif",
    ];

    for (const url of loggerUrls) {
      const result = validateSafeImageUrl(url);
      expect(result.ok, `Expected logger URL '${url}' to be blocked`).toBe(false);
      expect(isSafeImageUrl(url)).toBe(false);
    }
  });
});
