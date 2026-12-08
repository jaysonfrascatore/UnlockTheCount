"""Impeachment Tracker data, built by hand when something changes.

    python tools/impeachment.py build      # writes public/data/impeach/*.csv from the sources below

Where it comes from:
- The House roster: the unitedstates/congress-legislators project on GitHub (legislators-current.yaml),
  which the House Clerk's data feeds. Pass a local copy with --roster, or it downloads the current one.
- Each member's position: the House Clerk's roll calls. Only the members who broke from their party's
  usual vote are listed below; everyone else in that party voted the usual way.

When the 120th Congress is sworn in (January 3, 2027), run `build --congress 120` with the new roster:
members who are still in the House keep their position (matched by their Bioguide ID), new members
start with no public position.
"""
import csv, json, pathlib, sys, unicodedata, urllib.request, argparse

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data" / "impeach"
ROSTER_URL = "https://raw.githubusercontent.com/unitedstates/congress-legislators/main/legislators-current.yaml"
TERRITORIES = {"DC", "PR", "GU", "VI", "AS", "MP"}

# ---------- Roll calls: only the exceptions to each party's usual vote ----------
VOTES = {
    # Trump: H.Res. 1486, motion to table, September 15, 2026 (roll call 298). Passed 232-147, 47 present, 7 not voting.
    "trump-119": {
        "date": "2026-09-15", "roll": "https://clerk.house.gov/Votes/2026298",
        "usual": {"D": "advance", "R": "table", "I": "table"},
        "exceptions": {
            "table":   [("Castor", "FL"), ("Cleaver", "MO"), ("Clyburn", "SC"), ("Cuellar", "TX"), ("Davis", "NC"), ("Figures", "AL"), ("Gillen", "NY"),
                        ("Golden", "ME"), ("Gray", "CA"), ("Larsen", "WA"), ("Lee", "NV"), ("McDonald Rivet", "MI"), ("Moskowitz", "FL"), ("Perez", "WA"),
                        ("Riley", "NY"), ("Scholten", "MI"), ("Soto", "FL"), ("Suozzi", "NY")],
            "present": [("Aguilar", "CA"), ("Bell", "MO"), ("Beyer", "VA"), ("Bishop", "GA"), ("Bynum", "OR"), ("Case", "HI"), ("Casten", "IL"), ("Clark", "MA"),
                        ("Conaway", "NJ"), ("Costa", "CA"), ("Davids", "KS"), ("DelBene", "WA"), ("Foster", "IL"), ("Goldman", "NY"), ("Gonzalez", "TX", "D"),
                        ("Goodlander", "NH"), ("Himes", "CT"), ("Horsford", "NV"), ("Houlahan", "PA"), ("Hoyer", "MD"), ("Jeffries", "NY"), ("Kaptur", "OH"),
                        ("Latimer", "NY"), ("Levin", "CA"), ("Lieu", "CA"), ("Lofgren", "CA"), ("McBath", "GA"), ("McClellan", "VA"), ("McCollum", "MN"),
                        ("Morelle", "NY"), ("Mrvan", "IN"), ("Neal", "MA"), ("Pallone", "NJ"), ("Pappas", "NH"), ("Pelosi", "CA"), ("Pou", "NJ"),
                        ("Schneider", "IL"), ("Schrier", "WA"), ("Sewell", "AL"), ("Stanton", "AZ"), ("Subramanyam", "VA"), ("Sykes", "OH"), ("Tran", "CA"),
                        ("Veasey", "TX"), ("Walkinshaw", "VA"), ("Waters", "CA"), ("Massie", "KY")],
            "nv":      [("Donalds", "FL"), ("Dunn", "FL"), ("Garamendi", "CA"), ("Hoyle", "OR"), ("Mills", "FL"), ("Smith", "WA", "D"), ("Tiffany", "WI")],
        },
        "expect": {"table": 232, "advance": 147, "present": 47, "nv": 7},
    },
    # Hegseth: H.Res. 1655, motion to refer to the Judiciary Committee, November 10, 2026 (roll call 317). Passed 211-204, 18 not voting.
    "hegseth-119": {
        "date": "2026-11-10", "roll": "https://clerk.house.gov/Votes/2026317",
        "usual": {"D": "advance", "R": "refer", "I": "refer"},
        "exceptions": {
            "advance": [("Massie", "KY")],
            "nv": [("Brownley", "CA"), ("Correa", "CA"), ("Gillen", "NY"), ("Horsford", "NV"), ("Jackson", "IL", "D"), ("Pelosi", "CA"), ("Pettersen", "CO"),
                   ("Stansbury", "NM"), ("Stevens", "MI"), ("Strickland", "WA"), ("Wilson", "FL", "D"), ("De La Cruz", "TX"), ("Dunn", "FL"), ("Fry", "SC"),
                   ("Letlow", "LA"), ("Tiffany", "WI"), ("Van Orden", "WI"), ("Yakym", "IN")],
        },
        "expect": {"refer": 211, "advance": 204, "nv": 18},
    },
}

def norm(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower().replace("-", " ").strip()

def load_roster(path=None):
    import yaml
    text = pathlib.Path(path).read_text(encoding="utf-8") if path else urllib.request.urlopen(ROSTER_URL).read().decode("utf-8")
    rows = []
    for l in yaml.safe_load(text):
        t = l["terms"][-1]
        if t["type"] != "rep" or t["state"] in TERRITORIES:
            continue
        p = {"Democrat": "D", "Republican": "R"}.get(t["party"], "I")
        n = l["name"]
        rows.append({"bioguide": l["id"]["bioguide"], "name": n.get("official_full") or f'{n["first"]} {n["last"]}', "last": n["last"],
                     "party": p, "state": t["state"], "district": t.get("district", 0), "start": t["start"]})
    return sorted(rows, key=lambda r: (r["state"], r["district"]))

def find(roster, last, state, party=None):
    hits = [r for r in roster if r["state"] == state and (norm(r["last"]) == norm(last) or norm(r["last"]).endswith(" " + norm(last)) or norm(last) in norm(r["name"]).split(" ")[-2:]) and (not party or r["party"] == party)]
    if len(hits) != 1:
        raise SystemExit(f"Can't match {last} ({state}{', ' + party if party else ''}): {[h['name'] for h in hits]}")
    return hits[0]

def build(roster_path=None):
    roster = load_roster(roster_path)
    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / "house-119.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(["bioguide", "name", "party", "state", "district", "sworn_in"])
        for r in roster: w.writerow([r["bioguide"], r["name"], r["party"], r["state"], r["district"], r["start"]])
    for key, v in VOTES.items():
        pos = {}
        for r in roster:
            pos[r["bioguide"]] = "new" if r["start"] > v["date"] else v["usual"][r["party"]]
        for k, lst in v["exceptions"].items():
            for item in lst:
                r = find(roster, *item)
                pos[r["bioguide"]] = k
        got = {}
        for k in pos.values(): got[k] = got.get(k, 0) + 1
        # members sworn in after the vote replaced someone who did vote, so the check allows for them
        new = got.pop("new", 0)
        for k, n in v["expect"].items():
            d = got.get(k, 0) - n
            if abs(d) > new: raise SystemExit(f"{key}: {k} is {got.get(k, 0)}, the roll call says {n}")
        with open(OUT / f"{key}.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f); w.writerow(["bioguide", "position"])
            for b, p in pos.items(): w.writerow([b, p])
        print(f"{key}: {dict(sorted(got.items()))} + {new} sworn in after the vote")
    print(f"roster: {len(roster)} members")

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("cmd", choices=["build"]); ap.add_argument("--roster")
    a = ap.parse_args()
    build(a.roster)
