import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, api, apiListRequest, apiRequest } from "../api-client";
import { resolveApiBaseUrl } from "../api-config";
import { apiEndpoints } from "../api-endpoints";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("resolveApiBaseUrl", () => {
  it("strips trailing slashes and a mistaken /api/v1 suffix", () => {
    expect(resolveApiBaseUrl("http://localhost:4000/", "development")).toBe("http://localhost:4000");
    expect(resolveApiBaseUrl("https://api.example.com/api/v1/", "production")).toBe("https://api.example.com");
  });
  it("falls back to localhost outside production only", () => {
    expect(resolveApiBaseUrl(undefined, "development")).toBe("http://localhost:4000");
    expect(resolveApiBaseUrl("  ", "test")).toBe("http://localhost:4000");
  });
  it("accepts NEXT_PUBLIC_BETTER_AUTH_URL as a fallback, preferring the canonical API URL", () => {
    expect(
      resolveApiBaseUrl(undefined, "production", "https://freshfly-server-zeta.vercel.app"),
    ).toBe("https://freshfly-server-zeta.vercel.app");
    expect(
      resolveApiBaseUrl(
        "https://api.example.com",
        "production",
        "https://freshfly-server-zeta.vercel.app",
      ),
    ).toBe("https://api.example.com");
  });
  it("throws in production when unset (no silent Next-origin fallback)", () => {
    expect(() => resolveApiBaseUrl(undefined, "production")).toThrow(/NEXT_PUBLIC_API_BASE_URL/);
    expect(() => resolveApiBaseUrl("", "production")).toThrow(/NEXT_PUBLIC_API_BASE_URL/);
  });
  it("rejects invalid or non-http values", () => {
    expect(() => resolveApiBaseUrl("not a url", "development")).toThrow(/not a valid URL/);
    expect(() => resolveApiBaseUrl("ftp://example.com", "development")).toThrow(/http/);
  });
});

describe("apiRequest / api", () => {
  it("unwraps envelope data and always sends credentials", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ success: true, data: { id: "p1" } }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(api.get("/api/v1/products/p1")).resolves.toEqual({ id: "p1" });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.credentials).toBe("include");
    expect(init.method).toBe("GET");
  });

  it("serializes JSON bodies and query params, skipping empty values", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ success: true, data: null }));
    vi.stubGlobal("fetch", fetchMock);

    await api.post("/api/v1/cart/items", { productId: "p1", quantity: 2 }, { query: { a: 1, skip: undefined, blank: "", tags: ["x", "y"] } });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/api/v1/cart/items?a=1&tags=x%2Cy");
    expect(url).not.toContain("skip");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    expect(init.body).toBe(JSON.stringify({ productId: "p1", quantity: 2 }));
  });

  it("returns items+meta for list endpoints", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({
      success: true,
      data: [{ id: "1" }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    })));
    await expect(apiListRequest("/api/v1/products")).resolves.toEqual({
      items: [{ id: "1" }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
  });

  it("maps the server error envelope to ApiClientError", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(
      { success: false, error: { code: "FORBIDDEN", message: "Nope" } }, 403,
    )));
    await expect(apiRequest("/api/v1/users/me")).rejects.toMatchObject({
      name: "ApiClientError", code: "FORBIDDEN", status: 403, message: "Nope",
    });
  });

  it("distinguishes network failure from server errors", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));
    const err = await apiRequest("/api/v1/products").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err).toMatchObject({ code: "NETWORK_ERROR", status: 0 });
  });

  it("rejects a 2xx response without the envelope (wrong base URL / HTML)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>404</html>", { status: 200 })));
    await expect(apiRequest("/api/v1/products")).rejects.toMatchObject({ code: "UNKNOWN_ERROR" });
  });

  it("rejects absolute or protocol-relative paths", async () => {
    vi.stubGlobal("fetch", vi.fn());
    await expect(apiRequest("https://evil.example/api/v1/products")).rejects.toBeInstanceOf(TypeError);
    await expect(apiRequest("//evil.example/api/v1/products")).rejects.toBeInstanceOf(TypeError);
  });
});

describe("apiEndpoints alignment", () => {
  it("uses the /api/v1 prefix everywhere (except /health)", () => {
    const paths = [
      apiEndpoints.users.me,
      apiEndpoints.products.detail("a b"),
      apiEndpoints.cart.item("p1"),
      apiEndpoints.orders.cancel("o1"),
      apiEndpoints.payments.retry("o1"),
      apiEndpoints.storeManager.orderFulfilment("o1"),
      apiEndpoints.admin.orderStatus("o1"),
      apiEndpoints.support.ticketReplies("t1"),
      apiEndpoints.ai.ask,
    ];
    for (const p of paths) expect(p.startsWith("/api/v1/")).toBe(true);
    expect(apiEndpoints.health).toBe("/health");
    expect(apiEndpoints.products.detail("a b")).toBe("/api/v1/products/a%20b");
  });
});
