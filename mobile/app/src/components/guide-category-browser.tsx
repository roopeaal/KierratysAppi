import { useMemo, useState } from "react";
import { buildGuideCategories, guideLibrary } from "@/features/guide/library";
import { useSortingRegion } from "@/features/region/context";
import { useLanguage } from "@/i18n/language-context";
import { SortingRegionPicker } from "./sorting-region-picker";
import { SourceGuideResult } from "./source-guide-result";
import { AppText, Button, Paper, sharedStyles } from "./ui";

const pageSize = 12;

export function GuideCategoryBrowser({ onNavigate }: { onNavigate: () => void }) {
  const { language, t } = useLanguage();
  const { selection } = useSortingRegion();
  const [open, setOpen] = useState(false);
  const [categoryId, setCategoryId] = useState<string>();
  const [itemId, setItemId] = useState<string>();
  const [limit, setLimit] = useState(pageSize);
  const categories = useMemo(
    () => buildGuideCategories(guideLibrary?.items ?? [], language),
    [language],
  );
  const category = categories.find(({ id }) => id === categoryId);
  const item = category?.items.find(({ id }) => id === itemId);
  const isHsy = selection?.regionId === "hsy";

  return (
    <Paper style={sharedStyles.compactPaper} testID="guide-category-browser">
      <AppText variant="heading" accessibilityRole="header">
        {t("guideBrowseTitle")}
      </AppText>
      <AppText>{t("guideBrowseIntro")}</AppText>
      {categories.length > 0 ? (
        <Button
          label={t(open ? "guideBrowseClose" : "guideBrowseOpen")}
          variant="secondary"
          testID="guide-browse-toggle"
          onPress={() => {
            setOpen(!open);
            setCategoryId(undefined);
            setItemId(undefined);
            setLimit(pageSize);
            onNavigate();
          }}
        />
      ) : (
        <AppText variant="small">{t("guideBrowseUnavailable")}</AppText>
      )}
      {open && isHsy && (
        <>
          {category && (
            <>
              <Button
                label={t(item ? "guideBrowseBackToItems" : "guideBrowseBackToCategories")}
                variant="quiet"
                testID="guide-browse-back"
                onPress={() => {
                  if (item) setItemId(undefined);
                  else setCategoryId(undefined);
                  onNavigate();
                }}
              />
              <AppText
                variant="heading"
                accessibilityRole="header"
                accessibilityLiveRegion="polite"
              >
                {category.title}
              </AppText>
            </>
          )}
          {item ? (
            <SourceGuideResult key={item.id} item={item} />
          ) : category ? (
            <>
              {category.items.slice(0, limit).map((entry) => (
                <Button
                  key={entry.id}
                  label={entry[language].title}
                  variant="secondary"
                  testID={`guide-browse-item-${entry.id}`}
                  onPress={() => {
                    setItemId(entry.id);
                    onNavigate();
                  }}
                />
              ))}
              {category.items.length > limit && (
                <Button
                  label={t("guideBrowseMore")}
                  variant="quiet"
                  testID="guide-browse-more"
                  onPress={() => setLimit(limit + pageSize)}
                />
              )}
            </>
          ) : (
            categories.map(({ id, title }) => (
              <Button
                key={id}
                label={title}
                variant="secondary"
                testID={`guide-browse-category-${id}`}
                onPress={() => {
                  setCategoryId(id);
                  setLimit(pageSize);
                  onNavigate();
                }}
              />
            ))
          )}
        </>
      )}
      {open && !isHsy && (
        <AppText accessibilityLiveRegion="polite" testID="guide-browse-region-note">
          {t(selection ? "guideBrowseOtherRegion" : "guideBrowseChooseRegion")}
        </AppText>
      )}
      {open && <SortingRegionPicker />}
    </Paper>
  );
}
