export const guideSearchFi = {
  bundledProductSearchAction: "Hae tuotetta nimellä tai viivakoodilla",
  bundledProductSearchTitle: "Paikalliset tuotetulokset",
  bundledProductSearchHint: "Varmista viivakoodi pakkauksesta ennen kuin valitset tuotteen.",
  bundledProductSearchCount: "Hakutuloksia: {count}",
  bundledPhotoBarcodeFound: "Viivakoodi luettu kuvasta",
  bundledPhotoOpenGuide: "Näytä pakkauksen lajitteluohje",
  guideSearchLabel: "Hae tuotetta, esinettä tai materiaalia",
  guideSearchPlaceholder: "Esim. kaukosäädin, lusikka tai pahvi",
  guideSearchHint:
    "Hae nimellä, viivakoodilla tai materiaalilla. Valitse kunta aluekohtaisia ohjeita varten.",
  guideSearchAll: "Kaikki materiaalit",
  guideSearchFilters: "Oppaan materiaalit",
  guideSearchReset: "Näytä kaikki ohjeet",
  guideSearchEmpty: "Tälle haulle ei löytynyt ohjetta.",
  guideSearchEmptyBody: "Kokeile toista nimeä, viivakoodia tai materiaalia.",
  guideSearchInvalid: "Hakua ei voitu avata. Kirjoita enintään 80 merkkiä tai näytä kaikki ohjeet.",
  guideSearchResultCount: "Materiaaliohjeita: {count}",
  guideItemResultCount: "Esineohjeita: {count}",
};

export const guideSearchEn: { readonly [Key in keyof typeof guideSearchFi]: string } = {
  bundledProductSearchAction: "Find a product by name or barcode",
  bundledProductSearchTitle: "Offline product results",
  bundledProductSearchHint: "Check the barcode on the package before choosing a product.",
  bundledProductSearchCount: "Search results: {count}",
  bundledPhotoBarcodeFound: "Barcode read from photo",
  bundledPhotoOpenGuide: "Show packaging sorting guidance",
  guideSearchLabel: "Find a product, item or material",
  guideSearchPlaceholder: "E.g. remote control, spoon or cardboard",
  guideSearchHint:
    "Search by name, barcode or material. Choose a municipality for regional guidance.",
  guideSearchAll: "All materials",
  guideSearchFilters: "Guide materials",
  guideSearchReset: "Show all guidance",
  guideSearchEmpty: "No guidance matched this search.",
  guideSearchEmptyBody: "Try another name, barcode or material.",
  guideSearchInvalid:
    "This search could not be opened. Enter up to 80 characters or show all guidance.",
  guideSearchResultCount: "Material guides: {count}",
  guideItemResultCount: "Item guides: {count}",
};
