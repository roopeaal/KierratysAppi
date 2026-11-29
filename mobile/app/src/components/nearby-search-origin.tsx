import type { Coordinates } from "@kierratysappi/domain";
import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { readNearbyOriginAddress } from "@/features/nearby/device-location";
import { useLanguage } from "@/i18n/language-context";
import { AppText, sharedStyles } from "./ui";

export type NearbyOrigin =
  | { kind: "device"; coordinates?: Coordinates; timestamp: number }
  | { kind: "address"; address: string; timestamp: number };

export function NearbySearchOrigin({
  origin,
  automaticAddress,
}: {
  origin: NearbyOrigin;
  automaticAddress: boolean;
}) {
  const { language, t } = useLanguage();
  const [estimate, setEstimate] = useState<{ address: string; timestamp: number } | null>();
  const date = (timestamp: number) =>
    new Date(timestamp).toLocaleString(language === "fi" ? "fi-FI" : "en-GB");
  const coordinates = origin.kind === "device" ? origin.coordinates : undefined;
  useEffect(() => {
    if (!automaticAddress || !coordinates || Platform.OS === "web") return;
    const request = new AbortController();
    void readNearbyOriginAddress(coordinates, request.signal).then(
      (address) => {
        if (!request.signal.aborted)
          setEstimate(address ? { address, timestamp: Date.now() } : null);
      },
      () => {
        if (!request.signal.aborted) setEstimate(null);
      },
    );
    return () => request.abort();
  }, [automaticAddress, coordinates]);
  return (
    <View style={sharedStyles.tightStack} testID="nearby-search-origin">
      <AppText variant="label">
        {t(origin.kind === "address" ? "nearbyOriginEntered" : "nearbyOriginDevice")}
      </AppText>
      <AppText variant="small" muted testID="nearby-origin-time">
        {t(origin.kind === "address" ? "nearbyOriginSearchedAt" : "nearbyOriginLocatedAt")}:{" "}
        {date(origin.timestamp)}
      </AppText>
      {origin.kind === "address" ? (
        <AppText testID="nearby-origin-address">{origin.address}</AppText>
      ) : Platform.OS === "web" ? (
        <AppText variant="small" muted>
          {t("nearbyOriginAddressNativeOnly")}
        </AppText>
      ) : !automaticAddress ? (
        <AppText variant="small" muted>
          {t("nearbyOriginAddressOff")}
        </AppText>
      ) : (
        <>
          {estimate && (
            <>
              <AppText testID="nearby-origin-address" accessibilityLiveRegion="polite">
                {t("nearbyOriginApproximateAddress")}: {estimate.address}
              </AppText>
              <AppText variant="small" muted testID="nearby-origin-address-time">
                {t("nearbyOriginAddressAt")}: {date(estimate.timestamp)}
              </AppText>
            </>
          )}
          {estimate === null && (
            <AppText variant="small" accessibilityLiveRegion="polite">
              {t("nearbyOriginAddressUnavailable")}
            </AppText>
          )}
          {estimate === undefined && !coordinates && (
            <AppText variant="small" muted>
              {t("nearbyOriginAddressExpired")}
            </AppText>
          )}
          {estimate === undefined && coordinates && (
            <AppText variant="small" muted accessibilityLiveRegion="polite">
              {t("nearbyOriginAddressLoading")}
            </AppText>
          )}
        </>
      )}
    </View>
  );
}
