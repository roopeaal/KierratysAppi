/** Mirrors SiglipObjectPredictor's native availability, not a model readiness check. */
export function supportsIosObjectSuggestions(version: string | number): boolean {
  const match = /^(\d{1,3})(?:\.\d{1,3}){0,2}$/u.exec(String(version));
  return Boolean(match && Number(match[1]) >= 18);
}
