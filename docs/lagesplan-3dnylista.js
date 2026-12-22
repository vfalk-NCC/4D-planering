/* Samma verktyg i alla menyer (nya utseendet): Fäll ihop allt, A–Ö och filtersök.
   – Rubrikraden i varje panel har samma knappar på samma plats: [A–Ö] [fäll ihop/ut allt].
   – A–Ö sorterar raderna inom varje avsnitt (avsnitten själva står kvar där de brukar). Valet sparas per meny. Av = menyns egen ordning.
   – Filtret ligger direkt under rubriken och stannar kvar när man rullar. Finns redan ett sökfält används det; annars läggs ett till när menyn har många rader.
   Prefix l3nv. */
const L3NV_FLIK = { layers: "#v3PalLayers", props: "#v3PalProps", groups: "#v3PalGroups", add: "#v3PalAdd", plan: "#v3PalPlan" };
/* rad = en rad som får byta plats bland sina syskon; det som hör till raden (utfällt innehåll) följer med. */
const L3NV_RAD = {
  layers: ".v3-lr, .v3-kc-list > *", props: ".v3-pp-k, .v3-pp-v", groups: ".v3-gr, .v3-grp", add: ".v3-lv-t, .v3-lv-sec", plan: ".v3-n4-a",
  hoger: ".v3-pt tr"
};
const l3nv = { nr: new WeakMap(), haller: false, q: "" };
const l3nvSort = k => !!((l3Prefs().nySort || {})[k]);
const l3nvNamn = e => { const n = e.querySelector(".v3-lr-n, .v3-ly-n, .v3-n4-t b, .v3-n4-n, td, b, span"); return ((n || e).textContent || "").replace(/^[^\p{L}\p{N}]+/u, "").trim(); };
const L3NV_JFR = new Intl.Collator("sv", { numeric: true, sensitivity: "base" });
function l3nvOrdna(rot, sel, az) {
  const foraldrar = new Set([...rot.querySelectorAll(sel)].map(e => e.parentElement));
  foraldrar.forEach(P => {
    // Sammanhängande följder: rubriker och knappar mellan raderna står kvar på sin plats.
    const barn = [...P.children], foljder = []; let f = null;
    barn.forEach(b => {
      if (b.matches(sel)) { if (!f) { f = []; foljder.push(f); } f.push([b]); }
      else if (f && !b.matches("section, button, input, .v3-lg, .v3-n4-g, .v3-lv-h, .v3-pal-hint, .v3-wide")) f[f.length - 1].push(b); else f = null;
    });
    foljder.forEach(F => {
      if (F.length < 2) return;
      if (F.some(u => !l3nv.nr.has(u[0]))) { if (F.every(u => !l3nv.nr.has(u[0])) || !az) F.forEach((u, i) => l3nv.nr.set(u[0], i)); else F.forEach((u, i) => { if (!l3nv.nr.has(u[0])) l3nv.nr.set(u[0], i); }); }
      const S = F.slice().sort(az ? (a, b) => L3NV_JFR.compare(l3nvNamn(a[0]), l3nvNamn(b[0])) : (a, b) => l3nv.nr.get(a[0]) - l3nv.nr.get(b[0]));
      if (S.every((u, i) => u === F[i])) return;
      const sista = F[F.length - 1], efter = sista[sista.length - 1].nextSibling; S.forEach(u => u.forEach(n => P.insertBefore(n, efter)));
    });
  });
}
/* ---- Knapparna ---- */
const L3NV_AZ = '<svg class="ui-ic" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 16l3 3 3-3M7 19V5"/><path d="M14 11V7.5a2.2 2.2 0 0 1 4.4 0V11M14 9h4.4M14 14h4.5L14 19.5h4.5"/></svg>';
function l3nvKnapp(k) {
  const b = document.createElement("button"); b.type = "button"; b.className = "v3-nv-az"; b.dataset.nv = k; b.innerHTML = L3NV_AZ;
  b.onclick = e => { e.stopPropagation(); const p = { ...(l3Prefs().nySort || {}) }, pa = !l3nvSort(k); if (pa) p[k] = 1; else delete p[k]; l3SetPref("nySort", p); l3nvKor(); l3Status(pa ? "Sorterat A–Ö." : "Menyns egen ordning."); };
  ["pointerdown", "dblclick"].forEach(t => b.addEventListener(t, e => e.stopPropagation())); return b;
}
function l3nvStall(b, pa) { if (b.classList.contains("on") !== pa) b.classList.toggle("on", pa); const t = pa ? "Sorterat A–Ö – tryck för menyns egen ordning" : "Sortera A–Ö"; if (b.title !== t) { b.title = t; b.setAttribute("aria-label", t); b.setAttribute("aria-pressed", String(pa)); } }
function l3nvFlik() { return Object.keys(L3NV_FLIK).find(k => { const e = document.querySelector(L3NV_FLIK[k]); return e && !e.classList.contains("hidden") && e.getClientRects().length; }) || ""; }
/* ---- Filter där det saknas (t.ex. Grupper): döljer rader som inte matchar ---- */
function l3nvFilter(rot, sel) {
  const rader = [...rot.querySelectorAll(sel)], egen = rot.querySelector(".v3-nv-q"), annat = rot.querySelector('input[type="search"]:not(.v3-nv-q)');
  if (annat || rader.length < 8) { if (egen && !egen.value) egen.remove(); if (annat) return; }
  let q = egen; if (!q) { if (rader.length < 8) return; q = document.createElement("input"); q.type = "search"; q.className = "v3-pp-q v3-nv-q"; q.placeholder = "Filtrera…"; q.oninput = () => l3nvFilter(rot, sel); rot.prepend(q); }
  const t = q.value.trim().toLowerCase(); rader.forEach(r => { const d = !!t && !r.textContent.toLowerCase().includes(t); if (r.hidden !== d) r.hidden = d; });
}
function l3nvKor() {
  if (l3nv.haller || typeof l3ny === "undefined" || !document.getElementById("view3d")) return;
  if (!l3ny.on) { document.querySelectorAll(".v3-nv-az, .v3-nv-q").forEach(e => e.remove()); return; }
  l3nv.haller = true;
  try {
    const pal = document.getElementById("v3Pal"), k = l3nvFlik();
    if (pal && k && innerWidth > 700) {
      const rot = document.querySelector(L3NV_FLIK[k]); let b = pal.querySelector(":scope > .v3-nv-az"); if (!b || b.dataset.nv !== k) { if (b) b.remove(); b = l3nvKnapp(k); pal.prepend(b); }
      const n = rot.querySelectorAll(L3NV_RAD[k]).length; b.hidden = n < 2; l3nvStall(b, l3nvSort(k)); l3nvOrdna(rot, L3NV_RAD[k], l3nvSort(k)); if (k === "groups") l3nvFilter(rot, L3NV_RAD[k]);
    }
    const S = document.getElementById("v3Side");
    if (S && !S.classList.contains("hidden")) {
      const h = S.querySelector(".v3-side-h"), n = S.querySelectorAll(L3NV_RAD.hoger).length; let b = h && h.querySelector(".v3-nv-az");
      if (h && n > 3) { if (!b) { b = l3nvKnapp("hoger"); const x = h.querySelector(".v3-x"); h.insertBefore(b, x || null); } l3nvStall(b, l3nvSort("hoger")); l3nvOrdna(S, L3NV_RAD.hoger, l3nvSort("hoger")); } else if (b) b.remove();
    }
  } catch (e) { console.warn("Menyverktygen", e); } finally { l3nv.haller = false; }
}
let l3nvT = 0, l3nvS = 0;
/* Fäll ihop-knappen ritas av lagesplan-collapse.js, som väntar på lugn och ro i sidan. Här hjälper vi till så att den alltid kommer fram direkt. */
function l3nvFall() { if (l3nvS || typeof lclScan !== "function") return; l3nvS = setTimeout(() => { l3nvS = 0; const P = document.getElementById("v3Pal"); if (P && !P.querySelector(":scope > .cl-all") && lclCount(P) >= 3) lclScan(); }, 120); }
window.addEventListener("load", () => {
  l3nlOm("l3nySet", (f, a) => { const r = f(...a); l3nvKor(); return r; });
  const start = () => { const v = document.getElementById("view3d"); if (!v) return setTimeout(start, 500);
    const soon = () => { if (!l3nvT) l3nvT = requestAnimationFrame(() => { l3nvT = 0; l3nvKor(); ob.takeRecords(); if (l3ny.on) l3nvFall(); else l3nvKor(); }); }, ob = new MutationObserver(M => { if (M.some(m => m.target.nodeType === 1 && m.target.closest("#v3Pal, #v3Side"))) soon(); });
    ob.observe(v, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] }); soon(); };
  start();
});
