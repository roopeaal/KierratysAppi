import { GtinSchema } from "@kierratysappi/domain";
import { describe, expect, it } from "vitest";
import { lookupBundledPackaging } from "../assessment-packaging";
import { bundledIdentityLookup } from "../bundled-identity";
import identities from "../../../../assets/data/off-finland-barcodes.json";
import identitySupplement from "../../../../assets/data/off-finland-identity-supplement.json";
import parts from "../../../../assets/data/fi-package-observations.json";
import partSupplement from "../../../../assets/data/fi-package-observations-supplement.json";
import photoCatalogue from "../../../../assets/offline-product-catalogue.json";
import { offlineCatalogue } from "../../local-vision/catalogue";
import { bundledBarcodeLookup } from "../local-first-lookup";
import { reviewedPackSearchRows } from "../reviewed-barcode-packaging";

// Four consumer packs chosen from maker listings before inspecting app coverage.
// The two known-good controls are separate. Do not treat this as a market benchmark.
const at = "2026-11-26T12:00:00.000Z";
const basket = [
  ["6412000030026", "packaging_missing", []],
  ["6412000030576", "packaging_missing", []],
  ["6412000083657", "absent", []],
  ["6408430002016", "resolved", ["plastic_packaging"]],
  ["6415600502078", "resolved", ["deposit_return"]],
  ["6408430310708", "resolved", ["plastic_packaging", "plastic_packaging", "metal_collection"]],
] as const;

describe("cold offline grocery basket, without cached or online data", () => {
  it.each(["fi", "en"] as const)(
    "counts exact identities, part routes and complete packs independently (%s)",
    (lang) => {
      const codes = new Set(
        [
          ...[
            ...identities.products,
            ...identitySupplement.products,
            ...parts.records,
            ...partSupplement.records,
            ...reviewedPackSearchRows(lang),
          ].map((row) => row.gtin),
          ...photoCatalogue.products.flatMap((row) => row.gtins),
        ].map((code) => code.padStart(14, "0")),
      );
      const counts = { named: 0, actionable: 0, multipleDestinations: 0, complete: 0 };
      for (const raw of codes) {
        const code = GtinSchema.parse(raw);
        const result =
          lookupBundledPackaging(code, lang, at) ??
          bundledIdentityLookup(code, lang) ??
          bundledBarcodeLookup(offlineCatalogue, code);
        if (result?.status !== "resolved" && result?.status !== "packaging_missing") continue;
        if (result.product.name?.value) counts.named++;
        if (result.status !== "resolved") continue;
        const routed = result.components.flatMap(({ sorting }) =>
          sorting.status === "resolved" ? [sorting.destination.id] : [],
        );
        if (routed.length) counts.actionable++;
        if (new Set(routed).size > 1) counts.multipleDestinations++;
        if (
          result.product.packagingCompleteness.value === "complete" &&
          routed.length === result.components.length
        )
          counts.complete++;
      }
      expect(counts).toEqual({
        named: 1085,
        actionable: 913,
        multipleDestinations: 154,
        complete: 0,
      });
    },
  );
  it.each(["fi", "en"] as const)("keeps identity separate from usable directions (%s)", (lang) => {
    for (const [raw, status, expected] of basket) {
      const code = GtinSchema.parse(lang === "en" ? "0" + raw : raw);
      const result = lookupBundledPackaging(code, lang, at) ?? bundledIdentityLookup(code, lang);
      expect(result?.status ?? "absent", raw).toBe(status);
      const routed =
        result?.status === "resolved"
          ? result.components.flatMap(({ sorting }) =>
              sorting.status === "resolved" ? [sorting.destination.id] : [],
            )
          : [];
      expect(routed, raw).toEqual(expected);
      if (raw === "6408430002016" && result?.status === "resolved") {
        expect(result.product.packagingCompleteness.value).toBe("partial");
        expect(result.components[0]?.observation).toMatchObject({
          shape: { value: "cup" },
          materialFamily: { value: "plastic", provenance: { sourceRecordId: raw } },
        });
        expect(
          result.components.some(
            ({ observation, sorting }) =>
              observation.shape?.value === "lid" && sorting.status === "resolved",
          ),
        ).toBe(false);
      }
    }
  });
});
