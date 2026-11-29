import type { CollectionPoint } from "@kierratysappi/contracts/collection-points";
import type { Coordinates } from "@kierratysappi/domain";
import { AddressLookupIssue } from "./manual-location";

const normalize = (s: string) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .trim()
    .replace(/[,\s]+/gu, " ");

// Only a full civic address with locality can identify a directory point.
// Never geocode a partial street, a postcode alone or the average of several points.
export function directoryAddress(
  points: readonly Pick<CollectionPoint, "address" | "coordinates">[],
  input: string,
): Coordinates | null {
  if (!input.trim() || input.length > 160 || /\p{C}/u.test(input))
    throw new AddressLookupIssue("invalid");
  const query = normalize(input);
  let result: Coordinates | null = null;
  for (const { address, coordinates } of points) {
    if (
      !address ||
      !/^[^,]*\p{L}[^,]*\s\d+[\p{L}\d-]*,\s*(?:\d{5}\s+)?\p{L}[^,]*$/u.test(address) ||
      normalize(address) !== query
    )
      continue;
    if (
      result &&
      (result.latitude !== coordinates.latitude || result.longitude !== coordinates.longitude)
    )
      throw new AddressLookupIssue("ambiguous");
    result = coordinates;
  }
  return result;
}
