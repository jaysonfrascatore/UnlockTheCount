/* =========================================================
   VIEWER'S VOTE: the vote server for unlockthecount.com
   ---------------------------------------------------------
   Everything else on the site is a plain file in public/. This Worker only answers /api/vote/...
   (wrangler.jsonc sends those addresses here first). The votes live in one Durable Object with
   its own SQLite database, which Cloudflare creates from wrangler.jsonc on deploy.

   Weeks run Monday 12:00 a.m. to Sunday 11:59 p.m. Eastern. One vote per device per week.

   GET  /api/vote/summary              this week's numbers, every past week, turnout
   GET  /api/vote/state?device=…       the same, plus whether this device has voted this week
   POST /api/vote                      { device, affiliation, ballot, candidate }
   GET  /api/vote/export/<name>.csv    votes, weeks, weekly, candidates, daily, hourly
                                       (the daily GitHub Action saves these to public/data/viewers-vote/)

   It also answers /tools/ and /candidates/ so a shared link shows the right picture in its preview: link
   previews never see the part after "#", so those pages keep their address as /tools/?tool=path,
   /tools/?tool=chain or /candidates/?view=market, and this swaps the page's title, description and
   preview image to match (see SHARE).
   ========================================================= */

const AFFILIATIONS = ["D", "R", "I"];
const BALLOTS = ["D", "R"];
const APPROVAL = ["approve", "disapprove", "unsure"];
const OUT = ["ruled_out", "dropped", "other_office"];
const IP_WEEKLY_CAP = 25;          // one home or office can't stuff the box (VV_IP_CAP overrides it for local testing)
const COOKIE = "vv_dev";
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/* ---------- Eastern Time ---------- */
const ET = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", weekday: "short", hourCycle: "h23"
});
const WD = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
function etParts(ms) {
  const p = Object.fromEntries(ET.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour, time: `${p.hour}:${p.minute}:${p.second}`, dow: WD[p.weekday] };
}
const addDays = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
// The instant it turns 12:00 a.m. Eastern on a date (handles daylight time)
function etMidnight(iso) {
  for (const off of [5, 4]) {
    const ms = Date.parse(iso + "T00:00:00Z") + off * 36e5;
    const p = etParts(ms);
    if (p.date === iso && p.hour === 0) return ms;
  }
  return Date.parse(iso + "T05:00:00Z");
}
function weekOf(ms) {
  const p = etParts(ms);
  const start = addDays(p.date, -p.dow);
  return { ...p, week: start, closesAt: etMidnight(addDays(start, 7)) };
}

/* ---------- Helpers ---------- */
const json = (obj, status = 200, headers = {}) => new Response(JSON.stringify(obj), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
});
const csvCell = v => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const toCSV = (cols, rows) => [cols.join(","), ...rows.map(r => cols.map(c => csvCell(r[c])).join(","))].join("\n") + "\n";
async function sha256(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
const cookieOf = (req, name) => ((req.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + name + "=([\\w-]{8,64})")) || [])[1] || "";
const cleanId = s => (typeof s === "string" && /^[\w-]{8,64}$/.test(s)) ? s : "";

/* The ballot: everyone in public/data/primary.json who is still in the race, plus Undecided */
let lineupCache = null;
async function lineup(env, origin) {
  if (lineupCache && Date.now() - lineupCache.at < 10 * 60e3) return lineupCache.list;
  const res = await env.ASSETS.fetch(new Request(origin + "/data/primary.json"));
  const p = await res.json();
  const out = new Set((p.stage1 || []).filter(s => OUT.includes(s.status)).map(s => s.name));
  // Ordered by Presidential Probability, highest first, with Undecided last
  const list = {};
  for (const party of BALLOTS) list[party] = (p.parties?.[party]?.candidates || [])
    .filter(c => !out.has(c.name)).sort((a, b) => (b.pRun || 0) - (a.pRun || 0)).map(c => c.name).concat("Undecided");
  lineupCache = { at: Date.now(), list };
  return list;
}

/* ---------- A preview per view: /tools/?tool=… and /candidates/?view=… ---------- */
const SITE = "https://unlockthecount.com";
const SHARE = {
  "/tools/": { param: "tool", views: {
    chain: { title: "Dropout Chain", image: "/thumbs/tool-dropout-chain.jpg",
      text: "Take candidates out of a primary and follow their voters to the field that's left." },
    path: { title: "Primary Path", image: "/thumbs/tool-primary-path.jpg?v=20261214",
      text: "Build a primary map from the early states through Super Tuesday and watch the nomination odds move." } } },
  "/candidates/": { param: "view", views: {
    market: { title: "Viability Market", image: "/thumbs/viability-market.jpg?v=20261214",
      text: "Unlocking the path to the nomination. The day a candidate declares, their market follows their chances through the early states, Super Tuesday and the delegate count." } } }
};
async function sharePage(request, env, url, base) {
  const res = await env.ASSETS.fetch(request);
  const { param, views } = SHARE[base], key = url.searchParams.get(param), t = Object.hasOwn(views, key || "") ? views[key] : null;
  if (!t || !res.ok || !(res.headers.get("content-type") || "").includes("text/html")) return res;
  const link = `${SITE}${base}?${param}=${key}`, img = SITE + t.image;
  const set = v => ({ element(el) { el.setAttribute("content", v); } });
  return new HTMLRewriter()
    .on("title", { element(el) { el.setInnerContent(t.title); } })
    .on('link[rel="canonical"]', { element(el) { el.setAttribute("href", link); } })
    .on('meta[name="description"]', set(t.text))
    .on('meta[property="og:image"]', set(img))
    .on('meta[name="twitter:image"]', set(img))
    // The page's own og:title, og:description and og:url (if any) give way to this view's
    .on('meta[property="og:title"], meta[property="og:description"], meta[property="og:url"]', { element(el) { el.remove(); } })
    .on("head", { element(el) { el.append(`<meta property="og:title" content="${t.title} · Unlock The Count"><meta property="og:description" content="${t.text.replace(/"/g, "&quot;")}"><meta property="og:url" content="${link}">`, { html: true }); } })
    .transform(res);
}

/* ---------- The Worker ---------- */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const base = url.pathname.replace(/index\.html$/, "");
    if (SHARE[base]) return sharePage(request, env, url, base);
    if (!url.pathname.startsWith("/api/vote")) return env.ASSETS.fetch(request);
    if (request.method === "OPTIONS") return new Response(null, { status: 204 });
    const stub = env.VOTES.get(env.VOTES.idFromName("main"));

    if (request.method === "POST" && url.pathname === "/api/vote") {
      let body;
      try { body = await request.json(); } catch (e) { return json({ error: "Bad request" }, 400); }
      const list = await lineup(env, url.origin);
      const { affiliation, ballot, candidate } = body || {};
      const approval = "";  // the Trump approval question was retired on Dec. 21, 2026; older votes keep their answers
      if (!AFFILIATIONS.includes(affiliation) || !BALLOTS.includes(ballot)
          || !list[ballot].includes(candidate)
          || (affiliation !== "I" && affiliation !== ballot)) return json({ error: "That vote isn't valid." }, 400);
      const local = cleanId(body.device), cookie = cookieOf(request, COOKIE);
      if (!local && !cookie) return json({ error: "Missing device." }, 400);
      const ip = request.headers.get("cf-connecting-ip") || "";
      const wk = weekOf(Date.now());
      const iphash = ip ? await sha256(ip + "|" + wk.week + "|viewers-vote") : "";
      const r = await stub.fetch("https://vote/cast", { method: "POST", body: JSON.stringify({
        affiliation, ballot, candidate, approval, device: cookie || local, device2: local || cookie, iphash, cap: +env.VV_IP_CAP || IP_WEEKLY_CAP }) });
      const headers = cookie ? {} : { "set-cookie": `${COOKIE}=${local}; Max-Age=31536000; Path=/; Secure; HttpOnly; SameSite=Lax` };
      return json(await r.json(), r.status, headers);
    }

    if (request.method === "GET") {
      const ex = url.pathname.match(/^\/api\/vote\/export\/(\w+)\.csv$/);
      if (ex) {
        const r = await stub.fetch("https://vote/export/" + ex[1]);
        return new Response(await r.text(), { status: r.status, headers: {
          "content-type": "text/csv; charset=utf-8", "cache-control": "no-store" } });
      }
      if (url.pathname === "/api/vote/summary" || url.pathname === "/api/vote/state") {
        const q = new URLSearchParams({ device: cleanId(url.searchParams.get("device") || ""), cookie: cookieOf(request, COOKIE) });
        const r = await stub.fetch("https://vote/summary?" + q);
        const out = await r.json();
        out.lineup = await lineup(env, url.origin);
        return json(out);
      }
    }
    return json({ error: "Not found" }, 404);
  }
};

/* ---------- The ballot box ---------- */
export class VoteStore {
  constructor(ctx, env) {
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER NOT NULL, week TEXT NOT NULL, date_et TEXT NOT NULL, time_et TEXT NOT NULL,
      hour_et INTEGER NOT NULL, dow INTEGER NOT NULL,
      affiliation TEXT NOT NULL, ballot TEXT NOT NULL, candidate TEXT NOT NULL, approval TEXT NOT NULL,
      device TEXT NOT NULL, device2 TEXT NOT NULL, iphash TEXT NOT NULL)`);
    this.sql.exec("CREATE INDEX IF NOT EXISTS votes_week ON votes(week)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS votes_dev ON votes(week, device)");
  }

  rows(q, ...b) { return this.sql.exec(q, ...b).toArray(); }

  votedThisWeek(week, ids) {
    ids = ids.filter(Boolean);
    if (!ids.length) return null;
    const ph = ids.map(() => "?").join(",");
    return this.rows(`SELECT ballot, candidate, approval, affiliation FROM votes WHERE week = ? AND (device IN (${ph}) OR device2 IN (${ph})) LIMIT 1`,
      week, ...ids, ...ids)[0] || null;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const now = Date.now(), wk = weekOf(now);

    if (url.pathname === "/cast") {
      const v = await request.json();
      if (this.votedThisWeek(wk.week, [v.device, v.device2]))
        return Response.json({ error: "This device has already voted this week.", voted: true, ...this.summary(wk) }, { status: 409 });
      if (v.iphash && this.rows("SELECT COUNT(*) AS n FROM votes WHERE week = ? AND iphash = ?", wk.week, v.iphash)[0].n >= (v.cap || IP_WEEKLY_CAP))
        return Response.json({ error: "Too many votes from this network this week." }, { status: 429 });
      this.sql.exec(`INSERT INTO votes (ts, week, date_et, time_et, hour_et, dow, affiliation, ballot, candidate, approval, device, device2, iphash)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, now, wk.week, wk.date, wk.time, wk.hour, wk.dow,
        v.affiliation, v.ballot, v.candidate, v.approval, v.device, v.device2, v.iphash);
      return Response.json({ ok: true, voted: true, mine: { ballot: v.ballot, candidate: v.candidate, approval: v.approval, affiliation: v.affiliation }, ...this.summary(wk) });
    }

    if (url.pathname === "/summary") {
      const mine = this.votedThisWeek(wk.week, [url.searchParams.get("device"), url.searchParams.get("cookie")]);
      return Response.json({ voted: !!mine, mine, ...this.summary(wk) });
    }

    const ex = url.pathname.match(/^\/export\/(\w+)$/);
    if (ex) {
      const csv = this.exportCSV(ex[1]);
      return csv == null ? new Response("Unknown file", { status: 404 }) : new Response(csv);
    }
    return new Response("Not found", { status: 404 });
  }

  /* Everything the page draws. Counts only: no device or network data ever leaves here. */
  summary(wk) {
    const counts = this.rows(`SELECT week, date_et, ballot, candidate, affiliation, COUNT(*) AS n
      FROM votes GROUP BY week, date_et, ballot, candidate, affiliation`);
    const weeks = {};
    for (const r of counts) {
      const w = weeks[r.week] ||= { week: r.week, total: 0, aff: { D: 0, R: 0, I: 0 }, D: {}, R: {}, days: {} };
      w.total += r.n; w.aff[r.affiliation] += r.n;
      w[r.ballot][r.candidate] = (w[r.ballot][r.candidate] || 0) + r.n;
      const d = w.days[r.date_et] ||= { D: {}, R: {} };
      d[r.ballot][r.candidate] = (d[r.ballot][r.candidate] || 0) + r.n;
    }
    const cur = weeks[wk.week] || { week: wk.week, total: 0, aff: { D: 0, R: 0, I: 0 }, D: {}, R: {}, days: {} };
    const approval = { approve: 0, disapprove: 0, unsure: 0 };
    for (const r of this.rows("SELECT approval, COUNT(*) AS n FROM votes WHERE week = ? GROUP BY approval", wk.week)) approval[r.approval] = r.n;
    const byDay = DAY_NAMES.map(() => ({ D: 0, R: 0, I: 0 }));
    for (const r of this.rows("SELECT dow, affiliation, COUNT(*) AS n FROM votes WHERE week = ? GROUP BY dow, affiliation", wk.week)) byDay[r.dow][r.affiliation] = r.n;
    const byHour = Array.from({ length: 24 }, () => ({ D: 0, R: 0, I: 0 }));
    for (const r of this.rows("SELECT hour_et, affiliation, COUNT(*) AS n FROM votes WHERE week = ? GROUP BY hour_et, affiliation", wk.week)) byHour[r.hour_et][r.affiliation] = r.n;
    const allTime = this.rows("SELECT COUNT(*) AS n FROM votes")[0].n;
    return {
      now: Date.now(), week: wk.week, weekEnd: addDays(wk.week, 6), closesAt: wk.closesAt,
      current: cur, approval, byDay, byHour, allTime,
      weeks: Object.values(weeks).sort((a, b) => a.week < b.week ? -1 : 1)
    };
  }

  exportCSV(name) {
    const pivot = (rows, keys) => {
      const m = new Map();
      for (const r of rows) {
        const k = keys.map(x => r[x]).join("|");
        const o = m.get(k) || Object.fromEntries([...keys.map(x => [x, r[x]]), ["democrat", 0], ["republican", 0], ["independent", 0], ["total", 0]]);
        o[{ D: "democrat", R: "republican", I: "independent" }[r.affiliation]] += r.n; o.total += r.n;
        m.set(k, o);
      }
      return [...m.values()];
    };
    const A = ["democrat", "republican", "independent", "total"];
    if (name === "votes") {
      const rows = this.rows(`SELECT id AS vote_id, week AS week_start, date_et, time_et, hour_et, dow, affiliation, ballot, candidate, approval FROM votes ORDER BY id`)
        .map(r => ({ ...r, day: DAY_NAMES[r.dow] }));
      return toCSV(["vote_id", "week_start", "date_et", "day", "time_et", "hour_et", "affiliation", "ballot", "candidate", "approval"], rows);
    }
    if (name === "weekly") {
      const rows = pivot(this.rows(`SELECT week AS week_start, ballot, candidate, affiliation, COUNT(*) AS n FROM votes GROUP BY week, ballot, candidate, affiliation ORDER BY week, ballot, candidate`), ["week_start", "ballot", "candidate"]);
      return toCSV(["week_start", "ballot", "candidate", ...A], rows.sort((a, b) => a.week_start.localeCompare(b.week_start) || a.ballot.localeCompare(b.ballot) || b.total - a.total));
    }
    if (name === "candidates") {
      const rows = pivot(this.rows(`SELECT ballot, candidate, affiliation, COUNT(*) AS n FROM votes GROUP BY ballot, candidate, affiliation`), ["ballot", "candidate"]);
      return toCSV(["ballot", "candidate", ...A], rows.sort((a, b) => a.ballot.localeCompare(b.ballot) || b.total - a.total));
    }
    if (name === "daily") {
      const rows = pivot(this.rows(`SELECT date_et, dow, affiliation, COUNT(*) AS n FROM votes GROUP BY date_et, affiliation ORDER BY date_et`), ["date_et", "dow"])
        .map(r => ({ ...r, day: DAY_NAMES[r.dow] }));
      return toCSV(["date_et", "day", ...A], rows);
    }
    if (name === "hourly") {
      const rows = pivot(this.rows(`SELECT date_et, hour_et, affiliation, COUNT(*) AS n FROM votes GROUP BY date_et, hour_et, affiliation ORDER BY date_et, hour_et`), ["date_et", "hour_et"]);
      return toCSV(["date_et", "hour_et", ...A], rows);
    }
    if (name === "weeks") {
      const base = pivot(this.rows(`SELECT week AS week_start, affiliation, COUNT(*) AS n FROM votes GROUP BY week, affiliation ORDER BY week`), ["week_start"]);
      for (const w of base) {
        const ap = Object.fromEntries(this.rows("SELECT approval, COUNT(*) AS n FROM votes WHERE week = ? GROUP BY approval", w.week_start).map(r => [r.approval, r.n]));
        Object.assign(w, { approve: ap.approve || 0, disapprove: ap.disapprove || 0, unsure: ap.unsure || 0 });
        for (const b of BALLOTS) {
          const c = this.rows("SELECT candidate, COUNT(*) AS n FROM votes WHERE week = ? AND ballot = ? GROUP BY candidate ORDER BY n DESC", w.week_start, b);
          const tot = c.reduce((s, r) => s + r.n, 0), top = c.filter(r => r.candidate !== "Undecided");
          const best = top.length ? top.filter(r => r.n === top[0].n) : [];
          const key = b === "D" ? "dem" : "rep";
          w[key + "_ballot"] = tot;
          w[key + "_winner"] = best.map(r => r.candidate).join(" / ");
          w[key + "_winner_pct"] = best.length && tot ? (100 * best[0].n / tot).toFixed(1) : "";
        }
      }
      return toCSV(["week_start", ...A, "dem_ballot", "rep_ballot", "dem_winner", "dem_winner_pct", "rep_winner", "rep_winner_pct", "approve", "disapprove", "unsure"], base);
    }
    return null;
  }
}
