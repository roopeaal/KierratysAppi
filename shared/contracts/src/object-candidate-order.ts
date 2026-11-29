import contrastProfile from "./object-contrast-profile.json";
import { decodeHead as decode, visualVote, decodeWeights as weights } from "./object-linear-head";
import outsideProfile from "./object-outside-profile.json";
import profile from "./object-rank-profile.json";
import { orderSceneView } from "./object-scene-views";
import tieProfile from "./object-tiebreak-profile.json";

const outsideBank = Object.entries(outsideProfile).map(([kind, hex]) => {
  const row = weights(hex);
  return { kind, row, norm: Math.hypot(...row) };
});

// Decode the frozen 8-bit heads once. They reuse the same encoder output.
const experts = profile.experts.map(decode);
const tieHead = decode(tieProfile);
const contrastHead = decode(contrastProfile);
export function supportingVotes(visual: readonly number[], norm: number) {
  return [visualVote(contrastHead, visual, norm), visualVote(tieHead, visual, norm)];
}
type Vote = { kind: string | undefined; margin: number };

// Disjoint negative clusters are internal classifier labels, not user-facing
// object types. Only act on them with independent text-reference evidence.
export function contrastVeto(vote: Vote, negativeTextLead: number) {
  return vote.kind?.startsWith("outside-") === true && vote.margin >= 0.12 && negativeTextLead >= 0;
}

export function contrastPromotion(
  vote: Vote,
  scoreGap: number,
  current: string,
  peers: readonly Vote[],
) {
  if (!vote.kind || vote.kind.startsWith("outside-") || vote.margin < 0.08 || scoreGap > 0.05)
    return false;
  return (
    peers.filter((v) => v.kind === vote.kind).length >= 2 &&
    peers.some((v) => v.kind === vote.kind && v.margin >= 0.08) &&
    !peers.some((v) => (v.kind === current || v.kind === "outside") && v.margin >= 0.08)
  );
}

/** Resolve disagreement only inside an existing ambiguous shortlist. An
 * explicit opposing vote for the current first choice or outside wins a veto. */
export function tieBreakKind(
  first: string,
  votes: readonly { kind: string | undefined; margin: number }[],
  tie: { kind: string | undefined; margin: number },
) {
  if (
    !tie.kind ||
    tie.margin < 0.1 ||
    votes.length !== 2 ||
    votes[0]?.kind === votes[1]?.kind ||
    votes.some((v) => !v.kind || v.kind === first || v.kind === "outside") ||
    !votes.some((v) => v.kind === tie.kind && v.margin >= 0.1)
  )
    return undefined;
  return tie.kind;
}

/** An auxiliary classifier cannot add a candidate, verify material or override
 * abstention. Outside references can veto an uncorroborated shortlist only. */
export function orderCloseCandidates<K extends string>(
  candidates: K[],
  scores: readonly { kind: string; similarity: number }[],
  visual?: readonly number[],
): K[] {
  const first = candidates[0];
  if (!first || !visual || candidates.length < 2) return candidates;
  const norm = Math.hypot(...visual);
  if (norm === 0) return candidates;
  const vote = (head: (typeof experts)[number]) => visualVote(head, visual, norm);
  const votes = experts.map(vote);
  let cachedTie: ReturnType<typeof vote> | undefined;
  const tie = () => (cachedTie ??= vote(tieHead));
  const agreed = votes.every((v) => v.kind === votes[0]?.kind) ? votes[0]?.kind : undefined;
  const firstScore = scores.find((r) => r.kind === first)?.similarity;
  let references: undefined | { kind: string; similarity: number }[];
  const negativeReferences = () =>
    (references ??= outsideBank.map((ref) => ({
      kind: ref.kind,
      similarity: ref.row.reduce((s, w, i) => s + w * (visual[i] ?? 0), 0) / (norm * ref.norm),
    })));
  if (
    firstScore !== undefined &&
    (!agreed || agreed === "outside") &&
    !votes.some((v) => v.kind === first) &&
    experts.some((h) => h.classes.includes(first))
  ) {
    if (agreed === "outside" && firstScore < 0.12 && votes.every((v) => v.margin >= 0.1)) return [];
    let best = -Infinity;
    let label = "";
    for (const ref of negativeReferences()) {
      const similarity = ref.similarity;
      if (similarity > best) {
        best = similarity;
        label = ref.kind;
      }
    }
    // Pouring vessels share silhouettes with mugs; require stronger evidence.
    if (best - firstScore >= (label === "pitcher" || label === "teapot" ? 0.065 : 0.018)) return [];
  }
  const preferred = agreed
    ? votes.every((v) => v.margin >= profile.margin)
      ? agreed
      : undefined
    : votes.some((v) => v.margin >= 0.1) &&
        !votes.some((v) => v.kind === first || v.kind === "outside")
      ? tieBreakKind(first, votes, tie())
      : undefined;
  const match = candidates.find((k) => k === preferred);
  const score = (kind: string) => scores.find((r) => r.kind === kind)?.similarity;
  const moveFirst = (kind: K) => [kind, ...candidates.filter((k) => k !== kind)];
  const oldFirst =
    match && firstScore !== undefined && firstScore - (score(match) ?? -Infinity) <= profile.gap
      ? match
      : first;
  const ranked = oldFirst === first ? candidates : moveFirst(oldFirst);
  if (!contrastHead.classes.includes(oldFirst)) return ranked;
  const contrast = vote(contrastHead);
  const finish = (items: K[]) =>
    orderSceneView(
      items,
      visual,
      norm,
      () => [contrast, ...votes, tie()],
      scores,
      negativeReferences,
    );
  if (!contrast.kind || contrast.margin < 0.08 || contrast.kind === oldFirst) return finish(ranked);
  const current = score(oldFirst);
  if (current === undefined) return ranked;
  if (contrast.kind.startsWith("outside-")) {
    if (contrast.margin < 0.12) return finish(ranked);
    // A negative cluster alone is not grounds to discard a shortlist:
    // an independent named negative text reference must also beat its leader.
    if (
      negativeReferences().some((ref) =>
        contrastVeto(
          contrast,
          ref.similarity -
            current -
            (ref.kind === "pitcher" || ref.kind === "teapot" ? 0.065 : 0.02),
        ),
      )
    )
      return [];
    return finish(ranked);
  }
  const next = ranked.find((k) => k === contrast.kind);
  if (
    !next ||
    !contrastPromotion(contrast, current - (score(next) ?? -Infinity), oldFirst, [...votes, tie()])
  )
    return finish(ranked);
  return finish(moveFirst(next));
}
