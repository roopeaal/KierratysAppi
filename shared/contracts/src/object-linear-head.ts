/** Frozen classifiers share one validated image embedding. Raw margins are
 * only decision inputs; they are not calibrated probabilities. */
export type VisualVote = { kind: string | undefined; margin: number };
type Profile = { classes: string[]; intercepts: number[]; scale: number[]; hexRows: string[] };
export const decodeWeights = (hex: string) =>
  Int8Array.from({ length: 768 }, (_, i) => Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16));
export const decodeHead = (p: Profile) => ({ ...p, rows: p.hexRows.map(decodeWeights) });
export function visualVote(
  head: ReturnType<typeof decodeHead>,
  visual: readonly number[],
  norm: number,
): VisualVote {
  let best = -Infinity,
    second = -Infinity,
    kind: string | undefined;
  for (const [i, row] of head.rows.entries()) {
    let dot = 0;
    for (let j = 0; j < row.length; j++) dot += (row[j] ?? 0) * (visual[j] ?? 0);
    const score = (dot / norm) * (head.scale[i] ?? 0) + (head.intercepts[i] ?? 0);
    if (score > best) {
      second = best;
      best = score;
      kind = head.classes[i];
    } else if (score > second) second = score;
  }
  return { kind, margin: Number.isFinite(second) ? best - second : 0 };
}
