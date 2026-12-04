import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClient } from "@/lib/api-client";
import { resolveFirstPartyAssetUrl } from "@/lib/image-origins";

const originalFetch = globalThis.fetch;
const originalWindow = globalThis.window;

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("ApiClient multipart and body serialization", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) {
      // @ts-expect-error restore missing window in node test environment
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
    vi.restoreAllMocks();
  });

  it("preserves FormData body and omits forced application/json Content-Type on post", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.method).toBe("POST");
      expect(init?.body).toBeInstanceOf(FormData);
      const headers = new Headers(init?.headers);
      expect(headers.get("content-type")).toBeNull();
      expect(headers.get("x-store-id")).toBe("store-123");
      return jsonResponse({ data: { url: "/api/v1/uploads/media-1" } }, 201);
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const client = new ApiClient("http://localhost:3000");
    const formData = new FormData();
    formData.append("file", new Blob(["hello"], { type: "text/plain" }), "sample.txt");

    const result = await client.post<{ data: { url: string } }>(
      "/api/v1/stores/store-123/uploads",
      formData,
      { headers: { "x-store-id": "store-123" } },
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ data: { url: "/api/v1/uploads/media-1" } });
  });

  it("preserves FormData body on put and patch without JSON.stringify", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.body).toBeInstanceOf(FormData);
      const headers = new Headers(init?.headers);
      expect(headers.get("content-type")).toBeNull();
      return jsonResponse({ ok: true }, 200);
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const client = new ApiClient("http://localhost:3000");
    const formA = new FormData();
    formA.append("file", new Blob(["a"]), "a.png");
    const formB = new FormData();
    formB.append("file", new Blob(["b"]), "b.png");

    await client.put("/api/v1/stores/store-123/uploads/1", formA);
    await client.patch("/api/v1/stores/store-123/uploads/1", formB);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe("PUT");
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe("PATCH");
  });

  it("still JSON-stringifies plain objects and sets application/json", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.body).toBe(JSON.stringify({ title: "Linen Shirt" }));
      const headers = new Headers(init?.headers);
      expect(headers.get("content-type")).toBe("application/json");
      return jsonResponse({ id: "prod-1" }, 201);
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const client = new ApiClient("http://localhost:3000");
    const result = await client.post<{ id: string }>("/api/v1/products", {
      title: "Linen Shirt",
    });

    expect(result).toEqual({ id: "prod-1" });
  });

  it("preserves URLSearchParams without JSON serialization", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.body).toBeInstanceOf(URLSearchParams);
      return jsonResponse({ ok: true });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const client = new ApiClient("http://localhost:3000");
    const params = new URLSearchParams({ q: "cotton" });
    await client.post("/api/v1/search", params);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("resolveFirstPartyAssetUrl", () => {
  afterEach(() => {
    if (originalWindow === undefined) {
      // @ts-expect-error restore missing window
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  it("leaves root-relative upload URLs untouched in SSR when window is undefined", () => {
    // @ts-expect-error test SSR behavior
    delete globalThis.window;
    expect(resolveFirstPartyAssetUrl("/api/v1/uploads/img-1")).toBe("/api/v1/uploads/img-1");
    expect(resolveFirstPartyAssetUrl("/uploads/img-1.png")).toBe("/uploads/img-1.png");
  });

  it("prefixes /calcart in browser context under /calcart basePath without double-prefixing", () => {
    globalThis.window = {
      location: { pathname: "/calcart/merchant/products" },
    } as unknown as Window & typeof globalThis;

    expect(resolveFirstPartyAssetUrl("/api/v1/uploads/img-1")).toBe(
      "/calcart/api/v1/uploads/img-1",
    );
    expect(resolveFirstPartyAssetUrl("/uploads/banner.jpg")).toBe(
      "/calcart/uploads/banner.jpg",
    );
    expect(resolveFirstPartyAssetUrl("/calcart/api/v1/uploads/img-1")).toBe(
      "/calcart/api/v1/uploads/img-1",
    );
    expect(resolveFirstPartyAssetUrl("https://cdn.example.com/photo.jpg")).toBe(
      "https://cdn.example.com/photo.jpg",
    );
  });
});
