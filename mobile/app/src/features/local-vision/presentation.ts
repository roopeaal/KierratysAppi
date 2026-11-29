import type { OfflineProductResult } from "@kierratysappi/domain/offline-product";
import type { MessageKey } from "@kierratysappi/localization";
import type { ObjectPhotoResponse } from "./object-candidates";
import { selectableObjectCandidates } from "./object-selection";

export type LocalPhotoPhase = "intro" | "camera" | "preview" | "processing" | "result";
type CameraPermission = { granted: boolean; canAskAgain: boolean };

/** A catalogue miss without product evidence is not an actionable second result. */
export function showPhotoCatalogueResult(
  result: OfflineProductResult,
  objectHint?: ObjectPhotoResponse,
): boolean {
  return (
    result.status !== "unknown" ||
    !objectHint ||
    selectableObjectCandidates(objectHint).length === 0
  );
}

/** Keep one permission-recovery message, without hiding unrelated failures. */
export function localPhotoPresentation(input: {
  phase: LocalPhotoPhase;
  available: boolean;
  permission: CameraPermission | null;
  error: MessageKey | undefined;
}) {
  const permanentDenied =
    input.phase === "intro" &&
    input.available &&
    input.permission?.granted === false &&
    input.permission.canAskAgain === false;
  return {
    permanentDenied,
    inlineError: permanentDenied && input.error === "cameraDenied" ? undefined : input.error,
    showCaptureGuidance: ["intro", "camera", "preview"].includes(input.phase),
    showBarcodeRecovery: input.phase === "intro" || input.phase === "result",
  };
}
