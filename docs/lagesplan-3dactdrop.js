/* Dra en lapp från Gantten och släpp den på ett 3D-objekt → objektet kopplas till aktiviteten (Victor 2026-12-21: "dra lappar från tidplanen och
   släppa på 3d-objekten som dom ska paras med").
   Gantten (4D-dashboardens, i panelen eller i ett eget fönster) har en greppknapp "3D" på varje lapp och dragbara radnamn. Dragningen är vanlig dra och
   släpp i webbläsaren, så den går även från Gantt-fönstret på en annan skärm. Medan man drar över 3D-vyn lyser objektet under muspekaren och en etikett
   visar vad som kommer att kopplas. Släpper man på ett objekt som ingår i markeringen kopplas alla markerade, annars bara objektet.
   Själva kopplingen är densamma som "Koppla" i markeringspanelen (l3gaCouple): man ser vad som sparas innan något ändras. */
const l3ad = { drag: null, hov: null, ov: [], tag: null, raf: 0, last: null };
const L3AD_MIME = "application/x-nsv-plan";
const L3AD_COL = 0x22c55e;
/* Pågår en dragning från Gantten? Datatypen syns under dragningen; meddelandet från Gantten är reserven (t.ex. om webbläsaren gömmer typen mellan fönster). */
const l3adIs = e => { const ty = e.dataTransfer ? [...(e.dataTransfer.types || [])] : []; return ty.includes(L3AD_MIME) || (!!l3ad.drag && Date.now() - l3ad.drag.t < 120000 && !ty.includes("Files")); };
const l3adInView = e => { const h = document.getElementById("view3d"), c = typeof l3 !== "undefined" && l3 && l3.renderer && l3.renderer.domElement; if (!h || h.classList.contains("hidden") || !c) return false; const r = c.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return false; const t = e.target; return !t || t === c || !(t.closest && t.closest("#v3PlanDock, .ui-dlg-wrap, .v3-pal, .v3-side, header")); };
function l3adPay(e) {
  let p = null; try { const s = e && e.dataTransfer && e.dataTransfer.getData(L3AD_MIME); if (s) p = JSON.parse(s); } catch (x) { /* ingen data */ }
  return p && Array.isArray(p.ids) && p.ids.length ? p : (l3ad.drag || null);
}
/* Objektet under muspekaren (samma träff som ett klick i modellen). */
function l3adHit(e) {
  if (typeof l3Ray !== "function" || typeof l3bsFromHit !== "function") return null;
  const h = l3Ray(e, [l3.objMesh, ...l3.groups.bldg.children].filter(Boolean))[0];
  return h ? l3bsFromHit(h) : null;
}
/* De objekt som kopplas: hela markeringen om objektet ingår i den, annars objektet. */
function l3adTargets(ent) {
  if (!ent) return [];
  const key = l3bsKey(ent.mesh, ent.ri);
  return l3bs.sel.some(s => s.key === key) ? l3bs.sel.map(s => ({ mesh: s.mesh, ri: s.ri })) : [ent];
}
function l3adClearOv() { l3ad.ov.forEach(o => { if (o.parent) o.parent.remove(o); o.geometry.deleteAttribute("position"); o.geometry.dispose(); o.material.dispose(); }); l3ad.ov = []; }
function l3adShowOv(ents) {
  l3adClearOv();
  const byMesh = new Map(); ents.forEach(e => { const a = byMesh.get(e.mesh); if (a) a.push(e.ri); else byMesh.set(e.mesh, [e.ri]); });
  byMesh.forEach((ris, mesh) => {
    const src = mesh.userData.l3b.origIdx, rs = ris.map(ri => l3bsIdx(mesh, ri)); let n = 0; rs.forEach(r => { n += r[1]; }); if (!n) return;
    const idx = new Uint32Array(n); let o = 0; rs.forEach(([st, c]) => { idx.set(src.subarray(st, st + c), o); o += c; });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", mesh.geometry.getAttribute("position")); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: L3AD_COL, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.userData.noHit = true; m.raycast = () => {}; m.renderOrder = 8; mesh.add(m); l3ad.ov.push(m);
  });
  l3Render();
}
function l3adTag(e, html) {
  const host = document.getElementById("view3d"); if (!host) return;
  if (!l3ad.tag) {
    const st = document.createElement("style");
    st.textContent = `#v3ActDropTag{position:fixed;z-index:9999;pointer-events:none;max-width:380px;padding:8px 12px 8px 10px;border-radius:12px;background:rgba(255,255,255,.96);backdrop-filter:blur(6px);border:1px solid #bfd3ff;box-shadow:0 10px 28px rgba(15,23,42,.22);font:500 12px/1.4 system-ui,sans-serif;color:#0f172a;display:flex;gap:9px;align-items:flex-start}
#v3ActDropTag.ok{border-color:#86efac}#v3ActDropTag i{flex:none;width:22px;height:22px;border-radius:7px;background:#94a3b8;display:flex;align-items:center;justify-content:center;margin-top:1px}#v3ActDropTag.ok i{background:#22c55e}
#v3ActDropTag i svg{width:14px;height:14px}#v3ActDropTag b{display:block;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:330px}#v3ActDropTag small{display:block;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:330px}
#view3d.v3-actdrop canvas{outline:3px dashed rgba(47,123,255,.55);outline-offset:-6px}`;
    document.head.appendChild(st);
    l3ad.tag = document.createElement("div"); l3ad.tag.id = "v3ActDropTag"; document.body.appendChild(l3ad.tag);
  }
  if (!html) { l3ad.tag.style.display = "none"; return; }
  l3ad.tag.style.display = "flex"; l3ad.tag.innerHTML = html;
  const w = l3ad.tag.offsetWidth, x = Math.min(innerWidth - w - 8, e.clientX + 18), y = Math.min(innerHeight - l3ad.tag.offsetHeight - 8, e.clientY + 20);
  l3ad.tag.style.left = x + "px"; l3ad.tag.style.top = y + "px";
}
const L3AD_ICO = `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"><path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9z"/><path d="M3.8 7.6 12 12l8.2-4.4M12 12v9"/></svg>`;
function l3adObjName(ent) { try { const r = ent.mesh.userData.l3b.ranges[ent.ri]; return String(r.name || r.type || "Objekt"); } catch (x) { return "Objekt"; } }
function l3adHover(e) {
  const p = l3ad.drag || {}, E = typeof escHtml === "function" ? escHtml : (s => String(s));
  const ent = l3adHit(e), key = ent ? l3bsKey(ent.mesh, ent.ri) : "";
  if (key !== l3ad.hov) { l3ad.hov = key; if (ent) l3adShowOv(l3adTargets(ent)); else { l3adClearOv(); l3Render(); } }
  const n = ent ? l3adTargets(ent).length : 0, nm = p.name ? `${E(p.name)}` : "aktiviteten";
  const html = ent ? `<i>${L3AD_ICO}</i><span><b>Koppla till ${nm}</b><small>${n > 1 ? `${n} markerade objekt` : E(l3adObjName(ent))} · släpp för att koppla</small></span>`
    : `<i>${L3AD_ICO}</i><span><b>${nm}</b><small>Dra till objektet i modellen som ska kopplas</small></span>`;
  l3adTag(e, html); if (l3ad.tag) l3ad.tag.classList.toggle("ok", !!ent);
}
function l3adStop() {
  cancelAnimationFrame(l3ad.raf); l3ad.raf = 0; l3ad.hov = null; l3adClearOv(); l3adTag(null, ""); const h = document.getElementById("view3d"); if (h) h.classList.remove("v3-actdrop");
  if (typeof l3 !== "undefined" && l3 && l3.renderer) l3Render();
}
/* Aktiviteten som lappen hör till (Powerproject-tidplanen, samma rader som Gantten). */
async function l3adAct(ids) {
  await l3plLoad(); const set = new Set(ids.map(String)), has = a => a.rows.some(r => set.has(String(r.id)));
  return l3plActs(false).find(has) || l3plActs(false, l3pl.rows || []).find(has) || null;
}
async function l3adDrop(e, pay) {
  const ent = l3adHit(e); l3adStop(); l3ad.drag = null;
  if (!pay) return;
  if (!ent) { l3Status(`Släpp ${pay.name || "lappen"} på ett objekt i modellen för att koppla det.`, true); return; }
  const a = await l3adAct(pay.ids || []);
  if (!a) { l3Status(`Hittar inte ${pay.name || "aktiviteten"} i Powerproject-tidplanen. Kopplingen med dra och släpp gäller Powerproject-källan i Gantten.`, true); return; }
  const ents = l3adTargets(ent);
  l3bsSet(ents);
  await l3gaCouple(a);
  if (typeof l3tgSend === "function") { l3tgSend({ t: "refresh" }); if (typeof l3tgSelSync === "function") setTimeout(l3tgSelSync, 600); }
}
(function () {
  const ok = e => typeof l3 !== "undefined" && l3 && l3adIs(e) && l3adInView(e);
  document.addEventListener("dragenter", e => { if (!ok(e)) return; e.preventDefault(); e.stopPropagation(); const h = document.getElementById("view3d"); if (h) h.classList.add("v3-actdrop"); }, true);
  document.addEventListener("dragover", e => {
    if (!ok(e)) { if (l3ad.hov !== null || (l3ad.tag && l3ad.tag.style.display !== "none")) l3adStop(); return; }
    e.preventDefault(); e.stopPropagation(); try { e.dataTransfer.dropEffect = "link"; } catch (x) { /* ok */ }
    if (!l3ad.drag) { const p = l3adPay(e); l3ad.drag = { ids: [], name: "", ...(p || {}), t: Date.now() }; }
    const h = document.getElementById("view3d"); if (h) h.classList.add("v3-actdrop");
    l3ad.last = { clientX: e.clientX, clientY: e.clientY };
    if (!l3ad.raf) l3ad.raf = requestAnimationFrame(() => { l3ad.raf = 0; if (l3ad.last) l3adHover(l3ad.last); });
  }, true);
  document.addEventListener("dragleave", e => { if (!l3adIs(e)) return; if (!e.relatedTarget || !document.getElementById("view3d").contains(e.relatedTarget)) l3adStop(); }, true);
  document.addEventListener("drop", e => { if (!ok(e)) return; e.preventDefault(); e.stopPropagation(); const pay = l3adPay(e); l3adDrop({ clientX: e.clientX, clientY: e.clientY }, pay); }, true);
  window.addEventListener("dragend", () => { l3adStop(); });
})();
/* Gantten meddelar när en dragning börjar och slutar (tc-gantt.js anropar). Typen syns inte alltid för fönstret man drar in i förrän man släpper. */
function l3adFromGantt(m) {
  if (m.t === "dragAct") l3ad.drag = { ids: (m.ids || []).map(String), name: String(m.name || ""), area: String(m.area || ""), t: Date.now() };
  else if (m.t === "dragActEnd") { setTimeout(() => { l3ad.drag = null; l3adStop(); }, 400); }
}
