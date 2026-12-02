import type { ProducerPack } from "./producer-packaging-types";

const checkedAt = "2026-12-02T00:00:00.000Z";
const fazerSource =
  "https://fazerpro.fazer.com/globalassets/bakery-images/bakery-catalogs/lajittelu-ja-kierratysohjeet-fazerin-leipomopakkaukset.pdf";
const elovenaSource = {
  checkedAt,
  sourceName: "Elovena (Raisio)",
  sourceUrl: "https://elovena.fi/vastuullisuus/ymparistoystavalliset-pakkaukset/",
} as const;
const cartonBox = {
  id: "outer-box",
  shape: "box",
  material: "carton",
  label: { fi: "Laatikko", en: "Box" },
} as const;
const biscuitParts = [
  cartonBox,
  {
    id: "biscuit-wrapper",
    shape: "wrap",
    material: "carton",
    label: { fi: "Kääre", en: "Wrapper" },
  },
] as const satisfies ProducerPack["parts"];

// Each product-page GTIN was checked against its manufacturer's packaging
// instructions. "Carton" is the broad paperboard collection-compatible family,
// not a claim that a wrapper is uncoated paper or has a specific PAP subtype.
export const fazerElovenaMeritaloPacks = [
  {
    gtin: "6411402578525",
    name: { fi: "Fazer Imatran riisipiirakka 420 g", en: "Fazer Imatran rice pasties 420 g" },
    checkedAt,
    sourceName: "Fazer Leipomot",
    sourceUrl: `${fazerSource}#page=1`,
    additionalSource: {
      name: "Fazer Pro",
      url: "https://fazerpro.fazer.com/katalogi/tuotteet/ruokaisat-tuotteet/ruokaisat-tuoretuotteet/riisipiirakat/fazer-imatran-riisipiirakka-6kpl-420g/",
    },
    parts: [
      {
        id: "rice-pasty-wrapper",
        shape: "wrap",
        material: "carton",
        label: { fi: "Kääre", en: "Wrapper" },
      },
    ],
  },
  {
    gtin: "6413467487606",
    name: {
      fi: "Oululainen Pullava Appelsiinirahkapitko 400 g",
      en: "Oululainen Pullava orange quark loaf 400 g",
    },
    checkedAt,
    sourceName: "Fazer Leipomot",
    sourceUrl: `${fazerSource}#page=2`,
    additionalSource: {
      name: "Fazer Pro",
      url: "https://fazerpro.fazer.com/katalogi/tuotteet/makeat-leipomotuotteet/makeat-tuoreet-leipomotuotteet/pitkot-ja-taytepitkot/oululainen-pullava-appelsiinirahkapitko-400g-kausimaku/",
    },
    parts: [
      {
        id: "loaf-wrapper",
        shape: "wrap",
        material: "plastic",
        label: { fi: "Kääre", en: "Wrapper" },
      },
      {
        id: "loaf-tray",
        shape: "tray",
        material: "carton",
        label: { fi: "Alusta", en: "Tray" },
      },
    ],
  },
  {
    gtin: "6411200002017",
    name: {
      fi: "Elovena banaani-suklaa-välipalakeksi 300 g",
      en: "Elovena banana and chocolate oat biscuits 300 g",
    },
    ...elovenaSource,
    additionalSource: {
      name: "Raisio Food Solutions",
      url: "https://www.raisiofoodsolutions.fi/tuotteet/elovena-valipalakaurakeksi-100-kauraa-banaani-suklaa",
    },
    parts: biscuitParts,
  },
  {
    gtin: "6411200111528",
    name: {
      fi: "Elovena karpalo-kinuski-välipalakeksi 300 g",
      en: "Elovena cranberry and toffee oat biscuits 300 g",
    },
    ...elovenaSource,
    additionalSource: {
      name: "Raisio Food Solutions",
      url: "https://www.raisiofoodsolutions.fi/tuotteet/elovena-valipalakeksi-100-kauraa-karpalokinuski",
    },
    parts: biscuitParts,
  },
  {
    gtin: "6411200211143",
    name: {
      fi: "Elovena hedelmä-välipalakeksi 300 g",
      en: "Elovena fruit oat biscuits 300 g",
    },
    ...elovenaSource,
    additionalSource: {
      name: "Raisio Food Solutions",
      url: "https://www.raisiofoodsolutions.fi/tuotteet/elovena-valipalakeksi-100-kauraa-hedelma",
    },
    parts: biscuitParts,
  },
  {
    gtin: "6411200111504",
    name: {
      fi: "Elovena mustikka-valkosuklaa-välipalakeksi 300 g",
      en: "Elovena blueberry and white chocolate oat biscuits 300 g",
    },
    ...elovenaSource,
    additionalSource: {
      name: "Raisio Food Solutions",
      url: "https://www.raisiofoodsolutions.fi/hubfs/Raisio%20VK-kuvasto%209-12_2024_web.pdf#page=9",
    },
    parts: biscuitParts,
  },
  {
    gtin: "6411200110613",
    name: {
      fi: "Elovena korvapuusti-annospikapuuro 240 g",
      en: "Elovena cinnamon bun instant porridge 240 g",
    },
    ...elovenaSource,
    additionalSource: {
      name: "Raisio Food Solutions",
      url: "https://www.raisiofoodsolutions.fi/hubfs/brochures/VK-kuvasto_2_2025_web_3-compressed.pdf#page=18",
    },
    parts: [
      cartonBox,
      {
        id: "porridge-sachet",
        shape: "bag",
        material: "carton",
        label: { fi: "Pussi", en: "Bag" },
      },
    ],
  },
  {
    gtin: "6418116256138",
    name: {
      fi: "Meritalon suomalainen mustaherukkahillo 410 g",
      en: "Meritalo Finnish blackcurrant jam 410 g",
    },
    checkedAt,
    sourceName: "Marjajaloste Meritalo Oy",
    sourceUrl: "https://meritalo.com/tuote/mustaherukkahillo-410g",
    additionalSource: {
      name: "S-kaupat",
      url: "https://www.s-kaupat.fi/tuote/meritalo-suomalainen-mustaherukkahillo-410g/6418116256138",
    },
    parts: [
      { id: "jam-jar", shape: "jar", material: "glass", label: { fi: "Purkki", en: "Jar" } },
      { id: "jam-lid", shape: "lid", material: "metal", label: { fi: "Kansi", en: "Lid" } },
    ],
  },
] as const satisfies readonly ProducerPack[];
