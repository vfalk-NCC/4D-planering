/* Lägesplan – penntabell för DXF-linjerna i utskriftslayoutens ritning (Victor 2026-12-01: "jag måste kunna styra till olika tjocklekar beroende på objekt …
   så linjens färg ska styra tjockleken – gör en tabell på alla färger i ritningen och val till tjocklek på linjen").

   Som en plotters penntabell: en rad per färg som används i ritningens tända DXF-lager, med val av linjetjocklek i mm på papperet (eller Dölj). El.pens =
   { "#rrggbb": mm } sparas i layoutmallen per ritningsyta; färger utan val ritas som förut (DXF-filens vikt × valet "DXF-linjer"). Färgnyckeln är färgen som
   lagret faktiskt ritas i (lagrets egen, eller den som valts för lagret i lagerlistan). Själva ritandet sker i lagesplan-cad.js (cadPenOf). */

const PEN_MM = [0.05, 0.08, 0.1, 0.13, 0.18, 0.25, 0.35, 0.5, 0.7, 1, 1.4, 2];

async function prPenColors(el) {
  const st = JSON.parse(JSON.stringify(vpLayerState(el)));
  const recs = withLayerState(st, () => (typeof cads === "function" ? cads().filter(r => ls("cad:" + r.id).visible) : []));
  if (!recs.length) return { recs: 0, colors: [] };
  await ensureCadGeoms(recs, 6, () => {});
  const colors = withLayerState(JSON.parse(JSON.stringify(st)), () => {
    const m = new Map();
    recs.forEach(r => {
      const g = cadGeom.get(r.id); if (!g) return; const names = r.layers.map(l => l.name);
      g.groups.forEach(gr => {
        if (!cadLayerOn(r, names[gr.l])) return;
        const col = cadPenKey(cadLayerColor(r, names[gr.l], gr.c)); let e = m.get(col); if (!e) m.set(col, e = { col, n: 0, layers: new Set() });
        e.n += (gr.raw || []).length; e.layers.add(names[gr.l]);
      });
    });
    return [...m.values()].sort((a, b) => b.n - a.n);
  });
  return { recs: recs.length, colors };
}
const prPenOpts = cur => `<option value=""${cur == null ? " selected" : ""}>Standard</option><option value="0"${cur === 0 ? " selected" : ""}>Dölj</option>` + PEN_MM.map(v => `<option value="${v}"${cur === v ? " selected" : ""}>${String(v).replace(".", ",")} mm</option>`).join("");

async function prPenPanel() {
  const el = typeof primary === "function" ? primary() : null, box = document.getElementById("prProps");
  let host = document.getElementById("prPenHost");
  if (!box || !el || el.type !== "map" || (typeof selEls === "function" && selEls().length !== 1) || typeof cads !== "function" || !cads().length) { if (host) host.remove(); return; }
  if (!host) { host = document.createElement("div"); host.id = "prPenHost"; host.style.cssText = "margin-top:10px;padding-top:8px;border-top:1px solid var(--border);"; box.appendChild(host); }
  host.innerHTML = `<div class="row" style="align-items:center;"><b>Linjetjocklek per färg</b><span class="grow"></span><span class="muted">läser färger…</span></div>`;
  const id = el.id; let info;
  try { info = await prPenColors(el); } catch (e) { host.innerHTML = `<div class="hint">Kunde inte läsa färgerna: ${escHtml(e.message)}</div>`; return; }
  if (!document.getElementById("prPenHost") || primary() !== el) return;
  const pens = el.pens || {};
  const rows = info.colors.map(c => { const v = pens[c.col]; const cur = v == null || v === "" ? null : Number(v); const nm = [...c.layers].slice(0, 6).join(", ") + (c.layers.size > 6 ? ` … (+${c.layers.size - 6})` : "");
    return `<div class="row" style="align-items:center;gap:6px;margin-top:4px;" title="${escHtml(nm)}"><span style="flex:0 0 22px;height:18px;border-radius:4px;border:1px solid var(--border-strong);background:${escHtml(c.col)};"></span><span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><span style="font-family:monospace;">${escHtml(c.col)}</span> <span class="muted">${c.layers.size} lager · ${c.n} linjer</span></span><select data-pen="${escHtml(c.col)}" style="flex:0 0 96px;">${prPenOpts(cur)}</select></div>`; }).join("");
  host.innerHTML = `<div class="row" style="align-items:center;"><b>Linjetjocklek per färg</b><span class="grow"></span><select id="prPenAll" title="Sätt samma tjocklek för alla färger" style="width:104px;"><option value="">Alla färger…</option><option value="__std">Standard</option>${PEN_MM.map(v => `<option value="${v}">${String(v).replace(".", ",")} mm</option>`).join("")}</select></div>
    <div class="hint" style="margin:4px 0;">Tjocklek i mm på papperet, som en plotters penntabell. Färger utan val ritas som förut (DXF-linjer ovan). Dölj tar bort färgen ur ritningen.</div>${info.colors.length ? rows : `<div class="hint">${info.recs ? "Inga tända DXF-lager i den här ritningen." : "Inga tända DXF:er i den här ritningen."}</div>`}`;
  const upd = fn => { if (typeof pushUndo === "function") pushUndo(); fn(); pr.dirty = true; if (typeof mapPreviews !== "undefined") { mapPreviews.delete(id); mapPending.delete(id); } if (typeof mapCad !== "undefined") mapCad.delete(id); drawPrintPage(); if (typeof renderPrintPanel === "function") { const b = document.getElementById("prSave"); if (b) { b.classList.add("primary"); b.textContent = "💾 Spara layout *"; } } };
  host.querySelectorAll("select[data-pen]").forEach(sel => { sel.onchange = () => upd(() => { el.pens = { ...(el.pens || {}) }; if (sel.value === "") delete el.pens[sel.dataset.pen]; else el.pens[sel.dataset.pen] = Number(sel.value); if (!Object.keys(el.pens).length) delete el.pens; }); });
  const all = host.querySelector("#prPenAll"); if (all) all.onchange = () => { if (!all.value) return; upd(() => { if (all.value === "__std") delete el.pens; else { el.pens = {}; info.colors.forEach(c => { el.pens[c.col] = Number(all.value); }); } }); prPenPanel(); };
}

window.addEventListener("load", () => {
  const o = window.renderPrintProps;
  if (typeof o === "function") window.renderPrintProps = function (onlyPos) { const r = o.apply(this, arguments); if (!onlyPos) { try { prPenPanel(); } catch (e) { console.warn("Penntabell", e); } } return r; };
});
