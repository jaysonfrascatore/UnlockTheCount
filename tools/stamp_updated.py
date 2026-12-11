"""Stamp "Last updated" dates on pages whose date can't come from their own data at load time.

Writes data-updated="YYYY-MM-DD" on the page's [data-head]. The date is the last commit that changed the page's
content (not just its <head>, ad code, share image or embedded data copies), or a file listed as feeding it.
Skips itself in a shallow clone (CI), where git history would make every date today.
Matchups sets its own date per view from its polls, so it isn't stamped here.
"""
import pathlib, re, subprocess, csv

root = pathlib.Path(__file__).resolve().parent.parent
pub = root / "public"

def git(*a):
    return subprocess.run(["git", *a], cwd=root, capture_output=True, text=True).stdout.strip()

if git("rev-parse", "--is-shallow-repository") != "false":
    raise SystemExit("stamp_updated: shallow clone, dates left as they are")

NOISE = re.compile(r'data-updated=|data-head>|^\{"asOf"|adsbygoogle|og:|twitter:|<meta|<link|\?v=20|<title|type="text/plain"|^[a-z0-9-]+-20\d\d-\d\d-\d\d,|^\d{4}-\d\d-\d\d,|^\d+,\d+,|^\s*$')

def content_date(path):
    """Newest commit that changed real content lines of an HTML page."""
    rel = str(path.relative_to(root))
    for line in git("log", "--format=%H %cs", "--", rel).splitlines():
        sha, day = line.split()
        diff = git("show", "--format=", "-U0", sha, "--", rel)
        changed = [l[1:] for l in diff.splitlines() if l[:1] in "+-" and not l.startswith(("+++", "---"))]
        if any(not NOISE.search(l) for l in changed):
            return day
    return ""

def file_date(*rels):
    return git("log", "-1", "--format=%cs", "--", *rels)

def hall_date():
    rows = csv.DictReader((pub / "data" / "news.csv").open(encoding="utf-8"))
    return max((r["date"] for r in rows if r.get("status") in ("dropped", "ruled_out", "other_office")), default="")

def trackers_date():
    pages = [content_date(p) for p in (pub / "trackers").glob("*/index.html")]
    feeds = file_date("public/assets/hall.js", "public/assets/impeach.js", "public/assets/retirements.js",
                      "public/data/filibuster.csv", "public/data/filibuster-updates.csv", "public/data/impeach")
    return max([d for d in pages + [feeds, hall_date(), content_date(pub / "trackers" / "index.html")] if d], default="")

PAGES = {
    "trackers/index.html": trackers_date,
    "dates/index.html": lambda: content_date(pub / "dates" / "index.html"),
    "florida/index.html": lambda: content_date(pub / "florida" / "index.html"),
}

for rel, when in PAGES.items():
    p = pub / rel
    html = p.read_text(encoding="utf-8"); d = when()
    if not d:
        continue
    new = re.sub(r'(<[^>]*\bdata-head\b)(?: data-updated="[^"]*")?', lambda m: f'{m.group(1)} data-updated="{d}"', html, count=1)
    if new != html:
        p.write_text(new, encoding="utf-8")
    print(f"{rel}: {d}")
