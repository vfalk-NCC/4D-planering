/* 3D-editorn: rutan "Rörliga delar" för modeller med rigg (place-rigg.js), t.ex. kranarna och grävmaskinen ur Mitt 3D-bibliotek.
   – Ett reglage och ett fält per led: sväng, bomvinkel, jibbvinkel, utskjut, krokhöjd, sticka, skopa … Ritas direkt medan man drar.
   – Sparas på placeringen (p.led, svängen i p.slew), följer med i kopior, 4D och IFC-exporten.
   – Spetsens och krokens radie och höjd räknas om när riggen har punkterna "spets" och "krok". */

const l3rgFmt = v => String(Math.round(v * 10) / 10).replace(".", ",");
/* Ledens matriser på den ritade gruppen, utan ombyggnad. Överdelens sväng ligger i den egna gruppen (kranSlew). */
function l3riggApply(p) {
  const g = typeof l3 !== "undefined" && l3 && l3.placeMeshes ? l3.placeMeshes.get(p.id) : null; if (!g) return;
  const L = placeRiggLos(p, { slew: false }); if (!L) return;
  const k = placeScale(p) / 1000;
  g.traverse(o => {
    if (o.userData.kranSlew) o.rotation.z = placeKranSlew(p) * Math.PI / 180;
    if (o.userData.riggD === undefined) return;
    // geometrin är redan i meter och skalad: bara förflyttningen räknas om
    o.matrixAutoUpdate = false; o.matrix.fromArray(L.matris(L.del(o.userData.riggD), k)); o.matrixWorldNeedsUpdate = true;
  });
}
function l3riggLeder(p) {
  const rig = placeRiggOf(p); if (!rig) return [];
  const kran = typeof placeKranOf === "function" && placeKranOf(p.type);   // svängen finns redan i rutan Kran
  return rig.leder.filter(l => !l.folj && !l.dold && !(kran && l.id === "slew"));
}
function l3riggInfo(p) {
  const rig = placeRiggOf(p); if (!rig) return "";
  return [["spets", "Spets"], ["krok", "Krok"], ["skopa", "Skopspets"]].map(([n, t]) => { const q = placeRiggPunkt(p, n); return q ? `${t}: radie <b>${l3rgFmt(Math.hypot(q[0], q[1]))} m</b>, höjd <b>${l3rgFmt(q[2])} m</b>` : ""; }).filter(Boolean).join("<br>");
}
function l3riggHtml(p) {
  const A = (placeLib(p.type) || {}).model;
  if (A && !placeMeshCache.has(A.id) && A.builtin) placeMeshEnsure(A.id).then(m => { if (m && m.rig && l3.sel.has(p.id)) { const s = document.getElementById("v3Side"); if (s) s.dataset.id = ""; l3RenderSide(); } });
  const leder = l3riggLeder(p); if (!leder.length) return "";
  if (typeof L3SF_OPEN !== "undefined" && !L3SF_OPEN.includes("Rörliga delar")) L3SF_OPEN.push("Rörliga delar");
  const V = placeRiggLos(p).varden, esc = escHtml;
  return `<div class="v3-sec">Rörliga delar</div>${leder.map(l => {
    const m = l.typ === "krok" || l.enhet === "m", lo = l.id === "slew" ? -180 : l.min ?? 0, hi = l.id === "slew" ? 180 : l.max ?? (l.typ === "krok" ? Math.ceil(l.v0 * 3 + 20) : 180);
    return `<label class="v3-field" style="display:block;margin:6px 0;"${l.tips ? ` title="${esc(l.tips)}"` : ""}><span>${esc(l.namn || l.id)}</span>
      <div style="display:flex;gap:6px;align-items:center;"><input type="range" data-rigg="${esc(l.id)}" min="${lo}" max="${hi}" step="${m ? 0.1 : 0.5}" value="${V[l.id]}" style="flex:1;" aria-label="${esc(l.namn || l.id)}" />
      <div class="v3-in" style="width:76px;"><input type="text" inputmode="decimal" data-rigg-n="${esc(l.id)}" value="${l3rgFmt(V[l.id])}" /><em>${m ? "m" : "°"}</em></div></div></label>`;
  }).join("")}
    <div class="v3-kran-btns" style="margin:2px 0 6px;"><button type="button" data-rigg-0 style="width:100%;" title="Alla rörliga delar som i biblioteket">Återställ ställningen</button></div>
    <div class="v3-sub" data-rigg-info style="line-height:1.5;">${l3riggInfo(p)}</div>`;
}
function l3riggBind(side, p) {
  const leder = l3riggLeder(p); if (!leder.length) return;
  let snap = false, t = 0;
  const start = () => { if (!snap) { placeSnapshot(); snap = true; } };
  const save = () => { clearTimeout(t); t = setTimeout(() => { placeTouch(p); l3Changed(); }, 120); };
  const show = () => {
    const V = placeRiggLos(p).varden;
    side.querySelectorAll("[data-rigg]").forEach(i => { if (document.activeElement !== i) i.value = V[i.dataset.rigg]; });
    side.querySelectorAll("[data-rigg-n]").forEach(i => { if (document.activeElement !== i) i.value = l3rgFmt(V[i.dataset.riggN]); });
    const el = side.querySelector("[data-rigg-info]"); if (el) el.innerHTML = l3riggInfo(p);
    const ki = side.querySelector("[data-kran-info]"), k = ki && placeKranOf(p.type); if (k) ki.innerHTML = placeRiggInfo(p, k.info).map(([a, b]) => `${escHtml(a)} <b>${escHtml(b)}</b>`).join(" · ");
  };
  const set = (id, v) => {
    start();
    if (id === "slew") { p.slew = Math.round(placeKranSlew({ slew: v }) * 10) / 10; if (!p.slew) delete p.slew; }
    else { const l = leder.find(x => x.id === id), r = Math.round(Math.max(l.min ?? -Infinity, Math.min(l.max ?? Infinity, v)) * 100) / 100, n = { ...(p.led || {}), [id]: r }; if (r === l.v0) delete n[id]; if (Object.keys(n).length) p.led = n; else delete p.led; }
    l3riggApply(p); if (typeof l3kranRiggMoved === "function") l3kranRiggMoved(p, side); l3Render(); show(); save();
  };
  side.querySelectorAll("[data-rigg]").forEach(i => { i.oninput = () => set(i.dataset.rigg, Number(i.value)); i.onchange = () => { snap = false; }; });
  side.querySelectorAll("[data-rigg-n]").forEach(i => { i.onchange = () => { const v = Number(String(i.value).replace(",", ".")); if (isFinite(v)) set(i.dataset.riggN, v); snap = false; i.blur(); show(); }; });
  const z = side.querySelector("[data-rigg-0]");
  if (z) z.onclick = () => { snap = false; start(); delete p.led; if (leder.some(l => l.id === "slew")) delete p.slew; l3riggApply(p); if (typeof l3kranRiggMoved === "function") l3kranRiggMoved(p, side); l3Render(); show(); save(); snap = false; };
}
