import { readFileSync } from "node:fs";
import { publisherPage } from "../../mobile/app/src/features/security/publisher-page.ts";

const config = JSON.parse(
  readFileSync(
    new URL("../../mobile/app/src/features/security/publisher-pages.json", import.meta.url),
    "utf8",
  ),
);
for (const key of ["privacy", "support"]) {
  if (!publisherPage(config[key])) {
    console.error(
      `NO-GO: configure the publisher's verified public HTTPS ${key} page before archiving for submission.`,
    );
    process.exitCode = 1;
  }
}
if (!process.exitCode)
  console.log(
    "Configured: check that both live pages are accessible without login, show the correct publisher and match App Store Connect. No online or legal verification performed.",
  );
