"""Writes public/sitemap.xml (every real page on unlockthecount.com) and public/robots.txt."""
import pathlib, datetime
PUB = pathlib.Path(__file__).resolve().parent.parent / "public"
SITE = "https://unlockthecount.com/"
urls = []
for f in sorted(PUB.rglob("index.html")):
    s = f.read_text(encoding="utf-8")
    if 'http-equiv="refresh"' in s or "location.replace(" in s[:1500]: continue
    rel = f.parent.relative_to(PUB).as_posix()
    urls.append(SITE + (rel + "/" if rel != "." else ""))
day = datetime.date.today().isoformat()
(PUB / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + "".join(f"  <url><loc>{u}</loc><lastmod>{day}</lastmod></url>\n" for u in urls) + "</urlset>\n", encoding="utf-8")
(PUB / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {SITE}sitemap.xml\n", encoding="utf-8")
print(f"sitemap: {len(urls)} pages")
