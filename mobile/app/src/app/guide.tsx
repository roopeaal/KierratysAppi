import { localizedText } from "@kierratysappi/localization";
import {
  MATERIAL_RULES,
  searchGuideItems,
  searchGuideLibrary,
} from "@kierratysappi/recycling-engine";
import { useLocalSearchParams, useRouter } from "expo-router";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { Keyboard, type ScrollView, StyleSheet, View } from "react-native";
import { GuideCategoryBrowser } from "@/components/guide-category-browser";
import { MaterialStudy } from "@/components/material-study";
import { ObjectSortingFlowView } from "@/components/object-sorting-flow";
import { RecyclingRecordAction } from "@/components/recycle-action";
import { SortingRegionPicker } from "@/components/sorting-region-picker";
import { SourceGuideResult } from "@/components/source-guide-result";
import { TactilePressable as Pressable } from "@/components/tactile-pressable";
import {
  AppInput,
  AppText,
  Button,
  DocumentSection,
  InlineLink,
  PageHeader,
  PageIntro,
  Paper,
  Screen,
  sharedStyles,
} from "@/components/ui";
import { announceAccessibility } from "@/features/accessibility/announcements";
import { guideLibrary } from "@/features/guide/library";
import {
  filterGuideMaterials,
  GUIDE_SEARCH_MAX_LENGTH,
  type GuideMaterial,
  parseGuideSearchParams,
} from "@/features/guide/search";
import { recyclingIntent } from "@/features/overview/recording";
import { useSortingRegion } from "@/features/region/context";
import { useAutomaticRegion } from "@/features/region/use-automatic-region";
import { searchBundledPackaging } from "@/features/scan/assessment-packaging";
import { useScanSession } from "@/features/scan/session-context";
import { openExternalUrl } from "@/features/security/external-links";
import { useLanguage } from "@/i18n/language-context";
import { appFontFamily } from "@/theme/fonts";
import { controls, interaction, radius, spacing, useAppTheme } from "@/theme/tokens";

const GUIDE = [
  ["materialPlastic", "guidePlastic", "plastic"],
  ["materialCarton", "guideCarton", "carton"],
  ["materialGlass", "guideGlass", "glass"],
  ["materialMetal", "guideMetal", "metal"],
] as const;

export default function GuideScreen() {
  const router = useRouter();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const route = useLocalSearchParams();
  const initialSearch = parseGuideSearchParams(route);
  const { palette } = useAppTheme();
  const { t, language } = useLanguage();
  const { lookupBarcode } = useScanSession();
  const [query, setQuery] = useState(initialSearch.query);
  const [material, setMaterial] = useState<GuideMaterial | null>(initialSearch.material);
  const [invalid, setInvalid] = useState(initialSearch.invalid);
  const [focused, setFocused] = useState(false);
  const [recordingScope] = useState(() => ({}));
  const [focusedFilter, setFocusedFilter] = useState<GuideMaterial | "all" | null>(null);
  const [itemChoice, setItemChoice] = useState<{ id: string; query: string }>();
  const [sourceChoice, setSourceChoice] = useState<{ id: string; query: string }>();
  const { selection: region } = useSortingRegion();
  useAutomaticRegion();
  const itemMatches = searchGuideItems(invalid || material ? "" : query);
  const productMatches = searchBundledPackaging(invalid || material ? "" : query, language);
  const visibleMaterials = invalid ? [] : filterGuideMaterials(query, material);
  const showCategoryBrowser = !query.trim() && !material && !invalid;
  const sourceMatches =
    guideLibrary && !invalid && !material && !itemMatches.exact && visibleMaterials.length === 0
      ? searchGuideLibrary(guideLibrary, query)
      : { items: [], exact: false };
  const sourceAvailable = sourceMatches.items.length > 0;
  const sourceActive = sourceAvailable && region?.regionId === "hsy";
  const sourceItem = sourceActive
    ? (sourceMatches.items.find((i) => sourceChoice?.query === query && sourceChoice.id === i.id) ??
      (sourceMatches.exact ? sourceMatches.items[0] : undefined))
    : undefined;
  const selectedItem =
    itemMatches.items.find((entry) => itemChoice?.query === query && itemChoice.id === entry.id) ??
    (itemMatches.exact ? itemMatches.items[0] : undefined);
  const sourceItemId = sourceItem?.id;

  useEffect(() => {
    // Municipality/ambiguity controls can be below a newly inserted long answer.
    // Reveal its beginning immediately; do not leave the user at its footer.
    if (sourceItemId) scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [sourceItemId]);

  useEffect(() => {
    setQuery(initialSearch.query);
    setMaterial(initialSearch.material);
    setInvalid(initialSearch.invalid);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [initialSearch.query, initialSearch.material, initialSearch.invalid]);

  const visibleGuideCount =
    sourceActive || (sourceAvailable && !region)
      ? sourceMatches.items.length
      : itemMatches.items.length + visibleMaterials.length;
  const resultCount = t(
    productMatches.length
      ? "bundledProductSearchCount"
      : (sourceAvailable && (!region || sourceActive)) || itemMatches.items.length
        ? "guideItemResultCount"
        : "guideSearchResultCount",
  ).replace("{count}", String(productMatches.length + visibleGuideCount));
  const resetSearch = () => {
    Keyboard.dismiss();
    setQuery("");
    setMaterial(null);
    setInvalid(false);
  };

  const materialSections = (
    <View style={styles.grid}>
      {GUIDE.filter(([, , value]) => visibleMaterials.includes(value)).map(
        ([title, body, value]) => {
          const rule = MATERIAL_RULES.find((candidate) => candidate.materials.includes(value));
          if (!rule) return null;
          return (
            <DocumentSection key={title} testID={`guide-section-${value}`}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <MaterialStudy material={value} size={46} />
                <AppText variant="heading" accessibilityRole="header" style={sharedStyles.grow}>
                  {t(title)}
                </AppText>
              </View>
              <AppText>{t(body)}</AppText>
              {rule.exceptions.map((note) => (
                <AppText key={note.fi} variant="small">
                  {localizedText(language, note)}
                </AppText>
              ))}
              <AppText variant="small" muted>
                {t("confidenceLabel")}: {t("generalGuideCondition")}
              </AppText>
              <InlineLink
                label={rule.reference.sourceName}
                onPress={() =>
                  void openExternalUrl(rule.reference.sourceUrl).catch(() =>
                    announceAccessibility(t("publisherLinkFailed"), "high"),
                  )
                }
              />
              <AppText variant="small" muted>
                {t("ruleJurisdictionLabel")}: {rule.reference.jurisdiction} · {t("checkedLabel")}:{" "}
                {rule.reference.checkedAt}
                {"\n"}
                {t("ruleVersionLabel")}: {rule.reference.version} · {t("ruleVerificationLabel")}:{" "}
                {t("verificationVerified")}
              </AppText>
              <RecyclingRecordAction
                material={value}
                recordId={recyclingIntent(recordingScope, value)}
                label={t(title)}
              />
            </DocumentSection>
          );
        },
      )}
    </View>
  );
  const guidanceNotes = (
    <>
      <Paper
        style={{ backgroundColor: palette.amberSoft, borderWidth: 0, marginBottom: spacing.lg }}
      >
        <AppText style={{ color: palette.amber }}>{t("depositCaution")}</AppText>
      </Paper>
    </>
  );
  return (
    <Screen testID="guide-screen" scrollRef={scrollRef}>
      <PageHeader onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <PageIntro
        title={t("materialGuideTitle")}
        body={query.trim() || material ? undefined : t("materialGuideBody")}
      />
      {material && materialSections}
      {material && <View style={styles.sourceNotes}>{guidanceNotes}</View>}
      <View style={styles.search}>
        <AppText variant="label" nativeID="guide-search-label">
          {t("guideSearchLabel")}
        </AppText>
        <AppInput
          accessibilityLabel={t("guideSearchLabel")}
          accessibilityLabelledBy="guide-search-label"
          accessibilityHint={t("guideSearchHint")}
          placeholder={t("guideSearchPlaceholder")}
          placeholderTextColor={palette.textSecondary}
          value={query}
          onChangeText={(text) => {
            const next = parseGuideSearchParams({ query: text });
            setQuery(text);
            setInvalid(next.invalid);
            setMaterial(null);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={() => {
            Keyboard.dismiss();
            scrollRef.current?.scrollTo({ y: 0, animated: false });
            announceAccessibility(invalid ? t("guideSearchInvalid") : resultCount);
          }}
          maxLength={GUIDE_SEARCH_MAX_LENGTH}
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="search"
          style={[
            styles.input,
            {
              backgroundColor: palette.bgSurface,
              color: palette.textPrimary,
              borderColor: focused ? palette.actionLink : palette.borderStrong,
            },
          ]}
          testID="guide-search-input"
        />
        {showCategoryBrowser && (
          <GuideCategoryBrowser
            onNavigate={() => scrollRef.current?.scrollTo({ y: 0, animated: false })}
          />
        )}
        {!query.trim() && (
          <>
            <AppText variant="heading" accessibilityRole="header">
              {t("guidePackagingHeading")}
            </AppText>
            <AppText variant="small" muted>
              {t("guideSearchHint")}
            </AppText>
            <View
              style={styles.filters}
              accessibilityRole="radiogroup"
              accessibilityLabel={t("guideSearchFilters")}
            >
              {([null, "plastic", "carton", "glass", "metal"] as const).map((option) => {
                const title = GUIDE.find(([, , value]) => value === option)?.[0];
                const label = title ? t(title) : t("guideSearchAll");
                return (
                  <Pressable
                    key={option ?? "all"}
                    accessibilityRole="radio"
                    accessibilityLabel={label}
                    accessibilityState={{ checked: material === option }}
                    aria-checked={material === option}
                    onFocus={() => setFocusedFilter(option ?? "all")}
                    onBlur={() => setFocusedFilter(null)}
                    onPress={() => {
                      setQuery("");
                      setMaterial(option);
                      setInvalid(false);
                      Keyboard.dismiss();
                    }}
                    style={({ pressed }) => [
                      styles.filter,
                      {
                        backgroundColor: material === option ? palette.pineSoft : palette.bgSurface,
                        borderColor:
                          material === option || focusedFilter === (option ?? "all")
                            ? palette.actionLink
                            : palette.borderSubtle,
                        opacity: pressed ? interaction.pressedOpacity : 1,
                      },
                    ]}
                    testID={`guide-material-${option ?? "all"}`}
                  >
                    <AppText variant="small" style={{ flexShrink: 1 }}>
                      {label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
        <AppText variant="small" muted accessibilityLiveRegion="polite" testID="guide-search-count">
          {resultCount}
        </AppText>
      </View>
      {productMatches.length > 0 && (
        <Paper testID="guide-product-results">
          <AppText variant="heading" accessibilityRole="header">
            {t("bundledProductSearchTitle")}
          </AppText>
          <AppText variant="small" muted>
            {t("bundledProductSearchHint")}
          </AppText>
          {productMatches.map(({ gtin, name }) => (
            <Button
              key={gtin}
              label={`${name} · ${gtin}`}
              variant="secondary"
              testID={`guide-product-${gtin}`}
              onPress={async () => {
                Keyboard.dismiss();
                const attempt = await lookupBarcode(gtin, "manual", "bundled-only");
                if (attempt.accepted) router.push("/result");
              }}
            />
          ))}
        </Paper>
      )}
      {sourceActive && (
        <View style={sharedStyles.stack} testID="source-guide-matches">
          {sourceItem ? (
            <SourceGuideResult item={sourceItem} />
          ) : (
            <>
              <AppText variant="heading">{t("guideSourceChoices")}</AppText>
              {sourceMatches.items.map((i) => (
                <Button
                  key={i.id}
                  variant="secondary"
                  label={i[language].title}
                  onPress={() => setSourceChoice({ id: i.id, query })}
                  testID={`source-guide-choice-${i.id}`}
                />
              ))}
            </>
          )}
        </View>
      )}
      {sourceAvailable && !region && (
        <Paper>
          <AppText>{t("guideSourceChooseRegion")}</AppText>
          <SortingRegionPicker />
        </Paper>
      )}
      {itemMatches.items.length > 0 && !sourceActive && (
        <View style={sharedStyles.stack} testID="guide-item-results">
          {selectedItem ? (
            <Paper>
              <AppText accessibilityRole="header" variant="heading">
                {localizedText(language, selectedItem.label)}
              </AppText>
              <ObjectSortingFlowView
                key={`${query}:${selectedItem.id}`}
                kind={selectedItem.kind}
                label={localizedText(language, selectedItem.label)}
                showRegionControl={false}
                onChangeObject={() => {
                  setItemChoice(undefined);
                  resetSearch();
                }}
              />
            </Paper>
          ) : (
            itemMatches.items.map((entry) => (
              <Button
                key={entry.id}
                label={localizedText(language, entry.label)}
                variant="secondary"
                onPress={() => setItemChoice({ id: entry.id, query })}
                testID={`guide-item-${entry.id}`}
              />
            ))
          )}
        </View>
      )}
      {visibleMaterials.length === 0 &&
        productMatches.length === 0 &&
        itemMatches.items.length === 0 &&
        !sourceActive &&
        !(sourceAvailable && !region) && (
          <DocumentSection testID="guide-search-empty">
            <AppText accessibilityRole={invalid ? "alert" : "header"} variant="heading">
              {invalid ? t("guideSearchInvalid") : t("guideSearchEmpty")}
            </AppText>
            <AppText>
              {t(sourceAvailable && region ? "guideOtherRegion" : "itemSearchEmpty")}
            </AppText>
            <AppText variant="small" muted>
              {t("itemSearchScope")}
            </AppText>
          </DocumentSection>
        )}
      {!material && materialSections}
      {(query.length > 0 || material !== null || invalid) && (
        <Button
          label={t("guideSearchReset")}
          variant="quiet"
          onPress={resetSearch}
          testID="guide-search-reset"
        />
      )}
      {!showCategoryBrowser && !(sourceAvailable && !region) && (
        <Paper>
          <SortingRegionPicker />
        </Paper>
      )}
      {!material && visibleMaterials.length > 0 && guidanceNotes}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sourceNotes: { gap: spacing.sm, marginBottom: spacing.lg },
  search: { gap: spacing.sm, paddingBottom: spacing.lg },
  input: {
    minHeight: controls.inputMinHeight,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: appFontFamily,
    fontSize: 16,
  },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  filter: {
    maxWidth: "100%",
    minHeight: controls.minimumTouchTarget,
    minWidth: controls.minimumTouchTarget,
    borderWidth: 2,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    justifyContent: "center",
  },
  grid: { paddingBottom: spacing.sm },
});
