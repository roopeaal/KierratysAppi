import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GtinSchema } from "@kierratysappi/domain";
const fetcher = vi.hoisted(() => vi.fn<typeof fetch>());
vi.mock("expo/fetch", () => ({ fetch: fetcher }));
vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));
const gtin = GtinSchema.parse("3017620422003");
describe("configured product transport security", () => {
  let api: typeof import("../api");
  beforeAll(async () => {
    // Transform and import the contract graph as setup, not within each transport assertion.
    vi.stubEnv("EXPO_PUBLIC_APP_ENV", "development");
    vi.stubEnv("EXPO_PUBLIC_API_BASE_URL", "http://127.0.0.1:3000");
    try {
      api = await import("../api");
    } finally {
      vi.unstubAllEnvs();
    }
  });
  afterEach(() => fetcher.mockReset());
  afterAll(() => vi.resetModules());

  it("rejects redirects/ambient cookies and preserves validated GTIN binding", async () => {
    fetcher.mockResolvedValue(Response.json({ status: "not_found", gtin }, { status: 404 }));
    expect(await api.requestProductLookup(gtin, "fi")).toEqual({ status: "not_found", gtin });
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({ credentials: "omit", redirect: "error" });
  });
  it("fails closed before reading a declared overlarge response", async () => {
    fetcher.mockResolvedValue(new Response("{}", { headers: { "content-length": "1000001" } }));
    expect(await api.requestProductLookup(gtin, "fi")).toMatchObject({
      status: "provider_unavailable",
    });
  });
  it("propagates cancellation and makes no request for an already cancelled call", async () => {
    const controller = new AbortController();
    fetcher.mockImplementation(
      async (_url, options) =>
        new Promise((_resolve, reject) =>
          options?.signal?.addEventListener("abort", () => reject(Error("cancelled")), {
            once: true,
          }),
        ),
    );
    const pending = api.requestProductLookup(gtin, "fi", controller.signal);
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
    controller.abort();
    await expect(pending).rejects.toBeInstanceOf(api.LookupNetworkError);
    fetcher.mockClear();
    await expect(api.requestProductLookup(gtin, "fi", controller.signal)).rejects.toBeInstanceOf(
      api.LookupNetworkError,
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("unconfigured production transport security", () => {
  let api: typeof import("../api");
  beforeAll(async () => {
    vi.stubEnv("EXPO_PUBLIC_APP_ENV", "production");
    vi.stubEnv("EXPO_PUBLIC_API_BASE_URL", "");
    try {
      api = await import("../api");
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it("has no silent loopback HTTP fallback", async () => {
    await expect(api.requestProductLookup(gtin, "fi")).rejects.toBeInstanceOf(
      api.LookupNetworkError,
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
});
