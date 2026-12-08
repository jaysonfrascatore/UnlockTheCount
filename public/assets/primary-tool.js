/* =========================================================
   UNLOCK THE COUNT: PRIMARY PATH
   The early states through Super Tuesday as one big map.
   Forecast: who's likely to win each contest, from 11,111
   simulations. Predictions: pick the winners yourself, state by
   state or county by county, and watch the nomination odds move.

   Needs: common.js, market.js, count.js, us-map.js, primary-rules.js
   and data/early-counties.json (fallback id "counties-fallback").
   ========================================================= */
(function () {
  const RULES = window.PRIMARY_RULES;
  const TOSS = "#c9a24a";                       // gold: a tossup, left to the simulations
  const SIMS = 11111;
  const TOTAL = { D: 3950, R: 2429 };             // pledged delegates in 2024, about; 2028 totals are set in 2027
  const THRESH = { D: 0.15, R: 0.2 };
  const NAMES = { AL: "Alabama", AR: "Arkansas", CA: "California", CO: "Colorado", IA: "Iowa", ME: "Maine", MA: "Massachusetts", MI: "Michigan",
    MN: "Minnesota", NV: "Nevada", NH: "New Hampshire", NM: "New Mexico", NC: "North Carolina", OK: "Oklahoma", SC: "South Carolina", TN: "Tennessee",
    TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia" };
  const RULE_TEXT = {
    D: "Proportional. A candidate needs 15% to win delegates.",
    R: "Proportional under RNC rules for contests before March 15: a state can set a threshold up to 20% and give every delegate to a candidate over 50%. Modeled that way here."
  };
  const NOTES = { R: { SC: "In 2024, South Carolina gave 29 delegates to the statewide winner and 3 to the winner of each district." } };
  const P1 = v => (v * 100).toFixed(1) + "%", P0 = v => (v * 100 < 1 && v > 0 ? "<1" : Math.round(v * 100)) + "%";
  const NUMF = n => n.toLocaleString("en-US");
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dshort = d => { const x = new Date(d + "T12:00:00Z"); return MON[x.getUTCMonth()] + " " + x.getUTCDate(); };
  const short = n => { n = dispName(n); return n.length > 16 ? n.split(" ").slice(-1)[0] : n; };

  function calendarOf(p){
    const cp = RULES.parties[p];
    const early = cp.calendar.map((c, i) => ({ ...c, order: i + 1, st: false }));
    const st = Object.entries(cp.superTuesday.states).map(([state, delegates]) => ({ state, delegates, date: cp.superTuesday.date, confirmed: false, st: true }));
    return [...early, ...st];
  }

  /* ---------- The simulation ---------- */
  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r){ let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
  // Hamilton split of n delegates among shares, after the threshold (and the 50% rule for Republicans)
  function allocate(shares, n, p){
    const top = shares.indexOf(Math.max(...shares));
    if (p === "R" && shares[top] > 0.5) return shares.map((_, i) => i === top ? n : 0);
    let ok = shares.map(s => s >= THRESH[p]);
    if (!ok.some(Boolean)) ok = shares.map((_, i) => i === top);
    const tot = shares.reduce((t, s, i) => t + (ok[i] ? s : 0), 0);
    const raw = shares.map((s, i) => ok[i] ? s / tot * n : 0), out = raw.map(Math.floor);
    let left = n - out.reduce((t, v) => t + v, 0);
    raw.map((v, i) => [v - Math.floor(v), i]).filter(x => ok[x[1]]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { out[i]++; left--; } });
    return out;
  }
  function fitOf(p, c, state){
    const cp = RULES.parties[p], lanes = cp.lanes[c.name], fit = cp.stateFit[state];
    let f = 0;
    if (lanes && fit) cp.dims.forEach((d, i) => { if (fit[d] != null) f += lanes[i] * fit[d]; });
    f *= RULES.fitScale;
    const home = (MAZE.home || {})[c.name];
    if (home === state) f += RULES.homeStateBoost;
    else if (home) for (const reg of Object.values(RULES.regions)) if (reg.includes(home) && reg.includes(state)) f += RULES.homeRegionBoost;
    return f;
  }
  /* picks: { [state]: { winner, shares: { name: 0-1 } } } */
  function simulate(p, list, picks, M, n = SIMS){
    const cal = calendarOf(p), C = list.length, r = rng(2028 + (p === "R" ? 7 : 0));
    const days = Math.max(30, (new Date(cal[0].date) - new Date(M.today)) / 864e5);
    const natErr = RULES.nationalErrorFloor + RULES.nationalErrorPerYear * days / 365;
    const base = list.map(c => Math.log(Math.max(0.3, forecastShare(c, c.pct))));
    const fit = cal.map(s => list.map(c => fitOf(p, c, s.state)));
    const must = new Set(); Object.values(picks).forEach(k => { if (k.winner) must.add(k.winner); Object.entries(k.shares || {}).forEach(([nm, v]) => v > 0 && must.add(nm)); });
    const pRun = list.map(c => must.has(c.name) || c.status === "declared" ? 1 : c.odds / 100);
    const modeled = cal.reduce((t, s) => t + s.delegates, 0), rest = Math.max(0, TOTAL[p] - modeled);
    const nom = new Float64Array(C), win = cal.map(() => new Float64Array(C)), winNom = cal.map(() => new Float64Array(C)), dels = cal.map(() => new Float64Array(C));
    const ran = new Float64Array(C);
    const fin = list.map(() => new Float32Array(n)), ranIt = list.map(() => new Uint8Array(n)), need = Math.floor(TOTAL[p] / 2) + 1, clinch = new Float64Array(C);   // each one's final delegate count in every simulation
    const str = new Float64Array(C), run = new Array(C), sh = new Array(C), tot = new Float64Array(C), wins = new Int32Array(cal.length);
    for (let it = 0; it < n; it++) {
      let k = 0;
      for (let i = 0; i < C; i++) { run[i] = r() < pRun[i]; if (run[i]) k++; }
      if (k < 2) pRun.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 2).forEach(([, i]) => run[i] = true);
      for (let i = 0; i < C; i++) { str[i] = base[i] + gauss(r) * natErr; tot[i] = 0; if (run[i]) ran[i]++; }
      cal.forEach((s, j) => {
        const pk = picks[s.state];
        let sum = 0;
        for (let i = 0; i < C; i++) { sh[i] = run[i] ? Math.exp(str[i] + fit[j][i] + gauss(r) * RULES.stateError) : 0; sum += sh[i]; }
        for (let i = 0; i < C; i++) sh[i] /= sum;
        if (pk && pk.shares && Object.keys(pk.shares).length) {
          let t = 0; for (let i = 0; i < C; i++) { sh[i] = run[i] ? (pk.shares[list[i].name] || 0) : 0; t += sh[i]; }
          if (t > 0) for (let i = 0; i < C; i++) sh[i] /= t;
        } else if (pk && pk.winner) {
          const w = list.findIndex(c => c.name === pk.winner); let top = 0;
          for (let i = 1; i < C; i++) if (sh[i] > sh[top]) top = i;
          if (w >= 0 && top !== w) { const x = sh[w]; sh[w] = sh[top]; sh[top] = x; }
        }
        let top = 0; for (let i = 1; i < C; i++) if (sh[i] > sh[top]) top = i;
        wins[j] = top; win[j][top]++;
        const a = allocate(sh.slice(), s.delegates, p);
        for (let i = 0; i < C; i++) { tot[i] += a[i]; dels[j][i] += a[i]; }
        if (!s.st) for (let i = 0; i < C; i++) { if (i === top) str[i] += Math.log(1 + RULES.winnerBounce); else if (sh[i] < 0.1) str[i] += Math.log(1 - RULES.laggardPenalty); }
      });
      // The rest of the calendar, as one national contest
      let sum = 0;
      for (let i = 0; i < C; i++) { sh[i] = run[i] ? Math.exp(str[i] + gauss(r) * RULES.stateError / 2) : 0; sum += sh[i]; }
      for (let i = 0; i < C; i++) sh[i] /= sum;
      const a = allocate(sh.slice(), rest, p);
      let best = 0; for (let i = 0; i < C; i++) { tot[i] += a[i]; if (tot[i] > tot[best]) best = i; }
      for (let i = 0; i < C; i++) { fin[i][it] = tot[i]; ranIt[i][it] = run[i] ? 1 : 0; if (tot[i] >= need) clinch[i]++; }
      nom[best]++;
      cal.forEach((s, j) => winNom[j][wins[j]] += wins[j] === best ? 1 : 0);
    }
    return {
      n, cal, list, rest,
      nominee: list.map((c, i) => nom[i] / n),
      total: TOTAL[p], need,
      // mean across every simulation (it ranks them); the range only where they ran
      final: list.map((c, i) => { const a = Float32Array.from(fin[i].filter((v, it) => ranIt[i][it])).sort(), m = a.length, q = f => m ? a[Math.min(m - 1, Math.floor(f * m))] : 0;
        return { mean: fin[i].reduce((t, v) => t + v, 0) / n, low: q(0.1), high: q(0.9), clinch: clinch[i] / n }; }),
      ran: list.map((c, i) => ran[i] / n),
      states: cal.map((s, j) => ({ ...s,
        win: list.map((c, i) => win[j][i] / n),
        ifWin: list.map((c, i) => win[j][i] ? winNom[j][i] / win[j][i] : null),
        dels: list.map((c, i) => dels[j][i] / n) }))
    };
  }

  /* ---------- The tool ---------- */
  let COUNTIES = null;
  async function counties(){ if (!COUNTIES) COUNTIES = (await loadJSON((window.DATA_ROOT || "../data/") + "early-counties.json", "counties-fallback")) || { states: {} }; return COUNTIES; }

  // County predictions: only the three states that will matter most early on, for now
  const CSTATES = ["SC", "NV", "NH"];

  window.renderPrimaryTool = async function (sel, M){
    const host = document.querySelector(sel); if (!host) return;
    const CO0 = await counties(), CO = { states: {} };
    CSTATES.forEach(ab => { if (CO0.states[ab]) CO.states[ab] = CO0.states[ab]; });
    const S = { view: "forecast", party: "D", cstate: null, brush: null, zoom: null, picks: { D: {}, R: {} }, cpicks: { D: {}, R: {} }, base: {}, sim: {} };
    const listOf = p => [...M[p]].sort((a, b) => b.odds - a.odds);
    const colorOf = c => window.candColor ? candColor(c.name) : "#8c949e";
    const byName = n => M.all.find(c => c.name === n);

    host.innerHTML = `<div class="pt-tool">
      <div class="pt-bar">
        <div class="pseg" id="ptView" role="tablist" aria-label="View"><button type="button" data-v="forecast" class="on">Forecast</button><button type="button" data-v="predict">Predictions</button></div>
        <div class="pseg" id="ptParty" role="tablist" aria-label="Party"><button type="button" data-p="D" class="on">Democratic Primary</button><button type="button" data-p="R">Republican Primary</button></div>
        <div class="pt-savewrap"><button type="button" class="pt-save" id="ptShot" aria-expanded="false" aria-controls="ptSaveMenu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14"/></svg>Save map</button>
              <div class="pt-savemenu" id="ptSaveMenu" hidden><span class="lbl">Download as</span><button type="button" data-theme="dark">Night version</button><button type="button" data-theme="light">Day version</button></div></div>
      </div>
      <div class="pt-main">
        <aside class="pt-side pt-only" aria-label="Candidates">
          <div class="lbl">Candidate Mode</div>
          <p class="pt-hint" id="ptHint"></p>
          <div class="pt-brushes" id="ptBrushes"></div>
          <button type="button" class="pt-link" id="ptClear">Clear my map</button>
        </aside>
        <div class="pt-mapwrap">
          <div class="pt-maptop"><span class="lbl" id="ptMapTitle"></span><div class="pt-tools"><button type="button" class="pt-link" id="ptOut" hidden>← Full map</button></div></div>
          <p class="pt-fnote" id="ptFNote">This forecast comes from 11,111 simulations of the primaries, built on current polling. It moves as new polls come in.</p>
          <div class="pt-map" id="ptMap"></div>
          <div class="pt-legend" id="ptLegend"></div>
        </div>
      </div>
      <div class="pt-state panel" id="ptState" hidden></div>
      <section class="panel pt-dt"><div class="pf-row"><div class="eyebrow">Delegate Tracker</div><span class="note" style="margin:0" id="ptDtNote"></span></div><div id="ptDt"></div></section>
      <div class="pt-results">
        <section class="panel"><div class="pf-row"><div class="eyebrow">Delegates</div><span class="note" style="margin:0" id="ptDelNote"></span></div><div id="ptDel"></div></section>
        <section class="panel"><div class="pf-row"><div class="eyebrow">Nomination</div><span class="note" style="margin:0" id="ptSims"></span></div><div id="ptNom"></div></section>
      </div>
      <p class="stated" style="margin-top:22px">These odds reflect the site's stated weights. They are not observed base rates. Delegate counts and rules for 2028 are subject to change.</p>
    </div>`;
    const $h = s => host.querySelector(s);

    const run = () => {
      const p = S.party, list = listOf(p);
      if (!S.base[p]) S.base[p] = simulate(p, list, {}, M);
      S.sim[p] = S.view === "predict" ? simulate(p, list, effectivePicks(p), M) : S.base[p];
    };
    // County picks roll up to a statewide winner, weighted by population
    function countyWinner(p, st){
      const cs = (CO.states[st] || []), pk = S.cpicks[p][st] || {}, by = {};
      cs.forEach(c => { const w = pk[c.id]; if (w) by[w] = (by[w] || 0) + c.pop; });
      const e = Object.entries(by).sort((a, b) => b[1] - a[1]);
      return e.length ? { winner: e[0][0], by, total: cs.reduce((t, c) => t + c.pop, 0) } : null;
    }
    function effectivePicks(p){
      const out = {};
      Object.entries(S.picks[p]).forEach(([st, v]) => out[st] = v);
      Object.keys(CO.states).forEach(st => { const w = countyWinner(p, st); if (w) out[st] = { winner: w.winner }; });
      return out;
    }
    const calStates = () => calendarOf(S.party);
    const winnerShown = st => {
      const p = S.party;
      if (S.view === "forecast") { const s = S.sim[p].states.find(x => x.state === st); const i = s.win.indexOf(Math.max(...s.win)); return { c: S.sim[p].list[i], p: s.win[i] }; }
      const ep = effectivePicks(p)[st];
      if (!ep) return null;
      if (ep.shares) { const e = Object.entries(ep.shares).sort((a, b) => b[1] - a[1])[0]; return e && e[1] > 0 ? { c: byName(e[0]) } : null; }
      return ep.winner ? { c: byName(ep.winner) } : null;
    };

    /* ---------- Map ---------- */
    const W = US_MAP.width, H = US_MAP.height;
    function drawMap(){
      const p = S.party, cal = calStates(), inCal = new Set(cal.map(s => s.state));
      const showCounties = S.view === "predict" && S.cstate && S.zoom === S.cstate;
      let g = "";
      for (const [ab, d] of Object.entries(US_MAP.paths)) {
        if (!inCal.has(ab)) { g += `<path d="${d}" class="pt-off"/>`; continue; }
        const s = cal.find(x => x.state === ab), w = winnerShown(ab);
        let fill = TOSS, op = 1;
        if (w && w.c) fill = colorOf(w.c);   // one solid color per candidate: shading by margin is for the general election only
        const cty = showCounties && ab === S.cstate;
        g += `<path d="${d}" class="pt-st ${s.st ? "stt" : "early"} ${cty ? "has-cty" : ""} ${S.zoom === ab ? "sel" : ""}" data-st="${ab}" style="fill:${cty ? "transparent" : fill};fill-opacity:${op.toFixed(2)}"><title>${NAMES[ab]}${w && w.c ? ": " + w.c.name + (w.p ? " " + P0(w.p) : "") : ": tossup"}</title></path>`;
      }
      if (showCounties) {
        const pk = S.cpicks[p];
        for (const [ab, cs] of Object.entries(CO.states)) {
          if (!inCal.has(ab) || ab !== S.cstate) continue;
          g += `<g class="pt-cty" data-st="${ab}">` + cs.map(c => { const w = (pk[ab] || {})[c.id], col = w ? colorOf(byName(w)) : TOSS;
            return `<path d="${c.d}" data-c="${c.id}" style="fill:${col}"><title>${c.name}, ${ab}: ${w || "tossup"}</title></path>`; }).join("") + `</g>`;
        }
        // state outlines on top of the counties
        g += `<path d="${US_MAP.paths[S.cstate]}" class="pt-line"/>`;
      }
      // Labels come from the zoom system: the same size on screen at any zoom, Northeast ones out in the Atlantic
      LABELS = cal.filter(s => !(showCounties && s.state === S.cstate)).map(s => { const w = winnerShown(s.state); return { ab: s.state, fill: w && w.c ? colorOf(w.c) : TOSS }; });
      const box = $h("#ptMap"), tmp = document.createElement("div");
      tmp.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${p === "D" ? "Democratic" : "Republican"} primary map, early states through Super Tuesday">${g}</svg>`;
      const old = box.querySelector("svg"); if (old) old.replaceWith(tmp.firstChild); else box.prepend(tmp.firstChild);
      if (!ZOOM) ZOOM = MapZoom(box, { full: [0, 0, W, H], labels: () => LABELS, onDblClick: dbl, onReset: () => { if (S.zoom || S.cstate) { S.zoom = null; S.cstate = null; drawMap(); statePanel(); legend(); } } });
      ZOOM.relabel();
      $h("#ptMapTitle").textContent = S.zoom ? NAMES[S.zoom] + (showCounties ? " · counties" : "") : (p === "D" ? "Democratic Primary" : "Republican Primary") + " · early states through Super Tuesday";
      $h("#ptOut").hidden = true;   // the map's own Full map button does this now
      legend();
    }
    let ZOOM = null, LABELS = [];
    const BB = {};
    function bboxOf(ab){
      if (BB[ab]) return BB[ab];
      const nums = US_MAP.paths[ab].match(/-?\d+(\.\d+)?/g).map(Number); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i + 1 < nums.length; i += 2) { x0 = Math.min(x0, nums[i]); x1 = Math.max(x1, nums[i]); y0 = Math.min(y0, nums[i + 1]); y1 = Math.max(y1, nums[i + 1]); }
      return BB[ab] = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    // Click a state: the map glides in to it
    function zoomTo(ab){
      if (S.zoom === ab) return;
      if (S.cstate && S.cstate !== ab) S.cstate = null;
      S.zoom = ab; drawMap(); legend();
      if (ZOOM) ZOOM.zoomTo(bboxOf(ab), 0.8);
      statePanel();
      if (CO.states[ab] && S.cstate !== ab && calStates().some(s => s.state === ab)) countyTip();
    }
    // A small note after clicking South Carolina, Nevada or New Hampshire: it goes away after 5 seconds or with its X
    let TIP_T = null;
    function countyTip(){
      const wrap = $h("#ptMap"); if (!wrap) return;
      let t = wrap.querySelector(".pt-cnote");
      if (!t) { t = document.createElement("div"); t.className = "pt-cnote"; t.setAttribute("role", "status"); wrap.appendChild(t); }
      const touch = matchMedia("(pointer: coarse)").matches;
      t.innerHTML = `<span>${touch ? "Double tap" : "Double click"} to make county by county predictions.</span><button type="button" aria-label="Close">×</button>`;
      t.querySelector("button").addEventListener("click", hideTip);
      requestAnimationFrame(() => t.classList.add("on"));
      clearTimeout(TIP_T); TIP_T = setTimeout(hideTip, 5000);
    }
    function hideTip(){ clearTimeout(TIP_T); const t = $h(".pt-cnote"); if (t) t.classList.remove("on"); }
    // Double-click South Carolina, Nevada or New Hampshire: predict it county by county
    function countyView(ab){
      if (!CO.states[ab]) return false;
      hideTip();
      if (S.view !== "predict") { S.view = "predict"; host.querySelectorAll("#ptView button").forEach(b => b.classList.toggle("on", b.dataset.v === "predict")); }
      S.cstate = ab; S.brush = null;
      if (S.zoom !== ab) { S.zoom = ab; if (ZOOM) ZOOM.zoomTo(bboxOf(ab), 0.8); }
      full(); return true;
    }
    let LAST = null;   // the state under the first click: the map may glide away before the double-click lands
    function dbl(e){
      const el = document.elementFromPoint(e.clientX, e.clientY), st = el && el.closest("[data-st]");
      const ab = LAST && Date.now() - LAST.t < 800 ? LAST.ab : st ? st.dataset.st : null;
      return ab && CO.states[ab] && calStates().some(s => s.state === ab) ? countyView(ab) : false;
    }
    function legend(){
      $h("#ptFNote").hidden = S.view !== "forecast";
      const p = S.party, list = listOf(p);
      const leaders = S.view === "forecast" ? [...new Set(calStates().map(st => (winnerShown(st.state) || {}).c).filter(Boolean))] : [];
      $h("#ptLegend").innerHTML = (S.view === "forecast" ? leaders.map(c => `<span><i style="background:${colorOf(c)}"></i>${dispName(c.name)} leads</span>`).join("") 
        : `<span><i style="background:${TOSS}"></i>Tossup (left to the simulations)</span>`) + `<span><i class="off"></i>Votes later</span>`;
      const cv = S.cstate && S.zoom === S.cstate;
      $h("#ptHint").textContent = S.brush ? (S.brush === "toss" ? "Click to set back to a tossup." : `Click ${cv ? "a county" : "a state"} to give it to ${byName(S.brush).name}.`) : `Pick a candidate, then click the map. With no one picked, a click zooms into the state. Double-click South Carolina, Nevada or New Hampshire to call it county by county.`;
      $h("#ptBrushes").innerHTML = list.map(c => { const src = photoSrc(c.id);
          return `<button type="button" class="pt-brush ${S.brush === c.name ? "on" : ""}" data-b="${c.name}" style="--c:${colorOf(c)}"><span class="yn-ph sm ${c.party || S.party}">${src ? `<img src="${src}" alt="">` : `<b>${c.mono}</b>`}</span><span class="pt-bn">${dispName(c.name)}</span><i></i></button>`; }).join("")
        + `<button type="button" class="pt-brush ${S.brush === "toss" ? "on" : ""}" data-b="toss" style="--c:${TOSS}"><span class="yn-ph sm toss"></span><span class="pt-bn">Tossup</span><i></i></button>`;
    }

    /* ---------- The state panel (zoomed) ---------- */
    function statePanel(){
      const box = $h("#ptState"); if (!S.zoom) { box.hidden = true; return; }
      const p = S.party, sim = S.sim[p], base = S.base[p], s = sim.states.find(x => x.state === S.zoom), bs = base.states.find(x => x.state === S.zoom);
      if (!s) { box.hidden = true; return; }
      const list = sim.list, order = list.map((c, i) => i).sort((a, b) => s.win[b] - s.win[a]);
      const note = (NOTES[p] || {})[S.zoom], pk = S.picks[p][S.zoom] || {}, shares = pk.shares || {};
      const cv = S.cstate === S.zoom, cw = cv ? countyWinner(p, S.zoom) : null;
      const ctyBtn = cv ? `<button type="button" class="pt-link" id="ptCty">Back to statewide</button>` : "";
      box.hidden = false;
      box.innerHTML = `<div class="pt-sh"><div><div class="eyebrow">${s.st ? "Super Tuesday" : "Contest " + s.order} · ${dshort(s.date)}${s.confirmed ? "" : " (not final)"}</div><h3>${NAMES[S.zoom]}</h3>
          <p class="note">${NUMF(s.delegates)} delegates · ${RULE_TEXT[p]}${s.note ? " " + s.note + "." : ""}${note ? " " + note : ""} <b>Subject to change.</b></p></div>${ctyBtn}</div>
        <div class="pt-cols">
          <div><div class="lbl">Chance to win ${NAMES[S.zoom]}, and what it does</div>
            <div class="tbl-wrap"><table class="tbl-in pt-if"><thead><tr><th>Candidate</th><th class="n">Wins ${S.zoom}</th><th class="n">Nomination</th><th class="n">Nominee if they win ${S.zoom}</th></tr></thead><tbody>
            ${order.filter(i => bs.win[i] > 0.001 || s.win[i] > 0.001).slice(0, 8).map(i => { const c = list[i], ifw = bs.ifWin[i];
              return `<tr><td><i class="dot" style="background:${colorOf(c)}"></i>${dispName(c.name)}</td><td class="n">${P0(s.win[i])}</td><td class="n">${P0(sim.nominee[i])}</td><td class="n ${ifw != null && ifw > base.nominee[i] ? "up" : ""}">${ifw == null ? "—" : P0(ifw)}</td></tr>`; }).join("")}
            </tbody></table></div>
            ${(() => { const i = order[0], c = list[i], runs = Math.round(bs.win[i] * base.n), noms = bs.ifWin[i] == null ? 0 : Math.round(bs.ifWin[i] * runs);
              return `<div class="pt-def"><p><b>Wins ${S.zoom}:</b> the chance they win the ${NAMES[S.zoom]} ${p === "D" ? "Democratic" : "Republican"} primary.</p>
              <p><b>Nomination:</b> the chance they become the ${p === "D" ? "Democratic" : "Republican"} nominee, as things stand.</p>
              <p><b>Nominee if they win ${S.zoom}:</b> what winning ${NAMES[S.zoom]} would do for them. The model plays out the whole primary ${NUMF(base.n)} times. Out of only the runs where they win ${NAMES[S.zoom]}, this is how often they go on to win the nomination. It's higher than their overall chance because winning an early state usually means they're doing well everywhere else too.</p>
              ${runs ? `<p class="pt-eg">${dispName(c.name)} wins ${NAMES[S.zoom]} in ${NUMF(runs)} of the ${NUMF(base.n)} runs, and goes on to be the nominee in ${NUMF(noms)} of those: ${P0(noms / runs)}.</p>` : ""}</div>`; })()}</div>
          ${S.view === "predict" ? `<div class="pt-sliders"><div class="lbl">${cv ? "Your counties" : "Your vote shares"}</div>
            ${cv ? countySummary(cw) : `<p class="note">Set each candidate's share. The leader wins the state, and delegates split by the rules above.</p>
            ${listOf(p).slice(0, 8).map(c => `<label class="pt-sl"><span><i class="dot" style="background:${colorOf(c)}"></i>${dispName(c.name)}</span><input type="range" min="0" max="80" step="1" value="${Math.round((shares[c.name] || 0) * 100)}" data-n="${c.name}" aria-label="${c.name} vote share in ${NAMES[S.zoom]}"><b>${Math.round((shares[c.name] || 0) * 100)}%</b></label>`).join("")}
            <div id="ptSplit">${splitText()}</div>
            <button type="button" class="pt-link" id="ptReset">Clear ${NAMES[S.zoom]}</button>`}</div>` : ""}
        </div>`;
      box.querySelectorAll(".pt-sl input").forEach(inp => inp.addEventListener("input", () => {
        const pk = S.picks[p][S.zoom] = S.picks[p][S.zoom] || {}; pk.shares = pk.shares || {}; delete pk.winner;
        pk.shares[inp.dataset.n] = +inp.value / 100; inp.nextElementSibling.textContent = inp.value + "%";
        if (!Object.values(pk.shares).some(v => v > 0)) delete S.picks[p][S.zoom];
        $h("#ptSplit").innerHTML = splitText(); changed(true);
      }));
      const cb = box.querySelector("#ptCty"); if (cb) cb.addEventListener("click", () => { if (cv) { S.cstate = null; S.brush = null; full(); } else countyView(S.zoom); });
      const rs = box.querySelector("#ptReset"); if (rs) rs.addEventListener("click", () => { delete S.picks[p][S.zoom]; changed(); statePanel(); });
    }
    function splitText(){
      const p = S.party, s = calStates().find(x => x.state === S.zoom), pk = S.picks[p][S.zoom];
      if (!pk || !pk.shares) return `<p class="note">No shares set. ${pk && pk.winner ? `${pk.winner} wins it; the simulations set the margin.` : "It stays a tossup."}</p>`;
      const names = Object.keys(pk.shares).filter(n => pk.shares[n] > 0), sh = names.map(n => pk.shares[n]), set = sh.reduce((t, v) => t + v, 0);
      const ord = names.map((n, i) => [n, sh[i]]).sort((a, b) => b[1] - a[1]);
      const margin = ord.length > 1 ? Math.round((ord[0][1] - ord[1][1]) * 100) : Math.round(ord[0][1] * 100);
      const a = allocate(sh.map(v => v / set), s.delegates, p);
      return `<p class="pt-split"><b>${ord[0][0]}</b> wins by ${margin} points${set < 1 ? ` (${Math.round((1 - set) * 100)}% left to the rest of the field)` : ""}.</p>
        <div class="pt-dels">${names.map((n, i) => [n, a[i]]).sort((x, y) => y[1] - x[1]).map(([n, d]) => `<span><i class="dot" style="background:${colorOf(byName(n))}"></i>${short(n)} <b>${d}</b></span>`).join("")}</div>`;
    }
    function countySummary(cw){
      const p = S.party, cs = CO.states[S.zoom] || [], pk = S.cpicks[p][S.zoom] || {}, n = {};
      cs.forEach(c => { const w = pk[c.id] || "Tossup"; n[w] = (n[w] || 0) + 1; });
      const tot = cs.reduce((t, c) => t + c.pop, 0);
      return `<p class="note">${cs.length} counties. The statewide winner is whoever carries the most voters, with each county weighted by its Census population.</p>
        <div class="pt-dels col">${Object.entries(n).sort((a, b) => b[1] - a[1]).map(([w, k]) => `<span><i class="dot" style="background:${w === "Tossup" ? TOSS : colorOf(byName(w))}"></i>${w} <b>${k} ${k === 1 ? "county" : "counties"}</b>${cw && cw.by[w] ? ` · ${Math.round(cw.by[w] / tot * 100)}% of voters` : ""}</span>`).join("")}</div>
        <p class="pt-split">${cw ? `<b>${cw.winner}</b> carries ${NAMES[S.zoom]}.` : "Still a tossup."}</p>`;
    }

    /* ---------- Calendar strip, delegates and nomination bars ---------- */
    // The top five by delegates at the end of the calendar. Anyone out of the race has none, so the next one in line moves up.
    function tracker(){
      const p = S.party, sim = S.sim[p], list = sim.list, max = sim.total * 0.75;
      const top = list.map((c, i) => ({ c, ...sim.final[i] })).filter(x => x.mean >= 1).sort((a, b) => b.mean - a.mean).slice(0, 5);
      const x = v => Math.min(100, v / max * 100).toFixed(2);
      $h("#ptDtNote").textContent = `${NUMF(sim.need)} of ${NUMF(sim.total)} pledged delegates to win · ${NUMF(sim.n)} simulations`;
      $h("#ptDt").innerHTML = `<div class="dt-rows"><div class="dt-row dt-head"><span></span><span></span><span class="dt-track dt-lbl"><span style="left:${x(sim.need)}%">${NUMF(sim.need)} to win</span></span><span class="dt-num"></span><span class="dt-win"></span></div>${top.map((t, k) => `<div class="dt-row">
          <span class="dt-rank">${k + 1}</span>
          <span class="dt-who">${photoHTML(t.c, "dt-ph")}<b>${(n => n.includes(" ") ? `<span class="dt-fn">${n.slice(0, n.lastIndexOf(" ") + 1)}</span>${n.slice(n.lastIndexOf(" ") + 1)}` : n)(dispName(t.c.name).replace(" Jr.", "\u00a0Jr."))}</b></span>
          <span class="dt-track"><i class="dt-fill" style="width:${x(t.mean)}%;background:${colorOf(t.c)}"></i><i class="dt-need" style="left:${x(sim.need)}%"></i></span>
          <span class="dt-num"><b>${NUMF(Math.round(t.mean))}</b><em>delegates</em></span>
          <span class="dt-win"><b>${P0(t.clinch)}</b><em>clinch</em></span></div>`).join("") || `<p class="note">No one is projected to win delegates yet.</p>`}
</div>
        <p class="note">Projected pledged delegates at the end of the calendar, averaged across ${NUMF(sim.n)} simulations. The line marks a majority, and "clinch" is the share of simulations where they reach it before the convention. Totals use the 2024 delegate counts until the 2028 numbers are set. Anyone who leaves the race drops off, and the next candidate in line moves up.</p>`;
    }
    function results(){
      tracker();
      const p = S.party, sim = S.sim[p], base = S.base[p], list = sim.list;
      // Delegates: from the picks (Predictions) or the forecast average
      const won = new Array(list.length).fill(0); let counted = 0;
      if (S.view === "predict") {
        const ep = effectivePicks(p);
        sim.states.forEach(s => { const pk = ep[s.state]; if (!pk) return; counted += s.delegates;
          if (pk.shares) { const names = list.map(c => pk.shares[c.name] || 0), t = names.reduce((a, b) => a + b, 0); if (t > 0) allocate(names.map(v => v / t), s.delegates, p).forEach((d, i) => won[i] += d); }
          else s.dels.forEach((d, k) => won[k] += d);   // a winner with no shares: the simulations set the split
        });
      } else sim.states.forEach(s => s.dels.forEach((d, i) => won[i] += d));
      const all = sim.states.reduce((t, s) => t + s.delegates, 0), ord = list.map((c, i) => i).filter(i => won[i] >= 0.5).sort((a, b) => won[b] - won[a]);
      $h("#ptDelNote").textContent = S.view === "predict" ? `${NUMF(counted)} of ${NUMF(all)} delegates called on your map` : `Average of ${NUMF(base.n)} simulations · ${NUMF(all)} delegates through Super Tuesday`;
      $h("#ptDel").innerHTML = `<div class="pt-stack">${ord.map(i => `<i style="width:${(won[i] / all * 100).toFixed(2)}%;background:${colorOf(list[i])}" title="${list[i].name}: ${Math.round(won[i])}"></i>`).join("")}</div>
        <div class="pt-dels">${ord.slice(0, 8).map(i => `<span data-n="${list[i].name}"><i class="dot" style="background:${colorOf(list[i])}"></i>${dispName(list[i].name)} <b>${NUMF(Math.round(won[i]))}</b></span>`).join("") || `<span class="note">No states called yet.</span>`}</div>`;
      $h("#ptSims").textContent = `${NUMF(sim.n)} simulations`;
      const ordN = list.map((c, i) => i).sort((a, b) => sim.nominee[b] - sim.nominee[a]).slice(0, 8), max = Math.max(...sim.nominee, ...base.nominee, 0.01);
      $h("#ptNom").innerHTML = `<div class="pt-nbars">${ordN.map(i => { const v = sim.nominee[i], b0 = base.nominee[i], d = v - b0;
        return `<div class="pt-nb"><span class="pt-nn">${dispName(list[i].name)}</span><span class="pt-nt"><i class="ghost" style="width:${(b0 / max * 100).toFixed(1)}%"></i><i style="width:${(v / max * 100).toFixed(1)}%;background:${colorOf(list[i])}"></i></span><b class="num">${P1(v)}</b>${S.view === "predict" ? `<em class="${d > 0.0005 ? "up" : d < -0.0005 ? "down" : ""}">${Math.abs(d) < 0.0005 ? "—" : (d > 0 ? "+" : "−") + (Math.abs(d) * 100).toFixed(1)}</em>` : ""}</div>`; }).join("")}</div>
        <p class="note">Chance to win the nomination across ${NUMF(sim.n)} simulations: early states and Super Tuesday one by one, then the rest of the calendar as one national contest.${S.view === "predict" ? " The faint bar is the forecast before your picks." : ""} Each run also decides who runs, from Presidential Probability.</p>`;
    }

    let rt;
    function changed(soft){
      clearTimeout(rt);
      const go = () => { run(); drawMap(); results(); soft ? statePanelKeepFocus() : statePanel(); };
      if (soft) rt = setTimeout(go, 160); else go();
    }
    function statePanelKeepFocus(){
      const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.n : null;
      statePanel();
      if (focus) { const el = $h(`#ptState .pt-sl input[data-n="${CSS.escape(focus)}"]`); if (el) el.focus(); }
    }
    function full(){ run(); drawMap(); results(); statePanel(); legend(); $h(".pt-tool").classList.toggle("predict", S.view === "predict"); }

    /* ---------- Clicks ---------- */
    host.addEventListener("click", e => {
      { const t = e.target.closest && e.target.closest("#ptMap [data-st]"); if (t) LAST = { ab: t.dataset.st, t: Date.now() }; }
      const v = e.target.closest("#ptView button"), pa = e.target.closest("#ptParty button");
      if (v || pa) {
        const grp = (v || pa).parentElement; grp.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === (v || pa)));
        if (v) { S.view = v.dataset.v; if (S.view !== "predict") S.cstate = null; } if (pa) { S.party = pa.dataset.p; S.brush = null; S.zoom = null; S.cstate = null; if (ZOOM) ZOOM.reset(); }
        full(); return;
      }
      const br = e.target.closest(".pt-brush"); if (br) { S.brush = S.brush === br.dataset.b ? null : br.dataset.b; legend(); return; }
      if (e.target.closest("#ptOut")) { S.zoom = null; if (ZOOM) ZOOM.reset(); full(); return; }
      if (e.target.closest("#ptClear")) { S.picks[S.party] = {}; S.cpicks[S.party] = {}; changed(); return; }
      if (e.target.closest("#ptShot")) { const m = $h("#ptSaveMenu"); m.hidden = !m.hidden; $h("#ptShot").setAttribute("aria-expanded", !m.hidden); return; }
      const sv = e.target.closest("#ptSaveMenu button"); if (sv) { $h("#ptSaveMenu").hidden = true; saveImage(sv.dataset.theme); return; }
      const cty = e.target.closest(".pt-cty path"); const st = e.target.closest("[data-st]");
      if (S.view === "predict" && S.brush) {
        if (cty) { const ab = cty.parentElement.dataset.st, pk = S.cpicks[S.party][ab] = S.cpicks[S.party][ab] || {}; if (S.brush === "toss") delete pk[cty.dataset.c]; else pk[cty.dataset.c] = S.brush; changed(); return; }
        if (st && st.dataset.st) { paintState(st.dataset.st); return; }
      }
      if (cty) { zoomTo(cty.parentElement.dataset.st); return; }
      if (st && st.dataset.st && US_MAP.paths[st.dataset.st] && calStates().some(s => s.state === st.dataset.st)) zoomTo(st.dataset.st);
    });
    function paintState(ab){
      delete S.cpicks[S.party][ab];   // a statewide call replaces any county calls
      if (S.brush === "toss") delete S.picks[S.party][ab]; else S.picks[S.party][ab] = { winner: S.brush };
      changed();
    }

    /* ---------- Save Map: a branded image, night or day ---------- */
    function saveImage(theme){
      const p = S.party, list = S.sim[p].list, svg = $h("#ptMap svg").cloneNode(true);
      svg.querySelectorAll("title, g.zm-labels").forEach(t => t.remove());
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.removeAttribute("style");
      usLabels(svg, LABELS, [0, 0, W, H]);
      const T = theme === "light"
        ? { bg: "#e7ecef", panel: "#f3f6f8", ink: "#1b1424", soft: "#544d60", off: "#cfd6db", line: "rgba(90,24,154,.22)", accent: "#5a189a" }
        : { bg: "#0b0a08", panel: "#14120e", ink: "#f3eee3", soft: "#a39a88", off: "#2b2822", line: "rgba(214,178,94,.24)", accent: "#c9a24a" };
      const css = `.pt-off{fill:${T.off};stroke:${T.bg};stroke-width:.6}.pt-st,.pt-cty path{stroke:${T.bg};stroke-width:.6}.pt-line{fill:none;stroke:${T.bg};stroke-width:1.6}.pt-ab{font:800 13px Helvetica,Arial,sans-serif;fill:#fff;text-anchor:middle;paint-order:stroke;stroke:rgba(0,0,0,.55);stroke-width:3}.zm-lab{font-family:Helvetica,Arial,sans-serif;font-weight:700;fill:#fff;text-anchor:middle}.zm-lab.dk{fill:#14110c}.zm-lab.far{fill:${T.soft}}.zm-sub{font-weight:600}.zm-co{stroke:${T.soft}}`;
      svg.querySelectorAll(".pt-st.has-cty").forEach(n => n.style.fill = "transparent");
      const rows = [...$h("#ptDel").querySelectorAll(".pt-dels span[data-n]")].slice(0, 6).map(sp => { const b = sp.querySelector("b"); const c = list.find(x => x.name === sp.dataset.n); return { nm: c ? c.name : sp.dataset.n, d: b ? b.textContent : "", c }; });
      const esc = v => String(v).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
      const F = "Helvetica Neue, Helvetica, Arial, sans-serif", SERIF = "Georgia, 'Times New Roman', serif";
      const Wd = 1200, vbx = svg.viewBox.baseVal, Hm = Math.round((Wd - 120) * vbx.height / vbx.width);
      const top = 150, legY = top + Hm + 34, legRows = Math.ceil(rows.length / 3), foot = legY + legRows * 40 + 40, Ht = foot + 118;
      const head = (p === "D" ? "2028 Democratic Primary" : "2028 Republican Primary") + (S.cstate ? " · " + NAMES[S.cstate] + " Counties" : "");
      const leg = rows.map((r, i) => `<g transform="translate(${60 + (i % 3) * 360},${legY + Math.floor(i / 3) * 40})"><rect width="20" height="20" rx="5" fill="${r.c ? colorOf(r.c) : TOSS}"/><text x="32" y="15" font-family="${F}" font-size="17" fill="${T.ink}"><tspan font-weight="700">${esc(r.nm)}</tspan><tspan fill="${T.soft}">  ${esc(r.d)} delegates</tspan></text></g>`).join("");
      const key = `<g transform="translate(60,${foot + 38}) scale(1.5)" fill="none" stroke="${T.accent}" stroke-width="1.8" stroke-linecap="round"><circle cx="7.5" cy="12" r="4.5"/><path d="M12 12h10M18 12v3.5M21 12v2.5"/></g>`;
      const inner = new XMLSerializer().serializeToString(svg).replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
      const today = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
      const out = `<svg xmlns="http://www.w3.org/2000/svg" width="${Wd}" height="${Ht}" viewBox="0 0 ${Wd} ${Ht}">
        <rect width="100%" height="100%" fill="${T.bg}"/><style>${css}</style>
        <rect x="0" y="0" width="${Wd}" height="6" fill="${T.accent}"/>
        <text x="60" y="78" font-family="${SERIF}" font-size="44" font-weight="700" fill="${T.ink}">${esc(head)}</text>
        <text x="60" y="114" font-family="${F}" font-size="17" fill="${T.soft}">My predictions · early states through Super Tuesday · ${esc(today)}</text>
        <svg x="60" y="${top}" width="${Wd - 120}" height="${Hm}" viewBox="${svg.getAttribute("viewBox")}">${inner}</svg>
        ${leg}
        <rect x="0" y="${foot}" width="${Wd}" height="${Ht - foot}" fill="${T.panel}"/>
        <rect x="0" y="${foot}" width="${Wd}" height="1.5" fill="${T.line}"/>
        ${key}
        <text x="112" y="${foot + 62}" font-family="${SERIF}" font-size="34" font-weight="700" fill="${T.accent}">Unlock The Count</text>
        <text x="113" y="${foot + 90}" font-family="${F}" font-size="15" letter-spacing="1.5" fill="${T.soft}">UNLOCKTHECOUNT.COM</text>
        <text x="${Wd - 60}" y="${foot + 54}" text-anchor="end" font-family="${F}" font-size="16" fill="${T.ink}">Created by <tspan font-weight="700">Jayson Frascatore</tspan></text>
        <text x="${Wd - 60}" y="${foot + 82}" text-anchor="end" font-family="${F}" font-size="14.5" fill="${T.soft}">X @JaysonFras  ·  ko-fi.com/jaysonfras</text>
      </svg>`;
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement("canvas"); cv.width = Wd * 2; cv.height = Ht * 2;
        const x = cv.getContext("2d"); x.scale(2, 2); x.drawImage(img, 0, 0);
        cv.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `unlock-the-count-${p === "D" ? "democratic" : "republican"}-primary-${theme === "light" ? "day" : "night"}.png`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }, "image/png");
      };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(out);
    }

    // Links like Tools#path-SC open the map on a state
    window.ptFocus = ab => { if (US_MAP.paths[ab] && calStates().some(s => s.state === ab)) zoomTo(ab); };
    full();
    if (window.PT_FOCUS) { const f = window.PT_FOCUS; window.PT_FOCUS = null; setTimeout(() => window.ptFocus(f), 300); }
  };
})();
