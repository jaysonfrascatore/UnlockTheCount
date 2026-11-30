"""Watch each candidate's website for the kind of change that comes right before an announcement.

    python tools/check_websites.py

A major change counts as a "Website change" signal (weight 1.75) in Presidential Probability:
  * a rebrand or new look: the title or logo changes and most of the page text is new
  * the site moves to a new address
  * the site goes down, or shows a "coming soon" / "under construction" page
Small edits (a new post, a new event) don't count.

A change has to show up on two checks in a row before it counts, so a site that's down
for an hour doesn't move anything. Once confirmed, a row is added to public/data/news.csv
with signal "website" (each candidate's first website change counts, once).

The watch list is data/websites.csv (candidate, url). Add or fix addresses there.
It also checks likely campaign addresses for every tracked candidate (lastname2028.com,
firstlastname2028.com and so on) and reports any that get registered or go live. Those are only
reported, not counted, since anyone can buy a name like that.

What each site looked like last time is kept in data/website-watch.json.
Runs every morning on GitHub (.github/workflows/websites.yml).
"""
import argparse, csv, datetime, html, json, pathlib, re, sys, unicodedata, urllib.error, urllib.request
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (compatible; UnlockTheCount-site-check/1.0; +https://unlockthecount.com)"
BUILDING = re.compile(r"coming soon|under construction|launching soon|be right back|down for maintenance|"
                      r"site (?:is )?under maintenance|stay tuned|new site|something big is coming", re.I)
RDAP = {"com": "https://rdap.verisign.com/com/v1/domain/{}", "org": "https://rdap.publicinterestregistry.org/rdap/domain/{}"}


class Page(HTMLParser):
    """Pull out what identifies a site: title, main headline, logo, and the words on the page."""
    def __init__(self):
        super().__init__(); self.title = ""; self.h1 = ""; self.logo = ""; self.words = []
        self._in = None; self._skip = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("script", "style", "noscript", "svg"): self._skip += 1
        elif tag in ("title", "h1"): self._in = tag
        elif tag == "meta" and a.get("property") in ("og:image", "og:site_name") and a.get("content") and not self.logo:
            self.logo = a["content"]
        elif tag == "img" and not self.logo and re.search(r"logo", " ".join(str(v) for v in a.values()), re.I):
            self.logo = a.get("src", "")

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript", "svg"): self._skip = max(0, self._skip - 1)
        if tag == self._in: self._in = None

    def handle_data(self, d):
        if self._skip: return
        if self._in == "title": self.title += d
        if self._in == "h1" and len(self.h1) < 200: self.h1 += d
        self.words += re.findall(r"[a-z0-9']{3,}", d.lower())


def fetch(url):
    """Return a snapshot of the page: whether it's up, where it ended up, and what it shows."""
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html"})
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            body = r.read(1_500_000).decode(r.headers.get_content_charset() or "utf-8", "replace")
            p = Page(); p.feed(body)
            text = " ".join(p.words)
            return {"up": True, "code": r.status, "host": host(r.url), "title": clean(p.title), "h1": clean(p.h1),
                    "logo": re.sub(r"\?.*$", "", p.logo).rsplit("/", 1)[-1], "building": bool(BUILDING.search(clean(p.title) + " " + text[:4000])),
                    "words": sorted(set(p.words))[:4000]}
    except urllib.error.HTTPError as e:
        return {"up": False, "code": e.code}
    except Exception as e:
        return {"up": False, "code": 0, "error": type(e).__name__}


def host(u): return re.sub(r"^www\.", "", urllib.request.urlparse(u).netloc.lower())
def clean(s): return re.sub(r"\s+", " ", html.unescape(s or "")).strip()[:200]


def similarity(a, b):
    a, b = set(a or []), set(b or [])
    return len(a & b) / len(a | b) if a | b else 1.0


def major_change(old, new):
    """Compare two snapshots. Return a short description of a major change, or None."""
    if not old: return None
    if old["up"] and not new["up"]:
        return "is down" if new["code"] else "can't be reached"
    if not new["up"]: return None
    if not old["up"]: return "is back with a new site" if similarity(old.get("words"), new["words"]) < 0.5 else None
    if new["building"] and not old.get("building"): return "shows a \"coming soon\" page"
    if new["host"] != old.get("host"): return "now goes to " + new["host"]
    sim = similarity(old.get("words"), new["words"])
    if sim < 0.5 and (new["title"] != old.get("title") or new["logo"] != old.get("logo")):
        return "has a new look"
    if sim < 0.25: return "has a new look"
    return None


def registered(domain):
    tld = domain.rsplit(".", 1)[-1]
    if tld not in RDAP: return None
    try:
        with urllib.request.urlopen(urllib.request.Request(RDAP[tld].format(domain), headers={"User-Agent": UA}), timeout=20) as r:
            return r.status == 200
    except urllib.error.HTTPError as e:
        return False if e.code == 404 else None
    except Exception:
        return None


def likely_names(name):
    """Addresses a campaign might use: lastname2028.com, firstlast2028.com, firstlast.com, lastnameforpresident.com"""
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower().replace(".", "")
    parts = [p for p in plain.split() if p not in ("jr", "sr", "ii", "iii")]
    first, last = parts[0], parts[-1].replace("-", "")
    return [f"{last}2028.com", f"{first}{last}2028.com", f"{first}{last}.com", f"{last}forpresident.com"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sites", default=ROOT / "data" / "websites.csv")
    ap.add_argument("--state", default=ROOT / "data" / "website-watch.json")
    ap.add_argument("--news", default=ROOT / "public" / "data" / "news.csv")
    ap.add_argument("--today", default=datetime.date.today().isoformat())
    ap.add_argument("--no-likely", action="store_true", help="skip the likely campaign addresses")
    a = ap.parse_args()

    cfg = json.loads((ROOT / "config" / "model.json").read_text(encoding="utf-8"))
    party = {n: p for p, d in cfg["stage2"]["parties"].items() for n in d["lanes"]}
    tracked = list(cfg["stage1"]["standing"])
    state_path = pathlib.Path(a.state)
    state = json.loads(state_path.read_text(encoding="utf-8")) if state_path.exists() else {"sites": {}, "likely": {}}
    news_path = pathlib.Path(a.news)
    news = list(csv.DictReader(news_path.open(encoding="utf-8")))
    counted = {r["candidate"] for r in news if r.get("signal") == "website"}
    report, added = [], []

    for row in csv.DictReader(open(a.sites, encoding="utf-8")):
        name, url = row["candidate"].strip(), row["url"].strip()
        if not url or name not in tracked: continue
        s = state["sites"].setdefault(url, {"candidate": name})
        snap = fetch(url)
        change = major_change(s.get("base"), snap)
        if not s.get("base"):
            s["base"] = snap; report.append(f"- {name}: first look at {url} ({'up' if snap['up'] else 'down'})")
        elif change and s.get("pending") == change:
            # Seen twice in a row: it counts
            s.pop("pending"); s["base"] = snap; s["last_change"] = {"date": a.today, "what": change}
            report.append(f"- **{name}**: {url} {change} (confirmed)")
            if name not in counted:
                counted.add(name)
                added.append({"date": a.today, "candidate": name, "party": party.get(name, ""), "type": "news", "status": "",
                              "signal": "website", "state": "", "headline": f"{name.split(' ', 1)[-1]}'s website {change}",
                              "source": "Website check", "source_url": url, "impact": "0"})
        elif change:
            s["pending"] = change; report.append(f"- {name}: {url} {change} (will count if it's the same tomorrow)")
        else:
            if s.pop("pending", None): report.append(f"- {name}: {url} back to normal, nothing counted")
            if snap["up"] and s["base"].get("up"): s["base"] = snap      # follow small edits so they add up slowly
        s["checked"] = a.today

    if not a.no_likely:
        for name in tracked:
            for dom in likely_names(name):
                reg = registered(dom)
                if reg is None: continue
                old = state["likely"].get(dom)
                live = fetch("https://" + dom)["up"] if reg else False
                now = {"candidate": name, "registered": reg, "live": live}
                if old and (reg and not old["registered"]): report.append(f"- {name}: **{dom}** was just registered (not counted)")
                if old and (live and not old["live"]): report.append(f"- {name}: **{dom}** now has a live site (not counted)")
                state["likely"][dom] = now

    if added:
        with news_path.open("a", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(news[0].keys()) if news else list(added[0])); [w.writerow(r) for r in added]
    state_path.parent.mkdir(parents=True, exist_ok=True)
    state_path.write_text(json.dumps(state, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    print(f"## Website check, {a.today}\n")
    print("\n".join(report) if report else "No major changes.")
    if added: print(f"\nAdded {len(added)} website change{'s' if len(added) > 1 else ''} to news.csv.")


if __name__ == "__main__":
    sys.exit(main())
