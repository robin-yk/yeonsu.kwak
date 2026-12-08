// Renders a research card's 3D pictures and writes them next to the card as WebP.
// Usage, from this folder:
//   node render.js pulsed-joule    renders pulsed-joule.html once per line of pulsed-joule.q
//                                  and writes ../assets/research/pulsed-joule-<name>.webp
// Each line of <card>.q is "<name> <query>". A line "@ x y" says where the card puts the pictures that follow in its
// SVG (at 3 px per SVG unit); the first picture after it prints the scene's marks in SVG units, for placing labels.
// A query with mask= renders a white-on-black mask and is written as greyscale.
// Needs: npm install --no-save three@0.170.0 sharp@0.33.5, and Playwright with Chromium.
const { chromium } = require("playwright");
const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

const card = process.argv[2];
if (!card) {
  console.error("usage: node render.js <card>");
  process.exit(2);
}
const jobs = [];
let at = null,
  fresh = false;
for (const line of fs.readFileSync(`${card}.q`, "utf8").split("\n")) {
  const t = line.trim();
  if (!t || t.startsWith("#")) continue;
  const [name, ...rest] = t.split(/\s+/);
  if (name === "@") {
    at = rest.map(Number);
    fresh = true;
  } else {
    jobs.push({ name, query: rest.join(" "), at: fresh ? at : null });
    fresh = false;
  }
}

/* the largest alpha on each side of the picture: anything above 0 touches the edge */
async function border(buf) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info,
    a = (x, y) => data[(y * w + x) * 4 + 3];
  const e = { left: 0, right: 0, top: 0, bottom: 0 };
  for (let y = 0; y < h; y++) ((e.left = Math.max(e.left, a(0, y))), (e.right = Math.max(e.right, a(w - 1, y))));
  for (let x = 0; x < w; x++) ((e.top = Math.max(e.top, a(x, 0))), (e.bottom = Math.max(e.bottom, a(x, h - 1))));
  return e;
}

(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  for (const job of jobs) {
    const p = await b.newPage();
    /* serve this folder to the page directly, so no local server is needed */
    await p.route("http://127.0.0.1:8771/**", (route) => route.fulfill({ path: path.join(__dirname, new URL(route.request().url()).pathname) }));
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await p.goto(`http://127.0.0.1:8771/${card}.html?${job.query}`, { waitUntil: "commit" });
    try {
      await p.waitForFunction(() => window.__done, null, { timeout: 90000 });
    } catch {
      console.error(`${job.name}: no picture after 90 s. ${errors.join(" | ") || "The page reported no errors."}`);
      await b.close();
      process.exit(1);
    }
    const { png, marks } = await p.evaluate(() => ({
      png: window.__png,
      marks: window.__marks && Object.fromEntries(Object.entries(window.__marks).map(([k, v]) => [k, window.__proj(...v)])),
    }));
    const buf = Buffer.from(png.split(",")[1], "base64"),
      out = `../assets/research/${card}-${job.name}.webp`;
    if (/(^|&)mask=/.test(job.query)) await sharp(buf).removeAlpha().toColourspace("b-w").webp({ quality: 80, effort: 6 }).toFile(out);
    else {
      const e = await border(buf),
        sides = Object.entries(e).filter(([, v]) => v > 0);
      if (sides.length) console.warn(`  warning: ${job.name} touches its edge (${sides.map(([k, v]) => `${k} alpha ${v}`).join(", ")})`);
      await sharp(buf).webp({ quality: 88, alphaQuality: 90, effort: 6 }).toFile(out);
    }
    console.log(out);
    if (job.at && marks)
      for (const [k, [x, y]] of Object.entries(marks)) console.log(`  ${k}: ${(job.at[0] + x / 3).toFixed(1)}, ${(job.at[1] + y / 3).toFixed(1)}`);
    if (errors.length) console.error(`  page errors: ${errors.join(" | ")}`);
    await p.close();
  }
  await b.close();
})();
