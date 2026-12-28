/* Lägesplanen i 3D – en 3D-editor för etableringen (Victors önskemål 2026-10-08: "riktigt
   användarvänlig, alla grundverktyg extremt robusta, snygga och lätta att använda").
   Visar arbetsytans PDF som mark (via kalibreringen), de planerade objekten i statusfärg vid valt
   datum (lådor, genomskinliga, konturer eller dolda), den riktiga byggnaden från TC (lagesplan-3dbuild.js)
   och etableringen från Placera i 3D med riktig geometri.
   Redigering: välj (även flera med Skift), handtag, Flytta/Vrid/Rikta/Mät med fästpunkter
   (lagesplan-3dtools.js), piltangenter, kopiera/klistra in/duplicera, ta bort med ångra, ångra/gör om,
   högerklick- och långtrycksmeny, egenskapspanel med mått och 4D-koppling, standardvyer och fokus,
   namnetiketter, statusförklaring och hjälp. Allt sparas automatiskt i plan_placements.json (via
   place3d.js, samma fil som i 4D-planering); "Spara som IFC" körs av 4D-planering.
   three.js r147 ligger i vendor/three och laddas först när 3D-vyn öppnas. Koordinaterna räknas
   relativt kalibreringens första punkt (stora SWEREF-tal tål inte 32-bitarsgrafik). */

const L3_SCRIPTS = ["vendor/three/three.min.js", "vendor/three/OrbitControls.js", "vendor/three/TransformControls.js?v=2", "vendor/three/three-mesh-bvh.js"];
let l3 = null;
let l3Loading = null;
let l3PalToggle = null; // visa/dölj vänstermenyn (Ctrl+B)

const L3_ICO = (() => {
  const s = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  return {
    back: s('<path d="M15 18l-6-6 6-6"/>'),
    select: s('<path d="M5 3l14 8-6 2-3 6z"/>'),
    move: s('<path d="M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3"/>'),
    rotate: s('<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>'),
    align: s('<path d="M4 20h16"/><path d="M6 16l10-10"/><path d="M14 6h2v2"/>'),
    measure: s('<path d="M3 17l14-14 4 4-14 14z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>'),
    undo: s('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
    redo: s('<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'),
    sun: s('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>'),
    fit: s('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    analys: s('<path d="M4 20h16"/><rect x="5" y="11" width="3.4" height="9" rx=".8"/><rect x="10.3" y="5" width="3.4" height="15" rx=".8"/><rect x="15.6" y="14" width="3.4" height="6" rx=".8"/>'),
    camera: s('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>'),
    cube: s('<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/>'),
    eye: s('<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>'),
    eyeOff: s('<path d="M17.9 17.9A10 10 0 0 1 12 19c-7 0-11-7-11-7a18 18 0 0 1 5.1-5.9M9.9 4.2A9 9 0 0 1 12 4c7 0 11 7 11 7a18 18 0 0 1-2.2 3.2M1 1l22 22"/>'),
    isolate: s('<rect x="7" y="7" width="10" height="10" rx="1"/><path d="M3 3h3M3 3v3M21 3h-3M21 3v3M3 21h3M3 21v-3M21 21h-3M21 21v-3"/>'),
    multi: s('<path d="M4 4l7 4-3 1-1.5 3z"/><rect x="12" y="12" width="9" height="9" rx="2"/><path d="M16.5 14.5v4M14.5 16.5h4"/>'),
    group: s('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M17.5 14v7M14 17.5h7"/>'),
    upload: s('<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 20h16"/>'),
    help: s('<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4"/><path d="M12 17h.01"/>'),
    trash: s('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>'),
    copy: s('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'),
    down: s('<path d="M12 4v14M6 12l6 6 6-6"/><path d="M4 21h16"/>'),
    focus: s('<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'),
    scissors: s('<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>'),
    search: s('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
    pen: s('<path d="M4 19l6-9 4 5 6-10"/><circle cx="4" cy="19" r="1.6"/><circle cx="20" cy="5" r="1.6"/>'),
    model: s('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/><path d="M12 3v5" stroke-dasharray="2 2"/>'),
    edit: s('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    building: s('<path d="M4 21V5l8-3 8 3v16"/><path d="M9 21v-5h6v5M8 8h2M14 8h2M8 12h2M14 12h2"/>'),
  };
})();

function l3LoadScripts() {
  if (window.THREE && THREE.TransformControls && window.MeshBVHLib) return Promise.resolve();
  if (l3Loading) return l3Loading;
  // Alla hämtas samtidigt men körs i ordning (async = false) – i stället för en i taget.
  l3Loading = Promise.all(L3_SCRIPTS.map(src => new Promise((res, rej) => {
    const s = document.createElement("script"); s.src = src; s.async = false; s.onload = res; s.onerror = () => rej(new Error("Kunde inte ladda " + src));
    document.head.appendChild(s);
  }))).then(() => {});
  l3Loading.catch(() => { l3Loading = null; });
  l3Loading.then(l3BvhInit, () => {});
  return l3Loading;
}
/* Snabba träffar mot stora modeller (Victor 2026-10-10: "hackigt när jag snurrar"): three-mesh-bvh (MIT)
   bygger ett rumsligt index per byggnadsbit, så att en träff under markören tar under en millisekund i
   stället för att prova miljontals trianglar. Utan index (eller medan det byggs) används vanlig träff. */
function l3BvhInit() {
  if (!window.MeshBVHLib || !window.THREE || THREE.BufferGeometry.prototype.computeBoundsTree) return;
  THREE.BufferGeometry.prototype.computeBoundsTree = MeshBVHLib.computeBoundsTree;
  THREE.BufferGeometry.prototype.disposeBoundsTree = MeshBVHLib.disposeBoundsTree;
  const accel = MeshBVHLib.acceleratedRaycast;
  // Träffar använder alltid den fulla indexlistan (den förenklade bilden gäller bara medan kameran rör sig).
  THREE.Mesh.prototype.raycast = function (rc, hits) { if (this.userData.l3b && this.userData.l3b.lodOn && typeof l3lodRestoreMesh === "function") { l3lodRestoreMesh(this); if (typeof l3lod !== "undefined") l3lod.level = -1; if (typeof l3Render === "function") l3Render(); } return accel.call(this, rc, hits); };
}
/* Indexen byggs en bit i taget när sidan är ledig, så att inläsningen inte hackar. */
const l3BvhQueue = [];
let l3BvhBusy = false;
function l3BvhSchedule(mesh) {
  if (!mesh || !mesh.geometry || !THREE.BufferGeometry.prototype.computeBoundsTree) return;
  if (typeof lowMemDevice !== "undefined" && lowMemDevice && mesh.userData && mesh.userData.l3b) return; // iPhone/iPad: rumsligt index tar för mycket minne (träffar går ändå, bit för bit)
  if (mesh.geometry.boundsTree) mesh.geometry.disposeBoundsTree();
  if (typeof l3mtBvhDefer === "function" && l3mtBvhDefer(mesh)) return; // Montageordningen: det rumsliga indexet byggs först när uppspelningen/reglaget stannat
  if (!l3BvhQueue.includes(mesh)) l3BvhQueue.push(mesh);
  if (l3BvhBusy) return;
  l3BvhBusy = true;
  const idle = window.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 12 }), 16));
  const step = dl => {
    // Ett indexbygge tar 0,1–1 s och går inte att avbryta: det väntar tills kameran stått stilla en stund (inget hack under rörelse).
    if (typeof l3CamLast !== "undefined" && (l3CamLast.moving || performance.now() - (l3CamLast.lastMove || 0) < 600)) { setTimeout(() => idle(step), 300); return; }
    const later = [];
    while (l3BvhQueue.length && (!dl || dl.timeRemaining() > 4)) {
      const m = l3BvhQueue.shift();
      // Biten ligger inte i scenen ännu (modellen byggs i omgångar): försök igen om en stund.
      if (!m.parent && (m.userData.bvhTry = (m.userData.bvhTry || 0) + 1) < 80) { later.push(m); continue; }
      try { if (typeof l3lodRestoreMesh === "function") l3lodRestoreMesh(m); if (m.parent && m.geometry && m.geometry.index && !m.geometry.boundsTree) m.geometry.computeBoundsTree({ maxLeafTris: 16 }); } catch (e) { console.warn("BVH", e); }
      if (!dl) break;
    }
    if (later.length) { l3BvhQueue.push(...later); setTimeout(() => idle(step), 250); return; }
    if (l3BvhQueue.length) idle(step); else l3BvhBusy = false;
  };
  idle(step);
}

/* PDF-punkt -> modellens XY (inversen av modelToPdf). */
function l3PdfToModel(px, py) {
  const [m1, m2] = plan.calib.model, [p1, p2] = plan.calib.pdf;
  const mx = m2[0] - m1[0], my = m2[1] - m1[1], qx = p2[0] - p1[0], qy = p2[1] - p1[1];
  const d = mx * mx + my * my, ar = (qx * mx + qy * my) / d, ai = (qy * mx - qx * my) / d, n = ar * ar + ai * ai;
  const dx = px - p1[0], dy = py - p1[1];
  return [m1[0] + (ar * dx + ai * dy) / n, m1[1] + (ar * dy - ai * dx) / n];
}

// ---------------------------------------------------------------------
// Inställningar (per webbläsare)
// ---------------------------------------------------------------------
const L3_PREFS_KEY = "lagesplan-3d-prefs";
const L3_PREFS_DEFAULT = { anim: true, plan: false, objs: "hidden", labels: true, legend: true, snap: true, step: "0.5", pal: true, mouse: "tekla", ortho: false, autoRot: true, actOutline: false, bubOn: false, bubClick: true, startToday: true, bubScope: "auto", bubMax: 30, sceneEdl: typeof lowMemDevice !== "undefined" && lowMemDevice ? 0 : 50 };   // skuggningen är tänd från början på dator
if (typeof lowMemDevice !== "undefined" && lowMemDevice) L3_PREFS_DEFAULT.signsOff = true; // iPhone/iPad: skyltarna (en bild per objekt) är släckta från början – tänds med Skyltar i menyn
function l3Prefs() {
  if (l3 && l3.prefs) return l3.prefs;
  try { return { ...L3_PREFS_DEFAULT, ...JSON.parse(localStorage.getItem(L3_PREFS_KEY) || "{}") }; } catch (e) { return { ...L3_PREFS_DEFAULT }; }
}
/* Animationer av/på: CSS-rörelserna (paneler, toasts, laddning) följer klassen v3-noanim på sidan. */
function l3AnimClass() { const off = (typeof l3moOK === "function" ? !l3moOK() : false); document.body.classList.toggle("v3-noanim", off); }
function l3SetPref(k, v) {
  const p = l3Prefs(); p[k] = v; if (l3) l3.prefs = p;
  try { localStorage.setItem(L3_PREFS_KEY, JSON.stringify(p)); } catch (e) { /* privat läge */ }
  if ((k === "pcEdl" || k === "sceneEdl") && typeof l3EdlBtn === "function") l3EdlBtn();
}

// ---------------------------------------------------------------------
// Öppna / stänga
// ---------------------------------------------------------------------
async function open3d() {
  l3AnimClass();
  if (!plan) { alert("Välj en arbetsyta först."); return; }
  if (!plan.calib) { alert("Arbetsytan behöver kalibreras mot 3D-modellen först (Zoner → Kalibrera mot 3D). Annars vet 3D-vyn inte var planen ligger."); return; }
  if (token) settings.githubToken = token; // 3D-biblioteket och modellerna: alltid den aktiva token (en gammal sparad gav 401)
  if (typeof l3StartApplyPrefs === "function") l3StartApplyPrefs(); // startvyns visningsval före gränssnittet byggs
  const box = l3Dom();
  box.classList.remove("hidden");
  document.body.classList.add("v3-open"); // fältlägets flytande knappar och ark (iPhone) göms under 3D
  // Smal skärm (iPad): lägesplanens meny göms medan 3D är öppen – datumet finns i 3D-vyns nederkant.
  // 3D-vyn får hela bredden: lägesplanens meny göms medan 3D är öppen (datumet finns i 3D-vyns nederkant).
  if (typeof setSideHidden === "function" && !$("layout").classList.contains("side-hidden")) { setSideHidden(true); box.dataset.hidSide = "1"; }
  // iPhone/smal skärm: biblioteket börjar ihopfällt (öppnas med ＋ Lägg till) så att modellen syns.
  if (window.innerWidth < 700) { const pal = box.querySelector("#v3Pal"), po = box.querySelector("#v3PalOpen"); if (pal && po) { pal.classList.add("hidden"); po.classList.remove("hidden"); } }
  // Tidslinjen börjar alltid på dagens datum när 3D-vyn startas (Victor 2026-11-11).
  if (l3Prefs().startToday !== false) { const di = $("dateInput"), t0 = todayIso(); if (di && di.value !== t0) { di.value = t0; if (typeof syncSliderFromDate === "function") syncSliderFromDate(); if (typeof onDateChanged === "function") try { onDateChanged(); } catch (e) { /* 2D-vyn ritas om vid behov */ } } }
  l3SyncDate();
  l3Status("Laddar 3D…");
  const T0 = performance.now(), tm = {}, lap = (k, t) => { tm[k] = performance.now() - t; };
  const step = (label, f) => { if (typeof bootSet === "function") bootSet(label, f); };
  try {
    let t = performance.now();
    step("Laddar 3D-motorn…", 0.97);
    await l3LoadScripts(); lap("skript", t);
    if (!l3) l3Init(box);
    else if (l3.planId !== plan.id) { const [m1] = plan.calib.model; l3.O = [m1[0], m1[1], m1[2] || 0]; }
    l3.planId = plan.id;
    if (typeof l3vLoad === "function") l3vLoad(true);   // projektets delade sparade vyer
    l3SaveState("ok");
    // Marken (ritningen) byggs samtidigt som etableringen hämtas.
    t = performance.now();
    const pPlan = l3BuildPlan().then(() => lap("mark", t));
    step("Hämtar etableringen…", 0.98);
    const t2 = performance.now();
    if (typeof place3dLoad === "function") await place3dLoad({ fresh: true, editor: true });
    lap("etablering", t2);
    const t3 = performance.now();
    step("Förbereder modellerna…", 0.99);
    if (typeof placeModelsPrepare === "function") await placeModelsPrepare();
    lap("modeller", t3);
    await pPlan;
    if (typeof l3sEnter === "function") l3sEnter(); // 2D-lagren släckta i 3D (2D-läget sparas undan)
    if (typeof l3sRefresh === "function") l3sRefresh(0); // 2D-lagren och DXF
    if (typeof l3mLoad === "function") l3mLoad().catch(e => console.warn(e)); // sparade mått
    if (typeof l3dayLoad === "function") l3dayLoad().catch(e => console.warn(e)); // dagsplanering
    if (typeof l3kLoad === "function") l3kLoad().catch(e => console.warn(e)); // kommentarer
    if (typeof l3aLoad === "function") l3aLoad().catch(e => console.warn(e)); // mappar för kommentarer och mått
    if (typeof l3phBuild === "function") l3phBuild(); // fotomarkörerna
    l3BuildObjects();
    if (typeof l3bRebuild === "function") l3bRebuild();
    // Byggnaden som var tänd förra gången: direkt ur cachen (versionen kontrolleras i bakgrunden).
    if (typeof l3bRestore === "function" && !l3b.models.length && !l3b.busy) setTimeout(() => l3bRestore().catch(e => console.warn(e)), 0);
    if (typeof l3pcRestore === "function" && !l3pc.clouds.length) setTimeout(() => l3pcRestore().catch(e => console.warn(e)), 0); // punktmolnen ur cachen
    l3BuildPlacements();
    l3Frame(false);
    l3RenderLib();
    l3SelectIds([]);
    if (typeof l3SetTool === "function") l3SetTool("select");
    l3RenderLegend(); l3UndoBtns(); l3RenderObjList(); if (typeof l3RenderSnapBar === "function") l3RenderSnapBar();
    // Var tiden gick (syns i historiken, F2) – så att det går att se vad som är långsamt.
    const sec = x => (x / 1000).toFixed(1).replace(".", ",") + " s";
    console.info("3D öppnad", tm);
    if (typeof l3StartApply === "function") l3StartApply();
    l3Status(`3D-vyn öppnad på ${sec(performance.now() - T0)} (${Object.entries(tm).map(([k, v]) => `${k} ${sec(v)}`).join(", ")}).`);
    l3Status(`${positions.length ? positions.length + " planerade objekt" : "Inga objektpositioner – hämta dem under Zoner, eller visa byggnaden (Visa → Byggnad)"} · ${placements.length} etableringsobjekt. Tryck på ett objekt för att välja det – högerklicka eller håll inne för fler val.`);
  } catch (e) { l3Status("3D-vyn kunde inte öppnas: " + e.message, true); console.error(e); }
  l3Resize(); l3Render();
}
function close3d() {
  if (typeof l3rkStoppa === "function") l3rkStoppa();   // så att läget den hann till sparas
  if (typeof l3spClose === "function" && typeof l3sp !== "undefined" && l3sp.open) l3spToggle(false);
  if (typeof l3w !== "undefined" && l3w.on) l3wExit(true);
  document.body.classList.remove("v3-open");
  if (typeof l3sLeave === "function") l3sLeave(); // 2D-lagren som de var i 2D
  const box = document.getElementById("view3d");
  if (box) box.classList.add("hidden");
  if (box && box.dataset.hidSide === "1" && typeof setSideHidden === "function") { setSideHidden(false); box.dataset.hidSide = ""; }
  if (l3) { l3.gizmo.detach(); l3.addType = null; l3HideMenus(); if (typeof l3ToolCancel === "function") l3ToolCancel(); }
  if (typeof placeSaveNow === "function") placeSaveNow().then(l3NotifyOpener).catch(() => {});
}

// ---------------------------------------------------------------------
// Gränssnittet
// ---------------------------------------------------------------------
function l3Dom() {
  let box = document.getElementById("view3d");
  if (box) return box;
  const P = l3Prefs(), I = L3_ICO;
  const tool = (t, ico, label, key, title) => `<button type="button" data-v3tool="${t}" ${t === "measure" ? 'id="v3Measure"' : ""} title="${title} (${key})">${ico}<span>${label}</span></button>`;
  box = document.createElement("div");
  box.id = "view3d"; box.className = "hidden";
  box.innerHTML = `<div class="v3-bar">
      <button type="button" id="v3Close" class="v3-ghost" title="Tillbaka till lägesplanen">${I.back}<span>2D</span></button>
      <div class="v3-seg">
        ${tool("select", I.select, "Välj", "V", "Välj objekt (Skift = flera) och dra i handtagen")}
        ${tool("move", I.move, "Flytta", "M", "Flytta punkt till punkt: tryck en punkt på objektet och sedan dit den ska. Fäster mot hörn, kantmitter och axlar – skriv ett avstånd och Enter")}
        ${tool("rotate", I.rotate, "Vrid", "Q", "Vrid: vridpunkt, utgångsriktning, ny riktning. Fäster var 15:e grad – skriv en vinkel och Enter")}
        ${tool("align", I.align, "Rikta", "A", "Rikta kant mot kant: två punkter på objektets kant, sedan två på kanten det ska ligga mot")}
        ${tool("measure", I.measure, "Mät", "T", "Mät avstånd mellan två punkter (fäster mot hörn och kanter). F = Snabbmått")}
        ${tool("draw", I.pen, "Rita", "D", "Rita linjer, rektanglar, cirklar, bågar och polygoner direkt i 3D – skriv mått och Enter")}
        ${tool("model", I.model, "Modellera", "X", "Push/Pull och Offset på ritade ytor och på ytor i modellen")}
        <button type="button" id="v3Multi" class="v3-multi" aria-pressed="false" title="Markera flera: varje tryck lägger till eller tar bort objekt (samma som Skift/Ctrl)">${I.multi}<span>Flera</span></button>
      </div>
      <div class="v3-seg">
        <button type="button" id="v3Undo" title="Ångra (Ctrl+Z)">${I.undo}</button>
        <button type="button" id="v3Redo" title="Gör om (Ctrl+Y)">${I.redo}</button>
      </div>
      <div class="v3-dd">
        <button type="button" id="v3EditBtn" class="v3-ghost" title="Redigera">${I.edit}<span>Redigera</span></button>
        <div class="v3-pop hidden" id="v3Edit">
          <button type="button" data-v3cmd="cspec">Kopiera special… <kbd></kbd></button>
          <button type="button" data-v3cmd="mspec">Flytta special…</button>
          <hr/>
          <button type="button" data-v3cmd="dup">Duplicera <kbd>Ctrl+D</kbd></button>
          <button type="button" data-v3cmd="copy">Kopiera <kbd>Ctrl+C</kbd></button>
          <button type="button" data-v3cmd="paste">Klistra in <kbd>Ctrl+V</kbd></button>
          <button type="button" data-v3cmd="drop">Ställ på ytan</button>
          <button type="button" data-v3cmd="union" title="Slå ihop markerade solider som går i varandra till ett objekt">Sammanfoga markerade</button>
          <button type="button" data-v3cmd="del">Ta bort <kbd>Delete</kbd></button>
          <hr/>
          <button type="button" data-v3cmd="all">Markera alla <kbd>Ctrl+A</kbd></button>
          <button type="button" data-v3cmd="similar">Markera alla av samma typ</button>
          <hr/>
          <button type="button" data-v3cmd="hide">Dölj markerade <kbd>H</kbd></button>
          <button type="button" data-v3cmd="iso">Visa bara markerade <kbd>I</kbd></button>
          <button type="button" data-v3cmd="showall">Visa alla <kbd>U</kbd></button>
          <hr/>
          <button type="button" data-v3cmd="clash">Kollisionskontroll…</button>
        </div>
      </div>
      <button type="button" id="v3ClipBtn" class="v3-ghost" title="Snitt: tryck på en yta där modellen ska skäras">${I.scissors}<span>Snitt</span></button>
      <button type="button" id="v3AnBtn" class="v3-ghost" title="Analys: mängdning, lutning, massegenskaper, fria avstånd, jämför modeller, smart markering, tidslinje">${I.analys}<span>Analys</span></button>
      <button type="button" id="v3SunBtn" class="v3-ghost" title="Solstudie: solens läge och skuggor för valt datum och klockslag, solbana, skuggbilder och soltimmar">${I.sun}<span>Sol</span></button>
      <button type="button" id="v3PhotoBtn" class="v3-ghost" title="Lägg till foto: placeras enligt fotots GPS, annars trycker du där det är taget">${I.camera}<span>Foto</span></button>
      <span class="v3-grow"></span>
      <button type="button" id="v3LaunchBtn" class="v3-ghost v3-launchbtn" title="Snabbsök kommando (Ctrl+K)">${I.search}<span>Sök kommando</span><kbd>Ctrl+K</kbd></button>
      <button type="button" id="v3Fit" class="v3-ghost" title="Visa allt (Home)">${I.fit}<span>Översikt</span></button>
      <div class="v3-dd">
        <button type="button" id="v3ViewsBtn" class="v3-ghost" title="Standardvyer">${I.cube}<span>Vyer</span></button>
        <div class="v3-pop hidden" id="v3Views">
          <div class="v3-vgrid">
            <button type="button" data-v3view="iso" title="3D-översikt">3D</button>
            <button type="button" data-v3view="top" title="Uppifrån (plan)">Uppifrån</button>
            <button type="button" data-v3view="n">Norr</button>
            <button type="button" data-v3view="s">Söder</button>
            <button type="button" data-v3view="e">Öster</button>
            <button type="button" data-v3view="w">Väster</button>
          </div>
          <button type="button" data-v3view="sel">Zooma till markerat (F)</button>
          <button type="button" data-v3view="plan">Plan ↔ 3D <kbd>Ctrl+P</kbd></button>
          <div class="v3-vchk"><label class="v3-chk v3-pop-row" title="Små rörelser vid markering, mått, snitt och paneler. Stängs av automatiskt med Minska rörelser i systemet."><input type="checkbox" id="v3Anim" ${P.anim !== false ? "checked" : ""} /> Animationer</label><label class="v3-chk v3-pop-row"><input type="checkbox" id="v3Ortho" ${P.ortho ? "checked" : ""} /> Parallell projektion</label></div>
          <details class="v3-vd"><summary>Verktyg</summary>
            <button type="button" id="v3ClBtn" class="v3-pop-row" style="text-align:left" title="Tillfälliga linjer att förhålla sig till (construction lines)">📐 Hjälplinjer…</button>
            <button type="button" id="v3RebarBtn" class="v3-pop-row" style="text-align:left" title="Armeringsförslag och manuell armering – experimentell funktion">🧱 Armering (experimentell)…</button>
            <button type="button" data-v3view="center">Rotationscentrum… <kbd>V</kbd></button>
            <button type="button" data-v3view="walk" title="Släpp ner kameran i ögonhöjd och gå runt med W/A/S/D">Gå runt (WASD)…</button>
            <button type="button" data-v3view="mont" title="Planera och spela upp en montageordning här i editorn och exportera den som HTML – utan Trimble Connect">Montageordning…</button>
          </details>
          <details class="v3-vd" open><summary>Sparade vyer</summary>
            <div id="v3SavedViews"></div>
            <div class="v3-sv-new"><input type="text" id="v3SvName" placeholder="Namn, t.ex. Infart" maxlength="40" /><button type="button" id="v3SvSave" title="Direktspar – sparar med senast valda delar">Spara vy</button><button type="button" id="v3SvOpt" title="Välj vad som ska sparas: snitt, mått, modeller, punktmoln, datum…">Val…</button></div>
          </details>
          <details class="v3-vd" id="v3TcvD"><summary>Vyer från Trimble Connect<span class="v3-tcv-b"><button type="button" id="v3TcvAll" title="Hämta alla TC-vyer till Sparade vyer">Alla</button><button type="button" id="v3TcvRef" title="Läs om listan från Trimble Connect">↻</button></span></summary>
            <div id="v3TcViews"></div>
          </details>
          <details class="v3-vd"><summary>Startvy</summary>
            <div class="v3-sv-new"><button type="button" id="v3SvStart" title="Sparar exakt det du ser och har ikryssat nu: kamera, snitt, vad som syns, datum, 3D-läge, tidplan, färger, bubblor, film och Gantt – och lägger tillbaka det varje gång 3D-editorn öppnas">Spara som startvy</button><button type="button" id="v3SvStartClr" title="Ta bort startvyn">Ta bort</button></div>
            <div class="v3-pal-hint" id="v3SvStartInfo"></div>
          </details>
        </div>
      </div>
      <div class="v3-dd">
        <button type="button" id="v3ShowBtn" class="v3-ghost" title="Vad som visas">${I.eye}<span>Visa</span></button>
        <div class="v3-pop v3-show hidden" id="v3Show">
          <div id="v3OrigIn" class="v3-orig-in"></div>
          ${typeof l3vmHtml === "function" ? l3vmHtml() : ""}
          <div class="v3-pop-l">Byggnad</div>
          <div id="v3BldgBox"><button type="button" id="v3BldgBtn" class="v3-wide">${I.building} Visa byggnaden från Trimble Connect…</button></div>
          <div class="v3-pop-l">Övrigt</div>
          <label class="v3-chk"><input type="checkbox" id="v3LabelsChk" ${P.labels ? "checked" : ""} /> Namn på etableringen</label>
          <label class="v3-chk"><input type="checkbox" id="v3LegendChk" ${P.legend ? "checked" : ""} /> Statusförklaring</label>
          <label class="v3-chk" title="Lägesplanens foton där de togs"><input type="checkbox" id="v3ShowPhotos" ${P.photos3d === true ? "checked" : ""} /> Foton</label>
          <label class="v3-chk"><input type="checkbox" id="v3PalChk" ${P.pal ? "checked" : ""} /> Panelen till vänster</label>
          <div class="v3-pop-l">Bakgrund</div>
          <div class="v3-bgrow"><input type="color" id="v3BgCol" value="${/^#[0-9a-f]{6}$/i.test(P.bgColor || "") ? P.bgColor : "#f7f8fa"}" title="Bakgrundsfärg (överkant vid gradient) – tryck för färghjulet" /><input type="color" id="v3BgCol2" class="${P.bgGrad ? "" : "hidden"}" value="${/^#[0-9a-f]{6}$/i.test(P.bgColor2 || "") ? P.bgColor2 : "#dfe7ef"}" title="Nederkant av gradienten" /><span class="v3-bgsw">${[["#f7f8fa", "Ljus"], ["#e2e8f0", "Grå"], ["#94a3b8", "Mellan"], ["#334155", "Mörk"], ["#0b1220", "Svart"], ["#cfe8ff", "Himmel"]].map(([c, t]) => `<button type="button" data-bg="${c}" title="${t}" style="background:${c}"></button>`).join("")}</span><button type="button" class="v3-link" id="v3BgReset">Standard</button></div>
          <label class="v3-lay-sw-row" title="Färgövergång uppifrån och ned, som i Tekla"><span>Gradient (som i Tekla)</span><span class="v3-lay-sw"><input type="checkbox" role="switch" id="v3BgGrad" ${P.bgGrad ? "checked" : ""} /><i></i></span></label>
          <div class="v3-bgrow v3-bggr ${P.bgGrad ? "" : "hidden"}" id="v3BgGrRow"><span class="v3-bgsw">${[["#6d8bb0", "#dfe7ef", "Tekla"], ["#7fb2e5", "#eaf3fb", "Himmel"], ["#cbd5e1", "#f8fafc", "Ljusgrå"], ["#0b1220", "#3b4a63", "Natt"], ["#1e293b", "#94a3b8", "Skiffer"], ["#e0d2b4", "#faf6ec", "Sand"]].map(([a, b, t]) => `<button type="button" data-bgg="${a},${b}" title="${t}" style="background:linear-gradient(${a},${b})"></button>`).join("")}</span></div>
          <div class="v3-pop-l">Djup</div>
          <label class="v3-lay-sw-row" title="Mörkar ytor som ligger bakom sina grannar (som i Trimble Connect) så att kanter och former syns – även utan punktmoln"><span>Djupskuggning</span><span class="v3-lay-sw"><input type="checkbox" role="switch" id="v3SceneEdl" ${Number(P.sceneEdl) > 0 ? "checked" : ""} /><i></i></span></label>
          <label class="v3-field v3-sm-range ${Number(P.sceneEdl) > 0 ? "" : "hidden"}" id="v3SceneEdlRow"><span>Styrka <b id="v3SceneEdlV">${Number(P.sceneEdl) > 0 ? P.sceneEdl : 50} %</b></span><input type="range" min="5" max="100" step="5" id="v3SceneEdlR" value="${Number(P.sceneEdl) > 0 ? P.sceneEdl : 50}" /></label>
          ${typeof l3biHtml === "function" ? l3biHtml() : ""}
          <div class="v3-pop-l">Mus</div>
          <div class="v3-segs">${[["tekla", "Som i Tekla"], ["standard", "Standard"]].map(([k, l]) => `<button type="button" data-v3mouse="${k}" class="${(P.mouse || "tekla") === k ? "on" : ""}">${l}</button>`).join("")}</div>
          <label class="v3-chk" title="Som Teklas automatiska rotationscentrum: vyn roteras kring punkten där du trycker ner"><input type="checkbox" id="v3AutoRot" ${P.autoRot !== false ? "checked" : ""} /> Rotera kring punkten under markören</label>
          <div class="v3-pop-hint" id="v3MouseHint"></div>
          <div class="v3-pop-l">Ritning</div>
          <label class="v3-chk" style="display:none"><input type="checkbox" id="v3ShowPlan" ${P.plan ? "checked" : ""} /> Ritningen (PDF) som mark</label>
          <label class="v3-pop-row v3-planop" title="Ritningens täckning i 3D">Täckning <input type="range" id="v3PlanOp" min="10" max="100" step="5" value="${P.planOp || 100}" /></label>
        </div>
      </div>
      <button type="button" id="v3HelpBtn" class="v3-ghost" title="Hjälp och kortkommandon (?)">${I.help}<span>Hjälp</span></button>
      <button type="button" id="v3DockBtn" class="v3-ghost" title="Docka högermenyerna: bilden hamnar mellan vänster- och högermenyn (som i Tekla). Dra i kolumnens kant för att ändra bredd"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg><span>Docka</span></button>
      <button type="button" id="v3DlIfc" class="v3-ghost" title="Ladda ner etableringen som IFC till datorn (utan Trimble Connect) – markerade objekt, annars allt"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 19h16"/></svg><span>IFC till datorn</span></button>
      <button type="button" id="v3SaveIfc" class="v3-primary" title="Etableringen som IFC i Trimble Connect (görs av 4D-planering)">${I.upload}<span>Spara som IFC i TC</span></button>
    </div>
    <div class="v3-main">
      <div class="v3-pal ${P.pal ? "" : "hidden"}" id="v3Pal">
        <div class="v3-pal-head"><div class="v3-segs v3-paltabs"><button type="button" data-paltab="layers" class="${P.palTab === "layers" || P.palTab === "list" ? "on" : ""}">Lager</button><button type="button" data-paltab="props" class="${P.palTab === "props" ? "on" : ""}" title="Gruppera och färga IFC-objekten efter egenskaper (UDA)">Egenskaper</button><button type="button" data-paltab="groups" class="${P.palTab === "groups" ? "on" : ""}" title="Dina egna grupper av IFC-objekt (t.ex. Bandgång 1)">Grupper</button><button type="button" data-paltab="comments" class="${P.palTab === "comments" ? "on" : ""}" title="Kommentarerna och måtten i 3D – sök, färg, mappar, export">Kommentarer &amp; mått</button><button type="button" data-paltab="add" class="${(P.palTab || "add") === "add" ? "on" : ""}" title="Färdiga objekt att placera ut – etablering, maskiner, säkerhet och egna modeller">3D-bibliotek</button><button type="button" data-paltab="plan" class="${P.palTab === "plan" ? "on" : ""}" title="Powerproject-tidplanen: tavlan med lapparna, Gantt och film">4D-planering</button></div><button type="button" id="v3PalClose" title="Dölj menyn (Ctrl+B)">‹</button></div>
        <div id="v3PalAdd" class="v3-paltab ${(P.palTab || "add") === "add" ? "" : "hidden"}">
          <label class="v3-lib-sw" title="Släck eller tänd alla objekt du placerat (staket, bodar, kranar, bemanning …) – inget raderas"><span class="v3-lib-sw-t"><b>Placerade objekt</b><em id="v3PlacedSwT">Visas</em></span><input type="checkbox" id="v3PlacedSw" role="switch" ${P.placedOn === false ? "" : "checked"} /><i class="v3-lib-sw-k"></i></label>
          <label class="v3-lib-sw v3-lib-sw2" title="Släck eller tänd skyltarna på alla objekt (staket, maskiner, bemanning …) – skyltarna kan också släckas för ett objekt åt gången"><span class="v3-lib-sw-t"><b>Skyltar</b><em id="v3SignSwT">${P.signsOff === true ? "Släckta" : "Visas"}</em></span><input type="checkbox" id="v3SignSw" role="switch" ${P.signsOff === true ? "" : "checked"} /><i class="v3-lib-sw-k"></i></label>
          <input type="search" id="v3PalSearch" placeholder="Sök…" />
          <div id="v3Lib"></div>
          <button type="button" id="v3GetModel" class="v3-wide" title="Importera en 3D-modell: fil (IFC, OBJ, GLB/glTF, FBX, STL, STEP och fler), Sketchfab eller projektets mappar i Trimble Connect – den hamnar under Egna modeller">＋ Importera modell…</button>
          <button type="button" id="v3BoltBtn" class="v3-wide" title="Läs bergförankringarna (vertikala BV… och horisontella BH…) ur ritningarnas tabell-PDF:er och modellera in dem med riktiga koordinater">⚓ Bergförankring från PDF…</button>
          <button type="button" id="v3BoltDocBtn" class="v3-wide" title="Ritningarnas tabeller som bilder – klicka på ett stag nr så zoomar 3D-vyn till stången">📄 Bergförankring – ritningar (klicka på stag)</button>
          <button type="button" id="v3XhBtn" class="v3-wide" title="Exportera det som syns (valda modeller, punktmoln, ritade objekt och ritningarna) till en fristående HTML-fil">🌐 Exportera till HTML…</button>
          <button type="button" class="v3-link v3-lay-csv" id="v3LayCsv" title="Lista över etableringen som öppnas i Excel (namn, typ, mått, läge, 4D)">Exportera etableringen (Excel)</button>
          <div class="v3-pal-hint">Tryck på ett objekt här och sedan där det ska stå. Staket, vägar och fria former: tryck punkt för punkt och avsluta med Enter.</div>
        </div>
        <div id="v3PalLayers" class="v3-paltab v3-layers ${P.palTab === "layers" || P.palTab === "list" ? "" : "hidden"}"></div>
        <div id="v3PalProps" class="v3-paltab v3-pprops ${P.palTab === "props" ? "" : "hidden"}"></div>
        <div id="v3PalGroups" class="v3-paltab v3-pgroups ${P.palTab === "groups" ? "" : "hidden"}"></div>
        <div id="v3PalComments" class="v3-paltab v3-pcomments ${P.palTab === "comments" ? "" : "hidden"}"></div>
        <div id="v3PalPlan" class="v3-paltab v3-pplan ${P.palTab === "plan" ? "" : "hidden"}"></div>
        <div id="v3PalList" class="v3-paltab ${P.palTab === "list" ? "" : "hidden"}">
          <input type="search" id="v3ObjSearch" placeholder="Sök i etableringen…" />
          <div id="v3ObjList"></div>
          <button type="button" id="v3ObjCsv" class="v3-wide" title="Lista över etableringen som öppnas i Excel (namn, typ, mått, läge, 4D)">Exportera lista (Excel/CSV)</button>
          <button type="button" id="v3MontageBtn" class="v3-wide" title="Välj montageordningen du exporterat från 4D-dashboarden (Exportera → HTML). Du får en fil där 3D-vyn visar objektens riktiga form. Byggnadens IFC måste vara inläst (Lager → Modeller).">Montage-HTML med riktig geometri…</button>
          <div class="v3-pal-hint">Klicka = markera (Skift = flera), dubbelklick = zooma, ögat = dölj/visa, gruppnamnet = markera hela gruppen.</div>
        </div>
      </div>
      <div class="v3-canvas" id="v3Canvas">
        <button type="button" class="v3-palopen ${P.pal ? "hidden" : ""}" id="v3PalOpen" title="Visa menyn till vänster (Ctrl+B)">›<span>Meny</span></button>
        <div class="v3-side hidden" id="v3Side"></div>
        <div class="v3-info hidden" id="v3Info"></div>
        <div class="v3-legend ${P.legend ? "" : "hidden"}" id="v3Legend"></div>
        <div class="v3-labels" id="v3Labels"></div>
        <div class="v3-help hidden" id="v3Help"></div>
        <div class="v3-ctx hidden" id="v3Ctx"></div>
        <div class="v3-toast hidden" id="v3Toast"></div>
      </div>
    </div>
    <div class="v3-foot">
      <div class="v3-log hidden" id="v3Log"></div>
      <button type="button" class="v3-status-more" id="v3StatusMore" aria-expanded="false" title="Historik – vad som hänt tidigare (F2)">▴</button>
      <span class="v3-status" id="v3Status"></span><a class="v3-status-link hidden" id="v3StatusLink" target="_blank" rel="noopener" title="Öppna mappen i Trimble Connect">Öppna i TC ↗</a>
      <label class="v3-chk" title="Objektet ställer sig på ytan under sig när du släpper handtagen"><input type="checkbox" id="v3Snap" ${P.snap ? "checked" : ""} /> Fäst mot ytor</label>
      <select id="v3Step" title="Steg för piltangenterna – och för handtagen medan Skift hålls ned (annars flyttar och vrider de fritt)">${[["0", "fritt"], ["0.1", "0,1 m · 5°"], ["0.5", "0,5 m · 15°"], ["1", "1 m · 45°"]].map(([v, l]) => `<option value="${v}" ${P.step === v ? "selected" : ""}>${l}</option>`).join("")}</select>
      <span class="v3-ft-tg"><button type="button" id="v3FtLegend" class="v3-ft-t ${P.legend ? "on" : ""}" aria-pressed="${!!P.legend}" title="Visa/dölj statusförklaringen (antal objekt per status)">Status</button><button type="button" id="v3FtNav" class="v3-ft-t ${P.navHelp !== false ? "on" : ""}" aria-pressed="${P.navHelp !== false}" title="Visa/dölj navigeringshjälpen (musens och tangenternas funktioner)">${typeof L3_NAV_ICO === "string" ? L3_NAV_ICO : ""}Navigering</button><button type="button" id="v3FtEdl" class="v3-ft-t ${typeof l3pcEdlStr === "function" && l3pcEdlStr() > 0 ? "on" : ""}" aria-pressed="${typeof l3pcEdlStr === "function" && l3pcEdlStr() > 0}" title="Slå på/av djupskuggning (Eye-Dome Lighting) – gäller både modell och punktmoln">${typeof L3_EDL_ICO === "string" ? L3_EDL_ICO : ""}Djupskuggning</button></span>
      <label class="v3-date" title="Datum för statusfärgerna (samma som i lägesplanen)">Datum <input type="date" id="v3Date" /></label>
      <span class="v3-dsl" title="Tidsreglage – alltid tillgängligt. ‹ › flyttar en dag."><button type="button" id="v3DPrev" aria-label="Backa en dag">‹</button><input type="range" id="v3DSlider" min="0" max="1" value="0" aria-label="Datum" /><button type="button" id="v3DNext" aria-label="Fram en dag">›</button></span>
      <span class="v3-ft-tg"><button type="button" id="v3FtPlan" class="v3-ft-t on" aria-pressed="true" title="Visa/dölj ritningen (PDF) som mark">Ritning</button></span>
      <span class="v3-coord" id="v3Coord"></span>
      <span class="v3-save" id="v3Save"></span>
    </div>`;
  (document.querySelector("main") || document.body).appendChild(box);
  const $3 = id => box.querySelector("#" + id);
  $3("v3Close").onclick = close3d;
  $3("v3StatusMore").onclick = () => l3LogToggle();
  if (P.logPin) setTimeout(() => l3LogToggle(true), 0); // nålad: utfälld från start
  $3("v3Multi").onclick = () => l3SetMulti(!l3.multi);
  $3("v3Status").onclick = () => l3LogToggle();
  box.querySelectorAll("[data-v3tool]").forEach(b => { b.onclick = () => { if (typeof l3SetTool === "function") l3SetTool(b.dataset.v3tool); }; });
  $3("v3Step").onchange = () => { l3SetPref("step", $3("v3Step").value); l3ApplyStep(); };
  $3("v3Snap").onchange = () => l3SetPref("snap", $3("v3Snap").checked);
  /* Reglaget i fotraden (Victor 2026-10-14: "en slider längst ner … som alltid är tillgänglig"): tidplanens spann, annars ±90 dagar. */
  { const sl = $3("v3DSlider"); let raf = 0;
    sl.oninput = () => { const r = l3DateRange(), d = l3DateAdd(r[0], Number(sl.value)); $3("v3Date").value = d; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const after = () => { if (typeof l3gmSync === "function" && typeof l3gm !== "undefined" && l3gm.mode === "time") { l3gmApply(true); l3gmSync(); } l3Render(); };
      if (typeof l3DaySync === "function") { if ($("dateInput").value !== d) { $("dateInput").value = d; l3DaySync(after); } return; }
      if (typeof l3plSetDay === "function") l3plSetDay(d); else { $("dateInput").value = d; } after(); }); };
    sl.onchange = () => { $("dateInput").dispatchEvent(new Event("change")); };
    const step = n => { $("dateInput").value = l3DateAdd($("dateInput").value || todayIso(), n); $("dateInput").dispatchEvent(new Event("change")); };
    $3("v3DPrev").onclick = () => step(-1); $3("v3DNext").onclick = () => step(1); }
  $3("v3Date").onchange = () => { const v = $3("v3Date").value; if (!v) return; $("dateInput").value = v; $("dateInput").dispatchEvent(new Event("change")); };
  $3("v3Undo").onclick = l3Undo;
  $3("v3Redo").onclick = l3Redo;
  $3("v3Fit").onclick = () => l3Frame(true);
  const dd = (btn, pop) => { $3(btn).onclick = e => { e.stopPropagation(); const open = $3(pop).classList.contains("hidden"); l3HideMenus(); $3(pop).classList.toggle("hidden", !open); }; $3(pop).onclick = e => e.stopPropagation(); };
  dd("v3ViewsBtn", "v3Views");
  const svSave = () => { const inp = $3("v3SvName"); l3SaveView(inp.value); inp.value = ""; };
  $3("v3SvSave").onclick = svSave;
  $3("v3SvOpt").onclick = () => { const inp = $3("v3SvName"); l3HideMenus(); l3SaveViewAsk(inp.value).then(r => { if (r) inp.value = ""; }); };
  $3("v3SvStart").onclick = () => l3StartSave(); $3("v3SvStartClr").onclick = () => l3StartClear(); l3StartInfo();
  $3("v3ObjCsv").onclick = () => l3ExportCsv();
  $3("v3SvName").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); svSave(); } else if (e.key === "Escape") { e.preventDefault(); e.target.blur(); l3HideMenus(); } };
  l3RenderSavedViews(); dd("v3ShowBtn", "v3Show"); dd("v3EditBtn", "v3Edit");
  if (typeof l3LayersInit === "function") l3LayersInit(); // Lager-fliken och breddbara paneler
  box.querySelectorAll("[data-v3cmd]").forEach(b => { b.onclick = () => { l3HideMenus(); ({ cspec: () => l3OpenSpecial("copy"), mspec: () => l3OpenSpecial("move"), dup: l3DuplicateSel, copy: l3CopySel, paste: () => l3Paste(), drop: l3DropSel, union: () => l3unRun(), del: l3DeleteSel, all: () => l3SelectIds(placements.filter(p => !l3.hidden.has(p.id)).map(p => p.id)), similar: l3SelectSimilar, hide: l3HideSel, iso: l3Isolate, showall: l3ShowAll, clash: l3OpenClash })[b.dataset.v3cmd](); }; });
  $3("v3PhotoBtn").onclick = () => { if (typeof l3phAdd === "function") l3phAdd(); };
  $3("v3SunBtn").onclick = () => { const pn = document.getElementById("v3AnPanel"); if (pn && pn.dataset.kind === "sun") { l3sunOff(); pn.remove(); } else l3sunStart(); };
  $3("v3AnBtn").onclick = () => { if (document.getElementById("v3AnPanel")) l3anClose(); else l3anOpen(); };
  $3("v3ClipBtn").onclick = () => { if (l3.clips && l3.clips.length) l3RenderClipDlg(); l3StartClip(); };
  $3("v3LaunchBtn").onclick = e => { e.stopPropagation(); l3OpenLaunch(); };
  box.querySelectorAll("[data-v3view]").forEach(b => { b.onclick = () => { l3HideMenus(); const v = b.dataset.v3view; if (v === "plan") l3TogglePlan(); else if (v === "center") l3StartV(); else if (v === "walk") l3wStart(); else if (v === "mont") l3mtToggle(true); else l3View(v); }; });
  $3("v3Ortho").onchange = e => { l3SetProjection(e.target.checked); };
  $3("v3ClBtn").onclick = () => { l3HideMenus(); if (typeof l3clToggle === "function") l3clToggle(); };
  $3("v3RebarBtn").onclick = () => { l3HideMenus(); if (typeof l3rbToggle === "function") l3rbToggle(true); };
  $3("v3Anim").onchange = e => { l3SetPref("anim", e.target.checked); l3AnimClass(); };
  const mouseHint = () => { const a = l3Prefs().autoRot !== false ? " kring punkten under markören" : " kring rotationscentrum (V)"; $3("v3MouseHint").textContent = l3Prefs().mouse === "standard" ? `Vänster = rotera${a}, Ctrl + vänster = markeringsfönster, höger/mitten = panorera, hjul = zooma mot markören. Skift + vänster = panorera.` : `Vänster = markera (dra en ruta), mitten = panorera, Ctrl + mitten = rotera${a}, hjul = zooma mot markören, höger = meny.`; };
  $3("v3AutoRot").onchange = e => { l3SetPref("autoRot", e.target.checked); mouseHint(); };
  box.querySelectorAll("[data-v3mouse]").forEach(b => { b.onclick = () => { l3SetPref("mouse", b.dataset.v3mouse); box.querySelectorAll("[data-v3mouse]").forEach(x => x.classList.toggle("on", x === b)); if (l3) l3ApplyMouse(); mouseHint(); if (typeof l3NavHelp === "function") l3NavHelp(); }; });
  mouseHint();
  $3("v3PlanOp").oninput = e => { l3SetPref("planOp", Number(e.target.value)); if (typeof l3lApplyPlanOp === "function") l3lApplyPlanOp(); l3Render(); };
  /* Snabbknapp vid koordinaterna (Victor 2026-11-13): tänder/släcker ritningen (PDF) som mark – följer samma reglage som i Visa-menyn. */
  const ftPlan = $3("v3FtPlan"), ftSync = () => { const c = document.getElementById("v3ShowPlan"), on = c ? c.checked : true, has = !!(l3 && l3.planMesh); ftPlan.classList.toggle("on", on && has); ftPlan.setAttribute("aria-pressed", String(on && has)); ftPlan.disabled = !has; ftPlan.title = has ? (on ? "Dölj ritningen (PDF) som mark" : "Visa ritningen (PDF) som mark") : "Ingen ritning (PDF) inläst för arbetsytan"; };
  ftPlan.onclick = e => { e.stopPropagation(); const c = document.getElementById("v3ShowPlan"); if (c) { c.checked = !c.checked; c.dispatchEvent(new Event("change")); } ftSync(); };
  setInterval(ftSync, 500); setTimeout(ftSync, 0);
  $3("v3ShowPlan").onchange = e => { l3SetPref("plan", e.target.checked); if (l3.planMesh) l3.planMesh.visible = e.target.checked; if (typeof l3LayersRender === "function") l3LayersRender(); l3Render(); };
  box.querySelectorAll("[data-v3e4d]").forEach(b => { b.onclick = () => { l3SetPref("etab4d", b.dataset.v3e4d); box.querySelectorAll("[data-v3e4d]").forEach(x => x.classList.toggle("on", x === b)); l3Etab4dAll(); }; });
  box.querySelectorAll("[data-v3vm]").forEach(b => { b.onclick = () => { if (typeof l3vmSet === "function") l3vmSet(b.dataset.v3vm); }; });
  box.querySelectorAll("[data-v3objs]").forEach(b => { b.onclick = () => { l3SetPref("objs", b.dataset.v3objs); box.querySelectorAll("[data-v3objs]").forEach(x => x.classList.toggle("on", x === b)); l3BuildObjects(); l3Render(); }; });
  $3("v3LabelsChk").onchange = e => { l3SetPref("labels", e.target.checked); l3Render(); };
  $3("v3LayCsv").onclick = () => l3ExportCsv();
  $3("v3ShowPhotos").onchange = e => { if (typeof l3phToggle === "function") l3phToggle(e.target.checked); };
  const legendShow = on => { l3SetPref("legend", on); $3("v3Legend").classList.toggle("hidden", !on); $3("v3LegendChk").checked = on; $3("v3FtLegend").classList.toggle("on", on); $3("v3FtLegend").setAttribute("aria-pressed", on); };
  $3("v3LegendChk").onchange = e => legendShow(e.target.checked);
  { // Bakgrundsfärg (färghjul + färdiga) och gradient uppifrån och ned (som i Tekla)
    const col2 = () => { const i = $3("v3BgCol2"), r = $3("v3BgGrRow"), g = !!l3Prefs().bgGrad; if (i) i.classList.toggle("hidden", !g); if (r) r.classList.toggle("hidden", !g); };
    const bg = c => { l3SetPref("bgColor", c || null); const i = $3("v3BgCol"); if (i) i.value = c || "#f7f8fa"; l3ApplyBg(); };
    $3("v3BgCol").oninput = e => bg(e.target.value);
    $3("v3BgCol2").oninput = e => { l3SetPref("bgColor2", e.target.value); l3ApplyBg(); };
    document.querySelectorAll("[data-bg]").forEach(b => { b.onclick = () => bg(b.dataset.bg); });
    document.querySelectorAll("[data-bgg]").forEach(b => { b.onclick = () => { const [a, c2] = b.dataset.bgg.split(","); l3SetPref("bgGrad", true); l3SetPref("bgColor", a); l3SetPref("bgColor2", c2); $3("v3BgCol").value = a; $3("v3BgCol2").value = c2; const g = $3("v3BgGrad"); if (g) g.checked = true; col2(); l3ApplyBg(); }; });
    { const sw = $3("v3SceneEdl"), rg = $3("v3SceneEdlR"), row = $3("v3SceneEdlRow"), val = $3("v3SceneEdlV");
      sw.onchange = () => { l3SetPref("sceneEdl", sw.checked ? Number(rg.value) || 50 : 0); row.classList.toggle("hidden", !sw.checked); l3Render(); };
      rg.oninput = () => { val.textContent = rg.value + " %"; if (sw.checked) { l3SetPref("sceneEdl", Number(rg.value)); l3Render(); } }; }
    $3("v3BgGrad").onchange = e => { l3SetPref("bgGrad", e.target.checked); col2(); l3ApplyBg(); };
    $3("v3BgReset").onclick = () => { l3SetPref("bgGrad", null); l3SetPref("bgColor2", null); const g = $3("v3BgGrad"); if (g) g.checked = false; col2(); bg(null); };
  }
  $3("v3FtLegend").onclick = () => legendShow(!l3Prefs().legend);
  $3("v3FtEdl").onclick = () => { if (typeof l3EdlToggle === "function") l3EdlToggle(); };
  $3("v3FtNav").onclick = () => { l3SetPref("navHelp", l3Prefs().navHelp === false); if (typeof l3NavHelp === "function") l3NavHelp(); };
  const pal = on => { l3SetPref("pal", on); $3("v3Pal").classList.toggle("hidden", !on); $3("v3PalOpen").classList.toggle("hidden", on); $3("v3PalChk").checked = on; setTimeout(() => { l3Resize(); l3Render(); }, 0); };
  $3("v3PalChk").onchange = e => pal(e.target.checked);
  $3("v3PalClose").onclick = () => pal(false);
  l3PalToggle = () => pal($3("v3Pal").classList.contains("hidden"));
  $3("v3PalOpen").onclick = () => pal(true);
  $3("v3PalSearch").oninput = l3RenderLib;
  $3("v3GetModel").onclick = l3OpenModels;
  $3("v3BoltBtn").onclick = () => { if (typeof l3bfOpen === "function") l3bfOpen(); };
  $3("v3XhBtn").onclick = () => { if (typeof l3xhOpen === "function") l3xhOpen(); };
  $3("v3BoltDocBtn").onclick = () => { if (typeof l3bfOpenDocs === "function") l3bfOpenDocs(); };
  $3("v3ObjSearch").oninput = () => l3RenderObjList();
  box.querySelectorAll("[data-paltab]").forEach(b => { b.onclick = () => l3PalTab(b.dataset.paltab); });
  $3("v3BldgBtn").onclick = () => { if (typeof l3bOpenDialog === "function") l3bOpenDialog(); };
  $3("v3SaveIfc").onclick = l3SaveIfc; $3("v3DlIfc").onclick = l3DownloadIfc; $3("v3MontageBtn").onclick = () => exportMontage3d();
  $3("v3HelpBtn").onclick = e => { e.stopPropagation(); const h = $3("v3Help"); const open = h.classList.contains("hidden"); l3HideMenus(); if (open) { h.innerHTML = l3HelpHtml(); h.classList.remove("hidden"); } };
  box.addEventListener("click", () => l3HideMenus());
  if (typeof l3UiInit === "function") l3UiInit(box); // UI-lyftet: lås, flyttbara paneler, vykub, snabbfält (lagesplan-3dui.js)
  return box;
}
function l3HideMenus() {
  ["v3Views", "v3Show", "v3Edit", "v3Ctx", "v3Help", "v3MorePop", "v3UiPop", "v3SnapPop", "v3OrigPop"].forEach(id => { const el = document.getElementById(id); if (el) el.classList.add("hidden"); });
}
/* Statusraden med historik (Victor 2026-10-10: "expandera den raden ungefär som i autocad så att jag kan
   se på vad som skett tidigare"). l3Status skriver och sparar i historiken; l3StatusLive skriver bara
   (löpande procent/MB som annars skulle fylla historiken). Klick på raden eller F2 fäller ut historiken. */
const l3Log = [];
function l3StatusShow(t, bad, link) {
  const a = document.getElementById("v3StatusLink");
  if (a) { a.classList.toggle("hidden", !link); if (link) a.href = link; else a.removeAttribute("href"); }
  const el = document.getElementById("v3Status"); if (el) { el.textContent = t || ""; el.classList.toggle("bad", !!bad); el.title = t ? `${t}\n(klicka eller F2: historik)` : "Klicka eller F2: historik"; } }
function l3StatusLive(t) { l3StatusShow(t, false); }
/* Markera flera (Victor 2026-10-10: "Multiselect i 3d-vyn"): varje tryck lägger till/tar bort, som Skift. */
function l3SetMulti(on) {
  l3.multi = !!on;
  const b = document.getElementById("v3Multi");
  if (b) { b.classList.toggle("on", l3.multi); b.setAttribute("aria-pressed", l3.multi); }
  if (typeof l3ApplyMouse === "function") l3ApplyMouse(); // standardläget: vänster-dra = markeringsfönster i stället för att vrida
  l3Status(l3.multi ? "Markera flera: varje tryck lägger till eller tar bort ett objekt (knappen Flera stänger av)." : "Markera flera är av.");
}
function l3Status(t, bad, link) {
  l3StatusShow(t, bad, link);
  if (!t) return;
  const last = l3Log[l3Log.length - 1];
  if (last && last.text === t && last.link === link) { last.at = new Date(); last.n = (last.n || 1) + 1; }
  else { l3Log.push({ at: new Date(), text: String(t), bad: !!bad, link: link || null }); if (l3Log.length > 500) l3Log.splice(0, l3Log.length - 500); }
  l3LogRender();
}
/* Anropas för varje fil som sparats i TC (askOpener tcUpload): rad i historiken med länk till mappen
   (Victor 2026-10-10: "lägger med en länk här i kommandoraden också varje gång du sparar något i TC-mappen"). */
function tcSavedNote(d, files) {
  const names = (files || []).map(f => f && f.name).filter(Boolean);
  const t = `Sparad i Trimble Connect › ${d.folder || "mappen"}: ${names.join(", ") || `${d.uploaded || 0} filer`}`;
  if (l3 && document.body.classList.contains("v3-open")) { l3Status(t, false, d.link || null); return; }
  if (typeof setSaveStatus === "function") setSaveStatus(t);
  if (d.link && typeof uiToast === "function") uiToast(t, { action: "Öppna i TC", fn: () => window.open(d.link, "_blank", "noopener"), icon: "check" });
}
function l3LogRender() {
  const box = document.getElementById("v3Log");
  if (!box || box.classList.contains("hidden")) return;
  const p2 = x => String(x).padStart(2, "0"), tm = d => `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  const atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 8;
  box.innerHTML = `<div class="v3-log-h"><b>Historik</b><span>${l3Log.length} rader</span><button type="button" data-log="pin" class="${l3Prefs().logPin ? "on" : ""}" title="${l3Prefs().logPin ? "Nålad: historiken är alltid utfälld" : "Nåla fast historiken som utfälld"}">${l3Prefs().logPin ? "Nålad" : "Nåla fast"}</button><button type="button" data-log="copy" title="Kopiera historiken">Kopiera</button><button type="button" data-log="clear" title="Töm historiken">Töm</button><button type="button" class="v3-x" data-log="close" title="Stäng (F2)">✕</button></div>`
    + (l3Log.length ? l3Log.map(x => `<div class="v3-log-r${x.bad ? " bad" : ""}"><time>${tm(x.at)}</time><span>${escHtml(x.text)}${x.link ? ` <a href="${escHtml(x.link)}" target="_blank" rel="noopener" title="${escHtml(x.link)}">Öppna i TC ↗</a>` : ""}${x.n > 1 ? ` <em>×${x.n}</em>` : ""}</span></div>`).join("") : `<div class="v3-pal-hint">Inget har hänt än.</div>`);
  box.querySelector('[data-log="close"]').onclick = () => { if (l3Prefs().logPin) l3SetPref("logPin", false); l3LogToggle(false); };
  box.querySelector('[data-log="pin"]').onclick = () => { l3SetPref("logPin", !l3Prefs().logPin); l3LogRender(); };
  box.querySelector('[data-log="clear"]').onclick = () => { l3Log.length = 0; l3LogRender(); };
  box.querySelector('[data-log="copy"]').onclick = () => { const t = l3Log.map(x => `${tm(x.at)}  ${x.text}${x.link ? "  " + x.link : ""}`).join("\n"); try { navigator.clipboard.writeText(t).then(() => l3Toast("Historiken är kopierad.")); } catch (e) { /* ingen urklipp */ } };
  if (atEnd || !box.dataset.seen) { box.scrollTop = box.scrollHeight; box.dataset.seen = "1"; }
}
function l3LogToggle(on) {
  const box = document.getElementById("v3Log"), btn = document.getElementById("v3StatusMore");
  if (!box) return;
  const show = on === undefined ? box.classList.contains("hidden") : on;
  box.classList.toggle("hidden", !show);
  if (btn) btn.setAttribute("aria-expanded", show);
  if (show) { delete box.dataset.seen; l3LogRender(); }
}
let l3ToastTimer = 0;
function l3Toast(text, action, fn, ms = 6000) {
  const el = document.getElementById("v3Toast");
  if (!el) return;
  el.innerHTML = `<span>${escHtml(text)}</span>${action ? `<button type="button">${escHtml(action)}</button>` : ""}`;
  el.classList.remove("hidden");
  if (action) el.querySelector("button").onclick = e => { e.stopPropagation(); el.classList.add("hidden"); fn(); };
  clearTimeout(l3ToastTimer); l3ToastTimer = setTimeout(() => el.classList.add("hidden"), ms);
}
function l3SaveState(s, msg) {
  const el = document.getElementById("v3Save");
  if (!el) return;
  el.className = "v3-save " + s;
  el.textContent = { saving: "Sparar…", ok: "✓ Sparat", err: "Kunde inte spara – försöker igen" }[s] || "";
  el.title = msg || (s === "ok" ? "Alla ändringar är sparade (samma fil som Placera i 3D i 4D-planering)" : "");
}
function l3HelpHtml() {
  const r = (k, t) => `<tr><td><kbd>${k}</kbd></td><td>${t}</td></tr>`, T = l3Prefs().mouse !== "standard";
  return `<div class="v3-help-h"><b>Hjälp – kortkommandon</b><button type="button" onclick="this.closest('.v3-help').classList.add('hidden')">✕</button></div>
    <div style="padding:8px 12px 0"><button type="button" class="v3-wide" onclick="window.open('rust3d/index.html','rust3d-editor')" title="Den nya 3D-editorn byggd i Rust (labb): snabb IFC-läsning, mängdning, kollisionskontroll och 4D mot tidplanen. Öppnas i en egen flik och kopplas till 4D-planering och Trimble Connect.">Öppna den nya Rust-editorn (labb) ↗</button></div>
    <div class="v3-help-c">${typeof l3IsTouch === "function" && l3IsTouch() ? `<div><b>Pekskärm (iPad/iPhone)</b><table>${r("Ett finger", "Rotera")}${r("Två fingrar", "Nyp = zooma, dra = panorera")}${r("Tryck", "Markera / peka ut punkt")}${r("Dubbeltryck", "Zooma dit")}${r("Håll inne", "Meny")}${r("123 Mått…", "Exakt avstånd, vinkel eller dx;dy;dz")}${r("✓ Klar / ✕ Avbryt", "I stället för Enter / Esc")}${r("▾ på panelen", "Fäll ihop egenskaperna")}</table></div>` : ""}<div><b>Navigera ${T ? "(som i Tekla)" : "(standard)"}</b><table>
      ${T ? r("Mittenknapp dra", "Panorera") + r("Ctrl + mitten dra", "Rotera kring punkten under markören") + r("Vänster dra", "Markera med ruta") : r("Vänster dra", "Rotera kring punkten under markören") + r("Ctrl + vänster dra", "Markeringsfönster") + r("Höger dra", "Panorera")}
      ${r("Hjul", "Zooma mot markören")}${r("V + tryck", "Centrera vyn kring en punkt")}${r("Ctrl+P", "Plan ↔ 3D")}${r("Home", "Visa allt")}${r("F / dubbelklick", "Zooma till markerat")}${r("Axelkorset", "Vy uppifrån")}</table></div>
    <div><b>Markera</b><table>${r("Tryck", "Markera")}${r("Skift + tryck", "Lägg till")}${r("Ctrl + tryck", "Växla")}${r(T ? "Dra →" : "Ctrl + dra →", "Ruta: det som är helt inne") + r(T ? "Dra ←" : "Ctrl + dra ←", "Ruta: allt som rutan nuddar")}${r("Ctrl+A", "Markera alla")}${r("Esc", "Avmarkera / avbryt")}</table></div>
    <div><b>Verktyg</b><table>${r("Mellanslag", "Välj")}${r("M", "Flytta punkt till punkt")}${r("Q", "Vrid")}${r("A", "Rikta kant mot kant")}${r("F", "Snabbmått (Skift+F = zooma hit)")}${r("T", "Mät avstånd, vinkel, yta")}${r("Ctrl+K", "Snabbsök kommando")}</table></div>
    <div><b>Under Flytta / Vrid / Mät</b><table>${r("→ ← ↑", "Lås röd / grön / blå axel")}${r("↓", "Släpp axellåset")}${r("5,5 Enter", "Exakt avstånd eller vinkel")}${r("3;0;1,5 Enter", "Relativt dx;dy;dz")}${r("Ctrl", "Flytta ↔ kopiera")}${r("*5 / 5 Enter", "Efter en kopia: 5 i rad / 5 jämnt fördelade")}${r("O / G", "Orto / rutnät av-på")}</table></div>
    <div><b>Markerat</b><table>${r("Pilar", "Flytta ett steg (Skift = 10)")}${r("PgUp / PgDn", "Upp / ned")}${r(", .", "Vrid ett steg")}${r("Ctrl+C / Ctrl+V", "Kopiera / klistra in vid markören")}${r("Ctrl+D", "Duplicera")}${r("Delete", "Ta bort")}${r("H / I / U", "Dölj / visa bara markerade / visa alla")}${r("Ctrl+Z / Ctrl+Y", "Ångra / gör om")}</table></div>
    <div><b>Redigera-menyn</b><table>${r("Kopiera special", "Linjärt, runt en punkt eller speglat – med antal")}${r("Flytta special", "Exakt dX/dY/dZ, vrida, spegla")}${r("Egenskaper", "Flera markerade: kryssa i fälten och tryck Ändra")}${r("Snitt", "Tryck på en yta – flytta snittet med reglaget")}${r("Kollisionskontroll", "Krockar med varandra och byggnaden – i tid (4D)")}</table></div>
    <div><b>Mer</b><table>${r("Vyer → Sparade vyer", "Spara kamera och snitt med namn")}${r("Visa → Etablering", "Tona det som inte finns på datumet")}${r("Objekt → Exportera", "Lista till Excel (CSV)")}${r("Visa → Mus", "Tekla eller standard, rotera kring markören")}</table></div>
    <div><b>Handtag på markerat objekt</b><table>${r("□ på en sida", "Dra: längd/bredd (andra sidan står kvar)")}${r("□ på toppen", "Dra: höjd")}${r("○ röd", "Dra: kranens räckvidd")}${r("○ grön", "Staket: dra punkten, dubbeltryck = ta bort")}${r("+", "Staket: dra för ny punkt")}${r("Esc", "Avbryt draget")}</table></div></div>`;
}

// ---------------------------------------------------------------------
// Scenen
// ---------------------------------------------------------------------
function l3Init(box) {
  if (typeof l3cShader === "function") l3cShader(); // snittkanterna (innan något ritas)
  const host = box.querySelector("#v3Canvas");
  // powerPreference: på bärbara med två grafikkort väljer webbläsaren annars oftast det inbyggda – det kraftiga kortet ger flera gånger fler bilder/s.
  const phone = typeof lowMemDevice !== "undefined" && lowMemDevice; // iPhone/iPad: ingen kantutjämning och lägre upplösning (annars tar GPU-minnet slut)
  const renderer = new THREE.WebGLRenderer({ antialias: phone ? l3Prefs().aa === true : l3Prefs().aa !== false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(phone ? 1.5 : 2, window.devicePixelRatio || 1));
  host.insertBefore(renderer.domElement, host.firstChild);
  const scene = new THREE.Scene();
  // Neutral, nästan vit bakgrund och ljus som i Trimble Connect (Victor 2026-10-10: "min vy känns nästan
  // dimmig"): svagt neutralt allmänljus, tydligt solljus och ett svagt motljus. Uppåtvända ytor får högst
  // ~100 % ljus så att mörka färger (svarta tak) förblir mörka; sidorna får olika ljus och läses som kroppar.
  l3ApplyBg(scene, renderer);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 20000);
  camera.up.set(0, 0, 1);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d6cf, 0.5));
  const sun = new THREE.DirectionalLight(0xffffff, 0.62); sun.position.set(-0.5, -0.8, 1.2); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, 0.18); fill.position.set(0.7, 0.6, 0.25); scene.add(fill);
  const orbit = new THREE.OrbitControls(camera, renderer.domElement);
  orbit.enableDamping = false; orbit.screenSpacePanning = true; orbit.maxPolarAngle = Math.PI - 0.002; // hela vägen runt, även underifrån (Victor 2026-10-10)
  const gizmo = new THREE.TransformControls(camera, renderer.domElement);
  gizmo.setSpace("world"); gizmo.size = 0.62;
  scene.add(gizmo);
  const groups = { plan: new THREE.Group(), objs: new THREE.Group(), bldg: new THREE.Group(), places: new THREE.Group(), sel: new THREE.Group(), meas: new THREE.Group(), tmp: new THREE.Group() };
  Object.values(groups).forEach(g => scene.add(g));
  const [m1] = plan.calib.model;
  l3 = { renderer, scene, camera, orbit, gizmo, groups, O: [m1[0], m1[1], m1[2] || 0], placeMeshes: new Map(), sel: new Set(), hoverId: null, date: null, addType: null, tool: "select", prefs: l3Prefs(), clip: null, lastPoint: null, flyId: 0 };
  orbit.addEventListener("change", l3Render);
  orbit.addEventListener("start", l3StopFly); // egen kamerarörelse avbryter en pågående övergång
  gizmo.addEventListener("change", l3Render);
  gizmo.addEventListener("dragging-changed", e => { orbit.enabled = !e.value; });
  gizmo.addEventListener("dragging-changed", ev => { if (typeof l3pcHold === "function") l3pcHold(!!ev.value); }); // punktmolnet gles medan objekt flyttas/vrids
  gizmo.addEventListener("mouseDown", () => { if (gizmo.object && gizmo.object.userData.bmove) return; { const lp = gizmo.object && placements.find(x => x.id === gizmo.object.userData.placeId); if (lp && lp.locked && typeof l3LockWarn === "function") { l3LockWarn([lp]); gizmo.dragging = false; return; } } if (typeof placeSnapshot === "function") placeSnapshot(); l3.dragStart = l3GroupState(); });
  gizmo.addEventListener("objectChange", () => { if (gizmo.object && gizmo.object.userData.bmove) { if (typeof l3bmGizmoChange === "function") l3bmGizmoChange(); return; } l3FromGizmo(); });
  gizmo.addEventListener("mouseUp", l3DragEnd);
  // Vridning i samma handtag (Victor 2026-10-10: "Vrid kan ligga med som ett alternativ direkt i denna
  // flytta"): en blå ring runt flyttpilarna vrider kring lodaxeln. Ett andra handtag i vridläge, bara Z,
  // som följer det första (samma objekt, samma händelser).
  const ring = new THREE.TransformControls(camera, renderer.domElement);
  ring.setSpace("world"); ring.setMode("rotate"); ring.showX = false; ring.showY = false; ring.showZ = true; ring.size = 0.8;
  scene.add(ring);
  ["change", "dragging-changed", "mouseDown", "objectChange", "mouseUp"].forEach(t => (gizmo._listeners && gizmo._listeners[t] || []).slice().forEach(fn => ring.addEventListener(t, fn)));
  l3.gizmoR = ring;
  // En sak i taget (Victor 2026-10-12: "jag vill aldrig ha möjlighet att både röra i höjd, sidled och rotera
  // samtidigt"): pilarna går före ringen där de korsar varandra, och rutorna som flyttar i höjd och sidled på en
  // gång (lodräta plan) och den fria mittpunkten tas bort. Kvar: en pil = en riktning, den vågräta rutan
  // (bara sidled), ringen (bara vridning).
  ["YZ", "XZ", "XYZ"].forEach(n => ["gizmo", "picker", "helper"].forEach(k => { const G = gizmo._gizmo[k] && gizmo._gizmo[k].translate; if (G) G.children.filter(c => c.name === n).forEach(c => G.remove(c)); }));
  const gBusy = () => !!(gizmo.dragging || (gizmo.object && gizmo.axis) || (l3.gizmoT && l3.gizmoT.object && (l3.gizmoT.dragging || l3.gizmoT.axis)));   // även 3D-textens flytthandtag
  const rHover = ring.pointerHover.bind(ring), rDown = ring.pointerDown.bind(ring), gDown = gizmo.pointerDown.bind(gizmo);
  ring.pointerHover = p => { if (gBusy()) { if (!ring.dragging) ring.axis = null; return; } rHover(p); };
  ring.pointerDown = p => { if (gBusy()) return; rDown(p); };
  gizmo.pointerDown = p => { if (ring.dragging) return; gDown(p); };
  const att = gizmo.attach.bind(gizmo), det = gizmo.detach.bind(gizmo), mode = gizmo.setMode.bind(gizmo);
  gizmo.attach = o => { att(o); l3RingSync(); return gizmo; };
  gizmo.detach = () => { det(); ring.detach(); return gizmo; };
  gizmo.setMode = m => { mode(m); l3RingSync(); };
  const rsnap = gizmo.setRotationSnap.bind(gizmo); gizmo.setRotationSnap = v => { rsnap(v); ring.setRotationSnap(v); };
  l3ApplyStep();
  if (typeof l3ToolsInit === "function") l3ToolsInit();
  const el = renderer.domElement;
  // Tryck (inte dra) = välja / lägga till / verktyg. Håll inne (touch) = meny.
  let down = null, press = 0;
  el.addEventListener("pointerdown", e => {
    down = { x: e.clientX, y: e.clientY, t: Date.now(), longed: false };
    clearTimeout(press);
    if (e.pointerType === "touch") press = setTimeout(() => { if (down && !gizmo.dragging && !(l3.gizmoR && l3.gizmoR.dragging)) { down.longed = true; l3OpenCtx(e.clientX, e.clientY, e); } }, 550);
  });
  el.addEventListener("pointermove", e => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) clearTimeout(press);
    l3Hover(e);
  });
  el.addEventListener("pointerup", e => {
    clearTimeout(press);
    if (!down || gizmo.dragging || (l3.gizmoR && l3.gizmoR.dragging) || (l3.gizmoT && l3.gizmoT.dragging) || down.longed) { down = null; return; }
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
    if (moved < 6 && e.button !== 2) { l3Tap(e); l3Render(); } // ritas om: pekskärmens knappar följer verktygets steg
  });
  el.addEventListener("pointerleave", () => { l3SetHover(null); const c = document.getElementById("v3Coord"); if (c) c.textContent = ""; });
  el.addEventListener("contextmenu", e => { e.preventDefault(); if (l3.noCtx) { l3.noCtx = false; return; } l3OpenCtx(e.clientX, e.clientY, e); });
  el.addEventListener("dblclick", e => { if (e.pointerType !== "touch") l3DoubleAt(e); });
  window.addEventListener("resize", () => { if (l3 && !document.getElementById("view3d").classList.contains("hidden")) { l3Resize(); l3Render(); } });
  window.addEventListener("keydown", l3Key, true); // före lägesplanens kortkommandon (de stängs av i 3D)
  if (typeof l3NavInit === "function") l3NavInit();
  if (typeof l3wInit === "function") l3wInit(); // gå-läget (WASD)
  if (typeof l3DialogsInit === "function") l3DialogsInit();
  if (typeof l3plInit === "function") l3plInit(); // fliken 4D-planering: tavlan som var öppen
  if (l3.prefs.ortho && typeof l3SetProjection === "function") l3SetProjection(true);
  // Datum (uppspelning m.m.) -> statusfärgerna följer med.
  setInterval(() => {
    const b = document.getElementById("view3d");
    if (!l3 || !b || b.classList.contains("hidden")) return;
    const d = $("dateInput").value;
    l3SyncDate();
    if (d !== l3.date) { if (typeof l3DaySync === "function") l3DaySync(); else { l3BuildObjects(); if (typeof l3bRecolor === "function") l3bRecolor(); l3Etab4dAll(); if (typeof l3StorageBuild === "function") l3StorageBuild(); } }
  }, 700);
}
const l3DateAdd = (iso, n) => { const d = new Date(String(iso).slice(0, 10) + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const l3DateDays = (a, b) => Math.round((Date.parse(String(b).slice(0, 10) + "T00:00:00Z") - Date.parse(String(a).slice(0, 10) + "T00:00:00Z")) / 86400000);
function l3DateRange() {
  const cur = $("dateInput").value || todayIso();
  let r = null; try { if (typeof l3gmRange2 === "function") r = l3gmRange2(); } catch (e) { r = null; }
  if (!r || !r[0] || !r[1] || r[1] <= r[0]) r = [l3DateAdd(cur, -90), l3DateAdd(cur, 90)];
  if (cur < r[0]) r[0] = cur; if (cur > r[1]) r[1] = cur; // datumet ligger alltid inom reglaget
  return r;
}
function l3SyncDate() {
  const el = document.getElementById("v3Date"); if (el && document.activeElement !== el && el.value !== $("dateInput").value) el.value = $("dateInput").value;
  const sl = document.getElementById("v3DSlider"); if (sl && document.activeElement !== sl) { const r = l3DateRange(); sl.max = Math.max(1, l3DateDays(r[0], r[1])); sl.value = Math.max(0, l3DateDays(r[0], $("dateInput").value || todayIso())); }
}
function l3Resize() {
  if (!l3) return;
  if (typeof l3BarFit === "function") l3BarFit();
  const host = l3.liveHost || document.getElementById("v3Canvas"), w = host.clientWidth || 800, h = host.clientHeight || 600;
  l3.renderer.setSize(w, h);
  const cam = l3.camera;
  if (cam.isOrthographicCamera) { const H = cam.top - cam.bottom; cam.left = -H * w / h / 2; cam.right = H * w / h / 2; }
  else cam.aspect = w / h;
  cam.updateProjectionMatrix();
}
let l3Raf = 0;
/* Lägre upplösning medan kameran rör sig (rotera, panorera, zooma, flyga) när scenen är tung – full skärpa
   200 ms efter att rörelsen slutat. Ger jämn rotation även med flera miljoner trianglar. */
const l3CamLast = { m: null, hiT: 0, moving: false };
/* Upplösningen under rörelse följer bildtiden (Victor 2026-10-27: "gör appen så smooth som möjligt"): går det trögt sänks
   den stegvis (ned till 35 %), går det bra höjs den igen. Tillsammans med den förenklade bilden (lagesplan-3dlod.js). */
function l3AdaptRes() {
  const cam = l3.camera, r = l3.renderer, base = l3.basePR || (l3.basePR = r.getPixelRatio());
  // "Full kvalitet under rörelse" gäller inte stora scener (över ca 0,7 milj. trianglar): där fryste fönstret vid snurrning (Victor 2026-11-04)
  if (l3Prefs().fullQ && !(typeof l3b !== "undefined" && l3b.models.reduce((a, m) => a + (m.visible ? m.tris || 0 : 0), 0) > 7e5)) { if (r.getPixelRatio() !== base) r.setPixelRatio(base); return; }   // full kvalitet hela tiden (Victor 2026-10-30)
  const key = cam.matrixWorld.elements.join(",") + (cam.isOrthographicCamera ? cam.zoom : "");
  const moved = l3CamLast.m !== null && l3CamLast.m !== key;
  l3CamLast.m = key;
  if (!moved) return;
  l3CamLast.lastMove = performance.now();
  const now = performance.now(), tris = typeof l3b !== "undefined" ? l3b.models.reduce((a, m) => a + (m.visible ? m.tris : 0), 0) : 0, L = typeof l3lod !== "undefined" ? l3lod : { ema: 16, f: 1, last: 0 };
  if (!l3CamLast.moving) { l3CamLast.moving = true; L.last = 0; L.f = Math.min(1, tris > 3e6 ? 0.6 : tris > 1.5e6 ? 0.7 : tris > 4e5 ? 0.85 : 1); }
  if (L.last) {
    const dt = now - L.last;
    if (dt < 300) { L.ema = L.ema * 0.7 + dt * 0.3; if (L.ema > 26) L.f = Math.max(0.35, L.f * 0.9); else if (L.ema < 19 && L.f < 1) L.f = Math.min(1, L.f * 1.05); }
  }
  L.last = now;
  const low = Math.max(0.35, Math.min(1, base) * L.f);
  if (low < base - 0.01 && Math.abs(r.getPixelRatio() - low) > 0.04) r.setPixelRatio(low);
  if (typeof l3lodPick === "function") l3lodApply(l3lodPick());
  if (typeof l3texSync === "function") l3texSync(true);
  clearTimeout(l3CamLast.hiT);
  l3CamLast.hiT = setTimeout(() => {
    if (!l3) return;
    l3CamLast.moving = false;
    if (typeof l3texSync === "function") l3texSync(false);
    if (typeof l3lodApply === "function") { l3lodApply(-1); if (typeof l3lodWarm === "function") l3lodWarm(); }
    if (r.getPixelRatio() !== base) r.setPixelRatio(base);
    l3Render();
  }, 220);
}
/* Bakgrunden: en färg, eller en gradient uppifrån och ned (bakgrundsbild som fyller vyn). */
function l3ApplyBg(scene, rend) {
  const fresh = !!scene; scene = scene || (l3 && l3.scene); if (!scene) return; rend = rend || (l3 && l3.renderer); const P = l3Prefs(), ok = h => /^#[0-9a-f]{6}$/i.test(h || ""), top = ok(P.bgColor) ? P.bgColor : "#f7f8fa";
  if (P.bgGrad) { const bot = ok(P.bgColor2) ? P.bgColor2 : "#dfe7ef", cv = document.createElement("canvas"); cv.width = 2; cv.height = 256; const g = cv.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
    const tex = new THREE.CanvasTexture(cv); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.encoding = (rend && rend.outputEncoding) || THREE.LinearEncoding; if (scene.background && scene.background.isTexture) scene.background.dispose(); scene.background = tex; }
  else { if (scene.background && scene.background.isTexture) scene.background.dispose(); scene.background = new THREE.Color(top); }
  if (!fresh && l3 && l3.renderer) l3Render();
}
function l3Render() {
  if (!l3 || l3Raf) return;
  l3Raf = requestAnimationFrame(() => {
    l3Raf = 0;
    if (l3.planMesh && l3.planMesh.visible && l3.planMesh.userData.lowres && !l3.planUp && l3Prefs().plan) { l3.planUp = true; l3BuildPlan().catch(() => {}).finally(() => { l3.planUp = false; l3Render(); }); }   // ritningen tänd: skarp bild
    l3.groups.sel.children.forEach(h => h.update && h.update());
    if (typeof l3vmFrame === "function") l3vmFrame(); // visningsläge (tråd, X-Ray, realistisk)
    l3AdaptRes();
    if (typeof l3pcFrame === "function") l3pcFrame(); // punktmolnen: lättare variant medan kameran rör sig
    if (typeof l3pcRenderScene === "function") l3pcRenderScene(); else l3.renderer.render(l3.scene, l3.camera);
    if (typeof l3Piv !== "undefined" && l3Piv && l3Piv.on) l3PivMark(true); // rotationspunkten i samma bild
    if (typeof l3mPlaceLabels === "function") l3mPlaceLabels(); // måtten som ligger kvar
    if (typeof l3dayPlace === "function") l3dayPlace(); // dagsplaneringens skyltar
    if (typeof l3cPlace === "function") l3cPlace(); // saxarna på snitten
    if (typeof l3kPlace === "function") l3kPlace(); // kommentarerna
    if (typeof l3gdPlace === "function") l3gdPlace(); // rutnätets cirklar
    if (typeof l3swPlace === "function") l3swPlace(); // stödmurens punkter
    if (typeof l3volToePlace === "function") l3volToePlace(); // släntfotens dragringar (volymverktyget)
    if (typeof l3glowPlace === "function") l3glowPlace(); // stråkets dragringar
    if (typeof l3lhPlace === "function") l3lhPlace(); // ritade linjers dragringar
    if (typeof l3dPlusPlace === "function") l3dPlusPlace(); // DXF-redigering: + mitt på markerade linjer
    if (typeof l3dLayerSync === "function") l3dLayerSync(); // DXF-redigering: lager som släckts/tänts
    if (typeof l3pmHandlesPlace === "function") l3pmHandlesPlace(); // handtag på områden som plattas ut (mesh från punktmoln)
    if (typeof l3bqPlace === "function") l3bqPlace(); // snitten när ett objekt delas (lagesplan-3dbpart.js)
    if (typeof l3phPlace === "function") l3phPlace(); // fotot som är öppet
    l3RenderLabels();
    if (typeof l3HandlesPos === "function") l3HandlesPos();
    if (typeof l3TouchBarUpdate === "function") l3TouchBarUpdate();
  });
}
const l3Clear = g => { while (g.children.length) { const c = g.children.pop(); c.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); } };

/* Arbetsytans PDF som mark, på kalibreringens höjd. */
async function l3BuildPlan() {
  if (typeof l3plPrefs === "function") l3plPrefs();   // flyttar äldre planeringsinställningar bort från "plan" (av/på för ritningen)
  l3Clear(l3.groups.plan); l3.planMesh = null;
  const z = (plan.calib.model[0][2] || 0) - l3.O[2];
  if (!page) { const g = new THREE.GridHelper(200, 40, 0x94a3b8, 0xcbd5e1); g.rotateX(Math.PI / 2); g.position.z = z; l3.groups.plan.add(g); return; }
  const v1 = page.getViewport({ scale: 1 });
  const lowMem = typeof lowMemDevice !== "undefined" && lowMemDevice, maxT = (l3.renderer && l3.renderer.capabilities && l3.renderer.capabilities.maxTextureSize) || 4096;
  const planOn = !!l3Prefs().plan;   // släckt ritning: bara en liten bild (ritningen fungerar som osynlig mark) – sparar minne och tid
  const LONG = lowMem ? 2048 : !planOn ? 1024 : Math.min(maxT, Number(l3Prefs().planRes) || 4096);   // basbilden: upp till 8192 px (skärpt 2026-11-02, "högre upplösning på pdferna"); mobil 2048
  const s = Math.min(LONG / Math.max(v1.width, v1.height), 12);
  const vp = page.getViewport({ scale: s });
  const cv = document.createElement("canvas"); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
  const ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
  // Ritningen är redan ritad i 2D (~5000 px): skala ner den i stället för att rita PDF:en en gång till –
  // det var det som tog flera sekunder när lägesplanen öppnades direkt i 3D (Victor 2026-10-10).
  const pc = typeof $ === "function" && $("pdfCanvas");
  if (pc && pc.width >= cv.width * 0.9 && pc.height > 0 && Math.abs(pc.width / pc.height - cv.width / cv.height) < 0.01) ctx.drawImage(pc, 0, 0, cv.width, cv.height);
  else await page.render({ canvasContext: ctx, viewport: vp }).promise;
  const corners = [[0, cv.height], [cv.width, cv.height], [cv.width, 0], [0, 0]];
  const pos = [], uv = [];
  corners.forEach(([cx, cy]) => {
    const [px, py] = vp.convertToPdfPoint(cx, cy), [mx, my] = l3PdfToModel(px, py);
    pos.push(mx - l3.O[0], my - l3.O[1], z); uv.push(cx / cv.width, 1 - cy / cv.height);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
  const tex = new THREE.CanvasTexture(cv); tex.anisotropy = (l3.renderer && l3.renderer.capabilities.getMaxAnisotropy && l3.renderer.capabilities.getMaxAnisotropy()) || 8;
  if ("encoding" in tex) tex.encoding = THREE.sRGBEncoding;
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  m.userData.surface = true; m.userData.kind = "plan"; m.userData.lowres = !planOn && !lowMem;
  l3.planMesh = m; l3.groups.plan.add(m);
  m.visible = l3Prefs().plan;
  if (typeof l3lApplyPlanOp === "function") l3lApplyPlanOp();
  l3pd.have = null; if (!l3pd.on && l3.orbit) { l3pd.on = true; l3.orbit.addEventListener("change", l3pdSchedule); } l3pdSchedule();
}
/* Skarp ritning där man tittar (Victor 2026-11-02; även på mobil, med max 3 072 px, eftersom basbilden där bara är 2 048 px): när man zoomat in ritas den synliga delen av PDF:en på nytt i skärmens upplösning och läggs som en bild ovanpå (följer kameran när den flyttas och ritas om när man stannat). */
const l3pd = { t: 0, on: false, have: null, task: null, busy: false };
function l3pdSchedule() { clearTimeout(l3pd.t); l3pd.t = setTimeout(l3pdRender, 380); }
async function l3pdRender() {
  if (l3Prefs().pdDetailOff) return;   // en tung ritning gjorde fönstret segt förut: skarp detaljritning är då avstängd
  const pm = l3.planMesh, lowMem = typeof lowMemDevice !== "undefined" && lowMemDevice; if (!pm || !pm.visible || !page || !l3.renderer || l3pd.busy || !plan || !plan.calib) return;
  const cam = l3.camera, zP = (plan.calib.model[0][2] || 0) - l3.O[2], pl = new THREE.Plane(new THREE.Vector3(0, 0, 1), -zP), rc = new THREE.Raycaster(), hit = [], v = new THREE.Vector3();
  cam.updateMatrixWorld(); for (const [nx, ny] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { rc.setFromCamera(new THREE.Vector2(nx, ny), cam); if (!rc.ray.intersectPlane(pl, v)) { hide(); return; } hit.push(v.clone()); }
  function hide() { const d = pm.userData.detail; if (d) { d.visible = false; l3Render(); } }
  const dirz = cam.getWorldDirection(new THREE.Vector3()).z; if (dirz > -0.3) { hide(); return; }   // för låg vinkel: basbilden räcker
  let x0 = Math.min(...hit.map(h => h.x)), x1 = Math.max(...hit.map(h => h.x)), y0 = Math.min(...hit.map(h => h.y)), y1 = Math.max(...hit.map(h => h.y));
  // sidans rutan i PDF-punkter
  const O = l3.O, toPdf = (sx, sy) => modelToPdf(sx + O[0], sy + O[1]), pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([a, b]) => toPdf(a, b)), view = page.view || [0, 0, 1000, 1000];
  let px0 = Math.max(view[0], Math.min(...pts.map(q => q[0]))), px1 = Math.min(view[2], Math.max(...pts.map(q => q[0]))), py0 = Math.max(view[1], Math.min(...pts.map(q => q[1]))), py1 = Math.min(view[3], Math.max(...pts.map(q => q[1])));
  if (!(px1 - px0 > 1) || !(py1 - py0 > 1)) { hide(); return; }
  const padx = (px1 - px0) * 0.12, pady = (py1 - py0) * 0.12; px0 = Math.max(view[0], px0 - padx); px1 = Math.min(view[2], px1 + padx); py0 = Math.max(view[1], py0 - pady); py1 = Math.min(view[3], py1 + pady);
  const dpr = Math.min(2, l3.renderer.getPixelRatio()), maxT = Math.min(lowMem ? 3072 : 4096, (l3.renderer.capabilities && l3.renderer.capabilities.maxTextureSize) || 4096), el = l3.renderer.domElement, screenLong = Math.max(el.clientWidth, el.clientHeight) * dpr * 1.25;
  const regW = px1 - px0, regH = py1 - py0, long = Math.max(regW, regH), want = Math.min(maxT, Math.max(512, screenLong * Math.max(regW, regH) / long)), sc = Math.min(40, want / long);
  const base = pm.material.map && pm.material.map.image ? pm.material.map.image.width / Math.max(1, (page.view[2] - page.view[0])) : 1;   // basbildens bildpunkter per PDF-punkt
  if (sc < base * 1.35) { hide(); return; }   // basbilden är redan tillräckligt skarp
  const h = l3pd.have, inside = h && x0 >= h.x0 && x1 <= h.x1 && y0 >= h.y0 && y1 <= h.y1 && sc <= h.sc * 1.5 && sc >= h.sc / 4 && pm.userData.detail && pm.userData.detail.visible !== false; if (inside) return;
  l3pd.busy = true; try {
    const vp0 = page.getViewport({ scale: sc }), a = vp0.convertToViewportPoint(px0, py1), b = vp0.convertToViewportPoint(px1, py0), vx0 = Math.min(a[0], b[0]), vy0 = Math.min(a[1], b[1]), W = Math.max(8, Math.round(Math.abs(b[0] - a[0]))), H = Math.max(8, Math.round(Math.abs(b[1] - a[1])));
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    const vp = page.getViewport({ scale: sc, offsetX: -vx0, offsetY: -vy0 }); const tR0 = performance.now(), task = page.render({ canvasContext: ctx, viewport: vp }); l3pd.task = task; try { await task.promise; if (performance.now() - tR0 > 2500) { l3SetPref("pdDetailOff", true); l3Toast("Ritningen är tung att rita om – den skarpa detaljritningen vid inzoomning är avstängd.", null, null, 15000); } } catch (e) { return; } if (l3pd.task !== task || l3.planMesh !== pm) return;
    const pos = [], uv = []; [[0, H], [W, H], [W, 0], [0, 0]].forEach(([cx, cy]) => { const [ppx, ppy] = vp.convertToPdfPoint(cx, cy), [mx, my] = l3PdfToModel(ppx, ppy); pos.push(mx - O[0], my - O[1], zP); uv.push(cx / W, 1 - cy / H); });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = (l3.renderer.capabilities.getMaxAnisotropy && l3.renderer.capabilities.getMaxAnisotropy()) || 8; if ("encoding" in tex) tex.encoding = THREE.sRGBEncoding;
    const old = pm.userData.detail; if (old) { pm.remove(old); old.geometry.dispose(); if (old.material.map) old.material.map.dispose(); old.material.dispose(); }
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, transparent: pm.material.transparent, opacity: pm.material.opacity })); m.userData.noHit = true; m.raycast = () => {}; m.renderOrder = 1; pm.add(m); pm.userData.detail = m;
    const xs = [], ys = []; for (let k = 0; k < 4; k++) { xs.push(pos[k * 3]); ys.push(pos[k * 3 + 1]); } l3pd.have = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), sc }; l3Render();
  } finally { l3pd.busy = false; }
}

/* Status (fas) för en planeringsrad vid datumet i lägesplanen. */
function l3Phase(r) {
  const at = $("dateInput").value || todayIso();
  const warn = Number.isFinite(settings.warningDaysBeforeEnd) ? settings.warningDaysBeforeEnd : 7;
  return r ? computeItemPhase(r, at, warn) || "planerad" : "ingen";
}
/* De planerade objekten som lådor i statusfärg (en enda geometri – tål tusentals objekt). */
function l3BuildObjects() {
  l3Clear(l3.groups.objs); l3.objMesh = null;
  l3.date = $("dateInput").value;
  const mode = l3Prefs().objs;
  if (mode === "hidden" || !positions.length) return;
  const byId = new Map(items.map(r => [r.id, r]));
  const pos = [], col = [], ids = [];
  const F = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  const at = $("dateInput").value || todayIso();
  positions.forEach(p => {
    if (l3.hiddenObjs && l3.hiddenObjs.has(p.id)) return;
    if (typeof rowTempOffAt === "function" && rowTempOffAt(byId.get(p.id), at)) return; // temporär utanför sin tid
    const c = new THREE.Color(phaseColor(l3Phase(byId.get(p.id))));
    const h = 0.25;
    const x0 = (p.x0 ?? p.x - h) - l3.O[0], x1 = (p.x1 ?? p.x + h) - l3.O[0], y0 = (p.y0 ?? p.y - h) - l3.O[1], y1 = (p.y1 ?? p.y + h) - l3.O[1];
    const z0 = (p.z0 ?? 0) - l3.O[2], z1 = Math.max(p.z1 ?? 0, (p.z0 ?? 0) + 0.05) - l3.O[2];
    const V = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    (mode === "edges" ? E : F).forEach(f => f.forEach(i => { pos.push(...V[i]); col.push(c.r, c.g, c.b); ids.push(p.id); }));
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  let m;
  if (mode === "edges") m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true }));
  else {
    g.computeVertexNormals();
    const ghost = mode === "ghost";
    m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: ghost, opacity: ghost ? 0.3 : 1, depthWrite: !ghost }));
    m.userData.surface = true;
  }
  m.userData.ids = ids; m.userData.kind = "objs";
  if (l3.isolated) m.visible = false;
  l3.objMesh = m; l3.groups.objs.add(m);
}
/* Statusförklaring: bara de statusar som syns. */
function l3RenderLegend() {
  const el = document.getElementById("v3Legend");
  if (!el || !l3) return;
  const byId = new Map(items.map(r => [r.id, r])), n = {};
  const ids = new Set(positions.map(p => p.id));
  if (typeof l3bCoupledIds === "function") l3bCoupledIds().forEach(id => ids.add(id));
  ids.forEach(id => { const ph = l3Phase(byId.get(id)); n[ph] = (n[ph] || 0) + 1; });
  const order = [...PHASE_ORDER, "ingen"].filter(k => n[k]);
  const off = [...l3.placeMeshes.values()].filter(g => g.userData.off4d).length;
  el.innerHTML = order.length || off ? `<div class="v3-legend-h">Status ${escHtml($("dateInput").value || "")}</div>` + order.map(k => `<div><i style="background:${phaseColor(k)}"></i>${escHtml(PHASE_LABELS[k] || k)} <span>${n[k]}</span></div>`).join("")
    + (off ? `<div title="Etablering vars start–slut inte omfattar datumet (tonad)"><i class="v3-legend-off"></i>Etablering ej på plats <span>${off}</span></div>` : "") : "";
}

/* Ett etableringsobjekt som en grupp i sitt eget lokala system (origo = insättningspunkten, ovridet),
   så att handtagens flytt/vridning blir x/y/z/rot direkt. */
function l3PlacementGroup(p) {
  const grp = new THREE.Group();
  grp.userData.placeId = p.id;
  const lib = placeLib(p.type) || {};
  const z = (Number(p.z) || 0) + (Number(p.dz) || 0);
  const op = Math.min(1, Math.max(0.05, Number(p.opacity) || 1)), tint = p.color && lib.color && !lib.isModel && String(p.color).toLowerCase() !== String(lib.color).toLowerCase() ? new THREE.Color(p.color) : null;
  const add = (geo, color, transp) => {
    let c = new THREE.Color(color);
    if (tint && !(transp > 0)) { const hs = {}, hp = {}; tint.getHSL(hs); c.getHSL(hp); if (hp.l > 0.16 && hp.l < 0.92 && !(hp.s < 0.08 && (hp.l < 0.3 || hp.l > 0.8))) c.setHSL(hs.h, hs.s, hp.l); }   // färgväljaren färgar hela objektet men behåller delarnas ljushet (däck, glas och vitt står kvar)
    const mat = new THREE.MeshLambertMaterial({ color: c, transparent: transp > 0 || op < 1, opacity: (1 - (transp || 0)) * op, depthWrite: !(transp > 0.5 || op < 0.6), side: THREE.DoubleSide });
    if (geo.getAttribute && geo.getAttribute("color")) { mat.vertexColors = true; mat.color.set(0xffffff); }   // färg per yta (mesh från punktmoln)
    if (p.tex && !(transp > 0) && typeof l3texPlaced === "function") l3texPlaced(mat, p.tex); // textur (Victor 2026-10-28)
    const m = new THREE.Mesh(geo, mat); m.userData.placeId = p.id; m.userData.mat0 = { t: mat.transparent, o: mat.opacity, d: mat.depthWrite }; grp.add(m); return m;
  };
  const prism = (poly, z0, z1) => {
    const n = poly.length, pos = [];
    const P = (q, zz) => [q[0], q[1], zz];
    for (let k = 1; k + 1 < n; k++) pos.push(...P(poly[0], z0), ...P(poly[k + 1], z0), ...P(poly[k], z0), ...P(poly[0], z1), ...P(poly[k], z1), ...P(poly[k + 1], z1));
    for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; pos.push(...P(a, z0), ...P(b, z0), ...P(b, z1), ...P(a, z0), ...P(b, z1), ...P(a, z1)); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  };
  if (lib.isModel) {
    const a = lib.model, mesh = a && typeof placeMeshCache !== "undefined" ? placeMeshCache.get(a.id) : null;
    const k = placeScale(p);
    if (mesh) {
      // Inbyggd kran (place-kranar.js): överdelen (s: 1) i en egen grupp som vrids kring svängaxeln (p.slew).
      const rigL = mesh.rig && typeof placeRiggLos === "function" ? placeRiggLos(p, { slew: false }) : null;   // rörliga delar (place-rigg.js)
      const slewG = lib.kran || (rigL && placeRiggHarSlew(mesh.rig)) ? new THREE.Group() : null;
      if (slewG) { slewG.userData.kranSlew = true; slewG.rotation.z = placeKranSlew(p) * Math.PI / 180; grp.add(slewG); }
      if (rigL && typeof l3riggDolda === "function") grp.userData.riggDolda = l3riggDolda(mesh.rig, rigL);
      mesh.parts.forEach(pt => {
        if (rigL && rigL.dold(pt.d)) return;   // hör till ett annat redskap eller en våning som inte finns i ställningen
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pt.p.map(v => v / 1000 * k), 3));
        g.setIndex(pt.i); g.computeVertexNormals();
        const m = add(g, pt.c, pt.t || 0);
        if (rigL) { m.userData.riggD = pt.d || ""; m.matrixAutoUpdate = false; m.matrix.fromArray(rigL.matris(rigL.del(pt.d), k / 1000)); }
        if (slewG && (rigL ? rigL.delSvangd(pt.d) : pt.s)) slewG.add(m);
      });
    } else if (a && a.bbox) {
      // Geometrin är inte hämtad än (modellen placerades nu): lådan visas tills den kommit, sedan ritas alla om.
      if (typeof placeMeshEnsure === "function" && !(l3.meshWait || (l3.meshWait = new Set())).has(a.id)) {
        l3.meshWait.add(a.id);
        placeMeshEnsure(a.id).then(mm => { l3.meshWait.delete(a.id); if (mm) { placements.filter(q => q.type === p.type).forEach(q => l3RebuildOne(q)); l3Render(); } });
      }
      const b = a.bbox;
      const m = add(prism([[b.min[0] * k, b.min[1] * k], [b.max[0] * k, b.min[1] * k], [b.max[0] * k, b.max[1] * k], [b.min[0] * k, b.max[1] * k]], b.min[2] * k, b.max[2] * k), "#0e7490", 0.55);
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x0e7490 })));
    }
  } else {
    // Biblioteksobjekt: delarna räknade för en kopia i origo (ovriden), staket relativt första punkten.
    const local = { ...p, x: 0, y: 0, z: 0, dz: 0, rot: 0 }; Object.defineProperty(local, "__src", { value: p, enumerable: false });   // objektets riktiga läge (makadamens avdrag räknas mot det)
    if (p.pts) local.pts = p.pts.map(q => [q[0] - p.x, q[1] - p.y, (q[2] || 0) - (Number(p.z) || 0)]);
    if (lib.mach && typeof l3machBuild === "function") l3machBuild(p, grp);   // animerade maskiner (lagesplan-3dmach.js)
    else if ((lib.crew || lib.smart) && typeof smEditorBuild === "function") { // bemanningen och de smarta objekten: PBR-material och texturskyltar (place-smart.js)
      smEditorBuild(p, grp, placeParts(local, 48));
    } else placeParts(local, 48).forEach(pt => { const geo0 = pt.tris ? crewTrisGeometry(pt.tris, [0, 0, 0]) : prism(pt.poly, pt.z0, pt.z1); if (pt.faceCols && pt.tris && pt.faceCols.length === pt.tris.faces.length * 3) { const cc = new Float32Array(pt.tris.faces.length * 9); for (let i = 0; i < pt.tris.faces.length; i++) for (let j = 0; j < 3; j++) { cc[i * 9 + j * 3] = pt.faceCols[i * 3] / 255; cc[i * 9 + j * 3 + 1] = pt.faceCols[i * 3 + 1] / 255; cc[i * 9 + j * 3 + 2] = pt.faceCols[i * 3 + 2] / 255; } geo0.setAttribute("color", new THREE.BufferAttribute(cc, 3)); } const m = add(geo0, pt.color || p.color || lib.color || "#888888", pt.transp || 0); if (pt.role === "reach") { m.userData.noHit = true; m.userData.reach = true; } }); // räckvidden går inte att träffa (fästa, ställa på, markera)
    if (lib.mod && typeof modEditorExtras === "function") modEditorExtras(p, grp); // konturer och linjer för ritad geometri
    if (lib.fence && (p.pts || []).length === 1) add(prism([[-0.05, -0.05], [0.05, -0.05], [0.05, 0.05], [-0.05, 0.05]], 0, Number(p.H) || 2), p.color || lib.color, 0);
  }
  grp.position.set(p.x - l3.O[0], p.y - l3.O[1], z - l3.O[2]);
  if (!lib.fence) grp.rotation.z = (Number(p.rot) || 0) * Math.PI / 180;
  l3Etab4d(grp, p);
  return grp;
}
/* 4D för etableringen: finns objektet på datumet (start–slut)? Utan datum finns det alltid. */
function l3PlaceOnDate(p, d) { d = d || $("dateInput").value || todayIso(); return !((p.start && p.start > d) || (p.end && p.end < d)); }
/* Tonar ett etableringsobjekt som inte finns på datumet (Visa → Etablering). */
function l3Etab4d(grp, p) {
  if (!grp) return;
  const off = (l3Prefs().etab4d || "ghost") === "ghost" && !l3PlaceOnDate(p);
  grp.userData.off4d = off;
  grp.traverse(o => {
    const m0 = o.userData && o.userData.mat0;
    if (!o.isMesh || !m0) return;
    o.material.transparent = off || m0.t; o.material.opacity = off ? m0.o * 0.18 : m0.o; o.material.depthWrite = off ? false : m0.d;
    o.material.needsUpdate = true;
  });
}
function l3Etab4dAll() { if (!l3) return; placements.forEach(p => l3Etab4d(l3.placeMeshes.get(p.id), p)); l3RenderLegend(); l3Render(); }
function l3BuildPlacements() {
  l3.gizmo.detach();
  l3Clear(l3.groups.places); l3.placeMeshes.clear();
  placements.forEach(p => { const g = l3PlacementGroup(p); if (l3.hidden && l3.hidden.has(p.id)) g.visible = false; l3.groups.places.add(g); l3.placeMeshes.set(p.id, g); });
  if (typeof l3actSchedule === "function") l3actSchedule();
  l3SelectIds([...l3.sel].filter(id => l3.placeMeshes.has(id)));
  if (typeof l3StorageBuild === "function") l3StorageBuild();
  l3RenderObjList();
  // Modeller utan inläst geometri (t.ex. IFC hämtad innan web-ifc fanns): läs in i bakgrunden.
  const seen = new Set();
  placements.forEach(p => { const a = (placeLib(p.type) || {}).model; if (a && !seen.has(a.id) && !placeMeshCache.has(a.id)) { seen.add(a.id); placeEnsureOutline(a); } });
}
/* Geometrin för en modell blev klar: rita om dess placeringar. */
function l3RebuildAsset(assetId) {
  if (!l3) return;
  placements.filter(p => p.type === `model:${assetId}`).forEach(l3RebuildOne);
}
function l3RebuildOne(p) {
  const old = l3.placeMeshes.get(p.id);
  if (old) { if (l3.gizmo.object === old) l3.gizmo.detach(); l3.groups.places.remove(old); old.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
  const g = l3PlacementGroup(p); l3.groups.places.add(g); l3.placeMeshes.set(p.id, g);
  if (l3.hidden && l3.hidden.has(p.id)) g.visible = false;
  l3RefreshSel();
  l3Render();
  if (typeof l3MkRefresh === "function") l3MkRefresh(p); // makadamen räknar om avdragen när ett objekt i den flyttas
}
function l3AddPlacementMesh(p) { const g = l3PlacementGroup(p); l3.groups.places.add(g); l3.placeMeshes.set(p.id, g); l3RenderObjList(); if (typeof l3MkRefresh === "function") l3MkRefresh(p); return g; }   // makadamens avdrag och skylt följer med när ett objekt läggs i den

// ---------------------------------------------------------------------
// Kamera: översikt, vyer, fokus (mjuka övergångar)
// ---------------------------------------------------------------------
function l3SceneBox(onlySel) {
  const b = new THREE.Box3();
  if (onlySel) { l3.sel.forEach(id => { const g = l3.placeMeshes.get(id); if (g) b.expandByObject(g); }); return b; }
  [l3.groups.objs, l3.groups.places, l3.groups.bldg, l3.groups.pc].forEach(g => { if (g && g.children.length && g.visible !== false) b.expandByObject(g); });
  if (b.isEmpty() && l3.planMesh) b.expandByObject(l3.planMesh);
  if (b.isEmpty()) b.set(new THREE.Vector3(-50, -50, 0), new THREE.Vector3(50, 50, 10));
  return b;
}
/* Kameran till target på avståndet dist (i parallell projektion: så att lika mycket syns), riktning dir.
   keepZoom = behåll zoomen (parallell projektion, t.ex. rotationscentrum). */
function l3FlyTo(target, dist, dir, ms = 450, keepZoom = false) {
  if (ms && window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) ms = 0;   // enhetens val "minska rörelse"
  const cam = l3.camera, orbit = l3.orbit, ortho = cam.isOrthographicCamera;
  const d = dir ? dir.clone().normalize() : cam.position.clone().sub(orbit.target).normalize();
  const toPos = target.clone().add(d.multiplyScalar(ortho ? Math.max(2000, dist * 3) : dist));
  const z0 = cam.zoom, z1 = ortho && !keepZoom ? L3_ORTHO_H / Math.max(0.5, 2 * dist * Math.tan(THREE.MathUtils.degToRad(25))) : cam.zoom;
  if (!ortho) { cam.near = Math.max(0.05, dist / 2000); cam.far = Math.max(cam.far, dist * 40); cam.updateProjectionMatrix(); }
  const p0 = cam.position.clone(), t0 = orbit.target.clone(), start = performance.now(), id = ++l3.flyId;
  if (!ms) { cam.position.copy(toPos); orbit.target.copy(target); if (ortho) { cam.zoom = z1; cam.updateProjectionMatrix(); } orbit.update(); l3Render(); return; }
  const step = now => {
    if (id !== l3.flyId) return; // användaren tog över kameran
    const k = Math.min(1, (now - start) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    cam.position.lerpVectors(p0, toPos, e); orbit.target.lerpVectors(t0, target, e);
    if (ortho) { cam.zoom = z0 + (z1 - z0) * e; cam.updateProjectionMatrix(); }
    orbit.update();
    if (typeof l3pcRenderScene === "function") l3pcRenderScene(); else l3.renderer.render(l3.scene, l3.camera); l3RenderLabels();
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function l3StopFly() { if (l3) l3.flyId = (l3.flyId || 0) + 1; }
function l3Frame(animate = true) {
  const b = l3SceneBox(), c = b.getCenter(new THREE.Vector3()), size = Math.max(10, b.getSize(new THREE.Vector3()).length());
  if (!l3.camera.isOrthographicCamera) { l3.camera.far = Math.max(20000, size * 20); l3.camera.updateProjectionMatrix(); }
  l3FlyTo(c, size * 0.95, new THREE.Vector3(-0.45, -0.75, 0.55), animate ? 450 : 0);
}
/* Zoom selected (Victor 2026-10-10): zoomar in det som är markerat – etablering, objekt i byggnaden,
   mått, en öppen kommentar, en DXF eller PDF:en. Riktningen behålls; F eller eget kortkommando. */
function l3SelBox() {
  const b = new THREE.Box3();
  if (l3.sel.size) b.union(l3SceneBox(true));
  if (typeof l3bs !== "undefined" && l3bs.sel.length) b.union(l3bsBox());
  if (typeof l3m !== "undefined" && l3m.sel && l3m.sel.size) l3m.list.forEach(m => { if (l3m.sel.has(m.id)) (typeof l3mDimPts === "function" ? [...m.pts, ...l3mDimPts(m)] : m.pts).forEach(p => b.expandByPoint(new THREE.Vector3(p[0] - l3.O[0], p[1] - l3.O[1], p[2] - l3.O[2] + (m.kind === "volume" ? 0 : 0)))); });
  if (typeof l3m !== "undefined" && l3m.sel && l3m.sel.size) l3m.list.forEach(m => { if (l3m.sel.has(m.id) && m.kind === "volume" && m.h) m.pts.forEach(p => b.expandByPoint(new THREE.Vector3(p[0] - l3.O[0], p[1] - l3.O[1], p[2] - l3.O[2] + Number(m.h)))); });
  if (typeof l3k !== "undefined" && l3k.open && l3k.open.pos) { const c = l3k.open.pos; b.expandByPoint(new THREE.Vector3(c[0] - l3.O[0], c[1] - l3.O[1], c[2] - l3.O[2])); }
  if (typeof l3ss !== "undefined" && l3ss.sel) {
    if (l3ss.sel.kind === "pc") { const pb = typeof l3ssPcBox === "function" ? l3ssPcBox(l3ss.sel.id) : null; if (pb) b.union(pb); }
    else if (l3ss.sel.kind === "pdf" && l3.planMesh) b.union(new THREE.Box3().setFromObject(l3.planMesh));
    else if (typeof l3s !== "undefined" && l3s.cad) l3s.cad.forEach(o => { if (o.userData.cadId === l3ss.sel.id) b.union(new THREE.Box3().setFromObject(o)); });
  }
  return b;
}
function l3ZoomSelected() {
  if (!l3) return;
  const b = l3SelBox();
  if (b.isEmpty()) { l3Status("Markera något först – ett objekt, ett mått, en kommentar eller en ritning."); return; }
  const c = b.getCenter(new THREE.Vector3()), size = Math.max(3, b.getSize(new THREE.Vector3()).length());
  l3FlyTo(c, size * 1.6);
}
function l3View(v) {
  if (typeof l3w !== "undefined" && l3w.on) l3wExit(true); // en standardvy avslutar gå-läget
  if (v === "sel") return l3ZoomSelected();
  if (v === "iso") return l3Frame(true);
  const b = l3SceneBox(), c = b.getCenter(new THREE.Vector3()), size = Math.max(10, b.getSize(new THREE.Vector3()).length());
  const dirs = { top: [0, -0.0001, 1], bot: [0, -0.0001, -1], n: [0, 1, 0.35], s: [0, -1, 0.35], e: [1, 0, 0.35], w: [-1, 0, 0.35] };
  l3FlyTo(c, size * (v === "top" || v === "bot" ? 1.1 : 0.9), new THREE.Vector3(...dirs[v]));
}

// ---------------------------------------------------------------------
// Träffar, markering och hovring
// ---------------------------------------------------------------------
function l3Ray(e, targets) {
  const r = l3.renderer.domElement.getBoundingClientRect();
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), l3.camera);
  // Med rumsligt index räcker närmaste träff per bit (utom med snitt, där den närmaste kan vara bortskuren).
  const cl = l3.renderer.clippingPlanes; ray.firstHitOnly = !(cl && cl.length);
  return ray.intersectObjects(targets, true).filter(h => (h.object.visible || h.object === l3.planMesh) && (!h.object.userData.noHit || h.object.userData.previewHit) && h.object.type !== "LineSegments" && h.object.type !== "Line" && (h.object === l3.planMesh || l3VisibleChain(h.object)) && l3NotClipped(h.point))   // marknivån (ritningens plan) går att träffa även när ritningen är släckt;
}
/* Bortskuret av ett snittplan (syns inte -> ska inte gå att träffa). */
function l3NotClipped(p) { const cl = l3 && l3.renderer.clippingPlanes; return !cl || !cl.length || cl.every(pl => pl.distanceToPoint(p) >= -1e-6); }
const l3VisibleChain = o => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
/* Förhandsvisningar (stödmur/pålar/byggdelar, byggväg, 3D-text) går att fästa mot och vrida runt redan medan de redigeras (Victor 2026-11-12). */
const l3PreviewObjs = () => [l3.groups.wall, l3.groups.road, typeof l3tx !== "undefined" && l3tx.group, typeof l3dig !== "undefined" && l3dig.group].filter(g => g && g.visible !== false && g.children && g.children.length);
function l3PreviewMark(g) { if (!g) return; g.traverse(m => { if (m.isMesh) { m.userData.previewHit = true; delete m.raycast; } }); }
const l3Surfaces = (exceptId) => [l3.planMesh, l3.objMesh, ...l3.groups.bldg.children, ...[...l3.placeMeshes.entries()].filter(([id]) => !(exceptId instanceof Set ? exceptId.has(id) : id === exceptId)).map(([, g]) => g), ...l3PreviewObjs()].filter(o => o && o.visible !== false);
function l3PlaceAt(e) {
  const hit = l3Ray(e, [...l3.placeMeshes.values()])[0];
  // Det som ligger närmast kameran markeras (Victor 2026-12-03, som i Trimble Connect): ligger en IFC-del framför objektet vinner den.
  if (hit && !l3.preferPlaced) { const bt = [l3.objMesh, ...l3.groups.bldg.children].filter(Boolean); if (bt.length) { const hb = l3Ray(e, bt)[0]; if (hb && hb.distance < hit.distance - 0.02) return null; } }
  let o = hit && hit.object;
  while (o && !o.userData.placeId) o = o.parent;
  return o ? o.userData.placeId : null;
}
/* Markerar ids (etableringsobjekt). Handtagen visas när ett objekt är markerat i Välj. */
/* opts.keepIfc: Ctrl/Skift-klick lägger till etableringsobjektet utan att släppa markerade IFC-objekt
   (Victor 2026-10-13: markera fundament och pelare tillsammans och exportera). Vanligt klick: en sorts i taget. */
function l3SelectIds(ids, opts = {}) {
  if (ids.length && typeof l3lay !== "undefined" && l3lay.glow && typeof l3lGlow === "function") l3lGlow(null); // modellens sken släcks när man markerar något
  l3.sel = new Set(ids.filter(id => placements.some(p => p.id === id) && !(l3.hidden && l3.hidden.has(id))));   // dolda objekt går inte att markera
  if (l3.sel.size && !opts.keepIfc && typeof l3bsClear === "function") l3bsClear();
  placeActiveId = l3.sel.size ? [...l3.sel][l3.sel.size - 1] : null;
  l3RefreshSel();
  l3RenderSide();
  if (l3.sel.size) l3HideInfo();
  if (typeof l3RenderObjList === "function") l3RenderObjList();
  if (typeof l3Sp !== "undefined" && l3Sp) l3RenderSpecial();
  if (typeof l3KeepSelVisible === "function") requestAnimationFrame(l3KeepSelVisible);
  l3Render();
}
function l3Select(id) { l3SelectIds(id ? [id] : []); }
/* Tydlig markering (Victor 2026-10-09): objektet tonas lila, får lila konturer och en lila ram runt sig.
   Konturerna och ramen döljs bakom annat (Victor 2026-10-10: "Modellerna ska inte bli genomskinliga och
   visa dolda delar när jag markerar dom") – annars är det svårt att passa in t.ex. lyftkranar. Konturerna sitter på själva objektet och följer med handtagen. */
const L3_SEL_COL = 0x6d5efc, L3_SEL_TINT = 0x2f5fe0;   // markering = bara sken på objektet (ingen ram/bounding box)
/* Markering = en mjuk blå glöd runt objektets kontur (inverterat skal som skjuts ut längs normalerna). Objektet behåller sin egen färg. */
const L3_SEL_EMI = 0x4d3b00, L3_SEL_YEL = 0xffc61a;   // markering: varm gul ton på ytan + gul glöd runt konturen (som i Trimble Connect/BIMvision: tydlig på både ljust och mörkt)
const L3_HALO_MAT = (w = 0.007, a = 0.95) => new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp, uniforms: { w: { value: w }, a: { value: a }, col: { value: new THREE.Color(L3_SEL_YEL) } },
  vertexShader: "uniform float w; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vec3 n = normalize(normalMatrix * normal); float d = (projectionMatrix[3][3] == 1.0) ? (2.14 / projectionMatrix[1][1]) : -mv.z; mv.xyz += n * d * w; gl_Position = projectionMatrix * mv; }"   /* bredden följer skärmen både i perspektiv och parallellprojektion */,
  fragmentShader: "uniform vec3 col; uniform float a; void main(){ gl_FragColor = vec4(col, a); }" });
function l3HaloGeo(geo) {
  if (geo.userData.halo) return geo.userData.halo;
  const pos = geo.getAttribute("position"), nor = geo.getAttribute("normal"); if (!pos || !nor || pos.count > 150000) return geo;
  const key = i => Math.round(pos.getX(i) * 1000) + "," + Math.round(pos.getY(i) * 1000) + "," + Math.round(pos.getZ(i) * 1000), acc = new Map();
  for (let i = 0; i < pos.count; i++) { const k = key(i), a = acc.get(k) || [0, 0, 0]; a[0] += nor.getX(i); a[1] += nor.getY(i); a[2] += nor.getZ(i); acc.set(k, a); }
  const arr = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]) || 1; arr[i * 3] = a[0] / l; arr[i * 3 + 1] = a[1] / l; arr[i * 3 + 2] = a[2] / l; }
  const h = new THREE.BufferGeometry(); h.setAttribute("position", pos); h.setAttribute("normal", new THREE.BufferAttribute(arr, 3)); if (geo.index) h.setIndex(geo.index);
  geo.userData.halo = h; return h;
}
/* Konturens bredd (Victor 2026-10-28: "många objekt – konturen blir väldigt mycket"): tunnare än förut, och ju fler delar/objekt desto tunnare. */
const l3HaloK = n => Math.max(0.5, 1 - 0.1 * Math.log2(Math.max(1, n) / 3));
function l3SelDeco(g, on) {
  if (!g) return;
  const meshes = []; g.traverse(o => { if (o.isMesh && !o.userData.selHalo && !o.userData.selEdge) meshes.push(o); });
  meshes.forEach(o => {
    if (o.material && o.material.emissive) o.material.emissive.setHex(on && !o.userData.isSign && !(o.material.transparent && o.material.opacity < 0.5) ? L3_SEL_EMI : 0x000000);
    if (on && !o.userData.selHalo2 && !o.userData.isSign && !o.userData.noHalo && o.geometry && o.geometry.getAttribute("normal") && o.visible) {
      // Bara en yttre kontur runt hela objektet: delarna stämplar en mask (stencil) och glöden ritas bara utanför den.
      const grp = new THREE.Group(), hg = l3HaloGeo(o.geometry), h = new THREE.Mesh(hg, L3_HALO_MAT(0.0042 * l3HaloK(meshes.length), 0.95)), h2 = new THREE.Mesh(hg, L3_HALO_MAT(0.012 * l3HaloK(meshes.length), 0.2)), m = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
      [h, h2, m].forEach(x => { x.userData.selHalo = true; x.raycast = () => {}; x.frustumCulled = false; }); h.renderOrder = 7; h2.renderOrder = 7; m.renderOrder = 6; grp.add(m, h2, h); grp.userData.selHalo = true;
      o.add(grp); o.userData.selHalo2 = grp;
    } else if (!on && o.userData.selHalo2) { const h = o.userData.selHalo2; o.remove(h); h.traverse(x => { if (x.material) x.material.dispose(); }); delete o.userData.selHalo2; }
  });
}
/* Knappen "Spara som IFC" sparar bara det markerade etableringsobjektet/bemanningen (ett i taget); utan markering sparas allt. */
function l3SaveBtnLabel() {
  const b = document.getElementById("v3SaveIfc"), sp = b && b.querySelector("span"); if (!sp || !l3) return;
  const n = l3.sel ? l3.sel.size : 0; sp.textContent = n ? (n === 1 ? "Spara markerad som IFC" : `Spara ${n} markerade som IFC`) : "Spara som IFC i TC";
  const d = document.getElementById("v3DlIfc"); if (d) d.querySelector("span").textContent = n ? "IFC markerade till datorn" : "IFC till datorn";
  b.title = n ? "Sparar bara det markerade som IFC i Trimble Connect. Ingen markering = allt." : "Hela etableringen som IFC i Trimble Connect (markera ett objekt för att spara bara det)";
}
function l3RefreshSel() {
  if (!l3) return;
  l3SaveBtnLabel();
  l3Clear(l3.groups.sel);
  (l3.selDeco || new Set()).forEach(id => { if (!l3.sel.has(id)) l3SelDeco(l3.placeMeshes.get(id), false); });
  l3.selDeco = new Set(l3.sel);
  l3.sel.forEach(id => { const g = l3.placeMeshes.get(id); if (g) { l3SelDeco(g, true); } });
  const one = l3.sel.size === 1 && (l3.tool || "select") === "select" ? l3.placeMeshes.get([...l3.sel][0]) : null;
  if (one) { if (l3.gizmo.object !== one) l3.gizmo.attach(one); } else if (!(l3.gizmo.object && l3.gizmo.object.userData.bmove)) l3.gizmo.detach(); // IFC-flytt behåller handtagen
  if (one) l3Mode(l3.gizmo.mode || "translate");
  if (typeof l3HandlesBuild === "function") l3HandlesBuild();
}
function l3SetHover(id) {
  if (!l3 || l3.hoverId === id) return;
  const set = (pid, on) => { const g = pid && l3.placeMeshes.get(pid); if (g) g.traverse(o => { if (o.isMesh && !o.userData.selEdge && o.material && o.material.emissive) o.material.emissive.setHex(on ? 0x3b3b1a : l3.sel.has(pid) ? L3_SEL_EMI : 0x000000); }); };
  set(l3.hoverId, false); l3.hoverId = id; set(id, true);
  l3.renderer.domElement.style.cursor = id ? "pointer" : "";
  l3Render();
}
let l3HoverRaf2 = 0, l3HoverEv = null;
function l3Hover(e) {
  l3HoverEv = e;
  if (l3HoverRaf2) return;
  l3HoverRaf2 = requestAnimationFrame(() => {
    l3HoverRaf2 = 0;
    const ev = l3HoverEv; if (!ev || !l3) return;
    // Medan en knapp hålls nere (rotera, panorera, dra) räknas inga träffar – det var det som hackade.
    if (ev.buttons || l3.gizmo.dragging || (l3.gizmoR && l3.gizmoR.dragging) || (l3.gizmoT && l3.gizmoT.dragging) || l3.moving) return;
    if (l3.tool === "select" && !l3.addType) l3SetHover(l3PlaceAt(ev)); else l3SetHover(null);
    // Koordinaten under markören (verktygen visar fästpunkten själva).
    // Koordinaten visas inte för stora bitar vars träffindex ännu byggs (utan index provas alla trianglar – det hackade vid musrörelse).
    const surf = l3Surfaces().filter(o => !(o.userData.l3b && o.geometry && o.geometry.index && !o.geometry.boundsTree && o.geometry.index.count > 90000));
    let h = l3.lastSnap && l3.tool !== "select" ? { point: l3.lastSnap } : (typeof l3pcNearer === "function" ? l3pcNearer(ev, l3Ray(ev, surf)[0]) : l3Ray(ev, surf)[0]);
    if (!h && typeof plan !== "undefined" && plan && plan.calib && typeof l3GroundZ === "function") { const gp = new THREE.Vector3(); if (l3MouseRay(ev).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -l3GroundZ()), gp)) h = { point: gp }; }   // ritningen släckt: marknivån enligt kalibreringen
    const c = document.getElementById("v3Coord");
    if (h && c) {
      l3.lastPoint = h.point.clone();
      const f = v => v.toLocaleString("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      c.textContent = `X ${f(h.point.x + l3.O[0])}  Y ${f(h.point.y + l3.O[1])}  Z ${f(h.point.z + l3.O[2])}`;
    }
  });
}
/* Dubbelklick / dubbeltryck: zooma till objektet (Välj) eller till punkten. */
function l3DoubleAt(e) {
  if (l3.tool !== "select" || l3.addType) return;
  const id = l3PlaceAt(e);
  if (id) { l3SelectIds([id]); l3View("sel"); }
  else { let h = l3Ray(e, l3Surfaces())[0]; if (typeof l3pcNearer === "function") h = l3pcNearer(e, h); if (h) l3FlyTo(h.point, Math.max(8, l3.camera.position.distanceTo(h.point) * 0.45)); }
}
let l3LastTouchTap = null;
function l3Tap(e) {
  l3HideMenus();
  // Pekskärm: två tryck på samma ställe = zooma dit (iPad/iPhone har inget dubbelklick på duken).
  if (e.pointerType === "touch") {
    const t = performance.now(), last = l3LastTouchTap;
    l3LastTouchTap = { t, x: e.clientX, y: e.clientY };
    if (last && t - last.t < 350 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30 && l3.tool === "select" && !l3.addType) { l3LastTouchTap = null; l3DoubleAt(e); return; }
  }
  if (typeof secPick3dTap === "function" && secPick3dTap(e)) return; // sektionsritning i utskriftslayouten: punkt A/B i modellen
  if (typeof l3w !== "undefined" && l3w.picking) return l3wTap(e); // gå-läget: var man ställer sig
  if (l3.phPick && typeof l3phPickTap === "function") return l3phPickTap(e); // fotot som läggs till
  if (l3.vPick) return l3VTap(e);
  if (typeof l3DlgPickTap === "function" && l3DlgPickTap(e)) return;
  if (l3.tool && l3.tool !== "select" && typeof l3ToolTap === "function" && l3ToolTap(e)) return;
  if (l3.addType) return l3AddAt(e);
  if (typeof l3dTap === "function" && l3dTap(e)) return; // DXF-redigering pågår
  // Ett tryck i bilden avmarkerar måtten (måttet markeras genom att trycka på dess text).
  if (typeof l3m !== "undefined" && l3m.sel && l3m.sel.size) { l3m.sel.clear(); l3mDraw(); if (typeof l3kRenderTab === "function") l3kRenderTab(); }
  if (typeof l3kTap === "function" && l3kTap(e)) return; // kommentarens skylt
  if (typeof l3phTap === "function" && l3phTap(e)) return; // fotomarkör
  const id = l3PlaceAt(e);
  if (id) {
    if (e.shiftKey || e.ctrlKey || e.metaKey || l3.multi) { const s = new Set(l3.sel); if (s.has(id)) s.delete(id); else s.add(id); l3SelectIds([...s], { keepIfc: true }); }
    else l3SelectIds([id]);
    return;
  }
  const add = e.shiftKey || e.ctrlKey || e.metaKey || !!l3.multi;
  const hadSel = !!(l3.sel.size || (typeof l3bs !== "undefined" && l3bs.sel.length));
  if (!add) l3SelectIds([]);
  // Objekt i byggnaden: markeras (lila); planerat objekt (låda): visa uppgifterna.
  const h = l3Ray(e, [l3.objMesh, ...l3.groups.bldg.children].filter(Boolean))[0];
  if (h && h.object.userData.l3b && typeof l3bsTap === "function") { l3HideInfo(); if (typeof l3ss !== "undefined" && l3ss.sel) l3ssSelect(null, true); l3bsTap(h, add); return; }
  // DXF-linje, eller marken (arbetsytans PDF) när inget var markerat: markera den (lagesplan-3dsitesel.js).
  if (!h && !add && typeof l3ssTap === "function" && l3ssTap(e, hadSel)) { if (typeof l3bsClear === "function") l3bsClear(); l3HideInfo(); l3RenderSide(); return; }
  if (!add && typeof l3bsClear === "function") l3bsClear();
  if (h) l3ShowHitInfo(h); else l3HideInfo();
}

// ---------------------------------------------------------------------
// Lägga till från biblioteket (staket punkt för punkt)
// ---------------------------------------------------------------------
function l3AddAt(e) {
  const s = typeof l3Snap === "function" ? l3Snap(e) : null;
  const h = s ? { point: s.point } : l3Ray(e, l3Surfaces())[0];
  if (!h) { l3Status("Tryck på marken eller ett objekt."); return; }
  const pt = [h.point.x + l3.O[0], h.point.y + l3.O[1], h.point.z + l3.O[2]];
  const fence = (placeLib(l3.addType) || {}).fence;
  if (fence && l3.fenceId) {
    const p = placements.find(x => x.id === l3.fenceId);
    if (p) { placeSnapshot(); p.pts.push(pt.map(placeR3)); placeTouch(p); l3RebuildOne(p); l3Changed(); l3Status(`${(placeLib(p.type) || {}).label || "Staket"}: ${p.pts.length} punkter. Tryck nästa punkt – Enter eller Esc när du är klar.`); return; }
  }
  placeSnapshot();
  const p = placeNew(l3.addType, pt);
  { const lb = placeLib(p.type) || {}; if ((lb.crew || lb.smart) && !p.start) { const day = ($("dateInput") || {}).value || (typeof todayIso === "function" ? todayIso() : ""); if (day) { p.start = day; p.end = day; } } } // datumet det gäller förifylls med dagens/valda datum (ändras i panelen)
  if (typeof l3fSnapNew === "function") l3fSnapNew(p);
  placements.push(p); placeTouch(p);
  l3AddPlacementMesh(p);
  if (fence) { l3.fenceId = p.id; l3Status(`${(placeLib(p.type) || {}).label || "Staket"}: tryck nästa punkt – Enter eller Esc när du är klar.`); }
  else { l3.addType = null; l3Status(`${p.name} tillagd. Dra i handtagen eller använd Flytta/Vrid för att justera.`); }
  l3RenderLib(); l3SelectIds([p.id]); l3Changed();
}
function l3EndAdd() {
  const fp = l3.fenceId && placements.find(x => x.id === l3.fenceId);
  if (fp && fp.type === "sm:stallningfri" && typeof stallningFriFollow === "function" && typeof smF === "function" && smF(fp, "folj", "Ja") !== "Nej" && (fp.pts || []).length >= 2) {   // ställning som följer berget: fyll i markhöjden i varje fack ur punktmolnet
    placeSnapshot(); const n = stallningFriFollow(fp, (x, y) => (typeof l3slZ === "function" ? l3slZ(x, y, 0.8) : null));
    if (n) { placeTouch(fp); l3RebuildOne(fp); l3Changed(); l3Status(`Ställningen följer markytan: ${n} punkter med höjd ur punktmolnet.`); }
    else l3Toast("Ställningen använder höjderna där du klickade. Tänd ett punktmoln (Lager → Punktmoln) om den ska följa markytan mellan punkterna.");
  }
  l3.addType = null; l3.fenceId = null; l3RenderLib();
}

// ---------------------------------------------------------------------
// Handtag
// ---------------------------------------------------------------------
function l3Mode(mode) {
  const p = placeActive(), fence = p && (placeLib(p.type) || {}).fence;
  if (fence) mode = "translate";
  l3.gizmo.setMode(mode);
  const rot = mode === "rotate";
  l3.gizmo.showX = !rot; l3.gizmo.showY = !rot; l3.gizmo.showZ = true;
  document.querySelectorAll("[data-v3mode]").forEach(b => b.classList.toggle("on", b.dataset.v3mode === mode));
  l3Render();
}
/* Handtagen flyttar och vrider fritt (Victor 2026-10-10: "Rörelsen när jag flyttar objekt ska ske sömlöst –
   nu hackar den fram"). Stegen gäller piltangenterna och, medan Skift hålls ned, handtagen (fritt: 0,1 m · 5°). */
function l3ApplyStep() {
  if (!l3) return;
  const v = l3.stepHeld ? Number((document.getElementById("v3Step") || {}).value) || 0.1 : 0;
  l3.gizmo.setTranslationSnap(v || null);
  l3.gizmo.setRotationSnap(v ? ({ 0.1: 5, 0.5: 15, 1: 45 }[v] || 15) * Math.PI / 180 : null);
  if (l3.gizmoR) l3.gizmoR.setRotationSnap(l3.gizmo.rotationSnap || null);
}
function l3StepKey(e) {
  if (!l3 || e.key !== "Shift" || l3.stepHeld === (e.type === "keydown")) return;
  l3.stepHeld = e.type === "keydown"; l3ApplyStep();
}
window.addEventListener("keydown", l3StepKey, true); window.addEventListener("keyup", l3StepKey, true);
window.addEventListener("blur", () => { if (l3 && l3.stepHeld) { l3.stepHeld = false; l3ApplyStep(); } });
const l3GroupState = () => { const g = l3.gizmo.object; return g ? { x: g.position.x, y: g.position.y, z: g.position.z, r: g.rotation.z } : null; };
/* Vridringen visas med flyttpilarna (inte i vridläget – där är ringen redan handtaget), och inte för staket. */
function l3RingSync() {
  const g = l3.gizmo, r = l3.gizmoR; if (!r) return;
  const o = g.object, p = o && placements.find(x => x.id === o.userData.placeId), fence = p && (placeLib(p.type) || {}).fence;
  if (o && g.mode === "translate" && !fence) { if (r.object !== o) r.attach(o); } else if (r.object) r.detach();
  r.setRotationSnap(g.rotationSnap || null);
}
/* Handtagen -> placeringen (meter i modellens system). */
function l3FromGizmo() {
  const g = l3.gizmo.object, p = g && placements.find(x => x.id === g.userData.placeId);
  if (!p) return;
  const nx = placeR3(g.position.x + l3.O[0]), ny = placeR3(g.position.y + l3.O[1]), nz = g.position.z + l3.O[2];
  if (p.pts) { const dx = nx - p.x, dy = ny - p.y; p.pts = p.pts.map(q => [placeR3(q[0] + dx), placeR3(q[1] + dy), q[2] || 0]); }
  p.x = nx; p.y = ny;
  p.dz = placeR3(nz - (Number(p.z) || 0));
  if (!(placeLib(p.type) || {}).fence) p.rot = Math.round((((g.rotation.z * 180 / Math.PI) % 360) + 360) % 360 * 10) / 10;
  if (typeof l3MkRefresh === "function") l3MkRefresh(p);   // makadamens avdrag och skylt följer med medan objektet dras
  l3RenderSide(true);
}
function l3DragEnd() {
  const g = l3.gizmo.object, p = g && placements.find(x => x.id === g.userData.placeId);
  if (!p) return;
  const s = l3.dragStart, moved = s && (Math.abs(s.x - g.position.x) > 1e-4 || Math.abs(s.y - g.position.y) > 1e-4);
  if (s && !moved && Math.abs(s.z - g.position.z) < 1e-4 && Math.abs(s.r - g.rotation.z) < 1e-6) { placeUndoStack.pop(); return; } // bara ett klick på handtaget
  // Fäst mot ytan: efter en flytt i plan ställer sig objektet på det som ligger under det.
  if (moved && l3.gizmo.mode === "translate" && !/^sm:stom/.test(String(p.type)) && document.getElementById("v3Snap").checked && Math.abs(s.z - g.position.z) < 1e-4) l3DropToSurface(p, g);
  placeTouch(p); if (typeof l3MkRefresh === "function") l3MkRefresh(p); l3Changed(); l3RenderSide();
}
/* Ställer objektet på ytan rakt under dess mitt (plan, planerade objekt, byggnaden eller annan etablering). */
function l3DropToSurface(p, g) {
  const ray = new THREE.Raycaster(new THREE.Vector3(g.position.x, g.position.y, g.position.z + 500), new THREE.Vector3(0, 0, -1));
  const hits = ray.intersectObjects(l3Surfaces(p.id), true).filter(h => h.object.visible && !h.object.userData.noHit && h.object.type !== "LineSegments" && l3VisibleChain(h.object));
  if (!hits.length) return false;
  const zTop = hits[0].point.z + l3.O[2];
  p.z = placeR3(zTop); p.dz = 0;
  if (p.pts) p.pts = p.pts.map(q => [q[0], q[1], placeR3(zTop)]);
  g.position.z = zTop - l3.O[2];
  l3Render();
  return true;
}

// ---------------------------------------------------------------------
// Åtgärder på markeringen
// ---------------------------------------------------------------------
const l3SelList = () => placements.filter(p => l3.sel.has(p.id));
function l3DeleteSel() {
  const list = l3SelList();
  if (!list.length) return;
  placeSnapshot();
  const ids = new Set(list.map(p => p.id));
  placements = placements.filter(p => !ids.has(p.id));
  if (typeof l3MkRefresh === "function") l3MkRefresh({});
  ids.forEach(id => { placeDeleted.add(id); placeDirty.delete(id); const g = l3.placeMeshes.get(id); if (g) { if (l3.gizmo.object === g) l3.gizmo.detach(); l3.groups.places.remove(g); } l3.placeMeshes.delete(id); });
  placeScheduleSave();
  l3SelectIds([]); l3Changed();
  l3Toast(list.length === 1 ? `"${list[0].name}" borttagen.` : `${list.length} objekt borttagna.`, "Ångra", l3Undo);
}
function l3DuplicateSel() {
  const list = l3SelList();
  if (!list.length) return;
  placeSnapshot();
  const out = [];
  list.forEach(p => { const [c] = placeCopies(p, 1, placeExtent(p)[0] + 0.5, true); placements.push(c); placeTouch(c); l3AddPlacementMesh(c); out.push(c.id); });
  l3SelectIds(out); l3Changed();
  l3Status(out.length === 1 ? "Kopia skapad bredvid. Flytta den med handtagen eller Flytta (M)." : `${out.length} kopior skapade.`);
}
function l3CopySel() {
  const list = l3SelList();
  if (!list.length) return;
  l3.clip = list.map(p => JSON.parse(JSON.stringify(p)));
  l3Toast(`${list.length === 1 ? `"${list[0].name}"` : list.length + " objekt"} kopierat – Ctrl+V klistrar in vid markören.`);
}
function l3Paste(at) {
  if (!l3.clip || !l3.clip.length) { l3Status("Inget att klistra in – kopiera först (Ctrl+C)."); return; }
  const P = at || l3.lastPoint;
  const ref = l3.clip[0];
  const dx = P ? P.x + l3.O[0] - ref.x : 1, dy = P ? P.y + l3.O[1] - ref.y : 1, dz0 = P ? P.z + l3.O[2] - ref.z : 0;
  placeSnapshot();
  const out = [];
  l3.clip.forEach(src => {
    const c = JSON.parse(JSON.stringify(src)); delete c.locked;
    Object.assign(c, { id: ghNewId(), created_at: new Date().toISOString(), by: settings.userName || null });
    delete c.ifc_at;
    c.name = placeNextName(src.name);
    placeShift(c, dx, dy, 0);
    c.z = placeR3((Number(c.z) || 0) + dz0);
    if (c.pts) c.pts = c.pts.map(q => [q[0], q[1], placeR3((q[2] || 0) + dz0)]);
    placements.push(c); placeTouch(c); l3AddPlacementMesh(c); out.push(c.id);
  });
  l3SelectIds(out); l3Changed();
  l3Status(`${out.length} objekt inklistrade.`);
}
function l3DropSel() {
  const list = l3SelList();
  if (!list.length) return;
  placeSnapshot();
  let n = 0;
  list.forEach(p => { const g = l3.placeMeshes.get(p.id); if (g && l3DropToSurface(p, g)) { placeTouch(p); n++; } });
  if (n) { l3RefreshSel(); l3RenderSide(); l3Changed(); l3Status(n === 1 ? "Ställd på ytan." : `${n} objekt ställda på ytan.`); }
  else { placeUndoStack.pop(); l3Status("Ingen yta under objektet."); }
}
let l3NudgeAt = 0;
function l3NudgeSel(dx, dy, dz, drot) {
  let list = l3SelList();
  if (!list.length) return;
  if (list.some(p => p.locked)) { l3LockWarn(list); list = list.filter(p => !p.locked); if (!list.length) return; }
  if (Date.now() - l3NudgeAt > 1200) placeSnapshot();
  l3NudgeAt = Date.now();
  // Vridning: kring markeringens mitt (ett objekt: kring sin egen insättningspunkt).
  const cx = list.reduce((s, p) => s + p.x, 0) / list.length, cy = list.reduce((s, p) => s + p.y, 0) / list.length;
  list.forEach(p => {
    placeShift(p, dx, dy, dz);
    if (drot) placeRotateAbout(p, list.length === 1 ? p.x : cx, list.length === 1 ? p.y : cy, drot);
    placeTouch(p); l3RebuildOne(p);
  });
  l3RenderSide(true); l3Changed();
}
/* Världsaxeln (±X eller ±Y) som ligger närmast skärmens högerriktning (1,0) eller uppåt (0,1). */
function l3ScreenAxis(sx, sy) {
  const v = new THREE.Vector3(sx, sy, 0).applyQuaternion(l3.camera.quaternion);
  if (Math.hypot(v.x, v.y) < 1e-6) return sy ? [0, 1] : [1, 0];
  return Math.abs(v.x) >= Math.abs(v.y) ? [Math.sign(v.x), 0] : [0, Math.sign(v.y)];
}
const l3StepVal = () => Number((document.getElementById("v3Step") || {}).value) || 0.1;

// ---------------------------------------------------------------------
// Meny (högerklick / håll inne)
// ---------------------------------------------------------------------
function l3OpenCtx(x, y, e) {
  const ctx = document.getElementById("v3Ctx");
  if (!ctx || !l3) return;
  l3HideMenus();
  if (typeof l3CtxAlt === "function" && l3CtxAlt(x, y, e)) return;   // byggnadsdel, punktmoln, ritning eller PDF under markören (lagesplan-3dctx.js)
  const id = l3PlaceAt(e);
  if (id && !l3.sel.has(id)) l3SelectIds([id]);
  const hit = l3Ray(e, l3Surfaces())[0], at = hit ? hit.point.clone() : null;
  const has = l3.sel.size > 0, n = l3.sel.size, nIfc = typeof l3bs !== "undefined" ? l3bs.sel.length : 0;
  const expItem = n || nIfc ? [["exp", "Exportera markerade som IFC…", ""], null] : []; // placerade och/eller IFC-objekt, tillsammans
  const objHit = !has && hit && (hit.object === l3.objMesh || (hit.object.userData && hit.object.userData.l3b)) ? hit : null;
  const items = has ? [
    ["move", "Flytta punkt till punkt", "M"], ["rotate", "Vrid", "Q"], n === 1 ? ["align", "Rikta kant mot kant", "A"] : null,
    ["cspec", "Kopiera special…", ""], ["mspec", "Flytta special…", ""], null,
    ["dup", "Duplicera", "Ctrl+D"], ["copy", "Kopiera", "Ctrl+C"], ["lock", typeof l3LockState === "function" && l3LockState() === 1 ? "Lås upp" : "Lås på plats", ""], ["drop", "Ställ på ytan", ""], ...(n > 1 ? [["union", "Sammanfoga markerade", ""]] : []), ["similar", "Markera alla av samma typ", ""], ["focus", "Zooma hit", "Skift+F"], null,
    ["hide", "Dölj", "H"], ["iso", "Visa bara markerade", "I"], null,
    ...expItem,
    ["del", n === 1 ? "Ta bort" : `Ta bort ${n} objekt`, "Del"],
    ...(typeof l3kNew === "function" && at ? [null, ["comment", "Kommentar här…", ""]] : []),
  ] : [...expItem, ...(typeof l3kNew === "function" && at ? [["comment", "Kommentar här…", ""], null] : []), ...(objHit ? [["hideobj", "Dölj objektet", ""], ["info", "Visa uppgifter", ""], null] : []), ["paste", "Klistra in här", "Ctrl+V"], ...(typeof l3lift !== "undefined" && l3lift.trace ? [["clearpath", "Ta bort rörelsebanan", ""]] : []), ["showall", "Visa alla", "U"], ["fit", "Visa allt", "Home"], ["top", "Uppifrån", ""], ["clip", "Snitt här", ""]];
  ctx.innerHTML = items.map(it => it ? `<button type="button" data-ctx="${it[0]}" ${it[0] === "paste" && !(l3.clip && l3.clip.length) ? "disabled" : ""} class="${it[0] === "del" ? "v3-danger" : ""}"><span>${it[1]}</span><kbd>${it[2]}</kbd></button>` : "<hr/>").join("");
  const r = document.getElementById("v3Canvas").getBoundingClientRect();
  ctx.classList.remove("hidden");
  const w = ctx.offsetWidth, h = ctx.offsetHeight;
  ctx.style.left = Math.min(x - r.left, r.width - w - 6) + "px"; ctx.style.top = Math.min(y - r.top, r.height - h - 6) + "px";
  ctx.querySelectorAll("[data-ctx]").forEach(b => { b.onclick = ev => {
    ev.stopPropagation(); l3HideMenus();
    const k = b.dataset.ctx;
    if (k === "move" || k === "rotate" || k === "align") l3SetTool(k);
    else if (k === "lock") l3LockToggle();
    else if (k === "dup") l3DuplicateSel(); else if (k === "copy") l3CopySel(); else if (k === "drop") l3DropSel();
    else if (k === "union") l3unRun(); else if (k === "focus") l3View("sel"); else if (k === "del") l3DeleteSel();
    else if (k === "paste") l3Paste(at); else if (k === "fit") l3Frame(true); else if (k === "top") l3View("top");
    else if (k === "cspec") l3OpenSpecial("copy"); else if (k === "mspec") l3OpenSpecial("move"); else if (k === "similar") l3SelectSimilar();
    else if (k === "clearpath") { l3liftTraceClear(); l3Render(); l3Status("Rörelsebanan är borttagen."); } else if (k === "hide") l3HideSel(); else if (k === "iso") l3Isolate(); else if (k === "showall") l3ShowAll();
    else if (k === "hideobj") l3HideHit(objHit); else if (k === "info") l3ShowHitInfo(objHit);
    else if (k === "comment") l3kNew(at, hit);
    else if (k === "exp") l3ExportSelected();
    else if (k === "clip" && hit && hit.face) { const nrm = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize(); if (nrm.dot(l3.camera.position.clone().sub(hit.point)) < 0) nrm.negate(); l3AddClip(nrm.negate(), hit.point.clone()); }
  }; });
}

// ---------------------------------------------------------------------
// Egenskapspanelen (markerat etableringsobjekt) och infokortet (planerat objekt / byggnaden)
// ---------------------------------------------------------------------
function l3RenderSide(liveOnly) {
  const side = document.getElementById("v3Side");
  if (!side || !l3) return;
  // Pågående flytt av objekt i byggnaden: flyttpanelen ligger kvar.
  if (typeof l3bm !== "undefined" && l3bm.session) { if (side.dataset.id !== "bmove") l3bmRenderSide(); return; }
  if (typeof l3d !== "undefined" && l3d.rec) { side.classList.remove("hidden"); l3dRenderSide(side); return; } // DXF-redigering
  const list = l3SelList();
  // DXF eller PDF markerad i bilden (lagesplan-3dsitesel.js) – men andra markeringar går före.
  if (typeof l3ss !== "undefined" && l3ss.sel) {
    if (list.length || (typeof l3bs !== "undefined" && l3bs.sel.length)) l3ssSelect(null, true);
    else { side.classList.remove("hidden"); l3ssRenderSide(side); return; }
  }
  // Blandad markering (IFC-objekt + etablering): en gemensam panel med Exportera.
  if (list.length && typeof l3bs !== "undefined" && l3bs.sel.length && typeof l3RenderMixedSide === "function") {
    const key = "mixed:" + l3bs.sel.map(e => e.key).join(",") + "|" + list.map(p => p.id).join(",");
    if (!(liveOnly && side.dataset.id === key)) l3RenderMixedSide(side, list);
    return;
  }
  // Objekt i byggnaden (IFC) markerade: deras panel.
  if (!list.length && typeof l3bs !== "undefined" && l3bs.sel.length) {
    side.classList.remove("hidden");
    if (!(liveOnly && side.dataset.id === "bsel:" + l3bs.sel.map(e => e.key).join(","))) l3bsRenderSide(side);
    return;
  }
  if (!list.length && l3Prefs().sidePin) { // fäst meny (📌): panelen står kvar även utan markering
    side.classList.remove("hidden");
    if (side.dataset.id !== "pinempty") { side.dataset.id = "pinempty"; side.innerHTML = `<div class="v3-side-h"><b>Egenskaper</b></div><div class="v3-pal-hint">Inget objekt markerat – tryck på ett objekt för att se och ändra dess egenskaper.</div>`; }
    return;
  }
  side.classList.toggle("hidden", !list.length);
  if (!list.length) { side.dataset.id = ""; return; }
  if (list.length > 1) {
    const key = "multi:" + list.map(p => p.id).join(",");
    if (liveOnly && side.dataset.id === key) return;
    l3RenderMultiSide(side, list);
    return;
  }
  const p = list[0], lib = placeLib(p.type) || {}, A = lib.isModel ? lib.model : null;
  if (liveOnly && side.dataset.id === p.id) {
    const set = (k, v) => { const el = side.querySelector(`[data-v3f="${k}"]`); if (el && document.activeElement !== el) el.value = v == null ? "" : String(v).replace(".", ","); };
    ["x", "y", "dz", "rot", "L", "B", "H", "R"].forEach(k => set(k, p[k]));
    set("zAbs", placeBaseZ(p));
    const zt = side.querySelector(".v3-ztop"); if (zt) zt.textContent = l3ZText(p);
    return;
  }
  side.dataset.id = p.id;
  const f = (k, label, step = "0.1", val = p[k], unit = "m") => `<label><span>${label}</span><div class="v3-in"><input type="text" inputmode="decimal" data-v3f="${k}" value="${val == null ? "" : String(val).replace(".", ",")}" /><em>${unit}</em></div></label>`;
  const mH = A && A.bbox ? Math.round((A.bbox.max[2] - A.bbox.min[2]) * placeScale(p) * 100) / 100 : "";
  const itemOpts = (typeof items !== "undefined" ? items : []).filter(r => r.start_date || r.object_name).slice(0, 3000);
  const col = p.color || lib.color || "#888888";
  side.innerHTML = `<div class="v3-side-h"><i class="v3-chip" style="background:${col}"></i><input type="text" class="v3-name" data-v3f="name" value="${escHtml(p.name || "")}" title="Namn" /><button type="button" class="v3-side-lock ${p.locked ? "on" : ""}" id="v3SideLock" title="${p.locked ? "Låst på plats – tryck för att låsa upp" : "Lås objektet på plats"}">${typeof L3UI_ICO !== "undefined" ? (p.locked ? L3UI_ICO.lock : L3UI_ICO.unlock) : "🔒"}</button><button type="button" class="v3-side-min" title="Fäll ihop/ut panelen">▾</button><button type="button" class="v3-x" id="v3Deselect" title="Avmarkera (Esc)">✕</button></div>
    <div class="v3-sub">${escHtml(lib.label || p.type)}${A && A.author ? ` · ${escHtml(A.author)}` : ""}${A && A.kind === "ifc" && !placeMeshCache.has(A.id) ? " · IFC (läses in…)" : ""}</div>
    ${typeof l3rpHtml === "function" ? l3rpHtml([p]) : ""}${typeof l3fcHtml === "function" ? l3fcHtml([p]) : ""}${typeof l3bqHtml === "function" ? l3bqHtml([p]) : ""}
    <div class="v3-sec">Läge</div>
    <div class="v3-grid">${f("x", "X")}${f("y", "Y")}${f("zAbs", "Z underkant", "0.01", placeBaseZ(p))}${f("dz", "Över ytan")}${lib.fence ? "" : f("rot", "Vridning", "1", p.rot, "°")}</div>
    <div class="v3-sub v3-ztop" title="Modellens koordinater: SWEREF 99 20 15 och modellens höjdsystem">${l3ZText(p)}</div>
    ${lib.fence ? "" : `<div class="v3-handles"><span>Handtag</span><button type="button" data-v3mode="translate" title="Pilar för att flytta (W)">↔ Flytta</button><button type="button" data-v3mode="rotate" title="Ring för att vrida (E)">⟳ Vrid</button></div>`}
    ${typeof l3kranHtml === "function" ? l3kranHtml(p) : ""}${typeof l3riggHtml === "function" ? l3riggHtml(p) : ""}
    ${lib.crew && typeof crewSideHtml === "function" ? crewSideHtml(p) : ""}${lib.smart && typeof smartSideHtml === "function" ? smartSideHtml(p) : ""}
    ${typeof detSideHtml === "function" ? detSideHtml(p) : ""}
    ${typeof l3edSideHtml === "function" ? l3edSideHtml(p) : ""}
    ${lib.mod && typeof modSideHtml === "function" ? modSideHtml(p) : ""}
    ${lib.mod || (lib.smart && typeof smDef === "function" && (smDef(p) || {}).noDims) ? "" : `<div class="v3-sec">Mått</div>
    <div class="v3-grid">${lib.isModel ? (A && A.kind === "mesh" ? f("mH", "Höjd", "0.1", mH) : `<div class="v3-sub">${typeof placeModelDims === "function" ? escHtml(placeModelDims(p)) : ""}</div>`) : lib.fence ? f("H", "Höjd") : f("L", "Längd") + f("B", "Bredd") + f("H", "Höjd")}
      ${lib.R ? f("R", "Räckvidd", "1") : ""}</div>`}
    ${typeof l3glowSideHtml === "function" ? l3glowSideHtml(p) : ""}
    ${typeof l3poseHtml === "function" ? l3poseHtml(p) : ""}
    ${typeof l3reachHtml === "function" ? l3reachHtml(p) : ""}
    ${!lib.isModel ? `<div class="v3-sec">Utseende</div><div class="v3-look"><label class="v3-look-c"><span>Färg</span><input type="color" data-v3f="color" value="${col}" /></label>
      <label class="v3-look-o"><span>Genomskinlighet <b data-v3ov>${Math.round((1 - (Number(p.opacity) || 1)) * 100)} %</b></span><input type="range" min="0" max="90" step="5" data-v3o value="${Math.round((1 - (Number(p.opacity) || 1)) * 100)}" /></label></div>` : ""}
    <div class="v3-sec">4D</div>
    <label class="v3-field"><span>Aktivitet</span><select data-v3f="itemId"><option value="">– ingen –</option>${itemOpts.map(r => `<option value="${escHtml(r.id)}" ${r.id === p.itemId ? "selected" : ""}>${escHtml(r.object_name || r.activity || r.id)}${r.start_date ? ` (${r.start_date} – ${r.end_date || ""})` : ""}</option>`).join("")}</select></label>
    <div class="v3-grid">${["start", "end"].map(k => `<label><span>${k === "start" ? "Start" : "Slut"}</span><input type="date" data-v3f="${k}" value="${p[k] || ""}" /></label>`).join("")}</div>
    <div class="v3-btns"><button type="button" id="v3Drop" title="Ställ objektet på ytan under det">${L3_ICO.down}Ställ på ytan</button>
      <button type="button" id="v3Copy" title="En kopia bredvid (Ctrl+D)">${L3_ICO.copy}Duplicera</button>
      <button type="button" id="v3Focus" title="Zooma hit (Skift+F)">${L3_ICO.focus}Zooma</button>
      <button type="button" id="v3Del" class="v3-danger" title="Ta bort (Delete) – kan ångras">${L3_ICO.trash}Ta bort</button>
      <button type="button" id="v3SpCopy" title="Kopiera i rad, runt en punkt eller speglat">Kopiera special</button>
      <button type="button" id="v3SpMove" title="Flytta exakt dX/dY/dZ, vrid kring en punkt eller spegla">Flytta special</button></div>`;
  { let lt = 0; const live = () => { clearTimeout(lt); lt = setTimeout(() => { placeTouch(p); l3RebuildOne(p); l3Changed(); }, 60); };
    const ci = side.querySelector('[data-v3f="color"]'), oi = side.querySelector("[data-v3o]");
    if (ci) ci.oninput = () => { if (!ci._snap) { placeSnapshot(); ci._snap = true; } p.color = ci.value; p.colorSet = true; const chip = side.querySelector(".v3-chip"); if (chip) chip.style.background = ci.value; live(); };
    if (oi) oi.oninput = () => { if (!oi._snap) { placeSnapshot(); oi._snap = true; } p.opacity = Math.round((1 - Number(oi.value) / 100) * 100) / 100; if (p.opacity >= 1) delete p.opacity; const b = side.querySelector("[data-v3ov]"); if (b) b.textContent = oi.value + " %"; live(); }; }
  side.querySelectorAll("[data-v3f]").forEach(inp => {
    const k = inp.dataset.v3f;
    inp.onchange = () => {
      placeSnapshot(); // ett steg i ångra per ändring (inte per klick i fältet)
      if (k === "name" || k === "color" || k === "start" || k === "end") p[k] = inp.value;
      else if (k === "itemId") {
        p.itemId = inp.value || null;
        const r = (items || []).find(x => x.id === p.itemId);
        if (r) { p.start = r.start_date || p.start || ""; p.end = r.end_date || p.end || ""; }
      } else {
        const v = placeNum(inp.value, p[k]);
        if (k === "x" || k === "y") { const d = v - p[k]; if (p.pts) p.pts = p.pts.map(q => k === "x" ? [placeR3(q[0] + d), q[1], q[2]] : [q[0], placeR3(q[1] + d), q[2]]); p[k] = placeR3(v); }
        else if (k === "mH") { const h = A.bbox.max[2] - A.bbox.min[2]; if (h > 0 && v > 0) p.scale = Math.round(v / h * 10000) / 10000; }
        else if (k === "rot") p.rot = ((v % 360) + 360) % 360;
        else if (k === "dz") p.dz = v;
        else if (k === "zAbs") placeSetBaseZ(p, placeNum(inp.value, placeBaseZ(p)));
        else p[k] = Math.max(k === "R" ? 0 : 0.01, v);
      }
      placeTouch(p); l3RebuildOne(p); l3Changed();
      // Z och överkant följer med när höjd, "Över ytan" eller Z ändras.
      const zt = side.querySelector(".v3-ztop"); if (zt) zt.textContent = l3ZText(p);
      const za = side.querySelector('[data-v3f="zAbs"]'); if (za) za.value = String(placeBaseZ(p)).replace(".", ",");
      const dzf = side.querySelector('[data-v3f="dz"]'); if (dzf && k === "zAbs") dzf.value = String(p.dz).replace(".", ",");
      if (k === "itemId" || k === "color") { side.dataset.id = ""; l3RenderSide(); }
    };
  });
  if (typeof l3edSideBind === "function") l3edSideBind(side, p);
  if (typeof l3reachBind === "function") l3reachBind(side, p);
  if (typeof l3kranBind === "function") l3kranBind(side, p);
  if (typeof l3riggBind === "function") l3riggBind(side, p);
  if (typeof l3poseBind === "function") l3poseBind(side, p);
  if (typeof l3glowSideBind === "function") l3glowSideBind(side, p);
  if (typeof detSideBind === "function") detSideBind(side, p, () => { side.dataset.id = ""; l3RenderSide(); });
  if (lib.smart && typeof smartBindSide === "function") smartBindSide(side, p, () => { l3RebuildOne(p); l3Changed(); side.dataset.id = ""; l3RenderSide(); });
  if (lib.crew && typeof crewBindSide === "function") crewBindSide(side, p, () => { l3RebuildOne(p); l3Changed(); side.dataset.id = ""; const act = document.activeElement; l3RenderSide(); });
  side.querySelectorAll("[data-v3mode]").forEach(b => { b.classList.toggle("on", b.dataset.v3mode === l3.gizmo.mode); b.onclick = () => l3Mode(b.dataset.v3mode); });
  if (typeof l3rpBind === "function") l3rpBind(side, [p]);
  if (typeof l3fcBind === "function") l3fcBind(side, [p]);
  if (typeof l3bqBind === "function") l3bqBind(side, [p]);
  if (lib.mod && typeof modSideBind === "function") modSideBind(side, p);
  side.querySelector("#v3Drop").onclick = l3DropSel;
  side.querySelector("#v3Copy").onclick = l3DuplicateSel;
  side.querySelector("#v3Focus").onclick = () => l3View("sel");
  side.querySelector("#v3Del").onclick = l3DeleteSel;
  side.querySelector("#v3SpCopy").onclick = () => l3OpenSpecial("copy");
  side.querySelector("#v3SpMove").onclick = () => l3OpenSpecial("move");
  side.querySelector("#v3Deselect").onclick = () => l3SelectIds([]);
  { const lk = side.querySelector("#v3SideLock"); if (lk) lk.onclick = () => l3LockToggle(); }
}
/* Infokort för ett planerat objekt (låda) eller ett objekt i byggnaden. */
function l3ShowHitInfo(h) {
  let itemId = null, title = "", extra = [];
  if (h.object === l3.objMesh) {
    const ids = h.object.userData.ids, i = h.face ? h.face.a : h.index;
    itemId = ids && ids[i];
  } else if (typeof l3bHitInfo === "function") {
    const b = l3bHitInfo(h);
    if (b) { itemId = b.itemId; title = b.name; extra = b.extra || []; }
  }
  const r = itemId ? (items || []).find(x => x.id === itemId) : null;
  const ph = l3Phase(r);
  const row = (k, v) => v ? `<tr><td>${k}</td><td>${escHtml(v)}</td></tr>` : "";
  const el = document.getElementById("v3Info");
  el.innerHTML = `<div class="v3-side-h"><i class="v3-chip" style="background:${phaseColor(r ? ph : "ingen")}"></i><b>${escHtml((r && (r.object_name || r.activity)) || title || "Objekt")}</b><button type="button" class="v3-x" title="Stäng">✕</button></div>
    <table class="v3-info-t">${r ? row("Aktivitet", r.activity) + row("Område", r.area) + row("Entreprenör", r.contractor) + row("Status", PHASE_LABELS[ph] || ph) + row("Period", r.start_date ? `${r.start_date} – ${r.end_date || ""}` : "") + row("Framdrift", r.progress != null ? r.progress + " %" : "") : row("Status", "Inte kopplat till planeringen")}${extra.map(([k, v]) => row(k, v)).join("")}</table>
    ${r && typeof l3ProgHtml === "function" ? l3ProgHtml([r]) : ""}
    ${r ? `<button type="button" class="v3-wide" id="v3InfoJump">Visa i 4D-planering</button>` : ""}`;
  el.classList.remove("hidden");
  el.querySelector(".v3-x").onclick = l3HideInfo;
  const j = el.querySelector("#v3InfoJump");
  if (j) j.onclick = () => askOpener("select", { ids: [r.id], jump: true }, 15000).then(() => l3Toast("Markerat i 4D-planering och i Trimble Connect.")).catch(e => l3Toast(e.message));
}
function l3HideInfo() { const el = document.getElementById("v3Info"); if (el) el.classList.add("hidden"); }

/* Biblioteket: sök, grupper med färg. Tryck på ett objekt och sedan i scenen. */
/* l3RenderLib (fliken 3D-bibliotek med mappar) finns i lagesplan-3dlib.js. */

/* Hämta modell (Victors önskemål 2026-10-09: "plocka in saker från Sketchfab i 3D-editorn"): samma
   panel som i Placera i 3D (place-models.js) – Sketchfab, projektets mappar i Trimble Connect eller
   en fil. Modellen sparas i projektets bibliotek (Egna modeller) och läggs sedan till med ett tryck. */
function l3OpenModels() {
  if (typeof pmOpenIn !== "function") { l3Status("Importera modell finns inte i den här versionen."); return; }
  const d = l3Dlg("v3Models", "Importera modell", `<div id="v3ModelBrowser" class="pm-browser"></div>`, {});
  d._onClose = () => { if (pmState.host === "v3ModelBrowser") { pmState.open = false; pmState.host = "placeModelBrowser"; pmState.onAdded = pmState.onClose = null; } };
  pmOpenIn("v3ModelBrowser", a => {
    l3DlgClose("v3Models");
    if (l3.tool !== "select" && typeof l3SetTool === "function") l3SetTool("select");
    l3.fenceId = null; l3.addType = `model:${a.id}`;
    l3RenderLib();
    l3Status(`"${a.name}" finns nu under Egna modeller. Tryck där den ska stå (Esc avbryter).`);
  }, () => l3DlgClose("v3Models"));
}

/* Namn ovanför etableringen (högst 80, de närmaste). */
/* Etiketterna återanvänder sina element och ändrar bara läge/text när det behövs (ritades förut om som HTML varje bild). */
const l3LabelPool = { nodes: [], sz: null };
function l3RenderLabels() {
  const host = document.getElementById("v3Labels");
  if (!host || !l3) return;
  if (typeof l3bubRender === "function") { try { l3bubRender(); } catch (e) { console.warn("Bubblor", e); } }
  const pool = l3LabelPool;
  const hideFrom = n => { for (let k = n; k < pool.nodes.length; k++) { const e = pool.nodes[k]; if (e.style.display !== "none") { e.style.display = "none"; e.className = "v3-label-x"; e.textContent = ""; e._t = ""; } } };
  if (!l3Prefs().labels || !l3.placeMeshes.size) { hideFrom(0); return; }
  const sz = l3.renderer.getSize(l3LabelPool.sz || (l3LabelPool.sz = new THREE.Vector2())), W = sz.x, H = sz.y, cam = l3.camera.position, vis = l3.groups.places.visible !== false;
  const list = [];
  if (vis) placements.forEach(p => {
    const g = l3.placeMeshes.get(p.id); if (!g || !g.visible) return; // dolda (H/I) och släckta placerade objekt har ingen etikett
    const v = new THREE.Vector3(g.position.x, g.position.y, g.position.z + l3PlaceHeight(p) + 0.6);
    list.push({ p, v, g, d: v.distanceToSquared(cam) });
  });
  list.sort((a, b) => a.d - b.d); if (list.length > 80) list.length = 80;
  let n = 0;
  for (const { p, v, g } of list) {
    v.project(l3.camera);
    if (v.z > 1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1) continue;
    const x = Math.round((v.x + 1) / 2 * W), y = Math.round((1 - v.y) / 2 * H);
    let el = pool.nodes[n]; if (!el) { el = document.createElement("div"); host.appendChild(el); pool.nodes.push(el); }
    if (el.parentNode !== host) host.appendChild(el);
    const cls = "v3-label" + (l3.sel.has(p.id) ? " on" : "") + (g.userData.off4d ? " off" : ""), txt = p.name || "";
    if (el.className !== cls) el.className = cls;
    if (el._t !== txt) { el.textContent = txt; el._t = txt; }
    const pos = x + "px," + y + "px";
    if (el._p !== pos) { el._p = pos; el.style.left = x + "px"; el.style.top = y + "px"; }
    if (el.style.display === "none") el.style.display = "";
    n++;
  }
  hideFrom(n);
}
/* "Z 12,350 – 14,950 (överkant)": underkant och överkant i modellens koordinater. */
function l3ZText(p) {
  const z0 = placeBaseZ(p), z1 = placeR3(z0 + (Number(l3PlaceHeight(p)) || 0));
  const n = v => v.toLocaleString("sv-SE", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  return `SWEREF 99 20 15 · Z ${n(z0)} (underkant) – ${n(z1)} (överkant)`;
}
function l3PlaceHeight(p) {
  const lib = placeLib(p.type) || {};
  if (lib.isModel) { const b = lib.model && lib.model.bbox; return b ? b.max[2] * placeScale(p) : 2; }
  if (p.type === "tornkran") return (Number(p.H) || 0) + 1.8;
  if (p.type === "sm:stallningfri") return Math.max(1, Number(p.H) || 1);   // H får vara negativ (-10…+20 över högsta marken)
  return Number(p.H) || 1;
}

// ---------------------------------------------------------------------
// Ångra / gör om, tangenter, sparning
// ---------------------------------------------------------------------
/* Ångra/gör om för vyn och byggnaden (Victor 2026-10-10: "om jag döljer ett objekt ska jag kunna backa
   för att visa det igen"): dölj, visa bara, visa alla och flytt av IFC-objekt. Etableringens egen
   historik (place3d.js) ligger kvar; pl/pr = hur lång den var när steget gjordes, så att Ctrl+Z alltid
   tar det senaste steget av de två. */
const l3VHist = { u: [], r: [], rec: 0 };
const l3PlU = () => (typeof placeUndoStack !== "undefined" ? placeUndoStack.length : 0);
const l3PlR = () => (typeof placeRedoStack !== "undefined" ? placeRedoStack.length : 0);
function l3VPush(undo, redo, label) {
  l3VHist.u.push({ undo, redo, label, pl: l3PlU() });
  if (l3VHist.u.length > 40) l3VHist.u.shift();
  l3VHist.r = [];
  l3UndoBtns();
}
/* Det som syns: etableringens dolda, planerade objekt, byggnadens dolda objekt (kompakt). */
function l3VisSnap() {
  return {
    hidden: [...l3.hidden], hiddenObjs: [...l3.hiddenObjs], isolated: !!l3.isolated, bldg: l3.groups.bldg.visible, obj: l3.objMesh ? l3.objMesh.visible : true,
    meshes: typeof l3b !== "undefined" ? l3b.models.flatMap(m => m.meshes.map(x => [x, Uint32Array.from(x.userData.l3b.hidden)])) : [],
  };
}
function l3VisApply(s) {
  l3.hidden = new Set(s.hidden); l3.hiddenObjs = new Set(s.hiddenObjs); l3.isolated = s.isolated;
  l3.placeMeshes.forEach((g, id) => { g.visible = !l3.hidden.has(id); });
  l3.groups.bldg.visible = s.bldg;
  s.meshes.forEach(([x, h]) => { const u = x.userData.l3b; if (!u || !x.parent) return; u.hidden = new Set(h); l3bApplyHidden(x); });
  l3BuildObjects();
  if (l3.objMesh) l3.objMesh.visible = s.obj;
  l3UpdateHidden(); l3RenderLegend();
}
/* Kör fn och lägger det som syntes före/efter i historiken (ett steg även om fn anropar andra steg). */
function l3VisRecord(label, fn) {
  if (l3VHist.rec) return fn();
  const before = l3VisSnap();
  l3VHist.rec++;
  try { return fn(); }
  finally {
    l3VHist.rec--;
    const after = l3VisSnap();
    l3VPush(() => l3VisApply(before), () => l3VisApply(after), label);
  }
}
function l3Undo() {
  if (typeof l3rkStoppa === "function") l3rkStoppa();   // en pågående körning av rörliga delar läggs i listan först, så att det är den som ångras
  const v = l3VHist.u[l3VHist.u.length - 1];
  if (v && v.pl >= l3PlU()) {
    l3VHist.u.pop(); v.undo(); v.pr = l3PlR(); l3VHist.r.push(v);
    l3UndoBtns(); l3Status(`Ångrat: ${v.label}.`); return;
  }
  if (typeof placeUndo !== "function" || !placeUndoStack.length) { l3Status("Inget att ångra."); return; }
  placeUndo();
  l3BuildPlacements(); l3RenderSide(); l3Changed();
  l3Status("Ångrat.");
}
function l3Redo() {
  if (typeof l3rkStoppa === "function") l3rkStoppa();
  const v = l3VHist.r[l3VHist.r.length - 1];
  if (v && v.pr >= l3PlR()) {
    l3VHist.r.pop(); v.redo(); v.pl = l3PlU(); l3VHist.u.push(v);
    l3UndoBtns(); l3Status(`Gjort om: ${v.label}.`); return;
  }
  if (typeof placeRedo !== "function" || !placeRedoStack.length) { l3Status("Inget att göra om."); return; }
  placeRedo();
  l3BuildPlacements(); l3RenderSide(); l3Changed();
  l3Status("Gjort om.");
}
function l3Key(e) {
  const box = document.getElementById("view3d");
  if (!l3 || !box || box.classList.contains("hidden")) return;
  const tag = e.target && e.target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  // Fotot i helskärm är öppet: Esc stänger det, övriga tangenter går till fotot (+ − 0 zoomar) och inte till 3D-vyn.
  if (typeof l3ph !== "undefined" && l3ph.big) {
    e.stopImmediatePropagation();
    if (e.key === "Escape") { e.preventDefault(); l3ph.big.remove(); l3ph.big = null; }
    else if (l3ph.big.onkeydown) l3ph.big.onkeydown(e);
    return;
  }
  // I 3D gäller bara 3D-vyns tangenter (lägesplanens genvägar och 2D-ångra ska inte reagera).
  e.stopImmediatePropagation();
  if (typeof l3peKey === "function" && l3peKey(e)) return; // redigera punktmoln (Esc, Enter, Ctrl+Z, Delete)
  if (typeof l3pfKey === "function" && l3pfKey(e)) return; // profilvyn (F fullskärm, Esc, 0)
  if (typeof l3dayKey === "function" && l3dayKey(e)) return; // dagsplaneringen (Delete, Esc)
  if (typeof l3spKey === "function" && l3spKey(e)) return; // ritningspanelen (Esc avbryter höjdhämtning)
  if (typeof l3clKey === "function" && l3clKey(e)) return; // hjälplinjer: Esc avbryter/avslutar
  if (typeof l3sqKey === "function" && l3sqKey(e)) return; // montagesekvens: Esc avbryter, Enter avslutar körvägen
  if (typeof l3rbKey === "function" && l3rbKey(e)) return; // armering: rita stav (Enter, Esc, Backspace)
  if (typeof l3wKey === "function" && l3wKey(e)) return; // gå-läget (WASD) har tangenterna
  if (typeof l3HandleKey === "function" && l3HandleKey(e)) return; // drag i ett handtag pågår
  if (typeof l3rxKey === "function" && l3rxKey(e)) return; // renderingens effekter: Esc avslutar utplaceringen
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (typeof l3KeyCustom === "function" && l3KeyCustom(e)) return; // egna kortkommandon gäller först
  if (mod && k === "z" && !e.shiftKey) { e.preventDefault(); l3Undo(); return; }
  if (mod && (k === "y" || (k === "z" && e.shiftKey))) { e.preventDefault(); l3Redo(); return; }
  if (mod && k === "c") { e.preventDefault(); l3CopySel(); return; }
  if (mod && k === "v") { if (typeof bib3dCtrlV === "function") { bib3dCtrlV(l3Paste); return; } e.preventDefault(); l3Paste(); return; }   // en modell från Mitt 3D-bibliotek i urklipp går före (place-bib3d.js)
  if (mod && k === "d") { e.preventDefault(); l3DuplicateSel(); return; }
  if (mod && k === "a") { e.preventDefault(); l3SelectIds(placements.filter(p => { const g = l3.placeMeshes.get(p.id); return g && g.visible; }).map(p => p.id)); return; }
  if (mod && k === "p") { e.preventDefault(); l3TogglePlan(); return; }
  if (e.key === "F2" && !mod) { e.preventDefault(); l3LogToggle(); return; }
  if (e.key === "Escape" && document.getElementById("v3TintPop")) { document.getElementById("v3TintPop").remove(); return; } // färgrutan
  if (e.key === "Escape" && typeof l3k !== "undefined" && (l3k.open || l3k.draft)) { l3kClose(); return; } // kommentarens popup
  if (e.key === "Escape" && typeof l3ss !== "undefined" && l3ss.sel) { l3ssSelect(null); return; } // markerad DXF/PDF
  // Delete tar bort markerade mått (Victor 2026-10-10) – låsta står kvar.
  if ((e.key === "Delete" || e.key === "Backspace") && typeof l3m !== "undefined" && l3m.sel && l3m.sel.size && !l3.sel.size && !(typeof l3bs !== "undefined" && l3bs.sel.length) && !(typeof l3d !== "undefined" && l3d.rec)) {
    e.preventDefault();
    const ids = [...l3m.sel], locked = ids.filter(id => (l3m.list.find(m => m.id === id) || {}).locked);
    ids.filter(id => !locked.includes(id)).forEach(id => l3mRemove(id));
    l3m.sel = new Set(locked); l3mDraw(); if (typeof l3kRenderTab === "function") l3kRenderTab();
    l3Status(locked.length ? `${ids.length - locked.length} mått borttagna – ${locked.length} låsta står kvar.` : `${ids.length === 1 ? "Måttet" : `${ids.length} mått`} borttaget (Ctrl+Z ångrar).`);
    return;
  }
  // Delete raderar markerade kopior av modellobjekt (Victor 2026-10-12).
  if ((e.key === "Delete" || e.key === "Backspace") && !l3.sel.size && typeof l3bs !== "undefined" && l3bs.sel.length && typeof l3bmCopyDelete === "function" && !(typeof l3bm !== "undefined" && l3bm.session)) { e.preventDefault(); l3bmCopyDelete(); return; }
  if (mod && k === "b" && l3PalToggle) { e.preventDefault(); l3PalToggle(); return; } // visa/dölj vänstermenyn
  if (typeof l3dwKey === "function" && l3dwKey(e)) return; // Rita / Modellera
  if (typeof l3dKey === "function" && l3dKey(e)) return; // DXF-redigering
  if (typeof l3DialogKey === "function" && l3DialogKey(e)) return;
  if (l3.vPick && e.key === "Escape") { l3.vPick = false; l3.renderer.domElement.style.cursor = ""; l3Status(""); return; }
  if (typeof l3ToolKey === "function" && l3ToolKey(e)) return;
  if (e.key === "Enter" && l3.fenceId) { l3EndAdd(); l3Status("Klart."); return; }
  if (e.key === "Escape" && typeof l3bm !== "undefined" && l3bm.session) { l3bmCancel(); return; }
  if (e.key === "Escape" && l3.phPick && typeof l3phPickCancel === "function") { l3phPickCancel(); return; }
  if (e.key === "Escape") { l3HideMenus(); l3HideInfo(); if (l3.addType) { l3EndAdd(); l3Status(""); } else { l3SelectIds([]); if (typeof l3bsClear === "function") l3bsClear(); } return; }
  if (e.key === "Home") { e.preventDefault(); l3Frame(true); return; }
  if (e.key === "?") { document.getElementById("v3HelpBtn").click(); return; }
  if (k === "f" && !mod) { // F = Snabbmått (Shift+F = zooma hit); F igen går tillbaka till Välj
    if (e.shiftKey) { if (l3SelBox().isEmpty()) l3View("iso"); else l3ZoomSelected(); return; }
    if (l3.tool === "measure" && l3Prefs().measure === "quick") { l3SetTool("select"); return; }
    l3SetPref("measure", "quick"); l3SetTool("measure"); return;
  }
  if (k === "v" && !mod) { l3StartV(); return; }
  if (k === "w") return l3Mode("translate");
  if (k === "e") return l3Mode("rotate");
  if ((e.key === "Delete" || e.key === "Backspace") && l3.sel.size) { e.preventDefault(); l3DeleteSel(); return; }
  if (l3.sel.size && l3.tool === "select") {
    const st = l3StepVal() * (e.shiftKey ? 10 : 1), rs = (({ 0.1: 5, 0.5: 15, 1: 45 })[l3StepVal()] || 1) * (e.shiftKey ? 2 : 1);
    // Pilarna följer skärmen (höger = åt höger i bilden), längs den världsaxel som ligger närmast.
    const R = l3ScreenAxis(1, 0), U = l3ScreenAxis(0, 1);
    const m = { ArrowLeft: [-st * R[0], -st * R[1], 0, 0], ArrowRight: [st * R[0], st * R[1], 0, 0], ArrowUp: [st * U[0], st * U[1], 0, 0], ArrowDown: [-st * U[0], -st * U[1], 0, 0], PageUp: [0, 0, st, 0], PageDown: [0, 0, -st, 0], ",": [0, 0, 0, rs], ".": [0, 0, 0, -rs] }[e.key];
    if (m) { e.preventDefault(); l3NudgeSel(...m); }
  }
}

/* Sparat i plan_placements.json (place3d.js sparar efter en kort paus) -> berätta för 4D-planering. */
let l3NotifyTimer = 0;
function l3Changed() {
  if (typeof l3MkRefresh === "function") l3MkRefresh({ type: "ändrat" });
  if (typeof l3edRefresh === "function") l3edRefresh();   // raderat, ångrat, kopierat: makadamens avdrag och skylt räknas om
  clearTimeout(l3NotifyTimer);
  l3SaveState("saving");
  l3NotifyTimer = setTimeout(async () => {
    try {
      await placeSaveNow();
      if (placeDirty.size || placeDeleted.size) { l3SaveState("err"); return; }
      l3SaveState("ok");
      await l3NotifyOpener();
    } catch (e) { l3SaveState("err", e.message); }
  }, 1200);
  l3UndoBtns();
  if (typeof l3RenderObjList === "function") l3RenderObjList();
  if (typeof l3ClashRefresh === "function") l3ClashRefresh();
  if (typeof l3StorageBuild === "function") l3StorageBuild(); // leveranserna följer upplaget
  l3Render();
}
function l3UndoBtns() {
  const u = document.getElementById("v3Undo"), r = document.getElementById("v3Redo");
  if (u) u.disabled = !(l3PlU() || l3VHist.u.length);
  if (r) r.disabled = !(l3PlR() || l3VHist.r.length);
}
async function l3NotifyOpener() { try { await askOpener("placementsChanged", {}, 15000); } catch (e) { /* 4D-planering är inte öppen – filen är ändå sparad */ } }
/* IFC direkt till datorn (Victor 2026-11-11): samma innehåll som "Spara som IFC i TC" men ingen uppladdning – filen laddas ner. Markerade objekt, annars hela etableringen. Egna IFC-modeller blir egna filer. */
async function l3DownloadIfc(opts = {}) {
  const b = document.getElementById("v3DlIfc"); if (b) b.disabled = true;
  try {
    const ids = (opts.ids || [...l3.sel]).filter(id => placements.some(p => p.id === id)), only = ids.length ? new Set(ids) : null, proj = typeof projectName !== "undefined" && projectName ? projectName : "";
    if (typeof placeModelsPrepare === "function") { try { await placeModelsPrepare(); } catch (e) { /* GLB-modeller utan nät hoppas över */ } }
    await placeMapparLoad();
    const r = buildPlacementsIfc(proj, only), stamp = placeStamp();
    let extra = []; if (typeof placeModelIfcFiles === "function") { try { extra = await placeModelIfcFiles(stamp, only); } catch (e) { console.warn("Egna IFC-modeller kunde inte tas med", e); } }
    if (!r && !extra.length) { l3Status("Det finns inga objekt att exportera – markera något eller placera objekt först.", true); return; }
    const safe = s => String(s).replace(/[\\/:*?"<>|]/g, "-"), dflt = ids.length === 1 ? (placements.find(p => p.id === ids[0]).name || "Objekt") : ids.length ? `Etablering urval ${ids.length} objekt` : `Etablering ${proj || "4D-planering"}`;
    const given = opts.name != null ? opts.name : await uiPrompt(ids.length ? "Namn på IFC-filen med det markerade (datum och klockslag läggs till):" : "Namn på IFC-filen (datum och klockslag läggs till):", dflt, { ok: "Ladda ner", extra: ifcFmtSeg() });
    if (given == null) { l3Status("Nedladdningen avbröts."); return; }
    const base = String(given).replace(/\.ifc(zip)?$/i, "").trim() || dflt;
    const files = await Promise.all([...(r ? [new File([new TextEncoder().encode(r.text)], safe(`${base} ${stamp}.ifc`), { type: "application/x-step" })] : []), ...extra].map(f => ifcOutFile(f)));
    files.forEach(f => downloadBlob(f, f.name));
    const n = (r ? r.n : 0) + extra.length, msg = `✓ ${n} objekt som IFC till datorn (${files.map(f => f.name).join(", ")}).`; l3Status(msg); l3Toast(msg);
  } catch (e) { l3Status("Kunde inte skapa IFC-filen: " + e.message, true); }
  if (b) b.disabled = false;
}
/* Går det inte att spara i Trimble Connect (4D-planering inte öppen, fristående läge) laddas filen ner till datorn i stället (Victor 2026-12-01: "om det inte går ska den sparas till hårddisken"). */
const l3NoOpener = e => /inte öppen|kräver Trimble Connect|fristående/i.test(String(e && e.message || e));
async function l3SaveIfc() {
  const b = document.getElementById("v3SaveIfc");
  b.disabled = true;
  let fileName = null;
  if (typeof bridgeWin === "function" && !bridgeWin()) {   // ingen Trimble Connect att spara i: direkt till hårddisken
    l3Status("4D-planering är inte öppen – IFC-filen laddas ner till datorn i stället.");
    try { await placeSaveNow(); } catch (e) { /* lokalt sparad ändå */ }
    await l3DownloadIfc(); b.disabled = false; return;
  }
  l3Status("Sparar etableringen och skapar IFC i Trimble Connect…");
  let dl = false;
  try {
    await placeSaveNow();
    const ids = [...l3.sel].filter(id => placements.some(p => p.id === id)), one = ids.length === 1 ? placements.find(p => p.id === ids[0]) : null;
    const dflt = one ? one.name : ids.length ? `Etablering urval ${ids.length} objekt` : "Etablering " + (typeof projectName !== "undefined" && projectName ? projectName : "");
    fileName = await uiPrompt(ids.length ? "Namn på IFC-filen med det markerade (datum och klockslag läggs till):" : "Namn på IFC-filen (datum och klockslag läggs till så att inget skrivs över):", dflt, { ok: "Spara i Trimble Connect", extra: ifcFmtSeg() });
    if (fileName == null) { l3Status("Sparandet avbröts."); b.disabled = false; return; }
    // Säkerhetskopia (Victor 2026-12-03): IFC-filen laddas alltid ner till datorn också, så den finns kvar även om Trimble Connect inte svarar.
    try { await l3DownloadIfc({ name: fileName }); dl = true; } catch (e) { console.warn("Nedladdning", e); }
    const r = await askOpener("placeSaveIfc", ids.length ? { ids, fileName: String(fileName).trim(), placementData: ids.map(id => JSON.parse(JSON.stringify(placements.find(p => p.id === id)))), ...ifcFmtMsg() } : { fileName: String(fileName).trim(), ...ifcFmtMsg() }, 0);
    const msg = r && r.n ? `✓ ${r.n} objekt sparade som IFC i Trimble Connect${r.files ? ` (${r.files.join(", ")})` : ""}${dl ? " och på datorn" : ""}.` : "Inget att spara." + (r && r.why ? ` (${r.why})` : r && r.n === undefined ? " (4D-planering svarade inte som väntat – ladda om tillägget i Trimble Connect så att det får den senaste versionen)" : "");
    l3Status(msg); l3Toast(msg);
  } catch (e) {
    if (l3NoOpener(e)) { if (dl) l3Status("Det gick inte att spara i Trimble Connect (" + e.message.split(".")[0] + ") – men IFC-filen ligger nedladdad på datorn.", true); else { l3Status("Det gick inte att spara i Trimble Connect (" + e.message.split(".")[0] + ") – IFC-filen laddas ner till datorn i stället."); try { await l3DownloadIfc(fileName != null ? { name: fileName } : {}); } catch (e2) { l3Status("Kunde inte skapa IFC-filen: " + e2.message, true); } } }
    else l3Status("Kunde inte spara som IFC i Trimble Connect: " + e.message + (dl ? " – men IFC-filen ligger nedladdad på datorn." : ""), true);
  }
  b.disabled = false;
}

document.addEventListener("DOMContentLoaded", () => {
  const b = document.getElementById("btn3d"); if (b) b.onclick = () => open3d();
  // Öppnad via "Öppna 3D-vy" i 4D-planering (?view=3d): vänta tills arbetsytan är inläst.
  if (new URLSearchParams(location.search).get("view") === "3d") {
    l3LoadScripts().catch(() => {}); // 3D-motorn hämtas medan planeringen och ritningen laddas
    let n = 0;
    const t = setInterval(() => {
      if (++n > 120) { clearInterval(t); if (typeof bootHide === "function") bootHide(); return; }
      if (typeof plan !== "undefined" && plan && page && !(typeof busyJobs !== "undefined" && busyJobs.has("plan"))) {
        clearInterval(t);
        if (typeof bootSet === "function") bootSet("Öppnar 3D-vyn…", 0.97);
        Promise.resolve(open3d()).catch(() => {}).finally(() => { if (typeof bootHide === "function") bootHide(); });
      }
    }, 500);
  }
});
