import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  ActionRow,
  AppText,
  Button,
  DocumentSection,
  PageHeader,
  PageIntro,
  Screen,
} from "@/components/ui";
import { formatHistoryDate, historyStatusMessageKey } from "@/features/history/presentation";
import {
  clearHistory,
  type HistoryEntry,
  isHistoryEnabled,
  readHistory,
  setHistoryEnabled,
} from "@/features/history/storage";
import { useScanSession } from "@/features/scan/session-context";
import { useLanguage } from "@/i18n/language-context";
import { spacing } from "@/theme/tokens";

export default function HistoryScreen() {
  const router = useRouter();
  const { language, t } = useLanguage();
  const { lookupBarcode } = useScanSession();
  const [enabled, setEnabled] = useState(false);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [readError, setReadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [writeError, setWriteError] = useState(false);
  const [pending, setPending] = useState<"clear" | "disable" | null>(null);
  const [writing, setWriting] = useState(false);
  const writeLock = useRef(false);
  const loadRevision = useRef(0);

  const refresh = useCallback(() => {
    const revision = ++loadRevision.current;
    setLoading(true);
    setEntries([]);
    setReadError(false);
    void isHistoryEnabled()
      .then(async (nextEnabled) => {
        const nextEntries = nextEnabled ? await readHistory() : [];
        if (revision !== loadRevision.current) return;
        setEnabled(nextEnabled);
        setEntries(nextEntries);
      })
      .catch(() => {
        if (revision === loadRevision.current) setReadError(true);
      })
      .finally(() => {
        if (revision === loadRevision.current) setLoading(false);
      });
  }, []);
  useFocusEffect(
    useCallback(() => {
      setPending(null);
      setWriteError(false);
      refresh();
      return () => {
        loadRevision.current += 1;
      };
    }, [refresh]),
  );

  const change = async (action: "enable" | "disable" | "clear") => {
    if (writeLock.current) return;
    writeLock.current = true;
    setWriting(true);
    setWriteError(false);
    try {
      if (action === "clear") await clearHistory();
      else await setHistoryEnabled(action === "enable");
      setPending(null);
      refresh();
    } catch {
      setWriteError(true);
    } finally {
      writeLock.current = false;
      setWriting(false);
    }
  };
  const openEntry = async (gtin: string) => {
    const attempt = await lookupBarcode(gtin, "history");
    if (attempt.accepted) router.push("/result");
  };

  return (
    <Screen>
      <PageHeader onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <PageIntro
        title={t("historyTitle")}
        body={readError || loading ? undefined : enabled ? t("historyOn") : t("historyOff")}
      />
      <Button
        label={enabled ? t("disableHistory") : t("enableHistory")}
        variant={enabled ? "danger" : "primary"}
        onPress={() => (enabled ? setPending("disable") : void change("enable"))}
        disabled={readError || loading || writing || pending !== null}
      />
      {pending !== null && (
        <DocumentSection>
          <AppText accessibilityRole="header">
            {t(pending === "disable" ? "disableHistory" : "clearHistoryConfirmTitle")}
          </AppText>
          <AppText>{t("clearHistoryConfirmBody")}</AppText>
          <Button
            label={t("cancel")}
            variant="secondary"
            disabled={writing}
            onPress={() => {
              setPending(null);
              setWriteError(false);
            }}
          />
          <Button
            label={t("clearHistoryConfirmAction")}
            variant="danger"
            disabled={writing}
            onPress={() => void change(pending)}
            testID="history-confirm-clear"
          />
        </DocumentSection>
      )}
      {writeError && <AppText accessibilityRole="alert">{t("historyWriteError")}</AppText>}
      <View style={styles.list}>
        {readError ? (
          <DocumentSection>
            <AppText accessibilityRole="alert">{t("historyReadError")}</AppText>
            <Button label={t("retry")} onPress={refresh} variant="secondary" />
          </DocumentSection>
        ) : loading ? (
          <AppText muted>{t("historyLoading")}</AppText>
        ) : entries.length === 0 ? (
          <DocumentSection>
            <AppText muted>{t("emptyHistory")}</AppText>
          </DocumentSection>
        ) : (
          entries.map((entry) => (
            <ActionRow
              key={`${entry.gtin}-${entry.scannedAt}`}
              label={entry.productName ?? entry.gtin}
              detail={`${formatHistoryDate(entry.scannedAt, language) ?? t("historyDateUnknown")} · ${t(historyStatusMessageKey(entry.resultStatus))}\n${entry.gtin}`}
              onPress={() => void openEntry(entry.gtin)}
            />
          ))
        )}
      </View>
      {entries.length > 0 && pending === null && (
        <Button label={t("clearHistory")} variant="danger" onPress={() => setPending("clear")} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: spacing.lg },
});
