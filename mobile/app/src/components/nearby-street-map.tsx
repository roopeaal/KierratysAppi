import type { NearbyCollectionPoint } from "@kierratysappi/contracts/collection-points";
import type { Coordinates } from "@kierratysappi/domain";
import { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, Platform, StyleSheet, View, type ViewProps } from "react-native";
import {
  panStreetMap,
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
const isHorizontalDrag = (dx: number, dy: number) =>
  Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.4;

function webPointer(event: object) {
  if (
    "clientX" in event &&
    typeof event.clientX === "number" &&
    "clientY" in event &&
    typeof event.clientY === "number" &&
    "pointerId" in event &&
    typeof event.pointerId === "number"
  ) {
    return { x: event.clientX, y: event.clientY, id: event.pointerId };
  }
}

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
  onGestureActive,
}: {
  results: readonly NearbyCollectionPoint[];
  origin: { kind: "device" | "address"; coordinates: Coordinates } | undefined;
  sideLimit: number;
  onGestureActive: (active: boolean) => void;
}) {
  const { t } = useLanguage();
  const [offset, setOffset] = useState(0);
  const [horizontalShift, setHorizontalShift] = useState(0);
  const [mapPixels, setMapPixels] = useState(0);
  const [dragX, setDragX] = useState(0);
  const nativePanning = useRef(false);
  const webDrag = useRef<{ x: number; y: number; id: number; active: boolean } | null>(null);
  const [linkError, setLinkError] = useState(false);
  // Fit both the public points and the optional device position. The tile service
  // sees the viewport's integer tile indices; exact coordinates stay in the overlay.
  const coordinates = results.map(({ point }) => point.coordinates);
  const layout = streetMapLayout(coordinates, offset, origin?.coordinates, horizontalShift);
  const zoom = layout?.zoom ?? streetMapZoom.min;
  const pan = (direction: -1 | 1) =>
    setHorizontalShift((current) => panStreetMap(current, -direction, 3, zoom));
  useEffect(() => () => onGestureActive(false), [onGestureActive]);
  const responder = useMemo(() => {
    const endGesture = () => {
      nativePanning.current = false;
      setDragX(0);
      onGestureActive(false);
    };
    return PanResponder.create({
      // Claim touches that start on the map before the parent scroll view can move.
      onStartShouldSetPanResponder: () => mapPixels > 0,
      onPanResponderGrant: () => onGestureActive(true),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, { dx, dy, numberActiveTouches }) => {
        if (numberActiveTouches !== 1) return;
        if (isHorizontalDrag(dx, dy)) nativePanning.current = true;
        if (nativePanning.current) setDragX(Math.max(-mapPixels, Math.min(mapPixels, dx)));
      },
      onPanResponderRelease: (_, { dx }) => {
        if (nativePanning.current)
          setHorizontalShift((current) => panStreetMap(current, dx, mapPixels, zoom));
        endGesture();
      },
      onPanResponderTerminate: endGesture,
    });
  }, [mapPixels, onGestureActive, zoom]);
  if (!layout) return null;
  const mapWidth = [styles.mapWidth, { maxWidth: sideLimit }];
  const viewportStyle = {
    ...styles.map,
    ...(Platform.OS === "web" ? { touchAction: "none" as const } : {}),
  };
  const clearWebDrag = () => {
    webDrag.current = null;
    setDragX(0);
  };
  const webInteraction:
    | Pick<
        ViewProps,
        | "tabIndex"
        | "onKeyDown"
        | "onPointerDown"
        | "onPointerMove"
        | "onPointerUp"
        | "onPointerCancel"
        | "onPointerLeave"
      >
    | undefined =
    Platform.OS === "web"
      ? {
          tabIndex: 0 as const,
          onKeyDown: (event) => {
            if (!("key" in event) || (event.key !== "ArrowLeft" && event.key !== "ArrowRight"))
              return;
            event.preventDefault();
            pan(event.key === "ArrowLeft" ? -1 : 1);
          },
          onPointerDown: (event) => {
            const pointer = webPointer(event);
            if (!pointer || webDrag.current || ("button" in event && event.button !== 0)) return;
            webDrag.current = { ...pointer, active: false };
          },
          onPointerMove: (event) => {
            const pointer = webPointer(event);
            const start = webDrag.current;
            if (!start || !pointer || pointer.id !== start.id) return;
            const dx = pointer.x - start.x;
            if (!start.active && isHorizontalDrag(dx, pointer.y - start.y)) {
              start.active = true;
              if (event.currentTarget instanceof HTMLElement)
                event.currentTarget.setPointerCapture(pointer.id);
            }
            if (start.active) setDragX(Math.max(-mapPixels, Math.min(mapPixels, dx)));
          },
          onPointerUp: (event) => {
            const pointer = webPointer(event);
            const start = webDrag.current;
            if (!start || !pointer || pointer.id !== start.id) return;
            if (start.active)
              setHorizontalShift((current) =>
                panStreetMap(current, pointer.x - start.x, mapPixels, zoom),
              );
            clearWebDrag();
          },
          onPointerCancel: clearWebDrag,
          onPointerLeave: () => {
            if (!webDrag.current?.active) clearWebDrag();
          },
        }
      : undefined;

  const mapCard = (
    <Paper style={styles.card} testID="nearby-street-map-card">
      <View
        {...(webInteraction ?? responder.panHandlers)}
        style={[mapWidth, viewportStyle]}
        onLayout={({ nativeEvent }) => setMapPixels(nativeEvent.layout.width)}
        accessible
        accessibilityRole="image"
        accessibilityLabel={t("nearbyStreetMapTitle")}
        accessibilityHint={Platform.OS === "web" ? t("nearbyStreetMapPanHint") : undefined}
        accessibilityActions={[
          { name: "panLeft", label: t("nearbyStreetMapPanLeft") },
          { name: "panRight", label: t("nearbyStreetMapPanRight") },
        ]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === "panLeft") pan(-1);
          if (nativeEvent.actionName === "panRight") pan(1);
        }}
        testID="nearby-street-map-viewport"
      >
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { transform: [{ translateX: dragX }] }]}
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
      </View>
      <View style={[mapWidth, sharedStyles.row, styles.controls]}>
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
          style={styles.control}
          disabled={offset === 0 && horizontalShift === 0}
          onPress={() => {
            setOffset(0);
            setHorizontalShift(0);
          }}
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
  return (
    <View testID="nearby-street-map">
      <View style={styles.creditInset}>
        <View style={mapWidth}>
          <InlineLink
            label="© OpenStreetMap contributors"
            variant="small"
            testID="nearby-street-map-credit"
            onPress={() => {
              setLinkError(false);
              void openExternalUrl(attribution).catch(() => setLinkError(true));
            }}
          />
        </View>
      </View>
      {mapCard}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 8, paddingTop: 0, gap: 4 },
  creditInset: { paddingHorizontal: 9 },
  mapWidth: { width: "100%", alignSelf: "center" },
  map: {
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
  control: {
    flex: 1,
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
});
