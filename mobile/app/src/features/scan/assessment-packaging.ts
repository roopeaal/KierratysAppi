import { CommunityPackagingCatalogueSchema } from "@kierratysappi/contracts/community-packaging-catalogue";
import { type Gtin, type Language, parseGtin } from "@kierratysappi/domain";
import type { OfflineProductResult } from "@kierratysappi/domain/offline-product";
import communityData from "../../../assets/data/fi-package-observations.json";
import supplement from "../../../assets/data/fi-package-observations-supplement.json";
import { createCommunityPackagingLookup } from "./community-packaging-lookup";
import { reviewedBarcodeLookup, reviewedPackSearchRows } from "./reviewed-barcode-packaging";

const original = createCommunityPackagingLookup(communityData);
const additional = createCommunityPackagingLookup(supplement);
export function lookupBundledCommunityPackaging(gtin: Gtin, language: Language, at?: string) {
  return original(gtin, language, at) ?? additional(gtin, language, at);
}
export function lookupBundledPackaging(gtin: Gtin, language: Language, at?: string) {
  return (
    reviewedBarcodeLookup(gtin, language, at) ?? lookupBundledCommunityPackaging(gtin, language, at)
  );
}

export function bundledPhotoGuideCode(
  result: OfflineProductResult,
  language: Language,
  at?: string,
) {
  if (result.status !== "catalogue_match" && result.status !== "product_not_in_catalogue")
    return undefined;
  const parsed = parseGtin(result.gtin);
  return parsed.ok && lookupBundledPackaging(parsed.value, language, at) ? parsed.value : undefined;
}

function key(text: string) {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

type NameRow = { gtin: Gtin; name: string };
const primary = CommunityPackagingCatalogueSchema.safeParse(communityData);
const extra = CommunityPackagingCatalogueSchema.safeParse(supplement);
const searchIndex = (["fi", "en"] as const).map((language) => {
  const byCode = new Map<string, NameRow>();
  for (const { gtin, name } of [
    ...(extra.success ? extra.data.records : []),
    ...(primary.success ? primary.data.records : []),
    ...reviewedPackSearchRows(language),
  ])
    byCode.set(gtin.padStart(14, "0"), { gtin, name });
  return [...byCode.values()].map((row) => {
    const normalized = key(row.name);
    return { row, normalized, words: normalized.split(" ") };
  });
});

/** Searches names, never resolves ambiguous variants or picks a result automatically. */
export function searchBundledPackaging(
  query: string,
  language: Language,
  at?: string,
): readonly NameRow[] {
  if (query.length > 80 || /[\p{Cc}\p{Cf}]/u.test(query)) return [];
  const text = key(query);
  if (text.length < 3) return [];
  const rows = searchIndex[language === "fi" ? 0 : 1] ?? [];
  const code = /^\d[\d\s-]*$/u.test(query.trim()) ? parseGtin(query) : undefined;
  if (code && !code.ok) return [];
  const words = text.split(" ");
  const ranked = rows
    .filter(({ row, words: haystack }) =>
      code?.ok
        ? row.gtin.padStart(14, "0") === code.value.padStart(14, "0")
        : words.every((term) => haystack.some((word) => word.startsWith(term))),
    )
    .sort((a, b) => Number(b.normalized === text) - Number(a.normalized === text));
  const matches: NameRow[] = [];
  for (const { row } of ranked) {
    if (lookupBundledPackaging(row.gtin, language, at)) matches.push(row);
    if (matches.length === 8) break;
  }
  return matches;
}
