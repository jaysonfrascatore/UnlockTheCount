/* =========================================================
   UNLOCK THE COUNT: DROPOUT CHAIN
   Pull candidates out of a primary, up to three, in any order.
   The person pulled moves to the Out column in black and white,
   the stack re-sorts, and streams show where their voters go.

   Where voters go: the engine's own transfer table (primary.json →
   parties[P].transfers), split among whoever is still in the stack
   exactly the way the simulation splits it: mix × lane share +
   (1 − mix) × size share, each renormalized over the field left.
   Nomination chances: the engine reran the primary without every set
   of up to chain.depth candidates (primary.json → parties[P].chain),
   with the same seed and size as the main run.

   Needs: common.js, market.js, count.js (photoSrc, candColor, dispName)
   ========================================================= */
(function () {
  const H = 56, SMALL = 0.03, P1 = v => (v * 100).toFixed(1) + "%";
  const last = n => n.split(" ").slice(/ Jr\.$/.test(n) ? -2 : -1).join(" ");
  const first = n => n.slice(0, n.length - last(n).length);
  const LANES = { D: "progressive, Black voters, Latino voters, working-class and establishment", R: "MAGA, evangelical, establishment and libertarian" };
  const ORD = ["First", "Second", "Third", "Fourth"];

  window.renderDropoutChain = function (sel, M) {
    const host = document.querySelector(sel); if (!host) return;
    const PR = M.primary && M.primary.parties;
    if (!PR || !PR.D || !PR.D.chain) { host.innerHTML = `<p class="note">The Dropout Chain needs the latest model run.</p>`; return; }
    const byName = n => M.all.find(c => c.name === n);
    const photo = n => { const c = byName(n); return c && photoSrc(c.id); };
    const color = n => window.candColor ? candColor(n) : "#8c949e";
    const S = { party: "D", out: [] };

    host.innerHTML = `<div class="dch">
      <div class="dch-bar"><div class="pseg" id="dchParty" role="tablist" aria-label="Party"><button type="button" data-p="D" class="on">Democratic Primary</button><button type="button" data-p="R">Republican Primary</button></div>
        <div class="dch-btns"><button type="button" class="dch-btn" id="dchUndo">Undo</button><button type="button" class="dch-btn" id="dchReset">Reset</button></div></div>
      <div class="dch-grid" id="dchGrid">
        <div class="dch-in"><h3 class="dch-h">In the race<span> · chance of the nomination</span></h3><div class="dch-stack" id="dchStack"></div></div>
        <div class="dch-gap" aria-hidden="true"></div>
        <div class="dch-out"><h3 class="dch-h">Out</h3><div id="dchOut"></div></div>
        <svg class="dch-svg" id="dchSvg" aria-hidden="true"></svg>
      </div>
      <div class="dch-legend" id="dchLegend" aria-live="polite"></div>
      <p class="dch-sum" id="dchSum"></p>
      <p class="note dch-note" id="dchNote"></p>
    </div>`;

    const P = () => PR[S.party], pool = () => P().chain.pool;
    const odds = () => {
      if (!S.out.length) return Object.fromEntries(P().candidates.filter(c => pool().includes(c.name)).map(c => [c.name, c.pNominee]));
      const key = S.out.map(n => pool().indexOf(n)).sort((a, b) => a - b).join(",");
      return Object.fromEntries(pool().map((n, i) => [n, P().chain.sets[key][i]]));
    };
    const base = () => Object.fromEntries(P().candidates.filter(c => pool().includes(c.name)).map(c => [c.name, c.pNominee]));
    // How candidate n's voters divide among the names in `who`, the way the simulation divides them
    const split = (n, who) => {
      const T = P().transfers, i = T.names.indexOf(n), idx = who.map(w => T.names.indexOf(w));
      const a = idx.map(j => T.lane[i][j]), b = idx.map(j => T.size[j]);
      const sa = a.reduce((s, v) => s + v, 0) || 1, sb = b.reduce((s, v) => s + v, 0) || 1;
      return who.map((w, k) => [w, T.mix * a[k] / sa + (1 - T.mix) * b[k] / sb]).sort((x, y) => y[1] - x[1]);
    };

    const stack = host.querySelector("#dchStack"), svg = host.querySelector("#dchSvg"), grid = host.querySelector("#dchGrid");
    const build = () => {
      stack.style.height = pool().length * H + "px";
      stack.innerHTML = pool().map(n => `<button type="button" class="dch-row" data-n="${n}" aria-label="Take ${n} out">
        ${photo(n) ? `<img class="dch-ph" src="${photo(n)}" alt="">` : `<span class="dch-ph dch-ini">${n.split(" ").map(w => w[0]).join("").slice(0, 2)}</span>`}
        <span class="dch-nm"><b><span class="dch-fn">${first(n)}</span>${last(n)}</b><span class="dch-trk"><i style="background:${color(n)}"></i></span></span>
        <span class="dch-pc"></span></button>`).join("");
      stack.querySelectorAll(".dch-row").forEach(b => b.onclick = () => pull(b.dataset.n));
      host.querySelector("#dchNote").innerHTML = `Where voters go: 60% follow the lane map, the site's stated estimates of where each coalition sits (${LANES[S.party]}), so the closest candidates get more. The other 40% split by size, like the field as a whole. Nomination chances come from ${NUM(P().chain.simulations)} simulations of the primary, rerun without the candidates taken out. Up to ${["", "one", "two", "three", "four"][P().chain.depth] || P().chain.depth} at a time.`;
    };
    const pull = n => { if (S.out.includes(n) || S.out.length >= P().chain.depth) return; S.out.push(n); draw(true); };
    const draw = anim => {
      const cur = odds(), b0 = base(), live = pool().filter(n => !S.out.includes(n)).sort((a, b) => cur[b] - cur[a] || a.localeCompare(b));
      const max = Math.max(...live.map(n => cur[n]), 0.01), full = S.out.length >= P().chain.depth;
      stack.style.height = live.length * H + "px";
      stack.querySelectorAll(".dch-row").forEach(r => {
        const n = r.dataset.n, i = live.indexOf(n);
        r.classList.toggle("gone", i < 0); r.classList.toggle("full", full);
        if (i < 0) return;
        r.style.top = i * H + "px";
        r.querySelector(".dch-trk i").style.width = Math.max(1.5, cur[n] / max * 100) + "%";
        const d = cur[n] - b0[n];
        r.querySelector(".dch-pc").innerHTML = (cur[n] > 0 && cur[n] < 0.001 ? "<0.1%" : P1(cur[n])) + (S.out.length && Math.abs(d) >= 0.0005 ? `<em class="${d > 0 ? "up" : "down"}">${d > 0 ? "+" : "−"}${(Math.abs(d) * 100).toFixed(1)}</em>` : "");
      });
      host.querySelector("#dchOut").innerHTML = S.out.length ? S.out.map((n, i) => `<div class="dch-o${i === S.out.length - 1 ? " last" : ""}">
          ${photo(n) ? `<img class="dch-ph" src="${photo(n)}" alt="">` : `<span class="dch-ph dch-ini">${n.split(" ").map(w => w[0]).join("").slice(0, 2)}</span>`}
          <span class="dch-nm"><b><span class="dch-fn">${first(n)}</span>${last(n)}</b><span>${ORD[i]} out · was ${P1(b0[n])}</span></span></div>`).join("")
        : `<div class="dch-empty">Tap a candidate to take them out</div>`;
      host.querySelector("#dchUndo").disabled = host.querySelector("#dchReset").disabled = !S.out.length;
      const lead = live[0];
      host.querySelector("#dchSum").textContent = !S.out.length ? `${dispName(lead)} leads at ${P1(cur[lead])}.`
        : `With ${S.out.map(dispName).join(S.out.length > 2 ? ", " : " and ").replace(/, ([^,]*)$/, " and $1")} out, ${dispName(lead)} leads at ${P1(cur[lead])}.${full ? ` That's the limit for one chain; Undo or Reset to try another.` : ""}`;
      streams(live, anim);
    };
    // Streams from the last person out to everyone still in; thickness is their share of that person's voters
    const streams = (live, anim) => {
      const lg = host.querySelector("#dchLegend");
      if (!S.out.length) { svg.innerHTML = ""; lg.innerHTML = ""; return; }
      const who = S.out.at(-1), flows = split(who, live), g = grid.getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${g.width} ${g.height}`); svg.style.width = g.width + "px"; svg.style.height = g.height + "px";
      const src = host.querySelector(".dch-o.last").getBoundingClientRect(), x1 = host.querySelector("#dchOut").getBoundingClientRect().left - g.left - 2, yc = src.top - g.top + src.height / 2;
      const gap = host.querySelector(".dch-gap").getBoundingClientRect().width, maxT = Math.min(46, src.height * 0.9, gap < 120 ? gap * 0.32 : gap);
      const rowOf = n => stack.querySelector(`.dch-row[data-n="${CSS.escape(n)}"]`);
      const ordered = [...flows].sort((a, b) => live.indexOf(a[0]) - live.indexOf(b[0]));
      let y = yc - maxT / 2;
      const paths = ordered.map(([n, s]) => {
        const th = Math.max(1.5, s * maxT), y1 = y + th / 2; y += s * maxT;
        const r = rowOf(n), rb = stack.getBoundingClientRect(), i = live.indexOf(n);
        const x2 = rb.right - g.left + 6, y2 = rb.top - g.top + i * H + H / 2, mx = (x1 + x2) / 2;
        return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} C${mx.toFixed(1)} ${y1.toFixed(1)} ${mx.toFixed(1)} ${y2.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${s < SMALL ? "#8c949e" : color(n)}" stroke-width="${th.toFixed(2)}" stroke-opacity="${s < SMALL ? 0.45 : 0.8}"><title>${Math.round(s * 100)}% of ${who}'s voters to ${n}</title></path>`;
      });
      const cl = stack.getBoundingClientRect().right - g.left + 3;   // keep the streams inside the gap, off the numbers
      svg.innerHTML = `<defs><clipPath id="dchClip"><rect x="${cl.toFixed(1)}" y="0" width="${Math.max(0, x1 + 3 - cl).toFixed(1)}" height="${g.height.toFixed(1)}"/></clipPath></defs><g clip-path="url(#dchClip)">${paths.join("")}</g>`;
      if (anim && !matchMedia("(prefers-reduced-motion: reduce)").matches) svg.querySelectorAll("path").forEach((p, k) => {
        const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; p.getBoundingClientRect();
        p.style.transition = `stroke-dashoffset .9s ${0.25 + k * 0.05}s cubic-bezier(.2,.8,.2,1)`; p.style.strokeDashoffset = 0; });
      const big = flows.filter(([, s]) => s >= SMALL), rest = flows.filter(([, s]) => s < SMALL).reduce((t, [, s]) => t + s, 0);
      lg.innerHTML = `<b>${dispName(who)}'s voters</b>` + big.map(([n, s]) => `<span><i style="background:${color(n)}"></i>${last(n)} ${Math.round(s * 100)}%</span>`).join("") +
        (rest > 0.004 ? `<span><i style="background:#8c949e"></i>Everyone else ${Math.round(rest * 100)}%</span>` : "");
    };

    host.querySelector("#dchParty").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (!b || b.dataset.p === S.party) return;
      S.party = b.dataset.p; S.out = []; host.querySelectorAll("#dchParty [data-p]").forEach(x => x.classList.toggle("on", x === b)); build(); draw(false); });
    host.querySelector("#dchUndo").onclick = () => { S.out.pop(); draw(true); };
    host.querySelector("#dchReset").onclick = () => { S.out = []; draw(false); };
    let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => draw(false), 120); });
    build(); draw(false);
  };
})();
