import type { Coordinates } from "@kierratysappi/domain";

const tileSize = 256;
export const streetMapSize = { width: 512, height: 512 };
export const streetMapZoom = { min: 5, max: 17 };
const mercatorLimit = 85.05112878;
const tileOrigin = "https://tile.openstreetmap.org";
const wrap = (value: number, period: number) => ((value % period) + period) % period;

// Horizontal shift is stored as a fraction of the world, so zoom keeps the same center.
export function panStreetMap(current: number, dx: number, width: number, zoom: number) {
  if (!Number.isFinite(dx) || !Number.isFinite(width) || width <= 0) return current;
  const fraction = Math.max(-1, Math.min(1, dx / width));
  return wrap(current - (fraction * streetMapSize.width) / (tileSize * 2 ** zoom) + 0.5, 1) - 0.5;
}

type Position = { x: number; y: number };
export type StreetTile = {
  url: string;
  left: number;
  top: number;
  width: number;
  height: number;
};

function project({ longitude, latitude }: Coordinates): Position {
  const radians = (Math.max(-mercatorLimit, Math.min(mercatorLimit, latitude)) * Math.PI) / 180;
  return {
    x: (longitude + 180) / 360,
    y: (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2,
  };
}

export function streetMapLayout(
  coordinates: readonly Coordinates[],
  zoomOffset = 0,
  device?: Coordinates,
  horizontalShift = 0,
) {
  if ((!coordinates.length && !device) || coordinates.length > 11) return null;
  const points = coordinates.map(project);
  const user = device ? project(device) : undefined;
  const extent = user ? [...points, user] : points;
  const minX = Math.min(...extent.map(({ x }) => x));
  const maxX = Math.max(...extent.map(({ x }) => x));
  const minY = Math.min(...extent.map(({ y }) => y));
  const maxY = Math.max(...extent.map(({ y }) => y));
  const fit = Math.floor(
    Math.log2(
      Math.min(
        (streetMapSize.width - 112) / ((maxX - minX) * tileSize),
        (streetMapSize.height - 100) / ((maxY - minY) * tileSize),
      ),
    ),
  );
  const initial = Math.min(16, Math.max(streetMapZoom.min, fit));
  const zoom = Math.min(streetMapZoom.max, Math.max(streetMapZoom.min, initial + zoomOffset));
  const count = 2 ** zoom;
  const world = count * tileSize;
  // Snap the viewport origin to whole pixels so neighboring tiles share exact edges.
  const centerX = wrap((minX + maxX) / 2 + horizontalShift, 1) * world;
  const left = Math.round(centerX - streetMapSize.width / 2);
  const top = Math.round(((minY + maxY) * world - streetMapSize.height) / 2);
  const tiles: StreetTile[] = [];
  for (
    let tx = Math.floor(left / tileSize);
    tx <= Math.floor((left + streetMapSize.width - 1) / tileSize);
    tx++
  ) {
    for (
      let ty = Math.floor(top / tileSize);
      ty <= Math.floor((top + streetMapSize.height - 1) / tileSize);
      ty++
    ) {
      if (ty < 0 || ty >= count) continue;
      tiles.push({
        url: `${tileOrigin}/${zoom}/${wrap(tx, count)}/${ty}.png`,
        left: ((tx * tileSize - left) * 100) / streetMapSize.width,
        top: ((ty * tileSize - top) * 100) / streetMapSize.height,
        width: (tileSize * 100) / streetMapSize.width,
        height: (tileSize * 100) / streetMapSize.height,
      });
    }
  }
  const toViewport = ({ x, y }: Position) => {
    const relativeX = x * world - (left + streetMapSize.width / 2);
    const closestX = wrap(relativeX + world / 2, world) - world / 2;
    return {
      x: 50 + (closestX * 100) / streetMapSize.width,
      y: ((y * world - top) * 100) / streetMapSize.height,
    };
  };
  return { zoom, initial, tiles, points: points.map(toViewport), device: user && toViewport(user) };
}
