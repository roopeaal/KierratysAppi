import { describe, expect, it } from "vitest";
import { buildGuideCategories, guideLibrary } from "../library";

describe("regional guide categories", () => {
  it("includes every source-tagged category and never infers membership", () => {
    expect(guideLibrary).toBeDefined();
    const items = guideLibrary?.items ?? [];
    const categories = buildGuideCategories(items, "fi");
    expect(categories).toHaveLength(33);
    for (const category of categories) {
      const members = items.filter((item) =>
        item.fi.wasteTypes.some(({ id }) => id === category.id),
      );
      expect(category.items.map(({ id }) => id).sort()).toEqual(members.map(({ id }) => id).sort());
    }
  });

  it("uses matching source IDs in English and labels missing translations without guessing membership", () => {
    const items = guideLibrary?.items ?? [];
    const fi = buildGuideCategories(items, "fi");
    const en = buildGuideCategories(items, "en");
    expect(en.map(({ id }) => id).sort()).toEqual(fi.map(({ id }) => id).sort());
    expect(en.find(({ id }) => id === "181")?.title).toBe("Biowaste");
    expect(en.find(({ id }) => id === "28420")?.title).toBe("Mixed waste at the property");
    expect(buildGuideCategories([], "en")).toEqual([]);
  });
});
