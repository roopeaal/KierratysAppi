import type { Gtin, Language } from "@kierratysappi/domain";
import original from "../../../assets/data/off-finland-barcodes.json";
import supplement from "../../../assets/data/off-finland-identity-supplement.json";
import { createBarcodeLibraryLookup } from "./barcode-library";

const originalLibrary = createBarcodeLibraryLookup(original);
const extraLibrary = createBarcodeLibraryLookup(supplement);
export function bundledIdentityLookup(gtin: Gtin, language: Language) {
  return originalLibrary.lookup(gtin, language) ?? extraLibrary.lookup(gtin, language);
}
