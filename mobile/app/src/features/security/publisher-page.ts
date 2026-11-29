// Publisher-controlled build input only. Never use provider or user input to
// extend the set of destinations. Canonical URLs make the same strings usable
// in App Store Connect and the app without broadening the host allowlist.
export function publisherPage(value: unknown): string | undefined {
  if (
    typeof value !== "string" ||
    !/^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9._~/-]*$/u.test(value) ||
    value.length > 512
  )
    return undefined;
  try {
    const u = new URL(value);
    const labels = u.hostname.split(".");
    if (
      u.href !== value ||
      labels.length < 2 ||
      labels.some((x) => !x || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/u.test(x)) ||
      !/^[a-z]{2,}$/u.test(labels.at(-1) ?? "") ||
      /(?:^|\.)(localhost|local|internal|lan|test|invalid|example|example\.(com|net|org))$/u.test(
        u.hostname,
      )
    )
      return undefined;
    return value;
  } catch {
    return undefined;
  }
}
