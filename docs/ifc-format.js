/* Filformat för IFC-exporterna i 3D-editorn: .ifc eller .ifczip (Victor 2026-12-22: "varför gör vi inte dom som ifczip? … Låt mig välja bland de två alt.").
   .ifczip är samma IFC-fil i en zip. Innehållet är identiskt, bara filen blir mindre. Nackdelen är att alla program inte läser formatet.
   Valet görs under Exportera ▾ och i exportdialogerna, och sparas i inställningen ifcFmt ("ifc" | "ifczip"). Innan man valt gäller IFC, men kommentarer med bilder och
   stora mesh-filer packas som förut (autoZip). Används av 3D-editorn (lagesplan.html) och av 4D-planering (index.html), som bygger vissa filer åt 3D-editorn. */
const IFC_FMTS = [["ifc", "IFC", "Vanlig IFC-fil. Läses av alla program."], ["ifczip", "IFCZIP", "Samma innehåll, packat till en mycket mindre fil. Fungerar i Trimble Connect och Tekla, men inte i alla program."]];
const ifcFmtChosen = () => { const v = typeof l3Prefs === "function" ? l3Prefs().ifcFmt : null; return v === "ifc" || v === "ifczip" ? v : null; };
const ifcFmt = () => ifcFmtChosen() || "ifc";
/* Till 4D-planering, som bygger eller laddar upp filen: { fmt: "ifczip" }, eller inget alls för vanlig IFC. */
const ifcFmtMsg = () => (ifcFmt() === "ifczip" ? { fmt: "ifczip" } : {});

let ifcZipLib = null;
function ifcZipLoad() {
  if (typeof fflate !== "undefined") return Promise.resolve();
  if (!ifcZipLib) ifcZipLib = new Promise((res, rej) => { const s = document.createElement("script"); s.src = "vendor/three/fflate.min.js"; s.onload = () => res(); s.onerror = () => { ifcZipLib = null; s.remove(); rej(new Error("zip-stödet kunde inte läsas in")); }; document.head.appendChild(s); });
  return ifcZipLib;
}
/* En .ifc-fil (File) packad som .ifczip. Packningen görs i en egen tråd så att stora modeller inte fryser sidan. */
async function ifcZipFile(file) {
  if (!file || !/\.ifc$/i.test(file.name)) return file;
  await ifcZipLoad();
  const u8 = new Uint8Array(await file.arrayBuffer());
  const z = await new Promise((res, rej) => fflate.zip({ [file.name]: u8 }, { level: 6 }, (e, d) => (e ? rej(e) : res(d))));
  return new File([z], file.name.replace(/\.ifc$/i, ".ifczip"), { type: "application/zip" });
}
/* Filen i valt format. opts.fmt: styr formatet utifrån (4D-planering), opts.autoZip: packas över så många bytes så länge inget format är valt.
   Går det inte att packa blir det en vanlig IFC-fil: exporten ska aldrig utebli på grund av packningen. */
async function ifcOutFile(file, opts = {}) {
  const chosen = opts.fmt || ifcFmtChosen();
  if (!(chosen ? chosen === "ifczip" : opts.autoZip && file.size > opts.autoZip)) return file;
  try { return await ifcZipFile(file); }
  catch (e) { console.warn("Kunde inte packa som .ifczip, sparar som .ifc", e); return file; }
}

/* Växeln IFC | IFCZIP: samma i menyn Exportera och i dialogerna. */
function ifcFmtSeg() {
  const d = document.createElement("div"); d.className = "ifc-fmt";
  d.innerHTML = `<span class="ifc-fmt-l">Filformat</span><div class="ifc-fmt-s" role="radiogroup" aria-label="Filformat för IFC-export">${IFC_FMTS.map(([k, t, tip]) => `<button type="button" role="radio" data-ifcfmt="${k}" title="${tip}" data-noicon>${t}</button>`).join("")}</div><em class="ifc-fmt-h"></em>`;
  const sync = () => { const v = ifcFmt(); d.querySelectorAll("[data-ifcfmt]").forEach(b => { const on = b.dataset.ifcfmt === v; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); }); d.querySelector(".ifc-fmt-h").textContent = IFC_FMTS.find(x => x[0] === v)[2]; };
  d.querySelectorAll("[data-ifcfmt]").forEach(b => { b.onclick = e => { e.preventDefault(); e.stopPropagation(); l3SetPref("ifcFmt", b.dataset.ifcfmt); sync(); }; });
  sync(); return d;
}
