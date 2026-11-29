import { GtinSchema } from "@kierratysappi/domain";
import { describe, expect, it } from "vitest";
import { parseLookupHttpResponse } from "../lookup-response";
import { reviewedBarcodeLookup } from "../reviewed-barcode-packaging";

const gtin = GtinSchema.parse("3017620422003");

describe("lookup HTTP response boundary", () => {
  it("does not display another product's or another part's directions under the scanned code", () => {
    const code = GtinSchema.parse("6408430310708");
    const valid = reviewedBarcodeLookup(code, "en", "2026-11-27T12:00:00.000Z");
    if (valid?.status !== "resolved") throw Error("Oivariini reference must resolve");
    expect(parseLookupHttpResponse(200, valid, code)).toEqual(valid);
    const [first, second, third] = valid.components;
    if (!first || !second || !third) throw Error("missing fixture part");
    for (const payload of [
      { ...valid, product: { ...valid.product, gtin } },
      { ...valid, components: [first, second, second] },
      { ...valid, components: [first, second] },
      { ...valid, components: [first, second, { ...third, sorting: first.sorting }] },
      {
        ...valid,
        components: [
          first,
          second,
          {
            ...third,
            observation: { ...third.observation, materialFamily: first.observation.materialFamily },
          },
        ],
      },
      { ...valid, status: "packaging_missing", missingFields: ["packagingComponents"] },
    ]) {
      expect(parseLookupHttpResponse(200, payload, code).status).toBe("provider_unavailable");
    }
    expect(
      parseLookupHttpResponse(
        200,
        { ...valid, product: { ...valid.product, gtin: "0" + code } },
        code,
      ).status,
    ).toBe("resolved");
  });
  it("keeps a valid not-found response distinct from offline", () => {
    expect(parseLookupHttpResponse(404, { status: "not_found", gtin }, gtin)).toEqual({
      status: "not_found",
      gtin,
    });
  });

  it("turns malformed, mismatched, or status-confused responses into source unavailability", () => {
    for (const [status, payload] of [
      [500, { error: "proxy failure" }],
      [200, { status: "not_found", gtin }],
      [404, { status: "not_found", gtin: "6410405196811" }],
    ] as const) {
      expect(parseLookupHttpResponse(status, payload, gtin)).toEqual({
        status: "provider_unavailable",
        gtin,
        retryable: true,
      });
    }
  });
});
