/* 3D-vyn – höjd (z), ljusstyrka, kontrast, mättnad och opacitet för ortofotot (Victor 2026-11-30: "jag vill kunna sätta z-höjd på ortofotot").
   Raden för ortofotot i Lager har en knapp ↕. Den öppnar en liten ruta: skriv höjden i m ö.h. eller dra reglaget – fotot flyttas upp och ned direkt i 3D.
   Höjden gäller bara 3D och sparas på ortofotot i projektet (rec.zAbs). Utan egen höjd ligger fotot på arbetsytans höjd som förut. */

const l3oz = { id: "", tm: 0 };
function l3orthoZClose() { const el = document.getElementById("v3OrthoZ"); if (el) el.remove(); l3oz.id = ""; }
const l3ozBase = () => (typeof l3sZ === "function" ? l3sZ() : 0) + l3.O[2];   // arbetsytans höjd (m ö.h.)
/* Flyttar fotots ytor direkt (utan att bygga om): geometrin har sin höjd inbakad, så ytan förskjuts med skillnaden. */
function l3ozLive(o) {
  const g = l3.groups.ground2d; if (!g) return; const rel = (Number.isFinite(o.zAbs) ? o.zAbs : l3ozBase()) - l3.O[2];
  g.children.forEach(m => { const u = m.userData; if (u.orthoZ && (u.orthoFull === o.id || u.orthoCompId === o.id)) m.position.z = rel - u.zBaked; });
  l3Render();
}
function l3orthoZOpen(id) {
  const o = siteItems.find(x => x.type === "ortho" && x.id === id); if (!o) return; if (l3oz.id === id) { l3orthoZClose(); return; } l3orthoZClose(); l3oz.id = id;
  const host = document.getElementById("v3Canvas"); if (!host) return; const el = document.createElement("div"); el.id = "v3OrthoZ"; el.className = "v3-vp v3-gl"; host.appendChild(el);
  ["pointerdown", "wheel", "contextmenu", "dblclick", "click", "keydown", "keyup"].forEach(t => el.addEventListener(t, e => e.stopPropagation()));
  const esc = typeof escHtml === "function" ? escHtml : s => String(s), f = v => String(Math.round(v * 100) / 100).replace(".", ",");
  const draw = () => {
    const base = l3ozBase(), cur = Number.isFinite(o.zAbs) ? o.zAbs : base, lo = Math.round((base - 30) * 10) / 10, hi = Math.round((base + 30) * 10) / 10;
    el.innerHTML = `<div class="v3-vp-h"><b>Ortofoto</b><span>${esc(o.name || "Ortofoto")}</span><button type="button" data-oz="x" title="Stäng">✕</button></div>
      <label class="v3-gl-sl"><span>Höjd (z) <b>${f(cur)} m ö.h.</b></span><input type="text" inputmode="decimal" id="v3OzVal" value="${f(cur)}" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:8px;font:inherit" /></label>
      <label class="v3-gl-sl"><span>Reglage <b>${f(lo)} – ${f(hi)}</b></span><input type="range" id="v3OzRange" min="${lo}" max="${hi}" step="0.1" value="${Math.max(lo, Math.min(hi, cur))}" /></label>
      ${[["b", "Ljusstyrka", 0, 200], ["c", "Kontrast", 50, 200], ["s", "Mättnad", 0, 200]].map(([k, t, mn, mx]) => `<label class="v3-gl-sl"><span>${t}<b>${Math.round(((o.adj || {})[k] ?? 1) * 100)} %</b></span><input type="range" min="${mn}" max="${mx}" step="1" value="${Math.round(((o.adj || {})[k] ?? 1) * 100)}" data-ozadj="${k}" /></label>`).join("")}
      <label class="v3-gl-sl"><span>Opacitet<b>${ls("ortho:" + o.id).opacity} %</b></span><input type="range" min="5" max="100" step="1" value="${ls("ortho:" + o.id).opacity}" data-ozop="1" /></label>
      <div class="v3-vq-foot"><button type="button" data-oz="resetimg" ${o.adj || ls("ortho:" + o.id).opacity < 100 ? "" : "disabled"}>Återställ bild</button></div>
      <div class="v3-vq-foot"><button type="button" data-oz="reset" ${Number.isFinite(o.zAbs) ? "" : "disabled"}>Som arbetsytan (${f(base)} m)</button><button type="button" data-oz="x" class="primary">Klar</button></div>
      <div class="v3-vq-note">Höjden gäller bara 3D. Ligger fotot i samma höjd som en yta flimrar det – lägg det ett par centimeter under eller över.</div>`;
    const num = s => { const n = Number(String(s).replace(/\s/g, "").replace(",", ".")); return Number.isFinite(n) ? n : null; };
    const val = el.querySelector("#v3OzVal"), rg = el.querySelector("#v3OzRange");
    const live = v => { o.zAbs = Math.round(v * 100) / 100; l3ozLive(o); };
    const commit = async () => { if (!siteItems.includes(o)) return; clearTimeout(l3oz.tm); l3oz.tm = setTimeout(() => { if (typeof saveSiteItem === "function") saveSiteItem(o, false, { record: false }).catch(e => l3Status("Kunde inte spara ortofotots höjd: " + e.message, true)); l3sRefresh(0); }, 250); };
    rg.oninput = () => { live(Number(rg.value)); val.value = f(o.zAbs); };
    rg.onchange = () => { commit(); draw(); };
    val.onchange = () => { const v = num(val.value); if (v == null) { l3Status("Skriv höjden som ett tal, t.ex. 12,5.", true); draw(); return; } live(v); commit(); draw(); };
    val.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter") val.blur(); };
    const adjLive = () => { l3.groups.ground2d && l3.groups.ground2d.children.forEach(m => { const u = m.material && m.material.userData && m.material.userData.ozU; if (u && m.material.userData.ozRec === o.id) { const a = o.adj || {}; u.b.value = a.b ?? 1; u.c.value = a.c ?? 1; u.s.value = a.s ?? 1; } }); l3Render(); };
    const adjSave = () => { clearTimeout(l3oz.tm2); l3oz.tm2 = setTimeout(() => { if (typeof saveSiteItem === "function") saveSiteItem(o, false, { record: false }).catch(e => l3Status("Kunde inte spara ortofotots inställningar: " + e.message, true)); }, 300); };
    el.querySelectorAll("[data-ozadj]").forEach(r => { r.oninput = () => { o.adj = { ...(o.adj || {}), [r.dataset.ozadj]: Number(r.value) / 100 }; r.parentNode.querySelector("b").textContent = r.value + " %"; adjLive(); }; r.onchange = () => { adjSave(); draw(); }; });
    el.querySelectorAll("[data-ozop]").forEach(r => { r.oninput = () => { ls("ortho:" + o.id).opacity = Number(r.value); r.parentNode.querySelector("b").textContent = r.value + " %"; l3.groups.ground2d && l3.groups.ground2d.children.forEach(m => { if (m.userData.orthoFull === o.id) { m.material.transparent = r.value < 100; m.material.opacity = r.value / 100; } }); l3Render(); }; r.onchange = () => { if (typeof saveLayerState === "function") saveLayerState(); if (typeof renderOrtho === "function") renderOrtho(); l3sRefresh(0); draw(); }; });
    el.querySelectorAll("[data-oz]").forEach(b => { b.onclick = () => { if (b.dataset.oz === "resetimg") { delete o.adj; ls("ortho:" + o.id).opacity = 100; if (typeof saveLayerState === "function") saveLayerState(); adjLive(); adjSave(); if (typeof renderOrtho === "function") renderOrtho(); l3sRefresh(0); draw(); } else if (b.dataset.oz === "reset") { delete o.zAbs; l3ozLive(o); commit(); draw(); } else l3orthoZClose(); }; });
  };
  draw();
}
