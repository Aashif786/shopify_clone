import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy } from "../apps/web/src/lib/security-headers";

describe("HTTP response header budget for Nginx 4 KB compatibility", () => {
  it("disables preload on storefront design theme fonts to avoid Link header overflow", () => {
    const fontsSource = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/src/lib/design-theme-fonts.ts"),
      "utf8",
    );

    const preloadFalseMatches = fontsSource.match(/preload:\s*false/g) ?? [];
    expect(preloadFalseMatches.length).toBeGreaterThanOrEqual(7);

    const layoutSource = fs.readFileSync(
      path.resolve(process.cwd(), "apps/web/app/layout.tsx"),
      "utf8",
    );
    expect(layoutSource).toMatch(/Manrope\([\s\S]*?preload:\s*false/);
    expect(layoutSource).toMatch(/IBM_Plex_Mono\([\s\S]*?preload:\s*false/);
  });

  it("ensures scripts/apply-patches.py does not strip preload: false on VPS deploy", () => {
    const patchScript = fs.readFileSync(
      path.resolve(process.cwd(), "scripts/apply-patches.py"),
      "utf8",
    );
    expect(patchScript).not.toContain("content.replace('  preload: false");
    expect(patchScript).not.toContain('content.replace("  preload: false');
  });

  it("keeps baseline CSP header size bounded well under 2 KB", () => {
    const csp = buildContentSecurityPolicy({ isDevelopment: false, nonce: "abcdefghijklmnopqrstuv==" });
    expect(csp.length).toBeLessThan(2048);
  });
});
