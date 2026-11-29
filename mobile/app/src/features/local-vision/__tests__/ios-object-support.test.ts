import { describe, expect, it } from "vitest";
import { supportsIosObjectSuggestions } from "../ios-object-support";

describe("native iOS object suggestion availability", () => {
  it.each([16, "16.4", "17.7.4", "", "unknown", "18oops", Number.NaN])(
    "does not promise the model for %s",
    (value) => {
      expect(supportsIosObjectSuggestions(value)).toBe(false);
    },
  );
  it.each([18, "18.0", "18.7.1", "26.5"])("keeps object suggestions available for %s", (value) => {
    expect(supportsIosObjectSuggestions(value)).toBe(true);
  });
});
