/* Kopia till hårddisken vid varje sparning i Trimble Connect (Victor 2026-12-15: "Om inte TC-export fungerar i 3d-editorn så får det exporteras
   till hårddisken. Det ska alltid skickas en kopia till hårddisken.").
   Allt som laddas upp med tcUpload eller placeUploadIfc hämtas först till datorn (Hämtade filer). Går uppladdningen sedan fel finns filen ändå kvar,
   och felmeddelandet säger det. Filer som anroparen redan har hämtat med downloadBlob (samma namn, senaste minuten) hämtas inte en gång till.
   I fristående läge gör standalone.js redan bara nedladdning, så där ändras inget. */
(() => {
  if (typeof askOpener !== "function" || window.STANDALONE) return;
  const recent = new Map();   // filnamn -> tid för senaste nedladdning
  const fresh = n => { const t = recent.get(String(n || "")); return t && Date.now() - t < 60000; };
  const save = (blob, name) => {
    recent.set(String(name || ""), Date.now());
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name || "export";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  };
  if (typeof downloadBlob === "function") { const db0 = downloadBlob; downloadBlob = window.downloadBlob = function (blob, name) { recent.set(String(name || ""), Date.now()); return db0.apply(this, arguments); }; }
  const ao0 = askOpener;
  askOpener = window.askOpener = function (type, extra, ...rest) {
    let names = [];
    try {
      if (type === "tcUpload" && extra && Array.isArray(extra.files)) {
        extra.files.forEach(f => { if (!f || fresh(f.name)) return; save(f, f.name); try { f.diskCopy = true; } catch (e) { /* */ } names.push(f.name); });
      } else if (type === "placeUploadIfc" && extra && extra.text) {
        const nm = ((String(extra.fileName || "").replace(/\.ifc(zip)?$/i, "").trim() || "Ritade objekt") + " " + new Date().toISOString().slice(0, 16).replace("T", " ").replace(":", ".") + ".ifc").replace(/[\\/:*?"<>|]/g, "-");
        const f = new File([String(extra.text)], nm, { type: "application/x-step" });
        if (extra.fmt === "ifczip") { ifcOutFile(f, { fmt: extra.fmt }).then(z => save(z, z.name)); names.push(nm.replace(/\.ifc$/, ".ifczip")); }
        else { save(f, nm); names.push(nm); }
      }
    } catch (e) { console.warn("Kopia till datorn", e); }
    const p = ao0.call(this, type, extra, ...rest);
    if (!names.length || !p || typeof p.then !== "function") return p;
    return p.catch(e => { const err = new Error(`${e && e.message ? e.message : e} – en kopia finns i Hämtade filer: ${names.join(", ")}`); err.diskCopy = names; throw err; });
  };
})();
