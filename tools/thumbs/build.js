// Rebuilds the site's thumbnails from source, so a candidate can be swapped out in minutes.
//   NODE_PATH=$(npm root -g) node tools/thumbs/build.js            rebuild everything, publish what the site already uses
//   NODE_PATH=$(npm root -g) node tools/thumbs/build.js --dry      rebuild into tools/thumbs/out/ only, for a look first
// Card templates (templates/*.html) hold {{file:path}} placeholders for headshots, filled from public/photos at build time.
// The Matchups thumbnails (mu-*.jpg) the Primary Path and Viability Market share images come from gen.js, which reads candidate colors from public/assets/nav.js.
// The main share image (public/og.png) is a photo grid: change a slot with og_swap.py.
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const HERE = __dirname, ROOT = path.join(HERE, "../../"), OUT = path.join(HERE, "out/"), PUB_THUMBS = path.join(ROOT, "public/thumbs/");
const dry = process.argv.includes("--dry");
fs.mkdirSync(OUT, { recursive: true });

const uri = f => { const e = path.extname(f).slice(1); return `data:image/${e === "jpg" ? "jpeg" : e};base64,` + fs.readFileSync(f).toString("base64"); };
const fill = s => s.replace(/\{\{file:([^}]+)\}\}/g, (_, f) => { const p = path.join(ROOT, f); if (!fs.existsSync(p)) throw new Error("Missing " + f); return uri(p); });

(async () => {
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1200, height: 630 } });
  const shoot = async name => { await page.goto("file://" + OUT + name + ".html"); await page.waitForTimeout(600); await page.screenshot({ path: OUT + name + ".jpg", type: "jpeg", quality: 88 }); };
  // 1. the card templates (matchup cards, primary share images, retirements)
  const templates = fs.readdirSync(path.join(HERE, "templates")).filter(f => f.endsWith(".html")).map(f => f.slice(0, -5));
  for (const t of templates) { fs.writeFileSync(OUT + t + ".html", fill(fs.readFileSync(path.join(HERE, "templates", t + ".html"), "utf8"))); await shoot(t); }
  // 2. the Matchups thumbnails, some of which reuse the matchup cards from step 1
  require(path.join(HERE, "gen.js"));
  const gen = fs.readdirSync(OUT).filter(f => /^(mu|tool|viability)-.*\.html$/.test(f)).map(f => f.slice(0, -5));
  for (const g of gen) await shoot(g);
  await b.close();
  // 3. publish: only images the site already uses get replaced
  const built = [...templates, ...gen], published = [];
  for (const n of built) if (!dry && fs.existsSync(PUB_THUMBS + n + ".jpg")) { fs.copyFileSync(OUT + n + ".jpg", PUB_THUMBS + n + ".jpg"); published.push(n); }
  console.log(`built ${built.length}: ${built.join(", ")}`);
  console.log(dry ? "dry run: nothing published (see tools/thumbs/out/)" : `published ${published.length} to public/thumbs/`);
})();
