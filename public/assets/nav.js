/* Inside another site's window (AdSense's ad preview, a link preview) or opened by one of Google's ad and search
   crawlers: the site skips its intro and privacy notice so the page itself shows at once. Visitors aren't affected. */
window.UTC_MACHINE_VIEW = (() => {
  let framedElsewhere = false;
  try { framedElsewhere = window.top !== window && !window.top.location.href; } catch (e) { framedElsewhere = true; }
  return framedElsewhere || /Mediapartners-Google|AdsBot-Google|Googlebot|Google-Display-Ads-Bot|Google-InspectionTool|Storebot-Google/i.test(navigator.userAgent || "");
})();
/* A page opened from a link (not Back/Forward or a refresh, and with no #section in the address) always starts
   at the top. Some phone browsers otherwise bring back where the page was left on an earlier visit. It stops
   as soon as the visitor scrolls or taps, so it never fights them. */
(() => {
  let nav = "navigate";
  try { const e = performance.getEntriesByType("navigation")[0]; if (e) nav = e.type; } catch (x) {}
  if (nav !== "navigate" || location.hash) return;
  let touched = false;
  const stop = () => { touched = true; };
  ["wheel", "touchstart", "keydown", "mousedown"].forEach(t => addEventListener(t, stop, { once: true, passive: true }));
  const top = () => { if (!touched && window.scrollY > 0) window.scrollTo({ top: 0, left: 0, behavior: "instant" }); };
  top();
  document.addEventListener("DOMContentLoaded", top, { once: true });
  addEventListener("load", () => { top(); setTimeout(top, 60); setTimeout(top, 300); }, { once: true });
})();
/* =========================================================
   UNLOCK THE COUNT: shared top bar, page header and footer
   (luxury edition). Change the name, tabs or Ko-fi link here once
   and every page updates. "Last updated" is per page: a page's own
   data-updated="YYYY-MM-DD" (tools/stamp_updated.py), or set live
   with window.setUpdated("YYYY-MM-DD"); with neither, no line shows.

   On each page:
     <header class="nav" data-nav data-root="../" data-active="candidates"></header>
     <div data-head> …page title, subtitle… </div>   (site name + updated line get added)
     <footer data-footer data-root="../"></footer>

   Theme: dark is the default. The sun/moon button switches to
   light and the choice is remembered on that device. Add
   ?theme=light or ?theme=dark to a URL to preview either one.
   ========================================================= */
window.SITE = {
  name: "Unlock The Count",
  brandHTML: "Unlock The Count",
  domain: "UnlockTheCount.com",
  descriptor: "Follow the 2028 Presidential Election with every possibility along the way.",
  kofi: "https://ko-fi.com/jaysonfras",
  creator: "Jayson Frascatore",
  sources: "UnlockTheCount.com",
  nav: [
    { id: "home",       label: "Home",            href: "" },
    { id: "candidates", label: "Candidate Watch",      href: "candidates/", children: [
      { id: "daily",       label: "The Daily Unlock",        href: "daily-unlock/",      note: "What happened in the 2028 field each day" },
      { id: "probability", label: "Presidential Tea Leaves", href: "candidates/",        note: "The chance each person declares a candidacy" },
      { id: "market",      label: "Viability Market",         href: "candidates/#market", note: "Unlocking the path to the nomination" }
    ] },
    { id: "data",       label: "Unlock The Data", href: "unlock/", all: true, children: [
      { id: "polls",    label: "Polls",    href: "polls/",    note: "National primary averages" },
      { id: "vote",     label: "Viewer’s Vote", href: "viewers-vote/", note: "Cast your weekly vote" },
      { id: "matchups", label: "Matchups", href: "matchups/", note: "The forecast, the EVPC and every map" },
      { id: "dates",    label: "Dates",    href: "dates/",    note: "Deadlines, debates and primaries" },
      { id: "florida",  label: "Florida",  href: "florida/",  note: "Home of the Florida Vote Tracker" }
    ] },
    { id: "tools",      label: "Tools",           href: "tools/" },
    { id: "trackers",   label: "Trackers",        href: "trackers/" }
  ],
  // The three line menu next to Home
  menu: [
    { id: "methodology", label: "Methodology", href: "methodology/", note: "How every number is built" },
    { id: "contact",     label: "Contact",     href: "contact/",     note: "Coming soon" },
    { id: "press",       label: "In the News", href: "press/",       note: "Coverage of the site" },
    { id: "privacy",     label: "Privacy Policy", href: "privacy/",  note: "Cookies and ads" }
  ]
};

/* Candidate colors: every line graph and bar graph uses these.
   Add or change a color here and it changes everywhere. */
window.CAND_COLORS = {
  "Kamala Harris": "#0077b6",
  "Pete Buttigieg": "#b5e48c",
  "Alexandria Ocasio-Cortez": "#d100d1",
  "Gavin Newsom": "#00afb9",
  "Andy Beshear": "#a7c957",
  "Jon Ossoff": "#42a5f5",
  "Mark Kelly": "#004052",
  "Marco Rubio": "#FF4D00",
  "JD Vance": "#d00000",
  "Ron DeSantis": "#e56b6f",
  "Johnny McEntee": "#ee9b00",
  "Tucker Carlson": "#a61941",
  "Glenn Youngkin": "#ffc300",
  "Josh Hawley": "#621708",
  // Not picked yet: placeholders until they get their own
  "Josh Shapiro": "#72195a",
  "Raphael Warnock": "#20bf55",
  "Wes Moore": "#f7aef8",
  "JB Pritzker": "#c9b38a",
  "Rahm Emanuel": "#4361ee",
  "Ro Khanna": "#5e60ce",
  "Cory Booker": "#b8a1ff",
  "Gretchen Whitmer": "#f4a261",
  "Donald Trump Jr.": "#7d8597",
  "Ted Cruz": "#b08968",
  "Rick Scott": "#FF6F52"
};
window.candColor = name => window.CAND_COLORS[name] || "#8c949e";

/* Theme helpers (the head of each page sets the starting theme before paint) */
window.setTheme = function (t, quiet) {
  const h = document.documentElement;
  h.dataset.theme = t;
  h.classList.toggle("dark", t === "dark");          // page styles still key off html.dark
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute("content", t === "dark" ? "#0b0a08" : "#e7ecef");
  try { if (!quiet) sessionStorage.setItem("ktr-theme-pick", t); } catch (e) {}
  document.dispatchEvent(new CustomEvent("themechange", { detail: t }));
  // In the all-in-one file, tell the other pages so they switch too
  if (!quiet && window.parent !== window) try { window.parent.postMessage({ ktr: "theme", t }, "*"); } catch (e) {}
};

(function () {
  const S = window.SITE;
  // Folders open their index.html on a live server; opened from a computer (file://) they don't.
  const local = location.protocol === "file:";
  // A standalone single-file copy maps tabs to its sibling files (see tools/build_standalone.py)
  const page = (root, href) => window.STANDALONE_LINKS
    ? (window.STANDALONE_LINKS[href] || window.STANDALONE_OTHER || root + href)
    : (root + href + (local && (href === "" || href.endsWith("/")) ? "index.html" : "")) || "./";
  window.pageLink = page;
  const pageH = (root, href) => page(root, href.split("#")[0]) + (href.includes("#") ? "#" + href.split("#")[1] : "");

  // The logo: a key with red, white and blue rings and a flag for its teeth. Gold at night, black by day (--lk1..3).
  const LOGO = p => `<svg class="utc-logo" viewBox="20.6 116 437.4 166" aria-hidden="true"><defs><radialGradient id="${p}ri" cx=".36" cy=".3" r=".75"><stop offset="0" style="stop-color:var(--lk1)"/><stop offset=".45" style="stop-color:var(--lk2)"/><stop offset="1" style="stop-color:var(--lk3)"/></radialGradient><linearGradient id="${p}sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--lk1)"/><stop offset=".35" style="stop-color:var(--lk2)"/><stop offset="1" style="stop-color:var(--lk3)"/></linearGradient><radialGradient id="${p}gr" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e7908a"/><stop offset=".5" stop-color="#b8463f"/><stop offset="1" stop-color="#7d2a25"/></radialGradient><radialGradient id="${p}gb" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8fa6dc"/><stop offset=".5" stop-color="#3f63b8"/><stop offset="1" stop-color="#233f7f"/></radialGradient><radialGradient id="${p}gw" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="#f1e7d0"/><stop offset="1" stop-color="#c8b991"/></radialGradient><linearGradient id="${p}fs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient></defs><g class="lg-shaft"><rect x="110" y="186" width="345" height="28" fill="url(#${p}sh)"/><rect x="110" y="190" width="339" height="2.5" rx="1.25" fill="#fff" opacity=".28"/></g><g class="lg-flag"><rect x="351" y="214" width="104" height="65" fill="#f6efdf"/><rect x="351" y="214" width="104" height="5" fill="#b8463f"/><rect x="351" y="224" width="104" height="5" fill="#b8463f"/><rect x="351" y="234" width="104" height="5" fill="#b8463f"/><rect x="351" y="244" width="104" height="5" fill="#b8463f"/><rect x="351" y="254" width="104" height="5" fill="#b8463f"/><rect x="351" y="264" width="104" height="5" fill="#b8463f"/><rect x="351" y="274" width="104" height="5" fill="#b8463f"/><rect x="351" y="214" width="45.8" height="35" fill="#3f63b8"/><rect x="351" y="214" width="104" height="65" fill="url(#${p}fs)"/><rect x="351" y="214" width="104" height="65" fill="none" style="stroke:var(--lk3)" stroke-width="1.5"/></g><g class="lg-ring lg-w"><circle cx="69.6" cy="200" r="46" fill="url(#${p}ri)"/></g><g class="lg-ring lg-r"><circle cx="130.2" cy="165" r="46" fill="url(#${p}ri)"/></g><g class="lg-ring lg-b"><circle cx="130.2" cy="235" r="46" fill="url(#${p}ri)"/></g><g class="lg-gem lg-gw"><circle cx="69.6" cy="200" r="21.5" fill="#000" opacity=".35"/><circle cx="69.6" cy="200" r="19" fill="url(#${p}gw)"/><ellipse cx="63.6" cy="193" rx="6.5" ry="4" transform="rotate(-30 63.6 193)" fill="#fff" opacity=".7"/><path d="M41.1 174.7A40 40 0 0 1 78.8 161.4" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/></g><g class="lg-gem lg-gr"><circle cx="130.2" cy="165" r="21.5" fill="#000" opacity=".35"/><circle cx="130.2" cy="165" r="19" fill="url(#${p}gr)"/><ellipse cx="124.2" cy="158" rx="6.5" ry="4" transform="rotate(-30 124.2 158)" fill="#fff" opacity=".7"/><path d="M101.7 139.7A40 40 0 0 1 139.4 126.4" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/></g><g class="lg-gem lg-gb"><circle cx="130.2" cy="235" r="21.5" fill="#000" opacity=".35"/><circle cx="130.2" cy="235" r="19" fill="url(#${p}gb)"/><ellipse cx="124.2" cy="228" rx="6.5" ry="4" transform="rotate(-30 124.2 228)" fill="#fff" opacity=".7"/><path d="M101.7 209.7A40 40 0 0 1 139.4 196.4" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/></g></svg>`;
  window.utcLogo = LOGO;
  const FAVICON = `<svg viewBox="15.9 116.0 168.0 168.0" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="fri" cx=".36" cy=".3" r=".75"><stop offset="0" style="stop-color:#f6e7b0"/><stop offset=".45" style="stop-color:#d9b866"/><stop offset="1" style="stop-color:#8a6a26"/></radialGradient><linearGradient id="fsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:#f6e7b0"/><stop offset=".35" style="stop-color:#d9b866"/><stop offset="1" style="stop-color:#8a6a26"/></linearGradient><radialGradient id="fgr" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e7908a"/><stop offset=".5" stop-color="#b8463f"/><stop offset="1" stop-color="#7d2a25"/></radialGradient><radialGradient id="fgb" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8fa6dc"/><stop offset=".5" stop-color="#3f63b8"/><stop offset="1" stop-color="#233f7f"/></radialGradient><radialGradient id="fgw" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="#f1e7d0"/><stop offset="1" stop-color="#c8b991"/></radialGradient><linearGradient id="ffs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient></defs><g class="lg-ring lg-w"><circle cx="69.6" cy="200" r="46" fill="url(#fri)"/></g><g class="lg-ring lg-r"><circle cx="130.2" cy="165" r="46" fill="url(#fri)"/></g><g class="lg-ring lg-b"><circle cx="130.2" cy="235" r="46" fill="url(#fri)"/></g><g class="lg-gem lg-gw"><circle cx="69.6" cy="200" r="21.5" fill="#000" opacity=".35"/><circle cx="69.6" cy="200" r="19" fill="url(#fgw)"/><ellipse cx="63.6" cy="193" rx="6.5" ry="4" transform="rotate(-30 63.6 193)" fill="#fff" opacity=".7"/><path d="M41.1 174.7A40 40 0 0 1 78.8 161.4" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/></g><g class="lg-gem lg-gr"><circle cx="130.2" cy="165" r="21.5" fill="#000" opacity=".35"/><circle cx="130.2" cy="165" r="19" fill="url(#fgr)"/><ellipse cx="124.2" cy="158" rx="6.5" ry="4" transform="rotate(-30 124.2 158)" fill="#fff" opacity=".7"/><path d="M101.7 139.7A40 40 0 0 1 139.4 126.4" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/></g><g class="lg-gem lg-gb"><circle cx="130.2" cy="235" r="21.5" fill="#000" opacity=".35"/><circle cx="130.2" cy="235" r="19" fill="url(#fgb)"/><ellipse cx="124.2" cy="228" rx="6.5" ry="4" transform="rotate(-30 124.2 228)" fill="#fff" opacity=".7"/><path d="M101.7 209.7A40 40 0 0 1 139.4 196.4" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/></g></svg>`;
  const KEY = `<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="kg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--k1)"/><stop offset=".5" style="stop-color:var(--k2)"/><stop offset="1" style="stop-color:var(--k3)"/></linearGradient></defs><circle cx="10" cy="16" r="6.4" fill="none" stroke="url(#kg)" stroke-width="2.4"/><circle cx="10" cy="16" r="2.2" fill="url(#kg)"/><path d="M16.4 16H29.5M23 16v4.6M27 16v3.4" stroke="url(#kg)" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  const SUN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>`;
  const MOON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/></svg>`;
  const MENU = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`;
  const CAMERA = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><circle cx="12" cy="12" r="3.2"/></svg>`;
  const CARET = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;
  const CUP = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 8h1a4 4 0 0 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>`;

  /* ---------- Top bar ---------- */
  let root = "./";
  document.querySelectorAll("[data-nav]").forEach(el => {
    root = el.dataset.root || "./";
    const active = el.dataset.active || "";
    el.innerHTML = `
      <div class="wrap topbar" data-noshot>
        <a class="brand" href="${page(root, "")}" aria-label="${S.name} home">${LOGO("nl")}<span class="brand-word">${S.brandHTML}</span></a>
        <div class="navrow">
          <div class="menu ${S.menu.some(m => m.id === active) ? "here" : ""}" id="siteMenu">
            <button class="menu-btn" type="button" aria-expanded="false" aria-controls="siteMenuPanel" aria-label="More: Methodology, Contact, In the News, Privacy Policy">${MENU}</button>
            <div class="menu-panel" id="siteMenuPanel">
              ${S.menu.map(m => `<a class="${m.id === active ? "on" : ""}" href="${page(root, m.href)}"><b>${m.label}</b><span>${m.note}</span></a>`).join("")}
              <p class="menu-by">Created by ${S.creator}</p>
            </div>
          </div>
          <nav class="navlinks" aria-label="Sections">
            ${S.nav.map(n => { const on = n.id === active || (n.children || []).some(k => k.id === active);
              return `<a class="${on ? "on" : ""}" href="${page(root, n.href)}" ${n.id === active ? 'aria-current="page"' : ""}>${n.label}</a>` +
                (n.children ? `<button class="dd-btn ${on ? "on" : ""}" type="button" data-dd="${n.id}" aria-expanded="false" aria-controls="dd-${n.id}" aria-label="${n.label}: ${n.children.map(k => k.label).join(", ")}">${CARET}</button>` : ""); }).join("")}
          </nav>
        </div>
        ${S.nav.filter(n => n.children).map(n => `<div class="dd-panel" id="dd-${n.id}" role="menu" aria-label="${n.label}">${n.children.map(k => `<a role="menuitem" data-id="${k.id}" class="${k.id === active ? "on" : ""}" href="${pageH(root, k.href)}"><b>${k.label}</b><span>${k.note}</span></a>`).join("")}${n.all ? `<a role="menuitem" class="dd-all" href="${page(root, n.href)}"><b>All of ${n.label}</b></a>` : ""}</div>`).join("")}
        <button class="icon-btn" id="themeBtn" type="button"></button>
        ${el.hasAttribute("data-shot") ? `<button class="shot-btn" id="shotBtn" type="button" aria-label="Take a screenshot of what's on screen">${CAMERA}<span>Screenshot</span></button>` : ""}
      </div>`;
    const links = el.querySelector(".navlinks"), on = el.querySelector(".navlinks .on");
    // Only scroll the row when the current page's link would be cut off
    if (links && on) {
      const l = on.getBoundingClientRect(), r = links.getBoundingClientRect();
      if (l.right > r.right || l.left < r.left) links.scrollLeft += l.left - r.left - 16;
    }
    // On a narrow screen the row scrolls sideways; a fade at the edge shows there's more
    const edges = () => { if (!links) return; const max = links.scrollWidth - links.clientWidth;
      links.classList.toggle("more-r", links.scrollLeft < max - 4); links.classList.toggle("more-l", links.scrollLeft > 4); };
    if (links) { links.addEventListener("scroll", edges, { passive: true }); addEventListener("resize", edges); edges(); }
    // Candidates and Unlock The Data unfold on hover, or on a tap of the name or its arrow
    const bar = el.querySelector(".topbar"), hover = matchMedia("(hover: hover)").matches;
    const drops = [...el.querySelectorAll(".dd-btn")].map(btn => ({ btn, link: btn.previousElementSibling, panel: el.querySelector("#dd-" + btn.dataset.dd), at: 0 }));
    const set = (d, open) => {
      if (open) {
        drops.forEach(o => o !== d && set(o, false));
        const b = d.btn.getBoundingClientRect(), l = d.link.getBoundingClientRect(), t = bar.getBoundingClientRect();
        d.panel.style.left = Math.max(0, Math.min(t.width - 270, l.left - t.left)) + "px"; d.panel.style.top = (b.bottom - t.top + 8) + "px";
      }
      d.panel.classList.toggle("open", open); d.btn.setAttribute("aria-expanded", open);
    };
    drops.forEach(d => {
      const isOpen = () => d.panel.classList.contains("open");
      d.btn.addEventListener("click", e => { e.stopPropagation(); set(d, !isOpen() || Date.now() - d.at < 500); });
      // On a phone or tablet the first tap on the name unfolds the menu instead of leaving the page
      d.link.addEventListener("click", e => { if (!hover && !isOpen()) { e.preventDefault(); e.stopPropagation(); set(d, true); } });
      if (hover) [d.link, d.btn, d.panel].forEach(n => n.addEventListener("mouseenter", () => { if (!isOpen()) d.at = Date.now(); set(d, true); }));
    });
    if (hover) el.querySelectorAll(".navlinks a").forEach(a => { if (!drops.some(d => d.link === a)) a.addEventListener("mouseenter", () => drops.forEach(d => set(d, false))); });
    document.addEventListener("click", e => drops.forEach(d => { if (!d.panel.contains(e.target) && !d.link.contains(e.target)) set(d, false); }));
    document.addEventListener("keydown", e => { if (e.key === "Escape") drops.forEach(d => set(d, false)); });
    if (links) links.addEventListener("scroll", () => drops.forEach(d => set(d, false)), { passive: true });
    if (hover) bar.addEventListener("mouseleave", () => drops.forEach(d => set(d, false)));
    // Pages can mark which item is current (the candidates page does, for Viability Market)
    window.setNavSub = id => el.querySelectorAll(".dd-panel a[data-id]").forEach(a => a.classList.toggle("on", a.dataset.id === id));
  });

  // The menu opens on hover with a mouse, and on tap or Enter everywhere else
  const menu = document.getElementById("siteMenu");
  if (menu) {
    const btn = menu.querySelector(".menu-btn");
    const set = open => { menu.classList.toggle("open", open); btn.setAttribute("aria-expanded", open); };
    btn.addEventListener("click", e => { e.stopPropagation(); set(!menu.classList.contains("open")); });
    document.addEventListener("click", e => { if (!menu.contains(e.target)) set(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") { set(false); } });
    menu.addEventListener("mouseenter", () => matchMedia("(hover: hover)").matches && btn.setAttribute("aria-expanded", "true"));
    menu.addEventListener("mouseleave", () => { if (!menu.classList.contains("open")) btn.setAttribute("aria-expanded", "false"); });
  }

  const themeBtn = document.getElementById("themeBtn");
  const paintBtn = () => {
    if (!themeBtn) return;
    const dark = document.documentElement.dataset.theme !== "light";
    themeBtn.innerHTML = dark ? SUN : MOON;
    themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    themeBtn.title = dark ? "Light mode" : "Dark mode";
  };
  paintBtn();
  document.addEventListener("themechange", paintBtn);
  if (themeBtn) themeBtn.addEventListener("click", () => {
    window.setTheme(document.documentElement.dataset.theme === "light" ? "dark" : "light");
    paintBtn();
  });

  /* ---------- Site name above the title, "Last updated" below ---------- */
  function updatedText(iso){
    const d = new Date(iso + "T12:00:00Z"), n = d.getUTCDate(), th = n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th";
    return `Last updated on ${d.toLocaleDateString("en-US", { month: "long", timeZone: "UTC" })} ${n}${th}, ${d.getUTCFullYear()}`;
  }
  window.setUpdated = iso => document.querySelectorAll("p.updated").forEach(p => { if (!iso) { p.hidden = true; return; } p.textContent = updatedText(iso); p.hidden = false; });
  document.querySelectorAll("[data-head]").forEach(el => {
    el.insertAdjacentHTML("afterbegin", `<a class="site-name" href="${page(root, "")}">${S.name}</a>`);
    if (el.hasAttribute("data-noupd")) return;   // reference pages (Methodology, In the News, Privacy Policy) carry no date
    const iso = el.dataset.updated, upd = `<p class="updated"${iso ? "" : " hidden"}>${iso ? updatedText(iso) : ""}</p>`, before = el.querySelector(".jump, .mode-tabs, .ctas, .seg");
    before ? before.insertAdjacentHTML("beforebegin", upd) : el.insertAdjacentHTML("beforeend", upd);
  });

  /* ---------- Tab icon: the three rings ---------- */
  {
    let ic = document.querySelector('link[rel="icon"]');
    if (!ic || window.STANDALONE_LINKS) {     // the all-in-one file carries it inside
      if (!ic) { ic = document.createElement("link"); ic.rel = "icon"; ic.type = "image/svg+xml"; document.head.appendChild(ic); }
      ic.href = "data:image/svg+xml," + encodeURIComponent(FAVICON);
    }
  }

  /* ---------- Privacy notice: a panel along the bottom on the first visit ---------- */
  // Visitors in the EEA, the UK and Switzerland get the European version, which asks for consent.
  // Once the AdSense code (with Google's certified consent message) is on the page, Google's message
  // takes over for them and this one steps aside, so nobody sees two banners.
  const EU_TZ = /^(Europe\/|Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe)|Arctic\/Longyearbyen)/;
  let inEurope = false; try { inEurope = EU_TZ.test(Intl.DateTimeFormat().resolvedOptions().timeZone || ""); } catch (e) {}
  // Only Google's own consent message counts (it loads from fundingchoicesmessages once it's published in AdSense);
  // the ad code alone isn't a consent message, so until then the site's own notice still shows in Europe.
  const googleCMP = () => !!(window.googlefc || document.querySelector('script[src*="fundingchoicesmessages"]'));
  window.UTC_EU = inEurope;
  (() => {
    let seen = !!window.UTC_CONSENTED || window.UTC_MACHINE_VIEW;
    try { seen = seen || localStorage.getItem("utc-consent") === "1" || (inEurope && localStorage.getItem("utc-consent-eu")); } catch (e) {}
    if (seen || (inEurope && googleCMP())) return;
    const box = document.createElement("div");
    box.className = "consent"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Privacy notice"); box.setAttribute("data-noshot", "");
    box.innerHTML = inEurope ? `<div class="wrap consent-in">
      <div class="consent-text"><p>Unlock The Count asks visitors in the European Economic Area, the United Kingdom and Switzerland for consent before cookies and similar tools are used. The <a href="${page(root, "privacy/")}#europe">Privacy Policy</a> explains what is stored and why.</p>
        <p>With consent, these tools are used to provide the services, measure visits, and show ads, including personalized ads from Google and its partners. Consent can be changed or withdrawn at any time under Privacy and Cookie Settings at the bottom of every page.</p></div>
      <div class="consent-btns"><button type="button" class="btn-gold" id="consentOk" data-eu="yes">Consent</button><button type="button" class="btn-line" id="consentNo" data-eu="no">Do Not Consent</button><a class="btn-line" href="${page(root, "privacy/")}#europe">View Privacy Options</a></div>
    </div>` : `<div class="wrap consent-in">
      <div class="consent-text"><p>By continuing, you acknowledge the <a href="${page(root, "privacy/")}">Privacy Policy</a> applies, including your current data.</p>
        <p>This site will also use tools to provide the services, personalize your experience, and for analytics, marketing, and advertising.</p></div>
      <div class="consent-btns"><button type="button" class="btn-gold" id="consentOk">Continue</button><a class="btn-line" href="${page(root, "privacy/")}">View Privacy Options</a></div>
    </div>`;
    const show = () => { document.body.appendChild(box); requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add("on"))); };
    // On the home page it waits for the opening animation to finish, then half a second more
    if (document.getElementById("intro") && !window.UTC_INTRO_DONE) addEventListener("utc-intro-end", () => setTimeout(show, 500), { once: true });
    else show();
    box.querySelectorAll("#consentOk, #consentNo").forEach(b => b.addEventListener("click", () => {
      try { if (inEurope) localStorage.setItem("utc-consent-eu", b.dataset.eu); else localStorage.setItem("utc-consent", "1"); } catch (e) {}
      if (window.parent !== window) try { window.parent.postMessage({ ktr: "consent" }, "*"); } catch (e) {}
      box.classList.remove("on"); setTimeout(() => box.remove(), 350);
    }));
    window.addEventListener("message", e => { if ((e.data || {}).ktr === "consent") box.remove(); });
  })();

  /* ---------- Footer ---------- */
  document.querySelectorAll("[data-footer]").forEach(el => {
    el.innerHTML = `
      <div class="wrap">
        <div class="foot-brand">${S.brandHTML}</div>
        <p class="fnote">${S.descriptor}</p>
        <a class="kofi" href="${S.kofi}" target="_blank" rel="noopener" data-noshot>${CUP} Support on Ko-fi</a>
        <p class="src">${S.sources}<br>${S.nav.flatMap(n => [n, ...(n.children || []).filter(k => k.href !== n.href)]).map(n => `<a href="${pageH(root, n.href)}">${n.label}</a>`).join(" &nbsp;·&nbsp; ")}<br>${S.menu.map(m => `<a href="${page(root, m.href)}">${m.label}</a>`).join(" &nbsp;·&nbsp; ")}<br><a href="${page(root, "privacy/")}#europe" class="cookie-set">Privacy and Cookie Settings</a> &nbsp;·&nbsp; <span style="white-space:nowrap">Created by ${S.creator}</span></p>
      </div>`;
  });

  // Privacy and Cookie Settings: reopens Google's consent message once it's on the site; otherwise
  // European visitors get this site's notice back, and everyone else goes to the Privacy Policy
  document.querySelectorAll("a.cookie-set").forEach(a => a.addEventListener("click", e => {
    if (window.googlefc && googlefc.showRevocationMessage) { e.preventDefault(); googlefc.showRevocationMessage(); return; }
    if (inEurope) { e.preventDefault(); try { localStorage.removeItem("utc-consent-eu"); } catch (x) {} location.reload(); }
  }));

  // In-page links marked data-page also work from file://
  document.querySelectorAll("a[data-page]").forEach(a => { a.href = page(a.dataset.root || root, a.dataset.page); });
  if (!document.title.includes(S.name)) document.title = S.name + " · " + document.title;

  /* ---------- Scroll reveal: sections fade up as they enter ---------- */
  const reveal = document.querySelectorAll("[data-reveal]");
  if ("IntersectionObserver" in window && reveal.length) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -8% 0px" });
    reveal.forEach(n => io.observe(n));
  } else reveal.forEach(n => n.classList.add("in"));

  /* ---------- Screenshot ---------- */
  document.body.insertAdjacentHTML("beforeend", `
    <div class="modal" id="shotModal" role="dialog" aria-modal="true" aria-label="Screenshot preview" data-noshot>
      <div class="modal-card">
        <div class="modal-top">
          <div><b>Screenshot ready</b><div class="hint">On a phone, press and hold the image to save it.</div></div>
          <div class="modal-actions"><a id="shotDownload" class="primary" href="#" download="unlockthecount.png">Download</a><button id="shotClose" type="button">Close</button></div>
        </div>
        <div class="modal-body"><img id="shotImg" alt="Screenshot of this page"></div>
      </div>
    </div>`);
  const modal = document.getElementById("shotModal");
  const alertShot = () => { const t = document.createElement("div"); t.className = "shot-toast"; t.setAttribute("data-noshot", ""); t.textContent = "The screenshot didn't work this time. Try again in a moment."; document.body.appendChild(t); setTimeout(() => t.remove(), 4000); };
  const close = () => modal.classList.remove("open");
  document.getElementById("shotClose").addEventListener("click", close);
  modal.addEventListener("click", e => { if (e.target === modal) close(); });
  const LIB = (() => { const t = document.querySelector('script[src*="assets/nav.js"]'); return t ? t.src.replace(/nav\.js.*$/, "vendor/modern-screenshot.js") : "https://cdn.jsdelivr.net/npm/modern-screenshot@4.6.6/dist/index.js"; })();
  const loadLib = () => window.modernScreenshot ? Promise.resolve() : new Promise((ok, fail) => {
    const s = document.createElement("script"); s.src = LIB; s.onload = ok; s.onerror = fail; document.head.appendChild(s);
  });
  const btn = document.getElementById("shotBtn");
  if (btn) btn.addEventListener("click", async () => {
    btn.disabled = true; btn.classList.add("busy");
    try {
      await loadLib();
      // What's on screen right now, at the page's width, without the top bar or this button
      const w = document.documentElement.clientWidth, h = window.innerHeight, y = window.scrollY;
      const url = await modernScreenshot.domToPng(document.body, {
        width: w, height: h, scale: Math.min(2, window.devicePixelRatio || 1),
        backgroundColor: getComputedStyle(document.body).backgroundColor,
        style: { transform: `translateY(${-y}px)`, margin: "0" },
        filter: n => !(n.hasAttribute && n.hasAttribute("data-noshot"))
      });
      document.getElementById("shotImg").src = url;
      document.getElementById("shotDownload").href = url;
      modal.classList.add("open");
    } catch (e) {
      console.warn("Screenshot failed", e);
      alertShot();
    } finally { btn.disabled = false; btn.classList.remove("busy"); }
  });
})();
