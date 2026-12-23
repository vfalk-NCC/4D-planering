/* Lägesplan – DXF-redigeringens panel i AutoCAD-stil (Victor 2026-12-02: "justera högermenyn, den är lite rörig … tänk dig hur AutoCAD är upplagt och lägg till verktyg
   därefter och också hur man hanterar lagren").

   Högerpanelen är uppdelad som en AutoCAD-palett:
     • Verktyg – Rita (Markera, Linje, Fortsätt, Rektangel, Cirkel) och Ändra (Kopiera, Förskjut, Spegla, Trimma, Förläng, Ta bort, Ångra, Gör om) med genvägar (L, F, R, C, O, M, T, E).
     • Markerat – vad som är markerat, mått (längd, ±, flytta dX/dY, vrid) och lager för det markerade.
     • Lager – som AutoCADs lagerpalett: tänd/släck (öga), lås (markeras inte/ändras inte), färg, aktivt lager (klick; nya linjer hamnar där), antal objekt, sök,
       nytt lager, tänd alla, isolera det markerades lager, lås upp alla; dubbelklick markerar allt på lagret.
     • Spara – Spara som ny DXF, Ladda ner, Avsluta.
   De nya verktygen (rektangel, cirkel, förskjut, spegla) finns i lagesplan-cadedittools.js. Panelens id:n är de gamla (cdeLen, cdeMove, cdeSave …). */

const CDEP_ICON = {
  sel: "M5 3l12 8-5.2 1.2L9.5 18z", draw: "M4 20L20 4", cont: "M4 18c4-8 8 0 12-8l4-4", rect: "M5 6h14v12H5z", circ: "M12 4a8 8 0 100 16 8 8 0 000-16z",
  copy: "M9 9h11v11H9zM4 4h11v3H7v8H4z", offset: "M4 18L18 4M8 22L22 8", mirror: "M12 3v18M4 7l6 3-6 3zM20 7l-6 3 6 3z", trim: "M4 20L20 4M4 4l6 6M14 14l6 6", extend: "M4 12h12M12 6l6 6-6 6M20 4v16",
  del: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13", undo: "M9 7L4 12l5 5M4 12h11a5 5 0 010 10", redo: "M15 7l5 5-5 5M20 12H9a5 5 0 000 10",
};
const cdepSvg = k => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${CDEP_ICON[k] || ""}"/></svg>`;
Object.assign(CDEP_ICON, {
  sel: "M6 3.5L19 11l-5.6 1.8L10.6 19z", draw: "M5 19L19 5M3.5 19a1.5 1.5 0 103 0a1.5 1.5 0 10-3 0M17.5 5a1.5 1.5 0 103 0a1.5 1.5 0 10-3 0", cont: "M3 17l6-6M9 11l4 4M13 15l7-9M20 11V6h-5", arc: "M4 18C4 9 11 5 20 5M2.5 18a1.5 1.5 0 103 0a1.5 1.5 0 10-3 0M18.5 5a1.5 1.5 0 103 0a1.5 1.5 0 10-3 0", rect: "M4 6h16v12H4z",
  text: "M5 7V5h14v2M12 5v14M9 19h6", move: "M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3", copy: "M9 9h11v11H9zM15 9V4H4v11h5", rot: "M20 12a8 8 0 11-2.6-5.9M20 3v5h-5", scale: "M4 14v6h6M4 20l7-7M14 4h6v6M20 4l-7 7", mirror: "M12 3v2M12 8v2M12 13v2M12 18v3M9 7v10H3zM15 7v10h6z", offset: "M4 15V4h11M9 20V9h11",
  trim: "M6 3l9 13M18 3L9 16M4.500 18.500a2.500 2.500 0 105 0a2.500 2.500 0 10-5 0M14.500 18.500a2.500 2.500 0 105 0a2.500 2.500 0 10-5 0", extend: "M3 12h13M12 8l4 4-4 4M20 4v16", fillet: "M4 20V13a9 9 0 019-9h7", "break": "M3 12h6M15 12h6M11 7l-2 10M15 7l-2 10", join: "M3 17l7-7M14 10l7 7M10 10a2 2 0 104 0a2 2 0 10-4 0", explode: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5", meas: "M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2",
  del: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5", undo: "M8 5L4 9l4 4M4 9h10a6 6 0 010 12h-3", redo: "M16 5l4 4-4 4M20 9H10a6 6 0 000 12h3",
});
const CDEP_TOOLS = [
  ["Rita", [["sel", "cdeSelT", "Markera", "Esc", "Klicka på linjer och texter eller dra en ruta (höger till vänster tar allt som rutan rör vid)"], ["draw", "cdeDraw", "Linje", "L", "Rita punkt för punkt. Skriv en längd för exakta mått, C sluter linjen, Enter avslutar"],
    ["cont", "cdeCont", "Fortsätt", "F", "Rita vidare från änden av en linje"], ["arc", "cdeArc", "Båge", "A", "Startpunkt, en punkt på bågen och slutpunkt"], ["rect", "cdeRect", "Rektangel", "R", "Två hörn, eller skriv bredd;höjd"], ["circ", "cdeCirc", "Cirkel", "C", "Mitten och en punkt på cirkeln, eller skriv radien"], ["text", "cdeText", "Text", "N", "Klicka där texten ska stå"]]],
  ["Ändra", [["move", "cdeFly", "Flytta", "V", "Från en punkt till en annan, eller skriv sträckan"], ["copy", "cdeKop", "Kopiera", "K", "Från en punkt till en annan. Klicka flera gånger för flera kopior"], ["rot", "cdeVri", "Vrid", "W", "Välj punkten som ligger still, skriv grader eller peka ut riktningen"], ["scale", "cdeSka", "Skala", "S", "Välj punkten som ligger still, skriv skalan eller peka"],
    ["mirror", "cdeMirror", "Spegla", "M", "Två punkter bildar spegellinjen. Kopian läggs på andra sidan"], ["offset", "cdeOffset", "Förskjut", "O", "Parallell kopia på ett visst avstånd"]]],
  ["Form", [["trim", "cdeTrim", "Trimma", "T", "Klicka på delen som ska bort. Skift förlänger i stället"], ["extend", "cdeExt", "Förläng", "E", "Drar ut änden till närmaste linje"], ["fillet", "cdeFil", "Hörn", "H", "Låter två linjer mötas i ett hörn, skarpt eller avrundat"], ["break", "cdeDel2", "Dela", "B", "Klicka där linjen ska delas"], ["join", "cdeJoin", "Förena", "J", "Gör en linje av markerade linjer vars ändar möts"], ["explode", "cdeExp", "Dela upp", "X", "Delar en rektangel eller polylinje i raka sträckor"]]],
  ["Övrigt", [["meas", "cdeMeas", "Mät", "D", "Avståndet mellan två punkter"], ["del", "cdeDel", "Ta bort", "Delete", "Tar bort det markerade"], ["undo", "cdeUndo", "Ångra", "Ctrl+Z", "Ångrar det senaste"], ["redo", "cdeRedo", "Gör om", "Ctrl+Y", "Gör om det ångrade"]]],
];
const CDEP_KEYS = { l: "draw", f: "cont", a: "arc", r: "rect", c: "circ", n: "text", v: "move", k: "copy", w: "rot", s: "scale", m: "mirror", o: "offset", t: "trim", e: "extend", h: "fillet", b: "break", d: "meas" };
const CDEP_HINT = {
  draw: "Klicka första punkten på linjen.", cont: "Klicka nära änden på den linje som ska fortsätta.", arc: "Klicka bågens startpunkt.", rect: "Klicka första hörnet.", circ: "Klicka cirkelns mitt.", text: "Klicka där texten ska stå.",
  move: "Klicka på det som ska flyttas.", copy: "Klicka på det som ska kopieras.", rot: "Klicka på det som ska vridas.", scale: "Klicka på det som ska skalas.", mirror: "Klicka första punkten på spegellinjen.", offset: "Klicka på linjen som ska få en parallell kopia.",
  trim: "Klicka på den del av en linje som ska bort. Håll Skift för att förlänga.", extend: "Klicka på en linje nära den ände som ska förlängas.", fillet: "Klicka på den ena linjen. Radien ställer du i högermenyn eller skriver direkt, 0 ger ett skarpt hörn.", "break": "Klicka på linjen där den ska delas.", meas: "Klicka punkten du vill mäta från.",
};
/* Välj verktyg (samma verktyg igen = tillbaka till Markera) */
function cdeSetTool(t) {
  if (!cde.rec) return;
  cde.tool = !t || t === "sel" || cde.tool === t ? null : t; cde.trimPrev = null; cde.drawPts = null; cde.contSel = null; cde.sh = null; cde.mouse = null;
  cdeBarSync(); if (typeof cdeSoon === "function") cdeSoon();
  if (cde.tool && CDEP_HINT[cde.tool]) setSaveStatus(CDEP_HINT[cde.tool]); else if (!cde.tool) setSaveStatus("Klicka på en linje eller text, eller dra en ruta.");
}

function cdeBar() {
  if (cde.bar) return;
  const b = document.createElement("div"); b.id = "cdeBar";   // högerpanel (stilen i lagesplan.html: #cdeBar)
  const esc = escHtml, inp = (id, ph) => `<input type="text" inputmode="decimal" id="${id}" placeholder="${ph}">`;
  const tool = ([k, id, lab, key, tip]) => `<button type="button" id="${id}" class="cb-t" data-tool="${k}" title="${esc(`${lab}${key ? ` (${key})` : ""}: ${tip}`)}" aria-label="${esc(lab)}">${cdepSvg(k)}<span>${lab}</span></button>`;
  const group = ([g, list]) => `<div class="cb-gl">${g}</div><div class="cb-tools">${list.map(tool).join("")}</div>`;
  const fld = (id, ph, unit) => `<span class="cb-fld">${inp(id, ph)}${unit ? `<i>${unit}</i>` : ""}</span>`;
  b.innerHTML = `<div class="cb-top">
      <div class="cb-title"><span class="cb-badge" title="Du är i redigeringsläge – inget ändras förrän du trycker Spara (Ctrl+S) eller Som ny DXF">CAD-redigering</span><span id="cdeState"></span></div>
      <div class="cb-name" title="${esc(cde.rec.name)}">${esc(cde.rec.name)}</div>
      <div class="cb-save"><button type="button" id="cdeSaveOver" class="cb-primary" title="Spara ändringarna i den här ritningen (Ctrl+S). Förra versionen finns kvar i historiken.">Spara</button><button type="button" id="cdeSave" title="Spara som en ny DXF – originalet ändras inte och ritningen släcks">Spara som ny</button><button type="button" id="cdeDl" class="cb-icon" title="Ladda ner den redigerade DXF:en som en fil till datorn (inget sparas i projektet)">⤓</button><button type="button" id="cdeEnd" title="Avsluta redigeringen">Avsluta</button></div>
      <div class="cb-prompt" id="cdePrompt">Markera: klicka på en linje eller dra en ruta.</div>
    </div>
    <div class="cb-scroll">
      <section class="cb-card" data-card="tools"><header>Verktyg</header><div class="cb-body">${CDEP_TOOLS.map(group).join("")}</div></section>
      <section class="cb-card" data-card="sel"><header>Markerat<span class="cb-sub" id="cdeInfo">inget markerat</span></header><div class="cb-body">
        <div class="cb-row" data-nar="rad"><label>Radie</label><div class="cb-ctl">${fld("cdeRad", "0 = skarpt hörn", "m")}</div></div>
        <div class="cb-row" data-nar="text"><label>Text</label><div class="cb-ctl"><input type="text" id="cdeTxS"></div></div>
        <div class="cb-row" data-nar="text"><label>Texthöjd</label><div class="cb-ctl">${fld("cdeTxH", "", "m")}</div></div>
        <div class="cb-row" data-nar="en"><label>Längd</label><div class="cb-ctl">${fld("cdeLen", "m")}<select id="cdeAnc" title="Vilken punkt som ligger still när längden ändras"><option value="start">Start</option><option value="mid">Mitt</option><option value="end">Slut</option></select><button type="button" id="cdeLenGo" title="Ändra längden till det du skrev">Sätt</button></div></div>
        <div class="cb-row" data-nar="linje"><label>Ändra med</label><div class="cb-ctl">${fld("cdeGrow", "±", "m")}<button type="button" id="cdeGrowGo" title="Lägg till (eller dra ifrån med minus) så många meter på varje markerad linje">Ändra</button></div></div>
        <div class="cb-row" data-nar="nagot"><label>Flytta</label><div class="cb-ctl">${fld("cdeDx", "dX", "m")}${fld("cdeDy", "dY", "m")}<button type="button" id="cdeMove" title="Flytta de markerade (eller piltangenterna: 0,1 m, Skift 1 m, Ctrl 0,01 m)">Flytta</button><button type="button" id="cdeCopy" title="Lägg en kopia så långt bort (1 m om inget anges)">Kopiera</button></div></div>
        <div class="cb-row" data-nar="nagot"><label>Vrid</label><div class="cb-ctl">${fld("cdeRot", "grader", "°")}<button type="button" id="cdeRotGo" title="Vrid runt markeringens mitt (grader, moturs)">Vrid</button></div></div>
        <div class="cb-row" data-nar="off"><label>Avstånd</label><div class="cb-ctl">${fld("cdeOff", "avstånd", "m")}<span class="cb-note">tomt = där du klickar</span></div></div>
        <div class="cb-row" data-nar="alltid"><label id="cdeLagerEt">Lager</label><div class="cb-ctl"><select id="cdeLayer" title="Byt lager på det markerade – eller välj vilket lager nya linjer ritas på">${cdeLayerOpts("")}</select></div></div>
      </div></section>
      <section class="cb-card grow" data-card="layers"><header>Lager<span class="cb-sub" id="cdeLyN"></span></header><div class="cb-body">
        <input type="text" id="cdeLyQ" class="cb-search" placeholder="Sök lager…">
        <div class="cb-lyt"><button type="button" id="cdeLyNew" title="Nytt lager (blir aktivt)">+ Lager</button><button type="button" id="cdeLyAll" title="Tänd alla lager">Tänd alla</button><button type="button" id="cdeLyIso" title="Isolera: släck alla lager utom det markerades (eller det aktiva)">Bara valt</button><button type="button" id="cdeLyAz" title="Sortera lagren i bokstavsordning">A–Ö</button><button type="button" id="cdeLyUnl" title="Lås upp alla lager">Lås upp</button></div>
        <div class="cb-lyh"><span title="Tänd/släck">👁</span><span title="Lås">🔒</span><span title="Färg">■</span><span class="n">Lager</span><span>Antal</span></div>
        <div id="cdeLayers" class="cb-lylist"></div>
        <div class="cb-hint">Klicka på det lager du vill rita på. Dubbelklicka för att markera allt på lagret, högerklicka för mer.</div>
      </div></section>
    </div>`;
  document.body.appendChild(b); cde.bar = b; cde.locked = cde.locked || new Set(); cde.lyQ = "";
  { let st = {}; try { st = JSON.parse(localStorage.getItem("cde-cards") || "{}"); } catch (e) { /* */ }
    b.querySelectorAll(".cb-card").forEach(c => { if (st[c.dataset.card]) c.classList.add("closed"); c.querySelector("header").onclick = ev => { if (ev.target.closest("input,select,button")) return; c.classList.toggle("closed"); st[c.dataset.card] = c.classList.contains("closed"); try { localStorage.setItem("cde-cards", JSON.stringify(st)); } catch (e) { /* */ } }; }); }
  const q = s => b.querySelector(s), num = s => { const v = parseFloat(String(q(s).value).replace(",", ".")); return isFinite(v) ? v : null; };
  b.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter" && e.target.tagName === "INPUT") { const t = e.target.id; if (t === "cdeLen") q("#cdeLenGo").click(); else if (t === "cdeGrow") q("#cdeGrowGo").click(); else if (t === "cdeRot") q("#cdeRotGo").click(); else if (t === "cdeDx" || t === "cdeDy") q("#cdeMove").click(); else if (t !== "cdeLyQ") e.target.blur(); } });
  q("#cdeTxS").onchange = e => { const t = cdeSelTexts()[0], v = e.target.value.trim(); if (t && v && v !== t.s) cdeOpLage("ändrad text", [t], () => { t.s = v; }); };
  q("#cdeTxH").onchange = () => { const L = cdeSelTexts(), v = num("#cdeTxH"); if (!L.length || !(v > 0)) return; cde.txtH = v; cdeOpLage("ändrad texthöjd", L, () => L.forEach(t => { t.h = v; })); };
  q("#cdeAnc").onchange = e => { cde.anchor = e.target.value; };
  q("#cdeLenGo").onclick = () => { const v = num("#cdeLen"); if (v == null || v <= 0) { setSaveStatus("⚠ Skriv en längd i meter."); return; } cdeDoLen(v); };
  q("#cdeGrowGo").onclick = () => { const v = num("#cdeGrow"); if (v == null || v === 0) { setSaveStatus("⚠ Skriv hur många meter (minus = korta)."); return; } cdeDoGrow(v); };
  q("#cdeMove").onclick = () => { const dx = num("#cdeDx") || 0, dy = num("#cdeDy") || 0; if (dx || dy) cdeDoMove(dx, dy); };
  q("#cdeRotGo").onclick = () => { const v = num("#cdeRot"); if (v) cdeDoRotate(v); };
  q("#cdeLayer").onchange = async ev => { let v = ev.target.value; if (v === "__new") { v = await cdeNewLayer(); if (!v) { ev.target.value = cde.curLayer || ""; return; } ev.target.innerHTML = cdeLayerOpts(v); }
    cdeDoLayer(v); cde.curLayer = v; cdeBarSync(); };
  q("#cdeCopy").onclick = () => cdeDoCopy(num("#cdeDx") || 0, num("#cdeDy") || 0);
  q("#cdeDl").onclick = () => cdeDownload();
  b.querySelectorAll("[data-tool]").forEach(btn => { const k = btn.dataset.tool; if (k === "del" || k === "undo" || k === "redo") return; if (k === "join" || k === "explode") { btn.onclick = k === "join" ? cdeForena : cdeDelaUpp; return; } btn.onclick = () => cdeSetTool(k); });
  q("#cdeDel").onclick = cdeDoDelete; q("#cdeUndo").onclick = cdeUndo; q("#cdeRedo").onclick = cdeRedo;
  q("#cdeSaveOver").onclick = async () => { const bt = q("#cdeSaveOver"); bt.disabled = true; try { await cdeSaveOver(); } catch (e) { alert("Kunde inte spara: " + e.message); } const b2 = document.getElementById("cdeSaveOver"); if (b2) b2.disabled = false; };
  { const r = cde.rec, d3 = r.stats && (r.stats.has3d || r.stats.faces), bo = q("#cdeSaveOver"); if (d3) { bo.disabled = true; bo.title = "Ritningen har höjder/ytor (3D) som den 2D-redigeraren inte kan spara – använd Som ny DXF."; } }
  q("#cdeSave").onclick = async () => { const bt = q("#cdeSave"); bt.disabled = true; try { await cdeSave(); } catch (e) { alert("Kunde inte spara: " + e.message); } if (bt.isConnected) bt.disabled = false; };
  q("#cdeEnd").onclick = () => cdeEnd();
  cdeLayersBind(b);
  cdeBarSync();
}

/* ---- Lagerhanteraren ---- */
async function cdeNewLayer() {
  const nm = await uiPrompt("Namn på det nya lagret", ""); if (!nm || !nm.trim()) return null; const v = nm.trim();
  if (!cdeLayerNames().includes(v)) { cde.newLayers.set(v, "#e11d48"); cde.ver++; }
  cde.curLayer = v; return v;
}
function cdeLayerCounts() {
  const k = cde.ver + "|" + cde.ents.length + "|" + cde.texts.length; if (cde.lyCnt && cde.lyCnt.k === k) return cde.lyCnt.m;
  const m = new Map(); cde.ents.forEach(e => { if (!e.del) m.set(e.layer, (m.get(e.layer) || 0) + 1); }); cde.texts.forEach(t => { if (!t.del) m.set(t.layer, (m.get(t.layer) || 0) + 1); });
  cde.lyCnt = { k, m }; return m;
}
const cdeLayerKey = name => `cadl:${cde.rec.id}:${name}`;
function cdeLayersSync(force) {
  const host = cde.bar && cde.bar.querySelector("#cdeLayers"); if (!host) return;
  const selLayers = new Set(cdeSelAll().map(x => x.layer)), q = (cde.lyQ || "").toLowerCase(), names = cdeLayerNames();
  const sig = [cde.ver, cdeLaySig(), cde.curLayer, [...cde.locked].join(","), [...selLayers].join(","), q, names.length].join("|");
  if (!force && cde.lySig === sig) return; cde.lySig = sig;
  const cnt = cdeLayerCounts(), esc = escHtml, list = names.filter(n => !q || n.toLowerCase().includes(q)); if (cde.lyAz) list.sort((a, b) => a.localeCompare(b, "sv", { numeric: true }));
  const ik = (n, tk) => (document.body.classList.contains("n2") && typeof l3nyIkon === "function" && l3nyIkon(n)) || tk;
  const top = host.scrollTop;
  host.innerHTML = list.map(n => {
    const on = cde.layerOn(n), lock = cde.locked.has(n), col = cdeLayerColor(n, (cde.rec.layers.find(l => l.name === n) || {}).color), isNew = cde.newLayers.has(n), hex = /^#[0-9a-f]{6}$/i.test(col) ? col : "#888888";
    return `<div class="cb-ly${n === cde.curLayer ? " cur" : ""}${selLayers.has(n) ? " hi" : ""}${on ? "" : " off"}${lock ? " lock" : ""}" data-ly="${esc(n)}" title="${esc(n)}${n === cde.curLayer ? " (aktivt lager)" : ""}">`
      + `<button type="button" data-lyk="eye" class="cb-ic" title="${isNew ? "Nya lager är alltid tända tills filen sparas" : on ? "Släck lagret" : "Tänd lagret"}"${isNew ? " disabled" : ""}>${on ? ik("eye", "👁") : ik("eyeoff", "⊘")}</button>`
      + `<button type="button" data-lyk="lock" class="cb-ic" title="${lock ? "Lås upp (går att markera igen)" : "Lås lagret (går inte att markera eller ändra)"}">${lock ? ik("lock", "🔒") : ik("unlock", "🔓")}</button>`
      + `<input type="color" data-lyk="col" value="${hex}" title="Lagerfärg">`
      + `<span class="n">${esc(n)}${isNew ? " <i>nytt</i>" : ""}</span><span class="c">${cnt.get(n) || 0}</span></div>`;
  }).join("") || `<div class="cb-hint">Inga lager matchar.</div>`;
  host.scrollTop = top;
  const N = cde.bar.querySelector("#cdeLyN"); if (N) N.textContent = `${names.filter(n => cde.layerOn(n)).length}/${names.length}`;
}
function cdeLayersBind(b) {
  const host = b.querySelector("#cdeLayers"), nameOf = el => { const r = el.closest("[data-ly]"); return r ? r.dataset.ly : null; };
  host.addEventListener("click", e => {
    const n = nameOf(e.target); if (n == null) return; const k = e.target.closest("[data-lyk]");
    if (k && k.dataset.lyk === "eye") { if (!cde.newLayers.has(n)) { setLayersVisible([cdeLayerKey(n)], !cde.layerOn(n)); cde.sel = new Set([...cde.sel].filter(id => { const x = cdeById().get(id); return !x || x.layer !== n || cde.layerOn(n); })); cdeRefresh(); } return; }
    if (k && k.dataset.lyk === "lock") { if (cde.locked.has(n)) cde.locked.delete(n); else { cde.locked.add(n); cde.sel = new Set([...cde.sel].filter(id => { const x = cdeById().get(id); return !x || x.layer !== n; })); } cde.ver++; cdeRefresh(); return; }
    if (k) return;                                                      // färgrutan hanteras av input/change
    cde.curLayer = n; cdeBarSync(); setSaveStatus(`Aktivt lager: ${n} – nya linjer ritas här.`);
  });
  host.addEventListener("dblclick", e => {
    const n = nameOf(e.target); if (n == null || e.target.closest("[data-lyk]")) return;
    const ids = cde.ents.filter(x => !x.del && x.layer === n && cde.layerOn(n) && !cde.locked.has(n)).map(x => x.id).concat(cde.texts.filter(x => !x.del && x.layer === n && cde.layerOn(n) && !cde.locked.has(n)).map(x => x.id));
    cde.sel = new Set(ids); cdeRefresh(); setSaveStatus(`${ids.length} objekt markerade på lagret ${n}.`);
  });
  host.addEventListener("input", e => { const c = e.target.closest('[data-lyk="col"]'), n = c && nameOf(c); if (!n) return; if (cde.newLayers.has(n)) { cde.newLayers.set(n, c.value); cde.ver++; } else cadColorPreview = { k: cadColorKey(n), c: c.value }; cde.lySig = null; cdeSoon(); });
  host.addEventListener("change", async e => { const c = e.target.closest('[data-lyk="col"]'), n = c && nameOf(c); if (!n) return; if (cde.newLayers.has(n)) { cde.newLayers.set(n, c.value); cde.ver++; cdeRefresh(); return; } await setCadColor(n, c.value); cde.lySig = null; cdeRefresh(); });
  const q = s => b.querySelector(s);
  q("#cdeLyQ").oninput = e => { cde.lyQ = e.target.value; cdeLayersSync(true); };
  q("#cdeLyNew").onclick = async () => { const v = await cdeNewLayer(); if (v) { cdeRefresh(); setSaveStatus(`Nytt lager ${v} är aktivt – nya linjer ritas här. Spara som ny DXF tar med det.`); } };
  q("#cdeLyAll").onclick = () => { const keys = cde.rec.layers.map(l => cdeLayerKey(l.name)); setLayersVisible(keys, true); cdeRefresh(); setSaveStatus("Alla lager är tända."); };
  q("#cdeLyAz").onclick = () => { cde.lyAz = !cde.lyAz; q("#cdeLyAz").classList.toggle("on", cde.lyAz); cdeLayersSync(true); };
  q("#cdeLyUnl").onclick = () => { cde.locked.clear(); cde.ver++; cdeRefresh(); setSaveStatus("Alla lager är upplåsta."); };
  q("#cdeLyIso").onclick = () => {
    const sel = cdeSelAll(), keep = new Set(sel.length ? sel.map(x => x.layer) : (cde.curLayer ? [cde.curLayer] : [])); if (!keep.size) { setSaveStatus("Markera något (eller välj ett aktivt lager) att isolera."); return; }
    const on = [], off = []; cde.rec.layers.forEach(l => (keep.has(l.name) ? on : off).push(cdeLayerKey(l.name))); setLayersVisible(on, true); setLayersVisible(off, false); cdeRefresh(); setSaveStatus(`Isolerat: bara ${[...keep].join(", ")} är tänt. Tänd alla tar tillbaka resten.`);
  };
}

function cdeBarSync() {
  const b = cde.bar; if (!b) return;
  { const st = b.querySelector("#cdeState"); if (st) { st.textContent = cde.dirty ? "Osparade ändringar" : "Inga ändringar"; st.classList.toggle("dirty", !!cde.dirty); st.title = cde.dirty ? "Du har ändringar som inte är sparade – Spara som ny DXF eller ladda ner. Originalet ändras aldrig." : "Inga ändringar gjorda ännu."; } }
  const LA = cdeSelAll(), L = cdeSelEnts(), info = b.querySelector("#cdeInfo");
  info.textContent = LA.length && LA.length !== L.length ? `${L.length ? L.length + " linjer och " : ""}${LA.length - L.length} ${LA.length - L.length === 1 ? "text" : "texter"} markerade${LA.length === 1 ? " · " + LA[0].s.split("\n")[0].slice(0, 30) + " · " + LA[0].layer : ""}` : !L.length ? `${cdeEnts().length} linjer – tryck på en linje eller dra en ruta` : L.length === 1 ? `1 linje · ${cdeFmt(cdeLen(L[0].pts))} m · ${L[0].pts.length} punkter · ${L[0].layer}` : `${L.length} linjer · totalt ${cdeFmt(L.reduce((a, e) => a + cdeLen(e.pts), 0))} m`;
  const len = b.querySelector("#cdeLen"); if (document.activeElement !== len) len.value = L.length === 1 ? cdeFmt(cdeLen(L[0].pts)) : "";
  len.disabled = L.length !== 1;
  [...document.querySelectorAll("#cdeMove,#cdeRotGo,#cdeDel,#cdeCopy,#cdeMirror")].forEach(x => { x.disabled = !LA.length; }); [...b.querySelectorAll("#cdeLenGo,#cdeGrowGo")].forEach(x => { x.disabled = !L.length; }); b.querySelector("#cdeLenGo").disabled = L.length !== 1;
  document.querySelectorAll("#cdeBar [data-tool], #cdeVerk [data-tool]").forEach(btn => { const k = btn.dataset.tool; btn.classList.toggle("on", k === "sel" ? !cde.tool : cde.tool === k); });
  const vp = document.getElementById("viewport"); if (vp) vp.style.cursor = cde.tool ? "crosshair" : "";
  const ls2 = b.querySelector("#cdeLayer"); if (ls2 && document.activeElement !== ls2) { const want = LA.length && LA.every(x => x.layer === LA[0].layer) ? LA[0].layer : (LA.length ? "" : (cde.curLayer || "")); const html = cdeLayerOpts(want); if (ls2.innerHTML !== html) ls2.innerHTML = html; ls2.value = want || ls2.value; if (!want) ls2.selectedIndex = -1; }
  document.getElementById("cdeUndo").disabled = !cde.undo.length; document.getElementById("cdeRedo").disabled = !cde.redo.length;
  cdeLayersSync();
}

/* Kommandoraden i panelen (som i AutoCAD): senaste hjälptexten/statusmeddelandet från redigeringen visas överst i panelen, inte bara längst ned till vänster. */
window.addEventListener("load", () => {
  if (typeof setSaveStatus !== "function" || setSaveStatus.__cde) return;
  const o = setSaveStatus; setSaveStatus = function (t) { const r = o.apply(this, arguments); try { if (typeof cde !== "undefined" && cde.rec && cde.bar) { const p = cde.bar.querySelector("#cdePrompt"); if (p && t) p.textContent = String(t).replace(/^[✎▭◯⇉⇋✂⇥]\s*/, ""); } } catch (e) { /* */ } return r; };
  setSaveStatus.__cde = true;
});
