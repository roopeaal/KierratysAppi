import { type ComponentRef, type PropsWithChildren, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useLanguage } from "@/i18n/language-context";
import { AppText, Button } from "./ui";

export function NearbyFilterRail({ children }: PropsWithChildren) {
  const { t } = useLanguage();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [rowWidth, setRowWidth] = useState(0);
  const [visibleWidth, setVisibleWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [offset, setOffset] = useState(0);
  const overflow = rowWidth > 0 && contentWidth > rowWidth + 2;
  const end = Math.max(0, contentWidth - visibleWidth);
  const showBack = overflow && offset > 2;
  const showNext = overflow && offset < end - 2;
  const step = (direction: -1 | 1) => {
    const x = Math.max(0, Math.min(end, offset + direction * visibleWidth * 0.85));
    scroll.current?.scrollTo({ x, animated: false });
  };
  return (
    <View style={styles.section} testID="nearby-filter-section">
      <AppText variant="label">{t("nearbyFilterTitle")}</AppText>
      <View style={styles.row} onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}>
        {overflow && (
          <Button
            label="‹"
            accessibilityLabel={t("nearbyFilterScrollBack")}
            onPress={() => step(-1)}
            variant="secondary"
            disabled={!showBack}
            style={styles.arrow}
            testID="nearby-filter-scroll-back"
          />
        )}
        <ScrollView
          ref={scroll}
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator
          onLayout={(event) => setVisibleWidth(event.nativeEvent.layout.width)}
          onContentSizeChange={(width) => setContentWidth(width)}
          onScroll={(event) => setOffset(event.nativeEvent.contentOffset.x)}
          scrollEventThrottle={32}
          style={styles.scroll}
        >
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={t("nearbyFilterTitle")}
            style={styles.filters}
          >
            {children}
          </View>
        </ScrollView>
        {overflow && (
          <Button
            label="›"
            accessibilityLabel={t("nearbyFilterScrollNext")}
            onPress={() => step(1)}
            variant="secondary"
            disabled={!showNext}
            style={styles.arrow}
            testID="nearby-filter-scroll-next"
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 4 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 4 },
  scroll: { flex: 1, minWidth: 0 },
  filters: { flexDirection: "row", gap: 6, paddingBottom: 4, paddingHorizontal: 2 },
  arrow: { width: 44, minHeight: 44, paddingHorizontal: 0, paddingVertical: 4 },
});
