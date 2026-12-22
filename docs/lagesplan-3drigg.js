/* 3D-editorn: rutan "Rörliga delar" för modeller med rigg (place-rigg.js), t.ex. kranarna och grävmaskinen ur Mitt 3D-bibliotek.
   – Ett reglage och ett fält per led: sväng, bomvinkel, jibbvinkel, utskjut, krokhöjd, sticka, skopa … Ritas direkt medan man drar.
   – Sparas på placeringen (p.led, svängen i p.slew), följer med i kopior, 4D och IFC-exporten.
   – Lägen (knappar), vallistor (redskap, lastklass) och mått på valda punkter kommer ur riggen. Delar som hör till ett annat val ritas inte.
   – Egna lägen sparas på placeringen (p.rlagen), och lägesknapparna kör modellen dit (lagesplan-3drorelse.js).
   – Spetsens och krokens radie och höjd räknas om när riggen har punkterna "spets" och "krok". */

const l3rgFmt = v => String(Math.round(v * 10) / 10).replace(".", ",");
/* Delarna som inte syns i ställningen, som text att jämföra med. */
const l3riggDolda = (rig, L) => Object.keys(rig.delar || {}).filter(d => rig.delar[d].nar && L.dold(d)).join("|");
/* Ledens matriser på den ritade gruppen, utan ombyggnad. Överdelens sväng ligger i den egna gruppen (kranSlew). */
function l3riggApply(p) {
  const g = typeof l3 !== "undefined" && l3 && l3.placeMeshes ? l3.placeMeshes.get(p.id) : null; if (!g) return;
  const L = placeRiggLos(p, { slew: false }); if (!L) return;
  if (l3riggDolda(placeRiggOf(p), L) !== (g.userData.riggDolda || "")) { l3RebuildOne(p); return; }   // andra delar ska synas (redskap, våningar)
  const k = placeScale(p) / 1000;
  g.traverse(o => {
    if (o.userData.kranSlew) o.rotation.z = placeKranSlew(p) * Math.PI / 180;
    if (o.userData.riggD === undefined) return;
    // geometrin är redan i meter och skalad: bara förflyttningen räknas om
    o.matrixAutoUpdate = false; o.matrix.fromArray(L.matris(L.del(o.userData.riggD), k)); o.matrixWorldNeedsUpdate = true;
  });
}
function l3riggLeder(p, L) {
  const rig = placeRiggOf(p); if (!rig) return [];
  const kran = typeof placeKranOf === "function" && placeKranOf(p.type);   // svängen finns redan i rutan Kran
  return rig.leder.filter(l => (!L || L.galler(l.nar)) && !l.folj && !l.dold && !(kran && l.id === "slew"));
}
function l3riggInfo(p) {
  const rig = placeRiggOf(p); if (!rig) return "";
  const L = placeRiggLos(p), rad = ([n, t, nar, bara]) => { const q = L.galler(nar) ? placeRiggPunkt(p, n) : null; return q ? `${escHtml(t)}: ${bara === "h" ? "" : `radie <b>${l3rgFmt(Math.hypot(q[0], q[1]))} m</b>, `}höjd <b>${l3rgFmt(q[2])} m</b>` : ""; };
  return (rig.visa && rig.visa.length ? rig.visa : [["spets", "Spets"], ["krok", "Krok"], ["skopa", "Skopspets"]]).map(rad).filter(Boolean).join("<br>");
}
/* Lägger ett eller flera värden på placeringen. Utgångsvärdet sparas inte. */
function l3riggSatt(p, varden) {
  const n = { ...(p.led || {}) }, leder = placeRiggOf(p).leder;
  Object.entries(varden).forEach(([id, v]) => {
    if (id === "slew") { p.slew = Math.round(placeKranSlew({ slew: v }) * 10) / 10; if (!p.slew) delete p.slew; return; }
    const l = leder.find(x => x.id === id); if (!l) return;
    const r = Math.round(Math.max(l.min ?? -Infinity, Math.min(l.max ?? Infinity, v)) * 100) / 100; if (Math.abs(r - l.v0) < 0.0051) delete n[id]; else n[id] = r;
  });
  if (Object.keys(n).length) p.led = n; else delete p.led;
}
/* Reglagen, fälten och måtten i rutan efter ställningen i p. alla: även reglaget som har fokus (under en körning). */
function l3riggVisa(side, p, alla) {
  const L = placeRiggLos(p); if (!side || !L) return;
  const V = L.varden, ledig = i => document.activeElement !== i || (alla && i.type !== "text");
  l3riggLeder(p).forEach(l => { if (!l.nar) return; const r = side.querySelector(`[data-rigg-rad="${CSS.escape(l.id)}"]`); if (r) r.style.display = L.galler(l.nar) ? "block" : "none"; });
  side.querySelectorAll("[data-rigg]").forEach(i => { if (ledig(i)) i.value = V[i.dataset.rigg]; });
  side.querySelectorAll("[data-rigg-n]").forEach(i => { if (ledig(i)) i.value = l3rgFmt(V[i.dataset.riggN]); });
  const sl = side.querySelector('[data-kran="slew"]'), sn = side.querySelector('[data-kran="slewN"]'); if (sl && ledig(sl)) sl.value = V.slew; if (sn && ledig(sn)) sn.value = l3rgFmt(V.slew);   // rutan Kran
  const el = side.querySelector("[data-rigg-info]"); if (el) el.innerHTML = l3riggInfo(p);
  const ki = side.querySelector("[data-kran-info]"), k = ki && placeKranOf(p.type); if (k) ki.innerHTML = placeRiggInfo(p, k.info).map(([a, b]) => `${escHtml(a)} <b>${escHtml(b)}</b>`).join(" · ");
}
const l3riggRing = p => Number(p.R) > 0 && !!p.reachMode && p.reachMode !== "off";
function l3riggHtml(p) {
  const A = (placeLib(p.type) || {}).model;
  if (A && !placeMeshCache.has(A.id) && A.builtin) placeMeshEnsure(A.id).then(m => { if (m && m.rig && l3.sel.has(p.id)) { const s = document.getElementById("v3Side"); if (s) s.dataset.id = ""; l3RenderSide(); } });
  const leder = l3riggLeder(p); if (!leder.length) return "";
  if (typeof L3SF_OPEN !== "undefined" && !L3SF_OPEN.includes("Rörliga delar")) L3SF_OPEN.push("Rörliga delar");
  const L = placeRiggLos(p), V = L.varden, esc = escHtml, rig = placeRiggOf(p), rv = Number(rig.rackvidd) * placeScale(p) || 0;
  const falt = l => {
    const namn = esc(l.namn || l.id), stil = `display:${L.galler(l.nar) ? "block" : "none"};margin:6px 0;`, tips = l.tips ? ` title="${esc(l.tips)}"` : "";
    if (l.typ === "val") return `<label class="v3-field" data-rigg-rad="${esc(l.id)}" style="${stil}"${tips}><span>${namn}</span><select data-rigg="${esc(l.id)}" aria-label="${namn}">${(l.val || []).map((t, i) => `<option value="${i}"${i === V[l.id] ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
    const m = l.typ === "krok" || l.enhet === "m", lo = l.id === "slew" ? -180 : l.min ?? 0, hi = l.id === "slew" ? 180 : l.max ?? (l.typ === "krok" ? Math.ceil(l.v0 * 3 + 20) : 180);
    return `<label class="v3-field" data-rigg-rad="${esc(l.id)}" style="${stil}"${tips}><span>${namn}</span>
      <div style="display:flex;gap:6px;align-items:center;"><input type="range" data-rigg="${esc(l.id)}" min="${lo}" max="${hi}" step="${l.steg || (m ? 0.1 : 0.5)}" value="${V[l.id]}" style="flex:1;min-width:0;" aria-label="${namn}" />
      <div class="v3-in" style="width:76px;"><input type="text" inputmode="decimal" data-rigg-n="${esc(l.id)}" value="${l3rgFmt(V[l.id])}" /><em>${m ? "m" : esc(l.enhet ?? "°")}</em></div></div></label>`;
  };
  return `<div class="v3-sec">Rörliga delar</div>
    ${l3rkHtml([p])}
    ${leder.map(falt).join("")}
    ${rv ? `<label class="v3-chk" style="display:block;margin:6px 0;" title="Största räckvidden från svängaxeln. Färg och form ställs under Räckvidd."><input type="checkbox" data-rigg-ring ${l3riggRing(p) ? "checked" : ""} /> Visa räckvidden ${l3rgFmt(rv)} m som ring</label>` : ""}
    <div class="v3-kran-btns" style="margin:2px 0 6px;"><button type="button" data-rigg-0 style="width:100%;" title="Alla rörliga delar som i biblioteket">Återställ ställningen</button></div>
    <div class="v3-sub" data-rigg-info style="line-height:1.5;">${l3riggInfo(p)}</div>`;
}
function l3riggBind(side, p) {
  const leder = l3riggLeder(p); if (!leder.length) return;
  let snap = false, t = 0;
  const start = () => { l3rkStoppa(p.id); if (!snap) { placeSnapshot(); snap = true; } };
  const save = () => { clearTimeout(t); t = setTimeout(() => { placeTouch(p); l3Changed(); }, 120); };
  const show = () => l3riggVisa(side, p), satt = varden => l3riggSatt(p, varden);
  const rita = () => { l3riggApply(p); if (typeof l3kranRiggMoved === "function") l3kranRiggMoved(p, side); l3Render(); show(); save(); };
  const set = (id, v) => { start(); satt({ [id]: v }); rita(); const i = side.querySelector(`[data-rigg="${CSS.escape(id)}"]`); if (i) i.value = v; };   // avbröts en körning står reglaget kvar där man drar
  side.querySelectorAll("[data-rigg]").forEach(i => { i.oninput = () => set(i.dataset.rigg, Number(i.value)); i.onchange = () => { snap = false; }; });
  side.querySelectorAll("[data-rigg-n]").forEach(i => { i.onchange = () => { const v = Number(String(i.value).replace(",", ".")); if (isFinite(v)) set(i.dataset.riggN, v); snap = false; i.blur(); show(); }; });
  l3rkBind(side, [p]);
  const ring = side.querySelector("[data-rigg-ring]");
  if (ring) ring.onchange = () => { snap = false; start(); if (ring.checked) { p.R = Math.round(placeRiggOf(p).rackvidd * placeScale(p) * 100) / 100; if (p.reachMode !== "cyl") p.reachMode = "ring"; } else p.reachMode = "off"; placeTouch(p); l3RebuildOne(p); l3Changed(); snap = false; side.dataset.id = ""; l3RenderSide(); };
  const z = side.querySelector("[data-rigg-0]");
  if (z) z.onclick = () => { snap = false; start(); delete p.led; if (leder.some(l => l.id === "slew")) delete p.slew; rita(); snap = false; };
}
