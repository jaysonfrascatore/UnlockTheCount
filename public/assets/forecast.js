/* =========================================================
   UNLOCK THE COUNT: THE 2028 FORECAST
   One system, used by the Forecast tab, the matchup pages and the Electoral Vote Tracker.

   National number for a day = weighted average of:
     2024 presidential popular vote ............ weight 0.5
     2026 House popular vote ................... weight 0.75
     National Democrat vs. Republican polls .... weight 1 on Dec. 1, 2026, falling to 0.75 at the
                                                 first primary, 0.5 at the conventions and 0.25 on
                                                 Election Day (POLL_STEPS), times the pollsters'
                                                 average grade weight
   State margin = the state's 2024 lean (its 2024 margin minus the national 2024 margin) + national number.
   Win chances come from 11,111 simulated elections; the whole country can miss together
   (nationalError) and each state can miss on its own (stateError). Margins are D minus R.
   ========================================================= */

const FC = {
  sims: 11111,
  seed: 2028,
  nationalError: 5.0,   // points: how far the national environment can miss, two years out
  stateError: 3.0,      // points: how far one state can miss on its own
  // Ratings by the Democratic nominee's chance to win the state
  ratingCuts: [ [0.95, "safeD"], [0.80, "likelyD"], [0.60, "leanD"], [0.40, "toss"], [0.20, "leanR"], [0.05, "likelyR"], [0, "safeR"] ]
};

const BLEND = {
  start: "2026-12-01",
  results: [
    { year: 2024, label: "2024 presidential popular vote", margin: -1.5, weight: 0.5, src: "https://en.wikipedia.org/wiki/2024_United_States_presidential_election", srcLabel: "Trump won it by 1.5 points" },
    { year: 2026, label: "2026 House popular vote", margin: 14.1, weight: 0.75, src: "https://en.wikipedia.org/wiki/2026_United_States_elections", srcLabel: "Democrats won it by 14.1 points in the count so far" }
  ],
  // Poll weight on each date; straight lines in between
  POLL_STEPS: [
    ["2026-12-01", 1.00, "Tracking starts"],
    ["2028-01-22", 0.75, "First primary (South Carolina Democrats)"],
    ["2028-08-01", 0.50, "Conventions (dates not set; Houston is expected in August)"],
    ["2028-11-07", 0.25, "Election Day"]
  ]
};

// Electoral votes (2020 apportionment, in force through 2028) and margins D minus R: [EV, 2020, 2024]. ME and NE: statewide + districts.
const STATES = {
  AL:[9,-25.5,-30.5], AK:[3,-10.1,-13.1], AZ:[11,0.3,-5.5], AR:[6,-27.6,-30.6], CA:[54,29.2,20.2], CO:[10,13.5,11.0],
  CT:[7,20.1,14.5], DE:[3,19.0,14.7], DC:[3,86.8,83.8], FL:[30,-3.4,-13.1], GA:[16,0.2,-2.2], HI:[4,29.5,23.1],
  ID:[4,-30.8,-36.5], IL:[19,17.0,10.9], IN:[11,-16.1,-19.0], IA:[6,-8.2,-13.2], KS:[6,-14.6,-16.1], KY:[8,-25.9,-30.5],
  LA:[8,-18.6,-22.0], ME:[2,9.1,6.9], MD:[10,33.2,28.5], MA:[11,33.5,25.2], MI:[15,2.8,-1.4], MN:[10,7.1,4.2],
  MS:[6,-16.5,-22.9], MO:[10,-15.4,-18.4], MT:[4,-16.4,-19.9], NE:[2,-19.1,-20.5], NV:[6,2.4,-3.1], NH:[4,7.4,2.8],
  NJ:[14,15.9,5.9], NM:[5,10.8,6.0], NY:[28,23.1,12.6], NC:[16,-1.3,-3.2], ND:[3,-33.4,-36.5], OH:[17,-8.0,-11.2],
  OK:[7,-33.1,-34.3], OR:[8,16.1,14.3], PA:[19,1.2,-1.7], RI:[4,20.8,13.8], SC:[9,-11.7,-17.8], SD:[3,-26.2,-29.2],
  TN:[11,-23.2,-29.7], TX:[40,-5.6,-13.7], UT:[6,-20.5,-21.6], VT:[3,35.4,31.5], VA:[13,10.1,5.8], WA:[12,19.2,18.2],
  WV:[4,-38.9,-41.9], WI:[10,0.6,-0.9], WY:[3,-43.4,-45.8],
  "ME-1":[1,23.1,23.4], "ME-2":[1,-7.4,-9.1], "NE-1":[1,-15.1,-12.6], "NE-2":[1,6.5,4.6], "NE-3":[1,-53.2,-51.6]
};
const NATIONAL = { 2020: 4.5, 2024: -1.5 };
const STATE_NAMES = {AL:"Alabama",AK:"Alaska",AZ:"Arizona",AR:"Arkansas",CA:"California",CO:"Colorado",CT:"Connecticut",DE:"Delaware",DC:"District of Columbia",FL:"Florida",GA:"Georgia",HI:"Hawaii",ID:"Idaho",IL:"Illinois",IN:"Indiana",IA:"Iowa",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",ME:"Maine (statewide)",MD:"Maryland",MA:"Massachusetts",MI:"Michigan",MN:"Minnesota",MS:"Mississippi",MO:"Missouri",MT:"Montana",NE:"Nebraska (statewide)",NV:"Nevada",NH:"New Hampshire",NJ:"New Jersey",NM:"New Mexico",NY:"New York",NC:"North Carolina",ND:"North Dakota",OH:"Ohio",OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",SD:"South Dakota",TN:"Tennessee",TX:"Texas",UT:"Utah",VT:"Vermont",VA:"Virginia",WA:"Washington",WV:"West Virginia",WI:"Wisconsin",WY:"Wyoming","ME-1":"Maine 1st District","ME-2":"Maine 2nd District","NE-1":"Nebraska 1st District","NE-2":"Nebraska 2nd District","NE-3":"Nebraska 3rd District"};

function normCdf(x){ // Abramowitz-Stegun
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp(-x * x / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}
function rng(seed){ let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gauss(r){ let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const ratingFor = p => FC.ratingCuts.find(([cut]) => p >= cut)[1];
const fmtM = m => m === 0 ? "Even" : (m > 0 ? "D+" : "R+") + Math.abs(m).toFixed(1);

/* ---------- Dates ---------- */
const fcISO = d => d.toISOString().slice(0, 10);
const fcAddDays = (s, n) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return fcISO(d); };
const fcDays = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 864e5);
const fcToday = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`; };
function pollStep(date){
  const S = BLEND.POLL_STEPS;
  if (date <= S[0][0]) return S[0][1];
  for (let i = 1; i < S.length; i++) if (date <= S[i][0]) return S[i - 1][1] + (S[i][1] - S[i - 1][1]) * fcDays(S[i - 1][0], date) / fcDays(S[i - 1][0], S[i][0]);
  return S.at(-1)[1];
}

/* ---------- National polls on a date (only = one matchup's key, for a matchup page) ---------- */
function pollsAsOf(POLLS, date, only){
  if (!POLLS) return null;
  const keys = only ? [only] : [...new Set(POLLS.flatMap(p => Object.keys(p.races)).filter(k => k.startsWith("general:")))];
  const rows = []; let w = 0, n = 0;
  keys.forEach(k => {
    const a = averageAsOf(POLLS, k, date); if (!a.n) return;
    const D = a.list.find(c => c.party === "D"), R = a.list.find(c => c.party === "R"); if (!D || !R) return;
    rows.push({ key: k, label: `${D.name} vs. ${R.name}`, D, R, margin: D.pct - R.pct }); w += a.weight; n += a.n;
  });
  if (!rows.length) return null;
  return { rows, margin: rows.reduce((t, r) => t + r.margin, 0) / rows.length, grade: Math.min(1, w / n) };
}

/* ---------- The national number ---------- */
function nationalEnvironment(POLLS, date = fcToday(), only){
  let s = 0, w = 0; BLEND.results.forEach(r => { s += r.margin * r.weight; w += r.weight; });
  const base = s / w, polls = pollsAsOf(POLLS, date, only), step = pollStep(date), pw = polls ? step * polls.grade : 0;
  if (polls) { s += polls.margin * pw; w += pw; }
  return { date, base, results: BLEND.results, polls, step, pollWeight: pw, env: s / w };
}

/* ---------- States ---------- */
function stateForecasts(env){
  const sd = Math.sqrt(FC.nationalError ** 2 + FC.stateError ** 2);
  return Object.entries(STATES).map(([st, [ev, m20, m24]]) => {
    const lean = m24 - NATIONAL[2024], margin = lean + env, pD = normCdf(margin / sd);
    return { st, name: STATE_NAMES[st], ev, m20, m24, lean, margin, pD, rating: ratingFor(pD) };
  });
}

/* ---------- 11,111 simulations (correlated through the national error) ---------- */
function simulate(states, n = FC.sims, seed = FC.seed){
  const r = rng(seed);
  const hist = new Array(539).fill(0);
  let dWins = 0, rWins = 0, ties = 0;
  const tip = {}, stWins = Object.fromEntries(states.map(s => [s.st, 0]));
  const order = [...states];
  // For each 10-electoral-vote bar of the chart: how many simulations landed there, and how often each state went D in them
  const bins = Array.from({ length: 54 }, () => ({ n: 0, wins: Object.fromEntries(states.map(s => [s.st, 0])) }));
  for (let i = 0; i < n; i++) {
    const nat = gauss(r) * FC.nationalError;
    let d = 0; const res = [];
    for (const s of states) {
      const m = s.margin + nat + gauss(r) * FC.stateError;
      if (m > 0) { d += s.ev; stWins[s.st]++; }
      res.push([s, m]);
    }
    hist[d]++;
    const bn = bins[Math.min(53, Math.floor(d / 10))]; bn.n++; for (const [s, m] of res) if (m > 0) bn.wins[s.st]++;
    if (d >= 270) dWins++; else if (d <= 268) rWins++; else ties++;
    // tipping point: sort by margin toward the winner, find the state that crosses 270
    const win = d >= 270 ? 1 : d <= 268 ? -1 : 0;
    if (win) {
      res.sort((a, b) => win * (b[1] - a[1]));
      let acc = 0; for (const [s] of res) { acc += s.ev; if (acc >= 270) { tip[s.st] = (tip[s.st] || 0) + 1; break; } }
    }
  }
  let acc = 0, median = 0; for (let e = 0; e <= 538; e++) { acc += hist[e]; if (acc >= n / 2) { median = e; break; } }
  const mean = hist.reduce((t, c, e) => t + c * e, 0) / n;
  return { n, hist, bins, pD: dWins / n, pR: rWins / n, pTie: ties / n, median, mean,
    tipping: Object.entries(tip).map(([st, c]) => ({ st, share: c / n })).sort((a, b) => b.share - a.share),
    stWins: Object.fromEntries(Object.entries(stWins).map(([k, v]) => [k, v / n])) };
}

/* ---------- EVPC: every combination of the states in play ----------
   In play = toss-ups and leans. Every other state goes to the side it's rated for. */
const IN_PLAY = ["leanR", "toss", "leanD"];
function evpc(states){
  const toss = states.filter(s => IN_PLAY.includes(s.rating)).sort((a, b) => b.ev - a.ev);
  const baseD = states.filter(s => !IN_PLAY.includes(s.rating) && s.pD >= 0.5).reduce((t, s) => t + s.ev, 0);
  const baseR = states.filter(s => !IN_PLAY.includes(s.rating) && s.pD < 0.5).reduce((t, s) => t + s.ev, 0);
  const n = toss.length, total = 2 ** n;
  let dCombos = 0, rCombos = 0, tieCombos = 0, pD = 0, pR = 0, pT = 0;
  const top = [];
  for (let mask = 0; mask < total; mask++) {
    let d = baseD, p = 1;
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) { d += toss[i].ev; p *= toss[i].pD; } else p *= 1 - toss[i].pD;
    }
    if (d >= 270) { dCombos++; pD += p; } else if (d === 269) { tieCombos++; pT += p; } else { rCombos++; pR += p; }
    top.push({ mask, d, p });
  }
  top.sort((a, b) => b.p - a.p);
  return { toss, baseD, baseR, total, dCombos, rCombos, tieCombos, pD, pR, pT,
    likely: top.slice(0, 6).map(c => ({ ...c, dStates: toss.filter((_, i) => c.mask & (1 << i)).map(s => s.st), rStates: toss.filter((_, i) => !(c.mask & (1 << i))).map(s => s.st) })) };
}

/* ---------- Run everything ---------- */
/* ---------- Run everything ----------
   opts.only = a matchup key (its polls only); opts.trend = false skips the day-by-day history */
// The lowest and highest Democratic electoral votes that came up in any simulation
function fcRange(hist){ let lo = 0, hi = 538; while (lo < 538 && !hist[lo]) lo++; while (hi > 0 && !hist[hi]) hi--; return [lo, hi]; }
function fcBand(hist, n){ const q = p => { let a = 0; for (let e = 0; e <= 538; e++) { a += hist[e]; if (a >= n * p) return e; } return 538; }; return [q(0.1), q(0.9)]; }
function runForecast(POLLS, opts = {}){
  const today = opts.date || fcToday(), last = today < BLEND.start ? BLEND.start : today;
  const nat = nationalEnvironment(POLLS, last, opts.only);
  const states = stateForecasts(nat.env);
  const sim = simulate(states);
  const ev = evpc(states);
  const trend = [];
  if (opts.trend !== false) {
    const days = fcDays(BLEND.start, last);
    for (let i = 0; i < days; i++) {
      const date = fcAddDays(BLEND.start, i), e = nationalEnvironment(POLLS, date, opts.only);
      // Every day gets the full 11,111 simulations while the history is short; 3,000 once it passes 120 days
      const s = simulate(stateForecasts(e.env), days <= 120 ? FC.sims : 3000, FC.seed + i + 1);
      trend.push({ date, label: date, env: e.env, nat: e, pD: s.pD, pR: s.pR, pTie: s.pTie, mean: s.mean, band: fcBand(s.hist, s.n), range: fcRange(s.hist), n: s.n, ties: s.hist[269] });
    }
    trend.push({ date: last, label: "Today", env: nat.env, nat, pD: sim.pD, pR: sim.pR, pTie: sim.pTie, mean: sim.mean, band: fcBand(sim.hist, sim.n), range: fcRange(sim.hist), n: sim.n, ties: sim.hist[269], today: true });
  }
  return { nat, states, sim, ev, trend, polls: nat.polls };
}

/* ---------- Hypothetical matchups: each has its own page at matchups/<slug>/ and a card on the Matchups page ---------- */
// A matchup page shows its own forecast once at least this many polls of that matchup are out
const MATCHUP_MIN_POLLS = 3;
const MATCHUP_PAGES = [
  { slug: "aoc-vs-vance",     title: "AOC vs. Vance",     D: "Alexandria Ocasio-Cortez", R: "JD Vance",    dPhoto: "Ocasio-Cortez", rPhoto: "Vance" },
  { slug: "harris-vs-vance",  title: "Harris vs. Vance",  D: "Kamala Harris",            R: "JD Vance",    dPhoto: "Harris",        rPhoto: "Vance" },
  { slug: "harris-vs-rubio",  title: "Harris vs. Rubio",  D: "Kamala Harris",            R: "Marco Rubio", dPhoto: "Harris",        rPhoto: "Rubio" },
  { slug: "newsom-vs-vance",  title: "Newsom vs. Vance",  D: "Gavin Newsom",             R: "JD Vance",    dPhoto: "Newsom",        rPhoto: "Vance" },
  { slug: "newsom-vs-rubio",  title: "Newsom vs. Rubio",  D: "Gavin Newsom",             R: "Marco Rubio", dPhoto: "Newsom",        rPhoto: "Rubio" },
  { slug: "aoc-vs-rubio",     title: "AOC vs. Rubio",     D: "Alexandria Ocasio-Cortez", R: "Marco Rubio", dPhoto: "Ocasio-Cortez", rPhoto: "Rubio" }
];
// The poll key for a matchup (general:<r last>-<d last>), found by the candidates' last names
function matchupKey(POLLS, m){
  const lastOf = n => n.split(" ").slice(-1)[0].toLowerCase(), want = [lastOf(m.D), lastOf(m.R)].sort().join("|");
  const keys = [...new Set(POLLS.flatMap(p => Object.keys(p.races)).filter(k => k.startsWith("general:")))];
  return keys.find(k => { const p = POLLS.find(x => x.races[k]); return p && p.races[k].filter(c => c.party).map(c => lastOf(c.name)).sort().join("|") === want; }) || null;
}
