/* Unlock The Count: zoom for every US map.
   On a phone: pinch with two fingers to zoom, drag with one finger to move around once zoomed.
   On a laptop: the + and − buttons, a trackpad pinch, or a double-click. Maps can also zoom to a state
   when it's clicked (each map decides that, through zoomTo).

   const z = MapZoom(box, { full: [0, 0, 975, 610], onEnd: vb => redrawLabels(vb) });
   z.zoomTo({ x, y, w, h })   animate to a box (a state's bounds)
   z.reset()                   back to the whole country
   z.vb                        the current view, [x, y, w, h]
   The map's <svg> can be redrawn at any time: the current view is put back on the new one.
   Text that should stay the same size on screen can use calc(… * var(--z)) in its CSS. */
window.MapZoom = function (box, opts) {
  const full = opts.full.slice(), ar = full[2] / full[3], minW = full[2] / (opts.max || 10);
  let vb = full.slice(), anim = 0, dragged = 0;
  const svg = () => box.querySelector("svg");
  const clamp = v => {
    let [x, y, w] = v; w = Math.max(minW, Math.min(full[2], w)); const h = w / ar;
    x = Math.max(full[0] - w * 0.25, Math.min(full[0] + full[2] - w * 0.75, x));
    y = Math.max(full[1] - h * 0.25, Math.min(full[1] + full[3] - h * 0.75, y));
    if (w >= full[2]) { x = full[0]; y = full[1]; }
    return [x, y, w, h];
  };
  const paint = () => {
    const s = svg(); if (!s) return;
    s.setAttribute("viewBox", vb.map(n => +n.toFixed(2)).join(" "));
    s.style.setProperty("--z", (vb[2] / full[2]).toFixed(4));
    const zoomed = vb[2] < full[2] * 0.985;
    box.classList.toggle("zm-zoomed", zoomed);
    s.style.touchAction = zoomed ? "none" : "pan-y";
  };
  const relabel = () => { const s = svg(); if (s && opts.labels) usLabels(s, opts.labels(), vb); };
  const set = (v, end) => { vb = clamp(v); paint(); if (end) { relabel(); if (opts.onEnd) opts.onEnd(vb.slice()); } };
  const animate = (to, ms = 650) => {
    cancelAnimationFrame(anim); to = clamp(to);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return set(to, true);
    const from = vb.slice(), t0 = performance.now(), ease = t => 1 - Math.pow(1 - t, 3);
    const step = now => { const t = Math.min(1, (now - t0) / ms), k = ease(t);
      vb = from.map((v, i) => v + (to[i] - v) * k); paint();
      if (t < 1) anim = requestAnimationFrame(step); else set(to, true); };
    anim = requestAnimationFrame(step);
  };
  // screen point to map point
  const toMap = (cx, cy) => { const r = svg().getBoundingClientRect(); return [vb[0] + (cx - r.left) / r.width * vb[2], vb[1] + (cy - r.top) / r.height * vb[3]]; };
  const zoomAt = (f, mx, my, end) => { const w = vb[2] / f, h = w / ar; set([mx - (mx - vb[0]) / vb[2] * w, my - (my - vb[1]) / vb[3] * h, w, h], end); };

  // Buttons
  const ui = document.createElement("div");
  ui.className = "zm-ui"; ui.setAttribute("data-noshot", "");
  ui.innerHTML = `<button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">−</button><button type="button" data-z="reset" class="zm-reset" aria-label="Show the whole map">Full map</button>`;
  ui.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; e.stopPropagation();
    if (b.dataset.z === "reset") return api.reset();
    const f = b.dataset.z === "in" ? 1.8 : 1 / 1.8; animate([vb[0] + vb[2] / 2 - vb[2] / f / 2, vb[1] + vb[3] / 2 - vb[3] / f / 2, vb[2] / f, vb[3] / f], 380); });
  const hint = document.createElement("div");
  hint.className = "zm-hint"; hint.setAttribute("data-noshot", "");
  hint.textContent = matchMedia("(pointer: coarse)").matches ? "Pinch to zoom" : "Double-click or pinch to zoom";
  box.classList.add("zm-box"); box.appendChild(ui); box.appendChild(hint);

  // Touch and mouse
  const pts = new Map(); let g = null;
  box.addEventListener("pointerdown", e => {
    if (e.target.closest(".zm-ui")) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; g = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: toMap((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), vb: vb.slice() }; dragged = Date.now(); }
    else if (pts.size === 1) g = { start: [e.clientX, e.clientY], vb: vb.slice(), moved: false };
  });
  box.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId) || !g) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size >= 2 && g.d) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const w = g.vb[2] * g.d / Math.max(1, d), h = w / ar, r = svg().getBoundingClientRect();
      const sx = ((a[0] + b[0]) / 2 - r.left) / r.width, sy = ((a[1] + b[1]) / 2 - r.top) / r.height;
      set([g.m[0] - sx * w, g.m[1] - sy * h, w, h]); dragged = Date.now(); e.preventDefault();
    } else if (pts.size === 1 && g.start && vb[2] < full[2] * 0.985) {
      const dx = e.clientX - g.start[0], dy = e.clientY - g.start[1];
      if (!g.moved && Math.hypot(dx, dy) < 6) return;
      g.moved = true; dragged = Date.now();
      const r = svg().getBoundingClientRect();
      set([g.vb[0] - dx / r.width * g.vb[2], g.vb[1] - dy / r.height * g.vb[3], g.vb[2], g.vb[3]]); e.preventDefault();
    }
  });
  const up = e => { if (!pts.delete(e.pointerId)) return; if (!pts.size) { if (g && (g.d || g.moved)) set(vb, true); g = null; } else if (pts.size === 1) { const [p] = [...pts.values()]; g = { start: p, vb: vb.slice(), moved: true }; } };
  box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up); box.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") up(e); });
  // a drag or pinch is not a click on a state
  box.addEventListener("click", e => { if (Date.now() - dragged < 350 && !e.target.closest(".zm-ui")) { e.stopPropagation(); e.preventDefault(); } }, true);
  let ptype = "mouse", tap = null;
  box.addEventListener("pointerdown", e => { ptype = e.pointerType; }, true);
  const dblZoom = e => { const [mx, my] = toMap(e.clientX, e.clientY); const w = vb[2] / 2; animate([mx - w / 2, my - w / ar / 2, w, w / ar], 420); };
  // iPhones don't send a double-click for a double tap, so two quick taps in one spot count as one
  box.addEventListener("click", e => {
    if (ptype !== "touch" || e.target.closest(".zm-ui")) { tap = null; return; }
    const now = Date.now();
    if (tap && now - tap.t < 450 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 40) {
      tap = null; e.preventDefault();
      if (!(opts.onDblClick && opts.onDblClick(e))) dblZoom(e);
    } else tap = { t: now, x: e.clientX, y: e.clientY };
  });
  box.addEventListener("dblclick", e => { if (e.target.closest(".zm-ui") || ptype === "touch") return; e.preventDefault();
    if (opts.onDblClick && opts.onDblClick(e)) return;   // the map can use a double-click for itself (county views)
    const [mx, my] = toMap(e.clientX, e.clientY); const w = vb[2] / 2;
    animate([mx - w / 2, my - w / ar / 2, w, w / ar], 420); });
  box.addEventListener("wheel", e => { if (!e.ctrlKey) return; e.preventDefault(); const [mx, my] = toMap(e.clientX, e.clientY); zoomAt(Math.exp(-e.deltaY * 0.012), mx, my); clearTimeout(box._wt); box._wt = setTimeout(() => set(vb, true), 180); }, { passive: false });

  // Put the view back whenever the map redraws its <svg>
  new MutationObserver(() => { const s = svg(); if (!s) return;
    if (s.getAttribute("viewBox") !== vb.map(n => +n.toFixed(2)).join(" ")) paint();
    if (opts.labels && !s.querySelector("g.zm-labels")) relabel(); }).observe(box, { childList: true, subtree: true });
  paint(); relabel();
  let rw; addEventListener("resize", () => { clearTimeout(rw); rw = setTimeout(relabel, 150); });

  const api = {
    get vb(){ return vb.slice(); },
    get zoomed(){ return vb[2] < full[2] * 0.985; },
    zoomTo(b, pad = 0.2){ let w = b.w * (1 + pad * 2), h = b.h * (1 + pad * 2); if (w / h < ar) w = h * ar; else h = w / ar; w = Math.max(w, minW * 1.2); h = w / ar;
      animate([b.x + b.w / 2 - w / 2, b.y + b.h / 2 - h / 2, w, h]); },
    reset(){ animate(full); if (opts.onReset) opts.onReset(); },
    set(v){ set(v, true); },
    relabel
  };
  return api;
};

/* The bounds of a state's shape, from its path */
window.pathBox = (function () { const cache = {}; return (key, d) => {
  if (cache[key]) return cache[key];
  const n = d.match(/-?\d+(\.\d+)?/g).map(Number); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
  return cache[key] = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; }; })();

/* Small Northeast states: on the full map their labels sit out in the Atlantic with a thin line to the state */
// Where a label sits when the middle of the state's outline isn't the best spot (Florida's peninsula, Michigan's lower peninsula)
window.LABEL_AT = { FL: [798, 548], MI: [690, 200], LA: [560, 466], ID: [212, 182], KY: [700, 318] };
// Tiny states that always get a line out to the side on the full map, even on a big screen
window.ALWAYS_CO = new Set(["MD", "DE", "DC", "RI"]);
window.CALLOUTS = { VT: [862, 104, "end"], NH: [940, 132], MA: [940, 156], RI: [940, 180], CT: [940, 204], NJ: [940, 228], DE: [940, 252], MD: [940, 276], DC: [940, 300] };

/* State labels that stay the same size on screen at any zoom and any screen width.
   items: [{ ab, sub, fill }]  sub is a second line (electoral votes, a poll count); fill picks white or dark text.
   A label only shows when its state is big enough on screen to hold it. */
window.usLabels = function (svg, items, vb) {
  const M = window.US_MAP, px = svg.clientWidth || svg.getBoundingClientRect().width || 900, ppu = px / vb[2];
  const zoom = vb[2] / M.width, phone = px < 600, fpx = phone ? 10 : 12, f = fpx / ppu, sf = f * 0.82;
  const dark = fill => { let r, g, b; const m = /^#([0-9a-f]{6})$/i.exec(fill || ""), q = /rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(fill || "");
    if (m) { const n = parseInt(m[1], 16); r = n >> 16; g = (n >> 8) & 255; b = n & 255; } else if (q) [r, g, b] = [+q[1], +q[2], +q[3]]; else return false;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 165; };
  let out = "";
  items.forEach(({ ab, sub: sub0, fill }) => { let sub = sub0;
    const c = LABEL_AT[ab] || M.centers[ab]; if (!c || !M.paths[ab]) return;
    const box = pathBox(ab, M.paths[ab]), co = CALLOUTS[ab], txt = dark(fill) ? "dk" : "lt";
    if (phone && zoom > 0.7) sub = null;   // on a phone the second line shows once zoomed in
    // Narrow states (Indiana on a phone) get a slightly smaller label instead of none
    const k = Math.min(1, box.w * ppu / (fpx * 2.1), box.h * ppu / (fpx * (sub != null ? 2.3 : 1.3)));
    const fits = k >= (co ? 1 : 0.72);
    const force = !phone && zoom > 0.5 && co && ALWAYS_CO.has(ab);
    if (fits && k < 1 && !force) { const ff = f * k; out += `<text class="zm-lab ${txt}" x="${c[0]}" y="${(c[1] + ff * 0.35).toFixed(1)}" style="font-size:${ff.toFixed(2)}px">${ab}</text>`; return; }
    if (co && zoom > 0.5 && (!fits || force)) {
      if (phone) return;   // too crowded on a phone: pinch in to see these
      const [lx, ly, anchor] = co, tx = anchor === "end" ? lx - f * 0.3 : lx + f * 0.3;
      out += `<line class="zm-co" x1="${c[0]}" y1="${c[1]}" x2="${anchor === "end" ? lx + f * 0.1 : lx - f * 0.1}" y2="${ly - f * 0.35}" style="stroke-width:${(1 / ppu).toFixed(3)}"/>`
        + `<text class="zm-lab far" x="${tx}" y="${ly}" style="text-anchor:${anchor || "start"};font-size:${f.toFixed(2)}px">${ab}${sub != null ? `<tspan class="zm-sub" style="font-size:${sf.toFixed(2)}px"> ${sub}</tspan>` : ""}</text>`;
      return;
    }
    if (!fits) return;
    const y = sub != null ? c[1] - f * 0.15 : c[1] + f * 0.35;
    out += `<text class="zm-lab ${txt}" x="${c[0]}" y="${y.toFixed(1)}" style="font-size:${f.toFixed(2)}px">${ab}${sub != null ? `<tspan class="zm-sub" x="${c[0]}" dy="${(f * 1.05).toFixed(2)}" style="font-size:${sf.toFixed(2)}px">${sub}</tspan>` : ""}</text>`;
  });
  let g = svg.querySelector("g.zm-labels");
  if (!g) { g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.setAttribute("class", "zm-labels"); svg.appendChild(g); }
  g.innerHTML = out;
};
