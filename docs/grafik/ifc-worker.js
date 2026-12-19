/* IFC -> materialgrupper för grafik-HTML:en (grafik.html), i en egen tråd så att sidan inte fryser.
   Varje grupp ("slot") är allt med samma IFC-klass, material och färg, sammanslaget till en geometri
   (få ritanrop = jämn bild). Koordinaterna flyttas till en lokal nollpunkt O (SWEREF ger annars darr).
   Y är uppåt (three.js), X = öster, Z = söder. UV räknas som lådprojektion i meter (texturer utan UV i IFC:n).
   In:  { bytes: ArrayBuffer, base: URL till vendor/web-ifc/, voids: bool }
   Ut:  { type: "progress", f, n } … { type: "done", O: [x,y,z] (IFC-meter, z upp), slots: [...], objs: n, ms } | { type: "error", message } */
let api = null;
async function load(base) {
  if (api) return api;
  importScripts(base + "web-ifc-api-iife.js");
  const a = new WebIFC.IfcAPI();
  a.SetWasmPath(base, true);
  await a.Init(undefined, true);
  try { a.SetLogLevel(WebIFC.LogLevel.LOG_LEVEL_OFF); } catch (e) { /* äldre version */ }
  return (api = a);
}
// Utan urtag (som ifc-worker.js): mycket snabbare, hålen syns sällan på avstånd. Kan slås på.
function dropVoids(u8) {
  const pat = "IFCRELVOIDSELEMENT", L = pat.length;
  for (let i = u8.indexOf(73); i !== -1 && i <= u8.length - L; i = u8.indexOf(73, i + 1)) {
    let k = 1; while (k < L && u8[i + k] === pat.charCodeAt(k)) k++;
    if (k === L) { u8[i + 3] = 88; i += L - 1; }
  }
}
class Grow {
  constructor(T, n = 1 << 16) { this.T = T; this.a = new T(n); this.n = 0; }
  push(v) { if (this.n === this.a.length) { const b = new this.T(this.a.length * 2); b.set(this.a); this.a = b; } this.a[this.n++] = v; }
  take() { return this.a.slice(0, this.n); }
}
self.onmessage = async ev => {
  const { bytes, base, voids = false } = ev.data;
  let id = null;
  try {
    const t0 = Date.now(), A = await load(base), W = WebIFC;
    self.postMessage({ type: "progress", f: 0.03, n: 0 });
    const u8 = new Uint8Array(bytes);
    if (!voids) dropVoids(u8);
    id = A.OpenModel(u8, { COORDINATE_TO_ORIGIN: false, CIRCLE_SEGMENTS: 16 });
    self.postMessage({ type: "progress", f: 0.08, n: 0 });
    const lineIds = t => { const out = []; try { const v = A.GetLineIDsWithType(id, t); for (let i = 0; i < v.size(); i++) out.push(v.get(i)); } catch (e) { /* finns inte */ } return out; };
    const typeName = e => { try { return A.GetNameFromTypeCode(A.GetLineType(id, e)); } catch (err) { return "IFC"; } };
    // Material per objekt: IfcRelAssociatesMaterial -> första materialets namn (lager, profiler, listor, beståndsdelar).
    const matOf = new Map(), matName = new Map();
    const resolve = (eid, depth = 0) => {
      if (eid == null || depth > 6) return "";
      if (matName.has(eid)) return matName.get(eid);
      let n = "";
      try {
        const L = A.GetLine(id, eid, false), v = x => x && (x.value !== undefined ? x.value : x);
        const first = arr => Array.isArray(arr) && arr.length ? v(arr[0]) : null;
        if (L.ForLayerSet) n = resolve(v(L.ForLayerSet), depth + 1);
        else if (L.ForProfileSet) n = resolve(v(L.ForProfileSet), depth + 1);
        else if (L.MaterialLayers) n = resolve(first(L.MaterialLayers), depth + 1);
        else if (L.MaterialProfiles) n = resolve(first(L.MaterialProfiles), depth + 1);
        else if (L.MaterialConstituents) n = resolve(first(L.MaterialConstituents), depth + 1);
        else if (L.Materials) n = resolve(first(L.Materials), depth + 1);
        else if (L.Material) n = resolve(v(L.Material), depth + 1);
        else if (L.Name) n = String(v(L.Name) || "");
      } catch (e) { n = ""; }
      matName.set(eid, n); return n;
    };
    for (const r of lineIds(W.IFCRELASSOCIATESMATERIAL)) {
      try {
        const L = A.GetLine(id, r, false), m = resolve(L.RelatingMaterial && L.RelatingMaterial.value);
        if (m) (L.RelatedObjects || []).forEach(o => matOf.set(o.value, m));
      } catch (e) { /* hoppa över */ }
    }
    const skip = new Set([W.IFCSPACE, W.IFCOPENINGELEMENT, W.IFCSITE, W.IFCBUILDING, W.IFCBUILDINGSTOREY, W.IFCPROJECT, W.IFCANNOTATION, W.IFCGRID, W.IFCVIRTUALELEMENT].filter(Boolean));
    let all = lineIds(W.IFCPRODUCT);
    try { const v = A.GetLineIDsWithType(id, W.IFCPRODUCT, true); all = []; for (let i = 0; i < v.size(); i++) all.push(v.get(i)); } catch (e) { /* utan arv */ }
    const list = all.filter(e => { try { return !skip.has(A.GetLineType(id, e)); } catch (err) { return false; } });
    const slots = new Map();
    let O = null, n = 0, tris = 0, last = 0;
    const onMesh = mesh => {
      n++;
      const eid = mesh.expressID, cls = typeName(eid), mat = matOf.get(eid) || "";
      let name = "", guid = "";
      try { const L = A.GetLine(id, eid, false); name = (L.Name && L.Name.value) || ""; guid = (L.GlobalId && L.GlobalId.value) || ""; } catch (e) { /* utan namn */ }
      for (let gi = 0; gi < mesh.geometries.size(); gi++) {
        const pg = mesh.geometries.get(gi), geom = A.GetGeometry(id, pg.geometryExpressID);
        const v = A.GetVertexArray(geom.GetVertexData(), geom.GetVertexDataSize()), ix = A.GetIndexArray(geom.GetIndexData(), geom.GetIndexDataSize());
        if (geom.delete) geom.delete();
        if (!ix.length) continue;
        const T = pg.flatTransformation, c = pg.color || { x: 0.8, y: 0.8, z: 0.8, w: 1 };
        const hex = "#" + [c.x, c.y, c.z].map(q => Math.round(Math.max(0, Math.min(1, q)) * 255).toString(16).padStart(2, "0")).join("");
        const alpha = c.w === undefined ? 1 : Math.round(c.w * 100) / 100;
        const key = cls + "|" + mat + "|" + hex + "|" + alpha;
        let s = slots.get(key);
        if (!s) { s = { key, cls, mat, color: hex, alpha, pos: new Grow(Float32Array), nrm: new Grow(Float32Array), uv: new Grow(Float32Array), idx: new Grow(Uint32Array), objs: [] }; slots.set(key, s); }
        if (!O) { // nollpunkten: första punkten, avrundad till meter (web-ifc: y upp)
          const x = v[0], y = v[1], z = v[2];
          O = [Math.round(T[0] * x + T[4] * y + T[8] * z + T[12]), Math.round(T[1] * x + T[5] * y + T[9] * z + T[13]), Math.round(T[2] * x + T[6] * y + T[10] * z + T[14])];
        }
        const base0 = s.pos.n / 3, i0 = s.idx.n;
        for (let k = 0; k < v.length; k += 6) {
          const x = v[k], y = v[k + 1], z = v[k + 2];
          // web-ifc ger y upp och z = -norr redan (IFC z upp -> y upp), alltså samma axlar som three.js
          const X = T[0] * x + T[4] * y + T[8] * z + T[12] - O[0], Y = T[1] * x + T[5] * y + T[9] * z + T[13] - O[1], Z = T[2] * x + T[6] * y + T[10] * z + T[14] - O[2];
          const a = v[k + 3], b = v[k + 4], d = v[k + 5];
          let nx = T[0] * a + T[4] * b + T[8] * d, ny = T[1] * a + T[5] * b + T[9] * d, nz = T[2] * a + T[6] * b + T[10] * d;
          const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
          s.pos.push(X); s.pos.push(Y); s.pos.push(Z);
          s.nrm.push(nx); s.nrm.push(ny); s.nrm.push(nz);
          const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
          // lådprojektion i världsmeter (nollpunkten avrundad, så texturen ligger still mellan exporter)
          if (ay >= ax && ay >= az) { s.uv.push(X); s.uv.push(Z); }
          else if (ax >= az) { s.uv.push(Z); s.uv.push(Y); }
          else { s.uv.push(X); s.uv.push(Y); }
        }
        for (let k = 0; k < ix.length; k++) s.idx.push(ix[k] + base0);
        s.objs.push([eid, i0, ix.length, name, guid]); // guid: kopplingen till Organizer i TC (4D)
        tris += ix.length / 3;
      }
      const now = Date.now();
      if (now - last > 200) { last = now; self.postMessage({ type: "progress", f: 0.08 + 0.9 * n / Math.max(1, list.length), n }); }
    };
    if (list.length) {
      for (let i = 0; i < list.length; i += 50) { try { A.StreamMeshes(id, list.slice(i, i + 50), onMesh); } catch (e) { /* hoppa över portionen */ } }
    } else A.StreamAllMeshes(id, onMesh);
    const out = [], tr = [];
    for (const s of slots.values()) {
      const o = { key: s.key, cls: s.cls, mat: s.mat, color: s.color, alpha: s.alpha, pos: s.pos.take(), nrm: s.nrm.take(), uv: s.uv.take(), idx: s.idx.take(), objs: s.objs };
      out.push(o); tr.push(o.pos.buffer, o.nrm.buffer, o.uv.buffer, o.idx.buffer);
    }
    self.postMessage({ type: "done", O: O || [0, 0, 0], slots: out, objs: n, tris, ms: Date.now() - t0 }, tr);
  } catch (e) {
    self.postMessage({ type: "error", message: (e && e.message) || String(e) });
  } finally {
    try { if (api && id != null) api.CloseModel(id); } catch (e) { /* stängd */ }
  }
};
