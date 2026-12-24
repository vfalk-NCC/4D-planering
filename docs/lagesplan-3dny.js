/* Nytt utseende för 3D-editorn (prefix l3ny). Ett eget lager ovanpå den vanliga editorn: inga funktioner, knappar eller menyer ändras.
   1. Färger, hörn och skuggor i alla stilmallar räknas om (blått → violett, mindre hörn, inga skuggor på fasta paneler) – även i mallar som läggs till senare.
   2. lagesplan-3dny.css lägger om skalet: tät verktygsrad med ikoner, flikar som ikonrad, statusrad på en rad.
   3. Avstängt från början, utom i den lokala versionen. Slås av och på i Layout-menyn, eller med ?ui=ny / ?ui=gammal i adressen. Gamla utseendet kommer tillbaka exakt som det var. */
const L3NY_KEY = "4dplan-nytt-utseende";
const l3ny = { on: false, orig: new Map() };
const l3nyHsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const x = Math.max(r, g, b), n = Math.min(r, g, b), l = (x + n) / 2, d = x - n; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let h = x === r ? ((g - b) / d) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; return [h < 0 ? h + 360 : h, s, l]; };
const l3nyRgb = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
/* En blå färg blir motsvarande violett; gråblå text- och linjefärger rörs inte. */
function l3nyFarg(r, g, b) { const [h, s, l] = l3nyHsl(r, g, b); if (h < 203 || h > 240 || s < .47 || l < .2) return null; return l3nyRgb(267, s * .54, l > .8 ? l : l - .08); }
/* Samma bokstäver överallt: få storlekar (11, 12, 13, 15, 18, 22), två tjocklekar, inga versaler, ett typsnitt. Skyltar och siffror ute i modellen rörs inte. */
const L3NY_ORORD = /cube|triad|#v3Labels|v3-lbl|v3Bubbles|v3-bub|v3-tl|grid-?lab|leaflet|print/i;
const l3nyStl = n => (n < 6 ? n : n < 11.75 ? 11 : n < 12.75 ? 12 : n < 14.5 ? 13 : n < 16.5 ? 15 : n < 20 ? 18 : n < 26 ? 22 : n);
function l3nyText(v, sel = "") {
  if (L3NY_ORORD.test(sel)) return v;
  return v.replace(/font-size:\s*([\d.]+)px/g, (x, n) => `font-size:${l3nyStl(+n)}px`).replace(/(font:[^;]*?)([\d.]+)px/g, (x, a, n) => `${a}${l3nyStl(+n)}px`)
    .replace(/font-weight:\s*(6[1-9]\d|[789]\d\d|bold)/g, "font-weight:600").replace(/(font:\s*(?:italic\s*)?)(6[1-9]\d|[789]\d\d|bold)\b/g, "$1600")
    .replace(/text-transform:\s*uppercase/g, "text-transform:none").replace(/letter-spacing:\s*[^;!}]+/g, "letter-spacing:0");
}
/* Stil som står direkt på ett element (många paneler byggs så) får samma storlekar, hörn och färger. */
const l3nyOrig = new WeakMap();
function l3nyRad(el) {
  if (!el.getAttribute || el.closest("svg, #v3Labels, #v3Bubbles, #v3Cube, .v3-triad")) return; const o = el.getAttribute("style"); if (!o || !/font|radius|gradient|uppercase|#[0-9a-f]{6}|shadow/i.test(o) || el.dataset.nyst === o) return;
  let n = l3nyText(o).replace(/font-family:[^;]*;?/g, "").replace(/border-radius:\s*([\d.]+)px/g, (x, r) => (+r > 4 && +r < 40 ? "border-radius:4px" : x));
  if (!/^(I|INPUT)$/.test(el.tagName) && !el.matches("[class*=chip], .v3-bgsw button, .v3-pl-bar, .v3-pl-card, [data-plk]")) n = n.replace(/#([0-9a-f]{6})\b/gi, (m, x) => { const q = parseInt(x, 16), c = l3nyFarg(q >> 16, q >> 8 & 255, q & 255); return c ? "#" + c.map(z => z.toString(16).padStart(2, "0")).join("") : m; });
  if (n !== o) { if (!l3nyOrig.has(el)) l3nyOrig.set(el, o); el.setAttribute("style", n); } el.dataset.nyst = el.getAttribute("style");
}
/* Tecken som är bilder (📐 ⏺ ➕ …) blir ikoner i samma linjestil som resten. */
const L3NY_TKN = { "➕": "plus", "📐": "setsquare", "⛶": "maximize", "⬆": "upload", "⬇": "download", "🧱": "bricks", "⏮": "skipback", "⏭": "skipfwd", "⏸": "pause", "▶": "play", "⏺": "record", "🎬": "film", "⚙": "settings", "🔒": "lock", "🔓": "unlock", "⛏": "tool", "💾": "save", "📄": "file", "🎥": "film", "💬": "message", "★": "star", "☁": "cloud", "⚓": "", "◎": "target", "⌖": "target", "⟳": "refresh", "✎": "pencil", "■": "stop", "🔷": "cube", "🟧": "zones", "🗂": "folder", "📁": "folder", "🛰": "image", "📷": "camera", "🚚": "truck", "🚛": "truck", "🏋": "hook", "🪝": "hook", "⚠": "alert" };
const L3NY_SVG = { cloud: '<path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.5 4.5 0 0 0 7 18z"/>', skipback: '<path d="M19 5v14L8 12z"/><path d="M5 5v14"/>', skipfwd: '<path d="M5 5v14l11-7z"/><path d="M19 5v14"/>', pause: '<path d="M8 5v14M16 5v14"/>', record: '<circle cx="12" cy="12" r="6" fill="currentColor"/>', stop: '<rect x="6" y="6" width="12" height="12"/>', plus: '<path d="M12 5v14M5 12h14"/>', play: '<path d="M7 4.5v15l12-7.5z"/>', maximize: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>' };
const l3nyIkon = n => (typeof uiIcon === "function" && uiIcon(n)) || (L3NY_SVG[n] ? `<svg class="ui-ic" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${L3NY_SVG[n]}</svg>` : "");
const L3NY_TRE = new RegExp("^(\\s*)(" + Object.keys(L3NY_TKN).filter(k => L3NY_TKN[k]).join("|") + ")\\uFE0F?\\s*", "u");
function l3nyTecken(rot) {
  const w = document.createTreeWalker(rot, NodeFilter.SHOW_TEXT), L = []; while (w.nextNode()) if (L3NY_TRE.test(w.currentNode.nodeValue)) L.push(w.currentNode);
  L.forEach(t => { const e = t.parentElement; if (!e || e.closest("svg, option, textarea, .v3-lr, #v3Labels, #v3Bubbles")) return; const m = L3NY_TRE.exec(t.nodeValue), ik = l3nyIkon(L3NY_TKN[m[2]]); if (!ik) return; const s = document.createElement("span"); s.className = "ny-ik"; s.innerHTML = ik; t.nodeValue = t.nodeValue.slice(m[0].length); e.insertBefore(s, t); });
}
/* Snabbknapparna i egenskapspanelen: alltid en ikon, även där originalet har ett tecken. */
const L3NY_AKT = { v3BsFormFit: "layers", v3BsForm: "box", v3BsEdit: "pencil" };
function l3nyAkt(b) { if (b.querySelector(":scope > svg")) return; const k = b.querySelector(":scope > .ny-ik > svg"), ik = L3NY_AKT[b.id] && l3nyIkon(L3NY_AKT[b.id]); const t = document.createElement("span"); t.innerHTML = k ? k.outerHTML : ik || l3nyIkon("tool") || ""; const s = t.firstElementChild; if (!s) return; const txt = b.textContent.trim(); if (!b.title && txt) b.title = txt; s.classList.add("ny-akt"); b.prepend(s); b.querySelectorAll(":scope > .ny-ik").forEach(e => e.remove()); [...b.childNodes].forEach(n => { if (n.nodeType === 3 && n.nodeValue.trim()) { const e = document.createElement("span"); e.textContent = n.nodeValue; n.replaceWith(e); } }); }
/* Några texter i originalet är versaler eller kolliderar med ikonspråket. */
const L3NY_ORD = [["LAGER I MODELL & RITNING", "Lager i modell & ritning"], ["2D-MODELLER", "2D-modeller"], ["PUNKTMOLN", "Punktmoln"], ["BAKGRUNDSKARTA", "Bakgrundskarta"], ["Ritningar (RITNINGAR)", "Ritningar"], ["RITNINGAR", "Ritningar"], ["med ⚓-knappen", "med Bergförankring från PDF"], ["en fri bubbla med ➕", "en egen bubbla"], ["EXPERIMENTELL", "Experimentell"], ["💡 ", ""], ["🟢 ", ""], ["🔴 ", ""], ["🟡 ", ""]];
function l3nyOrd(r) { const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; for (const [a, b] of L3NY_ORD) if (n.nodeValue.includes(a)) n.nodeValue = n.nodeValue.replace(a, b); } }
let l3nyOb = null;
function l3nyVakt(pa) {
  document.body.classList.toggle("ny-ui", pa); if (!pa) { if (l3nyOb) l3nyOb.disconnect(); l3nyOb = null; document.querySelectorAll("[data-nyst]").forEach(e => { if (l3nyOrig.has(e) && e.getAttribute("style") === e.dataset.nyst) e.setAttribute("style", l3nyOrig.get(e)); l3nyOrig.delete(e); delete e.dataset.nyst; }); return; } if (l3nyOb) return;
  const ta = r => { if (r.nodeType !== 1 || r.closest("svg, canvas, #v3Labels, #v3Bubbles")) return; l3nyRad(r); r.querySelectorAll("[style]").forEach(l3nyRad); r.querySelectorAll(".v3-mn-it").forEach(b => { const e = b.querySelector(".v3-mn-tx em"); if (e && e.textContent && !b.title) b.title = e.textContent; }); l3nyOrd(r); l3nyTecken(r); r.querySelectorAll(".v3-acts .v3-act").forEach(l3nyAkt); }; ta(document.body);
  l3nyOb = new MutationObserver(M => { M.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) ta(n); else if (n.nodeType === 3 && L3NY_TRE.test(n.nodeValue) && n.parentElement) l3nyTecken(n.parentElement); })); }); l3nyOb.observe(document.body, { childList: true, subtree: true });
}
function l3nyCss(t) {
  t = t.replace(/#([0-9a-f]{6})\b/gi, (m, x) => { const n = parseInt(x, 16), c = l3nyFarg(n >> 16, n >> 8 & 255, n & 255); return c ? "#" + c.map(v => v.toString(16).padStart(2, "0")).join("") : m; })
    .replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?=[,)])/g, (m, r, g, b) => { const c = l3nyFarg(+r, +g, +b); return c ? m.slice(0, m.indexOf("(") + 1) + c.join(",") : m; });
  return t.replace(/([^{}]*)\{([^{}]*)\}/g, (m, sel, body) => {
    if (/@font-face|^\s*(from|to|[\d.]+%)/.test(sel)) return m;
    body = l3nyText(body, sel); m = sel + "{" + body + "}";
    if (!/v3|#view3d|ui-dlg|\.pm-|#pm|\.fe-|\.rn-|\.sh-|\.an-|\.pp-|\.bub|\.sb-/.test(sel)) return m;
    const flyter = /pop|ctx|menu|modal|dlg|sheet|toast|tip|-m\b|radial|help/i.test(sel);
    body = body.replace(/border-radius:([^;]*)/g, (x, v) => "border-radius:" + v.replace(/(\d+(?:\.\d+)?)px/g, (y, n) => +n > 4 && +n < 40 ? (flyter && +n > 9 ? "6px" : "4px") : y))
      .replace(/(^|[;\s])((?:-webkit-)?backdrop-filter):[^;]*;?/g, "$1")
      .replace(/box-shadow:([^;]*)/g, (x, v) => { const imp = /!important/.test(v) ? " !important" : ""; if (/inset/.test(v) || /^\s*none/.test(v)) return x; const px = [...v.matchAll(/(\d+(?:\.\d+)?)(?:px)?/g)].length; return /var\(|\d{2,}px/.test(v) && px ? "box-shadow:" + (flyter ? "0 4px 16px rgba(30,22,50,.16)" : "none") + imp : x; })
      .replace(/linear-gradient\(135deg,\s*(var\([^()]*\)|#[0-9a-f]+)[^();]*(?:\([^()]*\)[^();]*)*\)/gi, "$1");
    if (/:hover|:active/.test(sel)) body = body.replace(/transform:\s*(?:translateY|scale)\([^;]*/g, "transform:none");
    return sel + "{" + body + "}";
  });
}
function l3nyMall(el) {
  if (el.tagName !== "STYLE" || el.dataset.ny || !el.textContent) return;
  const o = el.textContent, n = l3nyCss(o); el.dataset.ny = "1"; if (n !== o) { l3ny.orig.set(el, o); el.textContent = n; }
}
function l3nyMallar(pa) {
  if (pa) document.querySelectorAll("style").forEach(l3nyMall);
  else { l3ny.orig.forEach((o, el) => { el.textContent = o; }); l3ny.orig.clear(); document.querySelectorAll("style[data-ny]").forEach(e => { delete e.dataset.ny; }); }
}
/* Ikonknappar i panelerna behåller sitt namn som tips. */
function l3nyTips(e) { if (!l3ny.on || !e.target.closest) return; const b = e.target.closest("#view3d .v3-act, #view3d .v3-foot > .v3-bridge, #view3d .v3-ft-t"); if (!b) return; const n = b.textContent.trim(); if (n && !b.getAttribute("aria-label")) b.setAttribute("aria-label", n); if (n && !b.title && !b.dataset.tip) b.title = n; }
document.addEventListener("pointerover", l3nyTips, true);
/* Det lilla som behöver egna knappar: tidslinjen fälls in när det inte finns någon tidplan. */
function l3nyTid(vis) { const b = document.getElementById("view3d"); if (!b) return; b.classList.toggle("ny-tid", vis); const k = document.getElementById("v3NyTid"); if (k) { k.classList.toggle("on", vis); k.setAttribute("aria-pressed", vis); } if (typeof l3 !== "undefined" && l3) window.dispatchEvent(new Event("resize")); }
/* Stor skärm: verktygen läggs i en egen list över modellen och sökfältet i mitten av toppraden. Knapparna är samma element, och de läggs tillbaka på sin plats i gamla utseendet. */
function l3nyList(box) {
  const bar = box.querySelector(".v3-bar"), vill = l3ny.on && innerWidth > 900; if (!bar || !!l3ny.flytt === vill) return;
  if (vill) {
    const list = document.createElement("div"), titel = document.createElement("span"); list.id = "v3NyList"; titel.id = "v3NyTitel"; titel.textContent = "3D-editor"; l3ny.flytt = [];
    const seg = bar.querySelector('[data-v3tool="select"]'), dd = id => { const b = document.getElementById(id); return b && b.closest(".v3-dd"); };
    [seg && seg.closest(".v3-seg"), dd("v3EditBtn"), dd("v3MnAn"), dd("v3Mn4d")].forEach(el => { if (!el || el.closest("#v3NyList")) return; const m = document.createComment("ny"); el.before(m); l3ny.flytt.push([el, m]); list.appendChild(el); }); setTimeout(l3nyMitt, 0);
    if (!l3ny.flytt.length) { l3ny.flytt = null; return; }
    bar.append(list); const c = bar.querySelector("#v3Close"); if (c) c.after(titel);
  } else { l3ny.flytt.forEach(([el, m]) => { m.replaceWith(el); }); l3ny.flytt = null; ["v3NyList", "v3NyTitel"].forEach(i => { const e = document.getElementById(i); if (e) e.remove(); }); }
}
window.addEventListener("resize", () => { const b = document.getElementById("view3d"); if (b && b.querySelector("#v3MnMeas")) l3nyList(b); });
function l3nySkal() {
  const box = document.getElementById("view3d"); if (!box || !box.classList.contains("v3-nordic")) return false;
  box.classList.toggle("v3-ny", l3ny.on); l3nyVakt(l3ny.on); if (l3ny.on && innerWidth > 760 && l3Prefs().palW == null) { const P = document.getElementById("v3Pal"); if (P) P.style.width = P.style.flexBasis = "272px"; }
  if (box.querySelector("#v3MnMeas") || l3ny.flytt) l3nyList(box);
  const fot = box.querySelector(".v3-foot");
  if (l3ny.on) [["v3SpBtn", "map"], ["v3PvBtn", "layout"]].forEach(([i, n]) => { const b = document.getElementById(i); if (b && !b.querySelector("svg")) { const g = b.textContent; b.innerHTML = n === "map" ? uiIcon("map") : L3UI_ICO.layout; b.dataset.nyg = g; } });
  else box.querySelectorAll("[data-nyg]").forEach(b => { b.textContent = b.dataset.nyg; delete b.dataset.nyg; });
  if (l3ny.on && fot && !document.getElementById("v3NyTid")) {
    const k = document.createElement("button"); k.type = "button"; k.id = "v3NyTid"; k.className = "v3-bridge"; k.title = "Tidslinje: visa eller göm datum och reglage"; k.setAttribute("aria-label", "Tidslinje"); k.innerHTML = uiIcon("calendar") + "<span>Tidslinje</span>";
    k.onclick = () => { l3ny.valt = true; l3nyTid(!box.classList.contains("ny-tid")); }; const f = fot.querySelector("#v3StatusMore"); f ? f.after(k) : fot.prepend(k);
  }
  if (l3ny.on && !l3ny.valt) l3nyTid(typeof items !== "undefined" && items.length > 0);
  if (l3ny.on && typeof l3Prefs === "function" && !l3Prefs().bgColor && typeof l3SetPref === "function") { l3SetPref("bgColor", "#c9def2"); l3SetPref("bgColor2", "#f4f8fc"); l3SetPref("bgGrad", true); l3SetPref("nyBg", true); try { l3ApplyBg(); } catch (e) { /* scenen är inte klar */ } }
  if (!l3ny.on && typeof l3Prefs === "function" && l3Prefs().nyBg) { ["bgColor", "bgColor2", "bgGrad", "nyBg"].forEach(n => l3SetPref(n, undefined)); try { l3ApplyBg(); } catch (e) { /* scenen är inte klar */ } }
  return true;
}
function l3nySet(pa, spara) {
  l3ny.on = !!pa; if (spara) { try { localStorage.setItem(L3NY_KEY, pa ? "1" : "0"); } catch (e) { /* privat läge */ } }
  document.documentElement.classList.toggle("ny-ui", l3ny.on); l3nyMallar(l3ny.on); l3nySkal(); window.dispatchEvent(new Event("resize"));
}
(function l3nyStart() {
  const q = new URLSearchParams(location.search).get("ui"); let v = null; try { v = localStorage.getItem(L3NY_KEY); } catch (e) { /* privat läge */ }
  l3ny.on = q ? q !== "gammal" : v != null ? v === "1" : document.documentElement.dataset.ui === "ny";   // utan eget val gäller sidans standard (data-ui="ny" i den lokala versionen)
  l3nySet(l3ny.on, !!q);
  new MutationObserver(ms => { if (!l3ny.on) return; for (const m of ms) for (const n of m.addedNodes) if (n.tagName === "STYLE") l3nyMall(n); }).observe(document.documentElement, { childList: true, subtree: true });
  const t = setInterval(() => { if (l3nySkal()) { clearInterval(t); setTimeout(l3nySkal, 1500); } }, 200);
  const val = () => { const p = document.getElementById("v3UiPop"); if (!p || p.classList.contains("hidden") || p.querySelector("#v3NyVal")) return; const k = document.createElement("button"); k.type = "button"; k.id = "v3NyVal"; k.innerHTML = uiIcon("palette") + `<span>${l3ny.on ? "Byt till gamla utseendet" : "Byt till nya utseendet"}</span>`; k.onclick = () => { l3HideMenus(); l3nySet(!l3ny.on, true); }; p.append(k); };
  window.addEventListener("click", e => { if (e.target.closest && e.target.closest("#v3UiLayBtn")) [0, 60, 250].forEach(t => setTimeout(val, t)); }, true);   // i fångstfasen: knappen stoppar själv klicket
})();

/* Verktygsraden ligger mitt över 3D-vyn, även när planvyn eller sidomenyerna tar plats. 3D-vyn skapas först när den öppnas. */
function l3nyMitt() {
  const l = document.getElementById("v3NyList"), cv = document.getElementById("v3Canvas"); if (!l || !cv) return;
  if (l3ny.mittCv !== cv && typeof ResizeObserver !== "undefined") { if (l3ny.mittRo) l3ny.mittRo.disconnect(); l3ny.mittCv = cv; l3ny.mittRo = new ResizeObserver(l3nyMitt); l3ny.mittRo.observe(cv); l3ny.mittRo.observe(l); }
  const r = cv.getBoundingClientRect(), h = l.offsetWidth / 2 + 6; if (r.width) l.style.setProperty("--ny-mitt", Math.round(Math.max(r.left + h, Math.min(r.right - h, r.left + r.width / 2))) + "px");
}
