import type { OfflineProduct, OfflineProductResult } from "@kierratysappi/domain/offline-product";
import { View } from "react-native";
import { recyclingIntent } from "@/features/overview/recording";
import { bundledPhotoGuideCode } from "@/features/scan/assessment-packaging";
import { openExternalUrl } from "@/features/security/external-links";
import { useLanguage } from "@/i18n/language-context";
import { RecyclingRecordAction } from "./recycle-action";
import { AppText, Button, InlineLink, Paper, StatusPill, sharedStyles } from "./ui";

function SourceProduct({ product }: { product: OfflineProduct }) {
  const { t } = useLanguage();
  return (
    <Paper>
      <AppText variant="heading" accessibilityRole="header">
        {product.name}
      </AppText>
      <AppText>{[product.brands, product.quantity].filter(Boolean).join(" · ")}</AppText>
      <AppText variant="small" muted>
        {t("offlineProductCommunity")}
      </AppText>
      <AppText variant="small" muted>
        {product.source.publisher} · {product.source.checkedOn}
      </AppText>
      <AppText variant="small" muted>
        {product.source.licence}
      </AppText>
      <InlineLink
        label={t("offlineProductSource")}
        onPress={() => void openExternalUrl(product.source.url).catch(() => undefined)}
      />
    </Paper>
  );
}

export function OfflineProductResultView({
  result,
  recordId,
  onBundledGuide,
}: {
  result: OfflineProductResult;
  recordId?: string;
  onBundledGuide: (gtin: string) => void;
}) {
  const { language, t } = useLanguage();
  const code = bundledPhotoGuideCode(result, language);
  return (
    <View style={sharedStyles.stack} testID="offline-product-result">
      <StatusPill label={t("offlineProductLocal")} tone="amber" />
      <AppText accessibilityRole="header" accessibilityLiveRegion="polite" variant="heading">
        {t(
          result.status === "catalogue_match"
            ? "offlineProductFound"
            : code
              ? "bundledPhotoBarcodeFound"
              : result.status === "confirmation_required"
                ? "offlineProductSuggestion"
                : result.status === "ambiguous_barcode"
                  ? "offlineProductConflict"
                  : result.status === "invalid_barcode"
                    ? "offlineProductInvalid"
                    : result.status === "unavailable"
                      ? "localVisionUnavailable"
                      : "offlineProductUnknown",
        )}
      </AppText>
      {result.status === "catalogue_match" && (
        <>
          <AppText>
            {t(
              result.evidence === "barcode"
                ? "offlineProductCodeRead"
                : "offlineProductCodeEntered",
            )}{" "}
            {result.gtin}
          </AppText>
          <SourceProduct product={result.product} />
        </>
      )}
      {result.status === "product_not_in_catalogue" && (
        <AppText>
          {t(code ? "offlineProductCodeRead" : "offlineProductMissingCode")} {result.gtin}
        </AppText>
      )}
      {result.status === "confirmation_required" && (
        <>
          <AppText>{t("offlineProductCompare")}</AppText>
          {result.products.map((p) => (
            <SourceProduct key={p.id} product={p} />
          ))}
        </>
      )}
      {!code && (result.status === "unknown" || result.status === "product_not_in_catalogue") && (
        <AppText>{t("offlineProductRetake")}</AppText>
      )}
      {code ? (
        <Button
          label={t("bundledPhotoOpenGuide")}
          onPress={() => onBundledGuide(code)}
          testID="photo-detected-guide"
        />
      ) : (
        <AppText>{t("offlineProductSorting")}</AppText>
      )}
      {!code &&
        (result.status === "catalogue_match" || result.status === "confirmation_required") && (
          <RecyclingRecordAction
            recordId={recordId ?? recyclingIntent(result, "offline")}
            label={result.status === "catalogue_match" ? result.product.name : undefined}
          />
        )}
    </View>
  );
}
