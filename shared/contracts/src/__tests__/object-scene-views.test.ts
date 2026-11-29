import { expect, it } from "vitest";
import { resolveSceneView } from "../object-scene-views";

const v = (kind: string, margin = 0.1) => ({ kind, margin });
const s = (kind: string, similarity = 0.12) => ({ kind, similarity });
it("prefers an existing whole screen over its keyboard only with corroboration and close text scores", () => {
  const items = ["keyboard", "television"];
  const rank = (votes: ReturnType<typeof v>[], d = 0.11) =>
    resolveSceneView(items, v("television"), votes, [s("keyboard"), s("television", d)], () => []);
  expect(rank([v("television")])).toEqual(["television", "keyboard"]);
  expect(rank([])).toBe(items);
  expect(rank([v("television"), v("keyboard", 0.13)])).toBe(items);
  expect(rank([v("television")], 0.01)).toBe(items);
  expect(resolveSceneView(items, v("laptop"), [v("laptop")], [], () => [])).toBe(items);
});
it("a dish veto requires independent evidence for a bowl and cannot overrule a supported strong peer", () => {
  const items = ["plate", "spoon"];
  const rank = (voters: ReturnType<typeof v>[], refs: ReturnType<typeof s>[]) =>
    resolveSceneView(items, v("outside"), voters, [s("plate")], () => refs);
  expect(rank([v("outside-2")], [s("bowl")])).toEqual([]);
  expect(rank([], [s("bowl")])).toBe(items);
  expect(rank([v("outside"), v("spoon")], [s("bowl")])).toBe(items);
  expect(rank([v("outside")], [s("bowl", 0.1)])).toBe(items);
  expect(rank([v("outside")], [s("book", 0.15), s("bowl")])).toBe(items);
});
