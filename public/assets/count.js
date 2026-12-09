/* =========================================================
   UNLOCK THE COUNT: what people see
   Part 1, Presidential Probability: the cards, the trend lines,
   the profile and the Decision Maze.
   Part 2, Viability Market: the forecast before a candidate
   declares, and the market once they do.

   Needs common.js, polls-core.js and market.js first.
   Profiles open at #c-<id>, Viability Markets at #m-<id>.
   ========================================================= */

const TREND_DAYS = 60;
// Shorter names where space is tight
const dispName = n => ({ "Alexandria Ocasio-Cortez": "AOC" })[n] || n;                       // the trend lines show the last 60 days
const NUM = n => n.toLocaleString("en-US");
const P1 = v => v.toFixed(1) + "%";
const MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const medDate = d => { const x = new Date(d + "T12:00:00Z"); return `${MON3[x.getUTCMonth()]} ${x.getUTCDate()}, ${x.getUTCFullYear()}`; };
const longDate = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const PARTY_ONE = { D: "Democrat", R: "Republican" };
const roleLine = c => c.meta.role + (c.meta.from && !c.meta.role.includes(c.meta.from) ? " · " + c.meta.from : "");
const pronoun = c => ({ "Kamala Harris": "she", "Alexandria Ocasio-Cortez": "she", "Gretchen Whitmer": "she", "Nikki Haley": "she" })[c.name] || "he";
const theirs = c => pronoun(c) === "she" ? "her" : "his";
const colorOf = c => window.candColor ? window.candColor(c.name) : "#8c949e";
// Today's point is the number on the card (the share of simulations), so the chart and the big number always match
const historyOf = c => { const h = c.launchHistory; return h.length && c.odds != null ? [...h.slice(0, -1), { ...h.at(-1), v: c.odds }] : h; };
const trendOf = c => historyOf(c).slice(-TREND_DAYS);
const changeOf = c => { const h = historyOf(c); return h.at(-1).v - h[Math.max(0, h.length - 31)].v; };   // the last 30 days
// On a candidate's own page (candidates/<id>/ and candidates/<id>/market/) links go page to page;
// everywhere else they open over the page as #c-<id> and #m-<id>
const profileHref = c => window.CAND_PAGE ? (window.PAGE_ROOT || "../") + "candidates/" + c.id + "/" : "#c-" + c.id;
const marketHref = c => window.CAND_PAGE ? (window.PAGE_ROOT || "../") + "candidates/" + c.id + "/market/" : "#m-" + c.id;
const isOpen = c => c.status === "declared";

function changeHTML(c){
  const d = changeOf(c), t = trendOf(c), cls = d >= 0.05 ? "up" : d <= -0.05 ? "down" : "";
  return `<span class="chg ${cls}">${cls === "up" ? "▲" : cls === "down" ? "▼" : "■"} ${Math.abs(d).toFixed(1)} in 30 days</span>`;
}
// Someone running for another office: their race in place of the Viability Market, and 100% No in place of the odds
const otherHref = c => (window.PAGE_ROOT || "../") + c.other.link;
const mktBtn = (c, cls) => c.other ? `<a class="${cls}" href="${otherHref(c)}">${c.other.btn || "Their race"}</a>` : `<a class="${cls}" href="${marketHref(c)}">Viability Market</a>`;
const oddsBig = (c, tag, sub) => c.other ? `<${tag} class="num">100% No</${tag}>${sub ? `<span>No longer a candidate for president</span>` : ""}` : `<${tag} class="num">${P1(c.odds)}</${tag}>${sub ? `<span>${sub}</span>` : ""}`;
function phasePillHTML(c){
  if (c.other) return `<span class="pill-ph out other">${c.other.short}</span>`;
  const ph = phaseOf(c);
  return `<span class="pill-ph ${ph}">${PHASES[ph].label}</span>`;
}
// Out of the race (dropped out or ruled it out): shown in black and white
const isOut = c => c.status === "dropped" || c.status === "ruled_out" || c.status === "other_office";
function photoHTML(c, cls = ""){
  if (isOut(c)) cls += " is-out";
  const src = photoSrc(c.id);
  return `<div class="ph-ring ${c.party || ""} ${cls}">${src ? `<img src="${src}" alt="${c.name}" loading="lazy">` : `<span class="ini">${c.mono}</span>`}</div>`;
}
// A trend line on a fixed 0 to 100 scale (never stretched to fit)
function trendSVG(c, o = {}){
  const W = o.w || 300, H = o.h || 84, pts = o.points || trendOf(c), n = pts.length;
  const x = i => n > 1 ? i / (n - 1) * W : W, y = v => H - Math.max(0, Math.min(100, v)) / 100 * H;
  const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const fs = o.fs || 10, lx = -8;
  let dots = "";
  (o.marks || []).forEach(m => {
    const i = pts.findIndex(p => p.d === m.d); if (i < 0) return;
    dots += `<circle cx="${x(i).toFixed(1)}" cy="${y(pts[i].v).toFixed(1)}" r="${o.dot || 5}" class="t-dot"/><text x="${x(i).toFixed(1)}" y="${(y(pts[i].v) + (m.up ? -11 : 19)).toFixed(1)}" text-anchor="middle" class="t-num">${m.n}</text>`;
  });
  const data = pts.map(p => p.d + "," + p.v.toFixed(2)).join(";");
  return `<svg class="trend" data-pts="${data}" data-w="${W}" data-h="${H}" viewBox="${o.left ? -o.left : -36} -10 ${W + (o.left || 36)} ${H + 20}" role="img" aria-label="${c.name}: Presidential Probability from ${P1(pts[0].v)} on ${fd(pts[0].d)} to ${P1(pts.at(-1).v)} today, on a 0 to 100 percent scale">
    <g class="t-ax" font-size="${fs}" text-anchor="end"><text x="${lx}" y="${fs * 0.35}">100%</text><text x="${lx}" y="${H / 2 + fs * 0.35}">50%</text><text x="${lx}" y="${H + fs * 0.35}">0%</text></g>
    <line x1="0" x2="${W}" y1="0" y2="0" class="t-top"/><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" class="t-mid"/><line x1="0" x2="${W}" y1="${H}" y2="${H}" class="t-base"/>
    <polyline class="t-case" points="${line}" style="stroke-width:${o.sw ? o.sw + 2 : 4.5}"/>
    <polyline class="t-line" points="${line}" style="stroke:${colorOf(c)};stroke-width:${o.sw || 2.5}"/>${dots}
  </svg>`;
}
// Test: Yes and No over time on one chart (No = 100 − Yes)
// Presidential Probability over time: the chance they run (green) and the chance they don't (red, 100 minus it)
const RUN_LABEL = "Presidential Candidate", NORUN_LABEL = "Not a Candidate";
function yesNoSVG(c, o = {}){
  const W = o.w || 300, H = o.h || 84, pts = o.points || trendOf(c), n = pts.length, fs = o.fs || 10;
  const x = i => n > 1 ? i / (n - 1) * W : W, y = v => H - Math.max(0, Math.min(100, v)) / 100 * H;
  const yes = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const no = pts.map((p, i) => `${x(i).toFixed(1)},${y(100 - p.v).toFixed(1)}`).join(" ");
  const ly = pts.at(-1).v;
  return `<svg class="trend yn-trend" data-two="1" data-pts="${pts.map(p => p.d + "," + p.v.toFixed(2)).join(";")}" data-w="${W}" data-h="${H}" viewBox="-36 -10 ${W + 44} ${H + 20}" role="img" aria-label="${c.name}: ${RUN_LABEL} ${P1(ly)}, ${NORUN_LABEL} ${P1(100 - ly)}">
    <g class="t-ax" font-size="${fs}" text-anchor="end"><text x="-8" y="${fs * 0.35}">100%</text><text x="-8" y="${H / 2 + fs * 0.35}">50%</text><text x="-8" y="${H + fs * 0.35}">0%</text></g>
    <line x1="0" x2="${W}" y1="0" y2="0" class="t-top"/><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" class="t-mid"/><line x1="0" x2="${W}" y1="${H}" y2="${H}" class="t-base"/>
    <polyline points="${no}" fill="none" stroke="#d90429" stroke-width="${o.sw || 2.5}" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="${yes}" fill="none" stroke="#008000" stroke-width="${o.sw || 2.5}" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${W}" cy="${y(ly).toFixed(1)}" r="3.5" fill="#008000"/><circle cx="${W}" cy="${y(100 - ly).toFixed(1)}" r="3.5" fill="#d90429"/>
  </svg>`;
}
const ynKeyHTML = c => `<div class="cd-key"><span><i class="run"></i>${RUN_LABEL} <b>${P1(c.odds)}</b></span><span><i class="norun"></i>${NORUN_LABEL} <b>${P1(100 - c.odds)}</b></span></div>`;
function barHTML(c, v = c.odds){
  return `<div class="p-bar"><i style="width:${Math.max(0, Math.min(100, v)).toFixed(1)}%;background:${colorOf(c)}"></i></div>`;
}

/* ---------- Part 1: the card (one template, every size) ---------- */
function probCard(c, M){
  const t = trendOf(c);
  return `<article class="cd" data-id="${c.id}" aria-label="${c.name}">
    <div class="cd-top"><span class="lbl">${c.rank && !c.other ? `No. ${c.rank} · ` : ""}${PARTY_ONE[c.party]}</span>${phasePillHTML(c)}</div>
    ${photoHTML(c, "cd-ph")}
    <h3 class="cd-name">${c.name}</h3>
    <p class="cd-role">${roleLine(c)}</p>
    <div class="cd-prob">
      <div class="cd-row"><span class="lbl">Presidential Probability</span>${changeHTML(c)}</div>
      ${c.other ? `<div class="cd-sub">No longer a candidate for president</div>
      <div class="cd-num"><b class="num">100% No</b></div>
      <div class="cd-sims">Announced a run for the ${c.other.race} on ${medDate(c.other.date)}</div>` : `<div class="cd-sub">Declares a 2028 Presidential Campaign</div>
      <div class="cd-num"><i class="cd-dot" style="background:${colorOf(c)}"></i><b class="num">${P1(c.odds)}</b></div>
      <div class="cd-sims">${NUM(c.sim.yes)} of ${NUM(c.sim.runs)} simulations</div>`}
    </div>
    <div class="cd-trend"><span class="lbl">Presidential Probability over time</span>${yesNoSVG(c)}<div class="cd-axis"><span>${fd(t[0].d)}</span><span>Today</span></div>${ynKeyHTML(c)}</div>
    <div class="cd-meta"><div><div class="lbl">Primary average</div><b>${pct(c.pct, c.rounded)}</b></div><div><div class="lbl">Last updated</div><b>${medDate(M.today)}</b></div></div>
    <div class="cd-btns"><a class="btn-gold" href="${profileHref(c)}">View Profile</a>${mktBtn(c, "btn-line")}</div>
    <p class="cd-note">${c.other ? "No Viability Market opens for a candidate in another race." : isOpen(c) ? "The Viability Market is open." : "A candidate's Viability Market opens if they become a presidential candidate."}</p>
  </article>`;
}

/* The cards. The center one is full size; the rest step down and fade toward the edges,
   and the row always reaches both sides of the screen. They fade in when the page opens,
   then move on their own: one candidate every 15 seconds. Hovering over or clicking the
   center card holds it; 5 seconds after you leave or click elsewhere, it moves again. */
const CYCLE_MS = 15000, RESUME_MS = 5000;
function renderCarousel(sel, list, M, opts = {}){
  const host = document.querySelector(sel); if (!host || !list.length) return;
  if (host._stop) host._stop();
  const n = list.length, reps = Math.max(1, Math.ceil(15 / n)), ring = Array.from({ length: n * reps }, (_, i) => list[i % n]), m = ring.length;
  let cur = Math.max(0, list.findIndex(c => c.id === opts.focus));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  host.innerHTML = `<div class="cd-stage" tabindex="0" role="region" aria-roledescription="carousel" aria-label="${opts.label || "Candidates"}">
      <div class="cd-track">${ring.map((c, i) => `<div class="cd-slot" data-i="${i}">${probCard(c, M)}</div>`).join("")}</div></div>
    <div class="cd-ctl">
      <button type="button" class="cd-arrow" data-d="-1" aria-label="Previous candidate">←</button>
      <div class="cd-mid"><span class="cd-count" aria-live="polite"></span><span class="cd-prog" aria-hidden="true"><i></i></span><span class="cd-state"></span></div>
      <button type="button" class="cd-play" aria-label="Pause the cards"></button>
      <button type="button" class="cd-arrow" data-d="1" aria-label="Next candidate">→</button>
    </div>`;
  const stage = host.querySelector(".cd-stage"), slots = [...host.querySelectorAll(".cd-slot")];
  const bar = host.querySelector(".cd-prog i"), stateEl = host.querySelector(".cd-state"), playBtn = host.querySelector(".cd-play");
  const PAUSE_IC = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>`;
  const PLAY_IC = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>`;

  const place = (first) => {
    const phone = matchMedia("(max-width: 640px)").matches, half = stage.clientWidth / 2;
    const cw = slots[0].firstElementChild.offsetWidth, gap = phone ? 8 : 18;
    const S = k => k === 0 ? 1 : phone ? .88 : k === 1 ? .9 : .8;
    const O = k => [1, phone ? .5 : .45, phone ? .22 : .24, .12, .07, .04][Math.min(k, 5)];
    const dx = [0]; let maxK = 0;
    // Add cards outward until one sits fully past the edge, so the row never ends on screen
    while (dx[maxK] - cw * S(maxK) / 2 < half && maxK < Math.floor((m - 1) / 2)) { dx.push(dx[maxK] + cw * (S(maxK) + S(maxK + 1)) / 2 + gap); maxK++; }
    slots.forEach((el, i) => {
      let o = ((i - cur) % m + m) % m; if (o > m / 2) o -= m;
      const a = Math.abs(o), show = a <= maxK;
      // A card that wraps from one end to the other jumps without sliding across
      const jump = el._o != null && Math.abs(o - el._o) > 1;
      el._o = o;
      el.style.transition = first || jump ? "none" : "";
      el.style.transform = `translateX(${(Math.sign(o) * (show ? dx[a] : dx[maxK] + cw)).toFixed(1)}px) scale(${S(Math.min(a, 2))})`;
      el.style.setProperty("--op", show ? O(a) : 0);
      el.style.setProperty("--d", (a * 0.14).toFixed(2) + "s");
      el.style.zIndex = 20 - a;
      el.style.visibility = show ? "" : "hidden";
      el.classList.toggle("on", o === 0);
      el.setAttribute("aria-hidden", o !== 0);
      el.inert = o !== 0;
    });
    host.querySelector(".cd-count").textContent = `${(cur % n) + 1} of ${n}`;
  };

  // Autoplay
  let elapsed = 0, last = performance.now(), raf = 0, hold = new Set(), user = reduce, resumeAt = 0, wasHeld = false;
  const paint = () => {
    const held = hold.size > 0 || user;
    stage.classList.toggle("held", held);
    playBtn.innerHTML = user ? PLAY_IC : PAUSE_IC;
    playBtn.setAttribute("aria-label", user ? "Play the cards" : "Pause the cards");
    stateEl.textContent = user ? "Paused" : hold.size ? "Paused while you look" : resumeAt ? "Moving again in a moment" : "";
  };
  const go = (d, byHand) => { cur = (cur + d + m) % m; elapsed = 0; place(); if (byHand) resumeAt = 0; };
  const release = why => { if (!hold.delete(why)) return; if (!hold.size) { elapsed = Math.max(elapsed, CYCLE_MS - RESUME_MS); resumeAt = 1; } paint(); };
  const tick = now => {
    const dt = Math.min(100, now - last); last = now;
    const held = hold.size > 0 || user || document.hidden || document.body.classList.contains("pdp-lock");
    if (!held) { elapsed += dt; if (elapsed >= CYCLE_MS) { go(1); resumeAt = 0; paint(); } }
    if (held !== wasHeld) { wasHeld = held; }
    bar.style.transform = `scaleX(${Math.min(1, elapsed / CYCLE_MS).toFixed(4)})`;
    raf = requestAnimationFrame(tick);
  };
  const center = () => slots.find(el => el.classList.contains("on"));
  slots.forEach(el => {
    el.addEventListener("pointerenter", e => { if (e.pointerType === "mouse" && el.classList.contains("on")) { hold.add("hover"); paint(); } });
    el.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") release("hover"); });
  });
  stage.addEventListener("click", e => {
    const sl = e.target.closest(".cd-slot"); if (!sl) return;
    if (!sl.classList.contains("on")) { e.preventDefault(); e.stopPropagation(); cur = +sl.dataset.i; elapsed = 0; place(); return; }
    hold.add("click"); paint();
  }, true);
  const outside = e => { const c = center(); if (hold.has("click") && c && !c.contains(e.target)) release("click"); };
  document.addEventListener("click", outside);
  playBtn.addEventListener("click", () => { user = !user; if (!user) { elapsed = 0; resumeAt = 0; } paint(); });
  host.querySelectorAll(".cd-arrow").forEach(b => b.addEventListener("click", () => go(+b.dataset.d, true)));
  stage.addEventListener("keydown", e => { if (e.key === "ArrowLeft") go(-1, true); if (e.key === "ArrowRight") go(1, true); });
  stage.addEventListener("focusin", () => { hold.add("focus"); paint(); });
  stage.addEventListener("focusout", e => { if (!stage.contains(e.relatedTarget)) release("focus"); });
  let x0 = null;
  stage.addEventListener("pointerdown", e => { x0 = e.clientX; });
  stage.addEventListener("pointerup", e => { if (x0 == null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 40) go(d < 0 ? 1 : -1, true); });
  let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(() => place(), 120); };
  addEventListener("resize", onResize);

  // The first view: everything in place, then the cards fade up softly from the center out
  place(true);
  void stage.offsetWidth;
  requestAnimationFrame(() => requestAnimationFrame(() => { stage.classList.add("in"); slots.forEach(el => el.style.transition = ""); setTimeout(() => stage.classList.add("settled"), 1800); }));
  paint(); raf = requestAnimationFrame(tick);
  host._stop = () => { cancelAnimationFrame(raf); removeEventListener("resize", onResize); document.removeEventListener("click", outside); };
  return { go, focus: id => { const i = list.findIndex(c => c.id === id); if (i >= 0) { cur = i; place(); } } };
}

/* A small tooltip on every single-candidate trend: the day and the number under the pointer */
(function () {
  let tip, dot, cur = null, watch = 0;
  const hide = () => { if (tip) tip.hidden = true; if (dot) dot.remove(); dot = null; cur = null; clearInterval(watch); watch = 0; };
  // Never leave a tooltip stuck: it goes away when the pointer leaves the chart, the window, or the chart moves away
  const check = () => { if (!cur || !cur.isConnected || !cur.matches(":hover")) hide(); };
  document.documentElement.addEventListener("mouseleave", hide);
  addEventListener("blur", hide);
  document.addEventListener("pointerout", e => { if (cur && e.target.closest && e.target.closest("svg.trend[data-pts]") === cur && !(e.relatedTarget && cur.contains(e.relatedTarget))) hide(); });
  document.addEventListener("pointermove", e => {
    const svg = e.target.closest && e.target.closest("svg.trend[data-pts]");
    if (!svg) { hide(); return; }
    if (cur !== svg) { if (dot) dot.remove(); dot = null; cur = svg; }
    if (!watch) watch = setInterval(check, 200);
    if (!tip) { tip = document.createElement("div"); tip.className = "ttip"; tip.setAttribute("role", "tooltip"); document.body.appendChild(tip); }
    const pts = svg.dataset.pts.split(";").map(x => x.split(",")), W = +svg.dataset.w, H = +svg.dataset.h;
    const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
    const sx = (e.clientX - r.left) / r.width * vb.width + vb.x;
    const i = Math.max(0, Math.min(pts.length - 1, Math.round(sx / W * (pts.length - 1))));
    const [d, v] = pts[i], x = pts.length > 1 ? i / (pts.length - 1) * W : W, y = H - (+v) / 100 * H;
    const two = !!svg.dataset.two;
    if (!dot || !svg.contains(dot)) {
      if (dot) dot.remove();
      dot = document.createElementNS("http://www.w3.org/2000/svg", "g");
      dot.innerHTML = two ? `<line class="t-hline" y1="0" y2="${H}"/><circle class="t-hdot run" r="4.5"/><circle class="t-hdot norun" r="4.5"/>` : `<circle class="t-hdot" r="4.5"/>`;
      svg.appendChild(dot);
    }
    const [c1, c2] = dot.querySelectorAll("circle");
    c1.setAttribute("cx", x); c1.setAttribute("cy", y);
    if (two) { c2.setAttribute("cx", x); c2.setAttribute("cy", H - (100 - v) / 100 * H); const ln = dot.querySelector("line"); ln.setAttribute("x1", x); ln.setAttribute("x2", x); }
    tip.innerHTML = two
      ? `<span>${medDate(d)}</span><div class="tt-two"><span><i class="run"></i>${RUN_LABEL}</span><b>${(+v).toFixed(1)}%</b><span><i class="norun"></i>${NORUN_LABEL}</span><b>${(100 - v).toFixed(1)}%</b></div>`
      : `<b>${(+v).toFixed(1)}%</b><span>${medDate(d)}</span>`;
    tip.hidden = false;
    const px = r.left + (x - vb.x) / vb.width * r.width, py = r.top + (y - vb.y) / vb.height * r.height;
    tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, px - tip.offsetWidth / 2)) + "px";
    tip.style.top = Math.max(6, py - tip.offsetHeight - 12) + "px";
  }, { passive: true });
  addEventListener("scroll", hide, { passive: true });
})();

/* ---------- Part 1: every candidate in a party over time ---------- */
function renderTrendPanel(sel, list, M){
  const host = document.querySelector(sel); if (!host || !list.length) return;
  const W = 520, H = 260, pts = trendOf(list[0]), n = pts.length;
  const x = i => n > 1 ? i / (n - 1) * W : W, y = v => H - v / 100 * H;
  const ord = [...list].sort((a, b) => b.launch - a.launch);
  // Labels on the right, spaced so they never overlap
  const lab = ord.map(c => ({ c, y: y(c.odds) + 4 }));
  const G = 15;
  for (let i = 1; i < lab.length; i++) if (lab[i].y - lab[i - 1].y < G) lab[i].y = lab[i - 1].y + G;
  const over = lab.length ? lab.at(-1).y - (H + 8) : 0; if (over > 0) lab.forEach(l => l.y -= over);
  for (let i = lab.length - 2; i >= 0; i--) if (lab[i + 1].y - lab[i].y < G) lab[i].y = lab[i + 1].y - G;
  const line = c => trendOf(c).map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  host.innerHTML = `<svg class="trend wide" viewBox="-40 -14 ${W + 190} ${H + 40}" role="img" aria-label="${PARTY_NAME[list[0].party]} Presidential Probability over time on a fixed 0 to 100 percent scale">
    <g class="t-ax" text-anchor="end">${[100, 75, 50, 25, 0].map(v => `<text x="-8" y="${y(v) + 4}">${v}%</text>`).join("")}</g>
    <g class="t-grid">${[100, 75, 25].map(v => `<line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}"/>`).join("")}</g>
    <line x1="0" x2="${W}" y1="${y(50)}" y2="${y(50)}" class="t-mid"/><line x1="0" x2="${W}" y1="${H}" y2="${H}" class="t-base"/>
    <g class="t-ax"><text x="0" y="${H + 22}">${fd(pts[0].d)}</text><text x="${W}" y="${H + 22}" text-anchor="end">Today</text></g>
    ${ord.map(c => `<g class="t-series" data-id="${c.id}"><polyline class="t-case" points="${line(c)}" style="stroke-width:4.4"/><polyline class="t-line" points="${line(c)}" style="stroke:${colorOf(c)};stroke-width:2.4"/></g>`).join("")}
    <g class="t-lab" font-size="12.5">${lab.map(l => `<text x="${W + 10}" y="${l.y.toFixed(1)}" data-id="${l.c.id}"><tspan fill="${colorOf(l.c)}">●</tspan> ${last(l.c.name)} ${P1(l.c.odds)}</text>`).join("")}</g>
    <line class="t-hover" x1="0" x2="0" y1="0" y2="${H}" style="display:none"/>
  </svg><div class="t-tip" hidden></div>`;
  const svg = host.querySelector("svg"), tip = host.querySelector(".t-tip"), hv = host.querySelector(".t-hover");
  const move = e => {
    const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
    const sx = (e.clientX - r.left) / r.width * vb.width + vb.x;
    if (sx < 0 || sx > W) { hide(); return; }
    const i = Math.round(sx / W * (n - 1)), d = pts[i].d;
    hv.style.display = ""; hv.setAttribute("x1", x(i)); hv.setAttribute("x2", x(i));
    tip.hidden = false;
    tip.innerHTML = `<b>${longDate(d)}</b>${ord.map(c => `<span><i style="background:${colorOf(c)}"></i>${c.name}<em>${P1(trendOf(c)[i].v)}</em></span>`).join("")}`;
    const px = (x(i) - vb.x) / vb.width * r.width;
    tip.style.left = Math.min(r.width - tip.offsetWidth - 4, Math.max(4, px + 14)) + "px";
  };
  const hide = () => { tip.hidden = true; hv.style.display = "none"; };
  svg.addEventListener("pointermove", move); svg.addEventListener("pointerleave", hide);
}

/* ---------- Home: the top of each party as bars ---------- */
function renderProbBars(sel, list, top = 4){
  const host = document.querySelector(sel); if (!host) return;
  host.innerHTML = [...list].sort((a, b) => b.odds - a.odds).slice(0, top).map(c => `<a class="pbar" href="${profileHref(c)}">
    <span class="pbar-n" title="${c.name}">${c.name.length > 18 ? c.name[0] + ". " + c.name.split(" ").slice(1).join(" ") : c.name}</span>${barHTML(c)}<b class="num">${P1(c.odds)}</b></a>`).join("");
}

/* ---------- Part 2: who has declared, and who dropped out ---------- */
// The Field: everyone who has declared, in the order they launched. Hidden until the first one does.
function renderField(sel, M){
  const host = document.querySelector(sel); if (!host) return;
  const sec = host.closest("section");
  const row = (c, st) => M.news.filter(n => n.candidate === c.name && n.status === st).at(-1) || {};
  const list = M.all.filter(c => c.status === "declared" || c.status === "dropped")
    .map(c => ({ c, on: row(c, "declared"), off: c.status === "dropped" ? row(c, "dropped") : null }))
    .sort((a, b) => !!a.off - !!b.off || (a.on.date || "").localeCompare(b.on.date || ""));
  if (sec) sec.hidden = !list.length;
  if (!list.length) return;
  const days = d => Math.max(1, Math.round((new Date(M.today) - new Date(d)) / 864e5) + 1);
  const n = list.filter(x => !x.off).length;
  const sub = sec && sec.querySelector("[data-field-sub]");
  if (sub) sub.textContent = `${n} declared candidate${n === 1 ? "" : "s"} for president, in the order they launched.`;
  host.innerHTML = `<ol class="fld">${list.map(({ c, on, off }) => `<li class="fld-row ${c.party}${off ? " out" : ""}">
    ${photoHTML(c, "fld-ph")}
    <div class="fld-id"><div class="fld-tags"><span class="lbl">${PARTY_ONE[c.party]}${c.meta.from ? " · " + c.meta.from : ""}</span></div>
      <a class="fld-name" href="${profileHref(c)}">${c.name}</a><span class="fld-role">${c.meta.role}</span></div>
    <div class="fld-when"><span class="lbl">${off ? "Dropped out" : "Launched"}</span><b>${medDate((off || on).date)}</b>
      <span class="fld-sub">${off ? `Ran ${days(on.date) - days(off.date) + 1} days` : `Day ${days(on.date)} of the campaign`}</span></div>
    <div class="fld-when"><span class="lbl">Primary average</span><b>${c.pct.toFixed(1)}%</b>
      ${on.source_url ? `<a class="fld-sub" href="${on.source_url}" target="_blank" rel="noopener">${on.source || "Announcement"} →</a>` : ""}</div>
    ${mktBtn(c, "btn-line sm")}</li>`).join("")}</ol>`;
}

function renderDeclared(sel, M){
  const host = document.querySelector(sel); if (!host) return;
  const dateOf = (c, st) => (M.news.filter(n => n.candidate === c.name && n.status === st).at(-1) || {}).date;
  const rows = M.all.filter(c => c.status === "declared" || c.status === "dropped").map(c => ({ c, on: dateOf(c, "declared"), off: dateOf(c, "dropped") }))
    .sort((a, b) => (a.on || "").localeCompare(b.on || ""));
  host.innerHTML = `<table class="tbl-d"><thead><tr><th>Candidate</th><th>Party</th><th>Declared</th><th>Dropped out</th><th>Viability Market</th></tr></thead><tbody>
    ${rows.length ? rows.map(r => `<tr><td><b>${r.c.name}</b></td><td>${PARTY_ONE[r.c.party]}</td><td>${r.on ? medDate(r.on) : "—"}</td><td>${r.off ? medDate(r.off) : "—"}</td><td><a href="${marketHref(r.c)}">${r.off ? "Closed" : "Open"} →</a></td></tr>`).join("")
    : ""}
  </tbody></table>${rows.length ? "" : `<div class="tbl-empty"><b>No one has declared yet.</b><p>None of the candidates in Presidential Probability has declared a 2028 candidacy. The first one appears here the day they do.</p><a href="#probability" data-part="1">See Presidential Probability →</a></div>`}`;
}

/* ---------- The profile: #c-<id> ---------- */
const OFFICE_NAME = { 1: "Vice President", 0.85: "Cabinet", 0.75: "Senator", 0.7: "Governor", 0.45: "House", 0.3: "Mayor" };
const STATE_NAME = { GA: "Georgia", NY: "New York", MI: "Michigan", CA: "California", AZ: "Arizona", KY: "Kentucky", PA: "Pennsylvania", IL: "Illinois", NJ: "New Jersey",
  FL: "Florida", OH: "Ohio", DC: "Washington, D.C.", TX: "Texas", VA: "Virginia", MO: "Missouri", IA: "Iowa", NH: "New Hampshire", SC: "South Carolina", NV: "Nevada" };
const LAST_TEXT = { 1: "Won by 10 or more", 0.5: "Won by less than 10", "-0.5": "Lost by less than 10", "-1": "Lost by 10 or more" };
// What their 2026 midterm reading means, in words: campaigning names the party they campaigned for
const midText = (v, party) => ({ 1: "Won their own race", 0.5: `Campaigned for ${party === "R" ? "Republicans" : "Democrats"} in 2026`, "-1": "Lost their race" })[v] || "";
const signedR = v => !v ? "0" : (v > 0 ? "+" : "−") + (Math.abs(v) % 1 ? String(+Math.abs(v).toFixed(2)) : Math.abs(v));

function inputRows(c){
  const by = {}; c.maze.rows.forEach(r => { const b = by[r.id] = by[r.id] || { reading: 0, rows: [] }; b.reading += r.reading; b.rows.push(r); });
  const st = MAZE.standing[c.name] || {}, home = MAZE.home[c.name];
  const note = (e, b) => {
    if (e.id === "statement") { const w = c.statements.filter(s => s.r && !s.wiped && s.share).at(-1) || c.statements.at(-1); return w ? w.text : ""; }
    if (e.id === "midterms") return b ? midText(b.reading, c.party) : "";
    if (e.id === "homeState") return home ? STATE_NAME[home] || home : "";
    if (e.id === "govCurrent") return b ? OFFICE_NAME[b.reading] || "" : c.meta.role.match(/Commentator|Businessman|Activist/) ? "Never elected" : "None";
    if (e.id === "govFormer") return b ? OFFICE_NAME[b.reading] || "" : "";
    if (e.id === "polling") return `${pct(c.pct, c.rounded)} primary average`;
    if (e.id === "travel") return b ? b.rows.map(r => STATE_NAME[(c.news.find(n => n.date === r.date && n.signal === "travel") || {}).state] || "").filter(Boolean).join(", ") : "";
    if (e.id === "lastElection") return b ? LAST_TEXT[b.reading] || "" : st.midterms != null ? "On the 2026 ballot, counted in the midterms" : "";
    if (e.id === "national" || e.id === "congress" || e.id === "book") return b ? "Yes" : "";
    return b && b.rows[0].note ? b.rows[0].note : "";
  };
  return [...MAZE.elements].sort((a, b) => b.w - a.w || a.label.localeCompare(b.label)).map(e => {
    const b = by[e.id];
    return { e, reading: b ? b.reading : 0, has: !!b && Math.abs(b.reading) > 1e-9, note: note(e, b), each: e.id === "travel" || e.id === "ads" || e.id === "noise" };
  });
}
function movesFor(c, M){
  const t = trendOf(c), from = t[0].d;
  return timelineFor(c, M).filter(m => m.d > from && Math.abs(m.after - m.before) >= 0.5).slice(0, 8).reverse().map((m, i) => {
    const top = [...m.why].sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
    const what = m.items.length ? m.items.map(n => n.headline).join(" · ")
      : m.stand.length ? m.stand.map(k => k === "midterms" ? midText(MAZE.standing[c.name][k], c.party) || "The midterms counted" : MAZE_BY_ID[k].label + " counted").join(" · ")
      : m.poll ? "The first 2028 primary polls" : "";
    return { ...m, n: i + 1, label: top ? top.e.label : "Polling", what };
  });
}
// How Presidential Probability is worked out for one person: each input, what was filled in, and the math to the final number
const sgn2 = v => (v > 1e-9 ? "+" : v < -1e-9 ? "−" : "") + Math.abs(v).toFixed(2);
function weightsHTML(c){
  if (!c) {   // the Candidates page: just the weights, lightest to heaviest
    const list = MAZE.elements.map((e, i) => ({ ...e, i })).sort((a, b) => a.w - b.w || a.i - b.i);
    return `<section class="wts" aria-label="Weights"><div class="eyebrow">Weights</div>
    <p class="wts-how">Each input is read from −1 to +1 and multiplied by its weight. In order, from lightest to heaviest:</p>
    <ol class="wts-list">${list.map(e => `<li><span>${e.label}</span><b>${e.w.toFixed(2)}</b></li>`).join("")}</ol>
    <p class="wts-eg"><b>Example:</b> a trip to New Hampshire is 1 × 1.50 = <b>+1.50</b>. Saying “I'm considering it” is 0.50 × 2.00 = <b>+1.00</b>. Each profile shows the full math for that person.</p></section>`;
  }
  const rows = inputRows(c), m = c.maze, P = x => (x * 100).toFixed(1) + "%";
  const shareText = s => s.wiped ? "wiped by a later statement" : !s.r ? "no comment, counts 0" : s.share === 1 ? "counts in full" : s.share ? `counts ${s.share === 0.5 ? "half" : s.share === 0.25 ? "a quarter" : "× " + s.share}` : "not counted";
  const rowHTML = r => {
    const pts = r.e.w * r.reading;
    const words = r.e.id === "statement" && c.statements.length ? `<ul class="pw-said">${c.statements.map(s => `<li>${fd(s.date)} · ${s.label} (${signedR(s.r || 0)}) · ${shareText(s)}${s.url ? ` · <a href="${s.url}" target="_blank" rel="noopener">${s.source}</a>` : ""}</li>`).join("")}</ul>` : "";
    return `<tr class="${r.has ? "on" : "off"}"><td class="pw-ck" aria-label="${r.has ? "Counted" : "Not counted"}">${r.has ? "✓" : "—"}</td>
      <td><b>${r.e.label}</b>${r.note ? `<div class="pw-fill">${r.note}</div>` : ""}<div class="pw-rule">${r.e.how}</div>${words}</td>
      <td class="n">${r.e.id === "travel" ? r.reading : signedR(r.reading)}</td><td class="n pw-w">× ${r.e.w.toFixed(2)}</td>
      <td class="n pw-pts ${pts > 1e-9 ? "up" : pts < -1e-9 ? "down" : "zero"}">${sgn2(pts)}</td></tr>`;
  };
  const block = (kind, title, total, scale) => {
    const list = rows.filter(r => r.e.kind === kind).sort((x, y) => x.e.w - y.e.w || x.e.label.localeCompare(y.e.label));
    return `<tbody><tr class="pw-grp"><th colspan="5">${title}</th></tr>${list.map(rowHTML).join("")}
      <tr class="pw-sub"><td></td><td>${title} points</td><td></td><td></td><td class="n"><b>${sgn2(total)}</b></td></tr></tbody>`;
  };
  const x0 = logit(MAZE.base), xi = MAZE.intentScale * m.intent, xs = MAZE.strengthScale * m.strength, p = logistic(m.x);
  const override = c.status === "declared" ? `${c.name} declared a candidacy, so the chance is set to <b>100%</b>. The inputs below no longer change it.`
    : c.status === "ruled_out" ? `${c.name} ruled out a run, so the chance is set to <b>${P(MAZE.ruledOut)}</b> until a reversal. The inputs below no longer change it.`
    : c.status === "dropped" || c.status === "other_office" ? `${c.name} is out of the presidential race, so the chance is set to <b>0%</b>. The inputs below no longer change it.` : "";
  return `<section class="wts pw" aria-label="Weights"><div class="eyebrow">Weights</div>
    <p class="wts-how">Each input gets a reading from −1 to +1 (trips and ads count 1 per state). The reading times the weight gives the points. A ✓ marks the inputs that count for ${c.name} today; a dash means nothing was filled in, so it adds 0.</p>
    ${override ? `<p class="pw-override">${override}</p>` : ""}
    <div class="tbl-wrap"><table class="pw-tbl"><thead><tr><th></th><th>Input</th><th class="n">Reading</th><th class="n">Weight</th><th class="n">Points</th></tr></thead>
      ${block("intent", "Intent", m.intent)}${block("strength", "Strength", m.strength)}</table></div>
    <div class="pw-math"><div class="eyebrow">Math</div>
      <ol>
        <li><span>Starting point: 25% of names this early end up running. As log-odds:</span><b>${sgn2(x0)}</b></li>
        <li><span>Intent counts 0.50 per point: 0.50 × ${sgn2(m.intent)} =</span><b>${sgn2(xi)}</b></li>
        <li><span>Strength counts 0.20 per point: 0.20 × ${sgn2(m.strength)} =</span><b>${sgn2(xs)}</b></li>
        <li><span>Total log-odds: ${sgn2(x0)} ${xi < 0 ? "−" : "+"} ${Math.abs(xi).toFixed(2)} ${xs < 0 ? "−" : "+"} ${Math.abs(xs).toFixed(2)} =</span><b>${sgn2(m.x)}</b></li>
        <li><span>Converted back to a chance, 1 ÷ (1 + e<sup>${m.x < 0 ? "" : "−"}${Math.abs(m.x).toFixed(2)}</sup>) =</span><b>${P(p)}</b></li>
        <li><span>${NUM(c.sim.runs)} simulations draw a random number from 0 to 1; a run is a yes when it lands under ${override ? P(c.launch) : P(p)}. ${NUM(c.sim.yes)} of ${NUM(c.sim.runs)} runs were yes:</span><b>${(c.sim.odds * 100).toFixed(1)}%</b></li>
      </ol>
      <p class="wts-eg">Intent is the direct evidence of getting ready to run (trips, ads, money, statements), so it counts 2.5 times as much per point as strength (could ${pronoun(c) === "she" ? "she" : "he"} win). These are the site's stated weights. They are not observed base rates.</p></div>
  </section>`;
}

function profileHTML(c, M){
  const moves = movesFor(c, M), t = trendOf(c), yes = Math.round(c.odds);
  const marks = moves.map((m, i) => ({ d: m.d, n: m.n, up: i % 2 === 0 }));
  const rows = inputRows(c);
  const seen = new Set(), news = c.news.filter(n => n.source_url && !seen.has(n.source_url) && seen.add(n.source_url)).sort((a, b) => a.date < b.date ? 1 : -1);
  const tools = pageLink(window.PAGE_ROOT || "../", "tools/");
  return `<div class="pf">
    <a class="pf-back" href="#" data-close>← All candidates</a>
    <section class="pf-head">
      ${photoHTML(c, "pf-ph")}
      <div class="pf-id"><div class="pf-tags"><span class="lbl">${PARTY_ONE[c.party]}${c.meta.from ? " · " + c.meta.from : ""}</span>${phasePillHTML(c)}</div>
        <h1>${c.name}</h1><p>${c.meta.role}</p></div>
      <div class="pf-num"><div class="lbl">Presidential Probability</div>${oddsBig(c, "b")}
        <div class="pf-sub">${c.other ? "No longer a candidate for president" : "Chance to declare a candidacy"}</div>
        <div class="pf-sub">${c.other ? `Announced a run for the ${c.other.race} on ${medDate(c.other.date)}` : `${NUM(c.sim.yes)} of ${NUM(c.sim.runs)} simulations · Updated ${medDate(M.today)}`}</div>
        ${mktBtn(c, "btn-line sm")}</div>
    </section>
    ${weightsHTML(c)}
    <div class="pf-cols">
      <div class="pf-main">
        <section class="panel"><div class="pf-row"><div class="eyebrow">Trend</div>${changeHTML(c)}</div>
          ${trendSVG(c, { w: 640, h: 200, left: 44, fs: 11, sw: 3, marks, dot: 5 })}
          <div class="pf-axis"><span>${fd(t[0].d)}</span><span>${fd(t.at(-1).d)}</span></div></section>
        <section class="panel"><div class="eyebrow">Moves</div>
          ${moves.length ? `<ol class="moves">${moves.slice().reverse().map(m => `<li><b class="mv-n">${m.n}</b><span class="mv-d">${fd(m.d)}</span><span class="mv-w"><b>${m.label}</b>${m.what ? " · " + m.what : ""}</span><span class="mv-v">${m.before.toFixed(1)} → ${P1(m.after)}</span></li>`).join("")}</ol>`
            : `<p class="note">Nothing has moved ${last(c.name)}'s chance by half a point or more since ${fd(t[0].d)}.</p>`}</section>
        <section class="panel"><div class="pf-row"><div class="eyebrow">Simulations</div><span class="note" style="margin:0">Each square is about ${NUM(Math.round(c.sim.runs / 100))} of ${NUM(c.sim.runs)} runs</span></div>
          <div class="sq-grid" role="img" aria-label="${yes} of 100 squares green">${Array.from({ length: 100 }, (_, i) => `<span class="sq ${i < yes ? "yes" : "no"}"></span>`).join("")}</div>
          <div class="sq-key"><span><b class="up">Yes</b> · <b>${NUM(c.sim.yes)}</b> runs ${pronoun(c)} declares</span><span><b class="down">No</b> · <b>${NUM(c.sim.no)}</b> runs ${pronoun(c)} doesn't</span></div></section>
      </div>
      <aside class="pf-side">
        <section class="panel"><div class="eyebrow">Sources</div><ul class="pf-src">
          ${news.slice(0, 8).map(n => `<li>${fd(n.date)}: <a href="${n.source_url}" target="_blank" rel="noopener">${n.source}</a>${n.source2_url ? ` and <a href="${n.source2_url}" target="_blank" rel="noopener">${n.source2}</a>` : ""} · ${n.headline}</li>`).join("")}
          <li>Primary average: ${c.polls.length} national poll${c.polls.length === 1 ? "" : "s"}, graded by pollster</li>
          ${c.polls.slice(0, 6).map(p => `<li>${p.pollster} · ${range(p.start, p.end)} · ${pct(p.pct, p.rounded)}${p.sources[0] ? ` · <a href="${p.sources[0]}" target="_blank" rel="noopener">Source</a>` : ""}</li>`).join("")}
          <li>Weights: <a href="${tools}#maze">the Decision Maze</a></li></ul></section>
      </aside>
    </div>
    <section class="panel pf-bio"><div class="eyebrow">Profile</div><p>${c.meta.bio}</p></section>
  </div>`;
}

/* ---------- The Viability Market: #m-<id> ----------
   Before a candidate declares, it shows where they are forecast to poll if they run.
   Six inputs, each read from 0 to 1, are weighted into a forecast strength S, and the
   forecast share is 45 × S². It's averaged over 14 days, and a new range has to hold
   for 7 days before it shows, so it can't jump in a week. */
const FORECAST = {
  inputs: [
    { id: "name",       w: 1.50, label: "Name recognition",    how: c => `How many voters know who ${pronoun(c)} is` },
    { id: "polling",    w: 1.50, label: "Primary polling",     how: c => `${theirs(c)[0].toUpperCase() + theirs(c).slice(1)} current primary average` },
    { id: "rank",       w: 1.25, label: "Government Ranking",  how: () => "Highest office held" },
    { id: "coalition",  w: 1.25, label: "Coalition backing",   how: c => `The groups and leaders behind ${pronoun(c) === "she" ? "her" : "him"}` },
    { id: "nomination", w: 1.00, label: "Previous nomination", how: c => `Has ${pronoun(c)} won or sought a nomination` },
    { id: "last",       w: 0.50, label: "Last election",       how: c => `${theirs(c)[0].toUpperCase() + theirs(c).slice(1)} most recent general election` }
  ],
  // Readings from 0 to 1 (primary polling, Government Ranking and the last election come from the maze)
  readings: {
    "Kamala Harris":            { name: 1,    coalition: 1,    nomination: 1 },
    "Pete Buttigieg":           { name: 0.75, coalition: 0.66, nomination: 0.5 },
    "Alexandria Ocasio-Cortez": { name: 0.75, coalition: 0.66, nomination: 0 },
    "Gavin Newsom":             { name: 0.75, coalition: 0.66, nomination: 0 },
    "Mark Kelly":               { name: 0.5,  coalition: 0.33, nomination: 0 },
    "Andy Beshear":             { name: 0.25, coalition: 0.33, nomination: 0 },
    "Jon Ossoff":               { name: 0.5,  coalition: 0.33, nomination: 0 },
    "Josh Shapiro":             { name: 0.5,  coalition: 0.66, nomination: 0 },
    "JB Pritzker":              { name: 0.5,  coalition: 0.33, nomination: 0 },
    "Ro Khanna":                { name: 0.25, coalition: 0.33, nomination: 0 },
    "Rahm Emanuel":             { name: 0.5,  coalition: 0.33, nomination: 0 },
    "Cory Booker":              { name: 0.5,  coalition: 0.33, nomination: 0.5 },
    "Gretchen Whitmer":         { name: 0.5,  coalition: 0.33, nomination: 0 },
    "JD Vance":                 { name: 1,    coalition: 1,    nomination: 0 },
    "Marco Rubio":              { name: 0.75, coalition: 0.66, nomination: 0.5 },
    "Ron DeSantis":             { name: 0.75, coalition: 0.33, nomination: 0.5 },
    "Ted Cruz":                 { name: 0.75, coalition: 0.33, nomination: 0.5 },
    "Josh Hawley":              { name: 0.5,  coalition: 0.33, nomination: 0 },
    "Rick Scott":               { name: 0.5,  coalition: 0.33, nomination: 0 },
    "Glenn Youngkin":           { name: 0.25, coalition: 0.33, nomination: 0 },
    "Tucker Carlson":           { name: 0.75, coalition: 0.33, nomination: 0 },
    "Donald Trump Jr.":         { name: 1,    coalition: 0.66, nomination: 0 }
  },
  text: {
    name: { 1: "Known nationwide", 0.75: "Widely known", 0.5: "Known in the party", 0.25: "Known in their state", 0: "Little known" },
    coalition: { 1: "Strong", 0.66: "Solid", 0.33: "Some", 0: "Little" },
    nomination: { 1: "Was the nominee", 0.5: "Ran before", 0: "Never ran" }
  },
  scale: 45, average: 14, hold: 7, pollFull: 40
};
const BANDS = [
  { id: "clear",  label: "Clear frontrunner",     range: "Leads by 20 or more", say: "the clear frontrunner", as: true },
  { id: "front",  label: "Potential frontrunner", range: "Leads or within 5",   say: "a potential frontrunner", as: true },
  { id: "top",    label: "Top tier",              range: "20% or more",         say: "in the top tier" },
  { id: "mid",    label: "Mid-range",             range: "10% to 19%",          say: "in the mid-range (10% to 19%)" },
  { id: "single", label: "Mid single digits",     range: "3% to 9%",            say: "in the mid single digits (3% to 9%)" },
  { id: "low",    label: "Less than 3%",          range: "Under 3%",            say: "at less than 3%" },
  { id: "zero",   label: "0%",                    range: "Not registering",     say: "at 0%" }
];
function forecastReadings(c, pctNow){
  const st = MAZE.standing[c.name] || {}, r = FORECAST.readings[c.name] || { name: 0, coalition: 0, nomination: 0 };
  const le = st.lastElection != null ? st.lastElection : st.midterms != null ? st.midterms : null;
  return { ...r, polling: Math.min(1, pctNow / FORECAST.pollFull), rank: Math.max(st.govCurrent || 0, st.govFormer || 0), last: le == null ? 0.5 : (le + 1) / 2, _le: le };
}
const forecastShare = (c, pctNow) => { const r = forecastReadings(c, pctNow), W = FORECAST.inputs.reduce((t, i) => t + i.w, 0);
  const S = FORECAST.inputs.reduce((t, i) => t + i.w * r[i.id], 0) / W; return FORECAST.scale * S * S; };
function bandOf(p, field){
  const others = field.filter(x => x !== p), top = Math.max(...others, 0);
  if (p < 0.5) return "zero";
  if (p > top && p - top >= 20) return "clear";
  if (p >= 20 && (p >= top || top - p <= 5)) return "front";
  if (p >= 20) return "top";
  if (p >= 10) return "mid";
  if (p >= 3) return "single";
  return "low";
}
// Every candidate's forecast range in a party, averaged over 14 days and held for 7
function forecastParty(M, party){
  const list = M[party]; if (!list || !list.length) return {};
  const days = M.days, A = FORECAST.average, H = FORECAST.hold;
  const raw = list.map(c => c.pctHistory.map(h => h.v == null ? null : forecastShare(c, h.v)));
  const avg = raw.map(s => s.map((_, i) => { const w = s.slice(Math.max(0, i - A + 1), i + 1).filter(v => v != null); return w.length ? w.reduce((t, v) => t + v, 0) / w.length : null; }));
  const out = {};
  list.forEach((c, k) => {
    let shown = null, cand = null, run = 0;
    days.forEach((d, i) => {
      if (avg[k][i] == null) return;
      const b = bandOf(avg[k][i], avg.map(s => s[i]).filter(v => v != null));
      if (shown == null) { shown = b; return; }
      if (b === shown) { cand = null; run = 0; return; }
      if (b === cand) run++; else { cand = b; run = 1; }
      if (run >= H) { shown = b; cand = null; run = 0; }
    });
    out[c.id] = { band: shown || "zero", share: avg[k].at(-1) };
  });
  return out;
}
function marketHTML(c, M){
  if (c.other) return `<div class="pf"><a class="pf-back" href="#" data-close>← All candidates</a><section class="pf-head">${photoHTML(c, "pf-ph")}
    <div class="pf-id"><div class="eyebrow">Viability Market</div><h1>${c.name}</h1><p>${c.name.split(" ").slice(-1)[0]} announced a run for the ${c.other.race} on ${medDate(c.other.date)} and is no longer a candidate for president, so no Viability Market opens.</p>
    <div class="cd-btns" style="margin-top:14px"><a class="btn-gold sm" href="${profileHref(c)}">View Profile</a>${mktBtn(c, "btn-line sm")}</div></div></section></div>`;
  const fc = (M._fc = M._fc || {})[c.party] || (M._fc[c.party] = forecastParty(M, c.party));
  const band = BANDS.find(b => b.id === (fc[c.id] || {}).band) || BANDS.at(-1), r = forecastReadings(c, c.pct), st = MAZE.standing[c.name] || {};
  const shareUrl = location.protocol === "file:" || window.STANDALONE_LINKS ? location.href.split("#")[0] + marketHref(c) : new URL((window.PAGE_ROOT || "../") + "candidates/" + c.id + "/market/", location.href).href;
  const rd = {
    name: FORECAST.text.name[r.name] || "", polling: c.polls.length ? pct(c.pct, c.rounded) : "Not polled", rank: OFFICE_NAME[r.rank] || (c.meta.role.match(/Commentator|Businessman/) ? "Never elected" : "None"),
    coalition: FORECAST.text.coalition[r.coalition] || "", nomination: FORECAST.text.nomination[r.nomination] || "",
    last: r._le == null ? "Never on a ballot" : st.lastElection != null ? LAST_TEXT[st.lastElection] : (st.midterms === 0.5 ? midText(0.5, c.party) : "2026: " + midText(st.midterms, c.party).toLowerCase())
  };
  const s2 = c.stage2, open = isOpen(c), she = pronoun(c), She = she[0].toUpperCase() + she.slice(1);
  const His = theirs(c)[0].toUpperCase() + theirs(c).slice(1), him = she === "she" ? "her" : "him";
  // Where they poll today, on the same ladder as the forecast (only when a poll has asked about them)
  const polled = c.polls.length > 0, now = polled ? BANDS.find(b => b.id === bandOf(c.pct, M[c.party].filter(x => x.polls.length).map(x => x.pct))) : null;
  const tag = b => (b.id === band.id ? `<em class="lad-tg fc">Forecast</em>` : "") + (now && b.id === now.id ? `<em class="lad-tg now">Today</em>` : "");
  const pollList = polled ? `<div class="tbl-wrap"><table class="tbl-in mv-polls"><thead><tr><th>Poll</th><th>Dates</th><th class="n">Sample</th><th class="n">${last(c.name)}</th></tr></thead><tbody>
      ${c.polls.slice().sort((a, b) => b.end.localeCompare(a.end)).map(p => `<tr><td><b>${p.sources[0] ? `<a href="${p.sources[0]}" target="_blank" rel="noopener">${p.pollster}</a>` : p.pollster}</b> ${gradeBadge(p.pollster)}</td><td class="dt">${range(p.start, p.end).replace(/,\s*\d{4}$/, "")}</td><td class="n">${p.n ? p.n.toLocaleString() : "–"}</td><td class="n"><b>${pct(p.pct, p.rounded)}</b></td></tr>`).join("")}
      </tbody></table></div><p class="note">Only ${theirs(c)} number from each poll. These are the polls in ${theirs(c)} current average (the last 30 days, newest poll from each pollster).</p>`
    : `<p class="note">No national primary poll in the last 30 days has asked about ${him}, so there is no polling number for ${him} yet. The forecast comes from the other five inputs, with primary polling counted as zero.</p>`;
  return `<div class="pf mv">
    <div class="mv-top"><a class="pf-back" href="#" data-close>← All candidates</a>
      <div class="mv-link"><span>${shareUrl.replace(/^https?:\/\/[^/]+/, "")}</span><button type="button" data-copy="${shareUrl}">Copy link</button></div></div>
    <section class="pf-head">
      ${photoHTML(c, "pf-ph sm")}
      <div class="pf-id"><div class="eyebrow">Viability Market</div><h1>${c.name}</h1><p class="mv-tag">Unlocking the path to the nomination.</p></div>
      <div class="pf-num mv-state">
        <span class="mv-badge ${open ? "open" : ""}">${open ? "Market open" : "Market not open"}</span>
        <span class="pf-sub">${open ? `Declared. ${She} is in the race.` : `Opens when ${she} declares. Presidential Probability today: <b>${P1(c.odds)}</b>`}</span>
        <a class="mv-go" href="${profileHref(c)}">View Profile →</a></div>
    </section>
    <section class="panel mv-fc"><div class="eyebrow">Forecast</div>
      <p class="mv-say">If ${c.name} announces a presidential run, ${last(c.name)} is forecasted to poll ${band.as ? "as " : ""}<span>${band.say}</span> in the primary, based on weighted inputs and models.</p>
      <p class="note">${polled ? `Today ${she} is polling at ${pct(c.pct, c.rounded)} across ${c.polls.length} national poll${c.polls.length === 1 ? "" : "s"}${now && now.id !== band.id ? ` (${now.label.toLowerCase()})` : ""}.` : `No national primary poll in the last 30 days has asked about ${him}.`} The forecast is where ${she} would poll after announcing, and today's polling is one of its six inputs. This site tracks ${M[c.party].length} ${PARTY_ONE[c.party]}s.</p></section>
    <div class="pf-cols">
      <section class="panel mv-range"><div class="eyebrow">Range</div>
        <ol class="ladder">${BANDS.map(b => `<li class="${b.id === band.id ? "on" : ""} ${now && b.id === now.id ? "now" : ""}"><span>${b.label}${tag(b)}</span><span>${b.range}</span></li>`).join("")}</ol>
        <p class="note">Averaged over ${FORECAST.average} days. A new range has to hold for ${FORECAST.hold} days before it shows.</p>
        <div class="eyebrow mv-pe">${His} polls</div>
        ${pollList}</section>
      <section class="panel mv-in"><div class="eyebrow">Inputs</div>
        <p class="note">The forecast's inputs, each with its weight and ${theirs(c)} reading.</p>
        <div class="tbl-wrap"><table class="tbl-in"><thead><tr><th>Input</th><th class="n">Weight</th><th class="n">Reading</th></tr></thead><tbody>
        ${FORECAST.inputs.map(i => `<tr><td><b>${i.label}</b><div class="sub">${i.how(c)}</div></td><td class="n w">${i.w.toFixed(2)}</td><td class="n">${rd[i.id]}</td></tr>`).join("")}
        </tbody></table></div></section>
    </div>
    <section class="mv-decl"><div class="eyebrow">At declaration</div>
      <p class="note">${open ? "Open now." : `These open the day ${she} declares.`}</p>
      <div class="locks">
        <div class="lock ${open ? "open" : ""}"><b>Early states</b><span>${open && s2 ? `${(s2.pEarlyWinIfRuns * 100).toFixed(0)}% to win an early state` : `${theirs(c)[0].toUpperCase() + theirs(c).slice(1)} odds in each of the first states to vote.`}</span></div>
        <div class="lock ${open ? "open" : ""}"><b>Super Tuesday</b><span>${open && s2 ? `${(s2.pPastSuperTuesdayIfRuns * 100).toFixed(0)}% to get past Super Tuesday` : `The chance ${she} makes it past Super Tuesday.`}</span></div>
        <div class="lock ${open ? "open" : ""}"><b>Delegates</b><span>${theirs(c)[0].toUpperCase() + theirs(c).slice(1)} share of delegates in every simulation.</span></div>
        <div class="lock ${open ? "open" : ""}"><b>Nomination</b><span>${open && s2 ? `${(s2.pNomineeIfRuns * 100).toFixed(1)}% to win the nomination` : `${theirs(c)[0].toUpperCase() + theirs(c).slice(1)} chance to win the nomination.`}</span></div>
      </div></section>
    <p class="stated">These odds reflect the site's stated weights. They are not observed base rates.</p>
  </div>`;
}
function wireOverlay(o){
  o.querySelectorAll("[data-close]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); PDP.close(); }));
  o.querySelectorAll("[data-copy]").forEach(b => b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; } catch (e) { b.textContent = "Select the link above"; }
    setTimeout(() => b.textContent = "Copy link", 1800);
  }));
}
PDP.register("c", id => { const M = window.MARKET, c = M && M.all.find(x => x.id === id); return c && { full: profileHTML(c, M), after: wireOverlay }; });
PDP.register("m", id => { const M = window.MARKET, c = M && M.all.find(x => x.id === id); return c && { full: marketHTML(c, M), after: wireOverlay }; });

/* ---------- The Decision Maze: every candidate inside the circle ---------- */
/* The maze: walls at 10%, 25%, 50% and 75%, each with one opening, a blocked side in every
   corridor, and the outer wall's opening at the top as the exit. The gold path is the way out. */
function mazeWalls(C, R, rOf){
  const pt = (r, d) => [C + r * Math.cos(d * Math.PI / 180), C + r * Math.sin(d * Math.PI / 180)];
  const f = n => n.toFixed(1), GAP = 13;
  // a ring from one side of its opening all the way round to the other side
  const ring = (r, gapAt, cls) => { const [x1, y1] = pt(r, gapAt + GAP), [x2, y2] = pt(r, gapAt - GAP + 360);
    return `<path class="${cls}" d="M${f(x1)},${f(y1)} A${f(r)},${f(r)} 0 1 1 ${f(x2)},${f(y2)}"/>`; };
  const rings = [rOf(10), rOf(25), rOf(50), rOf(75), R], gaps = [-90, 90, -90, 90, -90];
  let walls = rings.map((r, i) => ring(r, gaps[i], i === 4 ? "mz-out" : "mz-wall")).join("");
  // one wall across each corridor, on the side the path doesn't take
  [180, 0, 180, 0].forEach((d, i) => { const [x1, y1] = pt(rings[i], d), [x2, y2] = pt(rings[i + 1], d); walls += `<line class="mz-wall" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`; });
  // the way out: up through the first opening, round the right, down, round the left... and out the top
  const mid = i => (rings[i] + rings[i + 1]) / 2, pts = [[C, C]];
  const sweep = (r, a0, a1) => { for (let d = a0; d <= a1 + 0.01; d += 3) pts.push(pt(r, d)); };
  pts.push(pt(rings[0] - 18, -90));
  sweep(mid(0), -90, 90);      // corridor 1: right side, to the opening at the bottom
  sweep(mid(1), 90, 270);      // corridor 2: left side, to the opening at the top
  sweep(mid(2), -90, 90);      // corridor 3: right side
  sweep(mid(3), 90, 270);      // corridor 4: left side, to the exit at the top
  pts.push([C, C - R - 14]);
  const P = ["M" + pts.map(q => f(q[0]) + "," + f(q[1])).join(" L")];
  const lab = [[10, 0], [25, 1], [50, 2], [75, 3]].map(([v, i]) => { const [x, y] = pt(rings[i] - 4, -64); return `<text x="${f(x)}" y="${f(y)}">${v}%</text>`; }).join("");
  return `<path class="mz-path" d="${P.join(" ")}"/>${walls}<g class="mz-lab">${lab}<text x="${C}" y="${f(C - R - 20)}" class="ex">EXIT · DECLARES</text></g>`;
}
function renderMazeTokens(sel, previewSel, M){
  const host = document.querySelector(sel), pv = document.querySelector(previewSel); if (!host) return;
  const R = 192, C = 220, rOf = p => Math.sqrt(Math.max(0, p) / 100) * R;   // area scale: rings are labeled in percent
  // Each party gets half the circle. Radius is fixed by the odds; tokens slide along their ring until they don't overlap.
  const place = (list, from, to) => {
    const s = [...list].sort((a, b) => b.odds - a.odds), order = [];
    s.forEach((c, i) => order[i % 2 ? s.length - 1 - (i >> 1) : i >> 1] = c);   // alternate ends so close odds sit apart
    const t = order.map((c, i) => ({ c, r: rOf(c.odds), ang: from + (to - from) * (order.length > 1 ? i / (order.length - 1) : 0.5) }));
    const D = 40, xy = q => [q.r * Math.cos(q.ang * Math.PI / 180), q.r * Math.sin(q.ang * Math.PI / 180)];
    for (let it = 0; it < 300; it++) {
      let moved = false;
      for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
        const [x1, y1] = xy(t[i]), [x2, y2] = xy(t[j]), d = Math.hypot(x1 - x2, y1 - y2);
        if (d >= D) continue;
        const push = (D - d) / 2 / Math.max(20, (t[i].r + t[j].r) / 2) * 180 / Math.PI * 0.6, sg = t[i].ang <= t[j].ang ? -1 : 1;
        t[i].ang = Math.min(to, Math.max(from, t[i].ang + sg * push)); t[j].ang = Math.min(to, Math.max(from, t[j].ang - sg * push)); moved = true;
      }
      if (!moved) break;
    }
    return t;
  };
  const toks = [...place(M.D, 106, 254), ...place(M.R, -74, 74)];
  let picked = (M.D.slice().sort((a, b) => b.odds - a.odds)[0] || M.all[0]).id;
  host.innerHTML = `<div class="mz-box">
    <svg viewBox="0 0 440 440" aria-hidden="true">
      ${mazeWalls(C, R, rOf)}
    </svg>
    ${toks.map(t => { const r = t.r, a = t.ang * Math.PI / 180;
      const x = (C + r * Math.cos(a)) / 440 * 100, y = (C + r * Math.sin(a)) / 440 * 100, src = photoSrc(t.c.id);
      return `<button type="button" class="mz-tok ${t.c.party} ${isOut(t.c) ? "is-out" : ""}" data-id="${t.c.id}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%" aria-label="${t.c.name}, ${P1(t.c.odds)}">${src ? `<img src="${src}" alt="">` : `<span>${t.c.mono}</span>`}</button>`; }).join("")}
  </div>`;
  const show = () => {
    host.querySelectorAll(".mz-tok").forEach(b => { const on = b.dataset.id === picked; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    const c = M.all.find(x => x.id === picked); if (!pv || !c) return;
    const t = trendOf(c);
    pv.innerHTML = `<div class="eyebrow">Preview</div>
      <div class="pv-top"><span class="lbl">${PARTY_ONE[c.party]}</span>${phasePillHTML(c)}</div>
      <h2 class="pv-name">${c.name}</h2><p class="pv-role">${roleLine(c)}</p>
      <div class="pv-prob"><span class="lbl">Presidential Probability</span><div class="cd-sub">Chance to declare a candidacy</div>
        <div class="cd-num"><b class="num">${P1(c.odds)}</b><span>${NUM(c.sim.yes)} of ${NUM(c.sim.runs)} simulations</span></div>${barHTML(c)}</div>
      <div class="pv-trend"><span class="lbl">Trend</span>${trendSVG(c, { w: 520, h: 220, left: 46, fs: 13, sw: 4 })}<div class="cd-axis"><span>${fd(t[0].d)}</span><span>Today</span></div></div>
      <div class="cd-btns"><a class="btn-gold" href="${profileHref(c)}">View Profile</a>${mktBtn(c, "btn-line")}</div>
      <p class="cd-note">${c.other ? "No Viability Market opens for a candidate in another race." : isOpen(c) ? "The Viability Market is open." : "A candidate's Viability Market opens if they become a presidential candidate."}</p>`;
  };
  host.addEventListener("click", e => { const b = e.target.closest(".mz-tok"); if (!b) return; picked = b.dataset.id; show(); });
  show();
}
/* ---------- The Decision Maze, one candidate at a time ----------
   The path from "not thinking about it" to "I'm running": gates at 10%, 25%, 50% and 75%, the exit is a declaration.
   Pick someone and see where they stand, which inputs are pushing them toward the exit or holding them back,
   what moved them recently, and what it would take to reach the next gate. */
function renderDecisionMaze(sel, M){
  const host = document.querySelector(sel); if (!host) return;
  const logit = q => Math.log(q / (1 - q));
  let party = "D", picked = ([...M.D].sort((a, b) => b.odds - a.odds)[0] || M.all[0]).id;
  // A square maze with dead ends, the same every time. The way out runs from Start (top left) to the exit (bottom right).
  // Above 50%, a candidate is on the way out: the higher their chance, the closer to the exit.
  // Below 50%, they've turned down a dead end: the lower their chance, the deeper in.
  const COLS = 15, ROWS = 9, S = 38, MX = 14, MT = 34, MB = 40, W = COLS * S + MX * 2, H = ROWS * S + MT + MB;
  const MZ = (() => {
    const N = COLS * ROWS, id = (x, y) => y * COLS + x;
    const build = seed => {
      let a = seed >>> 0; const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const open = [...Array(N)].map(() => new Set()), seen = new Uint8Array(N), stack = [0]; seen[0] = 1;
      while (stack.length) {
        const c = stack.at(-1), x = c % COLS, y = (c / COLS) | 0;
        const nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([u, v]) => u >= 0 && v >= 0 && u < COLS && v < ROWS && !seen[id(u, v)]);
        if (!nb.length) { stack.pop(); continue; }
        const [u, v] = nb[Math.floor(r() * nb.length)], n = id(u, v);
        open[c].add(n); open[n].add(c); seen[n] = 1; stack.push(n);
      }
      // the way out, by walking the tree from the start
      const prev = new Int32Array(N).fill(-1), q = [0]; prev[0] = 0;
      while (q.length) { const c = q.shift(); open[c].forEach(n => { if (prev[n] < 0) { prev[n] = c; q.push(n); } }); }
      const path = []; for (let c = N - 1; ; c = prev[c]) { path.unshift(c); if (c === 0) break; }
      return { open, path };
    };
    let m = null;
    for (let seed = 7; seed < 400 && !m; seed++) { const t = build(seed); if (t.path.length >= N * 0.36 && t.path.length <= N * 0.5) m = t; }
    m = m || build(7);
    const on = new Set(m.path);
    // the dead ends off the way out: from each cell on it, the longest branch that leads nowhere
    m.branches = [];
    m.path.forEach((c, i) => m.open[c].forEach(n => { if (on.has(n)) return;
      const prev = { [n]: c }, q = [n]; let far = n;
      while (q.length) { const k = q.shift(); far = k; m.open[k].forEach(j => { if (j !== prev[k] && !on.has(j) && !(j in prev)) { prev[j] = k; q.push(j); } }); }
      const arm = []; for (let k = far; k !== c; k = prev[k]) arm.unshift(k);
      if (arm.length >= 3) m.branches.push({ i, arm }); }));
    return m;
  })();
  const ctr = c => [MX + (c % COLS + 0.5) * S, MT + (((c / COLS) | 0) + 0.5) * S];
  // The cells a candidate has walked, and how far into the last one
  const route = p => {
    p = Math.max(0, Math.min(100, p));
    const L = MZ.path.length - 1;
    if (p >= 50 || !MZ.branches.length) return { cells: MZ.path, at: p / 100 * L + (p >= 99.9 ? 0.6 : 0), dead: false };
    const want = p / 100 * L, br = MZ.branches.filter(b => b.i <= Math.max(want, MZ.branches[0].i)).sort((a, b) => b.i - a.i)[0] || MZ.branches[0];
    const deep = Math.min(1, (50 - p) / 40), cells = [...MZ.path.slice(0, br.i + 1), ...br.arm];
    return { cells, at: br.i + Math.max(1, deep * br.arm.length), dead: true };
  };
  const walk = p => {   // points from the start to where they are
    const { cells, at, dead } = route(p), k = Math.floor(at), f = at - k;
    const pts = [[MX + 0.5 * S, MT - 2], ...cells.slice(0, Math.min(cells.length, k + 1)).map(ctr)];
    if (k + 1 < cells.length && f > 0) { const [x0, y0] = ctr(cells[k]), [x1, y1] = ctr(cells[k + 1]); pts.push([x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]); }
    else if (k + 1 >= cells.length && !dead && f > 0) { const [x0, y0] = ctr(cells.at(-1)); pts.push([x0, y0 + S * f]); }
    return { pts, dead };
  };
  const line = pts => "M" + pts.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" L");
  const WALLS = (() => {
    let d = ""; const has = (c, n) => MZ.open[c].has(n);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const c = y * COLS + x, X = MX + x * S, Y = MT + y * S;
      if (y === 0 ? x !== 0 : !has(c, c - COLS)) d += `M${X},${Y}h${S}`;
      if (x === 0 || !has(c, c - 1)) d += `M${X},${Y}v${S}`;
      if (x === COLS - 1) d += `M${X + S},${Y}v${S}`;
      if (y === ROWS - 1 && x !== COLS - 1) d += `M${X},${Y + S}h${S}`;
    }
    return d;
  })();
  const GATES = [10, 25, 50, 75];
  const mazeSVG = c => {
    const oth = c.other, col = oth ? "#8f8a80" : colorOf(c), out = c.status === "declared" ? 100 : oth ? 0 : c.odds, me = walk(out), [cx, cy] = me.pts.at(-1);
    // The label at the end of the path: their race, or why they're out
    const endTag = oth ? oth.maze : c.status === "ruled_out" ? "Not running" : c.status === "dropped" ? "Dropped out" : "";
    const tagW = endTag ? 22 + endTag.length * 6.6 : 0, tagX = Math.max(MX + 2, Math.min(W - MX - 2 - tagW, cx - tagW / 2)), tagY = cy + 22 + 24 > H ? cy - 46 : cy + 22;
    const deadTag = endTag ? `<g class="dm-deadtag"><rect x="${tagX.toFixed(1)}" y="${tagY.toFixed(1)}" width="${tagW.toFixed(1)}" height="22" rx="11"/><text x="${(tagX + tagW / 2).toFixed(1)}" y="${(tagY + 15).toFixed(1)}" text-anchor="middle">${endTag.toUpperCase()}</text></g>` : "";
    const h = c.launchHistory, ago = h[Math.max(0, h.length - 31)].v, then = walk(ago).pts.at(-1);
    const gates = GATES.map(g => { const [x, y] = ctr(MZ.path[Math.round(g / 100 * (MZ.path.length - 1))]); return `<g class="dm-gate"><circle cx="${x}" cy="${y}" r="3.5"/></g>`; }).join("");
    const src = photoSrc(c.id), ex = MX + (COLS - 0.5) * S, ey = MT + ROWS * S;
    return `<svg class="dm-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${c.name}: ${endTag ? endTag : P1(c.odds) + ", " + (me.dead ? "headed down a dead end" : "on the way out of the maze")}">
      <path class="dm-walls" d="${WALLS}"/>
      ${gates}
      <text class="dm-se" x="${MX + S + 6}" y="${MT - 10}">START</text><path class="dm-in" d="M${MX + 0.5 * S},${MT - 20} v14 m-6,-6 l6,6 l6,-6"/>
      <g class="dm-exit"><path d="M${ex},${ey + 4} v14 m-7,-7 l7,7 l7,-7"/><text x="${ex}" y="${ey + 34}" text-anchor="end">EXIT · DECLARES</text></g>
      <path class="dm-done" d="${line(me.pts)}" style="stroke:${col}" pathLength="1"/>
      ${Math.abs(ago - c.odds) >= 1 ? `<g class="dm-ago"><circle cx="${then[0].toFixed(1)}" cy="${then[1].toFixed(1)}" r="9" style="stroke:${col}"><title>30 days ago: ${P1(ago)}</title></circle></g>` : ""}
      ${stepsOf(c).map(r => { const t = Math.max(0, Math.min(1, r.p / 100)) * (MZ.path.length - 1), k = Math.floor(t), f = t - k, [x0, y0] = ctr(MZ.path[k]), [x1, y1] = ctr(MZ.path[Math.min(MZ.path.length - 1, k + 1)]);
        return `<g class="dm-step ${r.eff > 0 ? "up" : "dn"}"><circle cx="${(x0 + (x1 - x0) * f).toFixed(1)}" cy="${(y0 + (y1 - y0) * f).toFixed(1)}" r="9"/><text x="${(x0 + (x1 - x0) * f).toFixed(1)}" y="${(y0 + (y1 - y0) * f + 3.6).toFixed(1)}" text-anchor="middle">${r.k}</text><title>${r.k}. ${r.e.label}: ${r.pts > 0 ? "+" : "−"}${Math.abs(r.pts).toFixed(2)}, now ${P1(r.p)}</title></g>`; }).join("")}
      <defs><clipPath id="dmClip"><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="14"/></clipPath></defs>
      <circle class="dm-me" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="15.5" style="stroke:${col}"/>
      ${src ? `<image href="${src}" x="${(cx - 14).toFixed(1)}" y="${(cy - 14).toFixed(1)}" width="28" height="28" clip-path="url(#dmClip)" preserveAspectRatio="xMidYMax slice"${oth ? ' style="filter:grayscale(1)"' : ""}/>` : `<text class="dm-mono" x="${cx.toFixed(1)}" y="${(cy + 5).toFixed(1)}" text-anchor="middle">${c.mono}</text>`}
      ${deadTag}
    </svg>
    <div class="dm-legend"><span><i class="dm-l-me" style="border-color:${col}"></i>${dispName(c.name)} today: <b>${endTag ? endTag : me.dead ? "headed down a dead end" : out >= 100 ? "out of the maze" : "on the way out"}</b></span>${Math.abs(ago - c.odds) >= 1 ? `<span><i class="dm-l-ago" style="border-color:${col}"></i>30 days ago</span>` : ""}<span><i class="dm-l-gate"></i>Gates at 10, 25, 50 and 75%</span></div>
    <p class="note dm-how">Above 50%, a candidate is on the way out: the higher their chance, the closer to the exit. Below 50%, they've turned down a dead end: the lower their chance, the deeper in.</p>`;
  };
  // How the odds are built: 25% to start, then each input pushes or pulls in turn (biggest pushes first, then the pulls)
  const stepsOf = c => {
    const by = {};
    c.maze.rows.forEach(r => { const b = by[r.id] = by[r.id] || { e: r.e, pts: 0, n: 0, notes: [] }; b.pts += r.pts; b.n++; if (r.note) b.notes.push(r.note); });
    const rows = Object.values(by).filter(b => Math.abs(b.pts) > 0.001).map(b => ({ ...b, eff: b.pts * (b.e.kind === "intent" ? MAZE.intentScale : MAZE.strengthScale) }));
    rows.sort((a, b) => (b.eff > 0) - (a.eff > 0) || Math.abs(b.eff) - Math.abs(a.eff));
    let x = logit(MAZE.base);
    return rows.map((r, i) => { x += r.eff; return { ...r, k: i + 1, p: 100 / (1 + Math.exp(-x)) }; });
  };
  const why = c => {
    const by = {};
    c.maze.rows.forEach(r => { const b = by[r.id] = by[r.id] || { e: r.e, pts: 0, n: 0, notes: [] }; b.pts += r.pts; b.n++; if (r.note) b.notes.push(r.note); });
    const rows = Object.values(by).filter(b => Math.abs(b.pts) > 0.001).map(b => ({ ...b, eff: b.pts * (b.e.kind === "intent" ? MAZE.intentScale : MAZE.strengthScale) }))
      .sort((a, b) => Math.abs(b.eff) - Math.abs(a.eff));
    const top = Math.max(0.01, ...rows.map(r => Math.abs(r.eff)));
    const row = r => `<div class="dm-row ${r.pts > 0 ? "up" : "dn"}"><div class="dm-l"><b>${r.e.label}</b><span>${r.e.kind === "intent" ? "Their own moves" : "Standing"}${r.n > 1 ? ` · ${r.n}` : ""}${r.notes[0] && r.n === 1 ? ` · ${r.notes[0]}` : ""}</span></div>
      <div class="dm-bar"><i style="width:${(Math.abs(r.eff) / top * 50).toFixed(1)}%"></i></div><b class="dm-v">${r.pts > 0 ? "+" : "−"}${Math.abs(r.pts).toFixed(2)}</b></div>`;
    return rows.length ? rows.map(row).join("") : `<p class="note">Nothing is moving them yet.</p>`;
  };
  const stepList = c => {
    const st = stepsOf(c);
    if (!st.length) return `<p class="note">Nothing is moving them yet.</p>`;
    return `<ol class="dm-steps"><li class="dm-s0"><i>0</i><div><b>Start</b><span>The starting point for any name this early</span></div><em>${P1(MAZE.base * 100)}</em></li>${st.map(r => `<li class="${r.eff > 0 ? "up" : "dn"}"><i>${r.k}</i><div><b>${r.e.label}</b><span>${r.e.kind === "intent" ? "Their own moves" : "Standing"}${r.n > 1 ? ` · ${r.n}` : ""}${r.notes[0] && r.n === 1 ? ` · ${r.notes[0]}` : ""}</span></div><em><small>${r.pts > 0 ? "+" : "−"}${Math.abs(r.pts).toFixed(2)}</small>${P1(r.p)}</em></li>`).join("")}</ol>
      ${c.other ? `<ol class="dm-steps dm-dead"><li class="dn"><i>✕</i><div><b>${c.other.maze}</b><span>Announced ${medDate(c.other.date)}. All of the steps above came before that.</span></div><em>100% No</em></li></ol>` : ""}
      <p class="note dm-foot">Each number matches a marker in the maze. The percentage is where the candidate stands after that step. The last step lands on today's model reading; the card shows the share of 11,111 simulations.</p>`;
  };
  const next = c => {
    if (c.status === "declared") return `<p><b>${dispName(c.name)} has declared.</b> They're through the maze.</p>`;
    if (c.other) return `<p><b>${dispName(c.name)} is running for the ${c.other.race} instead.</b> No longer a candidate for president.</p>`;
    if (isOut(c)) return `<p><b>${dispName(c.name)} is out.</b></p>`;
    const g = [...GATES, 100].find(v => v > c.odds + 0.05);
    if (g === 100) return `<p>Past every gate. The next step is a declaration.</p>`;
    const need = (logit(g / 100) - c.maze.x) / MAZE.intentScale;
    const trips = Math.max(1, Math.ceil(need / MAZE_BY_ID.travel.w));
    return `<p>The next gate is <b>${g}%</b>. Getting there takes about <b>+${need.toFixed(2)}</b> in their own moves: ${trips === 1 ? "one more trip" : `${trips} more trips`} to a key early state, or a stronger statement about running.</p>`;
  };
  const moves = c => {
    const h = c.launchHistory, byDay = Object.fromEntries(h.map((x, i) => [x.d, i]));
    const list = M.news.filter(n => n.candidate === c.name && n.signal && h.length && n.date >= h[0].d).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
    if (!list.length) return `<p class="note">No dated moves in the last few months.</p>`;
    const shown = new Set();   // a day's move shows once, on its first item
    return list.map(n => { const i = byDay[n.date], mv = i > 0 && !shown.has(n.date) ? h[i].v - h[i - 1].v : null; shown.add(n.date);
      return `<div class="dm-mv"><span class="dm-d">${fd(n.date)}</span><span class="dm-t">${n.source_url ? `<a href="${n.source_url}" target="_blank" rel="noopener">${n.headline}</a>` : n.headline}</span>${mv != null && Math.abs(mv) >= 0.05 ? `<b class="${mv > 0 ? "up" : "dn"}">${mv > 0 ? "+" : "−"}${Math.abs(mv).toFixed(1)}</b>` : "<b></b>"}</div>`; }).join("");
  };
  const draw = () => {
    const list = [...[...M[party]].sort((a, b) => b.odds - a.odds), ...M.other.filter(c => c.party === party)];
    if (!list.some(c => c.id === picked)) picked = list[0].id;
    const c = M.all.find(x => x.id === picked);
    host.innerHTML = `<div class="dm">
      <div class="dm-top"><div class="pseg sm" role="tablist"><button type="button" data-p="D" class="${party === "D" ? "on" : ""}">Democrats</button><button type="button" data-p="R" class="${party === "R" ? "on" : ""}">Republicans</button></div></div>
      <div class="dm-strip" role="listbox" aria-label="Pick a candidate">${list.map(x => { const src = photoSrc(x.id);
        return `<button type="button" class="dm-pick ${x.id === picked ? "on" : ""} ${isOut(x) ? "is-out" : ""}" data-id="${x.id}" style="--c:${colorOf(x)}" role="option" aria-selected="${x.id === picked}"><span class="yn-ph sm ${x.party}">${src ? `<img src="${src}" alt="">` : `<b>${x.mono}</b>`}</span><span class="dm-pn">${dispName(x.name)}</span><b>${P1(x.odds)}</b></button>`; }).join("")}</div>
      <div class="dm-main">
        <div class="dm-card">
          <div class="dm-head"><div><span class="lbl">${PARTY_ONE[c.party]} ${phasePillHTML(c)}</span><h3>${c.name}</h3><p class="note">${roleLine(c)}</p></div>
            <div class="dm-odds">${oddsBig(c, "b", "chance they declare")}</div></div>
          ${mazeSVG(c)}
          <div class="dm-next">${next(c)}</div>
        </div>
        <div class="dm-side">
          <div class="dm-card"><p class="dm-intro">Each candidate has a maze of thoughts before announcing a run for president. How do they navigate and will they complete it?</p>${stepList(c)}</div>
          <div class="dm-card"><div class="lbl">Recent moves</div>${moves(c)}
            <div class="cd-btns" style="margin-top:14px"><a class="btn-gold sm" href="${profileHref(c)}">View Profile</a>${mktBtn(c, "btn-line sm")}</div></div>
        </div>
      </div>
    </div>`;
    const on = host.querySelector(".dm-pick.on"); if (on) on.scrollIntoView({ block: "nearest", inline: "center" });
  };
  host.addEventListener("click", e => {
    const pb = e.target.closest(".dm-top button"); if (pb) { party = pb.dataset.p; draw(); return; }
    const k = e.target.closest(".dm-pick"); if (k) { picked = k.dataset.id; const y = scrollY; draw(); scrollTo(0, y); }
  });
  draw();
}
function renderRings(sel){
  const host = document.querySelector(sel); if (!host) return;
  const by = {}; MAZE.elements.forEach(e => (by[e.ring] = by[e.ring] || []).push(e));
  const each = id => id === "travel" || id === "ads" || id === "noise" ? " each" : "";
  const ring = k => `<div class="ring-r"><b>${k}</b><span>${(by[k] || []).sort((a, b) => a.label.localeCompare(b.label)).map(e => `<b>${e.label}</b> ${e.w.toFixed(2)}${each(e.id)}`).join(" · ")}</span></div>`;
  host.innerHTML = `<div class="rings-2"><div>${[7, 6, 5, 4].map(ring).join("")}</div><div>${[3, 2, 1].map(ring).join("")}</div></div>`;
}
function renderStatementScale(sel){
  const host = document.querySelector(sel); if (!host) return;
  const w = MAZE_BY_ID.statement.w;
  host.innerHTML = `<div class="tbl-wrap"><table class="tbl-in"><thead><tr><th>Their words</th><th class="n">Reading</th><th class="n">Points</th></tr></thead><tbody>
    ${STATEMENT_SCALE.map(s => `<tr><td><b>${s.label}</b><div class="sub">${s.eg}</div></td><td class="n">${s.r == null ? "Last" : signedR(s.r)}</td><td class="n">${s.r == null ? "Last" : signedR(+(s.r * w).toFixed(2))}</td></tr>`).join("")}
  </tbody></table></div>
  <p class="note">The strongest statement counts in full, the next half, then a quarter. A change of heart wipes the earlier ones.</p>`;
}

/* ---------- Unlock The Data: the top three in each party ---------- */
function renderPollTile(sel, M){
  const host = document.querySelector(sel); if (!host) return;
  const side = p => `<div class="pt-side"><span class="pt-h ${p}">${PARTY_NAME[p] === "Democratic" ? "Democrats" : "Republicans"}</span>
    ${[...M[p]].sort((a, b) => b.pct - a.pct).slice(0, 3).map(c => `<div class="pt-bar"><span>${c.name}</span><span class="pt-track"><i style="width:${Math.min(100, c.pct / 40 * 100).toFixed(1)}%;background:${colorOf(c)}"></i></span><b class="num">${pct(c.pct, c.rounded)}</b></div>`).join("")}</div>`;
  host.innerHTML = side("D") + side("R");
}

/* ---------- Scenarios: Current Scenario and Simulated Announcements ----------
   Mark anyone Yes (they announce) or No (they rule it out). Everyone else in their party shifts.
   How much depends on two things:
     closeness: from the lane map (config/model.json, stage2). The same coalition reads 1,
                very different ones read near 0. No lane map entry reads 0.35.
     stature:   0.6 × Government Ranking (highest office held) + 0.4 × forecast share against
                the strongest in the party. A former VP reads near 1; someone never elected
                gets only the name-recognition part.
   A Yes moves each other candidate by −1.5 × closeness × the announcer's stature
   × (1 − 0.7 × their own stature), on the log-odds scale, so a big name is hard to scare off.
   A No moves them the other way at half that size. */
const ANNOUNCE_CROWD = 1.5, RULEOUT_SHARE = 0.5, LANE_SIGMA = 0.6, NO_LANE = 0.35, STATURE_OFFICE = 0.6, SELF_GUARD = 0.7;
function closeness(p, a, b){
  const L = window.PRIMARY_RULES && PRIMARY_RULES.parties[p] && PRIMARY_RULES.parties[p].lanes, x = L && L[a], y = L && L[b];
  if (!x || !y) return NO_LANE;
  const d2 = x.reduce((t, v, i) => t + (v - y[i]) ** 2, 0) / x.length;
  return Math.exp(-d2 / (2 * LANE_SIGMA * LANE_SIGMA));
}
function stature(c, top){
  const st = MAZE.standing[c.name] || {};
  return STATURE_OFFICE * Math.max(st.govCurrent || 0, st.govFormer || 0) + (1 - STATURE_OFFICE) * forecastShare(c, c.pct) / top;
}
function announceScenario(M, pick){
  const out = {}, logit = q => Math.log(q / (1 - q)), inv = x => 1 / (1 + Math.exp(-x));
  ["D", "R"].forEach(p => {
    const list = M[p], top = Math.max(...list.map(c => forecastShare(c, c.pct))), S = {};
    list.forEach(c => S[c.name] = stature(c, top));
    list.forEach(c => {
      const mine = pick.get(c.name);
      if (mine === "yes" || c.status === "declared") { out[c.name] = 1; return; }
      if (mine === "no") { out[c.name] = 0; return; }
      let x = logit(Math.min(0.999, Math.max(0.001, c.launch)));
      list.forEach(a => {
        const v = pick.get(a.name); if (a === c || !v) return;
        const k = ANNOUNCE_CROWD * closeness(p, a.name, c.name) * S[a.name] * (1 - SELF_GUARD * S[c.name]);
        x += v === "yes" ? -k : k * RULEOUT_SHARE;
      });
      out[c.name] = inv(x);
    });
  });
  return out;
}
/* Yes and no bars with photos, like The 29th Vote. opts: { top } */
const YES = "#008000", NO = "#d90429";
function renderYesNo(sel, M, opts = {}){
  const host = document.querySelector(sel); if (!host) return;
  const st = { mode: "current", pick: new Map() };
  const short = dispName;
  const draw = () => {
    const sim = st.mode === "sim", sc = sim ? announceScenario(M, st.pick) : null;
    const val = c => sc ? simulateDeclare(c.name, sc[c.name]).odds * 100 : c.odds;
    const col = p => {
      const list = [...M[p]].sort((a, b) => c0(b) - c0(a)).slice(0, opts.top || 99);
      function c0(c){ return sim ? c.odds : val(c); }   // keep the order steady while you click
      return `<div class="yn-col"><h3 class="yn-h ${p}">${PARTY_NAME[p] === "Democratic" ? "Democrats" : "Republicans"}</h3>${list.map(c => {
        const v = val(c), d = v - c.odds, mine = st.pick.get(c.name), src = photoSrc(c.id);
        const active = v >= 99.95 || c.status === "declared", out = (sim && mine === "no") || isOut(c);
        return `<div class="yn-row ${active ? "ann" : ""} ${out ? "out" : ""}">
          <div class="yn-who"><a class="yn-ph ${c.party || ""}" href="${profileHref(c)}" aria-label="${c.name} profile">${src ? `<img src="${src}" alt="" loading="lazy">` : `<b>${c.mono}</b>`}</a>
            <span class="yn-n"><a href="${profileHref(c)}" title="${c.name}">${short(c.name)}</a>${active ? `<em>Active candidate</em>` : out ? `<em class="no">Not running</em>` : ""}
            ${sim && c.status !== "declared" ? `<span class="yn-yn" role="group" aria-label="Does ${c.name} run?"><button type="button" data-n="${c.name}" data-v="yes" class="${mine === "yes" ? "on y" : ""}" aria-pressed="${mine === "yes"}">Yes</button><button type="button" data-n="${c.name}" data-v="no" class="${mine === "no" ? "on n" : ""}" aria-pressed="${mine === "no"}">No</button></span>` : ""}</span></div>
          <div class="yn-bar" role="img" aria-label="${c.name}: ${v.toFixed(1)}% yes, ${(100 - v).toFixed(1)}% no">
            <i class="y" style="width:${v.toFixed(1)}%"><span>${v >= 14 ? v.toFixed(1) + "%<small> Yes</small>" : ""}</span></i><i class="n" style="width:${(100 - v).toFixed(1)}%"><span>${100 - v >= 14 ? (100 - v).toFixed(1) + "%<small> No</small>" : ""}</span></i>
          </div>
          <span class="yn-d ${sim && !mine && Math.abs(d) >= 0.05 ? (d > 0 ? "yes" : "no") : ""}">${sim && !mine && Math.abs(d) >= 0.05 ? (d > 0 ? "Yes" : "No") + " +" + +Math.abs(d).toFixed(1) : ""}</span>
        </div>`; }).join("")}</div>`;
    };
    const yes = [...st.pick].filter(x => x[1] === "yes").map(x => x[0]), no = [...st.pick].filter(x => x[1] === "no").map(x => x[0]);
    const words = a => a.length < 3 ? a.join(" and ") : a.slice(0, -1).join(", ") + " and " + a.at(-1);
    host.innerHTML = `<div class="pseg yn-tabs" role="tablist" aria-label="Scenario"><button type="button" data-m="current" class="${!sim ? "on" : ""}" role="tab" aria-selected="${!sim}">Current Scenario</button><button type="button" data-m="sim" class="${sim ? "on" : ""}" role="tab" aria-selected="${sim}">Simulated Announcements</button></div>
      ${sim ? `<p class="note yn-explain">${st.pick.size ? [yes.length ? `${words(yes)} ${yes.length > 1 ? "announce" : "announces"}.` : "", no.length ? `${words(no)} ${no.length > 1 ? "rule" : "rules"} it out.` : ""].join(" ") + " Everyone else in the party shifts, most of all those with the same coalition. Big names barely move, and someone who has never held office moves others less." : "Mark anyone Yes or No next to their name. Everyone else in their party shifts, and the change shows next to each bar."}${st.pick.size ? ` <button type="button" class="yn-reset">Clear</button>` : ""}</p>` : ""}
      <div class="yn-cols">${col("D")}${col("R")}</div>
      <div class="cd-key"><span><i style="background:${YES}"></i>Runs for President</span><span><i style="background:${NO}"></i>Will Not Run for President</span><span>${NUM(SIMULATIONS)} simulations each</span></div>`;
  };
  host.addEventListener("click", e => {
    const t = e.target.closest(".yn-tabs button"); if (t) { st.mode = t.dataset.m; draw(); return; }
    if (e.target.closest(".yn-reset")) { st.pick.clear(); draw(); return; }
    const b = e.target.closest(".yn-yn button"); if (b) { const n = b.dataset.n; st.pick.get(n) === b.dataset.v ? st.pick.delete(n) : st.pick.set(n, b.dataset.v); draw(); }
  });
  draw();
}
