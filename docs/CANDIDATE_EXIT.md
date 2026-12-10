# Candidate exit procedure

Runs whenever Jayson says a presidential candidate is out of the 2028 race. Goal: nothing on the site looks out
of date, and it's done fast. The trigger phrases and what each one means:

| He says | Status in `public/data/news.csv` | On the site |
|---|---|---|
| "X dropped out" / "X ended their campaign" | `dropped` | Leaves the lineup, enters the Potential Presidency Hall with a red ✕ "Ended campaign" |
| "X isn't running" / "X ruled it out" | `ruled_out` | Leaves the lineup, enters the hall with a red ✕ "Did not run" (the model keeps the ruled-out weight in case they change their mind) |
| "X is running for Senate" (or another office) | `other_office` | Leaves the lineup, 100% No, enters the hall with a pink ✓ "Running for Senate" (AOC, Dec 8, 2026) |

## 1. Confirm and look

1. Confirm the news: two high-quality sources, or direct reporting from a trusted outlet. Note the date of the announcement.
2. `python3 tools/candidate_audit.py "Full Name"` lists everything that names them: status, model, color, profile, matchup pages, every picture they're in (with how to change it), and other text.

## 2. Data

1. Add a row to `public/data/news.csv` with the status, the announcement date, a headline, and both sources.
2. `other_office` only: add them to `OTHER_OFFICE` in `public/assets/market.js` (label, race, button text, date, link to their race).
3. All three statuses leave the lineup automatically (`market.js` moves them from `M[party]` to `M.other`). `dropped` only, the first time it happens: freeze their final Viability Market on the exit date on their card.
4. Write their plaque in `HALL_PLAQUES` in `public/assets/hall.js`: what was expected, what happened, the date, in the site's voice. Sources go in as linked attribution phrases ("CBS News reported").

## 3. Model

1. `cd engine && python3 -m ktr run --env live`, then `python3 tools/sync_fallback.py` and `python3 -m unittest discover -s tests`.
   Their chance to run goes to 0 (`other_office`, `dropped`) or the ruled-out weight; the primary simulations pass their support on.
2. Polls stay. Their past polls and poll averages are a record.
3. If they were a front-runner (Harris, Vance, Rubio): check everything that names a leader. That means the home page Current Outlook, the Delegate Tracker,
   the Viability Market leader text, the Electoral Vote Tracker and forecast matchups, Window Pane and methodology examples. Search the audit's TEXT list for
   "front", "leader", "leads".

## 4. Pictures and fixed lineups

For each line under IMAGES in the audit:

- Replacement: same party, the next person by Presidential Probability who has a photo, unless Jayson names someone.
- Colors always come from `public/assets/nav.js`; never pick one by eye.
- Main share image: `python3 tools/thumbs/og_swap.py "Old Name" "New Name"` (also bumps `?v=` so link previews refresh).
- Matchups cards: change the name in `EX` (Primary Map) or the matchup names (Hypothetical) in `tools/thumbs/gen.js`.
- Share images: change the photo placeholder and name in `tools/thumbs/templates/*.html`.
- Then `NODE_PATH=$(npm root -g) node tools/thumbs/build.js --dry`, look at `tools/thumbs/out/`, and run it without `--dry` to publish.
- Home page hero fan: the `const hero = [...]` list in `public/index.html`.
- Update `tools/thumbs/manifest.json` (and `og-slots.json` is updated by `og_swap.py`).

## 5. What stays

- After launch, head-to-head matchup pages stay up, along with their polls. AOC's were removed only because the site wasn't public yet.
- Their profile page stays, with the status shown on it.
- The Dropout Chain drops them by itself on the next model run (their nomination chance goes to 0, so they leave the pool). If they are in the Dropout Chain share image (`tools/thumbs/templates/tool-dropout-chain.html`), swap them there like any other share image.

## 6. Finish

`python3 tools/candidate_audit.py "Full Name"` again, page checks (`node tools/check_pages.mjs`), `python3 tools/build_standalone.py`,
commit, push, and send `standalone/unlockthecount.html`.
