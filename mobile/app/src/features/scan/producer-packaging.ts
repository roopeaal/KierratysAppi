import { fazerElovenaMeritaloPacks } from "./producer-packaging-fazer-elovena-meritalo";
import { saarioinenValioPacks } from "./producer-packaging-saarioinen-valio";
import type { ProducerPack } from "./producer-packaging-types";

const packs: readonly ProducerPack[] = [...saarioinenValioPacks, ...fazerElovenaMeritaloPacks];
const records = new Map(packs.map((pack) => [pack.gtin.padStart(14, "0"), pack]));
const sourceUrls = new Set(
  packs.flatMap((pack) =>
    pack.additionalSource ? [pack.sourceUrl, pack.additionalSource.url] : [pack.sourceUrl],
  ),
);

export function isReviewedProducerPackagingUrl(url: string): boolean {
  return sourceUrls.has(url);
}

export function reviewedProducerPacks(): readonly ProducerPack[] {
  return packs;
}

export function getReviewedProducerPack(
  gtin: string,
  evaluatedAt: string,
): ProducerPack | undefined {
  const pack = records.get(gtin.padStart(14, "0"));
  if (!pack) return undefined;
  const age = Date.parse(evaluatedAt) - Date.parse(pack.checkedAt);
  return Number.isFinite(age) && age >= 0 && age <= 365 * 86_400_000 ? pack : undefined;
}
