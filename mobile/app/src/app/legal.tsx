import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Platform } from "react-native";
import {
  AppText,
  Button,
  DocumentSection,
  InlineLink,
  PageHeader,
  PageIntro,
  Paper,
  Screen,
} from "@/components/ui";
import { announceAccessibility } from "@/features/accessibility/announcements";
import { clearAllLocalData } from "@/features/history/storage";
import { useForegroundLocation } from "@/features/nearby/foreground-context";
import { networkRecognitionOrigin } from "@/features/network-recognition/config";
import { useSortingRegion } from "@/features/region/context";
import { isExpoGoHost } from "@/features/runtime/host";
import { usesNetworkRecognition } from "@/features/runtime/network-mode";
import { useScanSession } from "@/features/scan/session-context";
import { openExternalUrl, publisherLinks } from "@/features/security/external-links";
import { useLanguage } from "@/i18n/language-context";
import fontNotices from "@/theme/font-notices.json";
import { useAppTheme } from "@/theme/tokens";

export default function LegalScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { t } = useLanguage();
  const networkPhotos = usesNetworkRecognition(Platform.OS, isExpoGoHost());
  const { reset } = useScanSession();
  const { setEnabled } = useForegroundLocation();
  const { clear } = useSortingRegion();
  const [deleted, setDeleted] = useState(false);
  const [showFontLicences, setShowFontLicences] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [linkFailed, setLinkFailed] = useState(false);
  const locked = useRef(false);

  const deleteData = async () => {
    if (locked.current) return;
    locked.current = true;
    setDeleting(true);
    setFailed(false);
    try {
      reset();
      clear();
      await setEnabled(false);
      await clearAllLocalData();

      setDeleted(true);
      setConfirming(false);
      announceAccessibility(t("localDataDeleted"), "high");
    } catch {
      setFailed(true);
      announceAccessibility(t("localDataDeleteError"), "high");
    } finally {
      locked.current = false;
      setDeleting(false);
    }
  };
  return (
    <Screen>
      <PageHeader onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <PageIntro title={t("legalAction")} />
      <DocumentSection>
        <AppText variant="heading" accessibilityRole="header">
          {t("privacyTitle")}
        </AppText>
        {(["privacy", "support"] as const).map((kind) => {
          const page = publisherLinks[kind];
          return page ? (
            <InlineLink
              key={kind}
              label={t(kind === "privacy" ? "publisherPrivacy" : "publisherSupport")}
              testID={`publisher-${kind}`}
              onPress={() => {
                setLinkFailed(false);
                void openExternalUrl(page).catch(() => setLinkFailed(true));
              }}
            />
          ) : null;
        })}
        {linkFailed && <AppText accessibilityRole="alert">{t("publisherLinkFailed")}</AppText>}
        <AppText>
          {Platform.OS === "android" ? t("androidPrivacyInformation") : t("privacyInformation")}
        </AppText>
        {Platform.OS === "android" && (
          <InlineLink
            label={t("androidPrivacyLink")}
            onPress={() =>
              void openExternalUrl(
                "https://developers.google.com/ml-kit/android-data-disclosure",
              ).catch(() => undefined)
            }
          />
        )}
        <AppText>{t("offlineCachePrivacy")}</AppText>
        <AppText>{t("offlineLibraryInfo")}</AppText>
        <AppText>{t("guideSourceAttribution")}</AppText>
        <AppText>{t("nearbyPrivacy")}</AppText>
        <AppText>{t("nearbyStreetMapPrivacy")}</AppText>
        {Platform.OS === "web" ? (
          <AppText testID="privacy-address-local">{t("nearbyLocationNativeOnly")}</AppText>
        ) : (
          <>
            <AppText>{t("nearbyLocationHint")}</AppText>
            <AppText testID="privacy-address-estimate">
              {t("nearbyOriginAddressDisclosure")}
            </AppText>
            <AppText>{t("nearbyAddressDisclosure")}</AppText>
          </>
        )}
        <AppText variant="heading" accessibilityRole="header">
          {t(networkPhotos ? "networkLegalTitle" : "localVisionTitle")}
        </AppText>
        <AppText testID="privacy-photo-processing">
          {t(networkPhotos ? "networkPrivacyExplanation" : "localVisionPrivacy")}
        </AppText>
        {networkPhotos && networkRecognitionOrigin?.startsWith("http:") && (
          <AppText>{t("networkHttpNotice")}</AppText>
        )}
        <AppText>{t("localVisionModelAttribution")}</AppText>
        <AppText>{t("objectDecoderAttribution")}</AppText>
        <InlineLink
          role="button"
          label={t("fontLicences")}
          expanded={showFontLicences}
          onPress={() => setShowFontLicences(!showFontLicences)}
        />
        {showFontLicences &&
          Object.entries(fontNotices).map(([font, notice]) => (
            <AppText key={font}>{notice}</AppText>
          ))}
      </DocumentSection>
      <DocumentSection>
        <AppText variant="heading">{t("deleteLocalData")}</AppText>
        <AppText>{t("deleteLocalDataBody")}</AppText>
        <Button
          label={t("deleteLocalData")}
          variant="danger"
          disabled={deleting}
          onPress={() => {
            setConfirming(true);
            setDeleted(false);
            setFailed(false);
          }}
          testID="privacy-delete-action"
        />
        {confirming && (
          <Paper testID="privacy-delete-confirm-panel">
            <AppText variant="heading" accessibilityRole="header">
              {t("deleteLocalDataConfirmTitle")}
            </AppText>
            <AppText>{t("deleteLocalDataConfirmBody")}</AppText>
            {failed && (
              <AppText accessibilityRole="alert" style={{ color: palette.statusError }}>
                {t("localDataDeleteError")}
              </AppText>
            )}
            <Button
              label={t("deleteLocalDataConfirmAction")}
              variant="danger"
              busy={deleting}
              onPress={() => void deleteData()}
              testID="privacy-delete-confirm-action"
            />
            <Button
              label={t("cancel")}
              variant="secondary"
              disabled={deleting}
              onPress={() => setConfirming(false)}
              testID="privacy-delete-cancel"
            />
          </Paper>
        )}
        {deleted && (
          <AppText accessibilityRole="alert" style={{ color: palette.pine }}>
            {t("localDataDeleted")}
          </AppText>
        )}
      </DocumentSection>
      <DocumentSection>
        <AppText variant="heading">{t("sortingInformationTitle")}</AppText>
        <AppText>{t("sortingInformation")}</AppText>
      </DocumentSection>
    </Screen>
  );
}
