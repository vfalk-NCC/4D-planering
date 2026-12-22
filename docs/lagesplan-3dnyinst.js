/* Inställningar för 3D-modeller, punktmoln och bakgrundskarta i högermenyn (nya utseendet).
   Panelen styr de vanliga reglagen i Lager (de ligger kvar dolda där), så alla funktioner är desamma. Avsnitt i den ordning man behöver dem, en förklaring per val,
   beroende val syns bara när de gör något, och det man sällan rör ligger under Avancerat. Ett reglage som saknas i listan nedan hamnar automatiskt under Avancerat.
   Rad: [id, namn, förklaring, id på växeln som måste vara på]. Prefix l3in. */
const L3IN = {
  mdlset: { t: "3D-modeller", ic: "box", av: [
    ["Utseende", [["v3MdlOp", "Täckning", "Lägre värde gör byggnaden genomskinlig."], ["v3MdlGray", "Allt i grått", "Bra när punktmoln, karta eller färgade objekt ska synas tydligt."], ["v3PerfTex", "Texturer", "Visar material som bilder i stället för bara färg."], ["v3MdlEdges", "Kanter", "Ritar linjer längs konturerna. Passar mindre modeller."], ["v3MdlAng", "Kantvinkel", "Lägre värde ger fler linjer.", "v3MdlEdges"], ["v3MdlCol", "Kantfärg", "", "v3MdlEdges"]]],
    ["När du rör dig i modellen", [["v3PerfLod", "Göm små objekt", "Ger mjukare rörelse. Allt syns igen när du stannar."], ["v3PerfFull", "Alltid full skärpa", "Kan bli segt i stora modeller."], ["v3PerfAA", "Mjuka kanter", "Gäller nästa gång 3D-vyn öppnas."]]],
    ["Vad som läses in", [["v3LayDetails", "Installationer och detaljer", "Rör, kanaler, el, inredning och fästdon. Av ger snabbare inläsning."], ["v3LayRebar", "Armering", "Tungt. Stora modeller kan bli mycket långsamma."], ["v3LayVoids", "Hål för fönster och dörrar", "Långsammare. Gäller modeller du läser in efter ändringen."]]],
    ["Avancerat", [["v3Reset3d", "Töm sparade modellkopior", "Modellerna läses in på nytt. Inställningar och inloggning ändras inte."], ["v3MdlReset", "Återställ utseendet", "Täckning, grått och kanter blir som från början."]], 1]] },
  pcset: { t: "Punktmoln", ic: "layers", av: [
    ["Färg", [["v3PcMode", "Färga efter", ""], ["v3PcColor", "Färg", ""], ["v3PcBright", "Ljusstyrka", ""], ["v3PcOpacity", "Täckning", "Lägre värde gör molnet genomskinligt."]]],
    ["Höjdfärger", [["v3PcZRamp", "Färgskala", ""], ["v3PcZStep", "Indelning", "Jämn övergång eller ett färgband per höjdsteg."], ["v3PcZCust", "Egna nivåer", "Höjder där färgen byter, med mellanslag mellan. Ett enda tal ger jämna steg."], ["v3PcZCustGo", "Använd egna nivåer", ""], ["v3PcZFrom", "Från höjd", "Tomt fält betyder hela molnet."], ["v3PcZTo", "Till höjd", ""], ["v3PcZLab", "Skriv ut höjder", "Plushöjden visas i varje färgband."], ["v3PcZ0", "Nollnivå", "Visar höjd över en egen nivå, till exempel färdigt golv."], ["v3PcZpick", "Välj nollnivå i modellen", ""]]],
    ["Punkter", [["v3PcSize", "Punktstorlek", ""], ["v3PcRound", "Runda punkter", ""], ["v3PcAtten", "Väx när du zoomar in", "Av ger lika stora punkter på skärmen hela tiden."], ["v3PcEdlOn", "Djupskuggning", "Mörkar punkter bakom andra så att former syns."], ["v3PcEdl", "Skuggans styrka", "", "v3PcEdlOn"]]],
    ["Höjdfilter", [["v3PcZlo", "Visa från", "Göm till exempel marken."], ["v3PcZhi", "Visa till", "Göm till exempel taket."]]],
    ["Jämför och räkna volym", [["v3DfA", "Moln", ""], ["v3DfRef", "Jämför med", "Ett annat moln, en modell eller en 3D-ritning."], ["v3DfCell", "Rutstorlek", "Mindre rutor ger mer detalj men tar längre tid."], ["v3DfTol", "Tolerans", "Mindre skillnader än så visas i grått."], ["v3DfRun", "Visa skillnaden", "Blått ligger lägre (schakt), rött ligger högre (fyllning)."], ["v3DfOff", "Stäng av jämförelsen", ""], ["v3DfVol", "Mät volym…", ""]], 1],
    ["Avancerat", [["v3PcLod", "Färre punkter när du rör dig", "Ger mjukare rörelse. Hela molnet syns när du stannar."], ["v3PcSync", "Samma inställning för alla moln", "Tar bort egna inställningar på enskilda moln."], ["v3PcReset", "Återställ utseendet", ""]], 1]] },
  mapset: { t: "Bakgrundskarta", ic: "map", av: [
    ["Karta", [["v3MapSrc", "Källa", ""], ["v3MapUrl", "Adress", "Kartans adress med {z}, {x} och {y}."], ["v3MapR", "Område runt platsen", ""], ["v3MapDet", "Detaljnivå", "Högre nivå hämtar fler kartbilder och blir tyngre."], ["v3MapOp", "Täckning", ""]]],
    ["Höjd", [["v3MapTerr", "Följ markens höjd", "Grova höjddata, ungefär 10–30 m mellan punkterna."], ["v3MapEx", "Förstärk höjder", "", "v3MapTerr"], ["v3MapDz", "Flytta i höjdled", "Meter."], ["v3MapFit", "Passa mot arbetsytan", "Lägger marken vid arbetsytans nollnivå."]]],
    ["Avancerat", [["v3MapZone", "Koordinatsystem", ""]], 1]] }
};
const l3in = { oppen: "", stangda: new Map(), t: 0 };
const l3inMeny = k => document.querySelector(`#view3d > [data-ldd-m="${k}"], #v3PalLayers [data-ldd-m="${k}"]`);
const l3inEl = id => { const m = l3inMeny(l3in.oppen); return m && m.querySelector("#" + id); };
const l3inTyp = e => (e.tagName === "BUTTON" ? "knapp" : e.tagName === "SELECT" ? "lista" : { checkbox: "vaxel", range: "reglage", color: "farg" }[e.type] || "falt");
/* Dold i originalet (t.ex. höjdfärger när molnet inte färgas efter höjd) = dold här också. */
const l3inDold = (e, beror) => { const d = e.closest(".hidden:not(.v3-ldd-m)"); if (d) return true; const b = beror && l3inEl(beror); return !!(b && !b.checked); };
function l3inRad([id, namn, hjalp, beror], e) {
  const E = escHtml, t = l3inTyp(e), h = hjalp ? `<small>${E(hjalp)}</small>` : "", d = `data-in="${id}" ${beror ? `data-inb="${beror}"` : ""}`;
  if (t === "knapp") return `<div class="v3-in-rad knapp" ${d}><button type="button" data-inc>${E(namn)}</button>${h}</div>`;
  const c = t === "vaxel" ? '<span class="v3-lay-sw"><input type="checkbox" role="switch" data-inc><i></i></span>' : t === "lista" ? "<select data-inc></select>" : t === "reglage" ? `<output></output><input type="range" data-inc min="${e.min}" max="${e.max}" step="${e.step}">` : t === "farg" ? '<input type="color" data-inc>' : `<input type="${e.type}" data-inc step="${e.step || ""}" placeholder="${E(e.placeholder || "")}">`;
  return `<label class="v3-in-rad ${t}" ${d}><span>${E(namn)}</span>${c}${h}</label>`;
}
function l3inUt(e) {   // reglagets värde: originalets egen text; höjdfiltret har en gemensam text "från–till"
  const o = e.closest(".v3-pcs-r") && e.closest(".v3-pcs-r").querySelector("output"); if (!o) return e.value; const t = o.textContent.trim(); if (!/^v3PcZ(lo|hi)$/.test(e.id)) return t; const d = t.replace(/\s*m$/, "").split("–"); return (d[e.id === "v3PcZlo" ? 0 : 1] || e.value) + " m";
}
function l3inSynk() {
  const p = document.getElementById("v3NyInst"); if (!p || !l3in.oppen) return;
  p.querySelectorAll("[data-in]").forEach(r => {
    const e = l3inEl(r.dataset.in); r.hidden = !e || l3inDold(e, r.dataset.inb); if (!e) return; const c = r.querySelector("[data-inc]"); if (c.tagName === "BUTTON") { c.disabled = e.disabled; return; }
    if (c.tagName === "SELECT" && c.innerHTML !== e.innerHTML) c.innerHTML = e.innerHTML;
    if (c.type === "checkbox") c.checked = e.checked; else if (document.activeElement !== c || c.type === "range" || c.tagName === "SELECT") c.value = e.value; const o = r.querySelector("output"); if (o) o.textContent = l3inUt(e);
  });
  p.querySelectorAll("details").forEach(d => { d.hidden = ![...d.querySelectorAll("[data-in]")].some(r => !r.hidden); });
}
function l3inStang() {
  const p = document.getElementById("v3NyInst"); if (p) p.classList.add("hidden"); l3in.oppen = ""; l3inKnappar(); if (typeof l3dkPlace === "function") l3dkPlace();
}
const l3inKnappar = () => document.querySelectorAll("[data-ldd]").forEach(b => { if (!L3IN[b.dataset.ldd]) return; const pa = b.dataset.ldd === l3in.oppen; b.setAttribute("aria-expanded", String(pa)); b.classList.toggle("on", pa); });
function l3inOppna(k) {
  if (l3in.oppen === k) return l3inStang(); const cv = document.getElementById("v3Canvas"), m = l3inMeny(k), D = L3IN[k]; if (!cv || !m || !D) return;
  if (typeof l3k !== "undefined" && l3k.open && typeof l3kClose === "function") l3kClose();
  l3in.oppen = k; let p = document.getElementById("v3NyInst"); if (!p) { p = document.createElement("div"); p.id = "v3NyInst"; p.className = "v3-vp v3-vp-inst"; cv.appendChild(p); }
  const med = new Set(D.av.flatMap(a => a[1].map(r => r[0]))), ovr = [...m.querySelectorAll("input[id], select[id], button[id]")].filter(e => !med.has(e.id)).map(e => { const l = e.closest("label"), s = l && l.querySelector("span"); return [e.id, ((s || e).textContent || "").trim() || e.title || e.id, e.title || (l && l.title) || ""]; });
  const av = D.av.map(([t, r, st]) => [t, t === "Avancerat" ? [...ovr, ...r] : r, st]);
  p.innerHTML = `<div class="v3-in-h">${(typeof uiIcon === "function" && uiIcon(D.ic)) || ""}<b>${D.t}</b><button type="button" class="v3-x" title="Stäng" aria-label="Stäng">${(typeof uiIcon === "function" && uiIcon("x")) || "✕"}</button></div>` + av.map(([t, r, st]) => { const nk = k + "|" + t, op = l3in.stangda.has(nk) ? l3in.stangda.get(nk) : !st; return `<details class="v3-ps" data-inav="${escHtml(nk)}" ${op ? "open" : ""}><summary><span>${t}</span></summary><div class="v3-in-b">${r.map(x => { const e = m.querySelector("#" + x[0]); return e ? l3inRad(x, e) : ""; }).join("")}</div></details>`; }).join("");
  p.querySelector(".v3-x").onclick = l3inStang; p.querySelectorAll("details").forEach(d => { d.addEventListener("toggle", () => l3in.stangda.set(d.dataset.inav, d.open)); });
  p.querySelectorAll("[data-inc]").forEach(c => {
    const id = c.closest("[data-in]").dataset.in, efter = () => { clearTimeout(l3in.t); l3in.t = setTimeout(l3inSynk, 60); };
    if (c.tagName === "BUTTON") { c.onclick = () => { const e = l3inEl(id); if (e) e.click(); if (/Reset$/.test(id)) l3LayersRender(); efter(); setTimeout(l3inSynk, 400); }; return; }
    const till = ev => { const e = l3inEl(id); if (!e) return; if (c.type === "checkbox") e.checked = c.checked; else e.value = c.value; e.dispatchEvent(new Event(ev, { bubbles: true })); const o = c.closest("[data-in]").querySelector("output"), e2 = l3inEl(id); if (o && e2) o.textContent = l3inUt(e2); efter(); };
    c.addEventListener("input", () => till("input")); c.addEventListener("change", () => till("change"));
  });
  p.classList.remove("hidden"); l3inSynk(); l3inKnappar(); if (typeof l3dkPlace === "function") l3dkPlace(); const b = document.querySelector("#v3Dock .v3-dock-body"); if (b) b.scrollTop = 0;
}
window.addEventListener("load", () => {
  // Kugghjulen i Lager öppnar högermenyn i stället för ett fönster ovanpå listan.
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-ldd]"); if (!b || !L3IN[b.dataset.ldd] || !l3ny.on || innerWidth <= 700) return; e.preventDefault(); e.stopImmediatePropagation(); l3inOppna(b.dataset.ldd); }, true);
  l3nlOm("l3LayersRender", (f, a) => { const r = f(...a); if (l3in.oppen) { l3inKnappar(); clearTimeout(l3in.t); l3in.t = setTimeout(l3inSynk, 60); } return r; });
  // Markerar man ett objekt, eller öppnar en kommentar, är det den man vill se.
  ["l3SelectIds", "l3bsSet"].forEach(n => l3nlOm(n, (f, a) => { const r = f(...a); if (l3in.oppen && a[0] && a[0].length) l3inStang(); return r; }));
  l3nlOm("l3kOpen", (f, a) => { if (l3in.oppen) l3inStang(); return f(...a); });
  l3nlOm("l3nySet", (f, a) => { if (l3in.oppen) l3inStang(); return f(...a); });
});
