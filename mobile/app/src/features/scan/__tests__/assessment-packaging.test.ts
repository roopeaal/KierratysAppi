import { GtinSchema } from "@kierratysappi/domain";
import { describe, expect, it } from "vitest";
import community from "../../../../assets/data/fi-package-observations.json";
import supplement from "../../../../assets/data/fi-package-observations-supplement.json";
import {
  bundledPhotoGuideCode,
  lookupBundledPackaging,
  searchBundledPackaging,
} from "../assessment-packaging";
import { reviewedPackSearchRows } from "../reviewed-barcode-packaging";

const at = "2026-11-26T10:00:00.000Z";

describe("assessment package reuse", () => {
  it("finds a product by name or exact code without guessing a variant", () => {
    const code = "6408430310708";
    const results = searchBundledPackaging("oivariini herkku", "fi", at);
    expect(results[0]).toMatchObject({ gtin: code, name: "Valio Oivariini Herkku 500 g" });
    expect(searchBundledPackaging("0" + code, "en", at)).toEqual([
      { gtin: code, name: "Valio Oivariini Herkku spread 500 g" },
    ]);
    expect(searchBundledPackaging("6408430310709", "fi", at)).toEqual([]);
    expect(searchBundledPackaging("nonexistent-brand", "en", at)).toEqual([]);
    expect(searchBundledPackaging("Oivariini\nHerkku", "fi", at)).toEqual([]);
  });

  it("exposes every bundled code with a Finnish sorting destination to offline search", () => {
    const representative = new Map(
      [...community.records, ...supplement.records, ...reviewedPackSearchRows("fi")].map((row) => [
        row.gtin.padStart(14, "0"),
        row.gtin,
      ]),
    );
    let actionable = 0;
    for (const code of representative.values()) {
      const result = lookupBundledPackaging(GtinSchema.parse(code), "fi", at);
      if (
        result?.status !== "resolved" ||
        !result.components.some((part) => part.sorting.status === "resolved")
      )
        continue;
      expect(
        searchBundledPackaging(code, "fi", at).map(({ gtin }) => gtin.padStart(14, "0")),
      ).toEqual([code.padStart(14, "0")]);
      actionable++;
    }
    expect(actionable).toBe(913);
  });

  it("uses a barcode read from the photo, never an unconfirmed visual suggestion", () => {
    const code = GtinSchema.parse("3800500043333");
    expect(
      bundledPhotoGuideCode({ status: "product_not_in_catalogue", gtin: code }, "fi", at),
    ).toBe(code);
    expect(bundledPhotoGuideCode({ status: "ambiguous_barcode" }, "fi", at)).toBeUndefined();
    expect(bundledPhotoGuideCode({ status: "unknown" }, "fi", at)).toBeUndefined();
    expect(
      bundledPhotoGuideCode(
        { status: "product_not_in_catalogue", gtin: GtinSchema.parse("2000000000008") },
        "fi",
        at,
      ),
    ).toBeUndefined();
  });
});
