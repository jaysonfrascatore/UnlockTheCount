/* A hypothetical matchup's own page (matchups/<slug>/). Uses the same forecast as the Forecast tab,
   with only this matchup's polls in the poll slot. The page sets window.MATCHUP_SLUG. */
(function () {
  const $ = s => document.querySelector(s);
  const M = MATCHUP_PAGES.find(m => m.slug === window.MATCHUP_SLUG);
  const root = window.PAGE_ROOT || "../../";
  const photo = stem => (window.INLINE_PHOTOS || {})[stem] || `${root}photos/${stem}.webp`;
  const pc = p => (p * 100 >= 99.5 ? ">99" : p * 100 < 0.5 ? "<1" : Math.round(p * 100)) + "%";
  const lastN = n => n.split(" ").slice(-1)[0];
  const MONS = ["Jan.", "Feb.", "March", "April", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];
  const sd = s => { const d = new Date(s + "T12:00:00Z"); return `${MONS[d.getUTCMonth()]} ${d.getUTCDate()}`; };
  const RL = { safeD: "Safe D", likelyD: "Likely D", leanD: "Lean D", toss: "Toss-up", leanR: "Lean R", likelyR: "Likely R", safeR: "Safe R" };

  $("#mpFaces").innerHTML = `
    <figure class="mp-face d"><img src="${photo(M.dPhoto)}" alt="${M.D}"><figcaption>${M.D}<span>Democrat</span></figcaption></figure>
    <div class="mp-vs">vs</div>
    <figure class="mp-face r"><img src="${photo(M.rPhoto)}" alt="${M.R}"><figcaption>${M.R}<span>Republican</span></figcaption></figure>`;
  $("#mpBuild").href = `../?vs=${M.slug.replace("-vs-", "-")}#build`;

  Promise.all([loadCSV(DATA_URL, "polls-fallback"), loadCSV(GRADES_URL, "pollsters-fallback")]).then(([rows, graded]) => {
    GRADES = Object.fromEntries(graded.map(g => [g.pollster, g.grade]));
    const POLLS = buildPolls(rows), PRE = buildPrePolls(rows), key = matchupKey(POLLS.concat(PRE), M);
    const count = key ? POLLS.concat(PRE).filter(p => p.races[key]).length : 0;
    if (count < MATCHUP_MIN_POLLS) {
      // No forecast until there are enough polls of this matchup to show how it's shaping up
      $("#mpOdds").innerHTML = `<div class="mp-wait"><b>Forecast starts after ${MATCHUP_MIN_POLLS} polls</b><span>${count} of ${MATCHUP_MIN_POLLS} polls of ${M.title} so far</span><div class="mp-dots">${Array.from({ length: MATCHUP_MIN_POLLS }, (_, i) => `<i class="${i < count ? "on" : ""}"></i>`).join("")}</div></div>`;
      ["#mpBar", "#mpMap"].forEach(s => $(s).remove());
      $("#mpNote").textContent = `Once ${MATCHUP_MIN_POLLS} polls of this matchup are out, its forecast and map show here, built from the 2024 and 2026 results and this matchup's polls.`;
    }
    const F = count < MATCHUP_MIN_POLLS ? null : runForecast(POLLS, { only: key, trend: false }), sim = F && F.sim, nat = F && F.nat;
    if (F) {
    const dEV = Math.round(sim.mean), rEV = 538 - dEV;
    $("#mpOdds").innerHTML = `
      <div class="mp-odd d"><span>${lastN(M.D)}</span><b>${pc(sim.pD)}</b><em>${dEV} electoral votes on average</em></div>
      <div class="mp-mid"><b>${FC.sims.toLocaleString()}</b><span>simulations</span></div>
      <div class="mp-odd r"><span>${lastN(M.R)}</span><b>${pc(sim.pR)}</b><em>${rEV} electoral votes on average</em></div>`;
    $("#mpBar").innerHTML = `<i style="width:${dEV / 538 * 100}%;background:var(--dem)"></i><i style="flex:1;background:var(--rep)"></i><b class="mk"></b>`;
    const by = Object.fromEntries(F.states.map(s => [s.st, s]));
    $("#mpMap").setAttribute("viewBox", `0 0 ${US_MAP.width} ${US_MAP.height}`);
    $("#mpMap").innerHTML = Object.entries(US_MAP.paths).map(([ab, d]) => { const s = by[ab];
      return `<path d="${d}" fill="${s ? `var(--${s.rating})` : "var(--none)"}" stroke="var(--bg)" stroke-width="1"><title>${s ? `${s.name}: ${RL[s.rating]}, ${lastN(M.D)} ${pc(s.pD)}` : ab}</title></path>`; }).join("");
    $("#mpNote").innerHTML = nat.polls
      ? `Built from the 2024 and 2026 results and this matchup's polls (${nat.polls.margin >= 0 ? lastN(M.D) : lastN(M.R)} +${Math.abs(nat.polls.margin).toFixed(1)}, weight ${nat.pollWeight.toFixed(2)}). National number: ${fmtM(nat.env)}.`
      : key ? `This matchup's polls are more than 30 days old, so right now the forecast comes from the 2024 and 2026 results alone. National number: ${fmtM(nat.env)}.`
        : `No polls of this matchup yet, so this is the forecast from the 2024 and 2026 results alone. National number: ${fmtM(nat.env)}.`;

    }
    // Polls of this matchup
    if (!key) { $("#mpPolls").innerHTML = `<p class="mp-empty">No polls of ${M.title.replace("vs.", "vs.")} yet. They'll show here as soon as one is released.</p>`; return; }
    const lp = latestFor(POLLS, key), a = lp ? averageAsOf(POLLS, key, lp) : { n: 0, list: [] }, D = a.list.find(c => c.party === "D"), R = a.list.find(c => c.party === "R");
    const m = D && R ? D.pct - R.pct : 0;
    const list = POLLS.concat(PRE).filter(p => p.races[key]).sort((x, y) => y.end.localeCompare(x.end));
    $("#mpPolls").innerHTML = (!D || !R ? `<p class="mp-empty">No poll average yet: the polls below were taken before tracking began.</p>` : `
      <div class="mp-avg"><div class="eyebrow">Latest poll average</div><b style="color:${m >= 0 ? "var(--dem)" : "var(--rep)"}">${m === 0 ? "Tied" : `${lastN(m > 0 ? D.name : R.name)} +${Math.abs(m).toFixed(1)}`}</b></div>
      <div class="mp-split"><span class="d" style="width:${D.pct}%">${D.pct.toFixed(0)}%</span><span class="o"></span><span class="r" style="width:${R.pct}%">${R.pct.toFixed(0)}%</span></div>`) + `
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Pollster</th><th>Dates</th><th>Sample</th><th class="num">${lastN(M.D)}</th><th class="num">${lastN(M.R)}</th><th class="num">Margin</th></tr></thead><tbody>${list.map(p => {
        const c = p.races[key], d = c.find(x => x.party === "D"), r = c.find(x => x.party === "R"), mm = d.pct - r.pct;
        return `<tr><td><b>${[...p.sources][0] ? `<a href="${[...p.sources][0]}" target="_blank" rel="noopener">${p.pollster}</a>` : p.pollster}</b></td><td>${sd(p.start)}–${sd(p.fieldEnd || p.end)}${p.late ? `<span class="mp-pre">Released ${sd(p.end)}</span>` : ""}${p.pre ? `<span class="mp-pre">Before the midterms · not in the average</span>` : ""}</td><td>${p.sample ? p.sample.toLocaleString() + " " + (p.sampleType || "") : ""}</td><td class="num">${d.pct}%</td><td class="num">${r.pct}%</td><td class="num" style="color:${mm >= 0 ? "var(--dem)" : "var(--rep)"}">${mm === 0 ? "Tied" : (mm > 0 ? lastN(M.D) : lastN(M.R)) + " +" + Math.abs(mm).toFixed(1)}</td></tr>`; }).join("")}</tbody></table></div>`;
  });
})();
