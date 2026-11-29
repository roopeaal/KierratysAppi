import { GtinSchema } from "@kierratysappi/domain";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { z } from "zod";
import { LANGUAGE_KEY } from "../../i18n/preference";
import { withRecyclingStorageLock } from "../overview/storage";
import { invalidateLocalDataWork } from "../security/local-data-generation";
import { type HistoryArtwork, HistoryArtworkSchema } from "./product-artwork";

const HISTORY_ENABLED_KEY = "@kierratysappi/history-enabled/v1";
const HISTORY_KEY = "@kierratysappi/history/v1";
const FEEDBACK_KEY = "@kierratysappi/feedback-drafts/v1";
const APP_STORAGE_PREFIX = "@kierratysappi/";
const historySchema = z
  .object({
    gtin: GtinSchema,
    productName: z
      .string()
      .min(1)
      .max(160)
      .regex(/^[^\p{Cc}\p{Cf}]*$/u)
      .optional(),
    resultStatus: z.enum(["resolved", "packaging_missing", "not_found"]),
    artwork: HistoryArtworkSchema.optional().catch(undefined),
    scannedAt: z.iso.datetime(),
  })
  .transform(({ artwork, ...value }) => ({
    ...value,
    productName: value.productName,
    ...(artwork && value.resultStatus !== "not_found" ? { artwork } : {}),
  }));
const feedbackSchema = z.object({
  gtin: GtinSchema.optional(),
  category: z.enum(["wrong_product", "wrong_packaging", "wrong_sorting", "missing_data"]),
  note: z
    .string()
    .max(2000)
    .refine((value) => !/[\p{Cc}\p{Cf}]/u.test(value.replace(/[\r\n\t]/gu, ""))),
  createdAt: z.iso.datetime(),
});

export type HistoryEntry = {
  readonly gtin: string;
  readonly productName: string | undefined;
  readonly resultStatus: "resolved" | "packaging_missing" | "not_found";
  readonly artwork?: HistoryArtwork;
  readonly scannedAt: string;
};

export type FeedbackDraft = {
  readonly gtin: string | undefined;
  readonly category: string;
  readonly note: string;
  readonly createdAt: string;
};

export async function isHistoryEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(HISTORY_ENABLED_KEY)) === "true";
}

export async function setHistoryEnabled(enabled: boolean): Promise<void> {
  await withRecyclingStorageLock(async () => {
    if (!enabled) await AsyncStorage.removeItem(HISTORY_KEY);
    await AsyncStorage.setItem(HISTORY_ENABLED_KEY, String(enabled));
  });
}

export async function readHistory(): Promise<HistoryEntry[]> {
  return readBoundedArray(HISTORY_KEY, 20, historySchema);
}

export async function addHistoryEntry(entry: HistoryEntry): Promise<void> {
  const checked = historySchema.parse(entry);
  await withRecyclingStorageLock(async () => {
    if (!(await isHistoryEnabled())) return;
    const current = await readHistory();
    const next = [checked, ...current.filter((item) => item.gtin !== checked.gtin)].slice(0, 20);
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  });
}

export async function clearHistory(): Promise<void> {
  await withRecyclingStorageLock(async () => {
    await AsyncStorage.removeItem(HISTORY_KEY);
  });
}

export async function clearAllLocalData(): Promise<void> {
  invalidateLocalDataWork();
  await withRecyclingStorageLock(async () => {
    const appKeys = (await AsyncStorage.getAllKeys()).filter(
      (key) => isAppStorageKey(key) && key !== LANGUAGE_KEY,
    );
    if (appKeys.length > 0) await AsyncStorage.multiRemove(appKeys);
  });
}

export function isAppStorageKey(key: string): boolean {
  return key.startsWith(APP_STORAGE_PREFIX);
}

export async function saveFeedbackDraft(draft: FeedbackDraft): Promise<void> {
  const checked = feedbackSchema.parse(draft);
  await withRecyclingStorageLock(async () => {
    const current = await readBoundedArray(FEEDBACK_KEY, 20, feedbackSchema);
    const other = current.filter((r) => r.gtin !== checked.gtin || r.category !== checked.category);
    await AsyncStorage.setItem(FEEDBACK_KEY, JSON.stringify([checked, ...other].slice(0, 20)));
  });
}

export async function readFeedbackDrafts(gtin: string | undefined): Promise<FeedbackDraft[]> {
  const selected = gtin === undefined ? undefined : GtinSchema.parse(gtin);
  return withRecyclingStorageLock(async () => {
    const rows = await readBoundedArray(FEEDBACK_KEY, 20, feedbackSchema);
    const latest = new Map<string, FeedbackDraft>();
    for (const row of rows) {
      if (row.gtin === selected && !latest.has(row.category))
        latest.set(row.category, { ...row, gtin: row.gtin });
    }
    return [...latest.values()];
  });
}

async function readBoundedArray<T>(
  key: string,
  maximum: number,
  schema: z.ZodType<T>,
): Promise<T[]> {
  // A storage I/O failure says nothing about the validity of previously saved data.
  const stored = await AsyncStorage.getItem(key);
  try {
    if (stored && stored.length > 128_000) throw Error("storage_bound");
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed)
      ? parsed.slice(0, maximum).flatMap((row: unknown) => {
          const checked = schema.safeParse(row);
          return checked.success ? [checked.data] : [];
        })
      : [];
  } catch {
    await AsyncStorage.removeItem(key);
    return [];
  }
}
