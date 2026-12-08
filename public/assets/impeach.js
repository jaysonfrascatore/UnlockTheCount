/* Impeachment Tracker: one page per person (Hegseth, Trump), each with a 119th / 120th Congress menu.
   Data: data/impeach/cases.json (steps, timeline, sources), data/impeach/house-119.csv (the 433 members)
   and one file of positions per vote (data/impeach/<case>-119.csv). Built by tools/impeachment.py. */
(function () {
const CASE = document.body.dataset.case;
const ROOT = window.DATA_ROOT || "../../../data/";
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const pctOf = (k, n) => n ? Math.round(k / n * 100) + "%" : "0%";
const pc1 = p => p < 0.001 ? "<0.1%" : p > 0.999 ? ">99.9%" : (p * 100).toFixed(1) + "%";
const PARTY_NAME = { D: "Democrats", R: "Republicans", I: "Independent" };
const PARTY_COLOR = { D: "#2b5fb4", R: "#b32b2b", I: "#7b2cbf" };
const dist = m => `${m.party}-${m.state}${+m.district ? "-" + m.district : "-AL"}`;
const lastName = m => m.name.replace(/,? (Jr\.|Sr\.|II|III|IV)$/, "").split(" ").pop();
let C, CASEDATA, MEMBERS = [], POS = {}, CONG = "119", FILTER = null, QUERY = "";

/* ---------- Status: a tracking bar like a package's ---------- */
function drawSteps(steps){
  $("#impSteps").innerHTML = `<ol class="imp-steps">${steps.map(s => `<li class="${s.state}"><i aria-hidden="true">${s.state === "done" ? "✓" : s.state === "stop" ? "✕" : ""}</i><b>${s.label}</b>${s.date ? `<span>${s.date}</span>` : ""}${s.note ? `<em>${s.note}</em>` : ""}</li>`).join("")}</ol>`;
}

/* ---------- Odds ---------- */
// Stated weights. Each member's chance to vote each way on the next vote, from how they voted last time.
const NEXT = {
  advance: { yes: 0.92, present: 0.05, no: 0.03 },
  present: { yes: 0.25, present: 0.65, no: 0.10 },
  table:   { yes: 0.10, present: 0.10, no: 0.80 },
  R:       { yes: 0.005, present: 0.015, no: 0.98 },
  massie:  { yes: 0.20, present: 0.60, no: 0.20 }
};
const ABSENT = 0.04;      // 7 of 433 missed the September vote and 18 missed the November one; December weeks run higher
const SIMS = 11111;
function rngOf(seed){ let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gaussOf(r){ let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
// Runs the next vote 11,111 times. A vote to table fails only if more members vote against tabling than for it;
// present votes and absences don't count toward either side.
function simulate(probsOf, seed){
  const r = rngOf(seed), ps = MEMBERS.map(probsOf);
  let pass = 0; const yesH = [], noH = [], prH = [];
  for (let k = 0; k < SIMS; k++) {
    const swing = gaussOf(r) * 0.06;            // the whole caucus can lean a little together
    let y = 0, n = 0, pr = 0;
    for (const p of ps) {
      if (r() < ABSENT) continue;
      const yes = Math.min(1, Math.max(0, p.yes + (p.dem ? swing : 0))), u = r();
      if (u < yes) y++; else if (u < yes + p.present) pr++; else n++;
    }
    if (y > n) pass++;
    yesH.push(y); noH.push(n); prH.push(pr);
  }
  const med = a => { const s = [...a].sort((x, z) => x - z); return s[s.length >> 1]; };
  return { p: pass / SIMS, pass, yes: med(yesH), no: med(noH), present: med(prH) };
}
function oddsTrump119(){
  const sim = simulate(m => {
    const k = m.bioguide === "M001184" ? "massie" : m.party === "D" ? (POS[m.bioguide] in NEXT ? POS[m.bioguide] : "advance") : "R";
    return { ...NEXT[k], dem: m.party === "D" };
  }, 20261209);
  return `<div class="imp-odds">
    <div class="imp-big imp-yes"><span>House impeaches on December 9</span><b>${pc1(sim.p)}</b><em>${sim.pass.toLocaleString()} of ${SIMS.toLocaleString()} simulations</em></div>
    <div class="imp-big imp-no"><span>Articles tabled or blocked</span><b>${pc1(1 - sim.p)}</b><em>${(SIMS - sim.pass).toLocaleString()} of ${SIMS.toLocaleString()} simulations</em></div>
    <div class="imp-typ"><span>Typical simulation</span><b>${sim.no}–${sim.yes}</b><em>to table, with ${sim.present} present</em></div>
  </div>
  <p class="note imp-onote">Each member's chance comes from their vote on Green's September resolution: those who voted to keep it alive vote that way again 92% of the time, those who voted present 25%, Democrats who voted to table it 10%, and Republicans 0.5%. Every member has a 4% chance of missing the vote. These are the site's stated weights, not past results.</p>`;
}
function odds120(){
  const H = CASEDATA.house120, isH = CASE === "hegseth";
  // Stated weights for a vote in the 120th Congress, from the last vote in the 119th
  const dYes = isH ? 0.92 : 0.70, dPres = isH ? 0.02 : 0.22, rYes = isH ? 0.05 : 0.01;
  const seats = [...Array(H.D).fill("D"), ...Array(H.R).fill("R"), ...Array(H.open).fill("O")];
  const r = rngOf(isH ? 2027 : 2028); let pass = 0;
  for (let k = 0; k < SIMS; k++) {
    let y = 0, n = 0;
    for (const s0 of seats) {
      const s = s0 === "O" ? (r() < 0.5 ? "D" : "R") : s0;
      if (r() < ABSENT) continue;
      const u = r(), yes = s === "D" ? dYes : rYes, pres = s === "D" ? dPres : 0.01;
      if (u < yes) y++; else if (u >= yes + pres) n++;
    }
    if (y > n) pass++;
  }
  const pPass = pass / SIMS;
  const stay = isH ? 0.85 : 1, held = isH ? 0.6 : 0.4;
  const total = stay * held * pPass;
  return `<div class="imp-odds">
    <div class="imp-big imp-yes"><span>Impeached in the 120th Congress</span><b>${pc1(total)}</b><em>${isH ? "Still in office × a vote is held × it passes" : "A vote is held × it passes"}</em></div>
    <div class="imp-big"><span>If a vote is held</span><b>${pc1(pPass)}</b><em>${pass.toLocaleString()} of ${SIMS.toLocaleString()} simulations pass</em></div>
    ${isH ? `<div class="imp-big"><span>Leaves office first</span><b>${Math.round((1 - stay) * 100)}%</b><em>Fired, replaced or resigns before a vote</em></div>` : `<div class="imp-big"><span>A vote is held</span><b>${Math.round(held * 100)}%</b><em>Stated weight</em></div>`}
  </div>
  <div class="table-scroll"><table class="ev-tbl imp-w"><thead><tr><th>Input</th><th class="num">Weight</th><th>Why</th></tr></thead><tbody>
    ${isH ? `<tr><td>Still in office when a vote comes</td><td class="num"><span class="wpill">85%</span></td><td>He says he's "100% committed" to serving through the end of Trump's term, and Trump has backed him. A firing, a replacement or a resignation would end the impeachment.</td></tr>` : ""}
    <tr><td>Articles reach a House vote</td><td class="num"><span class="wpill">${Math.round(held * 100)}%</span></td><td>${isH ? "Jeffries, expected to be Speaker, said the November vote was \"just the beginning.\" Massie, who filed the articles, leaves in January." : "Green leaves in January, and Democratic leaders have said impeachment needs a full investigation first."}</td></tr>
    <tr><td>Each Democrat votes yes</td><td class="num"><span class="wpill">${Math.round(dYes * 100)}%</span></td><td>${isH ? "Every Democrat who voted in November voted to keep the articles on the floor." : "In September, 70% of Democrats who voted kept Green's resolution alive, 22% voted present and 8% voted to table it."}</td></tr>
    <tr><td>Each Republican votes yes</td><td class="num"><span class="wpill">${Math.round(rYes * 100)}%</span></td><td>${isH ? "Massie was the only Republican to vote against sending the articles to committee." : "No Republican voted to keep any of Green's resolutions alive."}</td></tr>
    <tr><td>Seats</td><td class="num">${H.D}–${H.R}</td><td>${H.note} The ${H.open} open seats are split evenly in each simulation.</td></tr>
  </tbody></table></div>
  <p class="note imp-onote">A majority of members voting is needed; present votes don't count either way. Removal would then take ${CASEDATA.senate120.convict} votes in a Senate with ${CASEDATA.senate120.D} Democrats.</p>`;
}

/* ---------- The House: 435 seats in a half circle ---------- */
function seatXY(n){
  const rows = 12, r0 = 110, r1 = 300, cx = 320, cy = 320, radii = [...Array(rows)].map((_, i) => r0 + (r1 - r0) * i / (rows - 1));
  const tot = radii.reduce((a, b) => a + b, 0); const counts = radii.map(r => Math.round(n * r / tot)); counts[rows - 1] += n - counts.reduce((a, b) => a + b, 0);
  const pts = []; radii.forEach((r, i) => { const c = counts[i]; for (let k = 0; k < c; k++) { const a = Math.PI * (1 - (c > 1 ? k / (c - 1) : .5)); pts.push({ a, x: cx + r * Math.cos(a), y: cy - r * Math.sin(a) }); } });
  return pts.sort((p, q) => q.a - p.a || p.y - q.y);
}
function drawChamber(seats){        // seats: [{ color, m, cat }] in seat order, 435 long
  const pts = seatXY(435);
  $("#impChamber").innerHTML = `<div class="imp-wrap"><svg viewBox="0 0 640 336" role="img" aria-label="All 435 House seats">
    ${pts.map((p, i) => { const s = seats[i] || { color: "transparent", vac: true };
      return `<circle class="imp-seat${s.vac ? " vac" : ""}${FILTER && s.cat !== FILTER ? " dim" : ""}" data-i="${i}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="6.2" style="fill:${s.color};stroke:${s.m ? PARTY_COLOR[s.m.party] : "var(--line-2)"}"/>`; }).join("")}
    <text x="320" y="300" class="imp-mid">${CONG === "119" ? "433" : "435"}</text><text x="320" y="322" class="imp-midl">${CONG === "119" ? "members · 2 vacancies" : "seats"}</text>
  </svg><div class="imp-tip" hidden></div></div>`;
  const wrap = $("#impChamber .imp-wrap"), tip = wrap.querySelector(".imp-tip");
  const show = (el, x, y) => { const s = seats[+el.dataset.i]; if (!s || !s.m) { tip.hidden = true; return; } const r = wrap.getBoundingClientRect();
    tip.innerHTML = `<b>${esc(s.m.name)}</b> <span class="imp-pp ${s.m.party}">${dist(s.m)}</span><div><i style="background:${s.color}"></i>${s.label}</div>`;
    tip.hidden = false; tip.style.left = Math.max(0, Math.min(r.width - tip.offsetWidth, x - r.left - tip.offsetWidth / 2)) + "px"; tip.style.top = Math.max(0, y - r.top - tip.offsetHeight - 12) + "px"; };
  wrap.querySelectorAll(".imp-seat").forEach(el => { el.addEventListener("pointerenter", e => show(el, e.clientX, e.clientY)); el.addEventListener("click", e => show(el, e.clientX, e.clientY)); });
  wrap.addEventListener("pointerleave", () => tip.hidden = true);
}

/* ---------- 119th Congress: the latest roll call ---------- */
function render119(){
  const c = C.c119, cats = c.cats, by = Object.fromEntries(cats.map(k => [k.id, k]));
  drawSteps(c.steps);
  $("#impStatus").innerHTML = `<b>${c.status}</b>`;
  $("#impOdds").innerHTML = c.odds.kind === "sim" ? oddsTrump119() : `<div class="imp-odds"><div class="imp-big imp-no wide"><span>Impeached in the 119th Congress</span><b>Off the table</b><em>${c.odds.text}</em></div></div>`;
  const count = (k, party) => MEMBERS.filter(m => POS[m.bioguide] === k && (!party || m.party === party)).length;
  const lead = cats[0];
  $("#impCount").innerHTML = `<div><b style="color:${lead.color}">${count(lead.id)}</b><span>of 433</span></div><p>${lead.label} on the latest House vote (${pctOf(count(lead.id), 433)} of members). ${c.question}${c.question.startsWith("Latest") ? "" : `, ${new Date(c.voteDate + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}`}. <a href="${c.roll}" target="_blank" rel="noopener">The House Clerk's roll call</a>.</p>`;
  const bar = (party, label) => { const n = MEMBERS.filter(m => !party || m.party === party).length;
    return `<div class="imp-brow"><span class="imp-bl">${label} <b>${n}</b></span><div class="imp-bar">${cats.map(k => { const v = count(k.id, party); return v ? `<button type="button" class="imp-seg ${FILTER && FILTER !== k.id ? "dim" : ""}" data-cat="${k.id}" style="flex:${v};--c:${k.color}" title="${k.label}: ${v} (${pctOf(v, n)})">${v / n > 0.06 ? `<b>${v}<small> · ${pctOf(v, n)}</small></b>` : ""}</button>` : ""; }).join("")}</div></div>`; };
  $("#impBars").innerHTML = bar(null, "Whole House") + bar("D", "Democrats") + bar("R", "Republicans") + (MEMBERS.some(m => m.party === "I") ? bar("I", "Independent") : "");
  $("#impKey").innerHTML = cats.filter(k => count(k.id)).map(k => `<button type="button" class="sv-k ${FILTER === k.id ? "on" : ""}" data-cat="${k.id}"><i style="background:${k.color}"></i>${k.label} <b>${count(k.id)}</b><span class="sv-kp">${pctOf(count(k.id), 433)}</span></button>`).join("");
  // seats: grouped by position, Democrats first in each group so the parties read left to right
  const order = cats.map(k => k.id), seats = [...MEMBERS].sort((a, b) => order.indexOf(POS[a.bioguide]) - order.indexOf(POS[b.bioguide]) || "DIR".indexOf(a.party) - "DIR".indexOf(b.party) || a.state.localeCompare(b.state) || a.district - b.district)
    .map(m => ({ m, cat: POS[m.bioguide], color: by[POS[m.bioguide]].color, label: by[POS[m.bioguide]].label }));
  seats.push({ vac: true, color: "transparent", label: "Vacant" }, { vac: true, color: "transparent", label: "Vacant" });
  drawChamber(seats);
  $("#impRecord").innerHTML = `<h3>On the record</h3>${c.record.map(r => `<div class="imp-rec"><span>${r.date}</span><p>${r.text} <a href="${r.src}" target="_blank" rel="noopener">${r.srcName}</a></p></div>`).join("")}`;
  drawLists(cats, by);
  $("#impHist").innerHTML = `<div class="table-scroll"><table class="ev-tbl"><thead><tr><th>Date</th><th>Vote</th><th class="num">Result</th><th>Breakdown</th></tr></thead><tbody>${c.history.map(h => `<tr><td>${h.date}</td><td>${h.src ? `<a href="${h.src}" target="_blank" rel="noopener">${h.what}</a>` : h.what}</td><td class="num"><b>${h.tally}</b></td><td>${h.detail}</td></tr>`).join("")}</tbody></table></div>`;
  document.querySelectorAll("#impBars [data-cat], #impKey [data-cat]").forEach(b => b.onclick = () => { FILTER = FILTER === b.dataset.cat ? null : b.dataset.cat; render(); });
}
function drawLists(cats, by){
  const q = QUERY.trim().toLowerCase();
  const hit = m => !q || m.name.toLowerCase().includes(q) || m.state.toLowerCase() === q || dist(m).toLowerCase().includes(q);
  $("#impLists").innerHTML = cats.filter(k => !FILTER || FILTER === k.id).map(k => {
    const list = MEMBERS.filter(m => POS[m.bioguide] === k.id && hit(m)).sort((a, b) => a.state.localeCompare(b.state) || a.district - b.district);
    if (!list.length) return "";
    return `<details class="imp-list"${q || FILTER || list.length < 20 ? " open" : ""}><summary><h3><i style="background:${k.color}"></i>${k.label} <b>${list.length}</b></h3><p class="note">${k.help}.</p></summary>
      <ul>${list.map(m => `<li><span>${esc(m.name)}</span><em class="imp-pp ${m.party}">${dist(m)}</em></li>`).join("")}</ul></details>`; }).join("") || `<p class="note">No member matches “${esc(QUERY)}”.</p>`;
}

/* ---------- 120th Congress: opens January 3, 2027 ---------- */
function render120(){
  const c = C.c120, H = CASEDATA.house120;
  drawSteps(c.steps);
  $("#impStatus").innerHTML = `<b>${c.status}</b>`;
  $("#impOdds").innerHTML = odds120();
  $("#impCount").innerHTML = `<div><b>${H.D}</b><span>Democrats</span></div><p>The 120th Congress is sworn in on January 3, 2027. Members who are still in the House keep their position from the 119th, and new members start with no public position. ${H.note} <a href="${H.src}" target="_blank" rel="noopener">${H.srcName}</a>.</p>`;
  const bar = `<div class="imp-brow"><span class="imp-bl">Whole House <b>435</b></span><div class="imp-bar"><span class="imp-seg" style="flex:${H.D};--c:${PARTY_COLOR.D}"><b>${H.D}<small> · Democrats</small></b></span><span class="imp-seg" style="flex:${H.open};--c:var(--imp-nv)"></span><span class="imp-seg" style="flex:${H.R};--c:${PARTY_COLOR.R}"><b>${H.R}<small> · Republicans</small></b></span></div></div>`;
  $("#impBars").innerHTML = bar;
  $("#impKey").innerHTML = `<span class="sv-k"><i style="background:${PARTY_COLOR.D}"></i>Democrats <b>${H.D}</b></span><span class="sv-k"><i style="background:var(--imp-nv)"></i>Not yet called <b>${H.open}</b></span><span class="sv-k"><i style="background:${PARTY_COLOR.R}"></i>Republicans <b>${H.R}</b></span>`;
  const seats = [...Array(H.D).fill(["D", PARTY_COLOR.D]), ...Array(H.open).fill(["O", "var(--imp-nv)"]), ...Array(H.R).fill(["R", PARTY_COLOR.R])].map(([p, col]) => ({ color: col, cat: p, label: p }));
  drawChamber(seats.map(s => ({ ...s, m: null })));
  $("#impRecord").innerHTML = `<h3>On the record</h3><div class="imp-rec"><span>120th Congress</span><p>${c.lead}${c.leadSrc ? ` <a href="${c.leadSrc}" target="_blank" rel="noopener">${c.leadSrcName}</a>` : ""}</p></div>`;
  $("#impLists").innerHTML = `<p class="note">The member list fills in when the new House is sworn in on January 3, 2027.</p>`;
  $("#impHist").innerHTML = `<p class="note">No votes yet in the 120th Congress. Votes from the 119th are under the 119th Congress menu.</p>`;
}
function render(){ document.body.classList.toggle("imp-120", CONG === "120"); (CONG === "120" ? render120 : render119)(); }

/* ---------- Load ---------- */
const parse = t => { const [h, ...rows] = t.trim().split(/\r?\n/); const k = h.split(","); return rows.map(r => Object.fromEntries(r.split(",").map((v, i) => [k[i], v]))); };
const get = (u, fb) => fetch(ROOT + u + "?t=" + Date.now()).then(r => r.ok ? r.text() : Promise.reject()).catch(() => { const el = document.getElementById(fb); if (el) return el.textContent; throw new Error("no " + u); });
Promise.all([get("impeach/cases.json", "imp-cases"), get("impeach/house-119.csv", "imp-house")]).then(async ([cj, hc]) => {
  CASEDATA = JSON.parse(cj); C = CASEDATA.cases[CASE];
  // the roster: names can hold commas, so it's read with a real CSV split
  MEMBERS = hc.trim().split(/\r?\n/).slice(1).map(line => { const v = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(x => x.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"')); return { bioguide: v[0], name: v[1], party: v[2], state: v[3], district: +v[4], sworn: v[5] }; });
  POS = Object.fromEntries(parse(await get(`impeach/${C.c119.votes}.csv`, "imp-votes-" + CASE)).map(r => [r.bioguide, r.position]));
  const sel = $("#impCong");
  CONG = (new URLSearchParams(location.search).get("congress") || (new Date() >= new Date(CASEDATA.house120.sworn + "T12:00:00") ? "120" : "119"));
  sel.value = CONG;
  sel.onchange = () => { CONG = sel.value; FILTER = null; try { const u = new URL(location.href); u.searchParams.set("congress", CONG); history.replaceState(null, "", u); } catch (e) {} render(); };
  $("#impSearch").oninput = e => { QUERY = e.target.value; if (CONG === "119") { const c = C.c119; drawLists(c.cats, Object.fromEntries(c.cats.map(k => [k.id, k]))); } };
  render();
});
})();
