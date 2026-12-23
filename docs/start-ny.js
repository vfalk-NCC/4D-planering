/* Nytt utseende för 4D-planerings startsida (prefix st). Ett eget lager ovanpå sidan: alla knappar och funktioner är desamma, de har bara fått en plats var.
   – Slås av med ?ui=gammal och på med ?ui=ny (samma val som i lägesplanen och 3D-editorn, sparas i webbläsaren).
   – Sidhuvudet på en rad: ångra, gör om, lägesplan, hämta, inställningar och en meny med resten.
   – Hjälptexterna ligger bakom ett (i) vid rubriken. Biblioteket i Design är en lista med sök, grupper och A–Ö. */
const ST_KEY = "4dplan-nytt-utseende";
const stNy = (() => {
  const q = new URLSearchParams(location.search).get("ui"); let v = null; try { v = localStorage.getItem(ST_KEY); } catch (e) { /* privat läge */ }
  if (q) { try { localStorage.setItem(ST_KEY, q === "gammal" ? "0" : "1"); } catch (e) { /* privat läge */ } return q !== "gammal"; }
  return v != null ? v === "1" : document.documentElement.dataset.ui === "ny";
})();
const ST_IK = {
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>', redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h4"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', play: '<path d="M7 4.5v15l12-7.5z"/>', pause: '<path d="M8 5v14M16 5v14"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/>', plus: '<path d="M12 5v14M5 12h14"/>', fold: '<path d="m7 20 5-5 5 5M7 4l5 5 5-5"/>', filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  rotl: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/>',
};
const stIkon = n => `<svg class="st-ik" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="${n === "more" ? 3 : 1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ST_IK[n]}</svg>`;

/* Blått blir violett, hörn och skuggor stramas åt och bokstäverna får få storlekar – i alla stilmallar, även dem som läggs till senare. */
function stFarg(r, g, b) {
  const R = r / 255, G = g / 255, B = b / 255, x = Math.max(R, G, B), n = Math.min(R, G, B), l = (x + n) / 2, d = x - n; if (!d) return null;
  const s = d / (1 - Math.abs(2 * l - 1)); let h = 60 * (x === R ? ((G - B) / d) % 6 : x === G ? (B - R) / d + 2 : (R - G) / d + 4); if (h < 0) h += 360;
  if (h < 203 || h > 240 || s < .47 || l < .2) return null;
  const S = s * .54, L = l > .8 ? l : l - .08, a = S * Math.min(L, 1 - L), f = m => { const k = (m + 267 / 30) % 12; return Math.round(255 * (L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)];
}
const stPx = n => (n < 6 ? n : n < 11.75 ? 11 : n < 12.75 ? 12 : n < 14.5 ? 13 : 15);
const stText = v => v.replace(/rgb(a?)\((\d+), (\d+), (\d+)/g, (m, a, r, g, b) => { const c = stFarg(+r, +g, +b); return c ? `rgb${a}(${c.join(", ")}` : m; })
  .replace(/#([0-9a-f]{6})\b/gi, (m, x) => { const q = parseInt(x, 16), c = stFarg(q >> 16, q >> 8 & 255, q & 255); return c ? `rgb(${c.join(", ")})` : m; })
  .replace(/font-size: ([\d.]+)px/g, (m, n) => `font-size: ${stPx(+n)}px`).replace(/font-weight: (6[1-9]\d|[789]\d\d|bold)\b/g, "font-weight: 600").replace(/text-transform: uppercase/g, "text-transform: none").replace(/letter-spacing: [^;]+/g, "letter-spacing: 0")
  .replace(/border-radius: ([\d.]+)px;/g, (m, r) => `border-radius: ${Math.min(+r, 3)}px;`);
function stMall(ark) {
  if (!ark || ark.stKlar || (ark.href && /start-ny\.css/.test(ark.href))) return; let R; try { R = ark.cssRules; } catch (e) { return; } ark.stKlar = true;
  const ga = L => { for (const r of L) { if (r.style) { const o = r.style.cssText, n = stText(o); if (n !== o) r.style.cssText = n; } if (r.cssRules && r.cssRules.length) ga(r.cssRules); } }; ga(R);
}

/* Bildtecken först i en text tas bort, och ensamma tecken i en knapp blir linjeikoner. Det du själv har skrivit rörs aldrig. */
const ST_EGET = "input, textarea, select, svg, script, style, .item-name, .item-sub, .group-title, .sub-name, #commentsList, .comment-text, .dep-name, .tcvy-list, .couple-obj-name";
const ST_TKN = { "↶": "undo", "↷": "redo", "↻": "refresh", "✕": "x", "×": "x", "▶": "play", "⏸": "pause", "⋯": "more", "↺": "rotl" };
const ST_EMO = /^(\s*)(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{2604}\u{2607}-\u{26FF}\u{2705}\u{23E9}-\u{23F3}\u{2328}\u{21BB}\u{21BA}\u{21B6}\u{270E}\u{270F}\u{2702}\u{25B6}\u{FF0B}\u{229F}\u{229E}]\u{FE0F}?\s+)+/u;
function stTecken(rot) {
  const w = document.createTreeWalker(rot, NodeFilter.SHOW_TEXT), L = []; if (rot.nodeType === 3) L.push(rot); else while (w.nextNode()) L.push(w.currentNode);
  L.forEach(t => {
    const e = t.parentElement, v = t.nodeValue, s = v.trim(); if (!s || !e || e.closest(ST_EGET)) return;
    if (ST_TKN[s] && e.closest("button") && e.closest("button").textContent.trim() === s) { const k = document.createElement("span"); k.className = "st-tk"; k.innerHTML = stIkon(ST_TKN[s]); t.replaceWith(k); return; }
    if (/^\s*🔒/u.test(v)) { const k = document.createElement("span"); k.className = "st-tk st-las"; k.innerHTML = stIkon("lock"); t.before(k); t.nodeValue = v.replace(/^\s*🔒\uFE0F?/u, ""); return; }
    const n = v.replace(ST_EMO, "$1"); if (n !== v) t.nodeValue = n;
    else if (/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]\u{FE0F}?$/u.test(s) && !e.closest("button")) t.nodeValue = "";
  });
}

/* Raderna i listan: kort status med färgprick i stället för en fylld etikett. */
const ST_STATUS = { "Planerad men ej startad": "Planerad" };
function stRader() {
  document.querySelectorAll("#itemList .badge:not([data-st])").forEach(b => { const t = b.textContent.replace("▾", "").trim(); b.dataset.st = "1"; b.setAttribute("style", `${b.getAttribute("style") || ""};--sf:${b.style.backgroundColor}`); b.textContent = ST_STATUS[t] || t; });
  document.querySelectorAll("#itemList .group-select-all").forEach(b => { b.textContent = "Markera"; });
  document.querySelectorAll("#itemList .uncoupled-tag").forEach(b => { b.textContent = b.textContent.replace("◇", "").trim(); });
}

/* Biblioteket i Design: en rad per objekt, grupper som fälls ihop, sök och bokstavsordning. */
let stSok = "", stOppna = null;
function stBibliotek() {
  const lib = document.querySelector("#placePanel .place-lib"); if (!lib || lib.dataset.st) return; lib.dataset.st = "1";
  if (!stOppna) { try { stOppna = new Set(JSON.parse(localStorage.getItem("4dplan-st-bibliotek") || '["Etablering"]')); } catch (e) { stOppna = new Set(["Etablering"]); } }
  const spara = () => { try { localStorage.setItem("4dplan-st-bibliotek", JSON.stringify([...stOppna])); } catch (e) { /* privat läge */ } }, G = [...lib.querySelectorAll(".place-group")];
  const topp = document.createElement("div"); topp.className = "st-sok"; topp.innerHTML = `<input type="search" placeholder="Sök det du vill placera" aria-label="Sök i biblioteket"><button type="button" title="Fäll ihop eller öppna alla grupper">${stIkon("fold")}</button>`; lib.prepend(topp);
  const inp = topp.firstChild; inp.value = stSok;
  G.forEach(g => {
    const r = g.querySelector(".place-gl"), k = [...g.querySelectorAll("[data-place-type]")], namn = r.textContent; r.dataset.g = namn;
    k.forEach(b => { const t = b.lastChild; if (t.nodeType !== 3) return; const n = t.nodeValue.replace(/ · ställbar$/, ""); if (n !== t.nodeValue) { t.nodeValue = n; b.insertAdjacentHTML("beforeend", "<em>ställbar</em>"); } });
    k.sort((a, b) => a.textContent.localeCompare(b.textContent, "sv", { numeric: true })).forEach(b => g.append(b)); const till = g.querySelector(".place-add"); if (till) g.append(till);
    r.insertAdjacentHTML("beforeend", `<small>${k.length || ""}</small>`); r.setAttribute("role", "button"); r.tabIndex = 0;
    const vaxla = () => { if (stOppna.has(namn)) stOppna.delete(namn); else stOppna.add(namn); spara(); visa(); }; r.onclick = vaxla; r.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); vaxla(); } };
  });
  const visa = () => { const q = stSok.trim().toLowerCase(); let n = 0; G.forEach(g => { const m = [...g.querySelectorAll("[data-place-type]")]; let i = 0; m.forEach(b => { const ja = !q || b.textContent.toLowerCase().includes(q); b.hidden = !ja; if (ja) i++; }); n += i; const till = g.querySelector(".place-add"); if (till) till.hidden = !!q; g.hidden = !!q && !i; g.classList.toggle("st-oppen", !!q || stOppna.has(g.querySelector(".place-gl").dataset.g)); }); tom.hidden = !q || n > 0; };
  const tom = document.createElement("div"); tom.className = "hint st-tom"; tom.textContent = "Inget i biblioteket matchar."; lib.append(tom);
  inp.oninput = () => { stSok = inp.value; visa(); };
  topp.lastChild.onclick = () => { const alla = G.map(g => g.querySelector(".place-gl").dataset.g); if (alla.some(a => stOppna.has(a))) stOppna.clear(); else alla.forEach(a => stOppna.add(a)); spara(); visa(); };
  visa();
}

function stStart() {
  const $ = i => document.getElementById(i), B = document.body, el = (t, c, h = "") => { const e = document.createElement(t); if (c) e.className = c; e.innerHTML = h; return e; };
  B.classList.add("st"); [...document.styleSheets].forEach(stMall);
  /* Sidhuvudet: en rad som ligger kvar överst tillsammans med flikarna. */
  const app = $("app"), topp = el("div"), hd = app.querySelector(":scope > header"), akt = hd.querySelector(".header-actions"); topp.id = "stTopp"; app.prepend(topp); topp.append(hd, $("planSourceBar"), $("mainTabs"));
  const ikon = (id, n) => { const b = $(id); if (b) b.innerHTML = stIkon(n); }; ikon("btnUndo", "undo"); ikon("btnRedo", "redo"); ikon("btnStatusPlan", "map"); ikon("btnRefresh", "refresh"); ikon("btnSettings", "settings");
  const wrap = el("div", "menu-wrap", `<button type="button" id="stMer" title="Exportera, guide och kortkommandon" aria-haspopup="true">${stIkon("more")}</button><div id="stMeny" class="dropdown-menu hidden"></div>`), meny = wrap.lastChild; akt.append(wrap); akt.append($("btnRefresh"), $("btnSettings"), wrap);
  const rad = (id, namn) => { const b = $(id); if (!b) return; b.classList.add("st-mi"); b.dataset.st = namn; meny.append(b); return b; }, linje = () => meny.append(el("hr"));
  rad("btnExportSelIfcTop", "Exportera markerade som IFC"); rad("btnExportSelHtmlTop", "Exportera markerade som HTML"); linje();
  $("btnCollapseAll").classList.add("st-mi", "st-titel"); meny.append($("btnCollapseAll")); rad("btnPlanKeys", "Kortkommandon"); linje();
  const ov = el("button", "", "Översikt över funktionerna"); ov.type = "button"; ov.onclick = () => { $("appGuide").open = true; scrollTo(0, 0); }; meny.append(ov); rad("btnGuide", "Öppna guiden"); linje();
  const bak = el("button", "", "Byt till gamla utseendet"); bak.type = "button"; bak.onclick = () => { try { localStorage.setItem(ST_KEY, "0"); } catch (e) { /* privat läge */ } location.reload(); }; meny.append(bak, el("div", "st-ver", "")); meny.lastChild.append($("versionBadge"));
  $("stMer").onclick = e => { e.stopPropagation(); closeMenus(); meny.classList.toggle("hidden"); }; meny.addEventListener("click", () => meny.classList.add("hidden")); document.addEventListener("click", e => { if (!wrap.contains(e.target)) meny.classList.add("hidden"); }); document.addEventListener("keydown", e => { if (e.key === "Escape") meny.classList.add("hidden"); });
  const g = $("appGuide"), gs = g.querySelector("summary"); gs.innerHTML = `<span>Översikt över funktionerna</span><span class="st-tk">${stIkon("x")}</span>`; topp.after(g);
  $("btnCopyProjectId") && ($("btnCopyProjectId").className = "");
  document.querySelector('#planSourceBar [data-src="excel"]').textContent = "Excel"; document.querySelector('#planSourceBar [data-src="pp"]').textContent = "Powerproject"; document.querySelector("#planSourceBar [data-design]").textContent = "Design"; document.querySelector('#mainTabs [data-tab="tools"]').textContent = "Import och verktyg";
  /* Panelerna: hjälptexten bakom (i), listans knappar som ikoner. */
  document.querySelectorAll("section.panel").forEach(p => { const h = p.querySelector(":scope > h2"), t = p.querySelector(":scope > p.hint"); if (!h || !t || p.children.length < 3 || p.dataset.panelId === "ppbl" && !t.textContent) return; t.classList.add("st-hjalp"); const i = el("button", "st-i", stIkon("info")); i.type = "button"; i.title = t.textContent.trim(); i.setAttribute("aria-label", "Visa hjälp"); i.onclick = e => { e.stopPropagation(); if (p.classList.contains("collapsed")) h.click(); t.classList.toggle("vis"); i.classList.toggle("on", t.classList.contains("vis")); }; h.append(i); });
  const f = $("btnListFilter"); [...f.childNodes].forEach(n => { if (n.nodeType === 3) n.nodeValue = "Filter"; }); f.insertAdjacentHTML("afterbegin", stIkon("filter"));
  const ny = $("btnNewActivity"); ny.innerHTML = `${stIkon("plus")}<span>Ny aktivitet</span>`;
  const ihop = $("btnCollapseAllGroups"), sb = document.querySelector(".list-sortbar"); ihop.innerHTML = stIkon("fold"); ihop.title = "Fäll ihop eller öppna alla grupper"; ihop.className = "st-fall"; sb.append(ihop);
  // I fångstfasen: sidans egen klickhanterare (som bara fäller ihop) sätts först när planeringen har lästs in.
  ihop.addEventListener("click", e => { const H = [...document.querySelectorAll("#itemList .group-header[data-group-key]")]; if (!H.length || !H.every(h => collapsedGroups.has(h.dataset.groupKey))) return; e.stopImmediatePropagation(); H.forEach(h => collapsedGroups.delete(h.dataset.groupKey)); renderItemList(); }, true);
  const gb = $("btnPlanKeysSettings"); if (gb) gb.hidden = true;
  /* Fönstren: rubrik med stängknapp, knapparna till höger. */
  const fonster = d => { const b = d.querySelector(".dialog-box"); if (!b || b.dataset.st) return; b.dataset.st = "1"; let h = b.querySelector(":scope > .set-head, :scope > .ws-head, :scope > .os-head"); const r = b.querySelector(":scope > h2"); if (h || !r) return; const st = [...b.querySelectorAll("button")].find(x => /^(Avbryt|Stäng)$/.test(x.textContent.trim())); h = el("div", "set-head"); r.before(h); h.append(r); if (st) { const x = el("button", "set-x", stIkon("x")); x.type = "button"; x.title = "Stäng"; x.onclick = () => st.click(); h.append(x); } const rr = [...b.querySelectorAll(":scope > .row")].pop(); if (rr && rr.querySelector("button")) rr.classList.add("st-fot"); };
  document.querySelectorAll(".dialog").forEach(fonster);
  const F = window.renderItemList; renderItemList = function () { const r = F.apply(this, arguments); stRader(); return r; }; stRader();
  if (typeof revealElement === "function") { const V = revealElement; revealElement = function (e) { V.apply(this, arguments); if (!e) return; if (meny.contains(e)) meny.classList.remove("hidden"); const pg = e.closest(".place-group"); if (pg) pg.classList.add("st-oppen"); const hj = e.closest(".st-hjalp"); if (hj) hj.classList.add("vis"); }; }
  if (typeof renderPlacePanel === "function") { const P = renderPlacePanel; renderPlacePanel = function () { const i = document.activeElement && document.activeElement.closest && document.activeElement.closest(".st-sok") && document.activeElement.selectionStart, r = P.apply(this, arguments); stBibliotek(); if (i != null && i !== false) { const n = document.querySelector(".st-sok input"); if (n) { n.focus(); n.setSelectionRange(i, i); } } return r; }; stBibliotek(); }
  stTecken(B);
  const mat = () => document.documentElement.style.setProperty("--st-topp", topp.offsetHeight + "px"); mat(); new ResizeObserver(mat).observe(topp);
  new MutationObserver(M => { for (const m of M) { if (m.type === "characterData") { stTecken(m.target); continue; } m.addedNodes.forEach(n => { if (n.nodeType === 3) stTecken(n); else if (n.nodeType === 1 && !n.closest("svg")) { stTecken(n); if (n.classList.contains("dialog")) fonster(n); if (n.classList.contains("place-lib") || n.querySelector(".place-lib")) stBibliotek(); } }); } }).observe(B, { childList: true, subtree: true, characterData: true });
  new MutationObserver(M => M.forEach(m => m.addedNodes.forEach(n => { if (n.tagName === "STYLE") stMall(n.sheet); }))).observe(document.head, { childList: true });
}
if (stNy) { document.documentElement.classList.add("st-ny"); if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", stStart); else stStart(); }
