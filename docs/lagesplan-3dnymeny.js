/* Högerklick i nya utseendet (prefix l3nm): menyn beror på vad man klickar på OCH vilket verktyg som är igång.
   Verktyg igång → verktygets egna val. Annars: byggnadsdel (efter typ), placerat objekt (kran, staket, ritat …), punktmoln, ritning, mark, tom yta.
   Varje val anropar editorns befintliga funktioner eller trycker på samma knapp som finns i panelen. Gamla utseendet har kvar sina menyer. */
const l3nmFn = n => { try { const f = (0, eval)(n); return typeof f === "function" ? f : null; } catch (e) { return null; } };
const l3nmKey = k => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
const l3nmQ = s => { const b = document.querySelector("#view3d " + s); return b && !b.disabled ? b : null; };
const l3nmBtn = (t, s, ic, o) => l3nmQ(s) ? [t, () => { const b = l3nmQ(s); if (b) b.click(); }, { ic, ...o }] : null;
/* Öppnar ett fält eller en ruta i egenskapspanelen och ställer markören där. */
const l3nmFalt = (t, s, ic) => l3nmQ(s) ? [t, () => { const b = l3nmQ(s); if (!b) return; if (b.tagName === "DETAILS") b.open = true; for (let d = b.closest("details"); d; d = d.parentElement.closest("details")) d.open = true; b.scrollIntoView({ block: "center" }); const f = b.matches("input,select") ? b : b.querySelector("input,select"); if (f) { f.focus(); if (f.type === "color") f.click(); else if (f.showPicker) try { f.showPicker(); } catch (e) { /* fältet är markerat ändå */ } } }, { ic }] : null;
/* Rena listan: tomma val bort, streck bara mellan grupper. */
const l3nmGrupper = (...g) => { const o = []; g.map(x => x.filter(Boolean)).filter(x => x.length).forEach((x, i) => { if (i) o.push(null); o.push(...x); }); return o; };
const l3nmVerktyg = t => l3SetTool(t);
const l3nmDolt = () => !!(l3.hidden.size || l3.hiddenObjs.size || l3.isolated || (typeof l3b !== "undefined" && l3b.models.some(m => m.meshes && m.meshes.some(x => x.userData.l3b && x.userData.l3b.hidden && x.userData.l3b.hidden.size))));
const l3nmVisa = () => ["Visa alla dolda", () => l3ShowAll(), { ic: "eye", kbd: "U" }];
const l3nmKomm = (at, hit) => at && l3nmFn("l3kNew") ? ["Kommentar här…", () => l3kNew(at, hit), { ic: "message" }] : null;
const l3nmSnitt = hit => hit && hit.face ? ["Snitt här", () => { const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize(); if (n.dot(l3.camera.position.clone().sub(hit.point)) < 0) n.negate(); l3AddClip(n.negate(), hit.point.clone()); }, { ic: "scissors" }] : null;
const l3nmMat = e => ["Mät härifrån", () => { l3muMeasure("dist"); if (l3.tool === "measure") l3Tap(e); }, { ic: "ruler", kbd: "T" }];
const L3NM_MATT = [["smart", "Smartmått"], ["dist", "Avstånd"], ["point", "Punkt (koordinat)"], ["poly", "Polylinje"], ["angle", "Vinkel"], ["slope", "Lutning"], ["area", "Yta"], ["volume", "Volym"]];
const L3NM_BYGG = { road: "Byggväg", wall: "Stödmur", bygg: "Byggdel", glow: "Lysande stråk", profile: "Profil längs linje" };
const L3NM_FLERA = new Set(["poly", "area", "volume", "road", "wall", "bygg", "glow", "profile"]);

/* 1. Ett verktyg är igång */
function l3nmVerktygMeny(x, y, e) {
  const fast = l3nmQ("#v3SnapBtn") ? ["Fäst mot…", () => l3nmQ("#v3SnapBtn").click(), { ic: "target" }] : null, ut = ["Avsluta verktyget", () => l3nmVerktyg("select"), { ic: "x", kbd: "Esc" }];
  if (l3.clipPick) return [l3nmGrupper([["Lägg snittet här", () => l3Tap(e), { ic: "scissors" }]], [["Avbryt", () => { l3.clipPick = false; l3.renderer.domElement.style.cursor = ""; l3Status("Snittet avbröts."); }, { ic: "x" }]]), "Snitt"];
  if (l3.fenceId) return [l3nmGrupper([["Klar", () => l3nmKey("Enter"), { ic: "check", kbd: "Enter" }]], [["Avbryt", () => l3nmKey("Escape"), { ic: "x", kbd: "Esc" }]]), "Rita punkt för punkt"];
  if (l3.addType) { const l = typeof placeLib === "function" && placeLib(l3.addType); return [l3nmGrupper([["Placera här", () => l3Tap(e), { ic: "pin" }]], [["Avsluta placeringen", () => l3nmKey("Escape"), { ic: "x", kbd: "Esc" }]]), "Placera " + ((l && l.label) || "objekt")]; }
  const t = l3.tool; if (!t || t === "select") return null;
  if (t === "measure") {
    const m = l3Prefs().measure || "dist", n = (l3t.mp || []).length, pa = n || l3t.step, namn = (L3NM_MATT.find(q => q[0] === m) || [])[1] || L3NM_BYGG[m] || "Mät";
    return [l3nmGrupper([L3NM_FLERA.has(m) && n > 1 ? ["Klar", () => l3nmKey("Enter"), { ic: "check", kbd: "Enter" }] : null, pa ? ["Börja om", () => { l3nmVerktyg("measure"); }, { ic: "undo" }] : null],
      L3NM_BYGG[m] ? [] : L3NM_MATT.map(([k, l]) => [l, () => l3muMeasure(k), { on: k === m, ic: "ruler" }]), [fast], [ut]), L3NM_BYGG[m] || "Mät: " + namn.toLowerCase()];
  }
  if (t === "draw" || t === "model") {
    const m = l3dwMode(), n = l3dw.pts.length || l3dw.op, lista = L3DW_MODES[t].filter(q => L3DW_IMPL.has(q[0]));
    return [l3nmGrupper([n ? ["Klar", () => l3nmKey("Enter"), { ic: "check", kbd: "Enter" }] : null, l3dw.pts.length > 1 && /^(line|poly|poly3d)$/.test(m) ? ["Ångra senaste punkten", () => l3nmKey("Backspace"), { ic: "undo", kbd: "⌫" }] : null, n ? ["Avbryt det påbörjade", () => l3nmKey("Escape"), { ic: "x" }] : null],
      lista.map(([k, l, key]) => [l, () => l3dwSetMode(k), { on: k === m, kbd: key, ic: t === "draw" ? "pencil" : "cube" }]), [fast], [ut]), t === "draw" ? "Rita" : "Modellera"];
  }
  if (/^(move|rotate|align)$/.test(t)) {
    const V = [["move", "Flytta", "M", "move"], ["rotate", "Vrid", "Q", "rotcw"], ["align", "Rikta kant mot kant", "A", "setsquare"]];
    return [l3nmGrupper([l3t.step ? ["Börja om", () => l3nmVerktyg(t), { ic: "undo" }] : null], V.map(([k, l, kbd, ic]) => [l, () => l3nmVerktyg(k), { on: k === t, kbd, ic }]), [fast], [ut]), V.find(v => v[0] === t)[1]];
  }
  return [l3nmGrupper([fast], [ut]), "Verktyg"];
}
/* 2. Byggnadsdel (IFC): valen beror på typen */
function l3nmSammaTyp() {
  const cls = new Set(l3bs.sel.map(s => (s.mesh.userData.l3b.ranges[s.ri] || {}).cls).filter(Boolean)), ut = [];
  l3b.models.forEach(m => (m.meshes || []).forEach(mesh => { const u = mesh.userData.l3b; if (u) u.ranges.forEach((r, ri) => { if (cls.has(r.cls)) ut.push({ mesh, ri, key: l3bsKey(mesh, ri) }); }); }));
  const sedd = new Set(), lista = ut.filter(q => !sedd.has(q.key) && sedd.add(q.key)); l3bsSet(lista); l3Status(`${lista.length} objekt av samma typ är markerade.`);
}
const L3NM_TYP = { WALL: "Vägg", SLAB: "Bjälklag", COLUMN: "Pelare", BEAM: "Balk", FOOTING: "Grund", PILE: "Påle", DOOR: "Dörr", WINDOW: "Fönster", ROOF: "Tak", STAIR: "Trappa", RAILING: "Räcke", PLATE: "Plåt", MEMBER: "Stång", COVERING: "Beklädnad", CURTAINWALL: "Glasfasad", REINFORCING: "Armering", FLOW: "Installation", PIPE: "Rör", DUCT: "Kanal", SPACE: "Rum", FURNISHING: "Inredning", AIRTERMINAL: "Luftdon", CABLE: "Kabelstege", LIGHTFIXTURE: "Belysning", TRANSPORTELEMENT: "Hiss", UNITARYEQUIPMENT: "Aggregat", SANITARYTERMINAL: "Sanitet", ELECTRIC: "Elutrustning", OUTLET: "Uttag", VALVE: "Ventil", PUMP: "Pump", FAN: "Fläkt", TANK: "Tank", FURNITURE: "Inredning", OPENING: "Öppning", RAMP: "Ramp", ELEMENTASSEMBLY: "Sammansättning", DISCRETEACCESSORY: "Tillbehör", MECHANICALFASTENER: "Fästelement", FASTENER: "Fästelement", TENDON: "Spännarmering", CHIMNEY: "Skorsten", SHADINGDEVICE: "Solskydd" };
function l3nmByggdel(x, y, e, hit, ent) {
  const key = l3bsKey(ent.mesh, ent.ri); if (!l3bs.sel.some(s => s.key === key)) { if (l3.sel.size) l3SelectIds([]); l3bsTap(hit, false); }
  const n = l3bs.sel.length, r = ent.mesh.userData.l3b.ranges[ent.ri] || {}, cls = String(r.cls || "").toUpperCase().replace(/^IFC/, ""), typ = Object.keys(L3NM_TYP).find(k => cls.startsWith(k)), at = hit.point.clone();
  const gjuts = !cls || /^(WALL|SLAB|COLUMN|BEAM|FOOTING|PILE|BUILDINGELEMENTPROXY)/.test(cls), finns = l3nmQ("#v3GAdd");
  const G = l3uMeny(l3uMal());
  return [l3nmGrupper(G.vy,
    [r.cls ? ["Markera alla av samma typ", l3nmSammaTyp, { ic: "filter" }] : null, l3nmBtn("Koppla till aktivitet…", "#v3BsCouple", "calendar"), l3nmBtn("Visa i 4D-planering", "#v3BsJump", "calendar"), finns ? ["Lägg i grupp…", () => l3nmFalt("", "#v3GAdd")[1](), { ic: "folder" }] : null, l3nmBtn("Färg och genomskinlighet…", "#v3BsTint", "palette"), l3nmBtn("Gör redigerbar", "#v3BsEdit", "pencil"), gjuts ? l3nmBtn("Gjutform runt", "#v3BsForm", "box") : null, gjuts ? l3nmBtn("Gjutform efter formen…", "#v3BsFormFit", "box") : null, n > 1 ? ["Spränga isär", () => l3xStart(), { ic: "maximize" }] : null, n > 1 ? ["Sammanfoga", () => l3unRun(), { ic: "layers" }] : null],
    G.flytta, G.kopiera, [l3nmMat(e), l3nmSnitt(hit), l3nmKomm(at, hit)], G.ut), l3uModell(l3uMal()) ? l3uModell(l3uMal()).name : n > 1 ? `${n} byggnadsdelar` : (r.name || (typ ? L3NM_TYP[typ] : "Byggnadsdel"))];
}
/* 3. Placerat objekt: gemensamma val, sedan det som hör till just den sorten */
function l3nmPlacerat(x, y, e, id) {
  if (!l3.sel.has(id)) l3SelectIds([id]);
  const n = l3.sel.size, p = l3SelList()[0] || {}, lib = (typeof placeLib === "function" && placeLib(p.type)) || {}, hit = l3Ray(e, l3Surfaces())[0], at = hit ? hit.point.clone() : null;
  const ring = l3nmQ('[data-kran="ring"]');
  const G = l3uMeny(l3uMal());
  return [l3nmGrupper(G.vy,
    n === 1 ? [ring ? [ring.checked ? "Göm arbetsradien" : "Visa arbetsradien", () => ring.click(), { ic: "compass" }] : null, l3nmBtn("Vrid överdelen 15° moturs", '[data-kran-step="15"]', "rotccw"), l3nmBtn("Vrid överdelen 15° medurs", '[data-kran-step="-15"]', "rotcw"), l3nmFalt("Dela i bitar…", ".v3-bqsplit", "scissors"), l3nmFalt("Klipp mot yta…", ".v3-fclip", "scissors"), l3nmFalt("Koppla till aktivitet…", '[data-v3f="itemId"]', "calendar"), l3nmFalt("Ersätt med…", "[data-v3replace]", "swap"), l3nmFalt("Färg…", '[data-v3f="color"]', "palette")] : [["Sammanfoga", () => l3unRun(), { ic: "layers" }]],
    [["Markera alla av samma typ", () => l3SelectSimilar(), { ic: "filter" }]], G.flytta, G.kopiera, [l3nmMat(e), l3nmKomm(at, hit)], G.ut), n > 1 ? `${n} objekt` : (p.name || lib.label || "Objekt")];
}
/* 3b. Ritningar och punktmoln: samma verktyg, plus det som bara de har */
function l3nmBlad(kind, o, e, at) {
  l3uVal(kind, o.id); const G = l3uMeny(l3uMal()), egna = {
    cad: [["Redigera linjerna", () => l3dStart(o.id), { ic: "pencil" }], ["Byt färg…", () => { const c = l3nmQ("#v3SsCol"); if (c) c.click(); }, { ic: "palette" }]],
    pdf: [["Genomskinlighet…", () => l3nmFalt("", "#v3SsOp")[1](), { ic: "sliders" }]],
    rd: [["Passa in med två punkter", () => { const b = document.querySelector('#v3RdPanel [data-rd-act="fit"]'); if (b) b.click(); }, { ic: "target" }], ["Beskär", () => l3rdCropDrag(o), { ic: "scissors" }]],
    pc: [["Klipp bort punkter", () => l3peStart(o.id), { ic: "scissors" }], ["Dela i bitar…", () => l3pcsStripsOpen(o.id), { ic: "grid" }], ["Skapa yta av molnet…", () => l3pmDialog(o.id), { ic: "layers" }], at ? ["Sätt nollnivå här", () => { l3SetPref("pcZ0", Math.round((at.z + l3.O[2]) * 100) / 100); l3SetPref("pcMode", "z"); l3pcRecolor(); }, { ic: "target" }] : null],
  }[kind];
  return [l3nmGrupper(G.vy, egna, G.flytta, G.kopiera, [e ? l3nmMat(e) : null, l3nmKomm(at, null)], G.ut), kind === "pdf" ? "Ritning (mark)" : o.name];
}
/* 4. Mark och tom yta */
function l3nmTomt(e, hit) {
  const at = hit ? hit.point.clone() : null, ritn = document.getElementById("v3ShowPlan"), klipp = l3.clip && l3.clip.length;
  return [l3nmGrupper(
    [(klipp || l3u.klipp) && at ? ["Klistra in här", () => l3Paste(at), { ic: "clipboard", kbd: "Ctrl+V" }] : null, l3nmKomm(at, hit), hit ? l3nmMat(e) : null, hit && hit.object !== l3.planMesh ? l3nmSnitt(hit) : null],
    [["Visa hela modellen", () => l3Frame(true), { ic: "maximize", kbd: "Home" }], ["Uppifrån", () => l3View("top"), { ic: "map" }], ["3D-översikt", () => l3View("iso"), { ic: "cube" }], l3nmDolt() ? l3nmVisa() : null],
    [hit && hit.object === l3.planMesh && ritn && ritn.checked ? ["Markera ritningen på marken", () => l3uVal("pdf"), { ic: "file" }] : null, ritn && l3.planMesh ? [ritn.checked ? "Släck ritningen på marken" : "Visa ritningen på marken", () => { ritn.checked = !ritn.checked; ritn.dispatchEvent(new Event("change")); }, { ic: "file" }] : null, l3.clips && l3.clips.length ? ["Ta bort alla snitt", () => l3ClearClips(), { ic: "scissors" }] : null, l3nmBtn("Visningsval…", "#v3ShowBtn", "sliders")]), at ? "Marken" : "Vyn"];
}
function l3nmOppna(x, y, e) {
  l3HideMenus(); let m = l3nmVerktygMeny(x, y, e);
  if (!m) {
    if ((typeof l3d !== "undefined" && l3d.rec) || (typeof l3w !== "undefined" && l3w.picking)) return false;
    const id = l3PlaceAt(e), hit = l3Ray(e, l3Surfaces())[0], ent = !id && hit && typeof l3bsFromHit === "function" ? l3bsFromHit(hit) : null;
    const rd = !id && l3uRitnVid(e, hit && hit.object !== l3.planMesh ? hit.distance : null), pk = !id && !ent && typeof l3pcPick === "function" ? l3pcPick(e) : null, cad = !id && !ent && typeof l3ssCadAt === "function" ? l3ssCadAt(e) : null;
    if (rd) m = l3nmBlad("rd", rd.d, e, rd.point); else if (id) m = l3nmPlacerat(x, y, e, id); else if (ent) m = l3nmByggdel(x, y, e, hit, ent);
    else if (pk && pk.cloud) m = l3nmBlad("pc", pk.cloud, e, pk.point.clone()); else if (cad) m = l3nmBlad("cad", cad, e, hit ? hit.point.clone() : null);
    else if (hit && hit.object === l3.planMesh && l3ss.sel && l3ss.sel.kind === "pdf") m = l3nmBlad("pdf", plan, e, hit.point.clone());
    else if (hit && (hit.object === l3.objMesh)) return false;
    else { if (!hit && l3.planMesh) { const g = l3Ray(e, [l3.planMesh])[0]; m = l3nmTomt(e, g || null); } else m = l3nmTomt(e, hit || null); }
  }
  l3Pop(x, y, m[0], m[1]); return true;
}
(function l3nmStart() {
  if (typeof l3OpenCtx !== "function" || typeof l3Pop !== "function") return;
  const gammal = l3OpenCtx, pop = l3Pop, lf = typeof l3lfMenu === "function" ? l3lfMenu : null, pa = () => typeof l3ny !== "undefined" && l3ny.on;
  window.l3OpenCtx = function (x, y, e) { if (pa() && l3) { try { if (l3nmOppna(x, y, e)) return; } catch (err) { console.warn("Högerklicksmenyn", err); } } return gammal.apply(this, arguments); };
  /* Alla små menyer får ikoner och bock för det som är valt. */
  window.l3Pop = function (x, y, items, title) {
    const p = pop.apply(this, arguments); if (!pa() || !p) return p; const m = new Map(items.filter(Boolean).map(i => [i[0], i[2] || {}]));
    p.querySelectorAll(":scope > button").forEach(b => { const o = m.get(b.querySelector("span").textContent) || {}; if (o.ic || o.on) b.insertAdjacentHTML("afterbegin", uiIcon(o.on ? "check" : o.ic, "v3-ctx-ic")); if (o.nej) { b.classList.add("v3-nej"); b.title = o.nej; } if (o.on) { b.classList.add("on"); b.setAttribute("aria-checked", "true"); } });
    l3UiCtxIcons(p); const h = p.offsetHeight; p.style.maxHeight = innerHeight - 12 + "px"; p.style.top = Math.max(6, Math.min(y, innerHeight - Math.min(h, innerHeight - 12) - 6)) + "px"; const w = p.offsetWidth; p.style.left = Math.max(6, Math.min(x, innerWidth - w - 8)) + "px"; return p;
  };
  /* Ord som originalets ikonlista saknar. Bara i det nya utseendet. */
  const EXTRA = [[/^släck/, "eyeoff"], [/^fäll ut/, "maximize"], [/^fäll ihop/, "minus"], [/^placera/, "pin"], [/lagren|^inställning/, "layers"], [/^koppla|beroende/, "link"], [/^importera|^hämta/, "download"], [/^öppna/, "folder"], [/^nollställ/, "undo"], [/^justera|^visning/, "sliders"], [/^spara/, "save"]];
  const ikoner = l3UiCtxIcons; window.l3UiCtxIcons = function (cx) {
    ikoner(cx); if (!pa()) return; cx.querySelectorAll(":scope > button > i.v3-ctx-ic").forEach(i => { const t = i.parentElement.textContent.trim().toLowerCase(), h = EXTRA.find(([r]) => r.test(t)), u = h && uiIcon(h[1], "v3-ctx-ic"); if (u) i.outerHTML = u; });
  };
  if (typeof l3gaMenu === "function") { const ga = l3gaMenu; window.l3gaMenu = function () { const r = ga.apply(this, arguments), m = document.getElementById("v3GaMenu"); if (pa() && m) window.l3UiCtxIcons(m); return r; }; }
  /* Rubrik i Lager: bara det som gäller rubriken själv. */
  const rubrik = h => {
    const T = h.querySelector(".v3-lsec-t"), n = T.cloneNode(true); n.querySelectorAll("i, em, svg").forEach(e => e.remove()); const ut = [], tand = [...h.querySelectorAll('input[type="checkbox"]')][0];
    if (tand) ut.push([tand.checked ? "Släck alla" : "Tänd alla", () => tand.click()]);
    ut.push([T.getAttribute("aria-expanded") === "true" ? "Fäll ihop" : "Fäll ut", () => T.click()]);
    h.querySelectorAll("button").forEach(b => { if (b === T || b.matches("[data-l3l-foldin]") || !b.getClientRects().length) return; const t = (b.title || b.dataset.tip || b.getAttribute("aria-label") || "").split(/\s[–(—]/)[0].trim(); if (t) ut.push([t.length > 38 ? t.slice(0, 36) + "…" : t, () => b.click()]); });
    return { title: n.textContent.trim(), items: ut };
  };
  if (lf) window.l3lfMenu = function () { const r = lf.apply(this, arguments); if (pa() && l3lf.menu) l3UiCtxIcons(l3lf.menu); return r; };
  /* Rader i panelerna: biblioteket och egenskaperna får egna val. */
  const rader = l3PalItems; window.l3PalItems = function (t) {
    if (!pa()) return rader(t); const hr = t.closest(".v3-lsec-h"); if (hr && hr.querySelector(".v3-lsec-t")) return rubrik(hr);
    const tit = s => s.replace(/\s+/g, " ").trim().slice(0, 44);
    const k = t.closest(".v3-pp-k"); if (k) return { title: tit((k.querySelector("span") || k).textContent), items: [["Visa värdena", () => k.click(), { ic: "filter" }]] };
    const l = t.closest("[data-v3add]"); if (l) { const f = l.parentElement.querySelector("[data-lvfav]"); return { title: tit(l.textContent), items: [["Placera i modellen", () => l.click(), { ic: "pin" }], f ? [f.classList.contains("on") ? "Ta bort från favoriter" : "Lägg till i favoriter", () => f.click(), { ic: "star" }] : null].filter(Boolean) }; }
    if (t.closest(".v3-lv-sec")) return null;
    const rad = t.closest(".v3-lr"), hitta = (s, k) => { const b = rad && rad.querySelector(s); return b && b.dataset[k]; }, bas = rader(t), mid = hitta("[data-l3l-model]", "l3lModel"), cid = hitta('[data-l3s^="cad:"]', "l3s"), pid = hitta("[data-pc-eye]", "pcEye"), rid = hitta("[data-rd-sel],[data-rd-eye]", "rdSel") || hitta("[data-rd-eye]", "rdEye");
    const mod = mid && l3b.models.find(m => m.id === mid && m.visible), cl = pid && l3pc.clouds.find(c => c.id === pid && c.visible), cd = cid && cads().find(c => "cad:" + c.id === cid), rd = rid && typeof l3rdGet === "function" && l3rdGet(rid);
    if (mod || cl || (cd && ls(cid).visible) || (rd && rd.vis)) {
      const ents = mod && mod.meshes.flatMap(mesh => mesh.userData.l3b ? mesh.userData.l3b.ranges.map((r, ri) => ({ mesh, ri })) : []), mal = mod ? [{ kind: "part", ents }] : cl ? [{ kind: "pc", o: cl }] : cd ? [{ kind: "cad", o: cd }] : [{ kind: "rd", o: rd }];
      if (mod && !ents.length) return bas; const G = l3uMeny(mal, async () => { if (mod) { if (l3uModell(l3uMal()) !== mod) await l3lSelectModel(mod.id); } else l3uVal(mal[0].kind, mal[0].o.id); }), egna = ((bas && bas.items) || []).filter(i => i && !/^(släck|zooma|ta bort|radera|exportera|markera hela|visa bara|justera höjd|dölj)/i.test(i[0]));
      return { title: (bas && bas.title) || mal[0].o && mal[0].o.name || mod.name, items: l3nmGrupper(G.vy, egna, G.flytta, G.kopiera, G.ut) };
    }
    return bas;
  };
})();
