"""Check public/data/polls.csv, the one master file for every poll, and save a dated backup.

To add a poll, add its rows at the bottom of public/data/polls.csv (one row per candidate).
poll_id, pollster_id and date_entered can be left blank: this fills them in.
    poll_id       the poll's number, in the order polls were entered (1, 2, 3 ...)
    pollster_id   the pollster's fixed number, in the order pollsters were first entered
    date_entered  the day the poll was added to the file
    location      National, or a state's two-letter code for a poll of one state
Then run:
    python tools/merge_polls.py
(The GitHub Polls workflow runs it for you whenever polls.csv changes.)

A file with a problem is reported by line and nothing is written.
After a clean check, a copy of the file is saved to backups/polls/polls_YYYY-MM-DD.csv
(one copy per day, holding that day's latest version).
"""
import csv, datetime, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
MASTER = ROOT / "public" / "data" / "polls.csv"
BACKUPS = ROOT / "backups" / "polls"
COLUMNS = ["poll_id", "pollster_id", "pollster", "date_entered", "start_date", "end_date", "release_date", "location",
           "race", "matchup", "population", "total_sample", "sample_type", "moe", "candidate", "party", "pct", "rounded", "source_url"]
REQUIRED = ["pollster", "start_date", "end_date", "location", "race", "candidate", "pct"]
SAME_FOR_WHOLE_POLL = ["pollster", "start_date", "end_date", "release_date", "location", "date_entered"]
NOT_A_CANDIDATE = {"undecided", "unsure", "not sure", "someone else", "other", "others", "none"}
RACES = {"dem_primary", "rep_primary", "general", "senate", "house", "governor"}
STATES = set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split())


def today():
    try:
        from zoneinfo import ZoneInfo
        return datetime.datetime.now(ZoneInfo("America/New_York")).date().isoformat()
    except Exception:
        return datetime.date.today().isoformat()


def is_date(s):
    return len(s) == 10 and s[4] == "-" and s[7] == "-" and s.replace("-", "").isdigit()


def read():
    with MASTER.open(newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        head = [h.strip() for h in (reader.fieldnames or [])]
        missing = [c for c in COLUMNS if c not in head]
        rows = [{c: (r.get(c) or "").strip() for c in COLUMNS} for r in reader if any((v or "").strip() for v in r.values() if isinstance(v, str))]
    return rows, missing


def fill(rows):
    """Number new polls and pollsters, and date them. Rows of one new poll sit together and share pollster, dates and location."""
    pollster_ids, next_pollster = {}, 1
    for r in rows:
        if r["pollster_id"].isdigit():
            pollster_ids.setdefault(r["pollster"], int(r["pollster_id"]))
            next_pollster = max(next_pollster, int(r["pollster_id"]) + 1)
    next_poll = max([int(r["poll_id"]) for r in rows if r["poll_id"].isdigit()] or [0]) + 1
    filled, prev_key, stamp = 0, None, today()
    for r in rows:
        r["location"] = "National" if r["location"].lower() in ("national", "us", "usa", "") else r["location"].upper()
        if not r["poll_id"]:
            key = (r["pollster"], r["start_date"], r["end_date"], r["location"], r["release_date"])
            if key != prev_key:
                poll, prev_key = str(next_poll), key
                next_poll += 1
            r["poll_id"] = poll
            filled += 1
        else:
            prev_key = None
        if not r["pollster_id"] and r["pollster"]:
            if r["pollster"] not in pollster_ids:
                pollster_ids[r["pollster"]] = next_pollster
                next_pollster += 1
            r["pollster_id"] = str(pollster_ids[r["pollster"]])
            filled += 1
        if not r["date_entered"]:
            r["date_entered"] = stamp
            filled += 1
    return filled


def check(rows):
    problems, seen, polls, by_pollster, by_id = [], {}, {}, {}, {}
    for i, r in enumerate(rows, start=2):
        where = f"polls.csv line {i}"
        for col in REQUIRED:
            if not r[col]:
                problems.append(f"{where}: {col} is empty")
        for col in ("poll_id", "pollster_id"):
            if not r[col].isdigit():
                problems.append(f"{where}: {col} should be a whole number, not {r[col]!r}")
        for col in ("date_entered", "start_date", "end_date", "release_date"):
            if r[col] and not is_date(r[col]):
                problems.append(f"{where}: {col} should look like 2026-11-16, not {r[col]!r}")
        if r["start_date"] and r["end_date"] and r["start_date"] > r["end_date"]:
            problems.append(f"{where}: start_date is after end_date")
        if r["location"] != "National" and r["location"] not in STATES:
            problems.append(f"{where}: location should be National or a two-letter state code like ID, not {r['location']!r}")
        try:
            v = float(r["pct"])
            if not 0 <= v <= 100:
                problems.append(f"{where}: pct {v} is outside 0 to 100")
        except ValueError:
            problems.append(f"{where}: pct should be a number, not {r['pct']!r}")
        if r["race"] and r["race"].split(":")[0] not in RACES:
            problems.append(f"{where}: race {r['race']!r} isn't one of {', '.join(sorted(RACES))}")
        if r["race"] == "general" and not r["matchup"]:
            problems.append(f"{where}: general election rows need a matchup, like vance-ocasio-cortez")
        if not r["party"] and r["candidate"].lower() not in NOT_A_CANDIDATE:
            problems.append(f"{where}: party is empty (only Undecided or Someone else rows can leave it blank)")
        if r["party"] and r["party"] not in ("D", "R", "I", "L", "G", "O"):
            problems.append(f"{where}: party should be D, R, I, L, G or O")
        # one pollster, one number
        if r["pollster"] in by_pollster and by_pollster[r["pollster"]] != r["pollster_id"]:
            problems.append(f"{where}: {r['pollster']} is pollster_id {by_pollster[r['pollster']]} elsewhere, not {r['pollster_id']}")
        if r["pollster_id"] in by_id and by_id[r["pollster_id"]] != r["pollster"]:
            problems.append(f"{where}: pollster_id {r['pollster_id']} already belongs to {by_id[r['pollster_id']]}")
        by_pollster.setdefault(r["pollster"], r["pollster_id"]); by_id.setdefault(r["pollster_id"], r["pollster"])
        # one poll, one set of details
        first = polls.setdefault(r["poll_id"], (i, r))
        for col in SAME_FOR_WHOLE_POLL:
            if first[1][col] != r[col]:
                problems.append(f"{where}: poll {r['poll_id']} has {col} {first[1][col]!r} on line {first[0]}, but {r[col]!r} here")
                break
        key = (r["poll_id"], r["race"], r["matchup"], r["candidate"])
        if key in seen:
            problems.append(f"{where}: {r['candidate']} is listed twice for the same question in poll {r['poll_id']} (line {seen[key]})")
        seen[key] = i
    return problems


def backup(text):
    """Keep one dated copy per day. A later update on the same day replaces that day's copy."""
    BACKUPS.mkdir(parents=True, exist_ok=True)
    latest = sorted(BACKUPS.glob("polls_*.csv"))
    if latest and latest[-1].read_text(encoding="utf-8") == text:
        return None
    path = BACKUPS / f"polls_{today()}.csv"
    path.write_text(text, encoding="utf-8")
    return path


def merge(verbose=True):
    rows, missing = read()
    if missing:
        print("polls.csv is missing columns:", ", ".join(missing), file=sys.stderr)
        return False
    filled = fill(rows)
    problems = check(rows)
    if problems:
        print("Polls not saved. Fix these first:", *problems, sep="\n  ", file=sys.stderr)
        return False
    with MASTER.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    saved = backup(MASTER.read_text(encoding="utf-8"))
    if verbose:
        polls = {r["poll_id"]: r["location"] for r in rows}
        print(f"polls.csv: {len(polls)} polls ({sum(1 for v in polls.values() if v != 'National')} of one state), {len(rows)} rows"
              + (f", filled in {filled} blank cells" if filled else "") + (f". Backup: {saved.relative_to(ROOT)}" if saved else ""))
    return True


if __name__ == "__main__":
    sys.exit(0 if merge() else 1)
