"""Where a presidential candidate shows up on the site, as a checklist for when their status changes.

    python3 tools/candidate_audit.py "Kamala Harris"

Used by the candidate exit procedure (docs/CANDIDATE_EXIT.md): run it before the change to see what to update,
and again after to confirm only the right things still name the person.
"""
import csv, json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUB = ROOT / "public"


def main(name):
    last = name.replace(" Jr.", "").split(" ")[-1]
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    out = []
    say = out.append

    # Status and model
    news = [r for r in csv.DictReader(open(PUB / "data/news.csv")) if r["candidate"] == name and r["status"]]
    say(f"STATUS  {news[-1]['status']} since {news[-1]['date']}" if news else "STATUS  no status row in news.csv (watching)")
    cfg = json.loads((ROOT / "config/model.json").read_text())
    unp = [p for p, names in cfg["stage1"].get("unpolled", {}).items() if name in names]
    lanes = [p for p, P in cfg["stage2"]["parties"].items() if name in P.get("lanes", {})]
    say(f"MODEL   lane map: {', '.join(lanes) or 'none'} · tracked without polls: {'yes' if unp else 'no'}")
    polls = sum(1 for r in csv.DictReader(open(PUB / "data/polls.csv")) if r["candidate"] == name)
    say(f"POLLS   {polls} poll rows (they stay: polls are a record)")
    color = re.search(rf'"{re.escape(name)}": "(#[0-9a-fA-F]{{6}})"', (PUB / "assets/nav.js").read_text())
    say(f"COLOR   {color.group(1) if color else 'none in nav.js'}")
    say(f"PAGES   profile {'yes' if (PUB / 'candidates' / slug).exists() else 'no'}: candidates/{slug}/")
    mus = [d.name for d in (PUB / "matchups").iterdir() if d.is_dir() and last.lower() in d.name]
    say(f"MATCHUPS {', '.join(mus) or 'none'}  (after launch these stay up)")

    # Pictures and fixed lineups
    man = json.loads((ROOT / "tools/thumbs/manifest.json").read_text())
    hits = []
    for img in man["images"]:
        people = img["people"]
        if isinstance(people, str):
            people = [s["who"] for s in json.loads((ROOT / people).read_text())]
        if name in people:
            hits.append(f"  - {img['file']} ({img['what']}): {img['change']}")
    say("IMAGES  " + ("in these:\n" + "\n".join(hits) if hits else "in none of the tracked images"))
    hall = "yes" if name in (PUB / "assets/hall.js").read_text() else "no"
    say(f"HALL    plaque written: {hall}")

    # Any other mention in pages and scripts (data files and polls excluded)
    skip = ("standalone", "data/polling", "polls.csv", "launch-log", "state-polls")
    rest = []
    for f in sorted(list(PUB.rglob("*.html")) + list(PUB.rglob("*.js")) + list(PUB.rglob("*.csv")) + list(PUB.rglob("*.json"))):
        rel = str(f.relative_to(ROOT))
        if any(s in rel for s in skip) or f"candidates/{slug}" in rel:
            continue
        txt = re.sub(r'<script type="text/plain".*?</script>', "", f.read_text(errors="ignore"), flags=re.S)
        n = txt.count(name) + (txt.count(last) if len(last) > 4 and last != name else 0)
        if n:
            rest.append(f"  {n:4}  {rel}")
    say("TEXT    mentions elsewhere (name or last name):\n" + ("\n".join(rest) if rest else "  none"))
    print(f"== {name} ==\n" + "\n".join(out))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
