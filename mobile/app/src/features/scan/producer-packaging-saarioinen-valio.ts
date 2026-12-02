import type { ProducerPack } from "./producer-packaging-types";

const checkedAt = "2026-12-02T00:00:00.000Z";
const plasticTub = {
  id: "producer-tub",
  shape: "tray",
  material: "plastic",
  label: { fi: "Muovirasia", en: "Plastic tub" },
} as const;
const plasticFilm = {
  id: "producer-film",
  shape: "wrap",
  material: "plastic",
  label: { fi: "Muovikalvo", en: "Plastic film" },
} as const;
const cartonSleeve = {
  id: "producer-sleeve",
  shape: "wrap",
  material: "carton",
  label: { fi: "Kartonkiholkki", en: "Cardboard sleeve" },
} as const;

// Saarioinen mentions a film in some heating instructions without confirming
// its material. Do not copy the community seal to these reviewed packages.
const balanssiParts = [plasticTub, cartonSleeve] as const;

export const saarioinenValioPacks = [
  {
    gtin: "6412000031832",
    name: { fi: "Saarioinen Katkarapukeitto 300 g", en: "Saarioinen Shrimp Soup 300 g" },
    checkedAt,
    sourceName: "Saarioinen",
    sourceUrl: "https://www.saarioinen.fi/tuotteet/katkarapukeitto-300-g/",
    parts: [
      {
        id: "producer-bowl",
        shape: "tray",
        material: "plastic",
        label: { fi: "Muovirasia", en: "Plastic tray" },
      },
      plasticFilm,
      cartonSleeve,
    ],
  },
  {
    gtin: "6412000033225",
    name: {
      fi: "Saarioinen Balanssi Vadelma-mustikkavälipala 130 g",
      en: "Saarioinen Balanssi Raspberry and Blueberry Snack 130 g",
    },
    checkedAt,
    sourceName: "Saarioinen",
    sourceUrl: "https://www.saarioinen.fi/tuotteet/balanssi-vadelma-mustikka-valipala-130-g/",
    parts: balanssiParts,
  },
  {
    gtin: "6412000034017",
    name: {
      fi: "Saarioinen Balanssi Tyrni-vaniljapuuro 250 g",
      en: "Saarioinen Balanssi Sea Buckthorn and Vanilla Porridge 250 g",
    },
    checkedAt,
    sourceName: "Saarioinen",
    sourceUrl: "https://www.saarioinen.fi/tuotteet/balanssi-tyrni-vaniljapuuro-250-g/",
    parts: balanssiParts,
  },
  {
    gtin: "6412000034024",
    name: {
      fi: "Saarioinen Balanssi Omena-kanelipuuro 250 g",
      en: "Saarioinen Balanssi Apple and Cinnamon Porridge 250 g",
    },
    checkedAt,
    sourceName: "Saarioinen",
    sourceUrl: "https://www.saarioinen.fi/tuotteet/balanssi-omena-kanelipuuro-250-g/",
    parts: balanssiParts,
  },
  {
    gtin: "6412000034505",
    name: { fi: "Saarioinen Jauhelihapizza 200 g", en: "Saarioinen Minced Meat Pizza 200 g" },
    checkedAt,
    sourceName: "Saarioinen",
    sourceUrl: "https://www.saarioinen.fi/tuotteet/jauhelihapizza-200-g/",
    parts: [
      {
        id: "producer-bag",
        shape: "bag",
        material: "plastic",
        label: { fi: "Pussi", en: "Bag" },
      },
      {
        id: "producer-tray",
        shape: "tray",
        material: "carton",
        label: { fi: "Alusta", en: "Tray" },
      },
    ],
  },
  {
    gtin: "6408430030309",
    name: {
      fi: "Valio Oivariini Normaalisuolainen 600 g",
      en: "Valio Oivariini Regular Salt Spread 600 g",
    },
    checkedAt,
    sourceName: "Valio",
    sourceUrl: "https://www.valio.fi/tuotteet/valio-oivariini-normaalisuolainen-hyla/600-g-rasia/",
    parts: [
      plasticTub,
      {
        id: "producer-lid",
        shape: "lid",
        material: "plastic",
        label: { fi: "Muovikansi", en: "Plastic lid" },
      },
      {
        id: "producer-foil",
        shape: "wrap",
        material: "metal",
        label: { fi: "Sinetti", en: "Seal" },
        preparationNote: {
          fi: "Irrota foliosinetti rasiasta ennen lajittelua.",
          en: "Peel the foil seal off the tub before sorting.",
        },
      },
    ],
  },
  {
    gtin: "6408430048441",
    name: { fi: "Valio Play Maitokaakaojuoma 1 l", en: "Valio Play Chocolate Milk Drink 1 L" },
    checkedAt,
    sourceName: "Valio",
    sourceUrl: "https://www.valio.fi/tuotteet/valio-play-maitokaakaojuoma/",
    additionalSource: {
      name: "Rinki",
      url: "https://rinkiin.fi/2024/02/22/miten-lajitellaan-juomapakkaukset-joissa-on-kiintea-korkki/",
    },
    parts: [
      {
        id: "producer-carton",
        shape: "carton",
        material: "carton",
        label: { fi: "Kartonkipakkaus", en: "Carton" },
      },
      {
        id: "producer-cap",
        shape: "cap",
        material: "plastic",
        label: { fi: "Korkki", en: "Cap" },
        preparationNote: {
          fi: "Jätä kiinteä korkki tölkkiin ja lajittele tölkki kartonkipakkausten keräykseen. Jos korkki on jo irti, laita se muovipakkausten keräykseen.",
          en: "Leave an attached cap on the carton and recycle them together with carton packaging. If the cap is already detached, put it in plastic packaging collection.",
        },
      },
    ],
  },
] as const satisfies readonly ProducerPack[];
