/* Lager i nya utseendet (prefix l3nl). Allt som syns i modellen tänds och släcks på ett ställe:
   Byggdelar (per typ eller våning), Placerade objekt, modeller, punktmoln, ritningar och – flyttade hit från sin egen flik – kommentarer, mått, foton och körvägar.
   Det som är släckt sparas per projekt i webbläsaren och är släckt nästa gång. "Visa bara de markerade" är tillfälligt och sparas inte.
   En egen visning kan sparas med namn. Gamla utseendet rörs inte. */
const L3NL_NYCKEL = "4dplan-visning";
const l3nl = { t: 0, plac: false, matt: false, kom: false, in2d: false, van: new Map(), oppen: new Set(), las: 0 };
const l3nlAllt = () => { try { return JSON.parse(localStorage.getItem(L3NL_NYCKEL)) || {}; } catch (e) { return {}; } };
const l3nlP = () => ({ m: {}, p: [], mh: [], k: false, l2: null, sets: [], ...(l3nlAllt()[l3ViewKey()] || {}) });
function l3nlSpara(o) { const a = l3nlAllt(); a[l3ViewKey()] = { ...l3nlP(), ...o }; try { localStorage.setItem(L3NL_NYCKEL, JSON.stringify(a)); } catch (e) { if (typeof l3Status === "function") l3Status("Visningen gick inte att spara – webbläsarens lagring är full.", true); } }
/* Byter ut en funktion mot en som omsluter den. */
function l3nlOm(namn, ny) { const f0 = window[namn]; if (typeof f0 !== "function") return; window[namn] = function () { return ny.call(this, f0, arguments); }; }
const L3NL_FLERTAL = { "Vägg": "Väggar", "Balk": "Balkar", "Grund": "Grunder", "Påle": "Pålar", "Dörr": "Dörrar", "Trappa": "Trappor", "Räcke": "Räcken", "Plåt": "Plåtar", "Stång": "Stänger", "Beklädnad": "Beklädnader", "Glasfasad": "Glasfasader", "Installation": "Installationer", "Kanal": "Kanaler", "Kabelstege": "Kabelstegar", "Hiss": "Hissar", "Ventil": "Ventiler", "Pump": "Pumpar", "Fläkt": "Fläktar", "Tank": "Tankar", "Öppning": "Öppningar", "Ramp": "Ramper", "Sammansättning": "Sammansättningar", "Skorsten": "Skorstenar" };
function l3nlTyp(r) { const c = String(r.cls || "").toUpperCase().replace(/^IFC/, ""), k = c && Object.keys(L3NM_TYP).find(x => c.startsWith(x)); if (k) return L3NL_FLERTAL[L3NM_TYP[k]] || L3NM_TYP[k]; return !c || c === "BUILDINGELEMENTPROXY" ? "Övrigt" : c[0] + c.slice(1).toLowerCase(); }
const l3nlDelar = (m, fn) => m.meshes.forEach(mesh => { const u = mesh.userData.l3b; if (u && !mesh.userData.bcopy) u.ranges.forEach((r, ri) => fn(u, r, ri, mesh)); });
const l3nlSlackt = (u, ri) => u.hidden.has(ri) || !!(u.lyHide && u.lyHide.has(ri));

/* ---- Spara och lägga tillbaka ---- */
function l3nlModellBild(m) {
  const typ = new Map(); l3nlDelar(m, (u, r, ri) => { const k = l3nlTyp(r), t = typ.get(k) || { n: 0, s: 0 }; t.n++; if (u.hidden.has(ri)) t.s++; typ.set(k, t); });
  const hel = new Set([...typ].filter(([, t]) => t.s > t.n / 2).map(([k]) => k)), g = [], v = [];
  l3nlDelar(m, (u, r, ri) => { const h = u.hidden.has(ri), i = hel.has(l3nlTyp(r)); if (r.guid && h !== i) (h ? g : v).push(r.guid); });
  return hel.size || g.length ? { t: [...hel], g: [...new Set(g)], v: [...new Set(v)] } : null;
}
function l3nlBild() {
  const o = l3nlP(), m = { ...o.m };
  l3b.models.forEach(x => { if (!x._nlKlar) return; const b = l3nlModellBild(x); if (b) m[x.name] = b; else delete m[x.name]; });
  return { m, p: l3nl.plac ? [...l3.hidden] : o.p, k: typeof l3k !== "undefined" ? !!l3k.hidden : false, mh: l3nl.matt ? l3m.list.filter(x => x.hid).map(x => x.id) : o.mh, l2: l3nl.in2d ? l3lTwoDKeys().filter(k => ls(k).visible) : o.l2 };
}
function l3nlSnart() { if (!l3ny.on || l3nl.las) return; clearTimeout(l3nl.t); l3nl.t = setTimeout(() => { if (!l3 || l3.isolated || (typeof l3IsoPrev !== "undefined" && l3IsoPrev)) return; l3nlSpara(l3nlBild()); if (!l3nl.las) l3nlOgon(); }, 350); }
function l3nlModellPa(m, b) {
  const t = new Set(b ? b.t : []), g = new Set(b ? b.g : []), v = new Set(b ? b.v : []), andr = new Set();
  l3nlDelar(m, (u, r, ri, mesh) => { const h = (t.has(l3nlTyp(r)) && !v.has(r.guid)) || g.has(r.guid); if (h !== u.hidden.has(ri)) { if (h) u.hidden.add(ri); else u.hidden.delete(ri); andr.add(mesh); } });
  andr.forEach(x => l3bApplyHidden(x));
}
function l3nlTillbaka() {
  if (!l3ny.on || !l3 || !l3.hidden) return; const o = l3nlP(); l3nl.las++;
  try {
    let n = 0;
    l3b.models.forEach(m => { if (m._nlKlar || !m.meshes || !m.meshes.length) return; m._nlKlar = true; if (o.m[m.name]) { l3nlModellPa(m, o.m[m.name]); n++; } });
    if (!l3nl.plac && l3.placeMeshes.size) { l3nl.plac = true; o.p.forEach(id => { const g = l3.placeMeshes.get(id); if (g) { l3.hidden.add(id); g.visible = false; n++; } }); }
    if (!l3nl.matt && typeof l3m !== "undefined" && l3m.loaded) { l3nl.matt = true; const s = new Set(o.mh); if (s.size) { l3m.list.forEach(x => { if (s.has(x.id)) x.hid = true; }); l3mDraw(); } }
    if (!l3nl.kom && typeof l3k !== "undefined" && l3k.loaded) { l3nl.kom = true; if (o.k && !l3k.hidden) { l3k.hidden = true; l3kDraw(); } }
    if (n) { l3UpdateHidden(); l3Render(); }
  } finally { l3nl.las--; }
}
/* En namngiven visning: allt i bilden plus vilka modeller och fillager som är tända. */
const l3nlFull = () => ({ ...l3nlBild(), mod: Object.fromEntries(l3b.models.map(m => [m.name, m.visible !== false])), ly: l3Prefs().lyOff || null });
function l3nlAnvand(s) {
  l3nl.las++;
  try { l3VisRecord("visning", () => {
    l3b.models.forEach(m => { if (s.mod && m.name in s.mod && (m.visible !== false) !== s.mod[m.name]) l3bShow(m.id, s.mod[m.name]); l3nlModellPa(m, (s.m || {})[m.name]); });
    const p = new Set(s.p); l3.isolated = false; l3.groups.bldg.visible = true; l3.hidden.clear(); l3.placeMeshes.forEach((g, id) => { if (p.has(id)) l3.hidden.add(id); g.visible = !p.has(id); }); l3UpdateHidden();
  });
    l3SetPref("lyOff", s.ly || null); l3lyApply(true); const mh = new Set(s.mh); l3m.list.forEach(x => { x.hid = mh.has(x.id); }); l3mDraw(); l3k.hidden = !!s.k; l3kDraw();
    if (s.l2 && l3nl.in2d) { const K = l3lTwoDKeys(), on = new Set(s.l2); setLayersVisible(K.filter(k => on.has(k)), true); setLayersVisible(K.filter(k => !on.has(k)), false); l3sRefresh(0); }
  } finally { l3nl.las--; }
  l3nlSnart(); l3LayersRender(); l3Render();
}

/* ---- Byggdelar och placerade objekt ---- */
function l3nlGrupper() {
  const van = l3Prefs().nlVan === true, G = new Map();
  l3b.models.filter(m => m.visible !== false && m.meshes).forEach(m => { const V = van ? l3nl.van.get(m.id) : null; l3nlDelar(m, (u, r, ri, mesh) => { const k = van ? (V && V.get(r.guid)) || "Utan våning" : l3nlTyp(r); let g = G.get(k); if (!g) G.set(k, g = { k, ris: [], s: 0, cls: new Map() }); g.ris.push([mesh, ri]); if (l3nlSlackt(u, ri)) g.s++; if (!van) { const c = g.cls.get(m) || new Set(); c.add("klass:" + (r.cls || "")); g.cls.set(m, c); } }); });
  return [...G.values()].sort((a, b) => (/^(Övrigt|Utan våning)$/.test(a.k) - /^(Övrigt|Utan våning)$/.test(b.k)) || a.k.localeCompare(b.k, "sv", { numeric: true }));
}
/* Våningarna läses ur modellfilen första gången de behövs. */
async function l3nlVaningar() {
  const kvar = l3b.models.filter(m => m.visible !== false && !l3nl.van.has(m.id)); if (!kvar.length) return;
  for (const m of kvar) { const V = new Map(); l3nl.van.set(m.id, V); try { const st = await l3pOpen(m, { local: true }); if (st) (await l3pCall(st, { op: "values", key: "a:storey" })).forEach(([v, gs]) => gs.forEach(g => V.set(g, v === "\u0000" || !v ? "Utan våning" : v))); } catch (e) { console.warn("Våningar", e); } }
  l3LayersRender();
}
/* Tänder eller släcker en grupp. Ett lager som är släckt under Lager i filerna tänds också, annars händer inget när man trycker på ögat. */
function l3nlSatt(ris, pa) {
  l3VisRecord(pa ? "tänd" : "släck", () => {
    const andr = new Set(); let ly = false; ris.forEach(([mesh, ri]) => { const u = mesh.userData.l3b; if (pa) { u.hidden.delete(ri); if (u.lyHide && u.lyHide.has(ri)) ly = true; } else u.hidden.add(ri); andr.add(mesh); });
    if (ly) { const o = { ...(l3Prefs().lyOff || {}) }; l3b.models.forEach(m => { if (!o[m.name]) return; const mina = new Set(); l3lyGroups(m).forEach((g, k) => { if (g.ris.some(([x, i]) => andr.has(x) && !x.userData.l3b.hidden.has(i) && ris.some(r => r[0] === x && r[1] === i))) mina.add(k); }); o[m.name] = o[m.name].filter(k => !mina.has(k)); if (!o[m.name].length) delete o[m.name]; }); l3SetPref("lyOff", Object.keys(o).length ? o : null); l3lyApply(true); }
    andr.forEach(x => l3bApplyHidden(x));
  });
  if (!pa && l3bs.sel.length) l3bsSet(l3bs.sel.filter(e => !l3nlSlackt(e.mesh.userData.l3b, e.ri)));
  l3UpdateHidden(); l3Render();
}
const l3nlOga = (attr, pa, del, namn) => `<button type="button" class="v3-eye ${pa ? "on" : ""} ${del ? "del" : ""}" ${attr} aria-pressed="${pa}" title="${pa ? "Släck" : "Tänd"} ${escHtml(namn)}${del ? " (en del är släckt)" : ""}">${l3lEye(pa)}</button>`;
const l3nlSw = (id, pa, namn) => `<label class="v3-lay-sw" title="${pa ? "Släck" : "Tänd"} ${namn}"><input type="checkbox" role="switch" data-nl-allt="${id}" ${pa ? "checked" : ""} aria-label="Visa ${namn}" /><i></i></label>`;
function l3nlHtml() {
  const esc = escHtml, q = (l3lay.q || "").trim().toLowerCase(), hit = s => !q || s.toLowerCase().includes(q), van = l3Prefs().nlVan === true, o = l3nlP();
  l3nl.g = l3nlGrupper(); const g = l3nl.g.filter(x => hit(x.k)), n = l3nl.g.reduce((a, x) => a + x.ris.length, 0), farg = x => !van && [...x.cls.keys()].every(m => l3lyGroups(m) && !m._lyg.anyLay);
  const rad = (x, i) => { const pa = x.s < x.ris.length; return `<div class="v3-lr v3-ly-r ${pa ? "" : "off"}">${l3nlOga(`data-nl-g="${i}"`, pa, pa && x.s > 0, x.k)}<span class="v3-lr-n v3-lr-pick2" data-nl-val="${i}" title="Markera alla ${x.ris.length}">${esc(x.k)}</span><button type="button" class="v3-lr-zoom" data-nl-zoom="${i}" title="Zooma hit">${L3_ICO.focus}</button><em class="v3-lr-k">${x.ris.length.toLocaleString("sv-SE")}</em>${farg(x) ? `<label class="v3-ly-c" title="Byt färg (dubbelklicka för ursprungsfärg)"><input type="color" data-nl-farg="${i}" value="${l3nlFarg(x)}" /></label>` : ""}</div>`; };
  const byg = l3b.models.length ? l3lSec("bygg", "Byggdelar", `<div class="v3-nl-delat" role="group" aria-label="Dela upp efter"><button type="button" data-nl-van="0" class="${van ? "" : "on"}">Typ</button><button type="button" data-nl-van="1" class="${van ? "on" : ""}">Våning</button></div>${van && !l3b.models.every(m => m.visible === false || (l3nl.van.get(m.id) || {}).size) ? `<div class="v3-pal-hint">Läser våningarna …</div>` : g.map(x => rad(x, l3nl.g.indexOf(x))).join("")}`, l3nlSw("bygg", l3nl.g.some(x => x.s < x.ris.length), "alla byggdelar"), n) : "";
  l3nl.typ = l3lTypes(); const T = l3nl.typ.filter(t => hit(t.label) || t.ids.some(id => hit(l3nlNamn(id))));
  const pla = l3nl.typ.length ? l3lSec("plac", "Placerade objekt", T.map(t => { const s = t.ids.filter(id => l3.hidden.has(id)).length, pa = s < t.ids.length, opp = l3nl.oppen.has(t.type) || (!!q && !hit(t.label)); return `<div class="v3-lr ${pa ? "" : "off"}">${l3nlOga(`data-nl-t="${esc(t.type)}"`, pa, pa && s > 0, t.label)}<button type="button" class="v3-nl-fall" data-nl-fall="${esc(t.type)}" aria-expanded="${opp}" title="Visa objekten"><i>›</i></button><span class="v3-lr-n v3-lr-pick2" data-nl-tval="${esc(t.type)}">${esc(t.label)}</span><em class="v3-lr-k">${t.ids.length}</em></div>` + (opp ? t.ids.filter(id => !q || hit(t.label) || hit(l3nlNamn(id))).slice(0, 200).map(id => `<div class="v3-lr v3-nl-barn ${l3.hidden.has(id) ? "off" : ""}">${l3nlOga(`data-nl-o="${esc(id)}"`, !l3.hidden.has(id), false, l3nlNamn(id))}<span class="v3-lr-n v3-lr-pick2" data-nl-oval="${esc(id)}">${esc(l3nlNamn(id))}</span></div>`).join("") : ""); }).join(""), l3nlSw("plac", l3Prefs().placedOn !== false && l3nl.typ.some(l3lTypeOn), "alla placerade objekt"), placements.length) : "";
  const vis = `<div class="v3-nl-vis"><select id="v3NlSet" aria-label="Sparad visning" title="Det du släcker sparas av sig självt. Här kan du spara flera visningar och byta mellan dem."><option value="">${o.sets.length ? "Välj visning …" : "Visning: senast använd"}</option>${o.sets.map((s, i) => `<option value="${i}" ${l3nl.vald === s.n ? "selected" : ""}>${esc(s.n)}</option>`).join("")}<option value="+">Spara som ny visning …</option>${l3nl.vald && o.sets.some(s => s.n === l3nl.vald) ? `<option value="=">Uppdatera ”${esc(l3nl.vald)}”</option><option value="-">Ta bort ”${esc(l3nl.vald)}”</option>` : ""}</select><button type="button" id="v3NlAllt" title="Tänd allt som är släckt (U)">Tänd allt</button></div>`;
  return { vis, byg, pla };
}
const l3nlNamn = id => { const p = placements.find(x => x.id === id); if (!p) return ""; return p.name || p.label || ((typeof placeLib === "function" && placeLib(p.type)) || {}).label || p.type; };
function l3nlFarg(x) { const c = l3Prefs().lyCol || {}; for (const [m, ks] of x.cls) for (const k of ks) if (c[m.name] && c[m.name][k]) return c[m.name][k]; return l3lyBase(x); }
function l3nlBind(h) {
  const pa = (s, fn, ev = "onclick") => h.querySelectorAll(s).forEach(b => { b[ev] = e => { e.stopPropagation(); fn(b, e); }; }), om = () => l3LayersRender(), G = b => l3nl.g[+Object.values(b.dataset)[0]], T = v => l3nl.typ.find(t => t.type === v);
  pa("[data-nl-g]", b => { const g = G(b); l3nlSatt(g.ris, g.s === g.ris.length); om(); }); pa("[data-nl-val]", b => l3bsSet(G(b).ris.filter(([m, ri]) => !l3nlSlackt(m.userData.l3b, ri)).map(([mesh, ri]) => ({ mesh, ri }))));
  pa("[data-nl-zoom]", b => { l3bsSet(G(b).ris.map(([mesh, ri]) => ({ mesh, ri }))); l3bsZoom(); });
  pa("[data-nl-farg]", b => { const g = G(b); g.cls.forEach((ks, m) => ks.forEach(k => l3lyColor(m.name, k, b.value))); }, "oninput"); pa("[data-nl-farg]", b => { const g = G(b); g.cls.forEach((ks, m) => ks.forEach(k => l3lyColor(m.name, k, null))); om(); }, "ondblclick");
  pa("[data-nl-van]", b => { l3SetPref("nlVan", b.dataset.nlVan === "1"); om(); if (b.dataset.nlVan === "1") l3nlVaningar(); });
  pa("[data-nl-t]", b => { const t = T(b.dataset.nlT), v = !l3lTypeOn(t); l3VisRecord(v ? "tänd" : "släck", () => l3lSetIdsVisible(t.ids, v)); l3UpdateHidden(); om(); }); pa("[data-nl-o]", b => { const id = b.dataset.nlO, v = l3.hidden.has(id); l3VisRecord(v ? "tänd" : "släck", () => l3lSetIdsVisible([id], v)); l3UpdateHidden(); om(); });
  pa("[data-nl-fall]", b => { const k = b.dataset.nlFall; l3nl.oppen.has(k) ? l3nl.oppen.delete(k) : l3nl.oppen.add(k); om(); }); pa("[data-nl-tval]", b => l3SelectIds(T(b.dataset.nlTval).ids)); pa("[data-nl-oval]", (b, e) => l3SelectIds(e.shiftKey || e.ctrlKey || e.metaKey ? [...l3.sel, b.dataset.nlOval] : [b.dataset.nlOval]));
  h.querySelectorAll("[data-nl-oval]").forEach(b => { b.ondblclick = () => { l3SelectIds([b.dataset.nlOval]); l3View("sel"); }; });
  pa('[data-nl-allt="bygg"]', b => { l3nlSatt(l3nl.g.flatMap(g => g.ris), b.checked); om(); }, "onchange");
  pa('[data-nl-allt="plac"]', b => { const s = document.getElementById("v3PlacedSw"), v = b.checked; if (v && s && !s.checked) s.click(); l3VisRecord(v ? "tänd" : "släck", () => l3lSetIdsVisible(placements.map(p => p.id), v)); l3UpdateHidden(); om(); }, "onchange");
  pa("#v3NlAllt", () => { l3nl.vald = ""; l3SetPref("lyOff", null); l3lyApply(true); l3ShowAll(); if (l3k.hidden) { l3k.hidden = false; l3kDraw(); } if (l3m.list.some(m => m.hid)) l3mToggle(true); om(); });
  pa("#v3NlSet", async s => { const v = s.value, o = l3nlP(); if (v === "") return;
    if (v === "+") { const n = String((await uiPrompt("Vad ska visningen heta?", `Visning ${o.sets.length + 1}`)) || "").trim().slice(0, 40); if (n) { l3nlSpara({ sets: [...o.sets.filter(x => x.n !== n), { n, ...l3nlFull() }] }); l3nl.vald = n; } }
    else if (v === "=") { l3nlSpara({ sets: o.sets.map(x => (x.n === l3nl.vald ? { n: x.n, ...l3nlFull() } : x)) }); l3Status(`Visningen ”${l3nl.vald}” är uppdaterad.`); }
    else if (v === "-") { if (await uiConfirm(`Ta bort visningen ”${l3nl.vald}”? Inget i modellen ändras.`, { ok: "Ta bort" })) { l3nlSpara({ sets: o.sets.filter(x => x.n !== l3nl.vald) }); l3nl.vald = ""; } }
    else { l3nl.vald = o.sets[+v].n; l3nlAnvand(o.sets[+v]); }
    om(); }, "onchange");
  h.querySelectorAll('[data-lsec="bygg"] [data-lsec-t], [data-lsec="plac"] [data-lsec-t]').forEach(b => { b.onclick = () => { const c = new Set(l3Prefs().layClosed || []), id = b.dataset.lsecT; c.has(id) ? c.delete(id) : c.add(id); l3SetPref("layClosed", [...c]); om(); }; });
}
/* Släcker man med H eller i högerklicksmenyn ska ögonen i listan följa med. */
function l3nlOgon() { const h = document.getElementById("v3PalLayers"); if (h && !h.classList.contains("hidden") && !h.contains(document.activeElement)) l3LayersRender(); }

/* ---- Kommentarer, mått, foton och körvägar som avsnitt i Lager ---- */
function l3nlKomm(h) {
  const on = (rubrik, titel, fn) => { const r = rubrik && rubrik.closest(".v3-lsec-h"); if (!r || r.querySelector(".v3-nl-ny")) return; const b = document.createElement("button"); b.type = "button"; b.className = "v3-ic v3-nl-ny"; b.title = titel; b.setAttribute("aria-label", titel); b.textContent = "＋"; b.onclick = e => { e.stopPropagation(); fn(); }; r.insertBefore(b, r.querySelector(".v3-lay-sw")); };
  const q = s => h.querySelector(s), tom = (el, v) => { if (el) el.classList.toggle("v3-nl-tom", v); };
  const topp = [...h.children].find(x => x.classList.contains("v3-kc-opts")), kropp = q(".v3-ksec-b"); if (topp && kropp) { const v = q("#v3KShow"); if (v) v.closest("label").style.display = "none"; kropp.prepend(topp); }
  tom(kropp, !l3k.list.length); tom(q("#v3MeasSec"), !l3m.list.length); tom(q("#v3PhSec"), !l3phList().length); tom(q("#v3RtSec"), !l3rt.list.length);
  const af = q(".v3-af-sec, #v3AfSec") || (q("#v3AfNew") && q("#v3AfNew").closest("section, div.v3-af")); if (af) af.style.display = l3a.folders.length || l3k.list.length + l3m.list.length ? "" : "none";
  on(q("#v3KListHead"), "Ny kommentar: tryck sedan i modellen", () => l3nlNyKomm()); on(q("#v3MeasHead"), "Mät i modellen", () => l3SetTool("measure")); on(q("#v3PhHead"), "Lägg till foto", () => { const b = q("#v3PhAdd") || document.getElementById("v3PhotoBtn"); if (b) b.click(); else if (typeof l3phAdd === "function") l3phAdd(); }); on(q("#v3RtHead"), "Ny körväg", () => { const b = q("#v3RtNew"); if (b) b.click(); });
}
function l3nlNyKomm() {
  l3Status("Tryck i modellen där kommentaren ska sitta. Esc avbryter."); const c = l3.renderer.domElement; let a = null; const slut = () => { c.removeEventListener("pointerdown", ner, true); c.removeEventListener("pointerup", upp, true); document.removeEventListener("keydown", esc, true); c.style.cursor = ""; };
  const ner = e => { a = [e.clientX, e.clientY]; }, esc = e => { if (e.key === "Escape") { slut(); l3Status(""); } };
  const upp = e => { if (!a || Math.hypot(e.clientX - a[0], e.clientY - a[1]) > 6) return; slut(); e.stopPropagation(); const hit = l3Ray(e, l3Surfaces())[0]; if (!hit) { l3Status("Där finns inget att fästa kommentaren på. Försök igen på modellen eller marken.", true); return; } const k = l3nmKomm(hit.point.clone(), hit); if (k) k[1](); };
  c.style.cursor = "crosshair"; c.addEventListener("pointerdown", ner, true); c.addEventListener("pointerup", upp, true); document.addEventListener("keydown", esc, true);
}
function l3nlTraffKomm() { const k = document.getElementById("v3PalComments"), h = document.getElementById("v3PalLayers"); return k && h ? [k, h] : null; }

(function () {
  const start = () => {
    l3nlOm("l3LayersRender", (f, a) => {
      const N = l3nlTraffKomm(); if (!l3ny.on || !N) return f.apply(null, a); const [k, h] = N, i = k.contains(document.activeElement) ? document.activeElement : null, pos = i && i.selectionStart, sc = h.scrollTop;
      if (k.parentElement === h) h.after(k); const r = f.apply(null, a); if (h.classList.contains("hidden")) { k.classList.add("hidden"); return r; }
      try {
        const x = l3nlHtml(), topp = h.querySelector(".v3-lay-top"), mod = h.querySelector('[data-lsec="models"]'); if (topp) topp.insertAdjacentHTML("afterend", x.vis); if (mod) mod.insertAdjacentHTML("afterend", x.byg + x.pla);
        const ly = h.querySelector('[data-lsec="lyr"]'); if (ly) { const t = ly.querySelector(".v3-lsec-t"); [...t.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) n.textContent = "Lager i filerna"; }); let kvar = 0; ly.querySelectorAll('[data-lsub="ly3d"] .v3-ly-m').forEach(m => { if (/klasser/.test((m.querySelector("em") || {}).textContent || "")) m.remove(); else kvar++; }); const s3 = ly.querySelector('[data-lsub="ly3d"]'); if (s3 && !kvar) s3.remove(); const nr = t.querySelector(".v3-lsec-n"); if (nr) nr.remove(); if (!kvar && !ly.querySelector('[data-lsub="ly2d"] .v3-ly-m')) ly.style.display = "none"; }
        l3nlBind(h); const s = h.querySelector('[data-lsec="map"]') || h.querySelector('[data-lsec="settings"]'); if (s) s.before(k); else h.append(k); k.classList.remove("hidden"); if (l3kUi.q !== (l3lay.q || "")) { l3kUi.q = l3lay.q || ""; l3kRenderTab(); } else if (!k.childElementCount) l3kRenderTab();
        if (x.byg.includes("data-nl-g") || x.pla.includes("data-nl-t")) h.querySelectorAll(":scope > .v3-pal-hint").forEach(e => { if (/Inget lager matchar/.test(e.textContent)) e.remove(); });
        h.scrollTop = sc; if (i && i.isConnected) { i.focus({ preventScroll: true }); try { i.setSelectionRange(pos, pos); } catch (e) { /* inte ett textfält */ } }
      } catch (e) { console.error("Lager", e); if (!k.isConnected) h.after(k); }
      if (l3Prefs().nlVan === true) l3nlVaningar();
      return r;
    });
    l3nlOm("l3PalTab", (f, a) => { if (!l3ny.on) { const N = l3nlTraffKomm(); if (N && N[0].parentElement === N[1]) N[1].after(N[0]); return f.apply(null, a); } const kom = a[0] === "comments", r = f.call(null, kom ? "layers" : a[0]), N = l3nlTraffKomm(); if (kom && N) { l3kRenderTab(); N[0].scrollIntoView({ block: "start" }); } return r; });
    l3nlOm("l3kRenderTab", (f, a) => { const r = f.apply(null, a); if (l3ny.on) { const k = document.getElementById("v3PalComments"); if (k && !k.classList.contains("hidden") && l3k.loaded) try { l3nlKomm(k); } catch (e) { console.warn("Kommentarer", e); } } l3nlTillbaka(); return r; });
    ["l3UpdateHidden", "l3bApplyHidden", "l3kDraw", "l3mDraw", "l3lSetIdsVisible"].forEach(n => l3nlOm(n, (f, a) => { const r = f.apply(null, a); l3nlSnart(); return r; }));
    l3nlOm("l3lyApply", (f, a) => { const r = f.apply(null, a); l3nlTillbaka(); return r; });
    l3nlOm("l3sEnter", (f, a) => { const r = f.apply(null, a), l2 = l3ny.on && l3nlP().l2; if (l2 && l2.length) { const K = l3lTwoDKeys(); setLayersVisible(l2.filter(k => K.includes(k)), true); if (typeof l3sRefresh === "function") l3sRefresh(300); } l3nl.in2d = true; return r; });
    l3nlOm("l3sLeave", (f, a) => { l3nl.in2d = false; return f.apply(null, a); }); l3nlOm("setLayersVisible", (f, a) => { const r = f.apply(null, a); if (l3nl.in2d) l3nlSnart(); return r; });
    l3nlOm("l3UiTick", (f, a) => { if (l3ny.on && (!l3nl.plac || !l3nl.matt || !l3nl.kom)) l3nlTillbaka(); return f.apply(null, a); });
    /* Analyspanelen och grävsimulatorn är borttagna i nya utseendet. Beräkningarna finns kvar: solstudien, versionsjämförelsen och modellverktygen använder dem. */
    l3nlOm("l3muRender", (f, a) => { if (l3ny.on && a[0].id === "v3MnAn") a[0] = { ...a[0], items: a[0].items.filter(i => i.el !== "#v3AnBtn") }; return f.apply(null, a); });
    l3nlOm("l3muSync", (f, a) => { const r = f.apply(null, a), b = document.getElementById("v3MnAn"); if (b && l3ny.on && b.dataset.nl !== "1") { b.dataset.nl = "1"; const t = "Kontrollera: snitt, kollision, profil, sol och versioner"; b.title = t; if (b.dataset.tip) b.dataset.tip = t; const s = b.querySelector("span"); if (s) s.textContent = "Kontrollera"; } return r; });
    l3nlTillbaka();
  };
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})();

/* ---- Kommentaren öppnas i högermenyn i stället för i ett fönster över modellen -------------------------------- */
const l3nkBred = () => l3ny.on && innerWidth > 700;
function l3nkDocka() {
  const p = document.getElementById("v3CPop"); if (!p) return; const pa = l3nkBred();
  p.classList.toggle("v3-vp", pa); p.classList.toggle("v3-vp-komm", pa);
  if (!pa) { const cv = document.getElementById("v3Canvas"); p.classList.remove("v3-docked"); if (cv && p.parentElement !== cv) cv.appendChild(p); return; }
  if (typeof l3dkPlace === "function") l3dkPlace();
  const b = p.querySelector(".v3-cpop-t b"); if (b && l3k.open === l3k.draft && l3k.draft) b.textContent = "Ny kommentar"; else if (b && /^Punkt$/.test(b.textContent)) b.textContent = "Kommentar";
  const f = p.querySelector("#v3CText"); if (f && document.activeElement !== f) f.focus({ preventScroll: true });
}
const l3nkSkriver = () => { const p = document.getElementById("v3CPop"), t = p && !p.classList.contains("hidden") && p.querySelector("#v3CText, #v3CReply"); return !!(t && (t.id === "v3CText" || t.value.trim())); };
window.addEventListener("load", () => {
  if (typeof l3kOpen === "function") l3nlOm("l3kOpen", (f, a) => { l3nk.oppnar = true; try { const r = f(...a); l3nkDocka(); return r; } finally { l3nk.oppnar = false; } });
  // Väljer man ett objekt visas dess egenskaper – men aldrig medan man skriver på en kommentar.
  ["l3SelectIds", "l3bsSet"].forEach(n => { if (typeof window[n] === "function") l3nlOm(n, (f, a) => { const r = f(...a); if (l3nkBred() && !l3nk.oppnar && a[0] && a[0].length && typeof l3k !== "undefined" && l3k.open && !l3nkSkriver()) l3kClose(); return r; }); });
  // Biblioteket är bara bibliotek: det som är placerat finns i Lager.
  // Armeringen ligger i högermenyn som de andra verktygen.
  [["l3rbOpen", "v3Rb"], ["l3ptOpen", "v3PcTools"], ["l3clOpen", "v3Cl"], ["l3xPanel", "v3Explode"], ["l3peStart", "v3PcEdPanel"]].forEach(([n, id]) => { if (typeof window[n] === "function") l3nlOm(n, (f, a) => { const r = f(...a), el = document.getElementById(id); if (el) { el.classList.toggle("v3-vp", l3nkBred()); if (typeof l3dkPlace === "function") l3dkPlace(); } return r; }); });
  // Renderingen likaså: bilden syns redan i 3D-vyn, så inställningarna får plats till höger.
  if (typeof l3rnOpen === "function") l3nlOm("l3rnOpen", (f, a) => { const r = f(...a), el = document.getElementById("v3Render"), cv = document.getElementById("v3Canvas"); if (el && cv && l3nkBred() && typeof l3dkPlace === "function") { cv.appendChild(el); l3dkPlace(); } return r; });
  if (typeof l3lvApply === "function") l3nlOm("l3lvApply", (f, a) => { if (l3ny.on) { l3lv.tab = "lib"; if (typeof l3mu !== "undefined") l3mu.libChip = ""; } return f(...a); });
  l3nlOm("l3nySet", (f, a) => { const r = f(...a); if (!l3ny.on && typeof l3k !== "undefined" && l3k.open) l3kClose(); l3nkDocka(); return r; });
});
const l3nk = { oppnar: false };
