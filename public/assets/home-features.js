/* =========================================================
   UNLOCK THE COUNT: HOME FEATURE TILES
   Primary Map: random maps on the real primary calendar (early
   states and Super Tuesday), fading from one to the next.
   Current Outlook: the general election forecast's own day-by-day
   trend, drawn as it happened, over a map whose in-play states
   (lean and tossup in the forecast) flip back and forth.

   Needs: us-map.js, primary-rules.js, forecast.js, market.js (photoSrc), nav.js (candColor)
   ========================================================= */
(function () {
  const VB = "0 40 975 560";
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const visible = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && !document.hidden; };

  const PARTY = { D: "Democratic Primary", R: "Republican Primary" };

  // Random maps on the real primary calendar (early states and Super Tuesday). Nothing here is a forecast:
  // each map is drawn at random, sometimes one candidate everywhere, sometimes a split, sometimes states left uncalled.
  function primaryTile(M){
    const host = document.getElementById("ftPrimary"); if (!host || !window.US_MAP || !window.PRIMARY_RULES) return;
    const cal = p => { const cp = PRIMARY_RULES.parties[p]; return [...cp.calendar.map(x => x.state), ...Object.keys(cp.superTuesday.states)]; };
    const CAL = { D: cal("D"), R: cal("R") };
    // the colors in play: the top names in each party's lineup by chance of the nomination
    const top = p => { const P = M.primary && M.primary.parties && M.primary.parties[p], inNow = new Set(M[p].map(c => c.name));
      const list = P ? P.candidates.filter(c => inNow.has(c.name)).sort((a, b) => b.pNominee - a.pNominee).map(c => c.name) : M[p].map(c => c.name);
      return list.slice(0, p === "D" ? 4 : 3); };
    const NAMES = { D: top("D"), R: top("R") };
    host.innerHTML = `<svg viewBox="${VB}">${Object.entries(US_MAP.paths).map(([ab, d]) => `<path data-st="${ab}" d="${d}"/>`).join("")}</svg>
      <div class="ft-cap in"><span class="ft-party"></span></div>`;
    const paths = Object.fromEntries([...host.querySelectorAll("path")].map(pa => [pa.dataset.st, pa])), pill = host.querySelector(".ft-party");
    const pick = a => a[Math.floor(Math.random() * a.length)];
    const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
    const draw = (party, instant) => {
      const states = CAL[party], names = NAMES[party], r = Math.random();
      const pool = r < 0.25 ? [pick(names)] : r < 0.6 ? shuffle(names).slice(0, 2) : shuffle(names).slice(0, Math.min(3, names.length));
      const blank = r < 0.25 ? 0 : Math.random() * 0.3;      // a share of states left uncalled
      pill.textContent = PARTY[party]; pill.className = "ft-party " + party;
      Object.entries(paths).forEach(([st, pa]) => {
        const inCal = states.includes(st), col = inCal && Math.random() >= blank ? candColor(pick(pool)) : "";
        const go = () => { pa.style.fill = col; pa.classList.toggle("cal", inCal && !col); pa.classList.toggle("won", !!col); };
        if (instant) go(); else setTimeout(go, Math.random() * 900);
      });
    };
    let party = "D", n = 0;
    draw(party, true);
    if (calm()) return;
    let hold = false;
    host.closest("a").addEventListener("pointerenter", () => hold = true);
    host.closest("a").addEventListener("pointerleave", () => hold = false);
    setInterval(() => { if (hold || !visible(host)) return; n++; if (n % 3 === 0) party = party === "D" ? "R" : "D"; draw(party); }, 2600);
  }

  function outlookTile(M){
    const host = document.getElementById("ftOutlook"); if (!host || !window.US_MAP || typeof runForecast !== "function") return;
    let F; try { F = runForecast(M.polls); } catch (e) { return; }
    const T = F.trend.length ? F.trend : [{ pD: F.sim.pD, pR: F.sim.pR, date: "Today" }];
    const rate = Object.fromEntries(F.states.map(s => [s.st, s.rating]));
    const play = st => ["leanD", "toss", "leanR"].includes(rate[st]);
    const side = st => /D$/.test(rate[st] || "") ? "d" : /R$/.test(rate[st] || "") ? "r" : "n";
    const W = 600, H = 300, L = 20, R = 20, Tp = 64, B = 84, iw = W - L - R, ih = H - Tp - B;
    const vals = T.flatMap(t => [t.pD, t.pR]), lo = Math.max(0, Math.min(...vals) - 0.08), hi = Math.min(1, Math.max(...vals) + 0.08);
    const x = k => L + (T.length > 1 ? k / (T.length - 1) * iw : iw), y = v => Tp + ih - (v - lo) / (hi - lo || 1) * ih;
    const line = key => T.map((t, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(t[key]).toFixed(1)}`).join(" ");
    const last = T.at(-1), pc = v => (v * 100).toFixed(1) + "%";
    host.innerHTML = `<svg class="co-map" viewBox="${VB}">${Object.entries(US_MAP.paths).map(([ab, d]) => `<path data-st="${ab}" class="${side(ab)}${play(ab) ? " play" : ""}" d="${d}"/>`).join("")}</svg>
      <svg class="co-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <line x1="${L}" x2="${W - R}" y1="${y(0.5)}" y2="${y(0.5)}" class="co-mid"/>
        <path class="co-l d" d="${line("pD")}"/><path class="co-l r" d="${line("pR")}"/>
      </svg>
      <div class="co-head">2028 forecast · ${NUM(F.sim.n || 11111)} simulations</div>
      <div class="co-end"><span class="d"><i></i>Democratic nominee <b>${pc(last.pD)}</b></span><span class="r"><i></i>Republican nominee <b>${pc(last.pR)}</b></span></div>`;
    const ls = [...host.querySelectorAll(".co-l")], end = host.querySelector(".co-end");
    const draw = () => {
      end.classList.remove("in");
      ls.forEach(p => { const len = p.getTotalLength(); p.style.transition = "none"; p.style.strokeDasharray = len; p.style.strokeDashoffset = len; p.getBoundingClientRect();
        p.style.transition = "stroke-dashoffset 2.6s cubic-bezier(.4,.1,.2,1)"; p.style.strokeDashoffset = 0; });
      setTimeout(() => end.classList.add("in"), 2300);
    };
    if (calm()) { end.classList.add("in"); return; }
    draw();
    setInterval(() => { if (visible(host)) draw(); }, 9000);
    // In-play states flip back and forth behind the lines
    const flip = [...host.querySelectorAll(".co-map path.play")];
    if (flip.length) setInterval(() => { if (!visible(host)) return;
      const p = flip[Math.floor(Math.random() * flip.length)]; const d = p.classList.contains("d");
      p.classList.toggle("d", !d); p.classList.toggle("r", d); p.classList.add("blink"); setTimeout(() => p.classList.remove("blink"), 700); }, 650);
  }

  window.renderHomeFeatures = function (M){
    primaryTile(M);
    // the forecast runs its simulations; let the rest of the page draw first
    (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => outlookTile(M));
  };
})();
