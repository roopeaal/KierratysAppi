// Actual exported application. Synthetic API fixture is isolated to this QA only.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { isContainedPath } from "../lib/contained-path.mjs";

const root = fs.realpathSync(process.cwd());
const work = path.join(root, "work");
fs.mkdirSync(work, { recursive: true });
assert.equal(fs.realpathSync(work), work);
const standalone = !process.argv[2];
const run = standalone
  ? fs.mkdtempSync(path.join(work, "assessment-browser-"))
  : path.resolve(root, process.argv[2]);
const barcodeOnly = process.argv.includes("--barcode-only");
assert(isContainedPath(work, run) && fs.realpathSync(run) === run);
const require = createRequire(import.meta.url),
  { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH ?? "@playwright/test");
const out =
  standalone || process.argv.includes("--reuse-export")
    ? path.join(run, "export")
    : fs.realpathSync("mobile/app/dist");
if (!standalone) assert.equal(fs.realpathSync(out), out);
if (standalone) {
  console.log(`Browser evidence: ${run}`);
  const mobile = path.join(root, "mobile/app");
  execFileSync(
    process.execPath,
    [
      path.join(mobile, "node_modules/expo/bin/cli"),
      "export",
      "--max-workers",
      "1",
      "--platform",
      "web",
      "--output-dir",
      out,
    ],
    {
      cwd: mobile,
      stdio: "inherit",
      env: {
        ...process.env,
        EXPO_NO_DOTENV: "1",
        EXPO_PUBLIC_APP_ENV: "development",
        EXPO_PUBLIC_API_BASE_URL: "",
        EXPO_PUBLIC_SIGLIP_BASE_URL: "http://127.0.0.1:3004",
      },
    },
  );
}
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
  let file = path.resolve(out, `.${pathname === "/" ? "/index" : pathname}`);
  if (!path.extname(file)) file += ".html";
  if (
    !isContainedPath(out, file) ||
    !fs.existsSync(file) ||
    !fs.lstatSync(file).isFile() ||
    fs.realpathSync(file) !== file
  ) {
    res.statusCode = 404;
    return res.end();
  }
  const mime = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript",
    ".json": "application/json",
    ".css": "text/css",
    ".png": "image/png",
    ".ttf": "font/ttf",
    ".woff2": "font/woff2",
    ".wav": "audio/wav",
  };
  res.setHeader("Content-Type", mime[path.extname(file)] ?? "application/octet-stream");
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({
  ...(process.env.BROWSER_EXECUTABLE_PATH
    ? { executablePath: process.env.BROWSER_EXECUTABLE_PATH }
    : { channel: "chrome" }),
  headless: true,
});
const evidence = [],
  errors = [];
try {
  for (const [language, colorScheme, width] of [
    ["fi", "light", 390],
    ["en", "light", 390],
    ["fi", "dark", 320],
    ["en", "dark", 320],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height: 844 },
      colorScheme,
      reducedMotion: "reduce",
    });
    await context.addInitScript((language) => {
      if (!localStorage.getItem("@kierratysappi/language/v1"))
        localStorage.setItem("@kierratysappi/language/v1", language);
    }, language);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    let fixture = false,
      remoteRequests = 0,
      tileRequests = 0;
    await context.route("**/*", async (route) => {
      if (route.request().url().startsWith(base)) return route.continue();
      if (/^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/u.test(route.request().url())) {
        tileRequests++;
        assert.equal(route.request().resourceType(), "image");
        assert.equal(await route.request().headerValue("referer"), `${base}/`);
        return route.fulfill({
          status: 200,
          contentType: "image/png",
          headers: { "Cache-Control": "no-store" },
          body: Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRSsAAAAASUVORK5CYII=",
            "base64",
          ),
        });
      }
      remoteRequests++;
      if (
        route
          .request()
          .url()
          .startsWith("https://world.openfoodfacts.org/api/v3/product/2000000000008?")
      ) {
        return route.fulfill({ status: 404, body: "" });
      }
      if (
        fixture &&
        route.request().url().includes("world.openfoodfacts.org/api/v3/product/6410405196811")
      ) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            product: {
              code: "6410405196811",
              product_name_en: "QA synthetic identity",
              product_name_fi: "QA synteettinen tuote",
              ...(fixture === "packaging"
                ? {
                    packagings: [
                      { shape: { id: "en:film" }, material: { id: "en:pp-5-polypropylene" } },
                    ],
                  }
                : {}),
            },
          }),
        });
      }
      return route.abort();
    });
    const get = (id) => page.getByTestId(id);
    async function recordUnknownMaterial(expected) {
      await get("recycle-mark-action").click();
      assert.equal(await get("recycle-confirm-action").isEnabled(), false);
      await get("recycle-material-metal").click();
      await get("recycle-confirm-action").click();
      await page.waitForFunction(
        (expected) =>
          JSON.parse(localStorage.getItem("@kierratysappi/recycling-overview/v1") ?? "null")?.recent
            .length === expected,
        expected,
      );
    }
    async function inspect(stage) {
      await page.evaluate(() => document.fonts.ready);
      const issues = await page.evaluate(() => {
        const found = [];
        if (document.documentElement.scrollWidth > innerWidth + 1) found.push("page-overflow");
        document
          .querySelectorAll(
            '[role="button"],[role="link"],[role="tab"],[role="radio"],[role="switch"]',
          )
          .forEach((el) => {
            if (el.closest('[aria-hidden="true"]')) return;
            const r = el.getBoundingClientRect();
            if (!r.width || !r.height) return;
            if (r.width < 43.9 || r.height < 43.9)
              found.push(`small:${el.getAttribute("aria-label")}`);
            if (r.left < -1 || r.right > innerWidth + 1) found.push("control-overflow");
          });
        return found;
      });
      assert.deepEqual(issues, [], `${language}/${colorScheme}/${stage}`);
      await page.screenshot({
        path: path.join(run, `${language}-${colorScheme}-${stage}.png`),
        fullPage: true,
      });
      evidence.push({ language, colorScheme, width, stage, layout: true });
    }
    if (!barcodeOnly) {
      for (const [route, marker] of [
        ["/", "home-screen"],
        ["/identify", "identify-screen"],
        ["/settings", "settings-screen"],
        ["/manual", "manual-entry-screen"],
        ["/scan", "scanner-permission-screen"],
        ["/local-photo", "network-photo-screen"],
        ["/guide", "guide-screen"],
        ["/nearby", "nearby-screen"],
        ["/overview", "overview-screen"],
        ["/result", "result-empty-screen"],
        ["/component", null],
        ["/material-code", null],
        ["/history", null],
        ["/legal", null],
        ["/feedback", null],
        ["/photo", null],
      ]) {
        await page.goto(base + route);
        if (marker) await get(marker).waitFor();
        else await page.getByRole("heading").first().waitFor();
        assert.equal(await page.evaluate(() => document.documentElement.lang), language);
        if (["/identify", "/settings", "/guide", "/nearby", "/overview"].includes(route)) {
          const title = page.getByRole("heading").first();
          assert.equal(
            await title.evaluate((element) => getComputedStyle(element).fontSize),
            "26px",
          );
        }
        if (route === "/identify") {
          const scan = await get("identify-scan-action").boundingBox();
          assert.ok(scan && scan.height >= 44);
          const detail = get("identify-material-code-action").getByText(/05 PP/u);
          assert.equal(
            await detail.evaluate((element) => getComputedStyle(element).fontSize),
            "14px",
          );
        }
        if (route === "/legal") {
          const licences = page.getByRole("button", {
            name: language === "fi" ? "Kirjasinten lisenssit" : "Font licences",
          });
          await licences.click();
          await page.getByText(/Copyright © 2017 IBM Corp/).waitFor();
          assert.equal(await licences.getAttribute("aria-expanded"), "true");
          await licences.click();
          assert.equal(await licences.getAttribute("aria-expanded"), "false");
        }
        await inspect(route === "/" ? "home" : route.slice(1));
      }
      // Exercise the actual web controls; native Alert.alert is a no-op on web.
      for (const [route, button] of [
        ["/manual", "manual-close-action"],
        ["/scan", "scanner-close-action"],
      ]) {
        await page.goto(base + route);
        await get(button).click();
        await get("identify-screen").waitFor();
      }
      await page.goto(base + "/history");
      await page.evaluate(() => {
        localStorage.setItem("@kierratysappi/history-enabled/v1", "true");
        localStorage.setItem(
          "@kierratysappi/history/v1",
          JSON.stringify([
            {
              gtin: "6415600502078",
              productName: "QA-pakkaus",
              resultStatus: "resolved",
              scannedAt: "2026-11-26T10:00:00Z",
            },
          ]),
        );
      });
      await page.reload();
      const clearHistory = page.getByRole("button", {
        name: language === "fi" ? "Tyhjennä historia" : "Clear history",
        exact: true,
      });
      await clearHistory.click();
      await page
        .getByRole("button", { name: language === "fi" ? "Peruuta" : "Cancel", exact: true })
        .click();
      await page.getByText("QA-pakkaus", { exact: true }).waitFor();
      await clearHistory.click();
      await get("history-confirm-clear").click();
      await page.waitForFunction(() => localStorage.getItem("@kierratysappi/history/v1") === null);
      await page.goto(base + "/feedback?gtin=6415600502078");
      const category = language === "fi" ? "Väärä tuote" : "Wrong product";
      await page.getByRole("radio", { name: category }).click();
      await page.getByRole("textbox").fill("QA note");
      await page
        .getByRole("button", {
          name: language === "fi" ? "Tallenna luonnos laitteelle" : "Save draft on device",
        })
        .click();
      await page
        .getByText(language === "fi" ? "Luonnos tallennettu" : "Draft saved", { exact: true })
        .waitFor();
      await page.reload();
      await page
        .getByRole("button", {
          name: language === "fi" ? "Avaa aiempi luonnos" : "Open a saved draft",
        })
        .click();
      await page.getByRole("button", { name: category, exact: true }).click();
      assert.equal(await page.getByRole("textbox").inputValue(), "QA note");
      await page.goto(base + "/nearby");
      const beforeAddress = remoteRequests;
      await get("nearby-location-toggle").click();
      await get("nearby-location-input").fill("Betonitie 5, Helsinki");
      await get("nearby-location-submit").click();
      await get("nearby-point-0").waitFor();
      assert.equal(await get("nearby-origin-address").innerText(), "Betonitie 5, Helsinki");
      assert.match(
        await get("nearby-origin-time").innerText(),
        language === "fi" ? /Osoite haettu:.*\d/u : /Address searched:.*\d/u,
      );
      assert.equal(remoteRequests, beforeAddress);
      evidence.push({
        language,
        colorScheme,
        width,
        stage: "history-cancel-delete, reopen-draft, offline-address",
        layout: false,
      });
      // Camera's manual entry must share the expanded barcode lookup as well.
      await page.goto(base + "/local-photo");
      const beforeCameraLookup = remoteRequests;
      await get("offline-product-manual-input").fill("6408430030309");
      await get("offline-product-manual-submit").click();
      await get("community-packaging-partial").waitFor();
      assert.match(await get("product-result-screen").innerText(), /Oivariini/);
      assert.equal(await get("sorting-result-resolved").count(), 1);
      assert.match(
        await get("sorting-result-resolved").innerText(),
        language === "fi" ? /Muovipakkausten keräys/ : /Plastic packaging collection/,
      );
      assert.equal(remoteRequests, beforeCameraLookup);
      await inspect("camera-shared-barcode");
      // A known identity with no packaging still offers a manual recording, not a guessed bin.
      await page.goto(base + "/local-photo");
      await get("offline-product-manual-input").fill("0643435694897");
      await get("offline-product-manual-submit").click();
      await get("packaging-missing-result").waitFor();
      assert.equal(await get("sorting-result-resolved").count(), 0);
      await recordUnknownMaterial(1);
      await page.goto(`${base}/guide`);
      await get("guide-browse-toggle").click();
      await get("guide-browse-region-note").waitFor();
      assert.equal(await get("guide-browse-category-181").count(), 0);
      assert.equal(await get("source-guide-result").count(), 0);
      // A source-backed HSY query must require a matching municipality, not guess.
      await page.goto(
        base +
          "/guide?query=" +
          encodeURIComponent(language === "fi" ? "Paistinpannu, kasari" : "Frying pan, saucepan"),
      );
      await get("sorting-region-manual").click();
      await get("sorting-region-input").fill("Vantaa");
      await get("sorting-region-092").click();
      await get("source-guide-result").waitFor();
      assert.match(
        await get("source-guide-title").innerText(),
        language === "fi" ? /Paistinpannu/ : /Frying pan/,
      );
      await page.waitForFunction(() => {
        const r = document
          .querySelector('[data-testid="source-guide-title"]')
          ?.getBoundingClientRect();
        return r && r.top >= 0 && r.bottom < innerHeight - 160;
      });
      await inspect("hsy-offline-source");
      await recordUnknownMaterial(2);
      await page.goto(`${base}/guide`);
      const beforeBrowse = remoteRequests;
      const browse = get("guide-category-browser");
      await browse.getByTestId("guide-browse-toggle").click();
      await browse.getByTestId("sorting-region-manual").click();
      await browse.getByTestId("sorting-region-input").fill("Vantaa");
      await browse.getByTestId("sorting-region-092").click();
      const bio = browse.getByTestId("guide-browse-category-181");
      await bio.click();
      const items = browse.locator('[data-testid^="guide-browse-item-"]');
      assert.equal(await items.count(), 12);
      await browse.getByTestId("guide-browse-more").click();
      assert.equal(await items.count(), 24);
      const firstItem = await items.first().innerText();
      await items.first().click();
      assert.equal(await browse.getByTestId("source-guide-title").innerText(), firstItem);
      assert.match(await browse.getByTestId("source-guide-result").innerText(), /FI-HSY/u);
      await inspect("hsy-category-browse");
      await browse.getByTestId("guide-browse-back").click();
      assert.equal(await items.count(), 24);
      await browse.getByTestId("guide-browse-back").click();
      await bio.waitFor();
      await browse.getByTestId("sorting-region-manual").click();
      await browse.getByTestId("sorting-region-input").fill("Turku");
      await browse.getByTestId("sorting-region-853").click();
      await browse.getByTestId("guide-browse-region-note").waitFor();
      assert.equal(await bio.count(), 0);
      assert.equal(await browse.getByTestId("source-guide-result").count(), 0);
      assert.equal(remoteRequests, beforeBrowse);
      await page.goto(base + "/guide?material=plastic");
      const general = get("guide-section-plastic");
      await general.getByText(/fi-rinki-/).waitFor();
      assert.match(
        await general.innerText(),
        language === "fi" ? /vaarallisen aineen/ : /hazardous residue/,
      );
      await general.getByRole("link", { name: /RINKI/ }).waitFor();
      await get("recycle-mark-action").click();
      assert.equal(
        await get("recycle-material-plastic").count(),
        0,
        "Explicit general material needs no second picker",
      );
      await get("recycle-confirm-action").click();
      await page.waitForFunction(
        () =>
          JSON.parse(localStorage.getItem("@kierratysappi/recycling-overview/v1") ?? "null")?.counts
            .plastic === 1,
      );
      await page.goto(
        base +
          "/guide?query=" +
          encodeURIComponent(language === "fi" ? "Paistinpannu, kasari" : "Frying pan, saucepan"),
      );
      await page.reload();
      // Region intentionally transient across full relaunch; language is not.
      await get("sorting-region-manual").waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.lang), language);
      await get("sorting-region-manual").click();
      await get("sorting-region-input").fill("Turku");
      await get("sorting-region-853").click();
      await get("guide-search-empty").waitFor();
      assert.match(await get("guide-search-count").innerText(), /\b0\b/);
      assert.match(await get("guide-search-empty").innerText(), /HSY/);
      assert.equal(await get("source-guide-result").count(), 0);
    }
    await page.goto(base + "/");
    await get("home-identify-action").click();
    const codeMark = get("identify-material-code-mark");
    await codeMark.getByText("05", { exact: true }).waitFor();
    await codeMark.getByText("PP", { exact: true }).waitFor();
    await codeMark.locator("img").evaluate((image) => image.decode());
    assert.equal(await codeMark.evaluate((mark) => !!mark.closest('[aria-hidden="true"]')), true);
    await get("identify-material-code-action").click();
    const materialCode = page.getByPlaceholder("05 PP");
    await materialCode.fill("05 PP");
    await page
      .getByRole("button", { name: language === "fi" ? "Tarkista koodi" : "Check code" })
      .click();
    await get("material-code-result").getByText("PP 5", { exact: true }).first().waitFor();
    await page.goBack();
    await get("identify-scan-action").click();
    await get("scanner-permission-manual-action").click();
    await get("manual-gtin-input").fill("123");
    await get("manual-submit-action").click();
    assert.equal(await get("manual-entry-screen").count(), 1);
    const before = remoteRequests;
    // All external requests are aborted; keep the loopback server available for
    // web-only lazy chunks. Native assets are packaged, unlike this web host.
    await get("manual-gtin-input").fill("6415600502078");
    await get("manual-submit-action").click();
    await get("sorting-result-resolved").waitFor();
    assert.match(await get("product-result-screen").innerText(), /Coca-Cola Zero Sugar/);
    await get("product-result-screen")
      .getByText(language === "fi" ? "Muovipullo" : "Plastic bottle", { exact: true })
      .waitFor();
    assert.match(
      await get("sorting-result-resolved").innerText(),
      language === "fi" ? /Kaupan palautusautomaatti/ : /Retail return point/,
    );
    await get("product-result-screen").getByRole("link", { name: "S-kaupat" }).waitFor();
    assert.equal(remoteRequests, before, "reviewed packaging must not make network requests");
    await inspect("reviewed-deposit-offline");
    for (const [code, expected] of [
      ["6412000034840", ["plastic", "plastic", "carton"]],
      ["6408430002016", ["plastic"]],
      ["6408430310708", ["plastic", "plastic", "metal"]],
      ["6412000030149", ["metal", "carton"]],
      ["6412000030507", ["metal", "carton"]],
    ]) {
      const labels =
        language === "fi"
          ? {
              plastic: "Muovipakkausten keräys",
              carton: "Kartonkipakkausten keräys",
              metal: "Metallinkeräys",
            }
          : {
              plastic: "Plastic packaging collection",
              carton: "Carton packaging collection",
              metal: "Metal collection",
            };
      const beforeReviewed = remoteRequests;
      await page.goto(base + "/manual");
      await get("manual-gtin-input").fill(code);
      await get("manual-submit-action").click();
      const parts = get("sorting-result-resolved");
      await parts.first().waitFor();
      assert.equal(await parts.count(), expected.length);
      for (const [index, material] of expected.entries()) {
        assert.match(await parts.nth(index).innerText(), new RegExp(labels[material], "u"));
      }
      assert.match(
        await get("reviewed-packaging-partial").innerText(),
        language === "fi" ? /vain tässä/u : /only the parts/u,
      );
      await get("product-result-screen")
        .getByRole("link", { name: "Open Food Facts contributors" })
        .waitFor();
      assert.equal(remoteRequests, beforeReviewed, "reviewed parts resolve without a provider");
      assert.equal(await get("different-part-routes").count(), Number(new Set(expected).size > 1));
      if (code === "6408430310708") {
        const summary = await get("different-part-routes").innerText();
        for (const [part, bin] of [
          [language === "fi" ? "Muovirasia" : "Plastic tub", labels.plastic],
          [language === "fi" ? "Muovikansi" : "Plastic lid", labels.plastic],
          [language === "fi" ? "Alumiinifolio" : "Aluminium foil", labels.metal],
        ])
          assert.ok(summary.includes(`${part}: ${bin}`));
        await get("product-result-screen")
          .getByText(language === "fi" ? "Alumiinifolio" : "Aluminium foil", { exact: true })
          .waitFor();
      }
      await inspect(`reviewed-pack-${code}`);
      if (code === "6408430002016") {
        await get("result-manual-component-action").click();
        const show = page.getByRole("button", {
          name: language === "fi" ? "Näytä ohje" : "Show guidance",
          exact: true,
        });
        await show.waitFor();
        assert.equal(await show.isEnabled(), false);
        await page
          .getByRole("radio", { name: language === "fi" ? "Metalli" : "Metal", exact: true })
          .click();
        await show.click();
        await get("sorting-result-resolved").getByText(labels.metal, { exact: true }).waitFor();
        assert.equal(remoteRequests, beforeReviewed, "the user's material choice stays local");
      }
    }
    for (const [code, resolved, unknown] of [
      ["3046920029759", 2, 0],
      ["6408430342099", 2, 1],
      ["3267031070731", 0, 2],
      ["3800500043333", 2, 0],
      ["40891804", 1, 0],
    ]) {
      const beforeCommunity = remoteRequests;
      await page.goto(base + "/manual");
      await get("manual-gtin-input").fill(code);
      await get("manual-submit-action").click();
      const notice = get("community-packaging-partial");
      await notice.waitFor();
      assert.match(
        await notice.innerText(),
        language === "fi"
          ? /Yhteisön|yhteisön.*ei.*varmennettu/u
          : /community-contributed and unverified/u,
      );
      assert.equal(await get("reviewed-packaging-partial").count(), 0);
      assert.equal(await get("sorting-result-resolved").count(), resolved);
      assert.equal(await get("sorting-result-unknown").count(), unknown);
      if (unknown) await get("result-manual-component-action").waitFor();
      await get("product-result-screen")
        .getByRole("link", { name: "Open Food Facts contributors" })
        .waitFor();
      assert.equal(remoteRequests, beforeCommunity, "bundled data makes no provider request");
      await inspect(`community-pack-${code}`);
    }
    const beforeSearch = remoteRequests;
    await page.goto(base + "/");
    await get("home-search-input").fill("Oivariini Herkku");
    await get("home-search-submit").click();
    const oivariini = get("guide-product-6408430310708");
    await oivariini.waitFor();
    assert.equal(await get("product-result-screen").count(), 0);
    await inspect("product-name-selection");
    await oivariini.click();
    await get("reviewed-packaging-partial").waitFor();
    assert.equal(await get("sorting-result-resolved").count(), 3);
    await get("product-result-screen")
      .getByText(language === "fi" ? "Alumiinifolio" : "Aluminium foil", { exact: true })
      .waitFor();

    await page.goto(base + "/local-photo");
    await get("recognition-product-search").click();
    await get("guide-search-input").fill("3800500043333");
    await get("guide-product-3800500043333").click();
    await get("community-packaging-partial").waitFor();
    assert.equal(await get("sorting-result-resolved").count(), 2);
    assert.equal(
      remoteRequests,
      beforeSearch,
      "product search paths must not make external requests",
    );
    await inspect("recognition-product-guide-offline");

    await page.goto(base + "/manual");
    await get("manual-gtin-input").fill("2000000000008");
    await get("manual-submit-action").click();
    await get("result-not-found-screen").waitFor();
    assert.equal(await get("sorting-result-resolved").count(), 0);
    await get("result-secondary-action").click();
    await get("guide-screen").waitFor();
    await inspect("unrecognized-code-manual-guide");
    await page.goto(base + "/manual");
    await get("manual-gtin-input").fill("0643435694897");
    await get("manual-submit-action").click();
    await get("packaging-missing-result").waitFor();
    assert.match(await get("product-result-screen").innerText(), /Pavé gourmand/);
    await inspect("bundled-barcode-offline");
    for (const [raw, label] of [
      ["6412000030026", language === "fi" ? "Maksalaatikko" : "Liver casserole"],
      ["6412000030576", "Lasagne"],
    ]) {
      await page.goto(base + "/manual");
      await get("manual-gtin-input").fill(raw);
      await get("manual-submit-action").click();
      await get("packaging-missing-result").waitFor();
      assert.ok((await get("product-result-screen").innerText()).includes(label));
      assert.equal(await get("sorting-result-resolved").count(), 0);
    }
    await page.goto(base + "/manual");
    fixture = "identity";
    await get("manual-gtin-input").fill("6410405196811");
    await get("manual-submit-action").click();
    await get("packaging-missing-result").waitFor();
    assert.match(
      await get("product-result-screen").innerText(),
      /QA (synthetic identity|synteettinen tuote)/,
    );
    await page.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("@kierratysappi/offline-lookup-cache/v1") ?? "[]").length >
        0,
    );
    fixture = false;
    await page.goto(base + "/manual");
    await get("manual-gtin-input").fill("6410405196811");
    await get("manual-submit-action").click();
    await get("packaging-missing-result").waitFor();
    await inspect("cached-fixture-offline");
    fixture = "packaging";
    await page.goto(base + "/manual");
    await get("manual-gtin-input").fill("6410405196811");
    await get("manual-submit-action").click();
    await get("sorting-result-resolved").waitFor();
    await inspect("cached-identity-upgraded");
    await page.waitForFunction(() =>
      JSON.parse(localStorage.getItem("@kierratysappi/offline-lookup-cache/v1") ?? "[]").some(
        (e) => e.result.status === "resolved",
      ),
    );
    fixture = false;
    await page.goto(base + "/manual");
    await get("manual-gtin-input").fill("6410405196811");
    await get("manual-submit-action").click();
    await get("sorting-result-resolved").waitFor();
    await inspect("cached-packaging-offline");
    if (barcodeOnly) {
      await context.close();
      console.log(
        `PASS ${language}/${colorScheme}: offline deposit, unknown code → manual guide, identity upgrade fixture, saved guidance`,
      );
      continue;
    }
    await page.goto(base + "/overview");
    await get("overview-material-metal").click();
    await get("overview-quantity-input").fill("2");
    await get("overview-add-action").click();
    await page.waitForFunction(
      () => document.querySelector('[data-testid="overview-total"]')?.textContent === "5",
    );
    await inspect("overview-saved");
    await page.goto(base + "/settings");
    const next = language === "fi" ? "en" : "fi";
    await get(`settings-language-${next}`).click();
    await page.waitForFunction(
      (next) => localStorage.getItem("@kierratysappi/language/v1") === next,
      next,
    );
    await page.reload();
    await get("settings-screen").waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.lang), next);
    await page.goto(base + "/legal");
    const addressPrivacy = get("privacy-address-local");
    await addressPrivacy.waitFor();
    assert.match(
      await addressPrivacy.innerText(),
      next === "fi"
        ? /Selain hakee vain mukana olevasta pisteluettelosta/
        : /only searches the directory on this device/,
    );
    assert.equal(await get("privacy-address-estimate").count(), 0);
    assert.match(
      await get("privacy-photo-processing").innerText(),
      next === "fi" ? /vain, jos hyväksyt/ : /only if you confirm/,
    );
    await get("privacy-delete-action").click();
    await get("privacy-delete-confirm-action").click();
    await get("privacy-delete-confirm-panel").waitFor({ state: "detached" });
    await page.waitForFunction(
      (next) => localStorage.getItem("@kierratysappi/language/v1") === next,
      next,
    );
    assert.equal(
      await page.evaluate(() => localStorage.getItem("@kierratysappi/offline-lookup-cache/v1")),
      null,
    );
    await page.reload();
    await get("privacy-delete-action").waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.lang), next);
    const remote = next === "fi" ? "Kaukosäädin" : "Remote control";
    const collection = next === "fi" ? /SER/ : /WEEE/;
    await page.goto(`${base}/guide?query=${encodeURIComponent(remote)}`);
    const object = get("object-sorting-flow");
    await object.waitFor();
    assert.match(await object.getByTestId("object-sorting-heading").innerText(), collection);
    assert.match(await object.getByTestId("object-sorting-source").first().innerText(), /SER/);
    await object.getByTestId("recycle-mark-action").click();
    const confirm = object.getByTestId("recycle-confirm-panel");
    await confirm.waitFor();
    assert.match(await confirm.innerText(), collection);
    assert.equal(await confirm.getByRole("radiogroup").count(), 0);
    await confirm.getByTestId("recycle-confirm-cancel").click();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("@kierratysappi/recycling-overview/v1")),
      null,
    );
    await object.getByTestId("recycle-mark-action").click();
    const save = confirm.getByTestId("recycle-confirm-action");
    assert.equal(await save.isEnabled(), true);
    await save.click();
    await object.getByTestId("recycle-saved").waitFor();
    const recorded = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("@kierratysappi/recycling-overview/v1") ?? "null"),
    );
    assert.equal(recorded.counts.other, 1);
    assert.equal(recorded.recent.length, 1);
    assert.equal(recorded.recent[0].label, remote);
    await page.goto(`${base}/overview`);
    await page.waitForFunction(
      () => document.querySelector('[data-testid="overview-total"]')?.textContent === "1",
    );
    await get("overview-recent-entry").getByText(remote, { exact: true }).waitFor();
    await context.grantPermissions(["geolocation"], { origin: base });
    await context.setGeolocation({ latitude: 60.24, longitude: 24.92, accuracy: 20 });
    tileRequests = 0;
    await page.addInitScript(() => {
      window.qaSettingsLocationReads = 0;
      const watch = navigator.geolocation.watchPosition.bind(navigator.geolocation);
      navigator.geolocation.watchPosition = (...args) => {
        window.qaSettingsLocationReads++;
        return watch(...args);
      };
    });
    await page.goto(`${base}/settings`);
    const enableLocation = get("settings-location-on");
    const disableLocation = get("settings-location-off");
    await enableLocation.waitFor();
    assert.equal(await page.evaluate(() => window.qaSettingsLocationReads), 0);
    await enableLocation.click();
    await disableLocation.waitFor();
    assert.ok((await page.evaluate(() => window.qaSettingsLocationReads)) > 0);
    assert.equal(
      await page.evaluate(() => localStorage.getItem("@kierratysappi/automatic-location/v1")),
      "true",
    );
    await get("tab-nearby").click();
    await get("nearby-point-0").waitFor();
    await get("nearby-street-map-device").waitFor();
    const map = get("nearby-street-map");
    const mapViewport = get("nearby-street-map-viewport");
    await get("nearby-street-map-status").waitFor({ state: "hidden" });
    assert.ok(tileRequests > 0 && tileRequests <= 12);
    assert.equal(await get("nearby-street-map-toggle").count(), 0);
    assert.equal(await mapViewport.getByTestId("nearby-street-map-credit").count(), 0);
    const credit = map.getByTestId("nearby-street-map-credit");
    await credit.waitFor();
    const dimensions = await mapViewport.boundingBox();
    assert.ok(dimensions && Math.abs(dimensions.width - dimensions.height) <= 1);
    await page.setViewportSize({ width, height: 667 });
    await page.evaluate(() => {
      for (const element of document.querySelectorAll(
        '[data-testid="nearby-screen"], [data-testid="nearby-screen"] *',
      ))
        if (element.scrollTop) element.scrollTop = 0;
      window.scrollTo(0, 0);
    });
    await page.waitForFunction(() => {
      const filters = document
        .querySelector('[data-testid="nearby-filter-section"]')
        ?.getBoundingClientRect();
      const map = document
        .querySelector('[data-testid="nearby-street-map-viewport"]')
        ?.getBoundingClientRect();
      const tabs = document
        .querySelector('[data-testid="bottom-navigation"]')
        ?.getBoundingClientRect();
      return !!(
        filters &&
        map &&
        tabs &&
        filters.top >= 0 &&
        filters.bottom <= map.top &&
        map.bottom <= tabs.top + 1
      );
    });
    const ahead = get("nearby-filter-scroll-next");
    const back = get("nearby-filter-scroll-back");
    await ahead.waitFor();
    assert.equal(await back.isDisabled(), true);
    await ahead.click();
    await back.and(page.locator("button:enabled")).waitFor();
    await back.click();
    await back.and(page.locator("button:disabled")).waitFor();
    const mapControls = await Promise.all(
      ["zoom-in", "reset", "zoom-out"].map((id) =>
        get(`nearby-street-map-${id}`).evaluate((button) => ({
          text: button.textContent?.trim(),
          x: button.getBoundingClientRect().x,
          y: button.getBoundingClientRect().y,
          width: button.getBoundingClientRect().width,
          height: button.getBoundingClientRect().height,
        })),
      ),
    );
    assert.deepEqual(
      mapControls.map(({ text }) => text),
      ["+", "reset", "−"],
    );
    assert.ok(mapControls.every(({ y, height }) => y === mapControls[0].y && height >= 44));
    assert.ok(mapControls[0].x < mapControls[1].x && mapControls[1].x < mapControls[2].x);
    const mapBounds = await mapViewport.boundingBox();
    const creditBounds = await credit.boundingBox();
    const cardBounds = await map.getByTestId("nearby-street-map-card").boundingBox();
    const filtersBounds = await get("nearby-filter-section").boundingBox();
    const creditTextBounds = await credit.getByText("© OpenStreetMap contributors").boundingBox();
    const [plus, , minus] = mapControls;
    assert.ok(mapBounds);
    assert.ok(cardBounds && creditBounds);
    assert.ok(filtersBounds && creditTextBounds);
    const gapAboveCredit = creditTextBounds.y - (filtersBounds.y + filtersBounds.height);
    assert.ok(gapAboveCredit >= 0 && gapAboveCredit <= 16);
    assert.ok(creditBounds.height >= 44);
    assert.ok(Math.abs(cardBounds.y - (creditBounds.y + creditBounds.height)) <= 1);
    assert.ok(mapBounds.y >= cardBounds.y && mapBounds.y - cardBounds.y <= 2);
    assert.ok(Math.abs(creditBounds.x - mapBounds.x) <= 1);
    assert.ok(Math.abs(plus.x - mapBounds.x) <= 1);
    assert.ok(Math.abs(minus.x + minus.width - (mapBounds.x + mapBounds.width)) <= 1);
    assert.ok(mapControls.every(({ width }) => width >= 44 && Math.abs(width - plus.width) <= 1));
    const checkMapNumbers = async () => {
      const numbers = get("nearby-result").locator('[data-testid^="nearby-point-number-"]');
      const pins = map.locator('[data-testid^="nearby-street-map-pin-"]');
      assert.ok((await numbers.count()) > 0);
      assert.deepEqual(
        (await numbers.allTextContents()).map((number) => number.trim().replace(/\.$/u, "")),
        await pins.allTextContents(),
      );
      assert.ok(
        await map.evaluate((element) =>
          Boolean(
            element.compareDocumentPosition(
              document.querySelector('[data-testid="nearby-result"]'),
            ) & Node.DOCUMENT_POSITION_FOLLOWING,
          ),
        ),
      );
    };
    await checkMapNumbers();
    const reset = get("nearby-street-map-reset");
    const position = () =>
      get("nearby-street-map-device").evaluate((pin) => ({ x: pin.style.left, y: pin.style.top }));
    const centered = await position();
    await mapViewport.press("ArrowRight");
    await reset.and(page.locator("button:enabled")).waitFor();
    await reset.click();
    assert.deepEqual(await position(), centered);
    await mapViewport.press(Number.parseFloat(centered.y) < 50 ? "ArrowUp" : "ArrowDown");
    await reset.and(page.locator("button:enabled")).waitFor();
    const vertical = await position();
    assert.equal(vertical.x, centered.x);
    assert.notEqual(vertical.y, centered.y);
    await reset.click();
    assert.deepEqual(await position(), centered);
    await mapViewport.scrollIntoViewIfNeeded();
    assert.equal(
      await mapViewport.evaluate((element) => getComputedStyle(element).touchAction),
      "none",
    );
    assert.notEqual(
      await credit.evaluate((element) => getComputedStyle(element).touchAction),
      "none",
    );
    const dragBounds = await mapViewport.boundingBox();
    assert.ok(dragBounds);
    const x = Math.round(dragBounds.x + dragBounds.width * 0.45);
    const y = Math.round(dragBounds.y + dragBounds.height * 0.5);
    const xDirection = Number.parseFloat(centered.x) < 50 ? 1 : -1;
    const yDirection = Number.parseFloat(centered.y) < 50 ? 1 : -1;
    const client = await context.newCDPSession(page);
    try {
      await client.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y }],
      });
      for (const [dx, dy] of [
        [0, 12],
        [12, 24],
        [24, 36],
      ]) {
        await client.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: x + xDirection * dx, y: y + yDirection * dy }],
        });
      }
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } finally {
      await client.detach();
    }
    await reset.and(page.locator("button:enabled")).waitFor();
    const afterDrag = await mapViewport.boundingBox();
    assert.ok(afterDrag && Math.abs(afterDrag.y - dragBounds.y) <= 1);
    const diagonal = await position();
    assert.notEqual(diagonal.x, centered.x);
    assert.notEqual(diagonal.y, centered.y);
    await reset.click();
    assert.deepEqual(await position(), centered);
    await get("nearby-filter-electronics").click();
    await get("nearby-street-map-pin-0").waitFor();
    await checkMapNumbers();
    await get("nearby-filter-all").click();
    await get("nearby-street-map-pin-0").waitFor();
    assert.ok(await mapViewport.locator('img[referrerpolicy="origin"]').first().count());
    await get("nearby-point-0").waitFor();
    assert.match(
      await get("nearby-origin-time").innerText(),
      next === "fi" ? /Sijainti saatu:.*\d/u : /Location obtained:.*\d/u,
    );
    assert.equal(await get("nearby-origin-reveal-address").count(), 0);
    assert.equal(
      await page.evaluate(() =>
        Boolean(
          document
            .querySelector('[data-testid="nearby-search-origin"]')
            ?.compareDocumentPosition(document.querySelector('[data-testid="nearby-find"]')) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ),
      true,
    );
    await get("tab-settings").click();
    assert.equal(await get("settings-automatic-address").count(), 0);
    await disableLocation.click();
    await enableLocation.waitFor();
    await page.waitForFunction(
      () => localStorage.getItem("@kierratysappi/automatic-location/v1") === null,
    );
    const beforeTabOpen = await page.evaluate(() => window.qaSettingsLocationReads);
    await get("tab-nearby").click();
    await get("nearby-find").waitFor();
    assert.equal(await get("nearby-result").count(), 0);
    assert.equal(await page.evaluate(() => window.qaSettingsLocationReads), beforeTabOpen);
    assert.equal(await mapViewport.count(), 0);
    await get("nearby-location-toggle").click();
    await get("nearby-location-input").fill("Betonitie 5, Helsinki");
    await get("nearby-location-submit").click();
    await get("nearby-street-map-address").waitFor();
    assert.equal(await get("nearby-street-map-device").count(), 0);
    await checkMapNumbers();
    await get("nearby-street-map-status").waitFor({ state: "hidden" });
    await get("tab-settings").click();
    await get("tab-nearby").click();
    await mapViewport.waitFor({ state: "hidden" });
    assert.equal(await get("nearby-point-number-0").count(), 0);
    evidence.push({
      language,
      colorScheme,
      localeSurvivesRelaunchAndDeletion: true,
      cacheDeleted: true,
      syntheticFixtureOnly: true,
    });
    await context.close();
    console.log(
      `PASS ${language}/${colorScheme}: routes, source guide, offline barcode/cache, save, persistent language/delete`,
    );
  }
  if (!barcodeOnly) {
    // Separate browser context so no previously decoded tile can satisfy a failed request.
    const offlineMap = await browser.newContext({
      permissions: ["geolocation"],
      geolocation: { latitude: 60.24, longitude: 24.92, accuracy: 20 },
    });
    let blocked = 0;
    try {
      await offlineMap.addInitScript(() => {
        localStorage.setItem("@kierratysappi/language/v1", "fi");
        localStorage.setItem("@kierratysappi/automatic-location/v1", "true");
      });
      await offlineMap.route("**/*", (route) => {
        if (route.request().url().startsWith(`${base}/`)) return route.continue();
        if (route.request().url().startsWith("https://tile.openstreetmap.org/")) blocked++;
        return route.abort();
      });
      const page = await offlineMap.newPage();
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(`${base}/nearby`);
      await page.getByTestId("nearby-street-map-legacy").waitFor();
      assert.equal(blocked, 0, "old GPS settings do not start sending map tile requests");
      await page.getByTestId("nearby-find").click();
      await page.getByText(/kartan osat eivät latautuneet/u).waitFor();
      await page.getByTestId("nearby-point-0").waitFor();
      assert.ok(blocked > 0 && blocked <= 12);
      evidence.push({ offlineStreetMap: true, blocked, nearbyListAvailable: true });
    } finally {
      await offlineMap.close();
    }
  }
  assert.deepEqual(errors, []);
} finally {
  fs.writeFileSync(
    path.join(run, "browser-evidence.json"),
    JSON.stringify({ evidence, errors }, null, 2),
  );
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
