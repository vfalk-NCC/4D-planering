/* Rörliga delar i modellerna (Victor 2026-12-21: "exportera från mitt 3d-bibliotek … rakt in i 3d-editorn … med alla rörliga delar").
   En modell får rörliga delar genom att geometrin ({ v, parts: [{ c, t, p, i, d }] }, mm, Z uppåt) har en rigg bredvid parts:

     rig = {
       leder:   [{ id, namn, par, typ: "vrid"|"skjut", p: [x,y,z], a: [ax,ay,az], min, max, v0, enhet: "°"|"m", abs, folj: { led, faktor } },
                 { id, namn, typ: "krok", hang: punkt, v0, min, marg }],
       punkter: { namn: { led, p } | { p, kors: [punktA, punktB] } | { p, hang: punkt } },
       delar:   { delnamn: { led } | { mellan: [punktA, punktB], satt: "toj"|"a"|"b" } | { hang: punkt } }
     }

   – Geometrin ligger i utgångsläget: alla leder på v0. Värdena är absoluta (bomvinkel 75°, bomlängd 27,2 m …), inte ändringar.
   – par = leden som bär den här. abs: vinkeln räknas mot horisontalplanet och behålls när den bärande leden vrids (jibbvinkel).
   – folj: leden saknar eget reglage och följer en annan (teleskopsektioner): v = v0 + faktor · (den andras ändring).
   – "krok" = kroken hänger lodrätt under punkten, värdet är höjden över marken; den stannar minst marg meter under punkten.
   – mellan: linor och stag töjs mellan två punkter ("toj"), hydraulcylinderns rör siktar från A ("a") och kolvstången från B ("b").
   – kors: en punkt som bestäms av två stänger med fast längd (skopans länkage).
   – Ett delnamn som inte finns i delar men är namnet på en led sitter på den leden; övriga delar står still.
   – typ "val": en valslista (val: ["Gafflar", "Korg"]), värdet är numret i listan. typ "skala": töjer delen längs a från p, värdet är måttet.
   – per: meter per steg för en skjutled (antal våningar · våningshöjd). steg: reglagets steg. tak: { led, marg } = aldrig över en annan leds värde.
   – nar (på leder och delar): { led: tal | [tal] | { min, max } } = syns bara vid de värdena (redskap, antal sektioner). dold: inget reglage.
   – Bredvid leder: lagen [{ namn, varden }] = knappar med färdiga ställningar, visa [[punkt, namn, nar, "h"]] = mått som visas,
     rackvidd (m) = ring på marken, start = ställningen modellen hade när den kopierades.
   – Leden "slew" är överdelens sväng kring origo. Den sparas som p.slew (som för kranarna), de andra i p.led = { id: värde }.
   Räknaren (riggBerakna) används oförändrad i Victors artefakt "Mitt 3D-bibliotek" – ändra på båda ställena. */

/* ==== RIGG-KÄRNA (samma kod i Mitt 3D-bibliotek) ==== */
function riggBerakna(rig, varden, { upp = [0, 0, 1], skala = 1000 } = {}) {
  const G = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  // Matris = { r: [3 kolumner], t }: q -> r·q + t
  const I = { r: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t: [0, 0, 0] };
  const rot = (m, q) => add(add([m.r[0][0] * q[0], m.r[0][1] * q[0], m.r[0][2] * q[0]], m.r[1], q[1]), m.r[2], q[2]);
  const ap = (m, q) => add(rot(m, q), m.t), mul = (a, b) => ({ r: b.r.map(c => rot(a, c)), t: ap(a, b.t) });
  const kring = (p, a, v) => {
    const u = norm(a), c = Math.cos(v), s = Math.sin(v), r = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(e => add(add([e[0] * c, e[1] * c, e[2] * c], cross(u, e), s), u, dot(u, e) * (1 - c)));
    return { r, t: sub(p, rot({ r }, p)) };
  };
  const leder = new Map((rig.leder || []).map(l => [l.id, l])), P = rig.punkter || {}, M = new Map(), Y = new Map(), T = new Map(), V = {}, Q = {};
  const lodrat = l => l.typ !== "skjut" && l.a && Math.abs(dot(norm(l.a), upp)) > 0.999;
  const varde = l => {
    if (l.id in V) return V[l.id];
    if (l.folj) { const f = leder.get(l.folj.led); return V[l.id] = l.v0 + (l.folj.faktor ?? 1) * (varde(f) - f.v0); }
    let v = varden && varden[l.id] !== undefined && varden[l.id] !== null && isFinite(varden[l.id]) ? Number(varden[l.id]) : l.v0;
    if (l.typ === "val") v = Math.round(v);
    if (l.tak) v = Math.min(v, varde(leder.get(l.tak.led)) - (l.tak.marg || 0));   // t.ex. hisskorgen stannar under masttoppen
    if (l.id !== "slew") v = Math.max(l.min ?? -Infinity, Math.min(l.max ?? Infinity, v));
    return V[l.id] = v;
  };
  // T = hur mycket leden och dess bärare lutat hittills (utan svängen), Y = bara svängen kring lodlinjen
  const led = id => {
    if (!id) return I;
    if (M.has(id)) return M.get(id);
    const l = leder.get(id); if (!l) throw new Error("Riggen saknar leden " + id);
    M.set(id, I);   // skydd mot cirklar
    let m;
    if (l.typ === "krok") {
      const p0 = P[l.hang].p, p = punkt(l.hang), y = sving(P[l.hang].led), h0 = dot(p0, upp), h = dot(p, upp);
      const v = V[l.id] = Math.max(Math.min(l.min ?? 0, h / skala - (l.marg ?? 1)), Math.min(varde(l), h / skala - (l.marg ?? 1)));
      m = { r: y.r, t: [0, 0, 0] }; m.t = sub(add(p, upp, h0 - h + (v - l.v0) * skala), rot(m, p0)); Y.set(id, y); T.set(id, 0);
    } else {
      const far = led(l.par), tf = T.get(l.par) || 0, v = varde(l) - l.v0;
      if (l.typ === "val") { m = far; T.set(id, tf); Y.set(id, sving(l.par)); }
      else if (l.typ === "skala") {   // töjer delen längs a, från punkten p: värdet är måttet, v0 måttet i utgångsläget
        const u = norm(l.a), k = varde(l) / l.v0 - 1, S = { r: I.r.map(e => add(e, u, dot(u, e) * k)), t: [0, 0, 0] };
        S.t = sub(l.p, rot(S, l.p)); m = mul(far, S); T.set(id, tf); Y.set(id, sving(l.par));
      }
      else if (l.typ === "skjut") { m = mul(far, { r: I.r, t: norm(l.a).map(x => x * v * (l.per ?? 1) * skala) }); T.set(id, tf); Y.set(id, sving(l.par)); }
      else {
        const d = l.abs ? v - tf : v, k = kring(l.p, l.a, d * G); m = mul(far, k);
        if (lodrat(l)) { T.set(id, tf); Y.set(id, mul(sving(l.par), k)); } else { T.set(id, tf + d); Y.set(id, sving(l.par)); }
      }
    }
    M.set(id, m); return m;
  };
  const sving = id => { if (!id) return I; led(id); return Y.get(id) || I; };
  const punktLed = n => (P[n].kors ? punktLed(P[n].kors[0]) : P[n].hang ? punktLed(P[n].hang) : P[n].led);
  const punkt = n => {
    if (Q[n]) return Q[n];
    const q = P[n]; if (!q) throw new Error("Riggen saknar punkten " + n);
    if (q.hang) return Q[n] = add(punkt(q.hang), rot(sving(punktLed(n)), sub(q.p, P[q.hang].p)));   // följer punkten men står lodrätt
    if (!q.kors) return Q[n] = ap(led(q.led), q.p);
    const [a, b] = q.kors, a0 = P[a].p, b0 = P[b].p, A = punkt(a), B = punkt(b), ra = len(sub(q.p, a0)), rb = len(sub(q.p, b0));
    const n0 = norm(cross(sub(b0, a0), sub(q.p, a0))), nn = rot(sving(punktLed(a)), n0), e = norm(sub(B, A));
    const d = Math.max(Math.abs(ra - rb), Math.min(ra + rb, len(sub(B, A)))), x = (d * d + ra * ra - rb * rb) / (2 * d || 1);
    return Q[n] = add(add(A, e, x), cross(nn, e), Math.sqrt(Math.max(0, ra * ra - x * x)));
  };
  const mellan = ([a, b], satt) => {
    const a0 = P[a].p, b0 = P[b].p, A = punkt(a), B = punkt(b), y = sving(punktLed(a)), l0 = len(sub(b0, a0)), l1 = len(sub(B, A));
    const u0 = norm(sub(b0, a0)), u1 = l1 > 1e-6 ? norm(sub(B, A)) : rot(y, u0);
    // sidledsaxeln (vinkelrätt mot bomplanet) följer bara med i svängen, så att inget vrids kring sin egen längd
    let n0 = Math.abs(upp[1]) > 0.5 ? [0, 0, 1] : [0, 1, 0]; if (Math.abs(dot(n0, u0)) > 0.9) n0 = [1, 0, 0];
    const bas = (u, n) => { const w = norm(cross(u, n)); return [u, cross(w, u), w]; }, B0 = bas(u0, n0), B1 = bas(u1, rot(y, n0)), k = satt === "toj" || !satt ? l1 / (l0 || 1) : 1;
    const r = [0, 1, 2].map(i => add(add(B1[0].map(x => x * B0[0][i] * k), B1[1], B0[1][i]), B1[2], B0[2][i])), c0 = satt === "b" ? b0 : a0;
    return { r, t: sub(satt === "b" ? B : A, rot({ r }, c0)) };
  };
  const del = d => {
    const x = (rig.delar || {})[d] || (leder.has(d) ? { led: d } : null); if (!x) return I;
    if (x.mellan) return mellan(x.mellan, x.satt);
    if (x.hang) { const y = sving(punktLed(x.hang)); return { r: y.r, t: sub(punkt(x.hang), rot(y, P[x.hang].p)) }; }
    return led(x.led);
  };
  // nar: { led: tal | [tal, …] | { min, max } } = syns bara när ledens värde stämmer (redskap, antal sektioner)
  const galler = nar => Object.entries(nar || {}).every(([id, k]) => { const v = varde(leder.get(id)); return typeof k === "number" ? Math.abs(v - k) < 1e-6 : Array.isArray(k) ? k.includes(v) : v >= (k.min ?? -Infinity) - 1e-6 && v <= (k.max ?? Infinity) + 1e-6; });
  const dold = d => { const x = (rig.delar || {})[d]; return !!(x && x.nar && !galler(x.nar)); };
  // Följer delen med i svängen?
  const svangd = id => { for (let l = leder.get(id); l; l = leder.get(l.typ === "krok" ? punktLed(l.hang) : l.par)) if (l.id === "slew") return true; return false; };
  const delSvangd = d => { const x = (rig.delar || {})[d] || (leder.has(d) ? { led: d } : null); return !!x && svangd(x.mellan ? punktLed(x.mellan[0]) : x.hang ? punktLed(x.hang) : x.led); };
  (rig.leder || []).forEach(l => { varde(l); led(l.id); });
  // matris(): 16 tal kolumnvis (som THREE.Matrix4.elements)
  return { del, punkt, dold, galler, delSvangd, varden: V, flytta: ap, matris: (m, k = 1) => [...m.r[0], 0, ...m.r[1], 0, ...m.r[2], 0, m.t[0] * k, m.t[1] * k, m.t[2] * k, 1] };
}
/* ==== SLUT PÅ RIGG-KÄRNAN ==== */

/* ---- Placerade modeller ---------------------------------------------------------------------------------------------------------------------- */
/* Riggen för en placerad modell, null om den saknar rörliga delar eller inte är hämtad än. */
function placeRiggOf(p) {
  const t = String((p && p.type) || ""); if (!t.startsWith("model:") || typeof placeMeshCache === "undefined") return null;
  const m = placeMeshCache.get(t.slice(6)); return m && m.rig && Array.isArray(m.rig.leder) && m.rig.leder.length ? m.rig : null;
}
const placeRiggHarSlew = rig => !!(rig && rig.leder.some(l => l.id === "slew"));
/* Räknar riggen i placeringens ställning. slew: false = utan överdelens sväng (3D-vyn vrider den i en egen grupp). */
function placeRiggLos(p, { slew = true } = {}) {
  const rig = placeRiggOf(p); if (!rig) return null;
  return riggBerakna(rig, { ...(p.led || {}), slew: slew && typeof placeKranSlew === "function" ? placeKranSlew(p) : 0 });
}
/* En namngiven punkt (t.ex. "spets", "krok") i aktuell ställning: lokala meter [x, y, z], med överdelens sväng men utan placeringens läge och vridning. */
function placeRiggPunkt(p, namn, o) {
  const rig = placeRiggOf(p); if (!rig || !(rig.punkter || {})[namn]) return null;
  const k = (typeof placeScale === "function" ? placeScale(p) : 1) / 1000; return placeRiggLos(p, o).punkt(namn).map(v => v * k);
}
/* Modellens synliga delar (mm) i ställningen den kom in med – för omslutande låda och konturbild. Delar som är dolda där räknas inte. */
function placeRiggStartDelar(mesh) {
  if (!mesh.rig) return mesh.parts;
  const L = riggBerakna(mesh.rig, mesh.rig.start || {}); return mesh.parts.filter(q => !L.dold(q.d)).map(q => ({ ...q, p: placeRiggPartPts(q, L) }));
}
/* Höjden (m) på en placerad modell i den ställning den har nu. */
function placeRiggHojd(p) {
  const L = placeRiggLos(p); if (!L) return null;
  let a = Infinity, b = -Infinity; placeMeshCache.get(String(p.type).slice(6)).parts.forEach(q => { if (L.dold(q.d)) return; const P = placeRiggPartPts(q, L); for (let i = 2; i < P.length; i += 3) { if (P[i] < a) a = P[i]; if (P[i] > b) b = P[i]; } });
  return b > a ? (b - a) / 1000 * placeScale(p) : null;
}
/* Ledens värde som text: "4 st", "62°", "Korg". */
function placeRiggText(l, v) {
  if (l.typ === "val") return String((l.val || [])[v] ?? v);
  const t = String(Math.round(v * 10) / 10).replace(".", ","), e = l.typ === "krok" ? "m" : l.enhet ?? "°"; return e === "°" || !e ? t + e : `${t} ${e}`;
}
/* Delens punkter (mm) i aktuell ställning – för IFC-exporten. */
function placeRiggPartPts(pt, L) {
  const m = L.del(pt.d), out = new Array(pt.p.length);
  for (let i = 0; i < pt.p.length; i += 3) { const q = L.flytta(m, [pt.p[i], pt.p[i + 1], pt.p[i + 2]]); out[i] = q[0]; out[i + 1] = q[1]; out[i + 2] = q[2]; }
  return out;
}
/* Kranens uppgifter med de ställda värdena i stället för bibliotekets: [[namn, text]]. Används i rutan Kran och i IFC-exportens egenskaper. */
function placeRiggInfo(p, info = []) {
  const L = placeRiggLos(p); if (!L) return info;
  const f = v => String(Math.round(v * 10) / 10).replace(".", ","), ut = [], bort = /^(Bomvinkel|Jibbvinkel|Bomlängd|Radie|Spetsradie|Krokradie|Spetshöjd)$/;
  placeRiggOf(p).leder.forEach(l => { if (!l.folj && !l.dold && l.id !== "slew" && L.galler(l.nar)) ut.push([l.namn || l.id, placeRiggText(l, L.varden[l.id])]); });
  const s = placeRiggPunkt(p, "spets"); if (s) ut.push(["Radie", `${f(Math.hypot(s[0], s[1]))} m`], ["Spetshöjd", `${f(s[2])} m`]);
  return [...info.filter(([k]) => !bort.test(k)), ...ut];
}
/* Modellens våningar (Victor 2026-12-22: "filtrera och släcka objekt i datatabellen i Trimble Connect"): valet "Våning", "Etapp" eller "Plan" där första alternativet
   börjar med "Alla". Äldre stämpställningar har samma val med namnet "Visa" och alternativen "Etapp 1" … – de räknas som våning 1 …
   Ger null, eller { led, av(del) = alternativets nummer (0 = delen hör inte till en enda våning), namn(i), nr(i), synliga: [nummer] (0 = gemensamma delar) }. */
function placeRiggVaningar(p) {
  const rig = placeRiggOf(p), alla = l => l.typ === "val" && Array.isArray(l.val) && l.val.length > 1 && /^alla(\s|$)/i.test(String(l.val[0]).trim());
  const gammal = l => /^visa$/i.test(String(l.namn || "").trim()) && l.val.slice(1).every(v => /^(etapp|våning|plan)\s+\d+$/i.test(String(v).trim()));
  const led = rig && rig.leder.find(l => alla(l) && (/^(våning|etapp|plan)$/i.test(String(l.namn || "").trim()) || gammal(l))); if (!led) return null;
  const nr = i => { const m = /(\d+)\s*$/.exec(String(led.val[i])); return m ? Number(m[1]) : i; }, visa = gammal(led);
  const av = d => {
    const k = (((rig.delar || {})[d] || {}).nar || {})[led.id]; if (k === undefined || k === null) return 0;
    const hor = led.val.map((_, i) => i).slice(1).filter(i => (typeof k === "number" ? k === i : Array.isArray(k) ? k.includes(i) : i >= (k.min ?? -Infinity) && i <= (k.max ?? Infinity)));
    return hor.length === 1 ? hor[0] : 0;
  };
  const L = placeRiggLos(p), synliga = [...new Set(placeMeshCache.get(String(p.type).slice(6)).parts.filter(q => q.i.length >= 3 && !L.dold(q.d)).map(q => av(q.d)))].sort((a, b) => a - b);
  return { led, av, nr, namn: i => (visa ? `Våning ${nr(i)}` : String(led.val[i]).trim()), synliga };
}
