import {
  CollectionDirectorySchema,
  directoryAgeDays,
} from "@kierratysappi/contracts/collection-points";
import type { MessageKey } from "@kierratysappi/localization";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Linking,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import snapshot from "@/assets/data/finland-recycling.json";
import { ChoiceChip } from "@/components/choice-chip";
import { NearbyFilterRail } from "@/components/nearby-filter-rail";
import { NearbyPointCard } from "@/components/nearby-point-card";
import { type NearbyOrigin, NearbySearchOrigin } from "@/components/nearby-search-origin";
import { NearbyStreetMap } from "@/components/nearby-street-map";
import {
  AppInput,
  AppText,
  Button,
  InlineLink,
  PageHeader,
  PageIntro,
  Screen,
  sharedStyles,
} from "@/components/ui";
import { announceAccessibility } from "@/features/accessibility/announcements";
import { readAddressLocation } from "@/features/nearby/device-location";
import { directoryAddress } from "@/features/nearby/directory-address";
import { useForegroundLocation } from "@/features/nearby/foreground-context";
import { navigationUsesTwoRows } from "@/features/navigation/routes";
import { LocationIssue } from "@/features/nearby/location-session";
import { AddressLookupIssue } from "@/features/nearby/manual-location";
import {
  buildNearbyResults,
  type NearbyFilter,
  type NearbyResults,
  nearbyMaterialGroups,
} from "@/features/nearby/results";
import { useNearbySearch } from "@/features/nearby/search-context";
import { useSortingRegion } from "@/features/region/context";
import { openExternalUrl } from "@/features/security/external-links";
import { useLanguage } from "@/i18n/language-context";
import { appFontFamily } from "@/theme/fonts";
import { radius, spacing, useAppTheme } from "@/theme/tokens";

const directory = CollectionDirectorySchema.safeParse(snapshot);
type State =
  | { status: "idle" | "loading" }
  | { status: "error"; message: MessageKey }
  | {
      status: "ready";
      results: NearbyResults;
      accuracy: number | null;
      origin: NearbyOrigin;
    };
const errors = {
  permission: "nearbyPermission",
  services: "nearbyServices",
  timeout: "nearbyTimeout",
  unavailable: "nearbyUnavailable",
  cancelled: "nearbyUnavailable",
} as const;

export default function NearbyScreen() {
  const { fromCoordinates } = useSortingRegion();
  const { enabled, streetMapEnabled, foreground, read, setEnabled } = useForegroundLocation();
  const router = useRouter();
  const { t, language } = useLanguage();
  const { palette } = useAppTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Fit the square before the bottom navigation, while leaving room for the
  // header, material filter and above-map attribution link.
  const navigationSpace = navigationUsesTwoRows(width, fontScale) ? 150 : 82;
  const mapSideLimit = Math.max(
    160,
    Math.floor(
      height - insets.top - insets.bottom - navigationSpace - 278 * Math.max(1, fontScale),
    ),
  );
  const { consumeSearchRequest } = useNearbySearch();
  const [state, setState] = useState<State>({ status: "idle" });
  const [filter, setFilter] = useState<NearbyFilter>("all");
  const [missingOpen, setMissingOpen] = useState(false);
  const [mapGestureActive, setMapGestureActive] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [linkError, setLinkError] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [locationInput, setLocationInput] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    if (state.status !== "ready" || state.origin.kind !== "device" || !state.origin.coordinates)
      return;
    const { timestamp } = state.origin;
    const timer = setTimeout(
      () => {
        setState((current) =>
          current === state ? { ...current, origin: { kind: "device", timestamp } } : current,
        );
      },
      Math.max(0, 60_000 - (Date.now() - timestamp)),
    );
    return () => clearTimeout(timer);
  }, [state]);
  const clear = useCallback(() => {
    active.current?.abort();
    active.current = null;
    setState({ status: "idle" });
    setPrivacyOpen(false);
    setFilter("all");
    setMissingOpen(false);
    setLinkError(false);
    setManualOpen(false);
    setLocationInput("");
  }, []);
  const find = useCallback(
    async (options: { prompt?: boolean; enable?: boolean; refresh?: boolean } = {}) => {
      if (active.current) return;
      setLinkError(false);
      if (!directory.success) {
        setState({ status: "error", message: "nearbyDataError" });
        return;
      }
      const controller = new AbortController();
      active.current = controller;
      setState({ status: "loading" });
      announceAccessibility(t("nearbyLoading"));
      try {
        const fix = await read(controller.signal, options);
        if (controller.signal.aborted) return;
        fromCoordinates(fix.coords);
        if (options.enable) {
          try {
            await setEnabled(true);
          } catch {
            if (!controller.signal.aborted)
              setState({ status: "error", message: "nearbyPreferenceError" });
            return;
          }
        }
        if (controller.signal.aborted) return;
        const results = buildNearbyResults(directory.data.points, fix.coords);
        if (!results.reported.length && !results.missing.length) {
          setState({ status: "error", message: "nearbyNoResult" });
          announceAccessibility(t("nearbyNoResult"), "high");
        } else {
          setState({
            status: "ready",
            results,
            accuracy: fix.coords.accuracy,
            origin: { kind: "device", coordinates: fix.coords, timestamp: fix.timestamp },
          });

          announceAccessibility(t("nearbyResult"), "high");
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = error instanceof LocationIssue ? errors[error.reason] : "nearbyUnavailable";
        setState({ status: "error", message });

        announceAccessibility(t(message), "high");
      } finally {
        if (active.current === controller) active.current = null;
      }
    },
    [t, fromCoordinates, read, setEnabled],
  );
  const findByLocation = async () => {
    if (active.current) return;
    const input = locationInput;
    clear();
    Keyboard.dismiss();
    if (!directory.success) {
      setState({ status: "error", message: "nearbyDataError" });
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setState({ status: "loading" });
    announceAccessibility(t("nearbyLoading"));
    try {
      const local = directoryAddress(directory.data.points, input);
      if (!local && Platform.OS === "web") {
        setState({ status: "error", message: "nearbyLocalAddressMissing" });
        return;
      }
      const coordinates = local ?? (await readAddressLocation(input, controller.signal));
      if (controller.signal.aborted) return;
      const results = buildNearbyResults(directory.data.points, coordinates);
      if (!results.reported.length && !results.missing.length) {
        setState({ status: "error", message: "nearbyNoResult" });
        announceAccessibility(t("nearbyNoResult"), "high");
      } else {
        setState({
          status: "ready",
          results,
          accuracy: null,
          origin: { kind: "address", address: input.trim(), timestamp: Date.now(), coordinates },
        });

        announceAccessibility(`${t("nearbyResult")}. ${t("nearbyManualEstimate")}`, "high");
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      const message =
        error instanceof AddressLookupIssue && error.reason === "invalid"
          ? "nearbyLocationInvalid"
          : error instanceof AddressLookupIssue && error.reason === "ambiguous"
            ? "nearbyLocationAmbiguous"
            : error instanceof AddressLookupIssue && error.reason === "busy"
              ? "nearbyLocationBusy"
              : "nearbyLocationError";
      setState({ status: "error", message });

      announceAccessibility(t(message), "high");
    } finally {
      if (active.current === controller) active.current = null;
    }
  };
  useFocusEffect(
    useCallback(() => {
      if (foreground && enabled !== null) {
        const explicit = consumeSearchRequest();
        // Auto-search checks an existing OS grant silently; only a real navigation
        // action or press can prompt. A direct URL is never permission to ask.
        if (enabled || explicit) void find({ prompt: explicit && !enabled });
      }
      return clear;
    }, [clear, consumeSearchRequest, enabled, find, foreground]),
  );
  const openSource = () => {
    if (!directory.success) return;
    setLinkError(false);
    void openExternalUrl(directory.data.attributionUrl).catch(() => {
      setLinkError(true);
      announceAccessibility(t("nearbyLinkError"), "high");
    });
  };
  const visiblePoints =
    state.status === "ready"
      ? filter === "all"
        ? state.results.reported
        : state.results.materials[filter]
      : [];
  const mapPoints =
    state.status === "ready" && filter === "all" && missingOpen
      ? [...visiblePoints, ...state.results.missing]
      : visiblePoints;
  const showMap =
    foreground &&
    state.status === "ready" &&
    (state.origin.kind === "address" || streetMapEnabled === true);
  return (
    <Screen
      testID="nearby-screen"
      style={styles.screen}
      scrollEnabled={!showMap || !mapGestureActive}
    >
      <PageHeader
        onBack={() => {
          clear();
          if (router.canGoBack()) router.back();
          else router.replace("/");
        }}
      />
      {showMap ? (
        <AppText variant="heading" accessibilityRole="header">
          {t("nearbyTitle")}
        </AppText>
      ) : (
        <PageIntro
          title={t("nearbyTitle")}
          body={state.status === "ready" ? undefined : t("nearbyIntro")}
        />
      )}
      {state.status === "loading" ? (
        <View style={sharedStyles.tightStack}>
          <ActivityIndicator
            color={palette.actionPrimary}
            accessibilityLabel={t("nearbyLoading")}
          />
          <AppText accessibilityLiveRegion="polite">{t("nearbyLoading")}</AppText>
          <Button label={t("cancel")} variant="secondary" onPress={clear} testID="nearby-cancel" />
        </View>
      ) : (
        state.status !== "ready" && (
          <View style={sharedStyles.tightStack}>
            {!enabled && <AppText muted>{t("nearbyAutomaticBrief")}</AppText>}
            {Platform.OS !== "web" && (
              <AppText variant="small" muted>
                {t("nearbyOriginAddressDisclosure")}
              </AppText>
            )}
            <Button
              label={t(enabled ? "nearbyFind" : "nearbyEnableAutomatic")}
              onPress={() => void find({ prompt: true, enable: !enabled })}
              testID="nearby-find"
            />
          </View>
        )
      )}
      {state.status === "error" && (
        <View style={sharedStyles.tightStack}>
          <AppText accessibilityRole="alert">{t(state.message)}</AppText>
          {(state.message === "nearbyPermission" || state.message === "nearbyServices") &&
            (Platform.OS === "web" ? (
              <AppText muted>{t("nearbySettingsHint")}</AppText>
            ) : (
              <Button
                label={t("openSettings")}
                variant="secondary"
                onPress={() => {
                  void Linking.openSettings().catch(() => {
                    setLinkError(true);
                    announceAccessibility(t("nearbyLinkError"), "high");
                  });
                }}
              />
            ))}
        </View>
      )}
      {state.status === "ready" && (
        <>
          <View style={styles.mapSection}>
            <NearbyFilterRail>
              {(["all", ...Object.keys(nearbyMaterialGroups)] as NearbyFilter[]).map((value) => (
                <ChoiceChip
                  key={value}
                  selected={filter === value}
                  label={t(filterLabels[value])}
                  onPress={() => {
                    setFilter(value);
                    setMissingOpen(false);
                  }}
                  testID={`nearby-filter-${value}`}
                />
              ))}
            </NearbyFilterRail>
            {showMap && (
              <NearbyStreetMap
                key={`${filter}:${missingOpen}`}
                sideLimit={mapSideLimit}
                onGestureActive={setMapGestureActive}
                results={mapPoints}
                origin={
                  state.origin.coordinates
                    ? { kind: state.origin.kind, coordinates: state.origin.coordinates }
                    : undefined
                }
              />
            )}
          </View>
          {!showMap && enabled && streetMapEnabled === false && state.origin.kind === "device" && (
            <AppText variant="small" muted testID="nearby-street-map-legacy">
              {t("nearbyStreetMapLegacy")}
            </AppText>
          )}
          <View style={sharedStyles.tightStack} testID="nearby-result">
            {visiblePoints.length === 0 && (
              <AppText testID="nearby-no-material-result">
                {t(filter === "all" ? "nearbyNoReported" : "nearbyNoMaterialMatch")}
              </AppText>
            )}
            {visiblePoints.map((result, index) => (
              <NearbyPointCard
                key={result.point.id}
                result={result}
                index={index}
                accuracy={state.accuracy}
                mapNumber={showMap ? index + 1 : undefined}
              />
            ))}
          </View>
          {filter === "all" && state.results.missing.length > 0 && (
            <View style={sharedStyles.tightStack}>
              <InlineLink
                label={t(missingOpen ? "nearbyHideMissing" : "nearbyShowMissing")}
                role="button"
                expanded={missingOpen}
                onPress={() => setMissingOpen((value) => !value)}
                testID="nearby-missing-toggle"
              />
              {missingOpen && (
                <View testID="nearby-missing-results" style={sharedStyles.tightStack}>
                  <AppText variant="small" muted>
                    {t("nearbyMissingNote")}
                  </AppText>
                  {state.results.missing.map((result, index) => (
                    <NearbyPointCard
                      key={result.point.id}
                      result={result}
                      index={index + 5}
                      accuracy={state.accuracy}
                      mapNumber={showMap ? visiblePoints.length + index + 1 : undefined}
                    />
                  ))}
                </View>
              )}
            </View>
          )}
          <View style={sharedStyles.tightStack}>
            <AppText variant="small" muted>
              {t("nearbyQuickCaution")}
            </AppText>
            {state.origin.kind === "address" && (
              <AppText variant="small" muted>
                {t("nearbyManualEstimate")}
              </AppText>
            )}
            {state.accuracy !== null && state.accuracy > 100 && (
              <AppText variant="small">{t("nearbyApproximate")}</AppText>
            )}
            {directory.success && (
              <AppText variant="small" muted>
                {t("nearbyRetrieved")}:{" "}
                {new Date(directory.data.retrievedAt).toLocaleDateString(
                  language === "fi" ? "fi-FI" : "en-GB",
                )}
              </AppText>
            )}
            <AppText variant="small" muted>
              {t("nearbyUnverified")}
            </AppText>
            <InlineLink label={t("nearbySource")} onPress={openSource} />
            {directory.success && directoryAgeDays(directory.data) > 30 && (
              <AppText variant="small" muted>
                {t("nearbyStale")}
              </AppText>
            )}
          </View>
          {!enabled && state.origin.kind === "device" && (
            <View style={sharedStyles.tightStack}>
              <AppText muted>{t("nearbyAutomaticBrief")}</AppText>
              <Button
                variant="quiet"
                label={t("nearbyEnableAutomatic")}
                onPress={() => void find({ prompt: true, enable: true })}
                testID="nearby-auto-enable"
              />
            </View>
          )}
          {foreground && (
            <NearbySearchOrigin
              key={`${state.origin.kind}:${state.origin.timestamp}`}
              origin={state.origin}
            />
          )}
          <Button
            label={t("nearbyRefresh")}
            variant="quiet"
            onPress={() =>
              void find({
                prompt: true,
                refresh: true,
                enable: enabled === true && streetMapEnabled === false,
              })
            }
            testID="nearby-find"
          />
        </>
      )}
      {linkError && <AppText accessibilityRole="alert">{t("nearbyLinkError")}</AppText>}
      {state.status !== "loading" && (
        <View style={sharedStyles.tightStack}>
          <InlineLink
            label={t("nearbyLocationAction")}
            role="button"
            expanded={manualOpen}
            onPress={() => {
              setManualOpen((open) => !open);
              setLocationInput("");
            }}
            testID="nearby-location-toggle"
          />
          {manualOpen && (
            <View style={sharedStyles.tightStack}>
              <AppText>
                {t(Platform.OS === "web" ? "nearbyLocationNativeOnly" : "nearbyLocationHint")}
              </AppText>
              <AppText variant="small" muted>
                {t("nearbyStreetMapPrivacy")}
              </AppText>
              <AppInput
                accessibilityLabel={t("nearbyLocationLabel")}
                accessibilityHint={t(
                  Platform.OS === "web" ? "nearbyLocationNativeOnly" : "nearbyLocationHint",
                )}
                autoCorrect={false}
                autoComplete="off"
                maxLength={160}
                value={locationInput}
                onChangeText={setLocationInput}
                placeholder={
                  Platform.OS === "web" ? "Betonitie 5, Helsinki" : t("nearbyLocationPlaceholder")
                }
                placeholderTextColor={palette.faint}
                returnKeyType="search"
                onSubmitEditing={() => void findByLocation()}
                style={[
                  styles.locationInput,
                  {
                    color: palette.ink,
                    borderColor: palette.borderStrong,
                    backgroundColor: palette.surfaceRaised,
                  },
                ]}
                testID="nearby-location-input"
              />
              <Button
                label={t("nearbyLocationAction")}
                onPress={() => void findByLocation()}
                disabled={!locationInput.trim()}
                testID="nearby-location-submit"
              />
            </View>
          )}
        </View>
      )}
      <View style={styles.provenance}>
        <AppText variant="small" muted>
          {t("nearbyScope")}
        </AppText>
        {directory.success && (
          <>
            {state.status !== "ready" && (
              <AppText variant="small" muted>
                {t("nearbyRetrieved")}:{" "}
                {new Date(directory.data.retrievedAt).toLocaleDateString(
                  language === "fi" ? "fi-FI" : "en-GB",
                )}
              </AppText>
            )}
            {state.status !== "ready" && directoryAgeDays(directory.data) > 30 && (
              <AppText>{t("nearbyStale")}</AppText>
            )}
            {state.status !== "ready" && (
              <InlineLink label={t("nearbySource")} onPress={openSource} />
            )}
          </>
        )}
        <InlineLink
          label={t(privacyOpen ? "nearbyPrivacyLess" : "nearbyPrivacyMore")}
          role="button"
          expanded={privacyOpen}
          onPress={() => setPrivacyOpen((open) => !open)}
          testID="nearby-privacy-toggle"
        />
        {privacyOpen && (
          <View style={sharedStyles.tightStack}>
            <AppText variant="small" muted>
              {t("nearbyPurpose")}
            </AppText>
            <AppText variant="small" muted>
              {t("nearbyCaution")}
            </AppText>
            <AppText variant="small" muted>
              {t("nearbyStreetMapPrivacy")}
            </AppText>
            <InlineLink label={t("nearbySource")} onPress={openSource} />
            {Platform.OS !== "web" && (
              <>
                <AppText variant="small" muted>
                  {t("nearbyAddressDisclosure")}
                </AppText>
                <AppText variant="small" muted>
                  {t("nearbyOriginAddressDisclosure")}
                </AppText>
              </>
            )}
          </View>
        )}
      </View>
    </Screen>
  );
}
const filterLabels = {
  all: "nearbyFilterAll",
  plastic: "pointPlastic",
  glass: "pointGlass",
  metal: "pointMetal",
  cardboard: "pointCartons",
  paper: "pointPaper",
  batteries: "pointBatteries",
  electronics: "pointElectricalAppliances",
  textiles: "pointTextiles",
  other: "nearbyFilterOther",
} as const satisfies Record<NearbyFilter, MessageKey>;
const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  mapSection: { gap: 2 },
  provenance: { gap: spacing.sm, paddingTop: spacing.sm },
  locationInput: {
    minHeight: 48,
    borderWidth: 2,
    borderRadius: radius.lg,
    padding: spacing.md,
    fontFamily: appFontFamily,
    fontSize: 16,
  },
});
