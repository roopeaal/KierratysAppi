import { type GuideLibraryItem, GuideLibrarySchema } from "@kierratysappi/recycling-engine";
import snapshot from "../../../assets/data/hsy-guide.json";

const parsed = GuideLibrarySchema.safeParse(snapshot);
export const guideLibrary = parsed.success ? parsed.data : undefined;

const missingEnglishTitles: Readonly<Record<string, string>> = {
  "26711": "Confidential paper",
  "28203": "Other waste",
  "28420": "Mixed waste at the property",
};

export function buildGuideCategories(items: readonly GuideLibraryItem[], language: "fi" | "en") {
  const categories = new Map<string, { id: string; title: string; items: GuideLibraryItem[] }>();
  for (const item of items) {
    for (const waste of item.fi.wasteTypes) {
      const title =
        (language === "en"
          ? (item.en.wasteTypes.find(({ id }) => id === waste.id)?.title ??
            missingEnglishTitles[waste.id])
          : undefined) ?? waste.title;
      const category = categories.get(waste.id) ?? { id: waste.id, title, items: [] };
      if (!category.items.includes(item)) category.items.push(item);
      categories.set(waste.id, category);
    }
  }
  const collator = new Intl.Collator(language);
  return [...categories.values()]
    .sort((a, b) => collator.compare(a.title, b.title))
    .map((category) => ({
      ...category,
      items: category.items.sort((a, b) => collator.compare(a[language].title, b[language].title)),
    }));
}
