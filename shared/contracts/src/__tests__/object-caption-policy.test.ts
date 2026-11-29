import { describe, expect, it } from "vitest";
import { captionDecision } from "../object-caption-policy";

const v = (kind: string, margin = 0.4) => ({ kind, margin });
const unknown = {
  focus: "unknown",
  presentation: "alternatives",
  candidates: [] as string[],
} as const;
const single = {
  focus: "single",
  presentation: "alternatives",
  candidates: ["cup", "spoon"],
} as const;
const scores = [
  { kind: "phone", similarity: 0.08 },
  { kind: "cup", similarity: 0.13 },
];
describe("caption-supervised visual evidence", () => {
  it("recovers a single unverified option from weak background only with corroboration", () => {
    const run = (weak: boolean, k: string, peer: string) =>
      captionDecision(unknown, scores, weak, v(k), v("phone"), () => [v(peer)]);
    expect(run(true, "phone", "phone")).toEqual({
      focus: "single",
      presentation: "alternatives",
      candidates: ["phone"],
    });
    expect(run(false, "phone", "phone")).toBe(unknown);
    expect(run(true, "phone", "cup")).toBe(unknown);
    expect(run(true, "bottle", "phone")).toBe(unknown);
  });
  it("never suppresses from one negative vote or changes confirmations or multiple-object observations", () => {
    const before = { ...single, candidates: [...single.candidates] };
    const check = (a: string, b: string, peer: string) =>
      captionDecision(before, scores, false, v(a), v(b), () => [v("outside-4"), v(peer)]);
    expect(check("outside:book", "outside:book", "outside").candidates).toEqual([]);
    expect(check("outside:book", "outside:vase", "outside")).toBe(before);
    expect(check("outside:book", "outside:book", "cup")).toBe(before);
    for (const state of [
      { ...before, presentation: "confirm" as const },
      { ...unknown, focus: "multiple" as const },
    ]) {
      expect(captionDecision(state, scores, true, v("phone"), v("phone"), () => [v("phone")])).toBe(
        state,
      );
    }
  });
  it("a distractor or unrecognised classifier label cannot appear as an object name", () => {
    for (const k of [
      "other",
      "multiple-cups",
      "spoon-and-fork",
      "outside:book",
      "not-in-vocabulary",
    ]) {
      expect(captionDecision(unknown, scores, true, v(k), v(k), () => [v(k)])).toBe(unknown);
    }
  });
});
