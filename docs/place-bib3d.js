/* Modeller från Victors "Mitt 3D-bibliotek" (artefakten på claude.ai) rakt in i 3D-editorn, med rörliga delar (Victor 2026-12-21).
   I biblioteket: markera en modell › "Till 3D-editorn". Modellen läggs i urklipp (eller sparas som .nsv3d.json). Här: Ctrl+V i 3D-vyn,
   knappen i Importera modell, eller släpp filen i 3D-fönstret.
   – Format: { format: "nsv3d", v: 1, modeller: [{ namn, grupp, mesh: { v, parts: [{ c, t, p, i, d, s }], rig } }] }. I urklipp gzip som "NSV3D:" + base64.
   – Modellen sparas i det gemensamma biblioteket (library/models.json i 4D-data) och finns i alla projekt (Victor 2026-12-22). Kommer samma modell igen (samma namn i biblioteket) uppdateras den
     på samma id, så de som redan är placerade får den nya formen och behåller läge och ställning. */
const BIB3D_PREFIX = "NSV3D:", BIB3D_EXT = /\.nsv3d(\.json)?$/i;
const bib3d = { klistrat: 0, upptagen: false };

async function bib3dLas(buf) {
  let u = new Uint8Array(buf);
  if (u[0] === 0x1f && u[1] === 0x8b) u = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  let d; try { d = JSON.parse(new TextDecoder().decode(u)); } catch (e) { throw new Error("Modellen från 3D-biblioteket gick inte att läsa. Kopiera den igen."); }
  if (!d || d.format !== "nsv3d" || !Array.isArray(d.modeller) || !d.modeller.length) throw new Error("Det här är inte en modell från Mitt 3D-bibliotek.");
  if (d.v > 1) throw new Error("Modellen kommer från en nyare version av 3D-biblioteket. Ladda om 3D-editorn (Ctrl+F5).");
  return d.modeller.map(bib3dKolla);
}
const bib3dText = async t => { const b = atob(String(t).trim().slice(BIB3D_PREFIX.length)); return bib3dLas(Uint8Array.from(b, c => c.charCodeAt(0)).buffer); };
/* Kontrollerar geometrin och riggen innan något sparas; bbox och antal trianglar räknas här. */
function bib3dKolla(m) {
  const namn = String(m.namn || "Modell").trim().slice(0, 120), parts = ((m.mesh && m.mesh.parts) || []).filter(q => Array.isArray(q.p) && Array.isArray(q.i) && q.i.length >= 3);
  if (!parts.length) throw new Error(`"${namn}" innehåller ingen geometri.`);
  let tris = 0;
  const rena = parts.map(q => {
    const n = q.p.length / 3; tris += q.i.length / 3;
    for (let k = 0; k < q.p.length; k++) { if (!Number.isFinite(q.p[k])) throw new Error(`"${namn}" har trasig geometri.`); }
    if (q.i.some(i => !(i >= 0 && i < n))) throw new Error(`"${namn}" har trasig geometri.`);
    return { c: /^#[0-9a-f]{6}$/i.test(q.c) ? q.c : "#bfbfbf", t: Math.max(0, Math.min(0.95, Number(q.t) || 0)), ...(q.s ? { s: 1 } : {}), ...(q.d ? { d: String(q.d) } : {}), p: q.p, i: q.i };
  });
  if (tris > PM_MAX_TRIS) throw new Error(`"${namn}" har ${pmFmt(tris)} trianglar, max är ${pmFmt(PM_MAX_TRIS)}. Välj detaljnivån Lätt i 3D-biblioteket.`);
  const mesh = { v: 1, parts: rena };
  if (m.mesh.rig) {
    try { const L = riggBerakna(m.mesh.rig, {}); rena.forEach(q => L.del(q.d)); mesh.rig = m.mesh.rig; }
    catch (e) { throw new Error(`De rörliga delarna i "${namn}" är fel beskrivna: ${e.message}`); }
  }
  // lådan runt modellen gäller ställningen den kopierades i, utan delar som är dolda där
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity], start = (mesh.rig && mesh.rig.start) || null;
  placeRiggStartDelar(mesh).forEach(q => q.p.forEach((v, k) => { const j = k % 3; if (v < mn[j]) mn[j] = v; if (v > mx[j]) mx[j] = v; }));
  return { name: namn, kind: "mesh", start, source: "Mitt 3D-bibliotek", uid: "bib3d:" + namn, delad: true, grupp: m.grupp || null, tris, mesh, bbox: { min: mn.map(v => v / 1000), max: mx.map(v => v / 1000) } };
}
/* Sparar en modell i det gemensamma biblioteket (alla projekt). Finns den redan byts geometrin på samma id.
   Ligger den kvar i projektets egen lista flyttas den över till den gemensamma. */
async function bib3dSpara(pd, skala = 1) {
  placeDeladeIn(await ghReadJSON(settings.githubToken, PM_DELAD_PATH, { fresh: true }));   // kan ha lagts in från ett annat projekt
  const samma = a => a.uid === pd.uid && a.kind === "mesh";
  const old = placeAssets.find(a => samma(a) && a.delad) || [...placeDeladeBorta.values()].find(samma) || placeAssets.find(samma);
  if (!old) { const a = await pmSaveAsset(pd, skala); return { a, ny: true }; }
  const path = `${pmFilesPath(pd)}/${ghNewId()}.json`, body = JSON.stringify(pd.mesh), egen = !old.delad, var_borta = !!old.borta;
  await ghUploadBinary(settings.githubToken, path, new File([body], path.split("/").pop()), `Ny version av modellen ${old.name}`);
  const upd = { path, size: body.length, bbox: pd.bbox, tris: pd.tris, grupp: pd.grupp, start: pd.start, outline: pmOutline(pd.mesh, pd.bbox), delad: true, borta: false, updated_at: new Date().toISOString() };
  const { _meshFailed, ...post } = { ...old, ...upd };
  await ghWriteJSON(settings.githubToken, PM_DELAD_PATH, arr => ((arr || []).some(x => x.id === old.id) ? arr.map(x => (x.id === old.id ? { ...x, ...upd } : x)) : [...(arr || []), post]), `Ny version av modellen ${old.name}`);
  if (egen) await ghWriteJSON(settings.githubToken, pmAssetsPath(), arr => (arr || []).filter(x => x.id !== old.id), `${old.name} flyttad till det gemensamma biblioteket`);
  Object.assign(old, upd); placeMeshCache.set(old.id, pd.mesh);
  if (var_borta) { placeDeladeBorta.delete(old.id); placeAssets.push(old); }
  placeRedraw(); if (typeof l3 !== "undefined" && l3 && l3.placeMeshes) l3RebuildAsset(old.id);
  return { a: old, ny: var_borta };
}
/* Hela vägen i 3D-editorn: läs, spara, och låt Victor trycka där en ny modell ska stå. */
async function bib3dIn(las) {
  if (bib3d.upptagen) return; bib3d.upptagen = true;
  try {
    l3Status("Läser modellen från 3D-biblioteket…");
    const list = await las(), klara = [];
    for (const pd of list) { l3Status(`Sparar "${pd.name}" i biblioteket…`); klara.push(await bib3dSpara(pd)); }
    const nya = klara.filter(x => x.ny), upp = klara.filter(x => !x.ny), n = upp.reduce((s, x) => s + placements.filter(p => p.type === `model:${x.a.id}`).length, 0);
    if (typeof l3DlgClose === "function" && document.getElementById("v3ModelBrowser")) l3DlgClose("v3Models");
    if (nya.length === 1 && !upp.length) { if (l3.tool !== "select") l3SetTool("select"); l3.fenceId = null; l3.addType = `model:${nya[0].a.id}`; }
    l3RenderLib(); const s = document.getElementById("v3Side"); if (s && upp.length) { s.dataset.id = ""; l3RenderSide(); }
    const mapp = x => (x.a.grupp === "Kranar" ? "Kranar" : "Egna modeller");
    l3Status([
      nya.length === 1 ? `"${nya[0].a.name}" finns nu under ${mapp(nya[0])} i alla projekt.${upp.length ? "" : " Tryck där den ska stå (Esc avbryter)."}` : nya.length ? `${nya.length} modeller finns nu i 3D-biblioteket i alla projekt.` : "",
      upp.length ? `${upp.map(x => `"${x.a.name}"`).join(", ")} är uppdaterad${n ? `, även på ${n} placerade` : ""}.` : "",
    ].filter(Boolean).join(" "));
  } catch (e) { console.warn("Mitt 3D-bibliotek", e); l3Status(e.message || String(e), true); }
  finally { bib3d.upptagen = false; }
}
const bib3dFil = f => bib3dIn(async () => bib3dLas(await f.arrayBuffer()));
/* Knappen i Importera modell. Får webbläsaren inte läsa urklipp fungerar Ctrl+V ändå. */
async function bib3dKnapp() {
  let t = ""; try { t = await navigator.clipboard.readText(); } catch (e) { l3Status("Webbläsaren släpper inte fram urklippet. Tryck Ctrl+V i 3D-vyn i stället."); return; }
  if (!t.startsWith(BIB3D_PREFIX)) { l3Status("Det finns ingen modell i urklipp. Tryck \"Till 3D-editorn\" i Mitt 3D-bibliotek först.", true); return; }
  bib3dIn(() => bib3dText(t));
}
/* Ctrl+V i 3D-vyn: en modell från biblioteket hämtas in, annars klistras markeringen in som förut. */
function bib3dCtrlV(annars) { const t0 = performance.now(); setTimeout(() => { if (bib3d.klistrat < t0) annars(); }, 40); }
document.addEventListener("paste", e => {
  const t = e.clipboardData && e.clipboardData.getData("text/plain"); if (!t || !t.startsWith(BIB3D_PREFIX)) return;
  const v = document.getElementById("view3d"); if (!v || v.classList.contains("hidden")) return;
  e.preventDefault(); e.stopPropagation(); bib3d.klistrat = performance.now(); bib3dIn(() => bib3dText(t));
}, true);
