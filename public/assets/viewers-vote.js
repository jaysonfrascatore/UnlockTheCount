/* =========================================================
   VIEWER'S VOTE
   The page (viewers-vote/), plus the small preview card on the home page and Unlock The Data.
   Votes go to the vote server in worker/index.js at /api/vote. Weeks run Monday 12:00 a.m. to
   Sunday 11:59 p.m. Eastern; one vote per device per week.
   ========================================================= */
(function () {
  const API = "/api/vote";
  const SHOW_AT = 25;                                        // results show once this many votes are in for the week
  const GOALS = [50, 75, 100, 150, 300, 500, 750, 1000];      // the weekly goal climbs as each one is hit
  const UND = "Undecided", UND_COLOR = "#8c949e";
  const APPROVAL = [["approve", "Approve", "#00B050"], ["disapprove", "Disapprove", "#EB5E28"], ["unsure", "Unsure", "#CCC5B9"]];
  const AFF = { D: "Democrat", R: "Republican", I: "Independent" };
  const PARTY = { D: "Democratic", R: "Republican" };
  const root = () => window.PAGE_ROOT || "../";
  const live = () => !window.FORCE_FALLBACK && /^https?:$/.test(location.protocol);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const num = n => n.toLocaleString("en-US");
  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
  const color = n => n === UND ? UND_COLOR : (window.candColor ? window.candColor(n) : "#8c949e");
  const role = n => n === UND ? "Not sure yet" : ((typeof PROFILES !== "undefined" && PROFILES[n]) ? PROFILES[n].role : "");
  const stem = n => typeof photoFile === "function" ? photoFile(n) : n.split(" ").slice(1).join("_").replace(/\./g, "");
  const MON = ["Jan.", "Feb.", "March", "April", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];
  const shortDate = iso => { const [, m, d] = iso.split("-").map(Number); return `${MON[m - 1]} ${d}`; };
  const weekLabel = (a, b) => { const [, m1] = a.split("-").map(Number), [, m2, d2] = b.split("-").map(Number); return m1 === m2 ? `${shortDate(a)}–${d2}` : `${shortDate(a)}–${shortDate(b)}`; };
  const addDays = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

  /* The undecided picture: a grey circle with a plain black head */
  const undecidedSVG = cls => `<svg class="${cls}" viewBox="0 0 40 40" role="img" aria-label="Undecided" style="--cc:${UND_COLOR};background:#c9ced3"><circle cx="20" cy="15.5" r="7" fill="#111"/><path d="M6 37c1.5-8 7-12 14-12s12.5 4 14 12z" fill="#111"/></svg>`;
  function face(n, cls = "vv-ph") {
    if (n === UND) return undecidedSVG(cls);
    const s = stem(n), src = (window.INLINE_PHOTOS || {})[s] || `${root()}photos/${s}.webp`;
    const ini = n.replace(/\bJr\.?/, "").split(/\s+/).map(w => w[0]).join("").slice(0, 2);
    return `<span class="${cls} vv-face" style="--cc:${color(n)}"><img src="${src}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:'${ini}'}))"></span>`;
  }

  /* ---------- Device id: one vote per device per week ---------- */
  function deviceId() {
    let id = "";
    try { id = localStorage.getItem("utc-vv-device") || ""; } catch (e) {}
    if (!/^[\w-]{8,64}$/.test(id)) {
      id = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/[^\w-]/g, "");
      try { localStorage.setItem("utc-vv-device", id); } catch (e) {}
    }
    return id;
  }

  async function getState() {
    const r = await fetch(`${API}/state?device=${encodeURIComponent(deviceId())}`, { credentials: "same-origin", cache: "no-store" });
    if (!r.ok) throw new Error("vote server " + r.status);
    const s = await r.json();
    s.offset = s.now - Date.now();
    return s;
  }

  /* ---------- The weekly goal ---------- */
  function goalInfo(total) {
    const goal = GOALS.find(g => total < g);
    return goal ? { goal, left: goal - total, done: false } : { goal: 1000, left: 0, done: true };
  }
  function goalHTML(s, big) {
    const c = s.current, t = c.total, g = goalInfo(t), scale = Math.max(g.goal, t);
    const seg = k => `<i style="width:${100 * c.aff[k] / scale}%;background:var(--vv-${k})"></i>`;
    return `<div class="vv-goal${big ? " big" : ""}">
      <div class="vv-goal-top"><b>${num(t)} vote${t === 1 ? "" : "s"} this week</b>
        <span>${g.done ? "The weekly goal has been reached, you may still vote before the deadline."
          : `<em>${num(g.left)} to go</em> to this week’s goal of ${num(g.goal)}`}</span></div>
      <div class="vv-bar" role="img" aria-label="${num(t)} of ${num(g.goal)} votes">${seg("D")}${seg("R")}${seg("I")}</div>
      ${big ? `<div class="vv-ladder"><span class="vv-ladder-k">Weekly goals</span>${GOALS.map(x => `<span class="${t >= x ? "hit" : x === g.goal && !g.done ? "next" : ""}">${num(x)}${t >= x ? " ✓" : ""}</span>`).join("")}</div>` : ""}
      <div class="vv-key"><span><i style="background:var(--vv-D)"></i>Democrats ${num(c.aff.D)}</span><span><i style="background:var(--vv-R)"></i>Republicans ${num(c.aff.R)}</span><span><i style="background:var(--vv-I)"></i>Independents ${num(c.aff.I)}</span></div>
    </div>`;
  }

  /* ---------- Countdown to Sunday 11:59 p.m. ET ---------- */
  function countdown(el, s, done) {
    const tick = () => {
      const ms = s.closesAt - (Date.now() + s.offset);
      if (ms <= 0) { clearInterval(t); el.textContent = "A new week has started"; done && done(); return; }
      const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, sec = Math.floor(ms / 1e3) % 60;
      el.innerHTML = `${d ? `<b>${d}</b>d ` : ""}<b>${String(h).padStart(2, "0")}</b>h <b>${String(m).padStart(2, "0")}</b>m <b>${String(sec).padStart(2, "0")}</b>s`;
    };
    const t = setInterval(tick, 1000); tick();
  }

  /* ---------- Averages: every week together, so a slow week or one odd day can't swing it ----------
     Inside a week, no single day counts for more than twice a typical day (once there are 3+ days of votes).
     Across weeks, each week counts by its votes, capped at twice a typical week, and a week under 25 votes
     counts at half. */
  const median = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length ? (b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2) : 0; };
  function weekShares(w, party) {
    const days = Object.values(w.days || {}).map(d => d[party] || {});
    const tots = days.map(d => Object.values(d).reduce((a, b) => a + b, 0));
    const live = tots.filter(Boolean), cap = live.length >= 3 ? 2 * median(live) : Infinity;
    const out = {}; let all = 0;
    days.forEach((d, i) => { if (!tots[i]) return; const k = Math.min(tots[i], cap) / tots[i];
      for (const [c, n] of Object.entries(d)) { out[c] = (out[c] || 0) + n * k; all += n * k; } });
    for (const c in out) out[c] = 100 * out[c] / all;
    return out;
  }
  function averages(weeks, party) {
    const n = weeks.map(w => Object.values(w[party] || {}).reduce((a, b) => a + b, 0));
    const cap = 2 * median(n.filter(Boolean));
    const wt = n.map(v => Math.min(v, cap || v) * (v < SHOW_AT ? 0.5 : 1));
    const shares = weeks.map(w => weekShares(w, party));
    const names = [...new Set(shares.flatMap(s => Object.keys(s)))];
    const series = {};
    for (const c of names) {
      series[c] = shares.map((_, i) => { let a = 0, b = 0;
        for (let k = 0; k <= i; k++) if (wt[k]) { a += (shares[k][c] || 0) * wt[k]; b += wt[k]; }
        return b ? a / b : null; });
    }
    return { series, n };
  }

  /* ---------- Drawing ---------- */
  function standings(c, party) {
    const votes = c[party] || {}, tot = Object.values(votes).reduce((a, b) => a + b, 0);
    const names = Object.keys(votes).sort((a, b) => (a === UND) - (b === UND) || votes[b] - votes[a]);
    if (!tot) return `<div class="vv-col"><p class="vv-empty">No ${PARTY[party]} votes yet this week.</p></div>`;
    const lead = names.find(n => n !== UND) || names[0], max = Math.max(...Object.values(votes));
    return `<div class="vv-col">
      <div class="vv-lead">${face(lead, "vv-ph lg")}<div><div class="vv-k ${party}">${PARTY[party]} leader</div><div class="vv-n">${esc(lead)}</div></div>
        <div class="vv-s"><b>${pct(votes[lead], tot)}%</b><span>${num(votes[lead])} of ${num(tot)} votes</span></div></div>
      ${names.filter(n => n !== lead).map(n => `<div class="vv-row">${face(n, "vv-ph sm")}<div><div class="vv-rn">${esc(n)}</div>
        <div class="vv-tr"><i style="width:${100 * votes[n] / max}%;background:${color(n)}"></i></div></div>
        <div class="vv-pc">${pct(votes[n], tot)}%</div><div class="vv-vt">${num(votes[n])}</div></div>`).join("")}
    </div>`;
  }

  function lineChart(el, weeks, party, inProgress) {
    const { series, n } = averages(weeks, party);
    const names = Object.keys(series);
    if (!names.length) { el.innerHTML = `<p class="vv-empty">The average starts after the first week of votes.</p>`; return; }
    const W = 540, H = 300, L = 36, R = 118, T = 30, B = 44;
    const max = Math.max(10, Math.ceil(Math.max(...names.flatMap(c => series[c].filter(v => v != null))) / 10) * 10);
    const cnt = weeks.length, x = i => cnt === 1 ? (L + W - R) / 2 : L + i * (W - L - R) / (cnt - 1), y = v => T + (H - T - B) * (1 - v / max);
    const last = c => series[c][cnt - 1] ?? 0;
    const order = names.sort((a, b) => last(b) - last(a));
    const labeled = order.filter(c => c !== UND).slice(0, 3).concat(order.includes(UND) ? [UND] : []);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="vv-svg" role="img" aria-label="${PARTY[party]} Viewer’s Vote average by week">`;
    for (let v = 0; v <= max; v += 10) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="vv-grid"/><text class="vv-ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}%</text>`;
    weeks.forEach((w, i) => {
      if (n[i] && n[i] < SHOW_AT) s += `<rect x="${Math.max(L, x(i) - 14)}" y="${T}" width="28" height="${H - T - B}" class="vv-light"/>`;
      const every = Math.ceil(cnt / 6);
      if (i % every === 0 || i === cnt - 1) s += `<text class="vv-ax" x="${x(i)}" y="${H - B + 18}" text-anchor="middle">${shortDate(w.week)}${inProgress && i === cnt - 1 ? "*" : ""}</text><text class="vv-ax sm" x="${x(i)}" y="${H - B + 32}" text-anchor="middle">${num(n[i])} votes</text>`;
    });
    if (n.some(v => v && v < SHOW_AT)) s += `<text class="vv-ax sm" x="${L}" y="${T - 14}">Shaded weeks: under ${SHOW_AT} votes, counted lightly</text>`;
    for (const c of [...order].reverse()) {
      const hi = labeled.includes(c), pts = series[c].map((v, i) => v == null ? null : `${x(i)},${y(v)}`).filter(Boolean);
      s += pts.length > 1 ? `<polyline fill="none" stroke="${color(c)}" stroke-width="${hi ? 2.5 : 1.5}" stroke-opacity="${hi ? 1 : .55}"${c === UND ? ' stroke-dasharray="5 4"' : ""} points="${pts.join(" ")}"/>` : "";
      s += `<circle cx="${x(cnt - 1)}" cy="${y(last(c))}" r="${hi ? 4 : 2.5}" fill="${color(c)}" class="vv-dot"/>`;
    }
    const used = [];
    labeled.map(c => [c, last(c)]).sort((a, b) => b[1] - a[1]).forEach(([c, v]) => {
      let yy = y(v) + 4; while (used.some(u => Math.abs(u - yy) < 14)) yy += 14; used.push(yy);
      s += `<text class="vv-lab" x="${x(cnt - 1) + 10}" y="${yy}">${esc(c === UND ? UND : c.split(" ").filter(w => !/^Jr\.?$/.test(w)).pop())} ${v.toFixed(0)}%</text>`;
    });
    s += `<line class="vv-cross" x1="0" x2="0" y1="${T}" y2="${H - B}" style="display:none"/><rect class="vv-hit" x="${L - 10}" y="${T}" width="${W - L - R + 20}" height="${H - T - B}" fill="transparent"/></svg>`;
    el.innerHTML = `<div class="vv-chart">${s}<div class="vv-tip" hidden></div></div>
      <div class="vv-legend">${order.map(c => `<span><i style="background:${color(c)}"></i>${esc(c)}</span>`).join("")}</div>`;
    // Hover: the week under the pointer, every candidate's average that week
    const svg = el.querySelector("svg"), tip = el.querySelector(".vv-tip"), cross = el.querySelector(".vv-cross");
    const show = ev => {
      const b = svg.getBoundingClientRect(), px = (ev.clientX - b.left) * W / b.width;
      const i = cnt === 1 ? 0 : Math.max(0, Math.min(cnt - 1, Math.round((px - L) / ((W - L - R) / (cnt - 1)))));
      cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.style.display = "";
      const rows = order.filter(c => series[c][i] != null).sort((a, b) => series[b][i] - series[a][i]);
      tip.innerHTML = `<b>Week of ${shortDate(weeks[i].week)}</b><small>${num(n[i])} ${PARTY[party]} votes</small>` +
        rows.map(c => `<div><i style="background:${color(c)}"></i>${esc(c)}<em>${series[c][i].toFixed(1)}%</em></div>`).join("");
      tip.hidden = false;
      const left = x(i) / W * b.width; tip.style.left = (left > b.width / 2 ? left - tip.offsetWidth - 12 : left + 12) + "px";
    };
    svg.addEventListener("pointermove", show);
    svg.addEventListener("pointerleave", () => { tip.hidden = true; cross.style.display = "none"; });
  }

  function winners(s) {
    const done = s.weeks.filter(w => w.week < s.week);
    const top = (w, p) => { const v = w[p] || {}, tot = Object.values(v).reduce((a, b) => a + b, 0);
      const named = Object.entries(v).filter(([c]) => c !== UND).sort((a, b) => b[1] - a[1]);
      return named.length ? { names: named.filter(e => e[1] === named[0][1]).map(e => e[0]), n: named[0][1], tot } : null; };
    const cards = done.slice(-9).map(w => ({ w, live: false }));
    if (s.current.total >= SHOW_AT) cards.push({ w: s.current, live: true });
    if (!cards.length) return `<p class="vv-empty">The first winners are named when this week closes on Sunday at 11:59 p.m. ET.</p>`;
    return `<div class="vv-wk">${cards.reverse().map(({ w, live }) => `<div class="vv-wkc${live ? " live" : ""}">
      <div class="vv-wkh">Week of ${shortDate(w.week)}${live ? "<em>In progress</em>" : ""}</div>
      ${["D", "R"].map(p => { const t = top(w, p); return t ? `<div class="vv-wr">${face(t.names[0], "vv-ph sm")}<div><b>${esc(t.names.join(" and "))}</b>
        <small class="${p}">${live ? "Leading" : t.names.length > 1 ? "Tied" : "Winner"} · ${pct(t.n, t.tot)}% · ${num(t.n)} vote${t.n === 1 ? "" : "s"}</small></div></div>`
        : `<div class="vv-wr"><small>No ${PARTY[p]} votes</small></div>`; }).join("")}
      <span class="vv-light-note">${num(w.total)} votes total${w.total < SHOW_AT ? ` · under ${SHOW_AT}, counted lightly` : ""}</span></div>`).join("")}</div>`;
  }

  function bars(el, title, labels, data, peakLabel) {
    const W = 330, H = 170, T = 8, B = 26, max = Math.max(1, ...data.map(d => d.D + d.R + d.I)), bw = W / labels.length;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="vv-svg" role="img" aria-label="${esc(title)}">`;
    data.forEach((d, i) => { let y0 = H - B;
      for (const k of ["D", "R", "I"]) { const h = d[k] / max * (H - T - B); if (h > 0) { s += `<rect x="${i * bw + 1}" y="${y0 - h}" width="${Math.max(bw - 3, 1)}" height="${Math.max(h - 2, 1)}" rx="2" fill="var(--vv-${k})"><title>${labels[i] || ""} ${AFF[k]}s: ${d[k]}</title></rect>`; y0 -= h; } }
      if (labels[i]) s += `<text class="vv-ax" x="${i * bw + bw / 2}" y="${H - B + 16}" text-anchor="middle">${labels[i]}</text>`; });
    el.innerHTML = `<div class="vv-kick">${esc(title)}${peakLabel ? ` · busiest: ${peakLabel}` : ""}</div>${s}</svg>`;
  }

  function results(box, s) {
    const c = s.current, wk = weekLabel(s.week, s.weekEnd);
    const thisWeek = c.total >= SHOW_AT
      ? `<div class="vv-res">${standings(c, "D")}${standings(c, "R")}</div>`
      : `<p class="vv-empty">Results appear after ${SHOW_AT} votes are in this week. ${num(c.total)} so far.</p>`;
    const weeks = s.weeks.filter(w => w.week < s.week).concat(c.total >= SHOW_AT ? [c] : []);
    const ap = s.approval, apT = ap.approve + ap.disapprove + ap.unsure;
    const hrs = s.byHour.map(h => h.D + h.R + h.I), peak = hrs.some(Boolean) ? hrs.indexOf(Math.max(...hrs)) : -1;
    const hr = h => h === 0 ? "12 a.m." : h < 12 ? `${h} a.m.` : h === 12 ? "12 p.m." : `${h - 12} p.m.`;
    box.innerHTML = `
      <div class="vv-card"><h3 class="vv-h">This week so far</h3><p class="vv-sub">${wk} · Percent of each party’s votes, with the vote count</p>${thisWeek}</div>
      <div class="vv-card"><h3 class="vv-h">The Viewer’s Vote average</h3><p class="vv-sub">Every week, averaged together. Weeks with fewer votes count for less, so a slow week or one unusual day can’t swing the line.${c.total >= SHOW_AT && weeks.length ? " * This week, still in progress." : ""}</p>
        <div class="vv-res"><div><div class="vv-kick D">Democratic primary</div><div id="vvChD"></div></div><div><div class="vv-kick R">Republican primary</div><div id="vvChR"></div></div></div></div>
      <div class="vv-card"><h3 class="vv-h">Weekly winners</h3><p class="vv-sub">Each Sunday at 11:59 p.m. ET the week closes and a winner is named in each primary.</p>${winners(s)}</div>
      <div class="vv-card"><h3 class="vv-h">Who turned out</h3><p class="vv-sub">${wk}, Eastern Time</p>
        <div class="vv-tw"><div><div class="vv-stats">
          <div><b>${num(c.total)}</b><span>Votes this week</span></div><div><b>${num(s.allTime)}</b><span>Votes all time</span></div>
          <div><b class="D">${num(Object.values(c.D).reduce((a, b) => a + b, 0))}</b><span>Democratic ballot</span></div><div><b class="R">${num(Object.values(c.R).reduce((a, b) => a + b, 0))}</b><span>Republican ballot</span></div></div>
          <div class="vv-ap"><div class="vv-kick">Trump job approval · this week</div>
          ${apT >= SHOW_AT ? `<div class="vv-apbar">${APPROVAL.map(([k, , col]) => `<i style="width:${100 * ap[k] / apT}%;background:${col}">${pct(ap[k], apT) >= 12 ? pct(ap[k], apT) + "%" : ""}</i>`).join("")}</div>
          <div class="vv-key">${APPROVAL.map(([k, lab, col]) => `<span><i style="background:${col}"></i>${lab} ${num(ap[k])}</span>`).join("")}</div>`
          : `<p class="vv-empty sm">Shows after ${SHOW_AT} votes.</p>`}</div></div>
          <div id="vvDay"></div><div id="vvHour"></div></div>
        <div class="vv-key"><span><i style="background:var(--vv-D)"></i>Democrat</span><span><i style="background:var(--vv-R)"></i>Republican</span><span><i style="background:var(--vv-I)"></i>Independent</span></div></div>`;
    lineChart(box.querySelector("#vvChD"), weeks, "D", c.total >= SHOW_AT);
    lineChart(box.querySelector("#vvChR"), weeks, "R", c.total >= SHOW_AT);
    bars(box.querySelector("#vvDay"), "Votes by day", ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], s.byDay);
    bars(box.querySelector("#vvHour"), "Votes by hour (ET)", s.byHour.map((_, i) => i % 3 === 0 ? (i === 0 ? "12a" : i < 12 ? i + "a" : i === 12 ? "12p" : (i - 12) + "p") : ""), s.byHour, peak >= 0 ? hr(peak) + " ET" : "");
  }

  /* ---------- The page ---------- */
  function page(app) {
    const ballotEl = app.querySelector("#vvBallot"), resEl = app.querySelector("#vvResults");
    if (!live()) {
      ballotEl.innerHTML = `<div class="vv-card vv-q"><div class="vv-qq">Voting is open on unlockthecount.com</div><p class="vv-sub">This copy of the site can’t reach the ballot box. <a href="https://unlockthecount.com/viewers-vote/">Cast your vote on unlockthecount.com →</a></p></div>`;
      return;
    }
    const pick = { affiliation: null, ballot: null, candidate: null, approval: null };
    let S = null, step = 1;

    const head = n => `<div class="vv-qhead"><span class="vv-qnum">Question ${n} of 3</span><span class="vv-dots">${[1, 2, 3].map(i => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span></div>`;
    const cand = (n, party) => `<button type="button" class="vv-c${pick.candidate === n && pick.ballot === party ? " sel" : ""}" data-c="${esc(n)}" data-p="${party}" aria-pressed="${pick.candidate === n && pick.ballot === party}">
      ${face(n)}<span><b>${esc(n)}</b><small>${esc(role(n))}</small></span><span class="vv-chk"></span></button>`;
    const col = p => `<div class="vv-colb${pick.affiliation === "I" && pick.ballot && pick.ballot !== p ? " dim" : ""}">
      <div class="vv-colh"><span class="${p}">${PARTY[p]} primary</span><span class="vv-fine">${S.lineup[p].length} choices</span></div>
      <div class="vv-grid2">${S.lineup[p].map(n => cand(n, p)).join("")}</div></div>`;

    function draw() {
      if (S.voted) return thanks();
      let h = "";
      if (step === 1) h = `${head(1)}<div class="vv-qq">What political affiliation do you closely align yourself with?</div>
        <p class="vv-sub">This decides which primary ballot appears next.</p>
        <div class="vv-opts">${[["D", "Democrat", "Vote in the Democratic primary poll"], ["R", "Republican", "Vote in the Republican primary poll"], ["I", "Independent", "See both ballots and pick from one party"]]
          .map(([k, lab, sub]) => `<button type="button" class="vv-opt${pick.affiliation === k ? " sel" : ""}" data-aff="${k}" aria-pressed="${pick.affiliation === k}"><span class="vv-ic ${k}">${k}</span><span>${lab}<small>${sub}</small></span></button>`).join("")}</div>
        <div class="vv-btnrow"><span class="vv-fine">No sign-up. Results show after ${SHOW_AT} votes this week.</span><button type="button" class="vv-btn" data-next ${pick.affiliation ? "" : "disabled"}>Next</button></div>`;
      if (step === 2) {
        const both = pick.affiliation === "I";
        h = `${head(2)}<div class="vv-qq">Who is your choice for the ${both ? "2028 presidential" : PARTY[pick.affiliation]} nomination?</div>
          <p class="vv-sub">${both ? "Independents see both primaries side by side." : "Pick one."}</p>
          ${both ? `<div class="vv-note"><b>One vote in total.</b> Pick one candidate from either party. Choosing someone on one side clears the other.</div>` : ""}
          <div class="${both ? "vv-cols" : ""}">${both ? col("D") + col("R") : `<div class="vv-grid2 wide">${S.lineup[pick.affiliation].map(n => cand(n, pick.affiliation)).join("")}</div>`}</div>
          <div class="vv-btnrow"><button type="button" class="vv-btn ghost" data-back>Back</button><button type="button" class="vv-btn" data-next ${pick.candidate ? "" : "disabled"}>Next</button></div>`;
      }
      if (step === 3) h = `${head(3)}<div class="vv-qq">Do you approve or disapprove of the way Donald Trump is handling his job as President?</div>
        <p class="vv-sub">Everyone answers this one, whatever their party.</p>
        <div class="vv-opts ap">${APPROVAL.map(([k, lab, col]) => `<button type="button" class="vv-opt${pick.approval === k ? " sel" : ""}" data-ap="${k}" style="--sel:${col}" aria-pressed="${pick.approval === k}"><span class="vv-sw" style="background:${col}"></span><span>${lab}</span></button>`).join("")}</div>
        <div class="vv-btnrow"><button type="button" class="vv-btn ghost" data-back>Back</button><button type="button" class="vv-btn" data-submit ${pick.approval ? "" : "disabled"}>Submit my vote</button></div>
        <p class="vv-err" hidden></p>`;
      ballotEl.innerHTML = `<div class="vv-card vv-q${step === 2 && pick.affiliation === "I" ? " wide" : ""}">${h}</div>`;
    }

    function thanks() {
      const m = S.mine || {};
      ballotEl.innerHTML = `<div class="vv-card vv-thanks"><div class="vv-check"></div>
        <h2>Thank you for your vote!</h2>
        <p>Come back later to see how the vote changes.</p>
        ${m.candidate ? `<p class="vv-mine">This week: <b>${esc(m.candidate)}</b> in the ${PARTY[m.ballot]} primary · ${esc((APPROVAL.find(a => a[0] === m.approval) || [, ""])[1])} on Trump</p>` : ""}
        <p class="vv-fine">Voting reopens Monday at 12:00 a.m. ET, in <span class="vv-cd" data-cd></span></p>
        ${goalHTML(S, true)}</div>`;
      countdown(ballotEl.querySelector("[data-cd]"), S, reload);
    }

    ballotEl.addEventListener("click", async e => {
      const t = e.target.closest("button"); if (!t || t.disabled) return;
      if (t.dataset.aff) { if (pick.affiliation !== t.dataset.aff) Object.assign(pick, { ballot: null, candidate: null }); pick.affiliation = t.dataset.aff; }
      else if (t.dataset.c) { pick.candidate = t.dataset.c; pick.ballot = t.dataset.p; }
      else if (t.dataset.ap) pick.approval = t.dataset.ap;
      else if ("next" in t.dataset) step++;
      else if ("back" in t.dataset) step--;
      else if ("submit" in t.dataset) {
        t.disabled = true; t.textContent = "Saving…";
        try {
          const r = await fetch(API, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" },
            body: JSON.stringify({ ...pick, device: deviceId() }) });
          const out = await r.json();
          if (r.ok || r.status === 409) { S = { ...S, ...out, voted: true, offset: out.now ? out.now - Date.now() : S.offset }; render(); return; }
          throw new Error(out.error || "Something went wrong.");
        } catch (err) {
          const p = ballotEl.querySelector(".vv-err"); p.hidden = false; p.textContent = err.message + " Please try again.";
          t.disabled = false; t.textContent = "Submit my vote"; return;
        }
      }
      draw();
    });

    function render() {
      const $id = id => document.getElementById(id);
      if ($id("vvGoal")) { $id("vvGoal").innerHTML = goalHTML(S, false); $id("vvGoal").parentElement.hidden = !!S.voted; }
      if ($id("vvWeek")) $id("vvWeek").textContent = weekLabel(S.week, S.weekEnd);
      if ($id("vvClose") && !render.ticking) { render.ticking = true; countdown($id("vvClose"), S, reload); }
      draw();
      results(resEl, S);
    }
    async function reload() { try { S = await getState(); step = 1; render(); } catch (e) {} }
    getState().then(s => { S = s; render(); }).catch(err => { console.error("Viewer’s Vote:", err);
      ballotEl.innerHTML = `<div class="vv-card vv-q"><div class="vv-qq">The ballot box is taking a break.</div><p class="vv-sub">Please try again in a few minutes.</p></div>`;
    });
  }

  /* ---------- The preview card (home page and Unlock The Data) ---------- */
  async function teaser(el) {
    if (!live()) return;
    try {
      const s = await getState(), c = s.current, link = `${root()}viewers-vote/`;
      const lead = p => { const v = c[p] || {}, tot = Object.values(v).reduce((a, b) => a + b, 0), top = Object.entries(v).filter(e => e[0] !== UND).sort((a, b) => b[1] - a[1])[0];
        return top ? `<div class="vv-lead mini">${face(top[0], "vv-ph lg")}<div><div class="vv-k ${p}">${PARTY[p]} primary</div><div class="vv-n">${esc(top[0])}</div></div>
          <div class="vv-s"><b>${pct(top[1], tot)}%</b><span>${num(top[1])} of ${num(tot)} votes</span></div></div>` : ""; };
      const ap = s.approval, apT = ap.approve + ap.disapprove + ap.unsure;
      el.querySelector("[data-vv-goal]").innerHTML = goalHTML(s, false);
      el.querySelector("[data-vv-week]").innerHTML = `Week of ${weekLabel(s.week, s.weekEnd)} · Closes in <span data-cd></span>`;
      countdown(el.querySelector("[data-cd]"), s);
      el.querySelector("[data-vv-side]").innerHTML = c.total >= SHOW_AT
        ? `<div class="vv-kick">Leading this week</div>${lead("D")}${lead("R")}
           ${apT ? `<div class="vv-apline"><span class="vv-apmini">${APPROVAL.map(([k, , col]) => `<i style="width:${100 * ap[k] / apT}%;background:${col}"></i>`).join("")}</span>Trump approval this week: <b>${pct(ap.approve, apT)}% approve, ${pct(ap.disapprove, apT)}% disapprove</b></div>` : ""}`
        : `<div class="vv-kick">This week</div><p class="vv-empty">Results appear after ${SHOW_AT} votes. ${num(c.total)} in so far.</p>
           ${el.tagName !== "A" && s.weeks.filter(w => w.week < s.week).length ? `<a class="vv-more" href="${link}#results">See last week’s winners →</a>` : ""}`;
      if (s.voted) {
        const b = el.querySelector("[data-vv-cta]");
        if (b) { b.textContent = el.tagName === "A" ? "See the results →" : "See the results"; if (b.tagName === "A") b.setAttribute("href", link + "#results"); }
        el.querySelectorAll(".vv-ctas .vv-more").forEach(a => a.remove());
      }
    } catch (e) {}
  }

  window.ViewersVote = { page, teaser };
  document.addEventListener("DOMContentLoaded", () => {
    const app = document.getElementById("vvApp"); if (app) page(app);
    document.querySelectorAll("[data-vv-teaser]").forEach(teaser);
  });
})();
