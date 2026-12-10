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

  // Random races, not the forecast: each loop draws a new path to a new finish (sometimes close, sometimes lopsided),
  // with the map behind it leaning the same way and its closest states flipping
  function outlookTile(){
    const host = document.getElementById("ftOutlook"); if (!host || !window.US_MAP) return;
    const W = 600, H = 300, L = 20, R = 20, Tp = 64, B = 84, iw = W - L - R, ih = H - Tp - B, N = 44;
    const x = k => L + k / (N - 1) * iw, y = v => Tp + ih - (v - 0.04) / 0.92 * ih;
    const STATES = Object.keys(US_MAP.paths), lean0 = Object.fromEntries(STATES.map(st => [st, Math.random() * 2 - 1]));
    host.innerHTML = `<svg class="co-map" viewBox="${VB}">${STATES.map(ab => `<path data-st="${ab}" d="${US_MAP.paths[ab]}"/>`).join("")}</svg>
      <svg class="co-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <line x1="${L}" x2="${W - R}" y1="${y(0.5)}" y2="${y(0.5)}" class="co-mid"/>
        <path class="co-l d"/><path class="co-l r"/>
      </svg>
      <div class="co-head">Current Outlook</div>
      <div class="co-end"><span class="d"><i></i>Democratic nominee <b></b></span><span class="r"><i></i>Republican nominee <b></b></span></div>`;
    const [ld, lr] = host.querySelectorAll(".co-l"), end = host.querySelector(".co-end"), paths = [...host.querySelectorAll(".co-map path")];
    let lean = {};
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
      // the map leans toward the winner by about as much as the race does
      const tilt = (fin - 0.5) * 2.2;
      lean = Object.fromEntries(STATES.map(st => [st, lean0[st] + tilt + (Math.random() - 0.5) * 0.3]));
      paths.forEach(pa => { const v = lean[pa.dataset.st];
        pa.setAttribute("class", (v > 0 ? "d" : "r") + (Math.abs(v) < 0.25 ? " play" : "")); });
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
    // the closest states flip back and forth behind the lines
    setInterval(() => { if (!visible(host)) return;
      const flip = paths.filter(pa => pa.classList.contains("play")); if (!flip.length) return;
      const pa = flip[Math.floor(Math.random() * flip.length)], d = pa.classList.contains("d");
      pa.classList.toggle("d", !d); pa.classList.toggle("r", d); pa.classList.add("blink"); setTimeout(() => pa.classList.remove("blink"), 700); }, 650);
  }

  window.renderHomeFeatures = function (M){
    primaryTile(M);
    outlookTile();
  };
})();
