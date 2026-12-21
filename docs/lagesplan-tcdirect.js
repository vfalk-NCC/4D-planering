/* Lägesplanen/3D-editorn direkt mot Trimble Connect med egen inloggning (Victor 2026-12-21: "Kan du bygga in så att jag
   alltid kan hämta modeller från TC också här via min inlogg?").

   Förut gick allt i Trimble Connect via 4D-planering (bryggan, askOpener). När bryggan saknas men man är inloggad med
   Trimble ID (tc-login.js) och har valt projekt (Grupper › Organizer eller Lager › 3D-modeller) svarar den här filen
   själv på läsningen: mapparna (tcFolder), filerna (tcFile, även en viss version och punktmoln som Blob) och
   versionerna (tcVersions). Samma svar som 4D-planering ger, så Bläddra i Trimble Connect, modellerna som läses om vid
   start, punktmoln och versionsjämförelsen fungerar som vanligt. Det som kräver visaren i TC (tända modeller, TC-vyer)
   och att spara till TC går fortfarande bara via 4D-planering. */

const TCD_TYPES = new Set(["tcFolder", "tcFile", "tcVersions"]);
const tcdOn = () => typeof l3tcDirect === "function" && l3tcDirect();
/* Trimble Connect finns att läsa här: via 4D-planering eller med egen inloggning. */
const tcHere = () => (typeof bridgeOk === "function" && bridgeOk()) || tcdOn();
const tcd = { base: null, baseFor: "" };
async function tcdCtx() {
  const p = l3tcProj(); if (!p) throw new Error("Välj Trimble Connect-projektet först.");
  const token = await tclAccess();
  if (tcd.baseFor !== p.id + "|" + (p.location || "")) {
    const byLocation = { europe: "https://app21.connect.trimble.com/tc/api/2.0", asia: "https://app31.connect.trimble.com/tc/api/2.0", australia: "https://app32.connect.trimble.com/tc/api/2.0" };
    let base = null;
    try {
      const res = await fetch("https://app.connect.trimble.com/tc/api/2.0/regions", { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) { const loc = String(p.location || "").toLowerCase(), hit = ((await res.json()) || []).find(r => String(r.location || r.region || "").toLowerCase() === loc); const uri = hit && (hit["tc-api"] || hit.tcApi || hit.serviceUri || (hit.origin ? `https://${hit.origin}/tc/api/2.0` : "")); if (uri) base = uri.replace(/\/$/, ""); }
    } catch (e) { /* kända adresser */ }
    tcd.base = base || byLocation[String(p.location || "").toLowerCase()] || "https://app.connect.trimble.com/tc/api/2.0"; tcd.baseFor = p.id + "|" + (p.location || "");
  }
  return { token, base: tcd.base, project: p, H: { Authorization: `Bearer ${token}` } };
}
const tcdJson = async (res, what) => { if (!res.ok) throw new Error(`${what} misslyckades (${res.status}).`); return res.json(); };
async function tcdFolder(folderId) {
  const c = await tcdCtx();
  let id = folderId;
  if (!id) { const proj = await tcdJson(await fetch(`${c.base}/projects/${encodeURIComponent(c.project.id)}`, { headers: c.H }), "Läsa projektet"); id = proj.rootId || proj.rootFolderId; if (proj.name && !c.project.name) c.project.name = proj.name; }
  const list = await tcdJson(await fetch(`${c.base}/folders/${encodeURIComponent(id)}/items`, { headers: c.H }), "Läsa mappen");
  const items = (list || []).map(x => ({ id: x.id, name: x.name || "", type: String(x.type || "").toUpperCase() === "FOLDER" ? "folder" : "file",
    size: Number(x.size || x.filesize || 0) || 0, modified: x.modifiedOn || x.modified || x.createdOn || null, versionId: x.versionId || null }));
  items.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name, "sv", { numeric: true }) : a.type === "folder" ? -1 : 1));
  return { folderId: id, projectName: c.project.name || "", items };
}
async function tcdFile(x, onProgress) {
  if (!x.fileId) throw new Error("Ingen fil vald.");
  const c = await tcdCtx(), spec = { fileId: x.fileId, token: c.token, base: c.base, ...(x.versionId ? { versionId: x.versionId, expectBytes: Number(x.expectBytes) || 0 } : {}) };
  const prog = onProgress ? (f, got, tot) => onProgress(f, got, tot) : null;
  if (x.blob && !/\.ifczip$/i.test(x.name || "")) return { blob: await ifcSubsetDownload(spec, prog, true) };
  const bytes = await ifcSubsetDownload(spec, prog);
  const out = /\.ifczip$/i.test(x.name || "") ? await ifcSubsetUnzip(bytes) : bytes;
  return { bytes: out.byteOffset === 0 && out.byteLength === out.buffer.byteLength ? out.buffer : out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) };
}
async function tcdVersions(fileId) {   // samma tolkning som tcFileVersions i 4D-planering (app.js)
  if (!fileId) throw new Error("Ingen fil vald.");
  const c = await tcdCtx();
  const raw = await tcdJson(await fetch(`${c.base}/files/${encodeURIComponent(fileId)}/versions`, { headers: c.H }), "Läsa versionerna");
  const list = Array.isArray(raw) ? raw : (raw && (raw.versions || raw.items || raw.data)) || [];
  const who = u => u ? ([u.firstName, u.lastName].filter(Boolean).join(" ") || u.email || u.name || "") : "";
  const out = list.map((v, i) => ({ versionId: String(v.versionId || v.id || ""), no: Number(v.version || v.versionNumber || v.number) || 0, name: v.name || "", size: Number(v.size || v.filesize || 0) || 0,
    modified: v.modifiedOn || v.createdOn || v.modified || null, by: who(v.modifiedBy || v.createdBy || v.user), comment: v.description || v.comment || "", idx: i })).filter(v => v.versionId);
  out.sort((a, b) => (a.modified && b.modified ? String(a.modified).localeCompare(String(b.modified)) : (a.no || a.idx) - (b.no || b.idx)));
  out.forEach((v, i) => { if (!v.no) v.no = i + 1; });
  return { fileId, versions: out, keys: list[0] ? Object.keys(list[0]) : [] };
}
/* askOpener: utan 4D-planering svarar den egna inloggningen på läsningen ovan. */
if (typeof askOpener === "function") {
  const viaBridge = askOpener;
  askOpener = function (type, extra = {}, timeoutMs = 10000, onProgress = null) {
    const lokal = type === "tcFile" && String((extra && extra.fileId) || "").startsWith("lokal-");
    if (!lokal && TCD_TYPES.has(type) && !(typeof bridgeWin === "function" && bridgeWin() && !window.STANDALONE) && tcdOn()) {
      return type === "tcFolder" ? tcdFolder(extra.folderId || null) : type === "tcVersions" ? tcdVersions(extra.fileId) : tcdFile(extra, onProgress);
    }
    return viaBridge(type, extra, timeoutMs, onProgress);
  };
}
