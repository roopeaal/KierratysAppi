const camera = "NSCameraUsageDescription";
const location = "NSLocationWhenInUseUsageDescription";
export const releasePurposeText = {
  fi: {
    [camera]:
      "Kameralla voit lukea viivakoodeja ja tunnistaa esineitä. Kuvat käsitellään laitteellasi.",
    [location]:
      "Sijainti auttaa löytämään lähimmät kierrätyspisteet ja kuntasi lajitteluohjeet. Automaattinen osoitearvio voi välittää sijaintisi laitteen karttapalvelulle.",
  },
  en: {
    [camera]:
      "Use the camera to scan barcodes and identify items. Photos are processed on your device.",
    [location]:
      "Your location helps find nearby recycling points and municipal sorting guidance. Automatic address estimates may share your location with your device’s map service.",
  },
};

const forbidden = [
  "NSLocalNetworkUsageDescription",
  "NSBonjourServices",
  "NSMicrophoneUsageDescription",
  "NSLocationAlwaysUsageDescription",
  "NSLocationAlwaysAndWhenInUseUsageDescription",
  "NSMotionUsageDescription",
];
const safeAtsFlags = new Set([
  "NSAllowsArbitraryLoads",
  "NSAllowsLocalNetworking",
  "NSAllowsArbitraryLoadsInWebContent",
  "NSAllowsArbitraryLoadsForMedia",
]);

const isDictionary = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function purposeProblems(value, label, expected) {
  if (!isDictionary(value)) return [`${label}: expected a plist dictionary`];
  return [
    ...Object.entries(expected).flatMap(([key, text]) =>
      value[key] === text ? [] : [`${label}: missing or stale ${key}`],
    ),
    ...forbidden.flatMap((key) =>
      Object.hasOwn(value, key) ? [`${label}: unexpected ${key}`] : [],
    ),
  ];
}

export function inspectReleasePurposes(plist, fi, en) {
  const problems = [
    ...purposeProblems(plist, "Info.plist", releasePurposeText.fi),
    ...purposeProblems(fi, "fi.lproj/InfoPlist.strings", releasePurposeText.fi),
    ...purposeProblems(en, "en.lproj/InfoPlist.strings", releasePurposeText.en),
  ];
  if (!isDictionary(plist)) return problems;
  if (plist.CFBundleIdentifier !== "fi.roopeaaltonen.kierratysappi")
    problems.push("Info.plist: unexpected bundle identifier");
  if (Object.hasOwn(plist, "UIBackgroundModes")) {
    const modes = plist.UIBackgroundModes;
    if (
      !Array.isArray(modes) ||
      modes.some((mode) => typeof mode !== "string" || mode === "location")
    )
      problems.push("Info.plist: invalid background modes or background location enabled");
  }
  if (Object.hasOwn(plist, "NSAppTransportSecurity")) {
    const ats = plist.NSAppTransportSecurity;
    if (
      !isDictionary(ats) ||
      Object.entries(ats).some(([key, value]) =>
        key === "NSExceptionDomains"
          ? !isDictionary(value) || Object.keys(value).length !== 0
          : !safeAtsFlags.has(key) || value !== false,
      )
    )
      problems.push("Info.plist: unexpected ATS override");
  }
  return problems;
}
