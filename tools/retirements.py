#!/usr/bin/env python3
"""Retirement Tracker: find, add and update members of Congress who won't run again in 2028.

This script only touches the Retirement Tracker's own files:
  public/assets/retirements.js              the tracker's data (map colors, bios, candidates)
  public/trackers/retirements/photos/       photos, named first+last in lowercase: chuckschumer.webp, patryan.png

Commands
  python3 tools/retirements.py scan            Search the news for senators up in 2028 announcing retirements. Prints what it finds.
  python3 tools/retirements.py scan --apply    Same, and adds every find that passes the sourcing rule to the map.
  python3 tools/retirements.py add ...         Add a retiree by hand (any chamber). See: add --help
  python3 tools/retirements.py candidate ...   Add someone who has announced, or might run, for an open seat. See: candidate --help
  python3 tools/retirements.py photos          Convert png/jpg photos to webp and list who is still missing a photo.
  python3 tools/retirements.py challenge ...   Mark a senator up in 2028 as facing a real primary challenge (needs a source).
  python3 tools/retirements.py nominee ...     Set a party's nominee for a 2028 Senate seat once the primary picks one.

Sourcing rule (the same one the model uses, from config/model.json):
  one trusted newsroom, or an official record, or two established outlets on different sites.

Nothing is ever removed by the script. Run it on GitHub under Actions > Retirements > Run workflow,
or on any computer with Python 3 from the top folder of the repository.
"""
import argparse, datetime as dt, json, re, sys, time, urllib.parse, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public/assets/retirements.js"
PHOTOS = ROOT / "public/trackers/retirements/photos"
CONFIG = ROOT / "config/model.json"
UA = {"User-Agent": "UnlockTheCount-RetirementTracker/1.0 (+https://unlockthecount.com)"}
HEADER = ('// Retirement Tracker data. tools/retirements.py reads and writes this file; everything after "window.RT =" is plain JSON.\n'
          '// Photos: public/trackers/retirements/photos/<firstlast>.webp (png or jpg also work), e.g. chuckschumer.webp, patryan.png\n')

# Headline wording that means someone is leaving, not just being asked about it
LEAVING = re.compile(r"(won['’]?t|will not|not to|isn['’]?t|is not|not)\s+(seek|run|running|seeking)\s+(for\s+)?(re-?election|another term|an? [\w-]+ term|again)"
                     r"|\bretir(e|es|ing|ement)\b|\bstep(s|ping)? down\b|\bwon['’]?t run\b|\bnot running\b", re.I)
DOUBT = re.compile(r"\b(could|might|may|whether|if|rumou?rs?|pressure|calls? (for|on)|urg(e|es|ed|ing)|should)\b|\?", re.I)


# ---------- data file ----------
def load():
    text = DATA.read_text(encoding="utf-8")
    start = text.index("\nwindow.RT =") + len("\nwindow.RT =")
    return json.loads(text[start:].strip().rstrip(";"))

def save(rt):
    rt["updated"] = dt.date.today().isoformat()
    DATA.write_text(HEADER + "window.RT = " + json.dumps(rt, indent=1, ensure_ascii=False) + ";\n", encoding="utf-8")

def photo_key(name):
    import unicodedata
    n = unicodedata.normalize("NFD", name)
    return re.sub(r"[^a-z]", "", "".join(c for c in n if unicodedata.category(c) != "Mn").lower())


# ---------- sourcing rule ----------
def host_of(url):
    h = urllib.parse.urlparse(url).netloc.lower().split(":")[0]
    return h[4:] if h.startswith("www.") else h

def on_list(host, lst):
    return any(host == d or host.endswith("." + d) for d in lst)

def sourcing():
    s = json.loads(CONFIG.read_text())["stage1"]["sourcing"]
    return s["trusted"], s["official"], s["established"]

def passes(urls):
    trusted, official, established = sourcing()
    hosts = {host_of(u) for u in urls}
    if any(on_list(h, trusted) or on_list(h, official) for h in hosts):
        return True
    return len({h for h in hosts if on_list(h, established)}) >= 2


# ---------- searching ----------
def get(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:
            if i == tries - 1:
                print(f"  ! could not reach {host_of(url)}: {e}", file=sys.stderr)
                return ""
            time.sleep(6 * (i + 1))

def gdelt(name, days):
    """GDELT news search: gives the real article address, the outlet and the date."""
    q = f'"{name}" (retire OR retiring OR retirement OR reelection OR "re-election")'
    url = "https://api.gdeltproject.org/api/v2/doc/doc?" + urllib.parse.urlencode(
        {"query": q + " sourcelang:english", "mode": "artlist", "format": "json", "maxrecords": 75, "timespan": f"{days}d", "sort": "datedesc"})
    raw = get(url)
    time.sleep(5.5)  # GDELT asks for one request every five seconds
    try:
        arts = json.loads(raw).get("articles", []) if raw.strip().startswith("{") else []
    except json.JSONDecodeError:
        arts = []
    return [{"title": a.get("title", ""), "url": a.get("url", ""), "outlet": a.get("domain", ""),
             "date": (a.get("seendate", "")[:8] or "")} for a in arts]

def google_news(name, days):
    """Google News search: wider coverage; the outlet's site comes from each item's <source>."""
    q = f'"{name}" (retire OR retiring OR "not seek reelection" OR "won\'t seek reelection" OR "will not run") when:{days}d'
    raw = get("https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": q, "hl": "en-US", "gl": "US", "ceid": "US:en"}))
    out = []
    try:
        root = ET.fromstring(raw) if raw else None
    except ET.ParseError:
        root = None
    for it in (root.iter("item") if root is not None else []):
        src = it.find("source")
        site = src.get("url", "") if src is not None else ""
        title = re.sub(r"\s+-\s+[^-]+$", "", it.findtext("title", ""))
        pub = it.findtext("pubDate", "")
        try:
            date = dt.datetime.strptime(pub[:16], "%a, %d %b %Y").strftime("%Y%m%d")
        except ValueError:
            date = ""
        out.append({"title": title, "url": it.findtext("link", ""), "site": site,
                    "outlet": (src.text or "") if src is not None else "", "date": date})
    return out

def relevant(name, art):
    last = name.split()[-1]
    t = art["title"]
    return last.lower() in t.lower() and LEAVING.search(t) and not DOUBT.search(t)

def wiki_bio(name, state, chamber):
    """A short, factual bio from Wikipedia's summary (first two sentences). Edit it in the data file if needed."""
    for title in (f"{name} (politician)", name):
        raw = get("https://en.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(title.replace(" ", "_")), tries=1)
        try:
            j = json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            j = {}
        ex = j.get("extract", "")
        if ex and j.get("type") != "disambiguation" and ("senat" in ex.lower() or "represent" in ex.lower()):
            sents = re.split(r"(?<=[.!?])\s+(?=[A-Z])", re.sub(r"\s*\([^)]*\)", "", ex))
            return " ".join(sents[:2])
    return f"{name} represents {state} in the {'Senate' if chamber == 'senate' else 'House'}."

OUTLETS = {"apnews.com": "The Associated Press", "reuters.com": "Reuters", "nytimes.com": "The New York Times", "washingtonpost.com": "The Washington Post",
           "wsj.com": "The Wall Street Journal", "cnn.com": "CNN", "nbcnews.com": "NBC News", "abcnews.go.com": "ABC News", "cbsnews.com": "CBS News",
           "npr.org": "NPR", "pbs.org": "PBS", "foxnews.com": "Fox News", "politico.com": "POLITICO", "axios.com": "Axios", "bloomberg.com": "Bloomberg",
           "thehill.com": "The Hill", "usatoday.com": "USA Today", "latimes.com": "The Los Angeles Times", "newsweek.com": "Newsweek",
           "punchbowl.news": "Punchbowl News", "semafor.com": "Semafor", "rollcall.com": "Roll Call", "senate.gov": "The senator's office"}

def label(outlet, url):
    h = host_of(url)
    o = next((v for k, v in OUTLETS.items() if h == k or h.endswith("." + k)), None) or outlet or h
    return f"{o} reported"


# ---------- commands ----------
def cmd_scan(a):
    rt = load()
    done = {(r["chamber"], r["state"]) for r in rt["RETIREES"]}
    found = []
    for st, (name, party) in sorted(rt["SENATE_2028"].items()):
        if ("senate", st) in done:
            continue
        print(f"Checking {name} ({st})…", flush=True)
        arts = [x for x in gdelt(name, a.days) + google_news(name, a.days) if relevant(name, x)]
        if not arts:
            continue
        # one article per site; the address used for the rule is the article's own, or its outlet's site
        by_site = {}
        for x in arts:
            site = host_of(x["url"]) if "news.google.com" not in x["url"] else host_of(x.get("site", ""))
            by_site.setdefault(site, x)
        ok = passes([f"https://{s}/" for s in by_site])
        found.append((st, name, party, by_site, ok))
    print()
    if not found:
        print(f"No new Senate retirements found in the last {a.days} days.")
        return
    added = 0
    for st, name, party, by_site, ok in found:
        print(f"{'PASSES' if ok else 'NOT ENOUGH SOURCES'}  {name} ({party}-{st})")
        for site, x in list(by_site.items())[:6]:
            print(f"    {x['date'][:4]}-{x['date'][4:6]}-{x['date'][6:8]}  {site}: {x['title']}")
        if ok and a.apply:
            trusted, official, established = sourcing()
            rank = lambda s: 0 if on_list(s, trusted) or on_list(s, official) else 1 if on_list(s, established) else 2
            picks = sorted(by_site.items(), key=lambda kv: (rank(kv[0]), kv[1]["date"]))[:2]
            dates = sorted(x["date"] for x in by_site.values() if x["date"])
            day = f"{dates[0][:4]}-{dates[0][4:6]}-{dates[0][6:8]}" if dates else dt.date.today().isoformat()
            rt["RETIREES"].append({"chamber": "senate", "state": st, "district": None, "name": name, "party": party, "role": "Senator",
                                   "date": day, "bio": wiki_bio(name, st, "senate"), "quote": "",
                                   "sources": [[label(x.get("outlet") or s, x["url"]), x["url"]] for s, x in picks]})
            print(f"    → added to the map. Photo: {PHOTOS.relative_to(ROOT)}/{photo_key(name)}.webp")
            added += 1
    if added:
        save(rt)
        print(f"\nAdded {added}. Check the bio in {DATA.relative_to(ROOT)} before sharing.")
    elif any(ok for *_, ok in found) and not a.apply:
        print("\nRun again with --apply to add the ones that pass.")

def cmd_add(a):
    rt = load()
    if any(r["name"] == a.name for r in rt["RETIREES"]):
        sys.exit(f"{a.name} is already on the tracker.")
    srcs = [s.split("|", 1) for s in a.source]
    if not passes([u for _, u in srcs]) and not a.force:
        sys.exit("Those sources don't meet the sourcing rule (one trusted newsroom, an official record, or two established outlets). Add --force to override.")
    rt["RETIREES"].append({"chamber": a.chamber, "state": a.state.upper(), "district": a.district, "name": a.name, "party": a.party.upper(),
                           "role": a.role or ("Senator" if a.chamber == "senate" else f"Representative, {a.state.upper()}-{a.district}"),
                           "date": a.date or dt.date.today().isoformat(), "bio": a.bio or wiki_bio(a.name, a.state.upper(), a.chamber),
                           "quote": a.quote or "", "sources": [[l, u] for l, u in srcs]})
    if a.chamber == "house":
        rt["HOUSE_RETIREES"] = [r for r in rt["RETIREES"] if r["chamber"] == "house"]
    save(rt)
    print(f"Added {a.name}. Photo: {PHOTOS.relative_to(ROOT)}/{photo_key(a.name)}.webp")

def cmd_candidate(a):
    rt = load()
    key = f"{a.chamber}-{a.state.upper()}" + (f"-{a.district}" if a.district else "")
    seat = rt["SEAT_CANDIDATES"].setdefault(key, {"announced": [], "mentioned": []})
    for lst in ("announced", "mentioned"):
        seat[lst] = [c for c in seat[lst] if c["name"] != a.name]  # moving from "might run" to "announced" replaces the old entry
    srcs = [s.split("|", 1) for s in a.source]
    c = {"name": a.name, "party": a.party.upper(), "role": a.role, "note": a.note, "src": srcs[0] if srcs else None}
    if len(srcs) > 1:
        c["src2"] = srcs[1]
    seat["announced" if a.status == "announced" else "mentioned"].append(c)
    save(rt)
    print(f"{a.name} listed as {'announced' if a.status == 'announced' else 'might run'} for {key}.")

def cmd_photos(a):
    rt = load()
    PHOTOS.mkdir(parents=True, exist_ok=True)
    try:
        from PIL import Image
    except ImportError:
        Image = None
    for f in sorted(PHOTOS.iterdir()):
        if f.suffix.lower() in (".png", ".jpg", ".jpeg") and Image:
            key = photo_key(f.stem)
            im = Image.open(f).convert("RGB"); w, h = im.size; s = min(w, h)
            im.crop(((w - s) // 2, 0, (w - s) // 2 + s, s)).resize((400, 400), Image.LANCZOS).save(PHOTOS / f"{key}.webp", quality=86)
            f.unlink()
            print(f"Converted {f.name} → {key}.webp")
    have = {p.stem.lower() for p in PHOTOS.iterdir()}
    people = [r["name"] for r in rt["RETIREES"]] + [c["name"] for s in rt["SEAT_CANDIDATES"].values() for l in s.values() for c in l]
    missing = [n for n in dict.fromkeys(people) if photo_key(n) not in have]
    print("Everyone has a photo." if not missing else "Missing photos:\n" + "\n".join(f"  {photo_key(n)}  ({n})" for n in missing))


def cmd_challenge(a):
    rt = load()
    st = a.state.upper()
    if st not in rt["SENATE_2028"]:
        sys.exit(f"{st} has no Senate race in 2028.")
    srcs = [x.split("|", 1) for x in a.source]
    if not passes([u for _, u in srcs]) and not a.force:
        sys.exit("Those sources don't meet the sourcing rule. Add --force to override.")
    rt.setdefault("PRIMARY_CHALLENGES", [])
    rt["PRIMARY_CHALLENGES"] = [c for c in rt["PRIMARY_CHALLENGES"] if not (c["state"] == st and c["challenger"] == a.challenger)]
    rt["PRIMARY_CHALLENGES"].append({"state": st, "party": rt["SENATE_2028"][st][1], "challenger": a.challenger, "src": srcs[0] if srcs else None})
    save(rt)
    print(f"{a.challenger} marked as challenging {rt['SENATE_2028'][st][0]} in {st}.")

def cmd_nominee(a):
    rt = load()
    st = a.state.upper()
    rt.setdefault("SENATE_NOMINEES", {}).setdefault(st, {})[a.party.upper()] = a.name
    save(rt)
    print(f"{a.name} is the {'Democratic' if a.party.upper() == 'D' else 'Republican'} nominee in {st}.")

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("scan", help="search the news for new retirements")
    s.add_argument("--apply", action="store_true", help="add finds that pass the sourcing rule")
    s.add_argument("--days", type=int, default=30, help="how far back to search (default 30)")
    s.set_defaults(fn=cmd_scan)
    for nm, fn in (("add", cmd_add), ("candidate", cmd_candidate)):
        p = sub.add_parser(nm)
        p.add_argument("--name", required=True); p.add_argument("--party", required=True, choices=list("DRIdri"))
        p.add_argument("--state", required=True); p.add_argument("--chamber", default="senate", choices=["senate", "house"])
        p.add_argument("--district", default=None); p.add_argument("--role", default="")
        p.add_argument("--source", action="append", default=[], help='"Label|https://link" (repeat for a second source)')
        if nm == "add":
            p.add_argument("--date"); p.add_argument("--bio"); p.add_argument("--quote"); p.add_argument("--force", action="store_true")
        else:
            p.add_argument("--status", choices=["announced", "mentioned"], default="mentioned"); p.add_argument("--note", default="")
        p.set_defaults(fn=fn)
    sub.add_parser("photos", help="convert photos and list missing ones").set_defaults(fn=cmd_photos)
    c = sub.add_parser("challenge", help="mark a real primary challenge")
    c.add_argument("--state", required=True); c.add_argument("--challenger", required=True)
    c.add_argument("--source", action="append", default=[], help='"Label|https://link"'); c.add_argument("--force", action="store_true")
    c.set_defaults(fn=cmd_challenge)
    n = sub.add_parser("nominee", help="set a party's Senate nominee")
    n.add_argument("--state", required=True); n.add_argument("--party", required=True, choices=list("DRdr")); n.add_argument("--name", required=True)
    n.set_defaults(fn=cmd_nominee)
    a = ap.parse_args()
    a.fn(a)

if __name__ == "__main__":
    main()
