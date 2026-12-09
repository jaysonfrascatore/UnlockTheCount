/* Potential Presidency Hall: a history of finished journeys. A name enters once their 2028 story ends:
   ran for another office, ruled out a run, or ended a campaign. Each entry keeps its Presidential Probability card,
   in black and white, with a plaque. Past cycles (2020, 2024) can be added to CYCLES as their own lists. */
const HALL_PLAQUES = {
  "Alexandria Ocasio-Cortez": { text: "Alexandria Ocasio-Cortez was widely expected to run for higher office in 2028. After New York Sen. Chuck Schumer announced his retirement, AOC decided to run for Senate instead of President of the United States. She declared on December 8, 2026.",
    src: [["CBS News reported", "https://www.cbsnews.com/news/alexandria-ocasio-cortez-aoc-senate-race-chuck-schumer/"], ["The Associated Press also reported", "https://www.washingtontimes.com/news/2026/dec/8/rep-alexandria-ocasio-cortez-announces-2028-campaign-replace-sen/"]] }
};
// The mark beside each entry: a pink check for a run for another office, a red X for dropping out or not running
const hallStatus = c => c.other ? { cls: "pink", mark: "✓", text: c.other.short, date: c.other.date }
  : c.status === "dropped" ? { cls: "red", mark: "✕", text: "Ended campaign" }
  : { cls: "red", mark: "✕", text: "Did not run" };
const hallEntries = M => M.all.filter(c => isOut(c)).sort((a, b) => String((b.other || {}).date || "").localeCompare(String((a.other || {}).date || "")) || a.name.localeCompare(b.name));
function hallHTML(M){
  const list = hallEntries(M);
  const item = c => { const h = HALL_PLAQUES[c.name], s = hallStatus(c);
    return `<div class="sh-item">${probCard(c, M)}<div class="sh-plaque"><div class="pp-check ${s.cls}"><i>${s.mark}</i>${s.text}${s.date ? ` · ${medDate(s.date)}` : ""}</div>
      <p>${h ? h.text : c.meta.bio}${h && h.src ? " " + h.src.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join(". ") + "." : ""}</p></div></div>`; };
  return `<div class="sh-group"><h2 class="ev-h">2028 <span>${list.length}</span></h2>
    <div class="sh-grid">${list.map(item).join("")}</div></div>`;
}
