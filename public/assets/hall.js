/* Potential Presidency Hall: a history of finished journeys. A name enters once their 2028 story ends:
   ran for another office, ruled out a run, or ended a campaign. Each entry keeps its Presidential Probability card,
   in black and white, with a plaque. Past cycles (2020, 2024) can be added to CYCLES as their own lists. */
const HALL_PLAQUES = {
  "Alexandria Ocasio-Cortez": { text: "Alexandria Ocasio-Cortez was widely expected to run for higher office in 2028. After New York Sen. Chuck Schumer announced his retirement, AOC decided to run for Senate instead of President of the United States. She declared on December 8, 2026.",
    src: [["CBS News reported", "https://www.cbsnews.com/news/alexandria-ocasio-cortez-aoc-senate-race-chuck-schumer/"], ["The Associated Press also reported", "https://www.washingtontimes.com/news/2026/dec/8/rep-alexandria-ocasio-cortez-announces-2028-campaign-replace-sen/"]] },
  "Gretchen Whitmer": { text: "Gretchen Whitmer was widely considered a potential Democratic candidate after winning the governorship of Michigan twice by comfortable margins. In May 2026, she said she would not run for president, then walked those comments back. On December 10, 2026, she ruled it out in an interview with The Associated Press: “I'm not going to change my mind. I am not running for president in 2028.”",
    src: [["The Washington Post reported", "https://www.washingtonpost.com/politics/2026/12/10/michigan-gov-gretchen-whitmer-rules-out-presidential-run/"], ["The Hill also reported", "https://thehill.com/homenews/campaign/6271049-gretchen-whitmer-2028-presidential-election-prospects/"]] },
  "Tucker Carlson": { text: "Tucker Carlson was watched as a possible outsider candidate after breaking with the Republican Party in 2026 and saying he wanted voters to have “an option of some kind” in 2028. In June 2026, he said on a livestream that he didn't want to run for president. On December 14, 2026, he told Politico Playbook he has “no interest” in running and no plans to.",
    src: [["POLITICO reported", "https://www.politico.com/newsletters/playbook/2026/12/14/tucker-carlsons-miami-vise-01209223"], ["Forbes also reported", "https://www.forbes.com/sites/saradorn/2026/12/14/tucker-carlson-rules-out-2028-run-as-he-bashes-rubio/"]] }
};
// The mark beside each entry: a pink check for a run for another office, a red X for dropping out or not running
const hallStatus = c => c.other ? { cls: "pink", mark: "✓", text: c.other.short, date: c.other.date }
  : c.status === "dropped" ? { cls: "red", mark: "✕", text: "Ended campaign", date: c.statusDate }
  : { cls: "red", mark: "✕", text: "Did not run", date: c.statusDate };
const hallDate = c => String((c.other || {}).date || c.statusDate || "");
const hallEntries = M => M.all.filter(c => isOut(c)).sort((a, b) => hallDate(b).localeCompare(hallDate(a)) || a.name.localeCompare(b.name));
function hallHTML(M){
  const list = hallEntries(M);
  const item = c => { const h = HALL_PLAQUES[c.name], s = hallStatus(c);
    return `<div class="sh-item">${probCard(c, M)}<div class="sh-plaque"><div class="pp-check ${s.cls}"><i>${s.mark}</i>${s.text}${s.date ? ` · ${medDate(s.date)}` : ""}</div>
      <p>${h ? h.text : c.meta.bio}${h && h.src ? " " + h.src.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join(". ") + "." : ""}</p></div></div>`; };
  return `<div class="sh-group"><h2 class="ev-h">2028 <span>${list.length}</span></h2>
    <div class="sh-grid">${list.map(item).join("")}</div></div>`;
}
