# Polls

All polls live in one file: `public/data/polls.csv`. One row per candidate. A poll with 20 candidates is 20 rows that share one `poll_id`.

## Adding a poll

1. Open `public/data/polls.csv` on GitHub and click the pencil (or download it, add rows in Google Sheets or Excel, and upload it back with **Add file › Upload files**).
2. Add the new rows **at the bottom**. Leave `poll_id`, `pollster_id` and `date_entered` blank: they fill in by themselves.
3. Commit to `main`. The **Polls** workflow checks the file, fills in the blanks, saves a dated backup and deploys. A red X on the Actions page means something is wrong, and the log names the line.
4. For a primary poll, also run **Actions › Model › Run workflow › live** so the candidate odds, the primary simulation and the Dropout Chain pick it up.

## Columns

| Column | What goes in it |
|---|---|
| poll_id | The poll's number, in the order polls were entered: 1, 2, 3 ... Blank on new rows. |
| pollster_id | The pollster's fixed number, in the order pollsters were first entered. Emerson College is 6 on every Emerson poll. Blank on new rows. |
| pollster | Spelled exactly as in `pollsters.csv`, so the grade matches. A pollster with no grade counts at 0.25. |
| date_entered | The day the poll was added to the file. Blank on new rows. |
| start_date, end_date | The days in the field: `2026-12-14`. Polls that start before tracking began (2026-10-28) are kept but not counted. |
| release_date | The day it came out. A poll released 15 or more days after fieldwork is dated by its release. |
| location | `National`, or a state's two-letter code for a poll of one state: `ID`. State polls show on the Polls map and never count toward the national averages. |
| race | `dem_primary`, `rep_primary`, `general` or `senate`. |
| matchup | Only for `general` and `senate`: Republican first, then Democrat, `vance-buttigieg`. |
| population | Who answered the question: `Democratic primary voters (n=531)`. |
| total_sample | The full sample: `1027`. |
| sample_type | `LV`, `RV`, `Voters` or `Adults`. |
| moe | Margin of error for the full sample: `3.7`. Blank if not published. |
| candidate | Full name, the same way every time: `Alexandria Ocasio-Cortez`, `JD Vance`, `Donald Trump Jr.` |
| party | `D` or `R`. Blank only for `Undecided` or `Someone else`. |
| pct | The number published: `17` or `17.6`. |
| rounded | `0` almost always. `1` only if the pollster rounded a number it also published with decimals. |
| source_url | The pollster's own release when possible. |

A new name joins the candidate lineup only after three polls.

## Backups

The check saves a copy of the file to `backups/polls/polls_YYYY-MM-DD.csv` whenever the file changes: one copy per day, holding that day's latest version. To roll back, copy a backup over `public/data/polls.csv` and commit.

On a computer, run `python tools/sync_fallback.py` after editing. It does the same check, fill-in and backup.
