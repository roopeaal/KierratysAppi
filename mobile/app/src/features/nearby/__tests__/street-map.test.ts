import { describe, expect, it } from "vitest";
import { noStreetMapShift, panStreetMap, streetMapLayout } from "../street-map";

const place = { latitude: 60.24, longitude: 24.92 };
const points = [
  { latitude: 60.243, longitude: 24.922 },
  { latitude: 60.2365, longitude: 24.915 },
];

describe("street map layout", () => {
  it("fits public points and a fresh device fix north-up without putting coordinates in URLs", () => {
    const map = streetMapLayout(points, 0, place);
    expect(map?.points[0].y).toBeLessThan(map?.device?.y ?? 0);
    expect(map?.points[1].x).toBeLessThan(map?.device?.x ?? 0);
    expect(map?.device?.x).toBeGreaterThan(0);
    expect(map?.device?.x).toBeLessThan(100);
    expect(map?.tiles.length).toBeGreaterThan(0);
    expect(map?.tiles.length).toBeLessThanOrEqual(12);
    expect(
      map?.tiles.every(({ url }) =>
        /^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/u.test(url),
      ),
    ).toBe(true);
  });

  it("limits zoom and requests only tiles intersecting the viewport", () => {
    const distant = [...points, { latitude: 65, longitude: 27 }];
    expect(streetMapLayout(distant, -30)?.zoom).toBe(5);
    const map = streetMapLayout(points, 30);
    expect(map?.zoom).toBe(17);
    expect(
      map?.tiles.every(
        (t) => t.left < 100 && t.left + t.width > 0 && t.top < 100 && t.top + t.height > 0,
      ),
    ).toBe(true);
  });

  it("never invents a device marker without a GPS result", () => {
    expect(streetMapLayout(points)?.device).toBeUndefined();
    expect(streetMapLayout([])).toBeNull();
  });

  it("pans on both axes and keeps the new center when zooming", () => {
    const map = streetMapLayout([], 0, place);
    if (!map) throw new Error("Expected a map for the location");
    const pan = (current: { x: number; y: number }, x: number, y: number, width = 400) =>
      panStreetMap(current, { x, y }, width, map.zoom, map.fitCenterY);
    const shift = pan(noStreetMapShift, 100, -50);
    const panned = streetMapLayout([], 0, place, shift);
    expect(panned?.device?.x).toBeCloseTo(75, 0);
    expect(panned?.device?.y).toBeCloseTo(37.5, 0);
    expect(streetMapLayout([], 1, place, shift)?.device?.x).toBeCloseTo(100, 0);
    expect(streetMapLayout([], 1, place, shift)?.device?.y).toBeCloseTo(25, 0);
    expect(pan(shift, -100, 50)).toEqual(noStreetMapShift);
    expect(pan(shift, 10, 0, 0)).toBe(shift);
  });

  it("clamps vertical panning at both edges without requesting out-of-range tiles", () => {
    for (const [latitude, dy] of [
      [85, 512],
      [-85, -512],
    ] as const) {
      const pole = { latitude, longitude: 24 };
      const map = streetMapLayout([], -30, pole);
      if (!map) throw new Error("Expected a polar map");
      const shift = panStreetMap(noStreetMapShift, { x: 0, y: dy }, 512, map.zoom, map.fitCenterY);
      const panned = streetMapLayout([], -30, pole, shift);
      const edge = dy > 0 ? 0 : 31;
      expect(panned?.tiles.some(({ url }) => url.endsWith(`/${edge}.png`))).toBe(true);
      expect(panned?.tiles.every(({ url }) => /\/(?:[0-9]|[12]\d|3[01])\.png$/u.test(url))).toBe(
        true,
      );
      expect(panStreetMap(shift, { x: 0, y: dy }, 512, map.zoom, map.fitCenterY)).toEqual(shift);
    }
  });

  it("wraps tiles and markers across the antimeridian", () => {
    const coordinates = { longitude: 180, latitude: 0 };
    const map = streetMapLayout([], 0, coordinates);
    if (!map) throw new Error("Expected a map at the antimeridian");
    const shift = panStreetMap(noStreetMapShift, { x: -100, y: 0 }, 400, map.zoom, map.fitCenterY);
    const panned = streetMapLayout([], 0, coordinates, shift);
    expect(panned?.device?.x).toBeCloseTo(25, 0);
    expect(panned?.tiles.some(({ url }) => url.includes("/65535/"))).toBe(true);
    expect(panned?.tiles.some(({ url }) => url.includes("/0/"))).toBe(true);
  });

  it("still plots the real origin when a material filter has no results", () => {
    const originOnly = streetMapLayout([], 0, place);
    expect(originOnly?.points).toEqual([]);
    expect(originOnly?.device?.x).toBeCloseTo(50, 0);
    expect(originOnly?.device?.y).toBeCloseTo(50, 0);
  });
});
