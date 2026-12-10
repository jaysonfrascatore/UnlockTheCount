/* =========================================================
   UNLOCK THE COUNT: HOME FEATURE TILES
   Primary Map: a slideshow of example maps on the real primary
   calendar (early states and Super Tuesday), labeled as examples.
   Current Outlook: the general election forecast's own day-by-day
   trend, drawn as it happened, over a map whose in-play states
   (lean and tossup in the forecast) flip back and forth.

   Needs: us-map.js, primary-rules.js, forecast.js, market.js (photoSrc), nav.js (candColor)
   ========================================================= */
(function () {
  const VB = "0 40 975 560";
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const visible = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && !document.hidden; };

  // Example maps. States outside a party's calendar are dropped automatically.
  const SLIDES = [
    { p: "D", text: "Harris sweeps the South", win: { "Kamala Harris": ["SC", "NV", "NC", "VA", "AL", "TN", "AR", "TX", "OK", "GA"] } },
    { p: "D", text: "Buttigieg takes New Hampshire and the North", win: { "Pete Buttigieg": ["NH", "MI", "MN", "VT", "ME", "MA", "CO", "UT", "VA", "NM"] } },
    { p: "D", text: "Newsom wins California and the West", pulse: "CA", win: { "Gavin Newsom": ["CA", "NV", "NM", "CO", "UT", "TX", "OK", "AR"] } },
    { p: "D", text: "A three-way split", win: { "Kamala Harris": ["SC", "NC", "AL", "TN", "AR", "VA"], "Pete Buttigieg": ["NH", "MI", "MN", "MA", "VT", "ME"], "Gavin Newsom": ["CA", "NV", "NM", "CO", "UT", "TX", "OK"] } },
    { p: "R", text: "Vance takes the Midwest and the West", win: { "JD Vance": ["IA", "NH", "MN", "CO", "UT", "CA", "OK", "TX", "MI", "ME", "VT", "MA"] } },
    { p: "R", text: "Rubio takes the South", win: { "Marco Rubio": ["SC", "NC", "AL", "TN", "AR", "VA", "TX", "OK", "NV"] } },
    { p: "R", text: "Vance and Rubio split the map", win: { "JD Vance": ["IA", "NH", "MN", "CO", "UT", "CA", "MI", "ME", "VT", "MA"], "Marco Rubio": ["SC", "NV", "NC", "AL", "TN", "AR", "TX", "OK", "VA"] } }
  ];
  const PARTY = { D: "Democratic Primary", R: "Republican Primary" };

  function primaryTile(M){
    const host = document.getElementById("ftPrimary"); if (!host || !window.US_MAP || !window.PRIMARY_RULES) return;
    const cal = p => { const cp = PRIMARY_RULES.parties[p]; return new Set([...cp.calendar.map(x => x.state), ...Object.keys(cp.superTuesday.states)]); };
    const CAL = { D: cal("D"), R: cal("R") };
    const byName = n => M.all.find(c => c.name === n);
    const ph = n => { const c = byName(n), src = c && photoSrc(c.id); return src ? `<img src="${src}" alt="">` : `<b>${n.split(" ").map(w => w[0]).join("")}</b>`; };
    host.innerHTML = `<svg viewBox="${VB}">${Object.entries(US_MAP.paths).map(([ab, d]) => `<path data-st="${ab}" d="${d}"/>`).join("")}</svg>
      <div class="ft-cap"><span class="ft-party"></span><div class="ft-who"></div><span class="ft-text"></span><em>Example map</em></div>
      <div class="ft-dots">${SLIDES.map((_, i) => `<i data-i="${i}"></i>`).join("")}</div>`;
    const paths = [...host.querySelectorAll("path")], cap = host.querySelector(".ft-cap");
    let i = 0;
    const show = k => {
      const sl = SLIDES[k], on = CAL[sl.p], fill = {};
      Object.entries(sl.win).forEach(([n, sts]) => sts.forEach(st => { if (on.has(st)) fill[st] = candColor(n); }));
      paths.forEach(pa => { const st = pa.dataset.st;
        pa.style.fill = fill[st] || (on.has(st) ? "" : "");
        pa.classList.toggle("cal", on.has(st) && !fill[st]); pa.classList.toggle("won", !!fill[st]); pa.classList.toggle("pulse", sl.pulse === st); });
      cap.classList.remove("in"); void cap.offsetWidth;
      cap.querySelector(".ft-party").textContent = PARTY[sl.p];
      cap.querySelector(".ft-party").className = "ft-party " + sl.p;
      cap.querySelector(".ft-who").innerHTML = Object.keys(sl.win).map(n => `<span style="--c:${candColor(n)}">${ph(n)}</span>`).join("");
      cap.querySelector(".ft-text").textContent = sl.text;
      cap.classList.add("in");
      host.querySelectorAll(".ft-dots i").forEach((d, j) => d.classList.toggle("on", j === k));
    };
    show(0);
    if (calm()) return;
    let hold = false;
    host.closest("a").addEventListener("pointerenter", () => hold = true);
    host.closest("a").addEventListener("pointerleave", () => hold = false);
    setInterval(() => { if (hold || !visible(host)) return; i = (i + 1) % SLIDES.length; show(i); }, 3400);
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
