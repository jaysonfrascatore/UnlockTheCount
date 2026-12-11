/* =========================================================
   UNLOCK THE COUNT: HOME FEATURE TILES
   Primary Map: random maps on the real primary calendar (early
   states and Super Tuesday), fading from one to the next.
   Current Outlook: random races, not the forecast. Each loop draws a
   new path to a new finish over a map leaning the same way, with
   its closest states flipping back and forth.

   Needs: us-map.js, primary-rules.js, market.js, nav.js (candColor)
   ========================================================= */
(function () {
  const VB = "0 40 975 560";
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const visible = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && !document.hidden; };
  const NS = "http://www.w3.org/2000/svg";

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
    // Keeps cycling while the tile is on screen (no hover pause: scrolling past it never fires a pointer leave, which froze it)
    setInterval(() => { if (!visible(host)) return; n++; if (n % 3 === 0) party = party === "D" ? "R" : "D"; draw(party); }, 2600);
  }

  // Random races, not the forecast: each loop draws a new path to a new finish (sometimes close, sometimes lopsided).
  // The map follows the same finish with one national swing, so it always agrees with the numbers:
  // safe states never change color, and only the swing states (plus Ohio, Alaska and, in a landslide, Florida) flip.
  // Starting leans are the 2024 presidential margins, D minus R, in points.
  const LEAN = { AL:-30.5, AK:-13.1, AZ:-5.5, AR:-30.6, CA:20.1, CO:11, CT:14.5, DE:14.7, DC:83, FL:-13.1, GA:-2.2, HI:23.1, ID:-36.5, IL:10.9,
    IN:-19, IA:-13.2, KS:-16.1, KY:-30.5, LA:-22, ME:6.9, MD:28.5, MA:25.2, MI:-1.4, MN:4.2, MS:-22.9, MO:-18.4, MT:-20, NE:-20.5, NV:-3.1,
    NH:2.8, NJ:5.9, NM:6, NY:12.6, NC:-3.2, ND:-36.5, OH:-11.2, OK:-34.3, OR:14.3, PA:-1.7, RI:13.8, SC:-18, SD:-29.2, TN:-29.7, TX:-13.7,
    UT:-21.6, VT:31.5, VA:5.8, WA:18.2, WV:-41.9, WI:-0.9, WY:-45.8 };
  // The states allowed to flip, with the margin used for them here (Ohio, Alaska and Texas set closer for 2028, Texas going blue
  // around 70% Democratic; Florida only in a landslide, and never without Texas)
  const SWING = { PA:-1.7, MI:-1.4, WI:-0.9, NC:-3.2, GA:-2.2, NV:-3.1, AZ:-5.5, NH:2.8, MN:4.2, OH:-6.5, AK:-7, TX:-4.05, FL:-8.5 };
  function outlookTile(){
    const host = document.getElementById("ftOutlook"); if (!host || !window.US_MAP) return;
    const W = 600, H = 300, L = 20, R = 20, Tp = 64, B = 84, iw = W - L - R, ih = H - Tp - B, N = 44;
    const x = k => L + k / (N - 1) * iw, y = v => Tp + ih - (v - 0.04) / 0.92 * ih;
    const STATES = Object.keys(US_MAP.paths);
    host.innerHTML = `<svg class="co-map" viewBox="${VB}">${STATES.map(ab => `<path data-st="${ab}" d="${US_MAP.paths[ab]}"/>`).join("")}</svg>
      <svg class="co-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <line x1="${L}" x2="${W - R}" y1="${y(0.5)}" y2="${y(0.5)}" class="co-mid"/>
        <path class="co-l d"/><path class="co-l r"/>
      </svg>
      <div class="co-head">Current Outlook</div>
      <div class="co-end"><span class="d"><i></i>Democratic nominee <b></b></span><span class="r"><i></i>Republican nominee <b></b></span></div>`;
    const [ld, lr] = host.querySelectorAll(".co-l"), end = host.querySelector(".co-end"), paths = [...host.querySelectorAll(".co-map path")];
    const race = () => {
      // where it ends: close races about 40% of the time, anything from 10 to 90 otherwise (whole percents)
      const fin = Math.round((Math.random() < 0.4 ? 0.44 + Math.random() * 0.12 : 0.1 + Math.random() * 0.8) * 100) / 100;
      const ph = Math.random() * 6, amp = 0.05 + Math.random() * 0.07, start = 0.5 + (Math.random() - 0.5) * 0.16;
      const T = Array.from({ length: N }, (_, k) => { const t = k / (N - 1);
        const v = start + (fin - start) * Math.pow(t, 1.3) + amp * Math.sin(ph + t * 9) * (1 - t) + 0.015 * Math.sin(ph * 3 + t * 23) * (1 - t);
        return k === N - 1 ? fin : Math.min(0.94, Math.max(0.06, v)); });
      const d = T.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
      const r = T.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(1 - v).toFixed(1)}`).join(" ");
      ld.setAttribute("d", d); lr.setAttribute("d", r);
      end.querySelector(".d b").textContent = Math.round(fin * 100) + "%";
      end.querySelector(".r b").textContent = 100 - Math.round(fin * 100) + "%";
      // whoever finishes ahead is listed first (Democratic first on an even 50–50)
      const dRow = end.querySelector(".d"), rRow = end.querySelector(".r");
      if (fin >= 0.5) end.append(dRow, rRow); else end.append(rRow, dRow);
      // one national swing from the finish. 1.8 points puts the tipping point (Wisconsin, Michigan, Pennsylvania: 270 votes)
      // right at even when the race is 50–50; the chance turns into points on a forecast-like curve (90% is about 6 points)
      const swing = 1.8 + 2.65 * Math.log(fin / (1 - fin));
      const m = Object.fromEntries(Object.keys(SWING).map(st => [st, SWING[st] + swing + (Math.random() - 0.5) * 2]));
      if (m.FL > 0 && m.TX <= 0) m.FL = Math.min(m.TX, -0.5);   // Florida doesn't go blue without Texas
      paths.forEach(pa => { const st = pa.dataset.st;
        if (!(st in SWING)) { pa.setAttribute("class", (LEAN[st] ?? 0) > 0 ? "d" : "r"); return; }
        pa.setAttribute("class", (m[st] > 0 ? "d" : "r") + (Math.abs(m[st]) < 2 && st !== "FL" ? " play" : "")); });
    };
    const draw = () => {
      race(); end.classList.remove("in");
      [ld, lr].forEach(p => { const len = p.getTotalLength(); p.style.transition = "none"; p.style.strokeDasharray = len; p.style.strokeDashoffset = len; p.getBoundingClientRect();
        p.style.transition = "stroke-dashoffset 2.6s cubic-bezier(.4,.1,.2,1)"; p.style.strokeDashoffset = 0; });
      setTimeout(() => end.classList.add("in"), 2300);
    };
    if (calm()) { race(); end.classList.add("in"); return; }
    draw();
    setInterval(() => { if (visible(host)) draw(); }, 9000);
    // the closest swing states (within 2 points) flip back and forth behind the lines
    setInterval(() => { if (!visible(host)) return;
      const flip = paths.filter(pa => pa.classList.contains("play")); if (!flip.length) return;
      const pa = flip[Math.floor(Math.random() * flip.length)], d = pa.classList.contains("d");
      pa.classList.toggle("d", !d); pa.classList.toggle("r", d); pa.classList.add("blink"); setTimeout(() => pa.classList.remove("blink"), 700); }, 650);
  }

  // Presidential Tea Leaves: leaves swirl in a cup, then settle into clusters sized by the chance to run
  window.renderTeaCup = function (host, top){
    if (!host || !top.length) return;
    const S = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p && p.appendChild(e); return e; };
    host.innerHTML = "";
    const s = S("svg", { viewBox: "40 40 360 320", class: "tea-cup" }, host);
    const d = S("defs", {}, s);
    const tea = S("radialGradient", { id: "teaLiq", cx: "45%", cy: "40%", r: "65%" }, d);
    [["0", "#8a5a22"], [".7", "#5a3712"], ["1", "#3a230b"]].forEach(([o, c]) => S("stop", { offset: o, "stop-color": c }, tea));
    const rim = S("linearGradient", { id: "teaRim", x1: "0", y1: "0", x2: "1", y2: "1" }, d);
    [["0", "var(--gold-hi)"], [".45", "var(--gold)"], ["1", "var(--gold-lo)"]].forEach(([o, c]) => S("stop", { offset: o, style: `stop-color:${c}` }, rim));
    S("path", { d: "M330 170 q58 0 58 40 t-58 40", fill: "none", stroke: "url(#teaRim)", "stroke-width": 16, "stroke-linecap": "round" }, s);
    S("circle", { cx: 200, cy: 200, r: 150, fill: "url(#teaRim)" }, s);
    S("circle", { cx: 200, cy: 200, r: 138, fill: "#f3eee3" }, s);
    S("circle", { cx: 200, cy: 200, r: 130, fill: "url(#teaLiq)" }, s);
    const swirl = S("circle", { cx: 200, cy: 200, r: 95, fill: "none", stroke: "rgba(241,220,156,.14)", "stroke-width": 1.5, "stroke-dasharray": "40 30" }, s);
    const g = S("g", {}, s);
    const spots = [[134, 182], [266, 182], [200, 240]];
    const leaves = [];
    top.slice(0, 3).forEach((c, ci) => {
      const n = Math.max(3, Math.round(c.odds / 5));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, rr = 4 + Math.sqrt(Math.random()) * 22;
        leaves.push({ ci, tx: spots[ci][0] + Math.cos(a) * rr, ty: spots[ci][1] + Math.sin(a) * rr * .8, rot: Math.random() * 180,
          ang: Math.random() * 6.283, rad: 30 + Math.random() * 90, sp: .6 + Math.random() * .8,
          e: S("ellipse", { rx: 5.5, ry: 2.4, fill: ["#2a1806", "#3b2408", "#1d1004"][i % 3] }, g) });
      }
    });
    for (let i = 0; i < 8; i++) leaves.push({ ci: -1, ang: Math.random() * 6.283, rad: 40 + Math.random() * 80, sp: .4 + Math.random() * .5, rot: Math.random() * 180,
      e: S("ellipse", { rx: 4.5, ry: 2, fill: "#2a1806", opacity: .7 }, g) });
    const labs = top.slice(0, 3).map((c, ci) => {
      const [x, y] = spots[ci], low = ci === 2;
      const pc = S("text", { x, y: low ? y + 72 : y - 44, "text-anchor": "middle", class: "tea-lab tea-pct" }, s);
      const nm = S("text", { x, y: low ? y + 42 : y - 26, "text-anchor": "middle", class: "tea-lab" }, s);
      pc.textContent = Math.round(c.odds) + "%"; nm.textContent = c.name.split(" ").at(-1);
      return [pc, nm];
    });
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    const CYCLE = 9000; let t0 = performance.now(), last = t0;
    function frame(now){
      requestAnimationFrame(frame);
      if (!visible(host)) { t0 += now - last; last = now; return; }
      last = now;
      const t = still ? .8 : ((now - t0) % CYCLE) / CYCLE, sw = still ? 0 : now / 1000;
      const settle = t < .3 ? 0 : t < .62 ? ease((t - .3) / .32) : t < .92 ? 1 : 1 - ease((t - .92) / .08);
      swirl.setAttribute("transform", `rotate(${(sw * 40) % 360} 200 200)`); swirl.setAttribute("opacity", 1 - settle);
      for (const L of leaves) {
        const a = L.ang + sw * L.sp * (1 - settle * .9);
        let x = 200 + Math.cos(a) * L.rad, y = 200 + Math.sin(a) * L.rad;
        if (L.ci >= 0) { x += (L.tx - x) * settle; y += (L.ty - y) * settle; }
        L.e.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(L.rot + (1 - settle) * sw * 120).toFixed(0)})`);
      }
      const on = t > .64 && t < .92;
      labs.forEach(([a, b]) => { a.classList.toggle("on", on); b.classList.toggle("on", on); });
    }
    requestAnimationFrame(frame);
  };

  // Track The Count: marbles like the ones in the trackers' seat charts, raining down in six colors and many sizes
  function rainTile(){
    const host = document.getElementById("ftRain"); if (!host || host.dataset.on) return; host.dataset.on = 1;
    const COLORS = ["#3f6ac2", "#7b2cbf", "#d90429", "#8d99ae", "#ff70a6", "#ffb703"];
    const make = d => {
      const m = document.createElement("span"); m.className = "sv-marble rain-m";
      m.style.width = m.style.height = d + "px"; m.style.borderWidth = Math.max(1.5, d * 0.13).toFixed(1) + "px";
      m.style.setProperty("--c", COLORS[Math.floor(Math.random() * COLORS.length)]);
      m.innerHTML = '<i class="sw"></i>'; host.appendChild(m); return m;
    };
    const size = () => Math.round(7 + Math.pow(Math.random(), 1.6) * 19);   // mostly small, a few big ones
    if (calm()) {
      for (let i = 0; i < 16; i++) { const d = size(), m = make(d);
        m.style.left = Math.random() * (host.clientWidth - d) + "px"; m.style.top = Math.random() * (host.clientHeight - d) + "px"; }
      return;
    }
    const drop = () => {
      const W = host.clientWidth, H = host.clientHeight; if (!W) return;
      const d = size(), m = make(d), x = Math.random() * (W - d), drift = (Math.random() - 0.5) * 30, spin = (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 360);
      m.style.left = x + "px"; m.style.top = -d + "px";
      const a = m.animate([{ transform: "translate(0,0) rotate(0deg)" }, { transform: `translate(${drift}px,${H + d * 2}px) rotate(${spin}deg)` }],
        { duration: 2300 - d * 40 + Math.random() * 500, easing: "cubic-bezier(.5,0,.85,.7)" });   // bigger marbles fall a little faster
      a.onfinish = () => m.remove();
    };
    for (let i = 0; i < 6; i++) setTimeout(drop, i * 120);
    setInterval(() => { if (visible(host)) drop(); }, 100);
  }

  window.renderHomeFeatures = function (M){
    primaryTile(M);
    outlookTile();
    rainTile();
  };
})();
