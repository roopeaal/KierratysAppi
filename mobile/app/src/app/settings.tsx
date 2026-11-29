import type { MessageKey } from "@kierratysappi/localization";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Linking, Platform, StyleSheet, View } from "react-native";
import { IconDisc } from "@/components/home-elements";
import { TactilePressable as Pressable } from "@/components/tactile-pressable";
import {
  ActionRow,
  AppText,
  Button,
  ChoiceIndicator,
  PageHeader,
  PageIntro,
  Paper,
  Screen,
  sharedStyles,
} from "@/components/ui";
import { isHistoryEnabled } from "@/features/history/storage";
import { useForegroundLocation } from "@/features/nearby/foreground-context";
import { LocationIssue } from "@/features/nearby/location-session";
import { useSortingRegion } from "@/features/region/context";
import { useLanguage } from "@/i18n/language-context";
import { controls, interaction, radius, spacing, useAppTheme } from "@/theme/tokens";

const locationErrors = {
  permission: "nearbyPermission",
  services: "nearbyServices",
  timeout: "nearbyTimeout",
  unavailable: "nearbyUnavailable",
  cancelled: "nearbyUnavailable",
} as const;

export default function SettingsScreen() {
  const router = useRouter();
  const { t, language, setLanguage, storageError } = useLanguage();
  const { palette } = useAppTheme();
  const {
    enabled: automaticLocation,
    automaticAddress,
    read,
    setEnabled,
    setAutomaticAddress,
  } = useForegroundLocation();
  const { clearDevice, fromCoordinates } = useSortingRegion();
  const [locationError, setLocationError] = useState<MessageKey>();
  const [retryDisableLocation, setRetryDisableLocation] = useState(false);
  const [retryDisableAddress, setRetryDisableAddress] = useState(false);
  const locationRequest = useRef<AbortController | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);
  const savingAddress = useRef(false);
  const [history, setHistory] = useState<boolean | "loading" | "error">("loading");
  const [focusedLanguage, setFocusedLanguage] = useState<"fi" | "en" | null>(null);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      isHistoryEnabled()
        .then((enabled) => {
          if (active) setHistory(enabled);
        })
        .catch(() => {
          if (active) setHistory("error");
        });
      return () => {
        active = false;
        locationRequest.current?.abort();
      };
    }, []),
  );
  const toggleAutomaticLocation = async (value: boolean) => {
    if (locationRequest.current) return;
    const request = new AbortController();
    locationRequest.current = request;
    setSavingLocation(true);
    setLocationError(undefined);
    try {
      if (value) {
        const fix = await read(request.signal, { prompt: true });
        if (request.signal.aborted) return;
        await setEnabled(true);
        if (!request.signal.aborted) fromCoordinates(fix.coords);
      } else {
        clearDevice();
        await setEnabled(false);
        setRetryDisableLocation(false);
        setRetryDisableAddress(false);
      }
    } catch (error) {
      if (!value) setRetryDisableLocation(true);
      if (request.signal.aborted) return;
      const message =
        error instanceof LocationIssue ? locationErrors[error.reason] : "nearbyPreferenceError";
      setLocationError(message);
    } finally {
      locationRequest.current = null;
      setSavingLocation(false);
    }
  };
  const toggleAutomaticAddress = async () => {
    if (!automaticLocation || automaticAddress === null || savingAddress.current) return;
    savingAddress.current = true;
    setSavingLocation(true);
    setLocationError(undefined);
    const value = !(automaticAddress || retryDisableAddress);
    try {
      await setAutomaticAddress(value);
      setRetryDisableAddress(false);
    } catch {
      if (!value) setRetryDisableAddress(true);
      setLocationError("nearbyPreferenceError");
    } finally {
      savingAddress.current = false;
      setSavingLocation(false);
    }
  };
  return (
    <Screen testID="settings-screen">
      <PageHeader onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <PageIntro title={t("settingsTitle")} />
      <View style={sharedStyles.stack}>
        <Paper>
          <AppText variant="heading" accessibilityRole="header">
            {t("settingsLanguage")}
          </AppText>
          <View
            style={styles.languages}
            accessibilityRole="radiogroup"
            accessibilityLabel={t("languageLabel")}
          >
            {(["fi", "en"] as const).map((item) => (
              <Pressable
                key={item}
                accessibilityRole="radio"
                accessibilityLabel={item === "fi" ? t("finnish") : t("english")}
                accessibilityState={{ checked: language === item }}
                aria-checked={language === item}
                onPress={() => setLanguage(item)}
                onFocus={() => setFocusedLanguage(item)}
                onBlur={() => setFocusedLanguage(null)}
                testID={`settings-language-${item}`}
                style={({ pressed }) => [
                  styles.language,
                  {
                    backgroundColor: language === item ? palette.pineSoft : palette.bgSurface,
                    borderColor:
                      focusedLanguage === item
                        ? palette.actionLink
                        : language === item
                          ? palette.actionPrimary
                          : palette.borderSubtle,
                    opacity: pressed ? interaction.pressedOpacity : 1,
                  },
                ]}
              >
                <ChoiceIndicator selected={language === item} />
                <AppText variant="label" style={styles.languageLabel}>
                  {item === "fi" ? t("finnish") : t("english")}
                </AppText>
              </Pressable>
            ))}
          </View>
          {storageError && <AppText accessibilityRole="alert">{t("languageSaveError")}</AppText>}
        </Paper>
        <Paper>
          <AppText variant="heading" accessibilityRole="header">
            {t("nearbyAutomaticTitle")}
          </AppText>
          <AppText variant="small" muted>
            {t(
              automaticLocation === null
                ? "settingsLoading"
                : automaticLocation
                  ? "nearbyAutomaticOn"
                  : "nearbyAutomaticOff",
            )}
          </AppText>
          {locationError && <AppText accessibilityRole="alert">{t(locationError)}</AppText>}
          {automaticLocation !== null && (
            <Button
              variant="quiet"
              testID={
                automaticLocation || retryDisableLocation
                  ? "settings-location-off"
                  : "settings-location-on"
              }
              busy={savingLocation}
              disabled={savingLocation}
              label={t(
                retryDisableLocation
                  ? "retry"
                  : automaticLocation
                    ? "nearbyDisableAutomatic"
                    : "nearbyEnableAutomatic",
              )}
              onPress={() =>
                void toggleAutomaticLocation(!(automaticLocation || retryDisableLocation))
              }
            />
          )}
          {Platform.OS !== "web" && locationError === "nearbyPermission" && (
            <Button
              variant="quiet"
              label={t("openSettings")}
              onPress={() =>
                void Linking.openSettings().catch(() => setLocationError("nearbyLinkError"))
              }
            />
          )}
          {Platform.OS !== "web" && automaticLocation && automaticAddress !== null && (
            <View style={sharedStyles.tightStack} testID="settings-automatic-address">
              <AppText variant="label">{t("nearbyOriginAddressSetting")}</AppText>
              <AppText variant="small" muted>
                {t("nearbyOriginAddressDisclosure")}
              </AppText>
              <Button
                variant="quiet"
                label={t(
                  retryDisableAddress
                    ? "retry"
                    : automaticAddress
                      ? "nearbyOriginAddressDisable"
                      : "nearbyOriginAddressEnable",
                )}
                onPress={() => void toggleAutomaticAddress()}
                disabled={savingLocation}
                testID={
                  automaticAddress || retryDisableAddress
                    ? "settings-address-off"
                    : "settings-address-on"
                }
              />
            </View>
          )}
        </Paper>
        <Paper>
          <ActionRow
            label={t("overviewTitle")}
            detail={t("overviewHomeDetail")}
            leading={<IconDisc kind="guide" compact />}
            onPress={() => router.push("/overview")}
            testID="settings-overview-action"
          />
          <ActionRow
            label={t("settingsHistory")}
            detail={t(
              history === "loading"
                ? "settingsLoading"
                : history === "error"
                  ? "settingsReadError"
                  : history
                    ? "homeHistoryOn"
                    : "homeHistoryOff",
            )}
            leading={<IconDisc kind="history" compact />}
            onPress={() => router.push("/history")}
            testID="settings-history-action"
          />
          <ActionRow
            label={t("settingsGuidance")}
            detail={t("homeJurisdiction")}
            leading={<IconDisc kind="guide" compact />}
            onPress={() => router.push("/guide")}
            testID="settings-guide-action"
          />
          <ActionRow
            label={t("legalAction")}
            onPress={() => router.push("/legal")}
            testID="settings-legal-action"
          />
        </Paper>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  languages: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  languageLabel: { flexShrink: 1 },
  language: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexGrow: 1,
    flexBasis: 128,
    minHeight: controls.minimumTouchTarget,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    justifyContent: "center",
  },
});
