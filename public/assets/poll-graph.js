/* =========================================================
   POLLS: the weighted primary average since the 2026 midterms
   A poll's weight = grade weight × sample size × recency:
     grade:   A 1.00, B 0.85, C 0.65, D 0.25, no grade 0.50
     sample:  √(sample ÷ 1,000), kept between 0.5 and 1.5
     recency: halves every 14 days after the poll's last field day
   Each day's average uses the latest poll from each pollster in the past 30 days.
   The band is the average ± the larger of the weighted spread of the polls
   and the typical margin of error ÷ √(number of polls).
   ========================================================= */
const PG_FROM = "2026-11-04";              // polls fielded after the 2026 midterms
const PG_GRADE = { A: 1.00, B: 0.85, C: 0.65, D: 0.25 }, PG_NOGRADE = 0.5, PG_HALF = 14, PG_WINDOW = 30;
const pgGrade = p => PG_GRADE[letterOf(p.pollster)] ?? PG_NOGRADE;
const pgSample = p => Math.max(0.5, Math.min(1.5, Math.sqrt((p.sample || 1000) / 1000)));
let PG_MODE = "w";   // "w" weighted, "u" unweighted (every poll counts the same)
const pgWeight = (p, asOf) => PG_MODE === "u" ? 1 : pgGrade(p) * pgSample(p) * Math.pow(0.5, Math.max(0, (day(asOf) - day(p.end)) / MS_DAY) / PG_HALF);
const pgShort = n => ({ "Alexandria Ocasio-Cortez": "AOC", "Donald Trump Jr.": "Trump Jr." })[n] || n;
const pgId = n => n.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
let PG_PARTY = "D";
const pgPhoto = (n, cls = "") => { const src = photoSrc(pgId(n)); return `<span class="yn-ph ${PG_PARTY} ${cls}">${src ? `<img src="${src}" alt="">` : `<b>${n.split(" ").map(w => w[0]).join("").slice(0, 3)}</b>`}</span>`; };
const pgDays = (a, b) => { const out = []; for (let d = day(a); d <= day(b); d = new Date(+d + MS_DAY)) out.push(d.toISOString().slice(0, 10)); return out; };

function pgAverage(polls, race, asOf, win = PG_WINDOW){
  const latest = {};
  polls.forEach(p => { if (!p.races[race] || p.end > asOf || (day(asOf) - day(p.end)) / MS_DAY > win) return;
    if (!latest[p.pollster] || p.end > latest[p.pollster].end) latest[p.pollster] = p; });
  const used = Object.values(latest), by = {};
  used.forEach(p => { const w = pgWeight(p, asOf); p.races[race].forEach(c => { if (/^(Undecided|Someone else|Other)/i.test(c.name)) return;
    (by[c.name] = by[c.name] || { name: c.name, party: c.party, w: 0, s: 0, vals: [] }); by[c.name].w += w; by[c.name].s += w * c.pct; by[c.name].vals.push([c.pct, w, p.moe]); }); });
  return Object.values(by).map(c => {
    const avg = c.s / c.w, sd = Math.sqrt(c.vals.reduce((t, [v, w]) => t + w * (v - avg) ** 2, 0) / c.w);
    const moe = c.vals.map(v => v[2]).filter(m => !isNaN(m)); const m = moe.length ? moe.reduce((a, b) => a + b, 0) / moe.length : 3;
    const half = Math.max(sd, m / Math.sqrt(c.vals.length));
    return { name: c.name, party: c.party, avg, lo: Math.max(0, avg - half), hi: avg + half, n: c.vals.length };
  });
}

function pgRender(polls, race, today, ids = {}){
  ids = { chart: "#pgChart", title: "#pgTitle", sub: "#pgSub", legend: "#pgLegend", list: true, ...ids };
  PG_PARTY = race === "rep_primary" ? "R" : "D";
  const P = polls.filter(p => (p.late ? p.end : p.start) >= PG_FROM && p.races[race]);
  const host = $(ids.chart); if (!P.length) { host.innerHTML = `<p class="note">No polls since the midterms yet.</p>`; return; }
  const first = P.map(p => p.end).sort()[0], days = pgDays(first, today);
  const series = {}; days.forEach(d => pgAverage(P, race, d).forEach(c => (series[c.name] = series[c.name] || { name: c.name, pts: {} }).pts[d] = c));
  // A name gets a line once enough polls have named it (the same rule as the candidate lineup: MIN_POLLS, or tracked before polling)
  const seen = {}; polls.filter(p => p.races[race]).forEach(p => p.races[race].forEach(c => seen[c.name] = (seen[c.name] || 0) + 1));
  const party = race === "rep_primary" ? "R" : "D", minPolls = typeof MIN_POLLS === "number" ? MIN_POLLS : 3;
  const joined = n => (seen[n] || 0) >= minPolls || ((typeof UNPOLLED === "object" && UNPOLLED[party]) || []).includes(n);
  const now = pgAverage(P, race, today).filter(c => joined(c.name)).sort((a, b) => b.avg - a.avg);
  const shown = now.filter(c => c.avg >= 1).slice(0, 9).map(c => c.name);
  const top = Math.max(...now.map(c => c.hi)), yMax = Math.max(20, Math.ceil((top + 2) / 10) * 10);
  const phone = matchMedia("(max-width: 700px)").matches;
  const W = phone ? 420 : 900, H = phone ? 340 : 440, L = 36, R = phone ? 12 : 150, T = 14, B = 30, iw = W - L - R, ih = H - T - B;
  const x = i => L + (days.length > 1 ? i / (days.length - 1) * iw : iw), y = v => T + ih - v / yMax * ih;
  const col = n => candColor(n);
  let g = "";
  for (let v = 0; v <= yMax; v += yMax > 40 ? 10 : 5) g += `<line class="pg-grid" x1="${L}" x2="${L + iw}" y1="${y(v)}" y2="${y(v)}"/><text class="pg-ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}%</text>`;
  const step = Math.max(1, Math.ceil(days.length / (phone ? 4 : 7)));
  days.forEach((d, i) => { if ((i % step === 0 && (i === 0 || days.length - 1 - i >= step * 0.6)) || i === days.length - 1) g += `<text class="pg-ax" x="${x(i)}" y="${H - 8}" text-anchor="${i === 0 ? "start" : i === days.length - 1 ? "end" : "middle"}">${fd(d)}</text>`; });
  const idx = d => days.indexOf(d);
  shown.slice().reverse().forEach(n => {
    const pts = days.map((d, i) => [i, series[n].pts[d]]).filter(q => q[1]);
    if (!pts.length) return;
    const band = pts.map(([i, c]) => `${x(i).toFixed(1)},${y(c.hi).toFixed(1)}`).join(" ") + " " + pts.slice().reverse().map(([i, c]) => `${x(i).toFixed(1)},${y(c.lo).toFixed(1)}`).join(" ");
    const line = pts.map(([i, c]) => `${x(i).toFixed(1)},${y(c.avg).toFixed(1)}`).join(" ");
    g += `<g class="pg-s" data-n="${n}"><polygon class="pg-band" points="${band}" style="fill:${col(n)}"/><polyline class="pg-case" points="${line}"/><polyline class="pg-line" points="${line}" style="stroke:${col(n)}"/></g>`;
  });
  // single polls
  P.forEach(p => p.races[race].forEach(c => { if (!shown.includes(c.name) || idx(p.end) < 0) return;
    g += `<circle class="pg-dot" cx="${x(idx(p.end)).toFixed(1)}" cy="${y(c.pct).toFixed(1)}" r="${(2 + 3 * pgGrade(p) * pgSample(p)).toFixed(1)}" style="fill:${col(c.name)}"><title>${p.pollster}, ${fd(p.end)}: ${c.name} ${c.pct}%</title></circle>`; }));
  // the end of each line blinks in the candidate's color
  shown.forEach(n => { const c = series[n].pts[today]; if (!c) return;
    g += `<circle class="pg-pulse" cx="${x(days.length - 1)}" cy="${y(c.avg).toFixed(1)}" r="5" style="fill:${col(n)};stroke:${col(n)}"/><circle class="pg-end" cx="${x(days.length - 1)}" cy="${y(c.avg).toFixed(1)}" r="4.5" style="fill:${col(n)}"/>`; });
  // labels with photos at the right end
  let labs = "";
  if (!phone) {
    const L2 = shown.slice(0, 7).map(n => ({ n, y: y(series[n].pts[today].avg) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < L2.length; i++) if (L2[i].y - L2[i - 1].y < 34) L2[i].y = L2[i - 1].y + 34;
    const over = L2.length ? L2.at(-1).y - (T + ih) : 0; if (over > 0) L2.forEach(l => l.y -= over);
    for (let i = L2.length - 2; i >= 0; i--) if (L2[i + 1].y - L2[i].y < 34) L2[i].y = L2[i + 1].y - 34;
    labs = L2.map(l => `<div class="pg-lab" style="top:${(l.y / H * 100).toFixed(2)}%;--c:${col(l.n)}">${pgPhoto(l.n, "sm")}<span><b>${pgShort(l.n)}</b>${series[l.n].pts[today].avg.toFixed(1)}%</span></div>`).join("");
  }
  host.innerHTML = `<div class="pg-wrap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${race === "dem_primary" ? "Democratic" : "Republican"} primary polling average since the midterms">${g}<line class="pg-hover" x1="0" x2="0" y1="${T}" y2="${T + ih}" style="display:none"/></svg><div class="pg-labs" style="left:${((L + iw) / W * 100).toFixed(2)}%">${labs}</div><div class="pg-tip" hidden></div></div>`;
  $(ids.title).textContent = (race === "dem_primary" ? "Democratic" : "Republican") + " primary · national average" + (PG_MODE === "u" ? ", unweighted" : "");
  $(ids.sub).textContent = `${P.length} poll${P.length === 1 ? "" : "s"} since the midterms · ${fd(first)} to ${fd(today)}`;
  $(ids.legend).innerHTML = now.filter(c => c.avg >= 1).slice(0, 9).map(c => `<span style="--c:${col(c.name)}">${pgPhoto(c.name, "sm")}<b>${pgShort(c.name)}</b><em>${c.avg.toFixed(1)}%</em></span>`).join("");
  // the tooltip: a frosted card that follows the pointer
  const svg = host.querySelector("svg"), tip = host.querySelector(".pg-tip"), hv = host.querySelector(".pg-hover"), wrap = host.querySelector(".pg-wrap");
  const move = e => {
    const r = svg.getBoundingClientRect(), sx = (e.clientX - r.left) / r.width * W;
    if (sx < L - 4 || sx > L + iw + 4) { hide(); return; }
    const i = Math.max(0, Math.min(days.length - 1, Math.round((sx - L) / iw * (days.length - 1)))), d = days[i];
    const rows = shown.map(n => series[n].pts[d]).filter(Boolean).sort((a, b) => b.avg - a.avg);
    hv.style.display = ""; hv.setAttribute("x1", x(i)); hv.setAttribute("x2", x(i));
    tip.hidden = false;
    tip.innerHTML = `<div class="pg-tip-h">${new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</div>${rows.map(c => `<div class="pg-tip-r" style="--c:${col(c.name)}">${pgPhoto(c.name, "sm")}<span class="nm">${pgShort(c.name)}</span><b>${c.avg.toFixed(1)}%</b><em>${c.lo.toFixed(1)}–${c.hi.toFixed(1)}</em></div>`).join("")}`;
    const px = x(i) / W * r.width, wr = wrap.getBoundingClientRect();
    const want = px + 18 + tip.offsetWidth > wr.width ? px - tip.offsetWidth - 18 : px + 18;
    tip.style.left = Math.max(0, Math.min(wr.width - tip.offsetWidth, want)) + "px";
    tip.style.top = Math.max(0, Math.min(wr.height - tip.offsetHeight, (e.clientY - wr.top) - tip.offsetHeight / 2)) + "px";
  };
  const hide = () => { tip.hidden = true; hv.style.display = "none"; };
  svg.addEventListener("pointermove", move); svg.addEventListener("pointerleave", hide);
  if (ids.list && typeof pgList === "function") pgList(P.concat((window.PG_LATE || []).filter(p => p.races[race])), race);
}
