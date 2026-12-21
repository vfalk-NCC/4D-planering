/* Kranarna i 3D-biblioteket (Victor 2026-12-16: "Kan du lägga in dessa som 3d-objekt … Jag vill också kunna vrida på kranarna").
   – Kran-IFC:erna (LR 1300 kran 2/3, LTM 1500-8.1, Terex CC2200 i olika arbetslägen) är inbyggda modeller i mappen Kranar,
     i alla projekt. Geometrin ligger som statiska filer i docs/kranar/ (tools/kranar.py), listan i docs/kranar/kranar-lista.js.
   – En placerad kran är en vanlig modell ("model:kran-…"): flytt, vridning, 4D, IFC-export och TC fungerar som för egna modeller.
   – Överdelen (allt utom undervagnen: band/stödben, centerram, centralballast och svängkrans) har s: 1 i geometrin och vrids
     kring svängaxeln (origo) med p.slew (grader, moturs sett ovanifrån). Undervagnen står kvar.
   – Arbetsläget kan bytas på en placerad kran (samma kran, annan bom/radie); läge, vridning och överdelens vridning behålls. */

const PLACE_KRANAR = (typeof PLACE_KRANAR_DATA !== "undefined" ? PLACE_KRANAR_DATA : []).map(k => ({
  ...k, kind: "mesh", builtin: true, source: "Kranar", scale: 1, author: "", license: "",
}));
const placeKranById = new Map(PLACE_KRANAR.map(k => [k.id, k]));
const placeKranOf = type => (String(type || "").startsWith("model:") ? placeKranById.get(String(type).slice(6)) || null : null);
/* Samma kran i andra arbetslägen (för "Byt arbetsläge"). */
const placeKranFamily = k => PLACE_KRANAR.filter(x => x.family === k.family);
/* Överdelens vridning i grader (-180…180). */
const placeKranSlew = p => { const v = Number(p && p.slew) || 0; return ((v % 360) + 540) % 360 - 180; };

/* Geometrin hämtas från docs/kranar/ (samma ursprung, ingen inloggning). */
const placeKranLoading = new Map();
function placeKranMesh(a) {
  if (typeof placeMeshCache !== "undefined" && placeMeshCache.has(a.id)) return Promise.resolve(placeMeshCache.get(a.id));
  if (!placeKranLoading.has(a.id)) placeKranLoading.set(a.id, (async () => {
    try {
      const r = await fetch(a.file, { cache: "force-cache" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const m = await r.json(); placeMeshCache.set(a.id, m); return m;
    } finally { placeKranLoading.delete(a.id); }
  })());
  return placeKranLoading.get(a.id);
}

/* Punkterna i en del av kranen (mm) vridna med överdelens vridning – för IFC-exporten och konturen. */
function placeKranPartPts(pt, slewDeg) {
  if (!pt.s || !slewDeg) return pt.p;
  const t = slewDeg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), out = new Array(pt.p.length);
  for (let i = 0; i < pt.p.length; i += 3) { const x = pt.p[i], y = pt.p[i + 1]; out[i] = x * c - y * s; out[i + 1] = x * s + y * c; out[i + 2] = pt.p[i + 2]; }
  return out;
}

/* Kranens radie och spetshöjd i det ställda läget (bomvinkel, jibb, utskjut via place-rigg.js), annars bibliotekets värden.
   Meter från svängaxeln, utan överdelens sväng. */
function placeKranSpets(p) {
  const s = typeof placeRiggPunkt === "function" ? placeRiggPunkt(p, "spets", { slew: false }) : null;
  if (s) return { R: Math.round(Math.hypot(s[0], s[1]) * 100) / 100, z: s[2], rigg: true };
  const k = placeKranOf(p && p.type); return k ? { R: Number(k.R) || 0, z: k.bbox ? k.bbox.max[2] - 1.5 : 0, rigg: false } : null;
}
