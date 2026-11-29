import { describe, expect, it } from "vitest";
import { streetMapLayout } from "../street-map";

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

  it("still plots the real origin when a material filter has no results", () => {
    const originOnly = streetMapLayout([], 0, place);
    expect(originOnly?.points).toEqual([]);
    expect(originOnly?.device?.x).toBeCloseTo(50, 0);
    expect(originOnly?.device?.y).toBeCloseTo(50, 0);
  });
});
