import { describe, expect, it } from "vitest";
import { tieBreakKind } from "../object-candidate-order";

describe("ambiguous shortlist tie break", () => {
  const first = "cup";
  const vote = (kind: string, margin = 0.1) => ({ kind, margin });
  it("requires independent agreement with one strong original vote", () => {
    expect(tieBreakKind(first, [vote("can"), vote("bottle")], vote("can"))).toBe("can");
    expect(tieBreakKind(first, [vote("can", 0.09), vote("bottle")], vote("can"))).toBeUndefined();
    expect(tieBreakKind(first, [vote("can"), vote("bottle")], vote("can", 0.09))).toBeUndefined();
    expect(tieBreakKind(first, [vote("can"), vote("bottle")], vote("plate"))).toBeUndefined();
  });
  it.each(["cup", "outside", "can"])("never overrides the existing decision: %s", (kind) => {
    expect(tieBreakKind(first, [vote(kind), vote("can")], vote("can"))).toBeUndefined();
  });
});
