import { z } from "zod";
import { orderCloseCandidates } from "./object-candidate-order";
import { applyCaptionPolicy } from "./object-caption-policy";
import { maxPhotoBase64Length } from "./photo-image";

export const legacyObjectKinds = [
  "cup",
  "spoon",
  "fork",
  "knife",
  "bottle",
  "jar",
  "can",
  "carton",
  "bag",
  "battery",
  "phone",
  "textile",
  "multiple-cups",
  "spoon-and-fork",
  "other",
] as const;
export const objectKinds = [
  ...legacyObjectKinds,
  "remote",
  "mouse",
  "keyboard",
  "laptop",
  "toaster",
  "hairdryer",
  "television",
  "headphones",
  "plate",
] as const;
export const networkModelId = "siglip2-server-onnx-weight-int8-v1";
export const networkConsentVersion = "self-hosted-image-v1";
export const networkRecognitionPath = "/v1/recycling/object-image";
// Explicit opt-in representation: existing application/json clients retain v1.
export const legacySuggestionMediaType = "application/vnd.kierratysappi.object-suggestions.v2+json";
export const networkSuggestionMediaType =
  "application/vnd.kierratysappi.object-suggestions.v3+json";
export const networkCapabilitiesPath = "/v1/recycling/object-image-capabilities";
export const networkRevision = "75de2d55ec2d0b4efc50b3e9ad70dba96a7b2fa2";
export const networkPreprocessing = "siglip2-server-pillow13-rgb-bilinear224-v1";
const kind = z.enum(objectKinds);
// Internal, bounded feature bytes; deliberately absent from HTTP response schemas.
export const LocalVisualKeySchema = z.array(z.number().int().min(-127).max(127)).length(768);
export const NetworkImageRequestSchema = z
  .object({
    jpegBase64: z.string().min(8).max(maxPhotoBase64Length),
    consentVersion: z.literal(networkConsentVersion),
  })
  .strict();
export const NetworkScoreSchema = z
  .array(z.object({ kind, similarity: z.number().finite().min(-1).max(1) }).strict())
  .length(objectKinds.length)
  .refine((rows) => rows.every((r, i) => r.kind === objectKinds[i]), "ordered_unique_classes");
const LegacyScoreSchema = z
  .array(
    z
      .object({ kind: z.enum(legacyObjectKinds), similarity: z.number().finite().min(-1).max(1) })
      .strict(),
  )
  .length(legacyObjectKinds.length)
  .refine(
    (rows) => rows.every((r, i) => r.kind === legacyObjectKinds[i]),
    "ordered_legacy_classes",
  );
export const NetworkObservationSchema = z
  .object({
    focus: z.enum(["single", "multiple", "unknown"]),
    candidates: z.array(kind).max(3),
    source: z
      .object({
        modelId: z.literal(networkModelId),
        revision: z.literal(networkRevision),
        preprocessing: z.literal(networkPreprocessing),
        checkedOn: z.enum(["2026-11-16", "2026-11-21"]),
        observedAt: z.iso.datetime(),
        verification: z.literal("unverified"),
        confidence: z.literal("uncalibrated"),
        scope: z.literal("object_form_only"),
        execution: z.literal("server"),
      })
      .strict(),
  })
  .strict()
  .refine(
    (v) =>
      new Set(v.candidates).size === v.candidates.length &&
      (v.focus === "single"
        ? v.candidates.length > 0 &&
          v.candidates.every((k) => !["other", "multiple-cups", "spoon-and-fork"].includes(k))
        : v.candidates.length === 0),
    "consistent_candidate_focus",
  );
export const NetworkFailureSchema = z
  .object({
    status: z.literal("unavailable"),
    reason: z.enum([
      "disabled",
      "busy",
      "rate_limited",
      "invalid_image",
      "invalid_response",
      "timeout",
      "cancelled",
      "failed",
      "offline",
    ]),
  })
  .strict();
export const NetworkResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("observed"), observation: NetworkObservationSchema }).strict(),
  NetworkFailureSchema,
]);
export type NetworkResult = z.infer<typeof NetworkResultSchema>;
export const NetworkSuggestionObservationSchema = NetworkObservationSchema.safeExtend({
  candidates: z.array(kind).max(4),
  presentation: z.enum(["confirm", "alternatives"]),
}).refine((v) => v.presentation !== "confirm" || (v.focus === "single" && v.candidates.length > 0));
export const NetworkSuggestionResultSchema = z.discriminatedUnion("status", [
  z
    .object({ status: z.literal("observed"), observation: NetworkSuggestionObservationSchema })
    .strict(),
  NetworkFailureSchema,
]);
export type NetworkSuggestionResult = z.infer<typeof NetworkSuggestionResultSchema>;
export function isLegacyObjectKind(kind: (typeof objectKinds)[number]): boolean {
  return legacyObjectKinds.some((legacy) => legacy === kind);
}

/** Old installed clients have strict label and provenance enums. If the leading
 * form is new, abstain; never promote a weaker legacy guess in its place. */
export function forLegacyRecognition(result: NetworkResult | NetworkSuggestionResult, v2: boolean) {
  if (result.status !== "observed") return result;
  const o = result.observation;
  const unsupported = o.candidates[0] !== undefined && !isLegacyObjectKind(o.candidates[0]);
  return {
    status: "observed" as const,
    observation: {
      focus: unsupported ? ("unknown" as const) : o.focus,
      candidates: unsupported ? [] : o.candidates.filter(isLegacyObjectKind).slice(0, v2 ? 4 : 3),
      source: { ...o.source, checkedOn: "2026-11-16" as const },
      ...(v2
        ? {
            presentation:
              !unsupported && "presentation" in o ? o.presentation : ("alternatives" as const),
          }
        : {}),
    },
  };
}
export const objectSuggestionDisplayPolicy = {
  version: "single-first-v8",
  minimumSimilarity: 0.12,
  minimumLead: 0.04,
  weakOtherMargin: 0.01,
} as const;

/** Display heuristic only, NOT calibrated confidence or permission to sort.
 * A weak top score or a close runner-up (including other/multiple) shows choices
 * immediately. Both modes still require explicit user confirmation. */
export function objectSuggestionsFromScores(
  input: unknown,
  vocabulary: "current" | "legacy" = "current",
  visualKey?: unknown,
) {
  const visual = visualKey === undefined ? undefined : LocalVisualKeySchema.parse(visualKey);
  const ordered = (vocabulary === "current" ? NetworkScoreSchema : LegacyScoreSchema).parse(input);
  const scores = ordered
    .map((row, index) => ({ ...row, index }))
    .sort((a, b) => b.similarity - a.similarity || a.index - b.index);
  const first = scores[0];
  // An unfamiliar scene can still have a highest named class. Don't turn a
  // weak near-tie with the explicit background class into four object guesses.
  const other = scores.find((row) => row.kind === "other");
  const weakOpenSet =
    vocabulary === "current" &&
    first &&
    other &&
    first.kind !== "multiple-cups" &&
    first.kind !== "spoon-and-fork" &&
    first.similarity < objectSuggestionDisplayPolicy.minimumSimilarity &&
    first.similarity - other.similarity <= objectSuggestionDisplayPolicy.weakOtherMargin + 1e-12;
  const focus =
    first?.kind === "other" || weakOpenSet
      ? ("unknown" as const)
      : first?.kind === "multiple-cups" || first?.kind === "spoon-and-fork"
        ? ("multiple" as const)
        : ("single" as const);
  const candidates =
    focus === "single"
      ? scores
          .filter((row) => !["other", "multiple-cups", "spoon-and-fork"].includes(row.kind))
          .slice(0, 4)
          .map((row) => row.kind)
      : [];
  const presentation =
    focus === "single" &&
    first &&
    first.similarity >= objectSuggestionDisplayPolicy.minimumSimilarity &&
    first.similarity - (scores[1]?.similarity ?? first.similarity) + 1e-12 >=
      objectSuggestionDisplayPolicy.minimumLead
      ? ("confirm" as const)
      : ("alternatives" as const);
  const ranked =
    vocabulary === "current" && focus === "single" && presentation === "alternatives"
      ? orderCloseCandidates(candidates, ordered, visual)
      : candidates;
  const baseline = {
    focus: focus === "single" && !ranked.length ? ("unknown" as const) : focus,
    candidates: ranked,
    presentation,
  };
  return vocabulary === "current"
    ? applyCaptionPolicy(baseline, ordered, focus === "unknown", visual)
    : baseline;
}

export function suggestionObservationFromScores(
  input: unknown,
  observedAt: string,
  visualKey?: unknown,
) {
  return NetworkSuggestionObservationSchema.parse({
    ...observationFromScores(input, observedAt),
    ...objectSuggestionsFromScores(input, "current", visualKey),
  });
}
export const NetworkCapabilitiesSchema = z
  .object({
    enabled: z.boolean(),
    consentVersion: z.literal(networkConsentVersion),
    modelId: z.literal(networkModelId),
    execution: z.literal("server"),
    retention: z.literal("memory-only"),
    maxImageBytes: z.literal(1_500_000),
  })
  .strict();
/** Same rank/focus policy as local inference; these scores are not probabilities. */
export function observationFromScores(
  input: unknown,
  observedAt: string,
): z.infer<typeof NetworkObservationSchema> {
  const scores = NetworkScoreSchema.parse(input)
    .map((r, i) => ({ ...r, index: i }))
    .sort((a, b) => b.similarity - a.similarity || a.index - b.index);
  const first = scores[0]?.kind;
  const focus =
    first === "other"
      ? "unknown"
      : first === "multiple-cups" || first === "spoon-and-fork"
        ? "multiple"
        : "single";
  return NetworkObservationSchema.parse({
    focus,
    candidates:
      focus === "single"
        ? scores
            .filter((r) => !["other", "multiple-cups", "spoon-and-fork"].includes(r.kind))
            .slice(0, 3)
            .map((r) => r.kind)
        : [],
    source: {
      modelId: networkModelId,
      revision: networkRevision,
      preprocessing: networkPreprocessing,
      checkedOn: "2026-11-21",
      observedAt,
      verification: "unverified",
      confidence: "uncalibrated",
      scope: "object_form_only",
      execution: "server",
    },
  });
}
