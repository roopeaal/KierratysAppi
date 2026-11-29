// Render from the app's tracked artwork. These are Play graphics, not screenshots.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const file = (name) => fileURLToPath(new URL(`../../mobile/${name}`, import.meta.url));
const png = (name) =>
  `data:image/png;base64,${readFileSync(file(`app/assets/${name}`)).toString("base64")}`;
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 500 },
    deviceScaleFactor: 1,
  });
  const icon = png("brand/leaf-app-icon.png");
  const background = png("backgrounds/home-background.png");
  for (const [locale, line] of [
    ["fi", "Mitä haluat kierrättää tänään?"],
    ["en", "What would you like to recycle?"],
  ]) {
    await page.setContent(
      `<style>*{box-sizing:border-box}html,body{margin:0;width:1024px;height:500px}body{background:#f5fcf9;color:#103c30;font-family:Arial,sans-serif;display:flex;align-items:center;padding-left:74px;position:relative;overflow:hidden}aside{position:absolute;inset:0 0 0 53%;background-image:linear-gradient(90deg,#f5fcf9,transparent 26%),url("${background}");background-size:100% 100%,auto 452%;background-position:left top;background-repeat:no-repeat}main{position:relative}img{width:73px;height:73px;border-radius:18px}h1{font-size:70px;letter-spacing:-4px;margin:16px 0 12px}p{font-size:26px;margin:0;color:#315b4e}</style><aside></aside><main><img src="${icon}" alt=""><h1>KeepItGreen</h1><p>${line}</p></main>`,
    );
    await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())));
    await page.screenshot({ path: file(`store/play-feature-${locale}.png`) });
  }
  await page.setViewportSize({ width: 512, height: 512 });
  await page.setContent(
    `<body style="margin:0;background:white"><img width="512" height="512" src="${icon}" alt="">`,
  );
  await page.evaluate(() => document.images[0].decode());
  const rgba = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d", { alpha: true });
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(document.images[0], 0, 0, 512, 512);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  writeFileSync(file("store/play-icon.png"), Buffer.from(rgba, "base64"));
} finally {
  await browser.close();
}
