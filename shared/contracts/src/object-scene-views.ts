import profile from "./object-view-profile.json";

type Vote = { kind: string | undefined; margin: number };
type Ranked = { kind: string; similarity: number };
const bank = Object.entries(profile.centres).map(([kind, centres]) => ({
  kind,
  centres: centres.map((hex) => {
    const row = Int8Array.from({ length: 768 }, (_, i) =>
      Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16),
    );
    return { row, norm: Math.hypot(...row) };
  }),
}));

function bestView(visual: readonly number[], norm: number): Vote {
  const centered = visual.map((v, i) => v / norm - (profile.mean[i] ?? 0));
  const len = Math.hypot(...centered);
  if (!(len > 0)) return { kind: undefined, margin: 0 };
  const ranked = bank
    .map((entry) => ({
      kind: entry.kind,
      value: Math.max(
        ...entry.centres.map(
          ({ row, norm: n }) =>
            row.reduce((acc, w, j) => acc + w * (centered[j] ?? 0), 0) / (len * n),
        ),
      ),
    }))
    .sort((a, b) => b.value - a.value);
  return { kind: ranked[0]?.kind, margin: (ranked[0]?.value ?? 0) - (ranked[1]?.value ?? 0) };
}

const negative = (kind: string | undefined) =>
  kind === "outside" || kind?.startsWith("outside-") === true;
export function resolveSceneView<K extends string>(
  ranked: K[],
  view: Vote,
  peers: readonly Vote[],
  scores: readonly Ranked[],
  references: () => readonly Ranked[],
): K[] {
  const first = ranked[0];
  if (first !== "plate" && first !== "keyboard") return ranked;
  const firstScore = scores.find((s) => s.kind === first)?.similarity;
  if (firstScore === undefined) return ranked;
  if (
    first === "plate" &&
    view.kind === "outside" &&
    view.margin >= 0.05 &&
    peers.some((v) => negative(v.kind)) &&
    !peers.some((v) => ranked.some((k) => k === v.kind) && v.margin >= 0.1)
  ) {
    // A bowl must be the strongest named counterexample, not merely present.
    const top = references().reduce<Ranked | undefined>(
      (best, v) => (!best || v.similarity > best.similarity ? v : best),
      undefined,
    );
    if (top?.kind === "bowl" && top.similarity - firstScore >= -0.012) return [];
  }
  const next = ranked.find((k) => k === view.kind);
  const pair =
    first === "keyboard"
      ? next === "television" || next === "laptop"
      : next === "fork" || next === "knife";
  if (
    !next ||
    !pair ||
    view.margin < 0.035 ||
    !peers.some((v) => v.kind === next) ||
    peers.some((v) => (v.kind === first || negative(v.kind)) && v.margin >= 0.12)
  )
    return ranked;
  const nextScore = scores.find((s) => s.kind === next)?.similarity;
  if (nextScore === undefined || firstScore - nextScore > 0.1) return ranked;
  return [next, ...ranked.filter((k) => k !== next)];
}

export function orderSceneView<K extends string>(
  ranked: K[],
  visual: readonly number[],
  norm: number,
  peers: () => readonly Vote[],
  scores: readonly Ranked[],
  references: () => readonly Ranked[],
): K[] {
  if (ranked[0] !== "plate" && ranked[0] !== "keyboard") return ranked;
  return resolveSceneView(ranked, bestView(visual, norm), peers(), scores, references);
}
