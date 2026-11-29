import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readNearbyOriginAddress } from "../device-location";

const { platform, permission, requestPermission, reverse } = vi.hoisted(() => ({
  platform: { OS: "ios" },
  permission: vi.fn<() => Promise<{ granted: boolean; canAskAgain: boolean }>>(),
  requestPermission: vi.fn(),
  reverse: vi.fn(),
}));
vi.mock("react-native", () => ({ Platform: platform }));
vi.mock("expo-location", () => ({
  getForegroundPermissionsAsync: permission,
  requestForegroundPermissionsAsync: requestPermission,
  reverseGeocodeAsync: reverse,
}));

const coordinates = { latitude: 60.24, longitude: 24.92 };

beforeEach(() => {
  platform.OS = "ios";
  permission.mockResolvedValue({ granted: true, canAskAgain: false });
  reverse.mockResolvedValue([{ street: "Example", streetNumber: "8", city: "Town" }]);
});
afterEach(() => vi.resetAllMocks());

describe("native own-address estimate", () => {
  it.each(["ios", "android"])("uses existing foreground permission on %s", async (os) => {
    platform.OS = os;
    expect(await readNearbyOriginAddress(coordinates, new AbortController().signal)).toBe(
      "Example 8, Town",
    );
    expect(reverse).toHaveBeenCalledOnce();
    expect(reverse).toHaveBeenCalledWith(coordinates);
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it("does not prompt or transfer coordinates when the grant was revoked", async () => {
    permission.mockResolvedValue({ granted: false, canAskAgain: true });
    expect(await readNearbyOriginAddress(coordinates, new AbortController().signal)).toBeNull();
    expect(requestPermission).not.toHaveBeenCalled();
    expect(reverse).not.toHaveBeenCalled();
  });

  it("does not transfer on the web or after cancellation", async () => {
    platform.OS = "web";
    expect(await readNearbyOriginAddress(coordinates, new AbortController().signal)).toBeNull();
    platform.OS = "ios";
    const request = new AbortController();
    const result = readNearbyOriginAddress(coordinates, request.signal);
    request.abort();
    expect(await result).toBeNull();
    expect(reverse).not.toHaveBeenCalled();
  });
});
