import { describe, expect, it } from "vitest";
import { panStreetMap, streetMapLayout } from "../street-map";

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

  it("pans horizontally in screen units and keeps the new center when zooming", () => {
    const map = streetMapLayout([], 0, place);
    if (!map) throw new Error("Expected a map for the location");
    const shift = panStreetMap(0, 100, 400, map.zoom);
    const panned = streetMapLayout([], 0, place, shift);
    expect(panned?.device?.x).toBeCloseTo(75, 0);
    expect(panned?.device?.y).toBe(map.device?.y);
    expect(streetMapLayout([], 1, place, shift)?.device?.x).toBeCloseTo(100, 0);
    expect(panStreetMap(shift, -100, 400, map.zoom)).toBe(0);
    expect(panStreetMap(shift, 10, 0, map.zoom)).toBe(shift);
  });

  it("wraps tiles and markers across the antimeridian", () => {
    const coordinates = { longitude: 180, latitude: 0 };
    const map = streetMapLayout([], 0, coordinates);
    if (!map) throw new Error("Expected a map at the antimeridian");
    const shift = panStreetMap(0, -100, 400, map.zoom);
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
