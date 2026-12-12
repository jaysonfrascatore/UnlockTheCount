/* =========================================================
   THE DAILY UNLOCK: what happened in the 2028 field each day.

   Reads three things, all in public/data/:
     news.csv           the items (the daily news check adds them)
     daily-unlock.csv   one row per daily check: the day's summary,
                        what was added, who moved, what was left out
     monthbook/YYYY-MM.md  the monthly summary (written by hand or by
                        the daily check; edit it any time). Its header
                        holds the card blurb and the Notable list.
   Pages: daily-unlock/ (the hub), daily-unlock/YYYY-MM/ (a month),
   daily-unlock/YYYY/ (a year). tools/build_daily_unlock.py makes the
   page folders; this file draws them.
   ========================================================= */
(function () {
  const DU = window.DU || {};
  const DATA = window.DATA_ROOT || "../data/";
  const ROOT = window.PAGE_ROOT || "../";
  const START = "2026-11";                       // the timeline starts with the midterms
  const MIDTERMS = "2026-11-03";
  const link = href => (window.pageLink ? window.pageLink(ROOT, href) : ROOT + href);
  const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  /* ---------- CSV and loading ---------- */
  function parseCSV(text) {
    const rows = []; let row = [], cell = "", q = false;
    text = (text || "").trim();
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += ch;
    }
    row.push(cell); rows.push(row);
    const head = rows.shift().map(h => h.trim());
    return rows.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? "").trim()])));
  }
  const fallback = id => { const el = document.getElementById(id); return el ? el.textContent : ""; };
  async function getText(url, id) {
    try {
      if (window.FORCE_FALLBACK || location.protocol === "file:") throw 0;
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) throw 0;
      return await r.text();
    } catch (e) { return fallback(id); }
  }

  /* ---------- Dates (AP style) ---------- */
  const MON = ["Jan.", "Feb.", "March", "April", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];
  const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const DY3 = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const D = s => new Date(s + "T12:00:00Z");
  const iso = d => d.toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  const dayNum = s => D(s).getUTCDate();
  const shortDate = s => `${MON[D(s).getUTCMonth()]} ${dayNum(s)}`;
  const weekday = s => DAY[D(s).getUTCDay()];
  const monthName = key => `${MONTH[+key.slice(5) - 1]} ${key.slice(0, 4)}`;
  const daysIn = key => new Date(Date.UTC(+key.slice(0, 4), +key.slice(5), 0)).getUTCDate();
  const todayISO = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`; };

  /* ---------- Items ---------- */
  const SIGNAL = {
    travel: "Trip", ads: "Ads", book: "Book", noise: "Buzz", noise_neg: "Buzz",
    draft_group: "Draft effort", draft_committee: "Draft effort", draft_org: "Draft effort", draft_major: "Draft effort",
    staff: "Staff hire", leadership_pac: "Leadership PAC", exploratory: "Exploratory committee", resigned: "Resigned",
    preparing: "Preparing to run", seriously: "Seriously considering", considering: "Considering", timeline: "Decision date",
    deflect: "No comment", focused: "Focused on the job", no_plans: "No plans to run", backs_rival: "Backs a rival",
    not_running: "Not running", pledge: "Pledge", reaffirm: "Reaffirms"
  };
  const STATUS = { declared: ["Declared", "up"], ruled_out: ["Ruled out", "down"], dropped: ["Ended campaign", "down"], other_office: ["Other office", "down"] };
  const OFFICIAL = /filing|simon & schuster|penguin|harpercollins|hachette|macmillan|\.gov/i;
  const shortName = n => /\bJr\.?$/.test(n) ? n.split(" ").slice(-2).join(" ") : n.split(" ").slice(-1)[0];
  const srcLabel = s => { const base = s.replace(/\s*\(.*\)\s*$/, "").replace(/\s+via\s+.*$/i, ""); return OFFICIAL.test(s) ? base : base + " reported"; };

  let NEWS = [], DAILY = [], LOG = {}, BOOKS = {};
  const keep = r => r.date >= START && (r.candidate || r.type === "election");
  const itemsOn = date => NEWS.filter(r => r.date === date);
  const itemsIn = key => NEWS.filter(r => r.date.startsWith(key));

  // Presidential Probability on a day, from launch-log.csv
  function move(r) {
    if (!r.candidate || !LOG[r.candidate]) return null;
    if (r.date <= "2026-11-01") return null;                 // daily tracking began Nov. 1; the days before were rebuilt
    const L = LOG[r.candidate], now = L[r.date], before = L[addDays(r.date, -1)];
    if (!now || !before) return null;
    if (r.status && now.v === 0) return { txt: `${before.v.toFixed(1)}% → 0%`, cls: "down" };
    if (now.m !== before.m) return null;                       // a method change isn't news
    const d = now.v - before.v;
    return Math.abs(d) < 0.05 ? null : { txt: (d > 0 ? "+" : "−") + Math.abs(d).toFixed(1), cls: d > 0 ? "up" : "down" };
  }

  const firstOf = (list, r) => list.findIndex(x => x.candidate === r.candidate);
  function itemHTML(r, opts = {}) {
    const party = r.party === "R" ? "r" : r.party === "D" ? "d" : "n";
    const tag = r.candidate ? `${r.party ? r.party + " · " : ""}${shortName(r.candidate)}` : "Election";
    const st = r.status && STATUS[r.status];
    const label = st ? `<span class="du-${st[1]}">${st[0]}</span>` : (SIGNAL[r.signal] ? SIGNAL[r.signal] + (r.signal === "travel" && r.state ? `: ${r.state}` : "") : "");
    const mv = opts.noMove ? null : move(r);
    const src = [[r.source, r.source_url], [r.source2, r.source2_url]].filter(([n, u]) => n && u)
      .map(([n, u]) => `<a class="du-src" href="${esc(u)}" target="_blank" rel="noopener">${esc(srcLabel(n))}</a>`);
    const meta = [...src, label, mv ? `<span class="du-${mv.cls}">${mv.txt}</span>` : "", opts.event ? `Event: ${shortDate(r.date)}` : ""].filter(Boolean).join(" · ");
    return `<div class="du-item"><span class="du-tag du-${party}">${esc(tag)}</span><div><p class="du-hl">${esc(r.headline)}</p>${meta ? `<p class="du-meta">${meta}</p>` : ""}</div></div>`;
  }

  /* ---------- Monthbook (a small piece of Markdown) ---------- */
  function parseBook(text) {
    const out = { blurb: "", notable: [], paras: [] };
    if (!text) return out;
    let body = text.replace(/\r/g, "");
    const fm = body.match(/^---\n([\s\S]*?)\n---\n?/);
    if (fm) {
      body = body.slice(fm[0].length);
      fm[1].split("\n").forEach(line => {
        const m = line.match(/^(\w+):\s*(.*)$/); if (!m) return;
        if (m[1] === "blurb") out.blurb = m[2];
        if (m[1] === "notable") { const [date, title, note] = m[2].split("|").map(s => s.trim()); if (date && title) out.notable.push({ date, title, note: note || "" }); }
      });
    }
    out.paras = body.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
    return out;
  }
  const inline = s => esc(s)
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (m, t, u) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*]+)\*/g, "<i>$1</i>");

  /* ---------- Shared pieces ---------- */
  const inProgress = key => key === todayISO().slice(0, 7);
  function monthStats(key) {
    const items = itemsIn(key), days = new Set(items.map(r => r.date));
    return `${items.length} item${items.length === 1 ? "" : "s"} · ${days.size} day${days.size === 1 ? "" : "s"} with news`;
  }
  function monthCard(key, featured) {
    const b = BOOKS[key] || {};
    return `<a class="du-card${featured ? " on" : ""}" href="${link(`daily-unlock/${key}/`)}">
      <span class="du-kick${featured ? " gold" : ""}">${inProgress(key) ? "In progress" : "Complete"}</span>
      <span class="du-card-t">${monthName(key)}</span>
      <span class="du-card-p">${esc(b.blurb || "")}</span>
      <span class="du-card-f">${monthStats(key)}</span></a>`;
  }
  const midtermsCard = () => `<a class="du-card" href="${link("daily-unlock/2026-11/")}#d${MIDTERMS}">
      <span class="du-kick">Where it starts</span>
      <span class="du-card-t">The Midterms</span>
      <span class="du-card-p">Tuesday, Nov. 3, 2026. Democrats take the House and Senate; Ossoff and Shapiro win reelection.</span>
      <span class="du-card-f">Election night and the day after</span></a>`;
  function yearCard(y) {
    const months = (DU.months || []).filter(k => k.startsWith(y));
    const n = NEWS.filter(r => r.date.startsWith(y)).length;
    return `<a class="du-card" href="${link(`daily-unlock/${y}/`)}">
      <span class="du-kick">The year</span>
      <span class="du-card-t">${y}</span>
      <span class="du-card-p">${months.map(k => MONTH[+k.slice(5) - 1]).join(", ")}${y === "2026" ? ", starting with the midterms" : ""}.</span>
      <span class="du-card-f">${n} items · ${months.length} month${months.length === 1 ? "" : "s"}</span></a>`;
  }

  /* ---------- The hub: daily-unlock/ ---------- */
  function hub(el) {
    const last = DAILY[DAILY.length - 1];
    const lastDate = last ? last.date : (NEWS.length ? NEWS[NEWS.length - 1].date : todayISO());
    let today = "";
    if (last) {
      const added = (last.added || "").split(";").map(s => s.trim()).filter(Boolean)
        .map(s => { const date = s.slice(0, 10), name = s.slice(11).trim(); return NEWS.find(r => r.date === date && r.candidate === name); }).filter(Boolean);
      const left = (last.left_out || "").split("|").map(s => s.trim()).filter(Boolean);
      today = `<section class="du-today" aria-labelledby="duToday">
        <div class="du-today-h"><h2 id="duToday">${weekday(last.date)}, ${shortDate(last.date)}</h2>
          <p>Checked ${esc(last.checked || "")} · ${added.length ? `${added.length} new item${added.length === 1 ? "" : "s"}` : "No new items"} · ${esc(last.moved || "")}</p></div>
        ${last.summary ? `<p class="du-sum">${esc(last.summary)}</p>` : ""}
        ${added.length ? `<div class="du-list">${added.map(r => itemHTML(r, { event: r.date !== last.date, noMove: true })).join("")}</div>` : `<p class="du-none">No new updates occurred.</p>`}
        ${left.length ? `<details class="du-left"><summary>Reviewed and left out today (${left.length})</summary><ul>${left.map(s => `<li>${esc(s)}</li>`).join("")}</ul></details>` : ""}
      </section>`;
    }
    const week = [1, 2, 3, 4].map(i => addDays(lastDate, -i)).filter(d => d >= START + "-01");
    const weekHTML = week.map(d => {
      const its = itemsOn(d);
      return `<div class="du-wk"><span class="du-wk-d">${DY3[D(d).getUTCDay()]}, ${shortDate(d)}</span>
        <div>${its.length ? its.map((r, i) => { const st = r.status && STATUS[r.status], mv = firstOf(its, r) === i ? move(r) : null;
          return `<p>${esc(r.headline)}${st ? ` <b class="du-${st[1]}">${st[0]}</b>` : ""}${mv ? ` <b class="du-${mv.cls}">${mv.txt}</b>` : ""}</p>`; }).join("")
          : `<p class="du-none">No new updates occurred.</p>`}</div></div>`;
    }).join("");
    const year = todayISO().slice(0, 4);
    const months = (DU.months || []).filter(k => k.startsWith(year)).sort().reverse();
    const pastYears = [...new Set((DU.months || []).map(k => k.slice(0, 4)))].filter(y => y < year).sort().reverse();
    const cards = months.map((k, i) => monthCard(k, i === 0)).join("") + (year === "2026" ? midtermsCard() : "") + pastYears.map(yearCard).join("");
    el.innerHTML = `${today}
      <section class="du-sec" aria-labelledby="duWeek"><div class="du-sec-h"><h2 id="duWeek">Earlier this week</h2>
        ${months[0] ? `<a href="${link(`daily-unlock/${lastDate.slice(0, 7)}/`)}">All of ${MONTH[+lastDate.slice(5, 7) - 1]} →</a>` : ""}</div>
        <div class="du-week">${weekHTML}</div></section>
      <section class="du-sec" aria-labelledby="duMonths"><div class="du-sec-h"><h2 id="duMonths">The timeline, month by month</h2></div>
        <div class="du-cards">${cards}</div></section>`;
  }

  /* ---------- A month: daily-unlock/YYYY-MM/ ---------- */
  function month(el, key) {
    const b = BOOKS[key] || { notable: [], paras: [] };
    const last = inProgress(key) ? todayISO() : `${key}-${String(daysIn(key)).padStart(2, "0")}`;
    const first = key === START ? `${START}-01` : `${key}-01`;
    const days = []; for (let d = last; d >= first; d = addDays(d, -1)) days.push(d);
    const items = itemsIn(key);
    document.title = `${monthName(key)} · The Daily Unlock · Unlock The Count`;
    const head = document.getElementById("duHead");
    if (head) head.innerHTML = `<a class="sv-back" href="${link("daily-unlock/")}">← The Daily Unlock</a>
      <div class="eyebrow">The Daily Unlock${inProgress(key) ? " · In progress" : ""}</div>
      <h1>${monthName(key)}</h1>
      <p class="du-sub">${shortDate(first)}–${dayNum(last)} · ${items.length} items${inProgress(key) && DAILY.length ? ` · Updated ${weekday(DAILY[DAILY.length - 1].date)}, ${shortDate(DAILY[DAILY.length - 1].date)}` : ""}</p>`;

    // Runs of quiet days fold into one line
    const groups = [];
    days.forEach(d => { const its = itemsOn(d), g = groups[groups.length - 1];
      if (!its.length && g && !g.items.length) g.to = d; else groups.push({ from: d, to: d, items: its }); });
    const dayHTML = groups.map(g => {
      const one = g.from === g.to;
      const title = one ? shortDate(g.from) : `${shortDate(g.to)}–${dayNum(g.from)}`;
      const sub = one ? weekday(g.from) : `${DY3[D(g.to).getUTCDay()]} – ${DY3[D(g.from).getUTCDay()]}`;
      const ids = []; for (let d = g.from; d >= g.to; d = addDays(d, -1)) ids.push(d);
      return `<div class="du-day" id="d${g.from}">${ids.slice(1).map(d => `<span id="d${d}"></span>`).join("")}
        <div><div class="du-day-t">${title}</div><div class="du-day-w">${sub}</div></div>
        ${g.items.length ? `<div class="du-list">${g.items.map((r, i) => itemHTML(r, { noMove: firstOf(g.items, r) !== i })).join("")}</div>` : `<p class="du-none">No new updates occurred.</p>`}</div>`;
    }).join("");
    const chips = days.map(d => { const has = itemsOn(d).length;
      return `<a class="du-chip${has ? " on" : ""}" href="#d${d}" aria-label="${shortDate(d)}${has ? "" : ", no news"}">${dayNum(d)}</a>`; }).join("");
    const all = DU.months || [], i = all.indexOf(key), prev = all[i - 1], next = all[i + 1];
    el.innerHTML = `
      ${b.notable.length ? `<section class="du-sec" aria-labelledby="duNotable"><h2 id="duNotable" class="du-h2">Notable</h2>
        <div class="du-notable">${b.notable.map(n => `<a href="#d${n.date}"><span class="du-kick gold">${shortDate(n.date)}</span><b>${esc(n.title)}</b>${n.note ? `<span class="du-nn">${esc(n.note)}</span>` : ""}</a>`).join("")}</div></section>` : ""}
      ${b.paras.length ? `<section class="du-sec du-book" aria-labelledby="duBook"><h2 id="duBook" class="du-h2">The month${inProgress(key) ? " so far" : ""}</h2>
        ${b.paras.map(p => `<p>${inline(p)}</p>`).join("")}</section>` : ""}
      <nav class="du-jump" aria-label="Jump to a day"><span class="du-kick">Jump to a day</span><div>${chips}</div></nav>
      <section class="du-days" aria-label="Day by day">${dayHTML}</section>
      <nav class="du-pn" aria-label="Other months">
        ${prev ? `<a href="${link(`daily-unlock/${prev}/`)}">← ${monthName(prev)}</a>` : `<a href="${link("daily-unlock/")}">← The Daily Unlock</a>`}
        ${next ? `<a href="${link(`daily-unlock/${next}/`)}">${monthName(next)} →</a>` : inProgress(key) ? `<span>${monthName(addDays(last.slice(0, 7) + "-28", 7).slice(0, 7))} starts ${MON[(+key.slice(5)) % 12]} 1</span>` : ""}
      </nav>`;
    if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(() => t.scrollIntoView(), 50); }
  }

  /* ---------- A year: daily-unlock/YYYY/ ---------- */
  function year(el, y) {
    const months = (DU.months || []).filter(k => k.startsWith(y)).sort().reverse();
    document.title = `${y} · The Daily Unlock · Unlock The Count`;
    el.innerHTML = `<section class="du-sec"><div class="du-cards">${months.map(k => monthCard(k, false)).join("")}${y === "2026" ? midtermsCard() : ""}</div></section>`;
  }

  /* ---------- Home page banner: the latest days with news ---------- */
  function homeBanner(el) {
    const last = DAILY.length ? DAILY[DAILY.length - 1].date : (NEWS.length ? NEWS[NEWS.length - 1].date : todayISO());
    const latest = [...NEWS].reverse().slice(0, 3);
    el.innerHTML = `<div class="du-pad" aria-hidden="true"><span class="du-pad-back b2"></span><span class="du-pad-back"></span>
        <div class="du-pad-page"><div class="du-pad-top"><i></i><i></i></div>
          <span class="du-pad-m">${MON[D(last).getUTCMonth()]} ${last.slice(0, 4)}</span><b>${dayNum(last)}</b><span class="du-pad-w">${weekday(last)}</span></div></div>
      <div class="du-feed"><span class="du-kick gold">Latest</span>
        ${latest.map(r => `<p><span class="du-feed-d">${shortDate(r.date)}</span><span class="du-feed-h"><i class="du-dot du-${r.party === "R" ? "r" : "d"}"></i>${esc(r.headline)}</span></p>`).join("")}</div>`;
  }

  /* ---------- Load and draw ---------- */
  async function load() {
    const [news, daily, log] = await Promise.all([
      getText(DATA + "news.csv", "news-fallback"), getText(DATA + "daily-unlock.csv", "daily-fallback"), getText(DATA + "launch-log.csv", "launch-log-fallback")]);
    NEWS = parseCSV(news).filter(keep).sort((a, b) => a.date.localeCompare(b.date));
    DAILY = parseCSV(daily).sort((a, b) => a.date.localeCompare(b.date));
    LOG = {};
    parseCSV(log).forEach(r => { const v = parseFloat(r.yes);
      if (!r.candidate || isNaN(v)) return; (LOG[r.candidate] = LOG[r.candidate] || {})[r.date] = { v, m: r.method }; });
    const keys = DU.page === "month" ? [DU.key] : (DU.months || []);
    const texts = await Promise.all(keys.map(k => getText(DATA + `monthbook/${k}.md`, `mb-${k}`)));
    keys.forEach((k, i) => { BOOKS[k] = parseBook(texts[i]); });
  }
  window.renderDailyUnlock = async function (el) {
    await load();
    if (DU.page === "month") month(el, DU.key);
    else if (DU.page === "year") year(el, DU.key);
    else hub(el);
  };
  window.renderDailyBanner = async function (el) { await load(); homeBanner(el); };
})();
