/* Lägesplanen (2D) i nya utseendet (prefix n2). Samma knappar, fält och menyer som förut – de flyttas bara till fasta platser och läggs tillbaka i gamla utseendet:
   toppraden (projekt, arbetsyta, ångra, 3D), verktygsraden över planen, statusraden (datum, spela, fäst, zoom, sparat), flikarna till vänster och egenskaperna till höger. */
const n2 = { on: false, hem: [], egna: [], tips: [] };
const n2Vill = () => l3ny.on && !document.body.classList.contains("field");
/* Under 900 punkter: planen i helskärm, flikarna nederst och innehållet i ett ark som fälls upp (body.n2m, arket uppe = body.n2m-upp). */
const n2Liten = () => innerWidth < 900;
const n2El = id => document.getElementById(id);
function n2Flytta(el, mal, fore = null) { if (typeof el === "string") el = n2El(el); if (!el || !mal) return null; const m = document.createComment("n2"); el.parentNode.insertBefore(m, el); n2.hem.push([el, m]); mal.insertBefore(el, fore); return el; }
function n2Nytt(html, mal, fore = null) { const t = document.createElement("template"); t.innerHTML = html.trim(); const e = t.content.firstElementChild; mal.insertBefore(e, fore); n2.egna.push(e); return e; }
function n2Tips(el, namn) { if (!el) return; n2.tips.push([el, el.getAttribute("title"), el.getAttribute("aria-label")]); const t = el.getAttribute("title"); el.title = t && !t.startsWith(namn) ? `${namn} – ${t[0].toLowerCase() + t.slice(1)}` : t || namn; el.setAttribute("aria-label", namn); }
const N2_SVG = { pil: '<path d="M6 3.5 19 11l-5.6 1.8L10.6 19z"/>', vanster: '<path d="m14 6-6 6 6 6"/>', sok: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>', rakt: '<rect x="4" y="6" width="16" height="12" stroke-dasharray="3 2.4"/>', poly: '<path d="M12 4 20 10l-3 9.5H7L4 10z"/>', pilner: '<path d="m7 10 5 5 5-5"/>' };
const n2Ik = n => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${N2_SVG[n]}</svg>`;

function n2Bygg() {
  if (n2.on || !n2El("layout") || !n2El("planSelect")) return; n2.on = true; const lay = n2El("layout"), main = document.querySelector("#layout > main"), aside = document.querySelector("#layout > aside");
  document.body.classList.add("n2");
  // Toppraden
  const T = n2Nytt('<header id="n2Top"><div class="n2-namn"></div><div class="n2-yta"></div><span class="n2-flex"></span><div class="n2-hoger"></div></header>', lay, lay.firstChild), yta = T.querySelector(".n2-yta"), hog = T.querySelector(".n2-hoger");
  n2Flytta(document.querySelector(".side-head .brand-text"), T.querySelector(".n2-namn"));
  ["planSelect", "btnNewPlan", "btnRenamePlan", "btnDeletePlan"].forEach(id => n2Flytta(id, yta)); n2Tips(n2El("btnNewPlan"), "Ny arbetsyta");
  ["siteUndo", "siteRedo"].forEach(id => n2Flytta(id, hog)); n2Nytt('<i class="n2-str"></i>', hog); n2Flytta("btnRefreshData", hog); n2Flytta(document.querySelector(".hdr-more"), hog); n2Nytt('<i class="n2-str"></i>', hog); n2Flytta("btn3d", hog);
  // Verktygsraden över planen
  const V = n2Nytt('<div id="n2Verk" role="toolbar" aria-label="Verktyg"></div>', main), mark = n2Nytt(`<button type="button" id="n2Markera" aria-label="Markera" title="Markera – välj, flytta och ändra det som ligger på planen (Esc)">${n2Ik("pil")}</button>`, V);
  mark.onclick = n2Markera; const str = () => n2Nytt('<i class="n2-str"></i>', V), verk = (el, namn) => { el = n2Flytta(el, V); n2Tips(el, namn); return el; };
  str(); verk(document.querySelector('[data-site="note"]'), "Notering"); verk(document.querySelector('.site-add button:last-child'), "Frihand"); str(); verk("btnMeasureLen", "Mät avstånd"); verk("btnMeasureArea", "Mät yta"); str(); verk("btnAddPhoto", "Foto"); str(); verk("btnDraw", "Rita zon som rektangel"); verk("btnZonePoly", "Rita zon som polygon");
  // Statusraden
  const S = n2Nytt('<footer id="n2Stat"><div class="n2-tid"></div><span class="n2-flex"></span><div class="n2-st"></div></footer>', lay), tid = S.querySelector(".n2-tid"), st = S.querySelector(".n2-st");
  ["btnPlayTop", "dateInput", "btnToday"].forEach(id => n2Flytta(id, tid)); const sl = n2Nytt('<div class="n2-sl"></div>', tid); n2Flytta("dateMarks", sl); n2Flytta("dateSlider", sl);
  n2Flytta("saveStatus", st); const sn = n2El("snapOn"); n2Flytta(sn && sn.closest("label"), st); n2Tips(sn && sn.closest("label"), "Fäst mot linjer och hörn (håll Alt för att släppa)"); n2Nytt('<i class="n2-str"></i>', st); n2Flytta("zoomCtl", st);
  // Vänsterpanelen
  const nav = aside.querySelector("nav.tabs"); n2Flytta("btnHideSide", nav); nav.querySelectorAll("button[data-tab]").forEach(b => n2Tips(b, b.textContent.replace(/[^\p{L}\s]/gu, "").trim()));
  const b = n2El("tabHuvud") || n2Nytt('<div id="n2Rubrik"><b></b></div>', aside, aside.querySelector(".tab-body")); void b; n2Rubrik(); n2Bibliotek(); n2Dock(); n2Kort();
  window.dispatchEvent(new Event("resize"));
}
function n2Riv() {
  if (!n2.on) return; n2.on = false; document.body.classList.remove("n2"); n2KortAter();
  n2.hem.reverse().forEach(([el, m]) => { if (m.parentNode) { m.parentNode.insertBefore(el, m); m.remove(); } }); n2.hem = [];
  n2.tips.reverse().forEach(([el, t, a]) => { t == null ? el.removeAttribute("title") : el.setAttribute("title", t); a == null ? el.removeAttribute("aria-label") : el.setAttribute("aria-label", a); }); n2.tips = [];
  n2.egna.reverse().forEach(e => e.remove()); n2.egna = []; if (rdock.el && n2.bredd) rdockWidth(n2.bredd, false); rdockResync(); window.dispatchEvent(new Event("resize"));
}
const n2Synk = () => { try { n2Vill() ? n2Bygg() : n2Riv(); n2Mobil(); } catch (e) { console.warn("2D:s nya utseende", e); } };

const n2Ark = upp => { document.body.classList.toggle("n2m-upp", !!upp); const h = n2El("n2Grepp"); if (h) h.setAttribute("aria-expanded", String(!!upp)); };
function n2Mobil() {
  const pa = n2.on && n2Liten(), B = document.body, var0 = B.classList.contains("n2m"); B.classList.toggle("n2m", pa); if (!pa) { B.classList.remove("n2m-upp"); const g = n2El("n2Grepp"); if (g) g.remove(); if (var0) window.dispatchEvent(new Event("resize")); return; } if (var0) return;
  n2El("layout").classList.remove("side-hidden"); const aside = document.querySelector("#layout > aside"), g = document.createElement("button"); g.type = "button"; g.id = "n2Grepp"; g.title = "Dra eller klicka för att fälla ihop"; g.setAttribute("aria-label", "Fäll ihop panelen"); aside.prepend(g);
  let y0 = null, h0 = 0, drog = false; g.onpointerdown = e => { y0 = e.clientY; h0 = aside.offsetHeight; drog = false; g.setPointerCapture(e.pointerId); }; g.onpointermove = e => { if (y0 == null) return; const d = y0 - e.clientY; if (Math.abs(d) > 6) drog = true; if (drog) aside.style.setProperty("--ark", Math.max(120, Math.min(innerHeight - 60, h0 + d)) + "px"); }; g.onpointerup = () => { if (y0 != null && drog && aside.offsetHeight < 200) { aside.style.removeProperty("--ark"); n2Ark(false); } y0 = null; }; g.onclick = () => { if (!drog) n2Ark(false); };
  const M = document.querySelector("#n2Top .hdr-menu"); if (M && !M.querySelector(".n2m-extra")) { const h = document.createElement("hr"); h.className = "n2m-extra"; M.prepend(h); [["btnRefreshData", "Uppdatera", "refresh"], ["btnDeletePlan", "Ta bort arbetsytan", "trash"], ["btnRenamePlan", "Byt namn på arbetsytan", "pencil"], ["btnNewPlan", "Ny arbetsyta", "plus"]].forEach(([id, t, ik]) => { const b = document.createElement("button"); b.type = "button"; b.className = "n2m-extra"; b.innerHTML = `${l3nyIkon(ik)}<span>${t}</span>`; b.onclick = () => n2El(id).click(); M.prepend(b); }); }
  if (!aside.dataset.n2m) { aside.dataset.n2m = "1"; let forra = null;
    aside.addEventListener("click", e => { if (!B.classList.contains("n2m")) return; const t = e.target.closest("nav.tabs button[data-tab]"); if (t) { n2Ark(!(B.classList.contains("n2m-upp") && forra === t.dataset.tab)); forra = t.dataset.tab; return; }
      if (e.target.closest("button")) setTimeout(() => { if ((typeof siteTool !== "undefined" && siteTool) || (typeof objTool !== "undefined" && objTool) || (typeof drawMode !== "undefined" && drawMode) || (typeof measure !== "undefined" && measure)) n2Ark(false); }, 60); }); }
  window.dispatchEvent(new Event("resize")); setTimeout(() => { if (typeof fitView === "function") fitView(); else { const f = n2El("btnFit"); if (f) f.click(); } }, 80);
}

/* Korta namn där texten inte fick plats, och texten som tips. */
const N2_KORT = { btnZoneGuard: "Skydd på", btnAddDxf: "Lägg till CAD eller karta…", btnUeImport: "Från 4D" };
function n2Kort() { if (!n2.on) return; for (const id in N2_KORT) { const b = n2El(id); if (!b || b.dataset.n2k) continue; const t = [...b.childNodes].reverse().find(n => n.nodeType === 3 && n.nodeValue.trim()); if (!t) continue; b.dataset.n2k = t.nodeValue; if (!b.title) b.title = t.nodeValue.trim(); t.nodeValue = N2_KORT[id]; } }
function n2KortAter() { document.querySelectorAll("[data-n2k]").forEach(b => { const t = [...b.childNodes].reverse().find(n => n.nodeType === 3 && n.nodeValue.trim()); if (t) t.nodeValue = b.dataset.n2k; delete b.dataset.n2k; }); }

/* Markera: avslutar det verktyg som är igång. */
function n2Markera() { ["keydown", "keyup"].forEach(t => document.dispatchEvent(new KeyboardEvent(t, { key: "Escape", code: "Escape", bubbles: true }))); if (siteTool) stopSiteTool(); if (typeof measure !== "undefined" && measure) stopMeasure(); if (typeof cancelPhotoPlacing === "function") cancelPhotoPlacing(); if (typeof drawMode !== "undefined" && drawMode) setDrawMode(false); n2Lage(); }
function n2Lage() { const V = n2El("n2Verk"); if (!V) return; const akt = [...V.querySelectorAll("button:not(#n2Markera)")].some(b => b.classList.contains("active")) || !!document.querySelector("#n2Bib .active"); n2El("n2Markera").classList.toggle("active", !akt); }
function n2Rubrik() { const r = document.querySelector("#n2Rubrik b"), t = document.querySelector("aside nav.tabs button.on"); if (r && t) r.textContent = { work: "Rita och placera", layers: "Lager", zones: "Zoner", time: "Tid och film", day: "Dagsplanering", export: "Export" }[t.dataset.tab] || t.getAttribute("aria-label") || ""; }

/* Rita-fliken: allt som går att placera i en sökbar lista – även symbolerna som förut låg i en rullista. */
function n2Bibliotek() {
  const rut = document.querySelector(".tool-grid.site-add"), sel = n2El("symbolSelect"); if (!rut) return;
  const box = n2Nytt(`<div id="n2Bib"><label class="n2-sok">${n2Ik("sok")}<input type="search" placeholder="Sök det du vill placera" aria-label="Sök det du vill placera"></label><div class="n2-lista"></div></div>`, rut.parentNode, rut), L = box.querySelector(".n2-lista");
  const grupp = namn => { const d = n2Nytt(`<details open class="n2-gr"><summary>${escHtml(namn)}</summary><div></div></details>`, L); return d.lastElementChild; }, g1 = grupp("Etablering");
  [...rut.querySelectorAll("button")].sort((a, b) => a.textContent.localeCompare(b.textContent, "sv")).forEach(b => { n2Flytta(b, g1).classList.add("n2-rad"); });
  if (sel) { const O = [...sel.querySelectorAll("option")].filter(o => o.value), per = new Map(); O.forEach(o => { const n = o.parentElement.tagName === "OPTGROUP" ? o.parentElement.label : "Symboler"; if (!per.has(n)) per.set(n, []); per.get(n).push(o); });
    per.forEach((v, n) => { const g = grupp(n); v.sort((a, b) => a.textContent.localeCompare(b.textContent, "sv")).forEach(o => { const m = /^(.*?)\s*[(–-]\s*([\d.,]+\s*[×x].*?)\)?$/.exec(o.textContent.trim()), r = n2Nytt(`<button type="button" class="n2-rad"><i>${l3nyIkon("box") || n2Ik("rakt")}</i><span>${escHtml(m ? m[1] : o.textContent.trim())}</span>${m ? `<small>${escHtml(m[2])}</small>` : ""}</button>`, g); r.title = o.title || "Klicka här och sedan på planen"; r.onclick = () => { sel.value = o.value; sel.dispatchEvent(new Event("change", { bubbles: true })); }; }); }); }
  const inp = box.querySelector("input"), tom = n2Nytt('<p class="n2-tom" hidden>Inget med det namnet.</p>', L);
  inp.oninput = () => { const q = inp.value.trim().toLocaleLowerCase("sv"); let n = 0; L.querySelectorAll(".n2-gr").forEach(d => { let k = 0; d.querySelectorAll(".n2-rad").forEach(b => { const s = !q || (d.firstElementChild.textContent + " " + b.textContent).toLocaleLowerCase("sv").includes(q); b.hidden = !s; k += s; }); d.hidden = !k; if (q && k) d.open = true; n += k; }); tom.hidden = !!n; };
  inp.onkeydown = e => { if (e.key === "Escape" && inp.value) { inp.value = ""; inp.oninput(); e.stopPropagation(); } };
}

/* Högerpanelen: egenskaperna ligger alltid där, och en kort översikt visas när inget är markerat. */
function n2Dock() {
  if (typeof rdockEnsure !== "function") return; rdockBoot(); if (!rdock.el) return; n2.bredd = rdock.w; let eg = 0; try { eg = Number(localStorage.getItem("lagesplan-n2-dock-w")) || 0; } catch (e) { /* privat läge */ }
  rdockWidth(eg || 320, false); n2Nytt('<div id="n2Tom"></div>', rdock.el, rdock.el.querySelector(".rd-body")); n2Oversikt(); rdockResync();
}
function n2Oversikt() {
  const e = n2El("n2Tom"); if (!e || !n2.on) return; const p = typeof plan !== "undefined" ? plan : null, rad = (k, v) => `<div><span>${k}</span><b>${escHtml(String(v))}</b></div>`;
  let h = "<h3>Inget markerat</h3><p>Klicka på något på planen för att se och ändra det här.</p>"; if (p) h += `<div class="n2-kv">${rad("Arbetsyta", p.name || "–")}${rad("Zoner", (p.zones || []).length)}${rad("Etablering och noteringar", (typeof siteItems !== "undefined" ? siteItems : []).length)}${rad("Foton", (p.photos || []).length)}${rad("Aktiviteter i tidplanen", (typeof items !== "undefined" ? items : []).length)}</div>`;
  if (e.innerHTML !== h) e.innerHTML = h;
}

window.addEventListener("load", () => {
  l3nlOm("rdockSiteDocked", f0 => n2.on || f0()); l3nlOm("rdockWidth", (f0, a) => { const r = f0(...a); if (n2.on && a[1]) try { localStorage.setItem("lagesplan-n2-dock-w", String(rdock.w)); localStorage.setItem(RDOCK_W_KEY, String(n2.bredd || 480)); } catch (e) { /* privat läge */ } return r; });
  l3nlOm("showTab", (f0, a) => { const r = f0(...a); n2Rubrik(); return r; }); l3nlOm("l3nySet", (f0, a) => { const r = f0(...a); n2Synk(); return r; }); l3nlOm("rdockRefresh", (f0, a) => { const r = f0(...a); n2Oversikt(); return r; });
  let fa = 0; const falt = () => { clearTimeout(fa); fa = setTimeout(() => { if (!l3ny.on || !document.body.classList.contains("field") || typeof l3nyTecken !== "function") return; ["fieldTools", "fieldDay", "fieldSheet", "apSheet", "sitePop", "objMarkBar", "siteHint"].forEach(id => { const e = n2El(id); if (e && e.getClientRects().length) l3nyTecken(e); }); }, 30); }; new MutationObserver(falt).observe(document.body, { childList: true, subtree: true, characterData: true });
  let oppen = false; new MutationObserver(() => { const nu = document.body.classList.contains("v3-open"); if (nu !== oppen) { oppen = nu; if (n2.on) window.dispatchEvent(new Event("resize")); } }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  let k = 0; new MutationObserver(() => { cancelAnimationFrame(k); k = requestAnimationFrame(() => { if (n2.on !== n2Vill() || (n2.on && document.body.classList.contains("n2m") !== n2Liten())) n2Synk(); }); }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  let t = 0; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { if (n2.on !== n2Vill() || (n2.on && document.body.classList.contains("n2m") !== n2Liten())) n2Synk(); }, 80); });
  new MutationObserver(M => { if (n2.on && M.some(m => m.target.closest && m.target.closest("#n2Verk, #n2Bib"))) n2Lage(); }).observe(document.querySelector("#layout") || document.body, { attributes: true, attributeFilter: ["class"], subtree: true });
  let u = 0; const snart = () => { clearTimeout(u); u = setTimeout(() => { if (n2.on) { n2Oversikt(); n2Kort(); document.querySelectorAll('.tab[data-tab="day"]').forEach(l3nyTecken); } }, 250); }; l3nlOm("renderZones", (f0, a) => { const r = f0(...a); snart(); return r; }); new MutationObserver(snart).observe(document.querySelector(".tab-body"), { childList: true, subtree: true });
  const pilar = () => { if (n2.on && n2El("layerList") && typeof l3nyTecken === "function") l3nyTecken(n2El("layerList")); if (n2.on) document.querySelectorAll("#layerList :is(.cad-toggle, .fr-toggle, .ul-toggle), #cadAllBox .cad-toggle").forEach(b => b.classList.toggle("n2-opp", /[▾▼]/.test(b.textContent))); }; [n2El("layerList"), n2El("cadAllBox")].forEach(e => e && new MutationObserver(pilar).observe(e, { childList: true, subtree: true })); pilar();
  n2Synk(); n2Lage();
});

/* ==== Högerklicksmenyer: korta och anpassade till det man pekar på. Egenskaperna öppnas i högerpanelen. ==== */
function n2MenyBort() { const m = n2El("n2Meny"); if (m) m.remove(); }
/* rader: [ikon, text, funktion, { k: tangent, av: avstängd, fara: röd }] eller "-" för en linje */
function n2Meny(e, rubrik, rader) {
  n2MenyBort(); if (n2El("tip")) n2El("tip").classList.add("hidden"); const m = document.createElement("div"); m.id = "n2Meny"; m.setAttribute("role", "menu"); if (rubrik) { const h = document.createElement("b"); h.textContent = rubrik; m.append(h); }
  const R = rader.filter(Boolean).filter((r, i, a) => r !== "-" || (i && a[i - 1] !== "-" && i < a.length - 1));
  R.forEach(r => { if (r === "-") { m.append(document.createElement("hr")); return; } const [ik, tx, fn, o = {}] = r, b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "menuitem"); b.innerHTML = `<i>${l3nyIkon(ik) || ""}</i><span></span><kbd>${o.k || ""}</kbd>`; b.querySelector("span").textContent = tx; b.disabled = !!o.av; if (o.tips) b.title = o.tips; if (o.fara) b.className = "fara"; b.onclick = () => { n2MenyBort(); fn(); }; m.append(b); });
  document.body.append(m); const w = m.offsetWidth, h = m.offsetHeight; m.style.left = Math.max(4, Math.min(e.clientX, innerWidth - w - 4)) + "px"; m.style.top = Math.max(4, Math.min(e.clientY, innerHeight - h - 4)) + "px"; return m;
}
const n2Kort2 = s => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > 34 ? s.slice(0, 33) + "…" : s; };
function n2Visa(x) { selectedSiteId = x.id; siteClickedId = x.id; renderZones(); openSitePop(x, false); }
function n2MenyObjekt(x, e) {
  const K = SITE_KINDS[x.type] || {}, lag = typeof layerOf === "function" ? layerOf(x) : x.layer, kan = isRect(x) || (x.pts && x.pts.length);
  selectedSiteId = x.id; siteClickedId = x.id; renderZones();
  n2Meny(e, n2Kort2(siteItemLabel(x) || K.label), [
    ["sliders", "Egenskaper", () => n2Visa(x)], ["maximize", "Zooma till", () => showSiteItem(x)], "-",
    kan && ["copy", "Duplicera", () => siteCloneAt(x, null), { k: "Ctrl+D" }], kan && ["clipboard", "Kopiera", () => { siteCopyBuf = JSON.parse(JSON.stringify(x)); setSaveStatus("Kopierat – klistra in med högerklick eller Ctrl+V."); }, { k: "Ctrl+C" }],
    [x.locked ? "unlock" : "lock", x.locked ? "Lås upp" : "Lås", () => { closeSitePop(); saveSiteItem({ ...x, locked: !x.locked, updated_at: new Date().toISOString() }, false, { prev: x }); }], "-",
    x.type === "scaffold" && typeof scaffoldTo3d === "function" && ["cube", "Skapa i 3D", () => { const r = scaffoldTo3d({ ...x, w: Number(x.w) || .73, h: Number(x.h) || 8, fack: Number(x.fack) || 2.57, name: x.name || "Ställning" }); if (r) setSaveStatus(`3D-ställningen "${r.name}" är skapad och syns i 3D.`); }],
    x.type === "route" && ["swap", "Vänd körriktningen", () => { closeSitePop(); saveSiteItem({ ...x, pts: x.pts.slice().reverse(), updated_at: new Date().toISOString() }, false, { prev: x }); }],
    lag && ["eyeoff", `Släck lagret ${n2Kort2(lag)}`, () => { closeSitePop(); setLayersVisible(["ul:" + lag], false); }], "-",
    ["trash", "Ta bort", () => { closeSitePop(); selectedSiteId = null; saveSiteItem(x, true); setSaveStatus(`${K.label || "Objektet"} borttaget – Ctrl+Z ångrar`); }, { k: "Delete", fara: 1, av: !!x.locked, tips: x.locked ? "Objektet är låst" : "" }]]);
}
function n2MenyZon(z, e) {
  closeSitePop(); n2PrickStang(); selectZone(z.id, false, true); const st = zoneStatus(z), skydd = !!(n2El("btnZoneGuard") && n2El("btnZoneGuard").classList.contains("active"));
  n2Meny(e, n2Kort2("Zon " + z.code), [
    ["sliders", "Egenskaper", () => openEditor(z.id)], typeof openZoneLabelPop === "function" && ["tag", "Zonens text", () => openZoneLabelPop(z.id)], ["maximize", "Zooma till", () => selectZone(z.id, true)], "-",
    ["target", "Markera objekten i 3D", () => selectZoneIn3d(z), { av: !(st && st.items && st.items.length) }], typeof setPhotoZone === "function" && ["camera", photoZoneId() === z.id ? "Visa alla foton" : "Visa bara fotona här", () => setPhotoZone(photoZoneId() === z.id ? "" : z.id)], ["eyeoff", "Släck zonen", () => setZoneHidden([z.id], true)], "-",
    [zonesLocked() ? "unlock" : "lock", zonesLocked() ? "Lås upp zonerna" : "Lås zonernas form", () => toggleZonesLocked()], ["trash", "Ta bort", () => { selectedZoneId = z.id; deleteSelectedZone(true); }, { k: "Delete", fara: 1, av: zonesLocked() || skydd, tips: skydd ? "Raderingsskyddet är på (fliken Zoner)" : "" }]]);
}
/* Prick eller namn: status, framdrift och datum i högerpanelen, resten i menyn. */
function n2MenyPrick(its, e, namn) {
  const m0 = () => n2El("labelMenu"), kor = q => () => { const b = m0() && m0().querySelector(q); if (b) b.click(); const m = m0(); if (m) { rdockLm.closing = true; m.classList.add("hidden"); } };
  n2Ensam(); namn ? openLabelMenu(namn, e) : openObjMenu(its, e); n2PrickNamn(its, namn); const M = m0(), har = q => M && M.querySelector(q), txt = q => har(q).textContent.trim();
  const L = [["sliders", "Status och datum", () => { if (M.classList.contains("hidden")) namn ? openLabelMenu(namn, e) : openObjMenu(its, e); }], "-"];
  [["[data-o=only]", "filter"], ["[data-o=obj]", "eyeoff"], ["[data-o=fam]", "eyeoff"], ["[data-o=act]", "eyeoff"], ["[data-a=one]", "type"], ["[data-a=act]", "type"]].forEach(([q, ik]) => { if (har(q)) { if (q === "[data-a=one]") L.push("-"); L.push([ik, n2Lang(txt(q)), kor(q)]); } });
  L.push("-", ["eye", "Tänd alla objekt", () => n2El("btnObjShowAll").click(), { av: n2El("btnObjShowAll").disabled }]);
  n2Meny(e, n2Kort2(its.length === 1 ? objLabelText(its[0]) || its[0].activity : its.length ? `${its.length} objekt` : namn && namn.text), L);
}
const n2PrickNamn = (its, namn) => setTimeout(() => { const s = document.querySelector("#labelMenu .rd-lmbar span"); if (s) s.textContent = n2Kort2(its.length === 1 ? objLabelText(its[0]) || its[0].activity : its.length ? (its[0].activity ? `${its[0].activity} (${its.length})` : `${its.length} objekt`) : namn ? namn.text : "Prick"); const o = n2El("objMarkBar"); if (o) l3nyTecken(o); }, 30);
const n2Lang = s => (s.length > 52 ? s.slice(0, 51) + "…" : s);
const n2Angra = () => document.querySelector("#n2Top [data-n2=undo], #n2Top .n2-hoger button");
function n2MenyKarta(e) {
  const at = () => pdfToModel(toPdf(stagePoint(e))), kal = !!(plan && plan.calib);
  n2Meny(e, "", [
    ["clipboard", "Klistra in här", () => siteCloneAt(siteCopyBuf, at()), { k: "Ctrl+V", av: !siteCopyBuf || !kal }], "-",
    ["message", "Notering", () => startSiteTool("note"), { av: !kal }], ["ruler", "Mät avstånd", () => n2El("btnMeasureLen").click(), { av: !kal }], ["camera", "Lägg till foto", () => n2El("btnAddPhoto").click()], "-",
    ["maximize", "Visa hela planen", () => fitView()], ["eye", "Tänd alla objekt", () => n2El("btnObjShowAll").click(), { av: n2El("btnObjShowAll").disabled }], "-", ["undo", "Ångra", () => n2Angra().click(), { k: "Ctrl+Z", av: !n2Angra() || n2Angra().disabled }]]);
}
function n2HogerKarta(e) {
  if (!n2.on || !viewport || !plan || siteTool || (typeof cde !== "undefined" && cde.rec) || (typeof zonePoly !== "undefined" && zonePoly) || (typeof measure !== "undefined" && measure)) return;
  if (e.target.closest("#zoomCtl, #n2Verk, .float, button, input")) return;
  const stopp = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (typeof siteVertexRemove === "function" && siteVertexRemove(e)) return stopp();
  const p = toPdf(stagePoint(e)), o = objectsAt(p); if (o.length) { stopp(); return n2MenyPrick(o.flatMap(q => q.members || [q.it]), e); }
  if (typeof xlsAt === "function" && xlsAt(p).length) return;   // Excelplaneringens egen meny
  const x = siteAt(p); if (x) { stopp(); return n2MenyObjekt(x, e); }
  const r = n2El("viewport").getBoundingClientRect(), a = e.clientX - r.left, b = e.clientY - r.top, l = objLabelBoxes.find(q => a >= q.box.x && a <= q.box.x + q.box.w && b >= q.box.y && b <= q.box.y + q.box.h);
  if (l) { stopp(); return n2MenyPrick(l.ids.map(id => items.find(i => i.id === id)).filter(Boolean), e, l); }
  const z = zoneAt(p); stopp(); z ? n2MenyZon(z, e) : n2MenyKarta(e);
}
function n2HogerLista(e) {
  if (!n2.on) return; const zr = e.target.closest("#zoneList .zone-item, .zone-layer-row"), rad = e.target.closest("#layerList .layer-row"); if (!zr && !rad) return;
  if (zr) { const z = plan && (plan.zones || []).find(q => q.id === zr.dataset.zone); if (z) { e.preventDefault(); n2MenyZon(z, e); } return; }
  if (rad.dataset.siteId) { const x = siteItems.find(q => q.id === rad.dataset.siteId); if (x) { e.preventDefault(); n2MenyObjekt(x, e); } return; }
  const vis = rad.querySelector(".lr-vis, input[type=checkbox]"), nm = rad.querySelector(".fx-name, .fr-name, .ul-name"), del = rad.querySelector(".lr-del, .fr-del"), nyckel = rad.dataset.layer; if (!vis) return; e.preventDefault();
  const alla = [...document.querySelectorAll("#layerList .layer-row[data-layer]")].map(r => r.dataset.layer);
  n2Meny(e, n2Kort2((nm || rad.querySelector(".ln") || rad).textContent.replace(/^[^\p{L}\d]+/u, "")), [
    [vis.checked ? "eyeoff" : "eye", vis.checked ? "Släck" : "Tänd", () => vis.click()], nyckel && ["filter", "Visa bara det här", () => { setLayersVisible(alla.filter(k => k !== nyckel), false); setLayersVisible([nyckel], true); }], ["eye", "Tänd alla lager", () => setLayersVisible(alla, true)], "-",
    nm && ["pencil", "Byt namn", () => nm.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }))], del && ["trash", "Ta bort", () => del.click(), { fara: 1 }]]);
}

/* ==== Zonredigeraren och Placera aktiviteter bor i högerpanelen ==== */
function n2Paneler() {
  [[n2El("zoneEditor"), 2], [n2El("apPanel"), 4]].forEach(([el, o]) => { if (!el) return; const inne = el.classList.contains("rd-docked"), vill = n2.on && rdockAllowed(); if (vill && !inne) rdockAdd(el, o); else if (!vill && inne) rdockRemove(el); });
}
function n2Ensam() { closeSitePop(); closeEditor(); if (n2El("apPanel") && !n2El("apPanel").classList.contains("hidden")) apClose(); }
function n2PrickStang() { const m = n2El("labelMenu"); if (m && !m.classList.contains("hidden") && m.classList.contains("rd-docked")) { rdockLm.closing = true; m.classList.add("hidden"); } }
window.addEventListener("load", () => {
  l3nlOm("rdockLmDocked", (f0, a) => (n2.on ? true : f0(...a)));
  l3nlOm("openSitePop", (f0, a) => { if (n2.on) { n2PrickStang(); closeEditor(); } return f0(...a); });
  l3nlOm("openEditor", (f0, a) => { if (n2.on) { n2PrickStang(); n2Paneler(); } return f0(...a); });
  ["apOpen", "apFocus"].forEach(n => l3nlOm(n, (f0, a) => { if (n2.on) { closeSitePop(); closeEditor(); n2PrickStang(); } const r = f0(...a); n2Paneler(); return r; }));
  ["btnObjAdj"].forEach(id => n2El(id) && n2El(id).addEventListener("click", () => { if (n2.on) { n2Ensam(); n2PrickStang(); } }, true));
  l3nlOm("rdockSetHidden", (f0, a) => { const r = f0(...a); n2Paneler(); return r; });
  ["n2Bygg", "n2Riv"].forEach(n => l3nlOm(n, (f0, a) => { const r = f0(...a); n2Paneler(); if (!n2.on) n2MenyBort(); return r; }));
  document.addEventListener("contextmenu", e => { if (n2.on && e.target.closest) { if (e.target.closest("#n2Meny")) { e.preventDefault(); return; } if (e.target.closest("#viewport")) n2HogerKarta(e); else n2HogerLista(e); } }, true);
  document.addEventListener("mousedown", e => { if (!(e.target.closest && e.target.closest("#n2Meny"))) n2MenyBort(); }, true); window.addEventListener("wheel", n2MenyBort, { passive: true, capture: true }); window.addEventListener("resize", () => { if (!window.__keepViewOnResize) n2MenyBort(); });
  window.addEventListener("keydown", e => { if (e.key === "Escape" && n2El("n2Meny")) { e.stopImmediatePropagation(); e.preventDefault(); n2MenyBort(); } }, true);
  // Klick (utan att dra) på en prick visar status och datum i högerpanelen; klick bredvid stänger dem.
  let ned = null; const V = n2El("viewport"); V.addEventListener("mousedown", e => { if (!n2.on) return; ned = e.button === 0 ? [e.clientX, e.clientY] : null; if (e.button === 0) n2PrickStang(); }, true);
  V.addEventListener("click", e => { if (!n2.on || !ned || !viewport || siteTool || objTool || (typeof cde !== "undefined" && cde.rec) || (typeof measure !== "undefined" && measure) || (typeof zonePoly !== "undefined" && zonePoly) || !rdockAllowed() || Math.hypot(e.clientX - ned[0], e.clientY - ned[1]) > 4 || e.target.closest("button, input, #n2Verk")) return; const o = objectsAt(toPdf(stagePoint(e))); if (o.length) { const i = o.flatMap(q => q.members || [q.it]); setTimeout(() => { n2Ensam(); openObjMenu(i, e); n2PrickNamn(i); }, 0); } });
  // Verktygets instruktion visas på planen, under verktygsraden, oavsett vilken flik som är öppen.
  const H = document.createElement("div"); H.id = "n2Hjalp"; H.setAttribute("role", "status"); H.hidden = true; document.querySelector("main").append(H);
  const kallor = ["siteHint", "measureHint", "photoHint", "zoneDrawHint"].map(n2El).filter(Boolean), hjalp = () => { const h = n2.on && kallor.find(q => !q.classList.contains("hidden") && !q.classList.contains("sec-help") && q.textContent.trim() && (q.id !== "siteHint" || siteTool) && (q.id !== "measureHint" || measure) && (q.id !== "photoHint" || photoPlacing)); H.hidden = !h; if (h) { const t = h.textContent.replace(/^[^\p{L}\d]+/u, ""); if (H.textContent !== t) H.textContent = t; } };
  kallor.forEach(q => new MutationObserver(hjalp).observe(q, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["class"] })); hjalp();
  const sv = n2El("saveStatus"); if (sv) new MutationObserver(() => { if (n2.on && sv.title !== sv.textContent) sv.title = sv.textContent; }).observe(sv, { childList: true, characterData: true, subtree: true });
  n2Paneler();
});
