import type { NearbyCollectionPoint } from "@kierratysappi/contracts/collection-points";
import type { Coordinates } from "@kierratysappi/domain";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  type StreetTile,
  streetMapLayout,
  streetMapSize,
  streetMapZoom,
} from "@/features/nearby/street-map";
import { openExternalUrl } from "@/features/security/external-links";
import { useLanguage } from "@/i18n/language-context";
import { NearbyStreetTile } from "./nearby-street-tile";
import { AppText, Button, InlineLink, Paper, sharedStyles } from "./ui";

const attribution = "https://www.openstreetmap.org/copyright";

function TileLayer({ tiles }: { tiles: readonly StreetTile[] }) {
  const { t } = useLanguage();
  const [completed, setCompleted] = useState<Record<string, boolean>>({});
  const failed = Object.values(completed).some((ok) => !ok);
  const loading = tiles.some(({ url }) => completed[url] === undefined);
  return (
    <>
      <View style={StyleSheet.absoluteFill} aria-hidden>
        {tiles.map((tile) => (
          <NearbyStreetTile
            key={tile.url}
            tile={tile}
            onLoad={() => setCompleted((current) => ({ ...current, [tile.url]: true }))}
            onError={() => setCompleted((current) => ({ ...current, [tile.url]: false }))}
          />
        ))}
      </View>
      {(failed || loading) && (
        <View style={styles.status}>
          <AppText
            variant="small"
            accessibilityLiveRegion="polite"
            testID="nearby-street-map-status"
          >
            {t(failed ? "nearbyStreetMapFailed" : "nearbyStreetMapLoading")}
          </AppText>
        </View>
      )}
    </>
  );
}

export function NearbyStreetMap({
  results,
  origin,
  sideLimit,
}: {
  results: readonly NearbyCollectionPoint[];
  origin: { kind: "device" | "address"; coordinates: Coordinates } | undefined;
  sideLimit: number;
}) {
  const { t } = useLanguage();
  const [offset, setOffset] = useState(0);
  const [linkError, setLinkError] = useState(false);
  // Fit both the public points and the optional device position. The tile service
  // sees the viewport's integer tile indices; exact coordinates stay in the overlay.
  const coordinates = results.map(({ point }) => point.coordinates);
  const layout = streetMapLayout(coordinates, offset, origin?.coordinates);
  if (!layout) return null;

  return (
    <Paper style={styles.card} testID="nearby-street-map">
      <View
        style={[styles.map, { maxWidth: sideLimit }]}
        accessibilityRole="image"
        accessibilityLabel={t("nearbyStreetMapTitle")}
        testID="nearby-street-map-viewport"
      >
        <TileLayer key={layout.tiles.map(({ url }) => url).join("|")} tiles={layout.tiles} />
        <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
          {layout.points.map(({ x, y }, idx) => {
            if (x < 4 || x > 96 || y < 6 || y > 94) return null;
            return (
              <View
                key={results[idx].point.id}
                style={[styles.pin, { left: `${x}%`, top: `${y}%` }]}
                testID={`nearby-street-map-pin-${idx}`}
              >
                <AppText variant="small" maxFontSizeMultiplier={1} style={styles.pinText}>
                  {idx + 1}
                </AppText>
              </View>
            );
          })}
          {layout.device &&
            layout.device.x >= 3 &&
            layout.device.x <= 97 &&
            layout.device.y >= 4 &&
            layout.device.y <= 96 && (
              <View
                style={[
                  styles.position,
                  origin?.kind === "address" && styles.address,
                  { left: `${layout.device.x}%`, top: `${layout.device.y}%` },
                ]}
                testID={
                  origin?.kind === "address"
                    ? "nearby-street-map-address"
                    : "nearby-street-map-device"
                }
              />
            )}
        </View>
      </View>
      <InlineLink
        label="© OpenStreetMap contributors"
        variant="small"
        testID="nearby-street-map-credit"
        onPress={() => {
          setLinkError(false);
          void openExternalUrl(attribution).catch(() => setLinkError(true));
        }}
      />
      <View style={[sharedStyles.row, styles.controls]}>
        <Button
          label="+"
          accessibilityLabel={t("nearbyStreetMapZoomIn")}
          variant="secondary"
          style={styles.control}
          disabled={layout.zoom >= streetMapZoom.max}
          onPress={() => setOffset(layout.zoom - layout.initial + 1)}
          testID="nearby-street-map-zoom-in"
        />
        <Button
          label="reset"
          accessibilityLabel={t("nearbyStreetMapFit")}
          variant="secondary"
          style={styles.reset}
          disabled={offset === 0}
          onPress={() => setOffset(0)}
          testID="nearby-street-map-reset"
        />
        <Button
          label="−"
          accessibilityLabel={t("nearbyStreetMapZoomOut")}
          variant="secondary"
          style={styles.control}
          disabled={layout.zoom <= streetMapZoom.min}
          onPress={() => setOffset(layout.zoom - layout.initial - 1)}
          testID="nearby-street-map-zoom-out"
        />
      </View>
      {layout.device && (
        <AppText variant="small" muted>
          {t(origin?.kind === "address" ? "nearbyStreetMapAddress" : "nearbyStreetMapYou")}
        </AppText>
      )}
      {linkError && <AppText accessibilityRole="alert">{t("nearbyLinkError")}</AppText>}
    </Paper>
  );
}

const styles = StyleSheet.create({
  card: { padding: 8, gap: 4 },
  map: {
    width: "100%",
    alignSelf: "center",
    aspectRatio: streetMapSize.width / streetMapSize.height,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: "#E5EEE9",
  },
  pin: {
    position: "absolute",
    transform: [{ translateX: -13 }, { translateY: -13 }],
    width: 26,
    height: 26,
    borderColor: "#FFFFFF",
    borderWidth: 2,
    borderRadius: 13,
    backgroundColor: "#205642",
    alignItems: "center",
    justifyContent: "center",
  },
  pinText: { color: "#FFFFFF", fontWeight: "700" },
  position: {
    position: "absolute",
    transform: [{ translateX: -9 }, { translateY: -9 }],
    width: 18,
    height: 18,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    borderRadius: 9,
    backgroundColor: "#1666AC",
  },
  address: { backgroundColor: "#A65013" },
  status: {
    position: "absolute",
    left: 8,
    right: 8,
    top: 8,
    padding: 6,
    backgroundColor: "#FFFFFF",
    borderRadius: 6,
  },
  controls: { flexWrap: "nowrap", gap: 6 },
  control: { minWidth: 44, minHeight: 44, paddingHorizontal: 8, paddingVertical: 4 },
  reset: { minWidth: 62, minHeight: 44, paddingHorizontal: 8, paddingVertical: 4 },
});
