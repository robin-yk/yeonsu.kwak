// Renders the 3D reactor stills used by a research card, then writes them next to the card as WebP.
// Usage, from this folder, with a static server on it (python3 -m http.server 8771 --bind 127.0.0.1):
//   node render.js mw-pdh        reads mw-pdh.q, writes ../assets/research/mw-pdh-mw.webp and mw-pdh-furnace.webp
// Needs: npm install three@0.170.0 sharp@0.33.5, and Playwright with Chromium.
const { chromium } = require("playwright");
const sharp = require("sharp");
const fs = require("fs");
(async () => {
  const card = process.argv[2] || "mw-pdh";
  const q = fs.readFileSync(`${card}.q`, "utf8").trim();
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  for (const [state, name] of [
    ["mw", "mw"],
    ["furnace", "furnace"],
  ]) {
    const p = await b.newPage();
    await p.goto(`http://127.0.0.1:8771/scene.html?state=${state}&${q}`);
    await p.waitForFunction(() => window.__done, null, { timeout: 90000 });
    const png = Buffer.from((await p.evaluate(() => window.__png)).split(",")[1], "base64");
    await sharp(png).webp({ quality: 88, alphaQuality: 90, effort: 6 }).toFile(`../assets/research/${card}-${name}.webp`);
    console.log(`${card}-${name}.webp`);
    await p.close();
  }
  await b.close();
})();
