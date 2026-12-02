import type { Language, MaterialFamily, PackagingShape } from "@kierratysappi/domain";

type ProducerPart = {
  id: string;
  shape: PackagingShape;
  material: MaterialFamily;
  label: Record<Language, string>;
  preparationNote?: Record<Language, string>;
};

/** Individually checked public facts about documented parts, never a full inventory. */
export type ProducerPack = {
  gtin: string;
  name: Record<Language, string>;
  checkedAt: string;
  sourceName: string;
  sourceUrl: string;
  additionalSource?: { name: string; url: string };
  parts: readonly ProducerPart[];
};
