# Unlock The Count

Follow the 2028 Presidential Election with every possibility along the way. From campaigns, polls, forecasts, and newsworthy trackers, there's always something new to unlock.

## Folder layout

- `public/`: the website. Everything in here goes live.
- `config/model.json`: every weight and rule the model uses, in one file.
- `engine/`: the Python model (Stage 1 and Stage 2), its tests, and the staging/live commands.
- `tools/`: helper scripts. Never published.
- `.github/workflows/model.yml`: runs the model on GitHub every day.
- `wrangler.jsonc`: Cloudflare settings (live and staging).

## One-time setup

1. Install Node.js (the LTS version) from nodejs.org.
2. Open a terminal in this folder and sign in to Cloudflare:

       npx wrangler login

## Publish the site (first time and every update)

1. Edit files in `public/`.
2. If you added rows to `public/data/polls.csv` or changed `pollsters.csv`, run (on GitHub this runs by itself):

       python tools/sync_fallback.py

3. Deploy:

       npx wrangler deploy

The site updates worldwide in a few seconds. The first deploy prints a free
`*.workers.dev` address. Add your own domain in the Cloudflare dashboard under
Workers & Pages > unlockthecount > Settings > Domains & Routes.

## Preview before you publish

    npx wrangler dev

Opens the site at http://localhost:8787 so you can click through it first.

## Undo a bad deploy

Cloudflare keeps past versions. In the dashboard, open
Workers & Pages > unlockthecount > Deployments and roll back to an earlier one.


## The model (Python)

The model runs in two stages, each a chain:

    Part 1, Presidential Probability:  news or a quote -> stated weights -> chance they declare -> 11,111 seeded simulations
    Part 2, Viability Market:          declaration -> early states and Super Tuesday -> nomination

Part 1 also runs live in the browser (assets/market.js builds the numbers, assets/count.js draws the pages),
so the site works with no server. The simulations are seeded by each candidate's name, so Python and the
browser get the same count.
Stage 2 runs 11,111 simulated primaries, so it runs in Python and writes `public/data/primary.json`.

### Set up once

    pip install -r requirements.txt

### Every run

From the `engine/` folder:

    python -m ktr run --env staging    # test run: writes build/staging/, nothing live changes
    python -m ktr report               # read what changed
    python -m ktr site                 # build a full test copy of the site in build/site-staging/
    python -m ktr promote              # happy with it? publish that run to public/data/

or `python -m ktr run --env live` to run and publish in one step.
Options: `--date 2026-11-20` scores as of that day, `--sims 3000` for a quick run.

Publishing never rewrites history: it only adds Presidential Probability rows for finished days that
aren't in `public/data/launch-log.csv` yet. Each row records the method version (`v3`).
When you change a Stage 1 weight, bump `stage1.method` in `config/model.json`.

### Tests

    cd engine
    python -m unittest discover -s tests -v

They check the Statement Scale rules, the Contender label at 64.9%, the 11,111-run Monte Carlo, that history is append-only, that the
simulator adds up, and (with Node.js installed) that the Python engine and the website's
JavaScript give the same numbers for every candidate on every day, with the same weights.

### On GitHub and Cloudflare

- Cloudflare deploys the site straight from this repository. Connect it once: Cloudflare dashboard >
  Workers & Pages > Create > Import a repository > UnlockTheCount. It reads `wrangler.jsonc` and serves
  `public/`. Every change to `main` goes live in about a minute; any other branch gets its own preview address,
  which is the staging site.
- Every morning, the Model workflow runs the tests and a staging run. The report shows on the Actions page.
- To publish new numbers: Actions > Model > Run workflow > target: live. It commits the numbers to `main`,
  and Cloudflare deploys them.

## Page checks

    node tools/check_pages.mjs          # day and night mode
    node tools/check_pages.mjs light    # day mode only

Opens every page on a computer and a phone and checks for script errors, sideways scrolling, the
theme's colors (day: #e7ecef and #5a189a), leftover old colors, and text contrast (WCAG AA).
Needs Node.js and Playwright.

## Candidate pages

Every candidate has a profile at `candidates/<id>/` and a Viability Market at `candidates/<id>/market/`.
After adding a candidate to `config/model.json`, run:

    python tools/build_candidate_pages.py

## Trackers: legislation

A whip count for every big bill: all 100 senators and every House member, like The 29th Vote.
Everything lives in `public/data/legislation/`:

- `bills.csv`: one row per bill. Each party's starting point in each chamber (0 to 1), whether the
  Senate needs 60 or a simple majority, and the chance the President signs it.
- `positions.csv`: one row per vote, statement or signal. Columns: date, bill, chamber (house/senate),
  bioguide (the member's ID from members.csv), member, kind, reading (−1 to +1), note, source, source_url.
  - `vote`: a recorded vote on the bill itself. It locks the member (1 yes, −1 no, 0 didn't vote).
  - `statement` (weight 2.00): their public position. The latest one stands.
  - `priorVote` (1.00): how they voted on a similar bill before.
  - `leadership` and `policy` (0.50 each).
- `members.csv`: all 535 members. Refresh it with `python -m ktr members` (needs pyyaml).
- `log.csv`: the daily history. Append-only; never edit past rows.

To update: add rows to `positions.csv`. The page recomputes as soon as it loads. Then
`python -m ktr legislation --env live` logs the day (the daily workflow does this too, as part of every run).
To add a bill: add a row to `bills.csv` with the next `order` number.


## Photos

Candidate photos go in `public/photos/`, named by last name: `Ossoff.png`, `Rubio.png`, `Vance.png`.
Two-word last names use an underscore (`Van_Hollen.png`), hyphens stay (`Ocasio-Cortez.png`), and
Donald Trump Jr. is `Trump_Jr.png`. PNG, WEBP or JPG all work, and PNG wins if there are two.
Drop a file in and push; it shows up on the next load. Anyone without a photo shows their initials.

Current field: Ossoff, Ocasio-Cortez, Buttigieg, Harris, Kelly, Newsom, Beshear, Shapiro, Pritzker,
Booker, Whitmer, Rubio, Vance, DeSantis, Carlson, Trump_Jr, Cruz, Youngkin, Hawley.

## The Daily Unlock

What happened in the 2028 field each day, at `daily-unlock/` (first item under Candidate Watch). Each month has its own
page (`daily-unlock/2026-12/`) and each year a page that lists its months (`daily-unlock/2026/`).

- Items come from `public/data/news.csv` (candidate rows and election rows from November 2026 on).
- `public/data/daily-unlock.csv`: one row per daily news check. Columns: date, checked (time), summary, added
  (`YYYY-MM-DD Full Name`, separated by `;`), moved, left_out (separated by `|`).
- `public/data/monthbook/YYYY-MM.md`: the monthly summary. The header holds `blurb:` (the month card) and
  `notable:` lines (`date | title | note`). Below it, plain paragraphs; `[text](url)` makes a link. Edit it any time.
- `python3 tools/build_daily_unlock.py` makes the page folders. `tools/sync_fallback.py` runs it, so a new month's page
  appears with the first daily check of that month.

## Viewer’s Vote

The weekly reader poll at `viewers-vote/`, with a card on the home page (under the stats) and on Unlock The Data.

- Two questions: party (Democrat, Republican or Independent) and a primary pick. (A Trump job approval question ran
  through Dec. 20, 2026; those answers stay in the vote records.) Independents see
  both primaries side by side and pick from one. Undecided is on both ballots.
- Weeks run Monday 12:00 a.m. to Sunday 11:59 p.m. Eastern. One vote per device per week (a random code in the browser and
  a cookie), and at most 25 votes per network per week.
- The ballot is everyone in `public/data/primary.json` who is still in the race, ordered by Presidential Probability. A
  candidate who drops out, rules out a run or runs for another office leaves the ballot on the next deploy.
- Results show once 25 votes are in for the week. The weekly goal climbs 50, 75, 100, 150, 300, 500, 750, 1,000; after
  1,000 the page says the goal has been reached and voting stays open.
- The average across weeks: each week counts by its votes, capped at twice a typical week, and a week under 25 votes
  counts at half. Inside a week, no single day counts for more than twice a typical day.
- The vote server is `worker/index.js` (a Cloudflare Worker with one Durable Object and its own SQLite database, set up in
  `wrangler.jsonc`). Cloudflare creates the database on the first deploy; there's nothing to set up by hand.
- Every day at 05:20 UTC the **Viewer's Vote** workflow saves `public/data/viewers-vote/`: `votes.csv` (every vote, no
  device data), `weeks.csv` (totals and winners by week), `weekly.csv` (each candidate by week, split by D, R and I),
  `candidates.csv` (all-time totals), `daily.csv` and `hourly.csv` (Eastern Time). The live files are also at
  `https://unlockthecount.com/api/vote/export/<name>.csv`.
- Testing on a computer: `npx wrangler dev` serves the site and the vote server at `localhost:8787`.

## In the News

The In the News page reads `public/data/press.csv`. Add one row per story:

```
year,date,outlet,project,summary,url
2027,2027-01-14,Politico,Unlock The Count,"One or two sentences on what they covered.",https://...
```

`date` is optional (YYYY-MM-DD). Leave `url` empty and the row shows without a link. Newest rows sort to the top.
Run `python tools/sync_fallback.py` after editing so the offline copy matches.

## Polls

All polls live in one file, `public/data/polls.csv`. Add new rows at the bottom; `poll_id`, `pollster_id` and `date_entered` fill in by themselves.
The Polls workflow checks the file, saves a dated copy to `backups/polls/` and deploys. [docs/POLLS.md](docs/POLLS.md) lists every column.

## Candidate exits

When a presidential candidate drops out, rules out a run or runs for another office, follow [docs/CANDIDATE_EXIT.md](docs/CANDIDATE_EXIT.md). `tools/candidate_audit.py` lists everywhere they appear, and `tools/thumbs/` rebuilds every thumbnail from source.

## Daily news check

A scheduled task runs every day at 12:07 PM Eastern. It adds fact-based candidate news that meets the two-source rule to `public/data/news.csv`, reruns the model and pushes a commit titled "Daily news check (date)". Status changes (declared, ruled out, dropped out, another office) are reported for confirmation, not applied.

To undo the latest check: `bash tools/undo_last_update.sh` (or pass a commit). It reverts with a new commit, so nothing is lost. Only run it after Jayson answers "are you sure?" with a yes.
