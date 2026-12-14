"""Build the page folders for The Daily Unlock.

    python tools/build_daily_unlock.py

Writes public/daily-unlock/index.html (the hub), one folder per month
(public/daily-unlock/2026-12/) from November 2026 to this month, and one
folder per year (public/daily-unlock/2026/). Each page carries the data it
needs as offline fallbacks; assets/daily-unlock.js draws it.
tools/sync_fallback.py runs this, so the daily news check keeps the pages
current. A new month gets its folder the first time this runs in it.

The monthly summary for each month lives in public/data/monthbook/YYYY-MM.md.
Edit that file to change the summary, the card blurb or the Notable list.
"""
import datetime, html, json, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
pub = root / "public"
data = pub / "data"
START = (2026, 11)
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def read(p):
    return p.read_text(encoding="utf-8").strip() if p.exists() else ""


def months_through(today):
    y, m = START
    out = []
    while (y, m) <= (today.year, today.month):
        out.append(f"{y}-{m:02d}")
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


def page(rel_root, url_path, title, desc, hero, du, months):
    blocks = [("news-fallback", read(data / "news.csv")), ("daily-fallback", read(data / "daily-unlock.csv")),
              ("launch-log-fallback", read(data / "launch-log.csv"))]
    blocks += [(f"mb-{k}", read(data / "monthbook" / f"{k}.md")) for k in months]
    fallbacks = "\n".join(f'<script type="text/plain" id="{i}">\n{t}\n</script>' for i, t in blocks)
    t, d = html.escape(title), html.escape(desc)
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>html,body{{background:#0b0a08;margin:0}}html[data-theme="light"],html[data-theme="light"] body{{background:#e7ecef}}</style>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{t} · Unlock The Count</title>
<link rel="canonical" href="https://unlockthecount.com/{url_path}">
<meta property="og:site_name" content="Unlock The Count">
<meta property="og:type" content="website">
<meta property="og:title" content="{t} · Unlock The Count">
<meta property="og:description" content="{d}">
<meta property="og:url" content="https://unlockthecount.com/{url_path}">
<meta property="og:image" content="https://unlockthecount.com/thumbs/daily-unlock.jpg?v=20261213">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://unlockthecount.com/thumbs/daily-unlock.jpg?v=20261213">
<meta name="description" content="{d}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{rel_root}assets/site.css">
<meta name="theme-color" content="#0b0a08">
<script>
/* Theme: day mode 7am to 7pm on the visitor's clock; the sun/moon button switches it for the visit. */
(function () {{
  let t = null;
  try {{ t = sessionStorage.getItem("ktr-theme-pick"); }} catch (e) {{}}
  if (t !== "light" && t !== "dark") {{ const hr = new Date().getHours(); t = hr >= 7 && hr < 19 ? "light" : "dark"; }}
  const q = new URLSearchParams(location.search).get("theme");
  if (q === "light" || q === "dark") t = q;
  const h = document.documentElement;
  h.dataset.theme = t; h.classList.toggle("dark", t === "dark");
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute("content", t === "dark" ? "#0b0a08" : "#e7ecef");
}})();
</script>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2556060102691993" crossorigin="anonymous"></script>
</head>
<body>
<header class="nav" data-nav data-root="{rel_root}" data-active="candidates"></header>

<main>
<section class="sv-hero">
  <div class="wrap" id="duHead">
{hero}
  </div>
</section>
<section>
  <div class="wrap du-wrap" id="du"></div>
</section>
</main>

<footer data-footer data-root="{rel_root}"></footer>
{fallbacks}
<script>window.PAGE_ROOT = "{rel_root}"; window.DATA_ROOT = "{rel_root}data/"; window.DU = {json.dumps(du)};</script>
<script src="{rel_root}assets/nav.js"></script>
<script src="{rel_root}assets/daily-unlock.js"></script>
<script>renderDailyUnlock(document.getElementById("du"));</script>
</body>
</html>
"""


def build(today=None):
    today = today or datetime.date.today()
    months = months_through(today)
    base = pub / "daily-unlock"
    base.mkdir(exist_ok=True)
    desc = "What happened in the 2028 field each day, on the record, with links to the reporting."
    hub_hero = f"""    <div class="eyebrow">Candidate Watch</div>
    <h1>The Daily Unlock</h1>
    <p class="lead">{desc} Each month keeps its own page, with a summary of the highlights and every day in order.</p>"""
    out = {"daily-unlock/index.html": page("../", "daily-unlock/", "The Daily Unlock", desc, hub_hero,
                                          {"page": "hub", "months": months}, months)}
    for k in months:
        name = f"{MONTHS[int(k[5:]) - 1]} {k[:4]}"
        hero = f"""    <a class="sv-back" href="../">← The Daily Unlock</a>
    <div class="eyebrow">The Daily Unlock</div>
    <h1>{name}</h1>"""
        out[f"daily-unlock/{k}/index.html"] = page("../../", f"daily-unlock/{k}/", f"{name} · The Daily Unlock",
                                                   f"The 2028 field in {name}, day by day, with a summary of the month.",
                                                   hero, {"page": "month", "key": k, "months": months}, [k])
    for y in sorted({k[:4] for k in months}):
        hero = f"""    <a class="sv-back" href="../">← The Daily Unlock</a>
    <div class="eyebrow">The Daily Unlock</div>
    <h1>{y}</h1>
    <p class="lead">Each month of {y} in the 2028 field.</p>"""
        out[f"daily-unlock/{y}/index.html"] = page("../../", f"daily-unlock/{y}/", f"{y} · The Daily Unlock",
                                                   f"Each month of {y} in the 2028 field.", hero,
                                                   {"page": "year", "key": y, "months": months}, months)
    for rel, text in out.items():
        p = pub / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        if not p.exists() or p.read_text(encoding="utf-8") != text:
            p.write_text(text, encoding="utf-8")
            print("daily unlock:", rel)
    return months


if __name__ == "__main__":
    build()
