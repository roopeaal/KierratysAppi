import { supportingVotes } from "./object-candidate-order";
import profile from "./object-caption-profile.json";
import { decodeHead, type VisualVote, visualVote } from "./object-linear-head";

type Suggestions<K extends string> = {
  focus: "single" | "multiple" | "unknown";
  candidates: K[];
  presentation: "alternatives" | "confirm";
};
type Score<K extends string> = { kind: K; similarity: number };
const mixed = decodeHead(profile.mixed),
  subject = decodeHead(profile.subject);
const named = (s: string) => !["other", "multiple-cups", "spoon-and-fork"].includes(s);

/** No change here constitutes a verified identity or infers a material. */
export function captionDecision<K extends string>(
  prior: Suggestions<K>,
  scores: readonly Score<K>[],
  weakOrOther: boolean,
  a: VisualVote,
  b: VisualVote,
  peers: () => readonly VisualVote[],
): Suggestions<K> {
  const k = a.kind;
  if (
    prior.presentation === "confirm" ||
    prior.focus === "multiple" ||
    !k ||
    k !== b.kind ||
    a.margin < 0.055 ||
    b.margin < 0.1
  )
    return prior;
  const first = prior.candidates[0];
  if (k.startsWith("outside:")) {
    if (first && a.margin >= 0.32 && b.margin >= 0.2) {
      const [contrast, tie] = peers();
      if (contrast?.kind?.startsWith("outside-") && tie?.kind === "outside")
        return { focus: "unknown", presentation: "alternatives", candidates: [] };
    }
    return prior;
  }
  if (!named(k)) return prior;
  const next = scores.find((row) => row.kind === k);
  if (!next) return prior; // A learned label cannot extend the app vocabulary.
  if (prior.focus === "unknown" && weakOrOther) {
    const best = scores
      .filter((row) => named(row.kind))
      .reduce<Score<K> | undefined>(
        (top, row) => (!top || row.similarity > top.similarity ? row : top),
        undefined,
      );
    if (peers().some((v) => v.kind === k) || (k === best?.kind && a.margin >= 0.18))
      return { focus: "single", presentation: "alternatives", candidates: [next.kind] };
  }
  if (
    (first === "mouse" || first === "keyboard") &&
    next.kind === "laptop" &&
    prior.candidates.includes(next.kind) &&
    a.margin >= 0.09 &&
    b.margin >= 0.12
  ) {
    const votes = peers();
    if (votes.some((v) => v.kind === next.kind) && !votes.some((v) => v.kind === first))
      return {
        ...prior,
        candidates: [next.kind, ...prior.candidates.filter((v) => v !== next.kind)],
      };
  }
  return prior;
}

export function applyCaptionPolicy<K extends string>(
  prior: Suggestions<K>,
  scores: readonly Score<K>[],
  weakOrOther: boolean,
  visual?: readonly number[],
): Suggestions<K> {
  if (
    !visual ||
    prior.focus === "multiple" ||
    prior.presentation === "confirm" ||
    (prior.focus === "unknown" && !weakOrOther)
  )
    return prior;
  const norm = Math.hypot(...visual);
  if (!norm) return prior;
  const a = visualVote(mixed, visual, norm);
  if (a.margin < 0.055 || a.kind === "background" || a.kind === prior.candidates[0]) return prior;
  return captionDecision(prior, scores, weakOrOther, a, visualVote(subject, visual, norm), () =>
    supportingVotes(visual, norm),
  );
}
