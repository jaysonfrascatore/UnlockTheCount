"""Builds the GitHub Pages copy as a set of redirects to unlockthecount.com.

Every page that exists on the real site gets a small page at the same path that
sends visitors (and search engines) to the same page on unlockthecount.com, so
the old jaysonfrascatore.github.io/UnlockTheCount/ links keep working and there is
only one copy of the site for Google to read. Used by .github/workflows/pages.yml.
"""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUB, OUT = ROOT / "public", pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "redirect-site")
SITE = "https://unlockthecount.com/"

PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Unlock The Count</title>
<link rel="canonical" href="{url}">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url={url}">
<script>location.replace("{url}" + location.search + location.hash);</script>
</head><body><p>Unlock The Count has moved to <a href="{url}">{url}</a>.</p></body></html>
"""
# Unknown paths: keep the path and send it to the same place on the new domain
MISSING = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Unlock The Count</title><meta name="robots" content="noindex">
<script>location.replace("https://unlockthecount.com" + location.pathname.replace(/^\\/UnlockTheCount/, "") + location.search + location.hash);</script>
</head><body><p>Unlock The Count has moved to <a href="https://unlockthecount.com/">unlockthecount.com</a>.</p></body></html>
"""

n = 0
for f in PUB.rglob("index.html"):
    rel = f.parent.relative_to(PUB).as_posix()
    url = SITE + (rel + "/" if rel != "." else "")
    d = OUT / ("" if rel == "." else rel); d.mkdir(parents=True, exist_ok=True)
    (d / "index.html").write_text(PAGE.format(url=url), encoding="utf-8"); n += 1
(OUT / "404.html").write_text(MISSING, encoding="utf-8")
(OUT / "robots.txt").write_text("User-agent: *\nAllow: /\nSitemap: https://unlockthecount.com/sitemap.xml\n", encoding="utf-8")
print(f"wrote {n} redirect pages to {OUT}")
