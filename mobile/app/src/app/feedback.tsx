import { parseGtin } from "@kierratysappi/domain";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { TactilePressable as Pressable } from "@/components/tactile-pressable";
import {
  AppInput,
  AppText,
  Button,
  ChoiceIndicator,
  PageHeader,
  PageIntro,
  Paper,
  Screen,
} from "@/components/ui";
import { announceAccessibility } from "@/features/accessibility/announcements";
import {
  type FeedbackDraft,
  readFeedbackDrafts,
  saveFeedbackDraft,
} from "@/features/history/storage";
import { useLanguage } from "@/i18n/language-context";
import { appFontFamily } from "@/theme/fonts";
import { radius, spacing, useAppTheme } from "@/theme/tokens";

const CATEGORIES = [
  ["wrong_product", "feedbackWrongProduct"],
  ["wrong_packaging", "feedbackWrongPackaging"],
  ["wrong_sorting", "feedbackWrongSorting"],
  ["missing_data", "feedbackMissing"],
] as const;

export default function FeedbackScreen() {
  const params = useLocalSearchParams<{ gtin?: string; category?: string }>();
  const parsed = parseGtin(typeof params.gtin === "string" ? params.gtin : "");
  const code = parsed.ok ? parsed.value : undefined;
  return <FeedbackForm key={code ?? "general"} code={code} categoryParam={params.category} />;
}

function FeedbackForm({
  code,
  categoryParam,
}: {
  code: string | undefined;
  categoryParam: string | undefined;
}) {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { t } = useLanguage();
  const initialCategory = CATEGORIES.some(([value]) => value === categoryParam)
    ? categoryParam
    : undefined;
  const [category, setCategory] = useState<string | undefined>(initialCategory);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [focused, setFocused] = useState(false);
  const [drafts, setDrafts] = useState<FeedbackDraft[] | undefined>(undefined);
  const [readFailed, setReadFailed] = useState(false);
  const [working, setWorking] = useState(false);
  const lock = useRef(false),
    revision = useRef(0);
  useFocusEffect(
    useCallback(() => {
      setNote("");
      setSaved(false);
      setReadFailed(false);
      setSaveError(false);
      setCategory(initialCategory);
      setDrafts(undefined);
      return () => {
        revision.current++;
      };
    }, [initialCategory]),
  );
  const openDrafts = async () => {
    if (lock.current) return;
    lock.current = true;
    setWorking(true);
    const ticket = revision.current;
    setReadFailed(false);
    try {
      const next = await readFeedbackDrafts(code);
      if (revision.current === ticket) setDrafts(next);
    } catch {
      if (revision.current === ticket) setReadFailed(true);
    } finally {
      lock.current = false;
      setWorking(false);
    }
  };

  const save = async () => {
    if (!category || lock.current) return;
    lock.current = true;
    setWorking(true);
    const ticket = revision.current;
    setSaveError(false);
    try {
      await saveFeedbackDraft({
        gtin: code,
        category,
        note: note.trim().slice(0, 2_000),
        createdAt: new Date().toISOString(),
      });
      if (ticket !== revision.current) return;
      setDrafts(undefined);
      setSaved(true);
      announceAccessibility(t("draftSaved"));
    } catch {
      if (ticket !== revision.current) return;
      setSaved(false);
      setSaveError(true);
      announceAccessibility(t("feedbackSaveError"), "high");
    } finally {
      lock.current = false;
      setWorking(false);
    }
  };

  return (
    <Screen>
      <PageHeader onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <PageIntro title={t("feedbackTitle")} body={t("feedbackBody")} />
      <View style={styles.form}>
        <Button
          label={t("openLocalDrafts")}
          variant="secondary"
          disabled={working}
          onPress={() => void openDrafts()}
        />
        {readFailed && <AppText accessibilityRole="alert">{t("draftReadError")}</AppText>}
        {drafts?.length === 0 && <AppText accessibilityRole="alert">{t("noLocalDrafts")}</AppText>}
        {drafts?.map((draft) => {
          const key = CATEGORIES.find(([value]) => value === draft.category)?.[1];
          return (
            key && (
              <Button
                key={draft.category}
                label={t(key)}
                variant="secondary"
                onPress={() => {
                  setCategory(draft.category);
                  setNote(draft.note);
                  setSaved(false);
                  setSaveError(false);
                  setDrafts(undefined);
                }}
              />
            )
          );
        })}
        <View
          style={styles.categories}
          accessibilityRole="radiogroup"
          accessibilityLabel={t("feedbackCategory")}
        >
          {CATEGORIES.map(([value, key]) => {
            const selected = category === value;
            return (
              <Pressable
                key={value}
                disabled={working}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                aria-checked={selected}
                onPress={() => {
                  setCategory(value);
                  setSaved(false);
                }}
                style={({ pressed }) => [
                  styles.category,
                  {
                    backgroundColor: selected ? palette.pineSoft : palette.surface,
                    borderColor: selected ? palette.pine : palette.line,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <ChoiceIndicator selected={selected} />
                <AppText
                  variant="label"
                  style={{ color: selected ? palette.pine : palette.ink, flexShrink: 1 }}
                >
                  {t(key)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <AppText variant="label" nativeID="feedback-note">
          {t("feedbackNote")}
        </AppText>
        <AppText variant="small" muted>
          {t("feedbackPrivacyCaution")}
        </AppText>
        <AppInput
          accessibilityLabel={t("feedbackNote")}
          accessibilityLabelledBy="feedback-note"
          multiline
          editable={!working}
          maxLength={2_000}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChangeText={(value) => {
            setNote(value);
            setSaved(false);
          }}
          style={[
            styles.input,
            {
              backgroundColor: palette.surfaceRaised,
              borderColor: focused ? palette.actionPrimary : palette.borderStrong,
              color: palette.ink,
            },
          ]}
          textAlignVertical="top"
          value={note}
        />
        <Button
          label={t("saveDraft")}
          onPress={() => void save()}
          disabled={!category || working || saved}
        />
        {saveError && <AppText accessibilityRole="alert">{t("feedbackSaveError")}</AppText>}
        {saved && (
          <Paper style={{ backgroundColor: palette.pineSoft }}>
            <AppText variant="heading" style={{ color: palette.pine }} accessibilityRole="alert">
              {t("draftSaved")}
            </AppText>
            <AppText>{t("draftNotSent")}</AppText>
          </Paper>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  categories: { gap: spacing.xs },
  category: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  input: {
    minHeight: 140,
    borderWidth: 2,
    borderRadius: radius.md,
    padding: spacing.md,
    fontFamily: appFontFamily,
    fontSize: 16,
    lineHeight: 24,
    marginBottom: spacing.sm,
  },
});
