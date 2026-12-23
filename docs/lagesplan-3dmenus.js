/* Ny menystruktur i 3D-editorn (Victor 2026-12-19: "bygga om menyerna och utseendet grundligt … riktigt high end och snyggt",
   sedan "Gör allt enligt dina förslag"). Följer inventeringen (Lagesplan-menyer-inventering.pptx):
   Välj · Transformera ▾ · Mät ▾ · Rita · Modellera · Bygg ▾ · Analys ▾ · 4D ▾ | Ångra/Gör om · Redigera ▾ … Sök · Vyer ▾ · Visa ▾ · Exportera ▾ · Layout · Hjälp.
   Inga funktioner tas bort: originalknapparna ligger kvar (dolda) och menyerna trycker på dem eller anropar samma funktioner,
   så allt som byggs av andra filer fortsätter att fungera. Saknas en funktion (modulen inte laddad) visas inte raden.
   Prefix l3mu (l3mn är upptaget av 3dmine). */
const l3mu = { built: false, pops: [] };
const L3MU_ICO = (() => {
  const s = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  return {
    transform: s('<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>'),
    measure: s('<path d="M21.3 8.7 8.7 21.3a1 1 0 0 1-1.4 0l-4.6-4.6a1 1 0 0 1 0-1.4L15.3 2.7a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4z"/><path d="m7.5 10.5 2 2M10.5 7.5l2 2M13.5 4.5l2 2M4.5 13.5l2 2"/>'),
    build: s('<path d="M3 21h18M5 21V10l7-5 7 5v11"/><path d="M9 21v-6h6v6"/>'),
    analys: s('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    d4: s('<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M3 9h18M8 2v4M16 2v4M7 13h4M7 17h7"/>'),
    export: s('<path d="M12 15V3m0 0L8 7m4-4 4 4"/><path d="M4 13v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6"/>'),
    car: '<i class="v3-mn-car" aria-hidden="true"><svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5 6 7.5 9 4.5"/></svg></i>'
  };
})();
const l3muQ = sel => document.querySelector("#view3d " + sel) || document.querySelector(sel);
const l3muFn = n => typeof window[n] === "function" ? window[n] : (() => { try { const f = (0, eval)(n); return typeof f === "function" ? f : null; } catch (e) { return null; } })();
/* Radtyper: { t: titel, k: kortkommando, ico: uiIcon-namn, el: selektor att trycka på, fn: funktionsnamn + args, run: egen funktion, on: () => aktiv } */
function l3muMeasure(k) {
  if (typeof l3SetPref !== "function" || typeof l3SetTool !== "function") return;
  l3SetPref("measure", k); if (typeof l3swClose === "function") l3swClose(); l3SetTool("measure");
}
const l3muMode = () => (typeof l3 !== "undefined" && l3 && l3.tool === "measure") ? (l3Prefs().measure || "dist") : "";
function l3muGroups() {
  const tool = t => ({ run: () => l3SetTool(t), on: () => typeof l3 !== "undefined" && l3 && l3.tool === t });
  const mm = (k, t, ico, sub) => ({ t, ico, sub, run: () => l3muMeasure(k), on: () => l3muMode() === k });
  const swb = [];
  if (typeof L3SWB_GROUPS !== "undefined" && typeof l3swbDef !== "undefined") {
    const seen = new Set();
    L3SWB_GROUPS.forEach(([g, ks]) => ks.forEach(k => { if (seen.has(k) || !l3swbDef[k]) return; seen.add(k); swb.push({ t: l3swbDef[k].name || k, run: () => l3swbCard(k), lvl: 1 }); }));
  }
  return [
    { id: "v3MnTr", label: "Transformera", ico: L3MU_ICO.transform, tip: "Flytta, vrid, rikta, kopiera och flytta special, spränga isär", on: () => typeof l3 !== "undefined" && l3 && ["move", "rotate", "align"].includes(l3.tool), items: [
      { t: "Flytta", k: "M", ico: "move", sub: "Punkt till punkt, skriv avstånd och Enter", ...tool("move") },
      { t: "Vrid", k: "Q", ico: "rotcw", sub: "Vridpunkt, riktning, ny riktning", ...tool("rotate") },
      { t: "Rikta", k: "A", ico: "setsquare", sub: "Kant mot kant", ...tool("align") },
      "-",
      { t: "Kopiera special…", ico: "copy", fn: ["l3OpenSpecial", "copy"] },
      { t: "Flytta special…", ico: "route", fn: ["l3OpenSpecial", "move"] },
      { t: "Spränga isär…", ico: "maximize", fn: ["l3xStart"] },
      "-",
      { t: "Markera flera", ico: "plus", sub: "Varje tryck lägger till eller tar bort (som Skift)", el: "#v3Multi", on: () => typeof l3 !== "undefined" && l3 && !!l3.multi }
    ] },
    { id: "v3MnMeas", label: "Mät", ico: L3MU_ICO.measure, tip: "Mätverktyg (T)", on: () => { const m = l3muMode(); return !!m && !["road", "wall", "glow", "profile", "bygg"].includes(m); }, items: [
      mm("smart", "Smartmått", "target", "Föreslår rätt mått för det du pekar på"),
      mm("dist", "Avstånd", "ruler"), mm("quick", "Snabbmått", "timer", "F"), mm("point", "Punkt (koordinat)", "locate"),
      mm("poly", "Polylinje", "route"), mm("angle", "Vinkel", "setsquare"), mm("slope", "Lutning", "updown"),
      "-", mm("area", "Yta", "dashed"), mm("volume", "Volym", "box"), mm("surfvol", "Yta och volym på objekt", "cube")
    ] },
    { id: "v3MnBygg", label: "Bygg", ico: L3MU_ICO.build, tip: "Byggväg, stödmur, byggdelar, gjutform, rutnät, 3D-text och stråk", on: () => ["road", "wall", "glow", "bygg"].includes(l3muMode()), items: [
      { t: "Bygg etableringen…", ico: "crane", sub: "Tre förslag på kran, bodar, upplag och vägar", fn: ["epOppna"] }, "-",
      mm("road", "Byggväg", "route", "Tryck ut vägens linje, Enter"),
      mm("wall", "Stödmur och spont", "fence", "Tryck ut murens linje, Enter"),
      { t: "Gjutform runt markerade", ico: "box", sub: "Markera IFC-objekt först", fn: ["l3bsMakeForms"] },
      mm("glow", "Lysande stråk", "bulb", "Markerar en väg eller ett flöde"),
      ...(swb.length ? ["-", { h: "Byggdelar" }, ...swb] : []),
      "-",
      { t: "Rutnät och axlar…", ico: "filter", el: "#v3GridBtn" },
      { t: "3D-text…", ico: "type", el: "#v3TextBtn" },
      { t: "Hjälplinjer…", ico: "setsquare", el: "#v3ClBtn" },
      { t: "Punkter från fil…", ico: "pin", el: "#v3PtsBtn" },
      { t: "Lägg till foto", ico: "camera", el: "#v3PhotoBtn" },
      "-", { h: "Avancerat" },
      { t: "Bergförankring från PDF…", ico: "anchor", el: "#v3BoltBtn" },
      { t: "Bergförankring – ritningar", ico: "file", el: "#v3BoltDocBtn" },
      { t: "Armering (experimentell)…", ico: "bricks", el: "#v3RebarBtn" }
    ] },
    { id: "v3MnAn", label: "Analys", ico: L3MU_ICO.analys, tip: "Mängder, snitt, kollision, profil, sol och versioner", on: () => !!document.getElementById("v3AnPanel") || l3muMode() === "profile", items: [
      { t: "Analyspanelen…", ico: "chart", sub: "Mängdning, massegenskaper, fria avstånd, jämför modeller", el: "#v3AnBtn" },
      { t: "Snitt", ico: "scissors", sub: "Tryck på ytan där modellen ska skäras", el: "#v3ClipBtn" },
      { t: "Kollisionskontroll…", ico: "alert", fn: ["l3OpenClash"] },
      mm("profile", "Profil längs linje", "chart"),
      { t: "Solstudie", ico: "sun", sub: "Solens läge, skuggor och soltimmar", el: "#v3SunBtn" },
      "-",
      { t: "Versioner och jämförelse…", ico: "branch", el: "#v3VerBtn" },
      { t: "Punktmolnsverktyg…", ico: "satellite", fn: ["l3ptOpen"] }
    ] },
    { id: "v3Mn4d", label: "4D", ico: L3MU_ICO.d4, tip: "Tidplan, Gantt, montageordning, scenarier och film", items: [
      { t: "Tavla och Gantt", ico: "calendar", sub: "Dockad tidplan under 3D-vyn", fn: ["l3plDockToggle"] },
      { t: "Tidplan och film", ico: "film", sub: "Fliken 4D-planering i vänsterpanelen", fn: ["l3PalTab", "plan"] },
      { t: "Montageordning…", ico: "play", fn: ["l3mtToggle", true] },
      { t: "Uppdragsgenomgång…", ico: "target", sub: "Filmisk genomspelning av veckan: rutter, lyft och krockar", fn: ["l3brOpen"] },
      { t: "Tidplansscenarier…", ico: "files", el: "#v3ScenBtn" },
      { t: "Info-bubblor…", ico: "message", fn: ["l3bubPanel"] }
    ] },
    { id: "v3MnExp", label: "Exportera", ico: L3MU_ICO.export, tip: "IFC, utskrift, rendering, HTML och Excel", right: true, items: [
      { h: "IFC" },
      { t: "Spara som IFC i Trimble Connect", ico: "upload", el: "#v3SaveIfc" },
      { t: "IFC till datorn", ico: "download", sub: "Markerade objekt, annars allt", el: "#v3DlIfc" },
      { node: ifcFmtSeg },
      "-", { h: "Bild och dokument" },
      { t: "Till utskrift (PDF)…", ico: "printer", el: "#v3PrintBtn" },
      { t: "Rendera bild eller film…", ico: "film", el: "#v3RenderBtn" },
      "-", { h: "Dela" },
      { t: "Fristående HTML (3D)…", ico: "globe", el: "#v3XhBtn" },
      { t: "Offline-HTML av lägesplanen…", ico: "offline", fn: ["exportOfflineHtml"] },
      { t: "Montage-HTML med riktig geometri…", ico: "play", el: "#v3MontageBtn" },
      "-", { h: "Listor" },
      { t: "Etableringen till Excel", ico: "chart", fn: ["l3ExportCsv"] }
    ] }
  ];
}
function l3muRow(it) {
  if (it === "-") return '<hr class="v3-mn-hr"/>';
  if (it.node) return '<div class="v3-mn-node"></div>';
  if (it.h) return `<div class="v3-mn-h">${it.h}</div>`;
  const ico = it.ico && typeof uiIcon === "function" ? uiIcon(it.ico) : "";
  return `<button type="button" class="v3-mn-it${it.lvl ? " v3-mn-l1" : ""}" data-noicon><span class="v3-mn-ic">${ico}</span><span class="v3-mn-tx"><b>${it.t}</b>${it.sub ? `<em>${it.sub}</em>` : ""}</span>${it.k ? `<kbd>${it.k}</kbd>` : ""}</button>`;
}
const l3muAvail = it => {
  if (it === "-" || it.h || it.node) return true;
  if (it.el) return !!l3muQ(it.el);
  if (it.fn) return !!l3muFn(it.fn[0]);
  return true;
};
function l3muRun(it) {
  if (typeof l3HideMenus === "function") l3HideMenus();
  try {
    if (it.run) it.run();
    else if (it.el) { const e = l3muQ(it.el); if (e) e.click(); }
    else if (it.fn) { const f = l3muFn(it.fn[0]); if (f) f(...it.fn.slice(1)); }
  } catch (e) { console.error(e); if (typeof l3Status === "function") l3Status("Kunde inte starta: " + (e.message || e), true); }
  setTimeout(l3muSync, 50);
}
function l3muRender(g, pop) {
  // Rader vars mål saknas göms; rubriker och avdelare utan rader efter sig tas bort.
  const list = g.items.filter(l3muAvail), out = [];
  list.forEach((it, i) => {
    if (it === "-" || it.h) { const rest = list.slice(i + 1); const next = rest.findIndex(x => x === "-"); const seg = next < 0 ? rest : rest.slice(0, next); if (!seg.some(x => x !== "-" && !x.h)) return; if (it === "-" && (!out.length || out[out.length - 1] === "-")) return; }
    out.push(it);
  });
  while (out.length && out[out.length - 1] === "-") out.pop();
  pop.innerHTML = out.map(l3muRow).join("");
  const btns = [...pop.querySelectorAll(".v3-mn-it")], items = out.filter(it => it !== "-" && !it.h && !it.node), nodes = out.filter(it => it.node);
  pop.querySelectorAll(".v3-mn-node").forEach((d, i) => d.appendChild(nodes[i].node()));
  btns.forEach((b, i) => { const it = items[i]; b.onclick = e => { e.stopPropagation(); l3muRun(it); }; if (it.on && it.on()) b.classList.add("on"); });
}
function l3muBuild() {
  const box = document.getElementById("view3d"), bar = box && box.querySelector(".v3-bar");
  if (!bar || l3mu.built || typeof l3SetTool !== "function" || !bar.querySelector("#v3UiLayBtn")) return false;
  l3mu.built = true; l3mu.box = box; l3mu.bar = bar; box.classList.add("v3-mn");
  const groups = l3muGroups(), seg = bar.querySelector(".v3-seg"), at = sel => bar.querySelector(sel);
  const mk = g => {
    const dd = document.createElement("div"); dd.className = "v3-dd v3-mn-dd" + (g.right ? " v3-mn-right" : "");
    dd.innerHTML = `<button type="button" id="${g.id}" class="v3-ghost v3-mn-btn ${g.lbl || ""}" aria-haspopup="true" aria-expanded="false" title="${g.tip}">${g.ico}<span>${g.label}</span>${L3MU_ICO.car}</button><div class="v3-pop v3-mn-pop hidden" id="${g.id}Pop"></div>`;
    const btn = dd.firstElementChild, pop = dd.lastElementChild; l3mu.pops.push({ g, btn, pop });
    btn.onclick = e => { e.stopPropagation(); const open = pop.classList.contains("hidden"); l3HideMenus(); if (open) { l3muRender(g, pop); pop.classList.remove("hidden"); btn.setAttribute("aria-expanded", "true"); } };
    pop.onclick = e => e.stopPropagation();
    return dd;
  };
  const byId = Object.fromEntries(groups.map(g => [g.id, g]));
  // Etiketter på de åtta vanligaste (Välj, Mät, Rita, Modellera, Bygg, Redigera, Analys, Exportera); övriga visar ikon + tooltip.
  byId.v3MnMeas.lbl = "v3-mn-lbl"; byId.v3MnBygg.lbl = byId.v3MnAn.lbl = byId.v3MnExp.lbl = "v3-mn-lbl v3-mn-lbl3";
  byId.v3Mn4d.lbl = "v3-mn-lbl v3-mn-lbl2";
  // Verktyg: Välj · Transformera · Mät · Rita · Modellera · Bygg (allt i verktygssegmentet)
  const draw = seg && seg.querySelector('[data-v3tool="draw"]'), model = seg && seg.querySelector('[data-v3tool="model"]');
  if (seg && draw && model) { seg.insertBefore(mk(byId.v3MnTr), draw); seg.insertBefore(mk(byId.v3MnMeas), draw); model.after(mk(byId.v3MnBygg)); }
  ["select", "draw", "model"].forEach(t => { const b = seg && seg.querySelector(`[data-v3tool="${t}"]`); if (b) b.classList.add("v3-mn-lbl"); });
  const ed = at("#v3EditBtn"); if (ed) ed.classList.add("v3-mn-lbl", "v3-mn-lbl3");
  const an = mk(byId.v3MnAn), d4 = mk(byId.v3Mn4d), ex = mk(byId.v3MnExp);
  const sep = n => { const s = document.createElement("span"); s.className = "v3-mn-sep"; s.id = "v3MnSep" + n; s.setAttribute("aria-hidden", "true"); return s; };
  l3mu.order = [
    "#v3Close", sep(1), seg, sep(2),
    at("#v3Undo") && at("#v3Undo").parentElement, at("#v3EditBtn") && at("#v3EditBtn").parentElement, an, d4,
    at(".v3-grow"),
    at("#v3LaunchBtn"), at("#v3ViewsBtn") && at("#v3ViewsBtn").parentElement, at("#v3ShowBtn") && at("#v3ShowBtn").parentElement, at("#v3UiLayBtn") && at("#v3UiLayBtn").parentElement,
    sep(3), ex, "#v3SaveIfc", sep(4), "#v3HelpBtn"
  ];
  // Ny menystruktur: en gammal sparad knappordning nollas en gång (den kände inte till grupperna). Ordnar man om efter det gäller ens egen ordning.
  if (typeof l3Prefs === "function" && !l3Prefs().uiMenusV) { if (typeof l3UiGet === "function" && l3UiGet().order.length) l3UiSave({ ...l3UiGet(), order: [] }); l3SetPref("uiMenusV", 1); }
  l3muOrder();
  // Vyer: Visa allt överst (knappen Översikt i raden göms)
  const views = document.getElementById("v3Views");
  if (views && !views.querySelector("#v3MnFit")) { const b = document.createElement("button"); b.type = "button"; b.id = "v3MnFit"; b.className = "v3-mn-it v3-mn-fit"; b.setAttribute("data-noicon", ""); b.innerHTML = `<span class="v3-mn-ic">${typeof uiIcon === "function" ? uiIcon("maximize") : ""}</span><span class="v3-mn-tx"><b>Visa allt</b></span><kbd>Home</kbd>`; b.onclick = () => { l3HideMenus(); if (typeof l3Frame === "function") l3Frame(true); }; views.insertBefore(b, views.firstChild); }
  ["#v3EditBtn", "#v3ViewsBtn", "#v3ShowBtn", "#v3UiLayBtn"].forEach(s => { const b = at(s); if (b && !b.querySelector(".v3-mn-car")) { b.classList.add("v3-mn-btn"); b.insertAdjacentHTML("beforeend", L3MU_ICO.car); } });
  // "…"-menyn tas bort: raden får inte längre gömma knappar i den (etiketterna krymper i stället, se CSS)
  if (typeof l3BarFit === "function" && !l3BarFit._mn) { const fit0 = l3BarFit; const f = function () { if (window.innerWidth < 701) return fit0.apply(this, arguments); const bar = document.querySelector("#view3d .v3-bar"); if (!bar) return; bar.querySelectorAll("[data-ovf]").forEach(el => { el.style.display = ""; delete el.dataset.ovf; }); if (typeof l3 !== "undefined" && l3) l3.barHidden = []; }; f._mn = true; window.l3BarFit = f; try { l3BarFit = f; } catch (e) { /* global */ } l3BarFit(); }
  // Layout-menyn: låset, dockningen och Claude-bryggan
  if (typeof l3UiPopRender === "function" && !l3UiPopRender._mn) {
    const r0 = l3UiPopRender, f = function () { r0.apply(this, arguments); l3muLayoutExtras(); }; f._mn = true; window.l3UiPopRender = f; try { l3UiPopRender = f; } catch (e) { /* global */ }
  }
  // Egen ordning ligger kvar även när en sparad layout läggs på
  if (typeof l3UiApply === "function" && !l3UiApply._mn) {
    const a0 = l3UiApply, f = function () { a0.apply(this, arguments); l3muOrder(); }; f._mn = true; window.l3UiApply = f; try { l3UiApply = f; } catch (e) { /* global */ }
  }
  // En högerpanel: dockad som standard, 300 px bred
  if (typeof l3Prefs === "function" && l3Prefs().dockR === undefined && typeof l3dkToggle === "function") {
    if (!l3Prefs().dockW) { l3SetPref("dockW", 300); const dk = document.getElementById("v3Dock"); if (dk) dk.style.setProperty("--dockw", "300px"); }
    l3dkToggle(true);
  }
  // Bottenfältet: tidrad överst och verktygsrad under (radbrytning med CSS-ordning, inga element flyttas)
  const foot = box.querySelector(".v3-foot"); if (foot && !foot.querySelector(".v3-mn-br")) { const br = document.createElement("span"); br.className = "v3-mn-br"; foot.appendChild(br); }
  const sv = at("#v3SaveIfc span"); if (sv) sv.textContent = "Spara i TC";
  // Vänsterflikarna får textetiketter (ikon + kort namn, fullt namn i tooltip)
  const SHORT = { layers: "Lager", props: "Egenskaper", groups: "Grupper", comments: "Kommentarer", add: "Bibliotek", plan: "4D" };
  box.querySelectorAll("#v3Pal [data-paltab]").forEach(b => { if (!b.querySelector(".v3-mu-tl")) b.insertAdjacentHTML("beforeend", `<span class="v3-mu-tl">${SHORT[b.dataset.paltab] || b.dataset.name || ""}</span>`); });
  l3muPill(); l3muRail(); l3muKeys(); l3muLibInit(); l3muFilterChipsInit(); l3muLabelsInit();
  setInterval(l3muSync, 400);
  l3muSync();
  if (typeof l3BarFit === "function") setTimeout(l3BarFit, 60);
  if (typeof l3UiTips === "function") setTimeout(l3UiTips, 80);
  return true;
}
function l3muOrder() {
  const bar = l3mu.bar; if (!bar || !l3mu.order) return;
  if (window.innerWidth < 701) return;   // mobil: den gamla raden med ⋯ Mer
  if (typeof l3UiGet === "function" && l3UiGet().order.length) return;   // egen ordning (upplåst layout) går före
  const more = bar.querySelector("#v3More");
  const els = l3mu.order.map(x => typeof x === "string" ? bar.querySelector(x) : x).filter(Boolean);
  els.forEach(el => bar.insertBefore(el, more || null));
  // det som inte står i listan (dolda originalknappar m.m.) läggs efter Hjälp
  [...bar.children].forEach(c => { if (!els.includes(c) && c !== more && c.id !== "v3MorePop") bar.insertBefore(c, more || null); });
}
/* Lägespill med Avsluta: mätning, transformera, rita, snitt och rendering */
function l3muPill() {
  const cv = document.getElementById("v3Canvas"); if (!cv || document.getElementById("v3MnPill")) return;
  const p = document.createElement("div"); p.id = "v3MnPill"; p.className = "v3-mn-pill hidden"; p.setAttribute("role", "status");
  p.innerHTML = '<i></i><span></span><button type="button">Avsluta</button>'; cv.appendChild(p);
  ["pointerdown", "click", "wheel", "contextmenu", "dblclick"].forEach(ev => p.addEventListener(ev, e => e.stopPropagation()));
  p.querySelector("button").onclick = () => { const f = l3mu.pillEnd; if (f) try { f(); } catch (e) { console.error(e); } setTimeout(l3muSync, 30); };
}
const L3MU_MEAS = { smart: "Smartmått", surfvol: "Yta och volym", profile: "Profil", point: "Punkt", dist: "Avstånd", quick: "Snabbmått", slope: "Lutning", poly: "Polylinje", angle: "Vinkel", area: "Yta", volume: "Volym", road: "Byggväg", wall: "Stödmur", glow: "Stråk", bygg: "Byggdel" };
const L3MU_TOOLS = { move: "Flytta", rotate: "Vrid", align: "Rikta", draw: "Rita", model: "Modellera" };
function l3muPillState() {
  if (typeof l3 === "undefined" || !l3) return null;
  const toSel = () => l3SetTool("select");
  if (typeof l3rn !== "undefined" && l3rn.busy) return { t: "Renderar…", end: () => { l3rn.cancel = true; } };
  if (l3.clipPick) return { t: "Snitt: tryck på ytan där modellen ska skäras", end: toSel };
  if (l3.tool === "measure") { const m = l3Prefs().measure || "dist"; return { t: (["road", "wall", "glow", "bygg"].includes(m) ? "Bygg: " : "Mätning: ") + (L3MU_MEAS[m] || m), end: toSel }; }
  if (L3MU_TOOLS[l3.tool]) return { t: L3MU_TOOLS[l3.tool], end: toSel };
  if (l3.clips && l3.clips.length) return { t: l3.clips.length === 1 ? "Snitt aktivt" : `${l3.clips.length} snitt aktiva`, end: () => l3ClearClips() };
  return null;
}
/* Ikonrail när vänsterpanelen är stängd */
function l3muRail() {
  const cv = document.getElementById("v3Canvas"); if (!cv || document.getElementById("v3MnRail") || typeof uiIcon !== "function") return;
  const tabs = [...document.querySelectorAll("#v3Pal [data-paltab]")]; if (!tabs.length) return;
  const ico = { layers: "layers", props: "filter", groups: "box", comments: "message", add: "library", plan: "calendar" };
  const r = document.createElement("div"); r.id = "v3MnRail"; r.className = "v3-mn-rail hidden";
  r.innerHTML = tabs.map(t => `<button type="button" data-mnrail="${t.dataset.paltab}" data-noicon title="${t.textContent.trim()}">${uiIcon(ico[t.dataset.paltab] || "sidebar")}</button>`).join("");
  cv.appendChild(r);
  ["pointerdown", "wheel", "contextmenu", "dblclick"].forEach(ev => r.addEventListener(ev, e => e.stopPropagation()));
  r.onclick = e => { const b = e.target.closest("[data-mnrail]"); if (!b) return; e.stopPropagation(); const pal = document.getElementById("v3Pal");
    if (pal && pal.classList.contains("hidden")) { const o = document.getElementById("v3PalOpen"); if (o) o.click(); else if (typeof l3PalToggle === "function") l3PalToggle(); }
    if (typeof l3PalTab === "function") l3PalTab(b.dataset.mnrail); setTimeout(l3muSync, 30); };
}
/* En meny åt gången: Esc och klick utanför stänger */
function l3muKeys() {
  if (l3mu.keys) return; l3mu.keys = true;
  const MENU = "#v3Views, #v3Show, #v3Edit, #v3Help, #v3UiPop, #v3SnapPop, #v3OrigPop, .v3-mn-pop";
  const anyOpen = () => [...document.querySelectorAll(MENU)].some(el => !el.classList.contains("hidden") && el.closest("#view3d"));
  document.addEventListener("keydown", e => { if (e.key !== "Escape" || !document.body.classList.contains("v3-open") || !anyOpen()) return; e.preventDefault(); e.stopPropagation(); l3HideMenus(); }, true);
  document.addEventListener("pointerdown", e => { if (!document.body.classList.contains("v3-open") || !anyOpen()) return; const t = e.target; if (t.closest && t.closest(".v3-dd, .v3-pop, .v3-dlg, .v3-tipbox")) return; l3HideMenus(); }, true);
}
function l3muLayoutExtras() {
  const pop = document.getElementById("v3UiPop"); if (!pop || pop.querySelector(".v3-mn-lay")) return;
  const u = typeof l3UiGet === "function" ? l3UiGet() : { locked: true }, dk = typeof l3dk !== "undefined" && l3dk.on;
  const bridge = document.getElementById("v3Bridge"), con = bridge && /\bon\b|\berr\b/.test(bridge.className);
  const div = document.createElement("div"); div.className = "v3-mn-lay";
  div.innerHTML = `<div class="v3-pop-l">Fönster</div>
    <button type="button" class="v3-mn-it" data-mnl="lock" data-noicon><span class="v3-mn-ic">${uiIcon(u.locked ? "unlock" : "lock")}</span><span class="v3-mn-tx"><b>${u.locked ? "Lås upp layouten" : "Lås layouten"}</b><em>Flytta knappar och rutor</em></span></button>
    <button type="button" class="v3-mn-it ${dk ? "on" : ""}" data-mnl="dock" data-noicon><span class="v3-mn-ic">${uiIcon("sidebar")}</span><span class="v3-mn-tx"><b>Docka högerpanelen</b><em>Bilden hamnar mellan vänster- och högerpanelen</em></span></button>
    ${bridge ? `<div class="v3-pop-l">Avancerat</div><button type="button" class="v3-mn-it ${con ? "on" : ""}" data-mnl="claude" data-noicon><span class="v3-mn-ic">${uiIcon("plug")}</span><span class="v3-mn-tx"><b>${con ? "Koppla från Claude" : "Koppla Claude till 3D-editorn"}</b><em>Kräver bryggan på datorn</em></span></button>` : ""}`;
  pop.appendChild(div);
  div.onclick = e => { const b = e.target.closest("[data-mnl]"); if (!b) return; const a = b.dataset.mnl; l3HideMenus();
    if (a === "lock" && typeof l3UiSetLocked === "function") l3UiSetLocked(!l3UiGet().locked);
    else if (a === "dock" && typeof l3dkToggle === "function") l3dkToggle();
    else if (a === "claude" && bridge) bridge.click(); };
}
function l3muSync() {
  if (!l3mu.built) return;
  l3mu.pops.forEach(({ g, btn, pop }) => {
    btn.classList.toggle("on", !!(g.on && g.on()));
    if (pop.classList.contains("hidden")) btn.setAttribute("aria-expanded", "false");
  });
  const pill = document.getElementById("v3MnPill"), st = l3muPillState();
  if (pill) { pill.classList.toggle("hidden", !st); l3mu.pillEnd = st ? st.end : null; if (st) { const sp = pill.querySelector("span"); if (sp.textContent !== st.t) sp.textContent = st.t; } }
  const pal = document.getElementById("v3Pal"), rail = document.getElementById("v3MnRail"), railOn = !!(pal && rail && pal.classList.contains("hidden") && window.innerWidth >= 701);
  if (rail) { rail.classList.toggle("hidden", !railOn); l3mu.box.classList.toggle("v3-mn-railon", railOn); }
  l3muOverview();
  // Tom 2D-högermeny göms medan 3D är öppet (annars två högerpaneler)
  const rd = document.getElementById("rdock"), rb = rd && rd.querySelector(".rd-body");
  const empty = !rb || ![...rb.children].some(e => e.id !== "n2Tom" && !e.hidden && !e.classList.contains("hidden")), was = document.body.classList.contains("v3-rd-empty");
  document.body.classList.toggle("v3-rd-empty", empty);
  if (was !== empty && typeof l3Resize === "function" && typeof l3 !== "undefined" && l3 && l3.renderer) requestAnimationFrame(() => { l3Resize(); if (typeof l3Render === "function") l3Render(); });
}
/* Högerpanelen "Översikt / Egenskaper": när inget är markerat visas status och nyckeltal, så att panelen står kvar
   (bilden hoppar inte i storlek vid varje markering). Ligger i dockan och göms när dockningen är av. */
function l3muOverview() {
  if (typeof l3dk === "undefined" || !l3dk.ready || !l3dk.body) return;
  let ov = document.getElementById("v3MuOv");
  if (!l3dk.on || window.innerWidth < 701) { if (ov) ov.remove(); return; }
  if (!l3dkPlace._mu) { const p0 = l3dkPlace, f = function () { l3muOvVis(); return p0.apply(this, arguments); }; f._mu = true; window.l3dkPlace = f; try { l3dkPlace = f; } catch (e) { /* global */ } }
  if (!ov) { ov = document.createElement("div"); ov.id = "v3MuOv"; ov.className = "v3-mu-ov v3-docked hidden"; ov.setAttribute("data-noicon", ""); l3dk.body.appendChild(ov); }
  if (ov.parentElement !== l3dk.body) { ov.classList.add("v3-docked"); l3dk.body.appendChild(ov); }
  if (l3muOvVis()) { if (typeof l3dkPlace === "function") l3dkPlace(); return; }
  const now = Date.now(); if (l3mu.ovT && now - l3mu.ovT < 1500) return; l3mu.ovT = now;
  const E = typeof escHtml === "function" ? escHtml : (x => String(x));
  const kpi = []; let status = "";
  try {
    const byId = new Map(items.map(r => [r.id, r])), n = {}, ids = new Set(positions.map(p => p.id));
    ids.forEach(id => { const ph = l3Phase(byId.get(id)); n[ph] = (n[ph] || 0) + 1; });
    const order = [...PHASE_ORDER, "ingen"].filter(k => n[k]);
    status = order.map(k => `<div class="v3-mu-st"><i style="background:${phaseColor(k)}"></i><span>${E(PHASE_LABELS[k] || k)}</span><b>${n[k]}</b></div>`).join("");
  } catch (e) { /* utan tidplan */ }
  try { kpi.push(["Placerade objekt", (typeof placements !== "undefined" ? placements.length : 0)]); } catch (e) { /* */ }
  try { if (typeof l3m !== "undefined") kpi.push(["Mått", l3m.list.length]); } catch (e) { /* */ }
  try { if (typeof l3k !== "undefined") kpi.push(["Kommentarer", l3k.list.length]); } catch (e) { /* */ }
  try { if (l3 && l3.clips) kpi.push(["Snitt", l3.clips.length]); } catch (e) { /* */ }
  const d = (document.getElementById("dateInput") || {}).value || "";
  const html = `<div class="v3-mu-ov-h"><b>Översikt</b><span>${E(d)}</span></div>
    <div class="v3-mu-kpis">${kpi.map(([t, v]) => `<div><b>${v}</b><span>${E(t)}</span></div>`).join("")}</div>
    ${status ? `<div class="v3-mn-h">Status ${E(d)}</div><div class="v3-mu-sts">${status}</div>` : ""}
    <div class="v3-mu-hint">Markera ett objekt så visas dess egenskaper här.</div>`;
  if (ov.innerHTML !== html) ov.innerHTML = html;
}
function l3muOvVis() {   // översikten visas bara när inget annat ligger i högerpanelen; true = den är dold
  const ov = document.getElementById("v3MuOv"); if (!ov || typeof l3dk === "undefined" || !l3dk.body) return true;
  const others = [...l3dk.body.children].some(e => e !== ov && !e.classList.contains("hidden") && e.style.display !== "none" && e.matches(L3DK_SEL));
  if (ov.classList.contains("hidden") !== others) ov.classList.toggle("hidden", others);
  return others;
}
/* ---- Biblioteket: filterchips (en mapp i taget) och objektlista på en rad ---- */
function l3muLibInit() {
  if (typeof l3RenderLib !== "function" || l3RenderLib._mu) return;
  const r0 = l3RenderLib, f = function () { const out = r0.apply(this, arguments); try { l3muLibChips(); } catch (e) { console.warn(e); } return out; };
  f._mu = true; window.l3RenderLib = f; try { l3RenderLib = f; } catch (e) { /* global */ }
  const q = document.getElementById("v3PalSearch"); if (q) q.oninput = () => l3RenderLib();
  l3RenderLib();
}
function l3muLibChips() {
  const lib = document.getElementById("v3Lib"), search = document.getElementById("v3PalSearch"); if (!lib || !search || typeof l3libFolders !== "function") return;
  let row = document.getElementById("v3MuLibChips");
  if (!row) { row = document.createElement("div"); row.id = "v3MuLibChips"; row.className = "v3-mu-chips"; row.setAttribute("data-noicon", ""); search.after(row);
    row.onclick = e => { const b = e.target.closest("[data-muchip]"); if (!b) return; l3mu.libChip = b.dataset.muchip || ""; l3RenderLib(); }; }
  const heads = [...lib.querySelectorAll(".v3-lf[data-lfid]")].filter(h => !h.closest("#v3Mine"));
  const names = new Map(l3libFolders().map(f => [f.id, f.name]));
  const ids = heads.map(h => h.dataset.lfid).filter(id => names.has(id));
  if (l3mu.libChip && !ids.includes(l3mu.libChip)) l3mu.libChip = "";
  const E = typeof escHtml === "function" ? escHtml : (x => String(x)), cur = l3mu.libChip || "";
  const html = `<button type="button" data-muchip="" class="${cur ? "" : "on"}">Alla</button>` + ids.map(id => `<button type="button" data-muchip="${E(id)}" class="${cur === id ? "on" : ""}" title="${E(names.get(id))}">${E(names.get(id))}</button>`).join("");
  if (row.innerHTML !== html) row.innerHTML = html;
  lib.classList.toggle("v3-mu-libf", !!cur);
  heads.forEach(h => { const show = !cur || h.dataset.lfid === cur; h.classList.toggle("v3-mu-off", !show); const nx = h.nextElementSibling; if (nx && nx.classList.contains("v3-pal-items")) nx.classList.toggle("v3-mu-off", !show); });
  if (cur) { const h = heads.find(x => x.dataset.lfid === cur), g = h && h.querySelector(".v3-pal-g"); if (g && g.getAttribute("aria-expanded") !== "true") g.click(); }
}
/* ---- 4D-filtret: aktiva filter som chips (× tar bort), "Visa filtrerat i 3D" enda primärknapp ---- */
function l3muFilterChipsInit() {
  if (typeof l3gaListHtml !== "function" || l3gaListHtml._mu) return;
  const h0 = l3gaListHtml, f = function (acts, P) { const html = h0.apply(this, arguments); try { return l3muFilterChips(html, P); } catch (e) { console.warn(e); return html; } };
  f._mu = true; window.l3gaListHtml = f; try { l3gaListHtml = f; } catch (e) { /* global */ }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-mulf]"); if (!b || typeof l3plSet !== "function" || typeof l3gaP !== "function") return;
    e.preventDefault(); e.stopPropagation();
    const k = b.dataset.mulf, v = b.dataset.muv, lf = { ...(l3gaP().lf || {}) };
    if (k === "__all") Object.keys(lf).forEach(x => delete lf[x]);
    else if (Array.isArray(lf[k])) lf[k] = lf[k].filter(x => x !== v); else delete lf[k];
    l3plSet("lf", lf);
    if (typeof l3plRenderTab === "function") l3plRenderTab();
    if (typeof l3pl !== "undefined" && l3pl.dock && typeof l3plDockRender === "function") l3plDockRender();
  }, true);
}
function l3muFilterChips(html, P) {
  const at = html.indexOf('<div class="v3-fc-r4 v3-ga-fbtns">'); if (at < 0) return html;
  const lf = (P && P.lf) || {}, E = typeof escHtml === "function" ? escHtml : (x => String(x)), L = v => (Array.isArray(v) ? v : v ? [v] : []);
  const BOOL = { hideDone: "Dölj klara", onlyDone: "Endast klara", today: "Endast idag", uncoupled: "Endast ej kopplade" };
  const chips = [];
  ["area", "activity", "contractor"].forEach(k => L(lf[k]).forEach(v => chips.push([k, v, v])));
  if (lf.status) chips.push(["status", "", "Status: " + ((typeof PHASE_LABELS !== "undefined" && PHASE_LABELS[lf.status]) || lf.status)]);
  if (lf.within) chips.push(["within", "", `Startar inom ${Math.round(Number(lf.within) / 7)} v`]);
  Object.keys(BOOL).forEach(k => { if (lf[k] === true) chips.push([k, "", BOOL[k]]); });
  if (!chips.length) return html.replace('<div class="v3-fc-r4 v3-ga-fbtns">', '<div class="v3-fc-r4 v3-ga-fbtns v3-mu-fb">');
  const row = `<div class="v3-mu-chips v3-mu-fchips" data-noicon>${chips.map(([k, v, t]) => `<span class="v3-mu-fc" title="${E(t)}"><span>${E(t)}</span><button type="button" data-mulf="${k}" data-muv="${E(v)}" aria-label="Ta bort filtret ${E(t)}">×</button></span>`).join("")}${chips.length > 1 ? '<button type="button" class="v3-mu-fclr" data-mulf="__all">Rensa alla</button>' : ""}</div>`;
  return html.slice(0, at) + row + html.slice(at).replace('<div class="v3-fc-r4 v3-ga-fbtns">', '<div class="v3-fc-r4 v3-ga-fbtns v3-mu-fb">');
}
/* ---- Namnskyltar i 3D: krockar inte (flyttas upp/ned eller klustras som "+N") och klipps inte i kanterna ---- */
function l3muLabelsInit() {
  if (typeof l3RenderLabels !== "function" || l3RenderLabels._mu) return;
  const r0 = l3RenderLabels, f = function () { const out = r0.apply(this, arguments); try { l3muLabels(); } catch (e) { /* skyltarna är bara visning */ } return out; };
  f._mu = true; window.l3RenderLabels = f; try { l3RenderLabels = f; } catch (e) { /* global */ }
}
function l3muLabels() {
  const host = document.getElementById("v3Labels"); if (!host) return;
  const W = host.clientWidth, H = host.clientHeight, M = 4, placed = [];
  const nodes = [...host.children].filter(e => e.classList.contains("v3-label") && e.style.display !== "none");
  const hit = r => placed.find(q => r.x < q.r.x + q.r.w + 2 && q.r.x < r.x + r.w + 2 && r.y < q.r.y + q.r.h + 1 && q.r.y < r.y + r.h + 1);
  nodes.forEach(el => { if (el._mn) { el._mn = 0; el.removeAttribute("data-more"); } });
  // Markerade först, sedan närmast kameran (poolens ordning)
  nodes.sort((a, b) => (b.classList.contains("on") ? 1 : 0) - (a.classList.contains("on") ? 1 : 0));
  for (const el of nodes) {
    const key = el.className + "|" + el._t; if (el._wk !== key) { el._wk = key; el._w = el.offsetWidth; el._h = el.offsetHeight; }
    const w = el._w || 40, h = el._h || 18, x0 = parseFloat(el.style.left) || 0, y0 = parseFloat(el.style.top) || 0;
    // translate(-50%, -100%): rutan ligger ovanför punkten, centrerad
    let bx = Math.max(M, Math.min(W - w - M, x0 - w / 2)), done = null;
    for (const dy of [0, -(h + 3), h + 3, -2 * (h + 3), 2 * (h + 3)]) {
      const by = Math.max(M, Math.min(H - h - M, y0 - h + dy)), r = { x: bx, y: by, w, h };
      if (!hit(r)) { done = r; break; }
    }
    if (!done) { const r = { x: bx, y: Math.max(M, Math.min(H - h - M, y0 - h)), w, h }, q = hit(r); if (q) { q.n = (q.n || 0) + 1; q.el.setAttribute("data-more", "+" + q.n); q.el._mn = 1; } if (el.style.visibility !== "hidden") el.style.visibility = "hidden"; continue; }
    placed.push({ el, r: done });
    const t = `${Math.round(done.x - (x0 - w / 2))}px ${Math.round(done.y - (y0 - h))}px`;
    if (el.style.translate !== t) el.style.translate = t;
    if (el.style.visibility) el.style.visibility = "";
  }
}
/* Stäng även de nya menyerna när editorn stänger sina */
(function l3muHook() {
  const wrap = () => {
    if (typeof l3HideMenus !== "function" || l3HideMenus._mn) return !!(typeof l3HideMenus === "function");
    const h0 = l3HideMenus; const h = function () { h0.apply(this, arguments); document.querySelectorAll(".v3-mn-pop").forEach(p => p.classList.add("hidden")); document.querySelectorAll(".v3-mn-btn[aria-expanded]").forEach(b => b.setAttribute("aria-expanded", "false")); };
    h._mn = true; window.l3HideMenus = h; try { l3HideMenus = h; } catch (e) { /* function-deklaration: window-tilldelningen räcker */ }
    return true;
  };
  const t = setInterval(() => { wrap(); if (l3muBuild() || l3mu.built) { t0 = t0 || Date.now(); if (document.getElementById("v3GridBtn") || Date.now() - t0 > 8000) clearInterval(t); } }, 250); let t0 = 0;
  // Knappar som andra filer lägger till senare (Rutnät, 3D-text, Punkter …) är dolda med CSS och nås via menyerna.
})();

/* ---------------------------------------------------------------------
   Steg 5: dialogerna. Esc stänger den senast öppnade 3D-dialogen (inte bara de fem
   som l3DialogKey känner till), och X-knappen blir en linjeikon.
   --------------------------------------------------------------------- */
(function l3muDlgHook() {
  const wrap = () => {
    if (typeof l3Dlg !== "function") return false; if (l3Dlg._mu) return true;
    const d0 = l3Dlg; const d = function (id) { const el = d0.apply(this, arguments); try { el.dataset.muT = String(Date.now()); const x = el.querySelector(".v3-dlg-h .v3-x"); if (x && !x.querySelector("svg") && typeof uiIcon === "function") { x.innerHTML = uiIcon("x"); x.setAttribute("aria-label", "Stäng"); } } catch (e) { /* ignore */ } return el; };
    d._mu = true; window.l3Dlg = d; try { l3Dlg = d; } catch (e) { /* function-deklaration */ }
    return true;
  };
  const t = setInterval(() => { if (wrap()) clearInterval(t); }, 300);
  const newest = () => { const open = [...document.querySelectorAll("#view3d .v3-dlg:not(.hidden)")].filter(d => d.offsetParent !== null && d.id); open.sort((x, y) => (+y.dataset.muT || 0) - (+x.dataset.muT || 0)); return open[0]; };
  const wrapKey = () => {
    if (typeof l3DialogKey !== "function") return false; if (l3DialogKey._mu) return true;
    const k0 = l3DialogKey; const k = function (e) {
      if (e && e.key === "Escape" && !(typeof l3 !== "undefined" && (l3.dlgPick || l3.clipPick))
        && ![...document.querySelectorAll("#view3d .v3-pop, #view3d .v3-mn-pop")].some(p => !p.classList.contains("hidden") && p.offsetParent !== null)) {
        const d = newest(); if (d && typeof l3DlgClose === "function" && l3DlgClose(d.id)) return true;
      }
      return k0.apply(this, arguments);
    };
    k._mu = true; window.l3DialogKey = k; try { l3DialogKey = k; } catch (e) { /* function-deklaration */ }
    return true;
  };
  const t2 = setInterval(() => { if (wrapKey()) clearInterval(t2); }, 300);
})();

/* ---------------------------------------------------------------------
   Steg 6: 2D-menyn i samma stil (CSS i style#uiMenus2dCss). Här bara det som kräver
   markup: ikoner i zoomraden och "Ny arbetsyta" som ikonknapp bredvid arbetsytevalet.
   --------------------------------------------------------------------- */
function ui2dInit() {
  if (typeof uiIcon !== "function" || ui2dInit.done) return; ui2dInit.done = true;
  const set = (id, ico, lbl) => { const b = document.getElementById(id); if (!b) return; b.innerHTML = uiIcon(ico) + (lbl ? `<span>${lbl}</span>` : ""); if (!b.getAttribute("aria-label")) b.setAttribute("aria-label", b.title || lbl || ""); };
  set("btnZoomIn", "plus"); set("btnZoomOut", "minus");
  const np = document.getElementById("btnNewPlan");
  if (np) { np.classList.add("ui-mu-ic"); np.innerHTML = uiIcon("plus") + "<span>Ny arbetsyta</span>"; np.setAttribute("aria-label", "Ny arbetsyta"); np.title = "Ny arbetsyta: skapa en ny arbetsyta från en PDF-ritning"; }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ui2dInit); else ui2dInit();
