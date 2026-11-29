import { expect, it } from "vitest";
import { contrastPromotion, contrastVeto } from "../object-candidate-order";
const v = (kind: string, margin = 0.13) => ({ kind, margin });
it("requires both a separated negative cluster and sufficiently strong negative text evidence", () => {
  expect(contrastVeto(v("outside-4"), 0.01)).toBe(true);
  expect(contrastVeto(v("outside-4", 0.119), 0.05)).toBe(false);
  expect(contrastVeto(v("outside-4"), -0.001)).toBe(false);
  expect(contrastVeto(v("cup"), 0.1)).toBe(false);
});
it("promotes only a close peer-backed candidate and honours strong opposing votes", () => {
  const peers = [v("fork"), v("fork", 0.02), v("cup", 0.04)];
  expect(contrastPromotion(v("fork"), 0.03, "cup", peers)).toBe(true);
  for (const opponent of ["outside", "cup"])
    expect(contrastPromotion(v("fork"), 0.03, "cup", [...peers, v(opponent)])).toBe(false);
  expect(contrastPromotion(v("fork"), 0.051, "cup", peers)).toBe(false);
  expect(contrastPromotion(v("fork", 0.079), 0.03, "cup", peers)).toBe(false);
  expect(contrastPromotion(v("fork"), 0.02, "cup", [v("fork")])).toBe(false);
});
