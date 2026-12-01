/* Lägesplan – manuell ställning för animerade maskiner (Victor 2026-12-01: "kan jag få ställa in alla olika inställningar för mobilkran (animerad) så att jag kan lägga in den
   manuellt och visualisera den precis som jag vill").

   Ett objekt av typen Maskiner → Mobilkran/Grävmaskin/Lastbil/Hjullastare (lagesplan-3dmach.js) kan få en fast ställning: samma reglage som i Gå-läget (stödben, bomvinkel,
   utskjut, sväng, lina – grävmaskinens bom, skaft och skopa – lastbilens flak, hjullastarens armar …) i objektets panel, och det man skriver in som radie, bomlängd eller lyfthöjd
   räknas ut till bomvinkel och utskjut. Ställningen sparas med objektet (p.pose = { on, ctl, followR }) och ritas alltid (även när tidslinjen spelas), tills "Manuell ställning" slås av.
   Räckvidden följer kranens radie och lyfthöjd (cylinderns eller ringens radie = kranens radie) – kryssa av "Räckvidden följer maskinen" för ett eget mått. */

const l3mpLib = p => (typeof placeLib === "function" ? placeLib(p.type) : null) || {};
const l3mpKind = p => { const k = l3mpLib(p).mach; return k && typeof L3W_CTLF !== "undefined" && L3W_CTLF[k] ? k : null; };
const l3mpOn = p => !!(p && p.pose && p.pose.on);
const l3mpCtl = p => ({ ...((typeof L3W_CTL0 !== "undefined" && L3W_CTL0[l3mpKind(p)]) || {}), ...((p.pose && p.pose.ctl) || {}) });
const l3mpGrp = p => (typeof l3 !== "undefined" && l3 && l3.placeMeshes ? l3.placeMeshes.get(p.id) : null);
const l3mpFind = pid => (typeof placements !== "undefined" ? placements.find(x => x.id === pid) : null);

/* Ställ in maskinens delar enligt p.pose; returnerar måttlistan (info) som maskinen räknar ut. */
function l3mpApply(p, grp) {
  grp = grp || l3mpGrp(p); const m = grp && grp.userData.mach; if (!m) return null;
  const ctl = l3mpCtl(p), st = { ...l3machStep, ctl, ctlT: ctl, work: 0 };
  m.av.update(st);
  return st.info || null;
}
/* Räckvidden följer maskinen: radie (och cylinderns höjd) ur maskinens egna mått. */
function l3mpSync(p) {
  const grp = l3mpGrp(p), info = l3mpApply(p, grp), K = typeof L3RW_KINDS !== "undefined" ? L3RW_KINDS[l3mpKind(p)] : null;
  if (!info || !K || !p.pose || p.pose.followR === false) return info;
  const R = l3rwNum(info, K.rad); if (!(R > 0.05)) return info;
  p.R = Math.round(R * 100) / 100;
  if (p.reachMode === "cyl") { const H = K.hgt ? Math.max(3, l3rwNum(info, K.hgt) || 10) : K.auto; p.reachH = Math.round(H * 10) / 10; }
  if (grp && typeof l3reachApply === "function") { try { l3reachApply(grp, p); } catch (e) { /* */ } }
  return info;
}
/* Skriv in bomlängd, radie eller lyfthöjd (mobilkran): bomvinkel och utskjut räknas ut (samma som kranpanelen i Gå-läget). */
function l3mpSolve(p, what, val) {
  const c = l3mpCtl(p); p.pose.ctl = c; const L = 19.4 + 41.4 * c.ext, cl = (v, r) => Math.max(r[0], Math.min(r[1], v)); if (!(val >= 0)) return;
  if (what === "len") c.ext = cl((val - 19.4) / 41.4, [0, 1]);
  else if (what === "rad") c.ang = cl(Math.acos(Math.max(-1, Math.min(1, (val + 0.8) / L))), [0.03, 1.4]);
  else if (what === "hgt") c.ang = cl(Math.asin(Math.max(-1, Math.min(1, (val - 3.2) / L))), [0.03, 1.4]);
  if (c.ang > 0.12 || c.ext > 0.02) c.out = 1;
}

/* ---- Kopplingar i maskinbygget och tidslinjen ---- */
(function wrap() {
  if (typeof l3machBuild !== "function" || typeof l3machApply !== "function" || typeof l3machRest !== "function") { setTimeout(wrap, 300); return; }
  if (l3machBuild.__mp) return;
  const b0 = l3machBuild; l3machBuild = function (p, grp) { b0.apply(this, arguments); const m = grp && grp.userData.mach; if (m) { m.pid = p.id; if (l3mpOn(p)) { try { l3mpApply(p, grp); } catch (e) { console.warn("Maskinens ställning", e); } } } };
  const a0 = l3machApply; l3machApply = function (p, g) { if (l3mpOn(p)) { try { l3mpApply(p, g); } catch (e) { /* */ } return; } return a0.apply(this, arguments); };
  const r0 = l3machRest; l3machRest = function (g) { const m = g && g.userData.mach, p = m && m.pid ? l3mpFind(m.pid) : null; if (p && l3mpOn(p)) { try { l3mpApply(p, g); } catch (e) { /* */ } return; } return r0.apply(this, arguments); };
  l3machBuild.__mp = true;
})();

/* ---- Panelen ---- */
function l3mpFmt(v, d = 1) { return String(Math.round(v * 10 ** d) / 10 ** d).replace(".", ","); }
function l3poseHtml(p) {
  const kind = l3mpKind(p); if (!kind) return "";
  const on = l3mpOn(p), c = l3mpCtl(p), F = L3W_FROM, esc = s => String(s).replace(/"/g, "&quot;");
  let h = `<div class="v3-sec">Ställning</div><label class="v3-lay-sw-row" title="Fast ställning som alltid ritas – även när tidslinjen spelas. Av = maskinen rör sig som tidslinjen säger."><span>Manuell ställning</span><span class="v3-lay-sw"><input type="checkbox" role="switch" data-pose="on" ${on ? "checked" : ""} /><i></i></span></label>`;
  if (!on) return h;
  if (kind === "crane") h += `<button type="button" class="v3-btn" data-pose="out" style="width:100%;margin:4px 0;" title="Stödben utfällda eller inne (bommen måste vara nere för att ta in dem)">${c.out > 0.5 ? "Ta in stödben och bom" : "Fäll ut stödben och res bom"}</button>`;
  h += L3W_CTLF[kind].map(([k, lab, min, max, step, unit]) => `<label class="v3-field" style="display:block;margin:6px 0;"><span>${lab}</span><div style="display:flex;gap:6px;align-items:center;"><input type="range" data-pose-c="${k}" min="${min}" max="${max}" step="${step}" value="${esc(F[k](c[k]))}" style="flex:1;min-width:0;"><span class="v3-in" style="flex:0 0 78px;"><input type="text" inputmode="decimal" data-pose-n="${k}" value="${l3mpFmt(F[k](c[k]), step < 1 ? 1 : 0)}" /><em>${unit}</em></span></div></label>`).join("");
  if (kind === "crane") h += `<div class="v3-sub" style="margin-top:6px;">Skriv in ett mått – bomvinkel och utskjut räknas ut:</div><div class="v3-grid"><label><span>Bomlängd</span><div class="v3-in"><input type="text" inputmode="decimal" data-pose-s="len" data-pose-v="Bomlängd" /><em>m</em></div></label><label><span>Radie</span><div class="v3-in"><input type="text" inputmode="decimal" data-pose-s="rad" data-pose-v="Radie" /><em>m</em></div></label><label><span>Lyfthöjd</span><div class="v3-in"><input type="text" inputmode="decimal" data-pose-s="hgt" data-pose-v="Lyfthöjd (bomspets)" /><em>m</em></div></label></div>`;
  h += `<label class="v3-chk" style="display:block;margin:6px 0;" title="Cylinderns/ringens radie och höjd sätts till maskinens aktuella radie och lyfthöjd"><input type="checkbox" data-pose="followR" ${p.pose.followR !== false ? "checked" : ""} /> Räckvidden följer maskinen</label><div class="v3-sub" data-pose-info></div>`;
  return h;
}
function l3poseBind(side, p) {
  const kind = l3mpKind(p); if (!kind) return;
  let t = 0, snap = false;
  const live = (rerender) => { l3mpSync(p); clearTimeout(t); t = setTimeout(() => { if (typeof placeTouch === "function") placeTouch(p); if (typeof l3Changed === "function") l3Changed(); }, 120); if (typeof l3Render === "function") l3Render(); refresh(); if (rerender) { side.dataset.id = ""; setTimeout(() => l3RenderSide(), 60); } };
  const refresh = () => {
    const info = l3mpApply(p) || [], c = l3mpCtl(p), K = L3RW_KINDS[kind], el = side.querySelector("[data-pose-info]");
    if (el) el.textContent = info.slice(0, 4).map(x => `${x[0]}: ${x[1]}`).join(" · ") + (p.pose.followR !== false && p.R ? ` · räckvidd ${l3mpFmt(p.R)} m` : "");
    side.querySelectorAll("[data-pose-s]").forEach(i => { if (document.activeElement === i) return; const v = parseFloat(String((info.find(x => x[0] === i.dataset.poseV) || [0, ""])[1]).replace(",", ".")); if (isFinite(v)) i.value = l3mpFmt(v); });
    side.querySelectorAll("[data-pose-c]").forEach(i => { if (document.activeElement !== i) i.value = L3W_FROM[i.dataset.poseC](c[i.dataset.poseC]); });
    side.querySelectorAll("[data-pose-n]").forEach(i => { if (document.activeElement !== i) i.value = l3mpFmt(L3W_FROM[i.dataset.poseN](c[i.dataset.poseN]), 1); });
    const R = side.querySelector('[data-reach="R"]'); if (R && K && document.activeElement !== R && p.R) R.value = l3mpFmt(p.R, 2);
    void K;
  };
  const start = () => { if (!snap) { if (typeof placeSnapshot === "function") placeSnapshot(); snap = true; } };
  const set = (k, v) => { start(); p.pose = p.pose || { on: true }; const c = (p.pose.ctl = l3mpCtl(p)), r = L3W_CTLF[kind].find(x => x[0] === k); const val = r ? Math.max(r[2], Math.min(r[3], v)) : v; c[k] = L3W_TO[k](val); if (kind === "crane" && (k === "ang" || k === "ext") && (c.ang > 0.12 || c.ext > 0.02)) c.out = 1; };
  const on = side.querySelector('[data-pose="on"]');
  if (on) on.onchange = () => { start(); if (on.checked) p.pose = { on: true, ctl: l3mpCtl(p), followR: true }; else if (p.pose) p.pose.on = false; if (!on.checked) { const g = l3mpGrp(p); if (g && typeof l3machRest === "function") { const m = g.userData.mach; if (m) m.av.update({ ...l3machStep }); } } snap = false; live(true); };
  if (!p.pose || !p.pose.on) return;
  const out = side.querySelector('[data-pose="out"]'); if (out) out.onclick = () => { start(); p.pose.ctl = l3mpCtl(p); p.pose.ctl.out = p.pose.ctl.out > 0.5 ? 0 : 1; if (!p.pose.ctl.out) { p.pose.ctl.ang = 0.05; p.pose.ctl.ext = 0; p.pose.ctl.slew = 0; } snap = false; live(true); };
  side.querySelectorAll("[data-pose-c]").forEach(i => { i.oninput = () => { set(i.dataset.poseC, Number(i.value)); live(false); }; i.onchange = () => { snap = false; live(true); }; });
  side.querySelectorAll("[data-pose-n]").forEach(i => { i.onchange = () => { const v = Number(String(i.value).replace(",", ".")); if (!isFinite(v)) { refresh(); return; } set(i.dataset.poseN, v); snap = false; live(true); }; });
  side.querySelectorAll("[data-pose-s]").forEach(i => { i.onchange = () => { const v = Number(String(i.value).replace(",", ".")); if (!isFinite(v)) { refresh(); return; } start(); l3mpSolve(p, i.dataset.poseS, v); snap = false; live(true); }; });
  const fr = side.querySelector('[data-pose="followR"]'); if (fr) fr.onchange = () => { start(); p.pose.followR = fr.checked; snap = false; live(false); };
  refresh();
}

/* IFC: maskinens delar i den ställning de har nu (alla färgade ytor i projektets koordinater, hjälpgrafik utan), eller null när 3D-editorn inte är inläst. */
function l3machIfcGroups(p) {
  try {
    const grp = l3mpGrp(p), m = grp && grp.userData.mach; if (!m || !m.av || !m.av.g || typeof l3vIfcMeshes !== "function") return null;
    if (l3mpOn(p)) l3mpApply(p, grp);
    return l3vIfcMeshes(m.av.g, (l3 && l3.O) || [0, 0, 0]);
  } catch (e) { console.warn("Maskinen till IFC", e); return null; }
}
