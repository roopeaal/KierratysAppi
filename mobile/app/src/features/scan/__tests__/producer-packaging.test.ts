import { ProductLookupResultSchema } from "@kierratysappi/contracts/lookup-schema";
import { GtinSchema, safeWebUrl } from "@kierratysappi/domain";
import { describe, expect, it } from "vitest";
import {
  lookupBundledCommunityPackaging,
  lookupBundledPackaging,
  searchBundledPackaging,
} from "../assessment-packaging";
import { isReviewedProducerPackagingUrl, reviewedProducerPacks } from "../producer-packaging";
import { reviewedBarcodeLookup } from "../reviewed-barcode-packaging";

const checkedAt = "2026-12-02T10:00:00.000Z";
const plastic = "plastic_packaging";
const carton = "carton_packaging";
const metal = "metal_collection";

describe("producer-checked offline packaging corrections", () => {
  it.each([
    ["6412000031832", [plastic, plastic, carton]],
    ["6412000033225", [plastic, carton]],
    ["6412000034017", [plastic, carton]],
    ["6412000034024", [plastic, carton]],
    ["6412000034505", [plastic, carton]],
    ["6408430030309", [plastic, plastic, metal]],
    ["6408430048441", [carton, plastic]],
    ["6411402578525", [carton]],
    ["6413467487606", [plastic, carton]],
    ["6411200002017", [carton, carton]],
    ["6411200111528", [carton, carton]],
    ["6411200211143", [carton, carton]],
    ["6411200111504", [carton, carton]],
    ["6411200110613", [carton, carton]],
    ["6418116256138", ["glass_packaging", metal]],
  ] as const)(
    "returns only documented parts with versioned Finnish guidance for %s",
    (code, destinations) => {
      const gtin = GtinSchema.parse(code);
      expect(lookupBundledCommunityPackaging(gtin, "en", checkedAt)?.status).toBe("resolved");
      for (const [language, input] of [
        ["fi", gtin],
        ["en", GtinSchema.parse(`0${code}`)],
      ] as const) {
        const result = ProductLookupResultSchema.parse(
          lookupBundledPackaging(input, language, checkedAt),
        );
        expect(result.status).toBe("resolved");
        if (result.status !== "resolved") throw new Error("expected resolved packaging");
        expect(result.product.packagingCompleteness.value).toBe("partial");
        expect(result.product.packagingCompleteness.provenance.sourceId).toBe(
          "reviewed-producer-fi-packaging",
        );
        expect(
          result.components.map(({ sorting }) =>
            sorting.status === "resolved" ? sorting.destination.id : null,
          ),
        ).toEqual(destinations);
        for (const { observation, sorting } of result.components) {
          expect(observation.displayName?.value).toBeTruthy();
          expect(observation.materialFamily?.provenance).toMatchObject({
            sourceRecordId: code,
            lastConfirmedAt: "2026-12-02T00:00:00.000Z",
            verificationStatus: "verified",
            license: { id: "manual-factual-observation" },
          });
          expect(observation.depositReturnStatus).toBeUndefined();
          expect(sorting).toMatchObject({
            rule: {
              jurisdiction: "FI",
              checkedAt: expect.any(String),
              version: expect.any(String),
            },
            confidence: { tier: expect.any(String) },
            explanation: { [language]: expect.any(String) },
          });
        }
        expect(searchBundledPackaging(code, language, checkedAt)).toEqual([
          { gtin: code, name: result.product.name?.value },
        ]);
      }
    },
  );

  it("does not instruct the user to detach a tethered cap", () => {
    const result = reviewedBarcodeLookup(GtinSchema.parse("6408430048441"), "en", checkedAt);
    expect(result).toMatchObject({
      components: [
        { sorting: { destination: { id: carton } } },
        {
          observation: { materialFamily: { provenance: { sourceName: "Valio" } } },
          sorting: {
            destination: { id: plastic },
            preparation: {
              fi: expect.stringMatching(/Jätä kiinteä korkki.*Jos korkki on jo irti/u),
              en: expect.stringMatching(/Leave an attached cap.*If the cap is already detached/u),
            },
          },
        },
      ],
    });
  });

  it("does not transfer packaging to a nearby GTIN, claim unknown parts, or use stale review facts", () => {
    const gtin = GtinSchema.parse("6412000034017");
    const result = reviewedBarcodeLookup(gtin, "fi", checkedAt);
    expect(result?.status === "resolved" && result.components.map((p) => p.observation.id)).toEqual(
      ["producer-tub", "producer-sleeve"],
    );
    expect(reviewedBarcodeLookup(GtinSchema.parse("6412004034846"), "fi", checkedAt)).toBeNull();
    expect(reviewedBarcodeLookup(gtin, "fi", "2026-12-01T22:00:00.000Z")).toBeNull();
    expect(reviewedBarcodeLookup(gtin, "fi", "2027-12-03T00:00:00.000Z")).toBeNull();
  });

  it("keeps unique exact records, distinct part IDs and openable source links", () => {
    const packs = reviewedProducerPacks();
    expect(new Set(packs.map((pack) => pack.gtin)).size).toBe(15);
    for (const pack of packs) {
      expect(new Set(pack.parts.map((part) => part.id)).size).toBe(pack.parts.length);
      const urls = [pack.sourceUrl, ...(pack.additionalSource ? [pack.additionalSource.url] : [])];
      for (const url of urls) {
        expect(safeWebUrl(url)).toBe(url);
        expect(isReviewedProducerPackagingUrl(url)).toBe(true);
      }
    }
  });
});
