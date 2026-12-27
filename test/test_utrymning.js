// Utrymningen (docs/lagesplan-visutr-worker.js): gångnät, utgångar, trapptorn, brand och flöde genom dörr. node test/test_utrymning.js [a|b|c] (delarna kan köras samtidigt)
const U = require("../docs/lagesplan-visutr-worker.js"), path = require("path"), os = require("os"); let ok = 0, fel = 0; const t = (n, v, x) => { v ? ok++ : fel++; console.log((v ? "ok  " : "FEL ") + n + (x !== undefined ? "  " + JSON.stringify(x) : "")); };
function lada(L) { const pos = [], idx = [], obj = [], trappa = {}, dorrar = []; let o = 0; L.forEach(b => { if (/WINDOW/.test(b.typ)) b = { ...b }; if (/DOOR/.test(b.typ)) { dorrar.push({ x: b.x, y: b.y, z: b.z, b: Math.max(b.sx, b.sy), namn: b.namn }); return; } const n = pos.length / 3, x = [b.x - b.sx / 2, b.x + b.sx / 2], y = [b.y - b.sy / 2, b.y + b.sy / 2], z = [b.z, b.z + b.sz]; for (let i = 0; i < 8; i++) pos.push(x[i & 1], y[i >> 1 & 1], z[i >> 2]); [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].forEach(q => { idx.push(n + q[0], n + q[1], n + q[2], n + q[0], n + q[2], n + q[3]); obj.push(o, o); }); if (/STAIR/.test(b.typ)) trappa[o] = 1; o++; }); return { delar: [{ pos: Float32Array.from(pos), idx: Uint32Array.from(idx), obj: Int32Array.from(obj), trappa }], dorrar }; }
function kor(W, o) { let r = null, n = 0, ko = []; U.utPlatser(W); const t0 = Date.now(); U.utKor(W, o, m => { if (m.rutor) { n += m.rutor.length; ko.push(...m.koer); } else r = m; }); r.ms = Date.now() - t0; r.rutor = n; r.koer = ko; return r; }
const del = process.argv[2] || "abc";
(async () => {
  const hus = async utan => { process.argv = [process.argv[0], "x", path.join(os.tmpdir(), `utr-${process.pid}.ifc`), "6", utan ? "utan" : ""]; return (await import("./nytt-ui/gen/utr.mjs?" + !!utan)).lador; }, niva = [0, 1, 2, 3, 4, 5, 6].map(i => i * 3.4), inp = L => ({ ...lada(L), lada: [-21.2, -8.2, 21.2, 8.2], mark: -0.15, niva });
  const L = await hus(); let t0 = Date.now(), I = inp(L), W = U.utNat(I); console.log("nät", Date.now() - t0, "ms", W.n, "celler", W.G.cs);
  t("två utgångar", W.utgangar.length === 3, W.utgangar.slice(1).map(u => [u.x, u.y, u.bredd].map(v => +v.toFixed(1)))); t("två trapphus", new Set(W.trappor.filter(Boolean).map(x => x.nr)).size === 2, W.trappor.filter(Boolean).map(x => [x.nr, +x.z0.toFixed(1), +x.z1.toFixed(1)]));
  let r = kor(W, { antal: 400, reaktion: 30 }), b;
  if (/a/.test(del)) { t("alla kommer ut", r.ut === 400 && !r.ingen && !r.fast, { tid: r.tid.toFixed(0), per: r.per, ms: r.ms, van: r.van.map(v => [v.n, Math.round(v.tom)]), ut: r.ut, ingen: r.ingen, fast: r.fast }); t("rimlig tid", r.tid > 60 && r.tid < 400); t("köer hittas", r.koer.some(k => k.length), r.koer.reduce((m, k) => k[0] && k[0][1] > m[1] ? k[0] : m, ["", 0]));
  const stor = kor(W, { antal: 1200, reaktion: 30 }); t("1200 personer tar längre tid", stor.tid > r.tid * 1.5 && stor.ut === 1200, { tid: stor.tid.toFixed(0), ms: stor.ms, fast: stor.fast });
  }
  if (/b/.test(del)) {
  W = U.utNat(I, { brand: [{ x: -10, y: -2, z: 0 }] }); b = kor(W, { antal: 400, reaktion: 30 }); t("brand i ena trapphuset ger längre tid", b.ut === 400 && b.tid > r.tid, { tid: b.tid.toFixed(0), fast: b.fast, ingen: b.ingen });
  W = U.utNat(I, { brand: [{ x: -10, y: -2, z: 0 }, { x: 12, y: -2, z: 0 }] }); b = kor(W, { antal: 400, reaktion: 30 }); t("båda trapphusen stängda: ingen väg ut från planen ovanför", b.ingen > 250 && b.ut > 30, { ingen: b.ingen, ut: b.ut });
  W = U.utNat(I, { torn: [{ x: 0, y: 9.6, v: 0 }], brand: [{ x: -10, y: -2, z: 0 }, { x: 12, y: -2, z: 0 }] }); b = kor(W, { antal: 400, reaktion: 30 }); t("ett trapptorn släpper ut dem", !b.ingen && b.ut === 400, { tid: b.tid.toFixed(0), ingen: b.ingen, fast: b.fast });
  W = U.utNat(I, { utgang: [{ x: 6, y: 7.7, z: 0 }] }); t("egen utgång i fasaden", W.utgangar.length === 4 && W.utgangar.some(u => u && u.egen)); b = kor(W, { antal: 400, reaktion: 30 }); t("den används", b.per.length === 3 && b.per.every(p => p.n > 0), b.per);
  }
  if (/c/.test(del)) {
  W = U.utNat(inp(await hus(true))); t("utan dörrar i fasaden antas två utgångar", W.utgangar.filter(u => u && u.antagen).length === 2, W.utgangar.slice(1).map(u => [+u.x.toFixed(1), +u.y.toFixed(1)])); b = kor(W, { antal: 400, reaktion: 30 }); t("och alla kommer ut", b.ut === 400);
  /* Flödet genom en dörr, 1,2 m: riktvärdet är 1,1 personer per sekund och meter. */
  const R = [["IFCSLAB", 0, 0, -.3, 16, 12, .3], ["IFCWALL", 0, 5.9, 0, 16, .2, 3], ["IFCWALL", 0, -5.9, 0, 16, .2, 3], ["IFCWALL", -7.9, 0, 0, .2, 12, 3], ["IFCWALL", 7.9, 3.3, 0, .2, 5.4, 3], ["IFCWALL", 7.9, -3.3, 0, .2, 5.4, 3], ["IFCSLAB", 0, 0, 3, 16, 12, .3]].map(([typ, x, y, z, sx, sy, sz]) => ({ typ, namn: typ, x, y, z, sx, sy, sz }));
  W = U.utNat({ ...lada(R), lada: [-8, -6, 8, 6], mark: -0.15, niva: [0] }); b = kor(W, { antal: 250, reaktion: 0 }); const T = b.tider, q = (T.length * .7) / (T[Math.floor(T.length * .9)] - T[Math.floor(T.length * .2)]) / 1.2; t("flödet genom en dörr nära riktvärdet", q > 0.85 && q < 1.4, { flode: +q.toFixed(2), ut: b.ut, bredd: W.utgangar[1].bredd });
  }
  console.log(ok, "ok", fel, "fel"); process.exit(fel ? 1 : 0);
})();
