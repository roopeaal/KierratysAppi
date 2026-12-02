import {
  type FieldProvenance,
  type Gtin,
  GtinSchema,
  type Language,
  type MaterialFamily,
  type ObservedField,
  type PackagingShape,
} from "@kierratysappi/domain";
import { barcodeProductResult } from "./barcode-product-result";
import { getReviewedProducerPack, reviewedProducerPacks } from "./producer-packaging";

type ReviewedPart = {
  id: string;
  shape: PackagingShape;
  material: MaterialFamily;
  deposit?: "yes";
  label?: Record<Language, string>;
};
type ReviewedPack = {
  gtin: string;
  name: Record<Language, string>;
  checkedAt: string;
  sourceUrl: string;
  source: "retail-observation" | "off-corroborated";
  parts: readonly ReviewedPart[];
};

const foilTrayAndLid = [
  {
    id: "reviewed-tray",
    shape: "tray",
    material: "metal",
    label: { fi: "Alumiinivuoka", en: "Aluminium tray" },
  },
  {
    id: "reviewed-lid",
    shape: "lid",
    material: "carton",
    label: { fi: "Kartonkikansi", en: "Cardboard lid" },
  },
] as const satisfies readonly ReviewedPart[];

// Only listed parts of exact Finnish consumer GTINs, not a full packaging inventory.
// OFF rows are the source-licensed observations corroborated by the
// matching maker EAN pages linked in docs/data-and-licenses.md, not a site import.
const reviewedPacks: readonly ReviewedPack[] = [
  {
    gtin: "6408430002016",
    name: { fi: "Valiojogurtti mansikka 200 g", en: "Valio strawberry yoghurt 200 g" },
    source: "off-corroborated",
    sourceUrl: "https://world.openfoodfacts.org/product/6408430002016",
    checkedAt: "2026-11-26T00:00:00.000Z",
    // The package photo specifies plastic for the cup. Lid materials vary under
    // this GTIN; do not apply the photographed lid to every pack.
    parts: [
      {
        id: "reviewed-cup",
        shape: "cup",
        material: "plastic",
        label: { fi: "Jogurttipikari", en: "Yoghurt cup" },
      },
    ],
  },
  {
    gtin: "6408430310708",
    name: { fi: "Valio Oivariini Herkku 500 g", en: "Valio Oivariini Herkku spread 500 g" },
    source: "off-corroborated",
    sourceUrl: "https://world.openfoodfacts.org/product/6408430310708",
    checkedAt: "2026-11-25T00:00:00.000Z",
    parts: [
      {
        id: "reviewed-tub",
        shape: "tray",
        material: "plastic",
        label: { fi: "Muovirasia", en: "Plastic tub" },
      },
      {
        id: "reviewed-lid",
        shape: "lid",
        material: "plastic",
        label: { fi: "Muovikansi", en: "Plastic lid" },
      },
      {
        id: "reviewed-foil",
        shape: "wrap",
        material: "metal",
        label: { fi: "Alumiinifolio", en: "Aluminium foil" },
      },
    ],
  },
  {
    gtin: "6415600502078",
    name: { fi: "Coca-Cola Zero Sugar 1,5 l", en: "Coca-Cola Zero Sugar 1.5 L" },
    source: "retail-observation",
    sourceUrl:
      "https://www.s-kaupat.fi/tuote/coca-cola-zero-sugar-virvoitusjuoma-muovipullo-1-5-l/6415600502078",
    checkedAt: "2026-11-19T00:00:00.000Z",
    parts: [
      { id: "reviewed-deposit-bottle", shape: "bottle", material: "plastic", deposit: "yes" },
    ],
  },
  {
    gtin: "6412000034840",
    name: { fi: "Saarioinen laktoositon riisipuuro", en: "Saarioinen lactose-free rice porridge" },
    source: "off-corroborated",
    sourceUrl: "https://world.openfoodfacts.org/product/6412000034840",
    checkedAt: "2026-11-25T00:00:00.000Z",
    parts: [
      {
        id: "reviewed-tray",
        shape: "tray",
        material: "plastic",
        label: { fi: "Muovirasia", en: "Plastic tray" },
      },
      {
        id: "reviewed-film",
        shape: "wrap",
        material: "plastic",
        label: { fi: "Muovikalvo", en: "Plastic film" },
      },
      {
        id: "reviewed-sleeve",
        shape: "box",
        material: "carton",
        label: { fi: "Kartonkiholkki", en: "Cardboard sleeve" },
      },
    ],
  },
  {
    gtin: "6412000030149",
    name: { fi: "Saarioinen lihakaalilaatikko", en: "Saarioinen meat and cabbage casserole" },
    source: "off-corroborated",
    sourceUrl: "https://world.openfoodfacts.org/product/6412000030149",
    checkedAt: "2026-11-25T00:00:00.000Z",
    parts: foilTrayAndLid,
  },
  {
    gtin: "6412000030507",
    name: { fi: "Saarioinen broilermakaronilaatikko", en: "Saarioinen chicken macaroni casserole" },
    source: "off-corroborated",
    sourceUrl: "https://world.openfoodfacts.org/product/6412000030507",
    checkedAt: "2026-11-25T00:00:00.000Z",
    parts: foilTrayAndLid,
  },
];
const records = new Map(reviewedPacks.map((row) => [row.gtin.padStart(14, "0"), row]));

export function reviewedPackSearchRows(language: Language) {
  return [...reviewedPacks, ...reviewedProducerPacks()].map((row) => ({
    gtin: GtinSchema.parse(row.gtin),
    name: row.name[language],
  }));
}

export function reviewedBarcodeLookup(
  gtin: Gtin,
  language: Language,
  evaluatedAt = new Date().toISOString(),
) {
  const producer = getReviewedProducerPack(gtin, evaluatedAt);
  if (producer) {
    const provenance: FieldProvenance = {
      sourceId: "reviewed-producer-fi-packaging",
      sourceName: producer.sourceName,
      sourceRecordId: producer.gtin,
      sourceUrl: producer.sourceUrl,
      retrievedAt: producer.checkedAt,
      lastConfirmedAt: producer.checkedAt,
      confidence: 0.88,
      verificationStatus: "verified",
      license: {
        id: "manual-factual-observation",
        name: "Original observations from public packaging guidance",
        attributionText: producer.additionalSource
          ? `${producer.sourceName}; ${producer.additionalSource.name}`
          : producer.sourceName,
        shareAlike: false,
      },
    };
    const observed = <T>(value: T): ObservedField<T> => ({ value, provenance });
    const result = barcodeProductResult(
      {
        gtin,
        name: observed(producer.name[language]),
        packagingCompleteness: observed("partial"),
        packagingComponents: producer.parts.map((part) => ({
          id: part.id,
          packagingStatus: observed("packaging"),
          shape: observed(part.shape),
          materialFamily: observed(part.material),
          displayName: observed(part.label[language]),
          conditions: { hazardousResidue: "unknown", pressurized: "unknown", emptied: "unknown" },
        })),
      },
      { id: provenance.sourceId, name: provenance.sourceName },
      { hit: true, storedAt: producer.checkedAt, expiresAt: producer.checkedAt },
      language,
      evaluatedAt,
    );
    if (result.status !== "resolved") return result;
    return {
      ...result,
      components: result.components.map((component) => {
        const note = producer.parts.find(
          (part) => part.id === component.observation.id,
        )?.preparationNote;
        if (!note || component.sorting.status !== "resolved") return component;
        return { ...component, sorting: { ...component.sorting, preparation: note } };
      }),
    };
  }
  const row = records.get(gtin.padStart(14, "0"));
  if (!row || evaluatedAt < row.checkedAt) return null;
  const off = row.source === "off-corroborated";
  const provenance: FieldProvenance = {
    sourceId: off ? "reviewed-off-fi-packaging" : "reviewed-fi-packaging",
    sourceName: off ? "Open Food Facts contributors" : "S-kaupat",
    sourceRecordId: row.gtin,
    sourceUrl: row.sourceUrl,
    retrievedAt: row.checkedAt,
    lastConfirmedAt: row.checkedAt,
    confidence: 0.88,
    verificationStatus: "verified",
    license: off
      ? {
          id: "odbl-1.0-dbcl-1.0",
          name: "ODbL-1.0 database / DbCL-1.0 contents",
          url: "https://opendatacommons.org/licenses/odbl/1-0/",
          attributionText: "Open Food Facts contributors",
          shareAlike: true,
        }
      : {
          id: "manual-factual-observation",
          name: "Original observations from a public product listing",
          attributionText: "S-kaupat",
          shareAlike: false,
        },
  };
  const observed = <T>(value: T): ObservedField<T> => ({ value, provenance });
  return barcodeProductResult(
    {
      gtin,
      name: observed(row.name[language]),
      packagingCompleteness: observed("partial"),
      packagingComponents: row.parts.map((part) => ({
        id: part.id,
        packagingStatus: observed("packaging"),
        shape: observed(part.shape),
        materialFamily: observed(part.material),
        ...(part.label ? { displayName: observed(part.label[language]) } : {}),
        ...(part.deposit ? { depositReturnStatus: observed(part.deposit) } : {}),
        conditions: {
          hazardousResidue: "unknown" as const,
          pressurized: "unknown" as const,
          emptied: "unknown" as const,
        },
      })),
    },
    { id: provenance.sourceId, name: provenance.sourceName },
    { hit: true, storedAt: row.checkedAt, expiresAt: row.checkedAt },
    language,
    evaluatedAt,
  );
}
