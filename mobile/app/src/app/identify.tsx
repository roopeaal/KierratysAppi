import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { IconDisc } from "@/components/home-elements";
import { BarcodeMark, MaterialCodeMark } from "@/components/packaging-mark";
import { TactilePressable as Pressable } from "@/components/tactile-pressable";
import {
  ActionRow,
  AppText,
  Chevron,
  PageHeader,
  PageIntro,
  Paper,
  Screen,
  sharedStyles,
} from "@/components/ui";
import { useLanguage } from "@/i18n/language-context";
import {
  fieldGuideColors,
  focusRing,
  interaction,
  radius,
  spacing,
  useAppTheme,
} from "@/theme/tokens";

export default function IdentifyScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const { palette } = useAppTheme();
  const fieldGuide = fieldGuideColors;
  const { width, fontScale } = useWindowDimensions();
  const stackScan = fontScale > 1.2 || width < 360;
  const [scanFocused, setScanFocused] = useState(false);
  return (
    <Screen testID="identify-screen">
      <PageHeader onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <PageIntro title={t("identifyTitle")} body={t("identifyBody")} />
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("identifyScanAction")}
          accessibilityHint={t("identifyScanDetail")}
          onPress={() => router.push("/scan")}
          onFocus={() => setScanFocused(true)}
          onBlur={() => setScanFocused(false)}
          testID="identify-scan-action"
          style={({ pressed }) => [
            styles.scanAction,
            stackScan && styles.scanStack,
            {
              backgroundColor: fieldGuide.feature,
              borderColor: scanFocused ? palette.actionLink : "transparent",
              boxShadow: scanFocused ? focusRing(palette) : "none",
              opacity: pressed ? interaction.pressedOpacity : 1,
            },
          ]}
        >
          <BarcodeMark color={fieldGuide.onFeature} />
          <View style={[styles.scanCopy, !stackScan && sharedStyles.grow]}>
            <AppText variant="heading" style={[styles.scanTitle, { color: fieldGuide.onFeature }]}>
              {t("identifyScanAction")}
            </AppText>
            <AppText variant="small" style={{ color: fieldGuide.onFeatureMuted }}>
              {t("identifyScanDetail")}
            </AppText>
          </View>
          {!stackScan && <Chevron color={fieldGuide.onFeature} />}
        </Pressable>
        <Paper style={sharedStyles.compactPaper}>
          <ActionRow
            label={t("identifyMaterialCodeAction")}
            detail={t("identifyMaterialCodeDetail")}
            leading={<MaterialCodeMark />}
            onPress={() => router.push("/material-code")}
            testID="identify-material-code-action"
          />
          <ActionRow
            label={t("identifyPhotoAction")}
            detail={t("identifyPhotoDetail")}
            leading={stackScan ? undefined : <IconDisc kind="photo" compact blue />}
            onPress={() => router.push("/local-photo")}
            testID="identify-photo-action"
          />
        </Paper>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
  scanAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 104,
    padding: spacing.md,
    borderWidth: 2,
    borderRadius: radius.lg,
  },
  scanStack: { flexDirection: "column", alignItems: "flex-start" },
  scanCopy: { minWidth: 0, flexShrink: 1, gap: spacing.xs },
  scanTitle: { fontSize: 20, lineHeight: 25, fontWeight: "700", letterSpacing: -0.5 },
});
