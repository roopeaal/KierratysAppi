import { expect, it } from "vitest";
import { directoryAddress } from "../directory-address";
const point = {
  address: "Äänekoskentie 5, Äänekoski",
  coordinates: { latitude: 62.6, longitude: 25.7 },
};
it("resolves only the full civic address, including town, without an external lookup", () => {
  expect(directoryAddress([point, point], " ääNEkoskentie   5 Äänekoski ")).toEqual(
    point.coordinates,
  );
  for (const input of [
    "Äänekoskentie 5",
    "44100",
    "Äänekoskentie 51, Äänekoski",
    "Äänekoskentie 5, Vaasa",
  ])
    expect(directoryAddress([point], input)).toBeNull();
  expect(
    directoryAddress([{ ...point, address: "Äänekoskentie 5" }], "Äänekoskentie 5"),
  ).toBeNull();
  expect(() =>
    directoryAddress(
      [point, { ...point, coordinates: { latitude: 63, longitude: 25 } }],
      point.address,
    ),
  ).toThrow("ambiguous");
  expect(() => directoryAddress([point], "a".repeat(161))).toThrow("invalid");
});
