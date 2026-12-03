/* Trapptorn (Victor 2026-12-03: "ett trapptorn som jag kan rita in bredvid byggställningar och bygghissar").
   Ett fristående modulärt trapptorn (Layher/Hünnebeck-lik) i sicksack: en flygning per våning, växelvis på höger och vänster halva, med ett vilplan i varje ände.
   Stolpar med rosetter, regelverk, trappsteg med vangstycken och handledare, vilplan med kantprofiler, räcken och sparkplåt, diagonalstag, skyddsnät/presenning,
   förankring mot fasaden, grind och skylt vid entrén, belysning, skyddstak och – bredvid ställning eller hiss – anslutningsbryggor med kopplingar på samma nivåer.
   Samma höjd och våningshöjd som ställningen = plattformarna möts. "Ta bort plattformar" (våning) fungerar som på ställningen. */

const SM_TT_VH = [["1.5", "1,5 m"], ["2", "2,0 m"], ["2.5", "2,5 m"]], SM_TT_BR = [["0.6", "0,6 m"], ["0.75", "0,75 m"], ["0.9", "0,9 m"], ["1.2", "1,2 m"]];

/* Delar som både byggaren och beräkningen behöver. */
function trapptornGeo(p) {
  const L = Math.max(2, Number(p.L) || 3.6), B = Math.max(1.0, Number(p.B) || 1.5), vh = Math.max(1, smN(p, "vh", 2)), H = Math.max(vh, Number(p.H) || 8), nl = Math.max(1, Math.round(H / vh)), lh = nl * vh / nl;
  const sw = Math.max(0.4, Math.min(smN(p, "tbr", 0.75), (B - 0.24) / 2)), land = Math.max(0.6, Math.min(0.9, L * 0.22)), x0 = -L / 2, x1 = L / 2;
  // Flygning 0 börjar vid tornets ände (entrén), övriga vid vilplanets innerkant och slutar vid nästa vilplans innerkant – steget som möter vilplanet ligger i höjd med det.
  const span0 = L - land - 0.05, span1 = L - 2 * land, span = nl > 1 ? span1 : span0, nst = Math.max(6, Math.round(vh / 0.19)), rise = vh / nst, run = span / nst, deg = Math.atan2(vh, span) * 180 / Math.PI;
  return { L, B, vh, H: nl * vh, nl, sw, land, x0, x1, span, span0, span1, nst, rise, run, deg, lh };
}
function trapptornBuild(p, c) {
  const G = trapptornGeo(p), { L, B, vh, nl, sw, land, x0, x1, nst, rise } = G, H = G.H, yF = -B / 2, yB = B / 2;
  const STE = "#c9d0d8", STE2 = "#aeb7c1", DECK = "#b4bcc6", EDGE = "#6b7684", WOOD = "#c9a15f", acc = p.color || "#eab308", DK = "#334155";
  const stege = smF(p, "trapptyp", "Trapp") === "Stege", skydd = smF(p, "skydd", "Nät"), ank = smF(p, "ank", "Ja") !== "Nej", tak = smF(p, "tak", "Inget") !== "Inget", ljus = smF(p, "ljus", "Nej") === "Ja",
    grind = smF(p, "grind", "Ja") !== "Nej", diag = smF(p, "diag", "Ja") !== "Nej", spark = smF(p, "spark", "Ja") !== "Nej", fot = smF(p, "fot", "Inget") !== "Inget", skylt = smF(p, "skylt", "Ja") !== "Nej",
    conn = smF(p, "anslut", "Ingen"), cL = conn === "Vänster" || conn === "Båda", cR = conn === "Höger" || conn === "Båda", plan = smF(p, "anplan", "alla"), br = Math.max(0, smN(p, "brygga", 0.4)), off = smDeckOff(p), noRack = smSideRule(smF(p, "utanrack", "")), noSpark = smSideRule(smF(p, "utanspark", "")), noDiag = smSideRule(smF(p, "utandiag", ""));
  const rod = (a, b, r, col) => c.rod(col || STE, a, b, r, r, 6, SMMK), zl = k => k * vh, topRail = H + 1.05;
  // Brygga på valda våningar och sida: "5" = enligt Ansluter mot, "5V"/"5H" = våning 5 åt vänster/höger, "3-4H" = intervall. Tomt = enligt Anslutningsplan.
  const rules = String(smF(p, "anvan", "")).trim().split(/[,;\s]+/).filter(Boolean).map(t => { const m = t.match(/^(\d+)(?:[-–](\d+))?([vVhH])?(?:[=:](\d+(?:[.,]\d+)?))?$/); if (!m) return null; const a0 = +m[1], b0 = m[2] ? +m[2] : a0; return { lo: Math.min(a0, b0), hi: Math.max(a0, b0), side: m[3] ? m[3].toUpperCase() : null, len: m[4] ? parseFloat(m[4].replace(",", ".")) : null }; }).filter(Boolean);
  const connAt = (k, right) => { if (k < 1) return false; if (rules.length) return rules.some(r => k >= r.lo && k <= r.hi && (r.side ? (r.side === "H") === right : (right ? cR : cL))); return (right ? cR : cL) && (plan === "alla" || (plan === "var2" && k % 2 === 0) || (plan === "topp" && k === nl)); };
  const brAt = (k, right) => { const r = rules.find(q => q.len != null && k >= q.lo && k <= q.hi && (!q.side || (q.side === "H") === right)); return r ? Math.max(0, Math.min(5, r.len)) : br; };   // egen bryggelängd per våning och sida: 5H=1.2
  const flip = smF(p, "entre", "Vänster") === "Höger";                 // entrén (första flygningen) börjar i höger ände i stället för vänster
  const dirRight = k => (k % 2 === 0) !== flip;                                  // flygning k går mot höger (vilplanet ligger i högra änden) – annars mot vänster
  const landRight = k => dirRight(k - 1);                             // vilplanet på nivå k (k ≥ 1) ligger där flygning k-1 slutar
  const fy = k => (k % 2 === 0 ? -1 : 1) * (B / 2 - sw / 2 - 0.1); // flygningens mitt i sidled – växlar sida för varje våning
  let nDeck = 0, nStd = 0;
  // stolpar: fyra hörn (och mellanstolpar om längden kräver det) med fotplatta, ställbar fot och rosett vid varje nivå
  const xs = [x0]; { const m = Math.max(1, Math.ceil(L / 3.2)); for (let i = 1; i < m; i++) xs.push(x0 + L * i / m); xs.push(x1); }
  const ys = [yF]; { const m = Math.max(1, Math.ceil(B / 3.2)); for (let i = 1; i < m; i++) ys.push(yF + B * i / m); ys.push(yB); }
  xs.forEach(x => ys.forEach(y => { nStd++; c.rod(STE, [x, y, 0.1], [x, y, (y === yF || y === yB) ? topRail + (tak ? 0.12 : 0) : H], 0.024, 0.024, 8, SMM);   // stolpar mitt i tornet (stor bredd) slutar vid översta planet
    c.box("#6b7280", x, y, fot ? 0.045 : 0.005, 0.16, 0.16, 0.01, null, 0.004, SMM); if (fot) c.box(WOOD, x, y, 0.02, 0.5, 0.5, 0.04, null, 0.006, { rough: 0.9 }); c.cyl("#dc2626", "z", x, y, 0.06, 0.018, 0.018, 0.12, 8, null, SMM);
    for (let k = 0; k <= nl; k++) c.cyl("#9aa4b0", "z", x, y, zl(k), 0.058, 0.058, 0.01, 12, null, SMM); }));
  // regelverk vid varje nivå (långsidor mellan stolparna + tvärregel i ändarna)
  for (let k = 0; k <= nl; k++) { const z = zl(k);
    for (let i = 0; i + 1 < xs.length; i++) ys.forEach(y => rod([xs[i], y, z], [xs[i + 1], y, z], 0.02));
    xs.forEach(x => { for (let j = 0; j + 1 < ys.length; j++) rod([x, ys[j], z], [x, ys[j + 1], z], 0.02, STE2); }); }
  // vilplan (däck med kantprofiler och plåtar) – ritas som ett fack i änden där flygningen slutar, helt bredd
  const deck = (xa, xb, z) => { const cx = (xa + xb) / 2, w = xb - xa, np = Math.max(1, Math.round((B - 0.1) / 0.32)), pw = (B - 0.1) / np;
    c.box(EDGE, cx, yF + 0.025, z + 0.02, w - 0.02, 0.05, 0.08, null, 0.008, SMM); c.box(EDGE, cx, yB - 0.025, z + 0.02, w - 0.02, 0.05, 0.08, null, 0.008, SMM);
    for (let r = 0; r < np; r++) { const py = yF + 0.05 + pw * (r + 0.5); c.box(DECK, cx, py, z + 0.045, w - 0.05, pw - 0.012, 0.03, null, 0.006, { metal: 0.7, rough: 0.45 }); c.box("#8c96a2", cx, py, z + 0.062, Math.max(0.1, w - 0.14), 0.018, 0.006, null, 0, SMM); }
    [0.2, 0.5, 0.8].forEach(t => c.box(EDGE, xa + w * t, 0, z + 0.03, 0.03, B - 0.06, 0.045, null, 0.004, SMMK)); nDeck++; };
  for (let k = 1; k <= nl; k++) for (const right of [true, false]) {
    const lands = landRight(k) === right, open = connAt(k, right); if (!lands && !open) continue;     // vilplan där flygningen slutar – plus ett tillträdesplan där en brygga ska ut åt andra hållet
    const z = zl(k), xa = right ? x1 - land : x0, xb = right ? x1 : x0 + land; if (off(k, 1)) continue;
    deck(xa, xb, z);
    if (spark) { if (!noSpark(k, "F")) c.box(WOOD, (xa + xb) / 2, yF - 0.01, z + 0.16, land - 0.04, 0.025, 0.15, null, 0.004, { rough: 0.9 }); if (!noSpark(k, "B")) c.box(WOOD, (xa + xb) / 2, yB + 0.01, z + 0.16, land - 0.04, 0.025, 0.15, null, 0.004, { rough: 0.9 }); }
    // räcken runt planet: långsidor, ändkant (öppen där en brygga finns) och kanten mot trapphålet (öppen där nästa flygning börjar)
    const xe = right ? x1 : x0, xi = right ? x1 - land : x0 + land, nextSide = fy(k);
    [0.5, 1.0].forEach((h, hi) => { const col = hi ? acc : STE;
      if (!noRack(k, "F")) rod([xa, yF, z + h], [xb, yF, z + h], 0.02, col); if (!noRack(k, "B")) rod([xa, yB, z + h], [xb, yB, z + h], 0.02, col);
      if (!open && !noRack(k, right ? "H" : "V")) rod([xe, yF, z + h], [xe, yB, z + h], 0.02, col);
      // kanten mot trapphålet: vid ett vilplan är båda flygningarnas sidor öppna (där man kommer upp och där nästa trappa börjar) – räcke bara i mellanrummet mellan dem
      const gi = Math.abs(nextSide) - sw / 2;
      if (!noRack(k, "I")) { if (!lands) rod([xi, yF, z + h], [xi, yB, z + h], 0.02, col); else if (gi > 0.12) rod([xi, -gi, z + h], [xi, gi, z + h], 0.02, col); } });
  }
  // trappflygningarna (sicksack) – eller stege
  for (let k = 0; k < nl; k++) {
    const z0 = zl(k), z1 = zl(k + 1), yy = fy(k), right = dirRight(k), xa = k === 0 ? (right ? x0 + 0.05 : x1 - 0.05) : (right ? x0 + land : x1 - land), xb = right ? x1 - land : x0 + land, X = [xa, xb], zb = z0 + 0.06, ze = z1 + 0.06;   // 0,06 = plattans ovansida
    if (stege) { const xr = (xa + xb) / 2; [-0.16, 0.16].forEach(d => rod([xr, yy + d, z0], [xr, yy + d, z1 + 0.9], 0.02, STE)); for (let r = 0; r * 0.28 < z1 - z0 + 0.8; r++) rod([xr, yy - 0.16, z0 + 0.25 + r * 0.28], [xr, yy + 0.16, z0 + 0.25 + r * 0.28], 0.012, STE2);
      continue; }
    const run = Math.abs(xb - xa) / nst;
    [-1, 1].forEach(d => { const yv = yy + d * (sw / 2 - 0.015);
      rod([X[0], yv, zb - 0.04], [X[1], yv, ze - 0.04], 0.022, STE2);                                                    // vangstycke
      rod([X[0], yv, zb + 0.95], [X[1], yv, ze + 0.95], 0.017, acc); rod([X[0], yv, zb + 0.5], [X[1], yv, ze + 0.5], 0.012, STE);   // handledare + mellanregel
      [0, 0.5, 1].forEach(t => rod([X[0] + (X[1] - X[0]) * t, yv, zb + (ze - zb) * t - 0.04], [X[0] + (X[1] - X[0]) * t, yv, zb + (ze - zb) * t + 0.95], 0.014, STE));   // spjälor
    });
    for (let s2 = 0; s2 < nst; s2++) { const t = (s2 + 0.5) / nst, sx = X[0] + (X[1] - X[0]) * t;
      c.box("#aab2bc", sx, yy, zb + rise * (s2 + 1) - 0.015, run * 0.98, sw - 0.04, 0.03, null, 0.004, { metal: 0.7, rough: 0.5 });                 // steget (räfflad plåt) – sista steget i höjd med vilplanet
      c.box("#6b7684", sx - Math.sign(X[1] - X[0]) * run * 0.45, yy, zb + rise * (s2 + 0.5) - 0.015, 0.012, sw - 0.06, rise - 0.03, null, 0.002, SMM); }  // sättsteg
    if (k === 0) c.box("#334155", X[0], yy, 0.012, 0.08, sw, 0.024, null, 0.004, SMM);                                   // fot vid entrén
  }
  // diagonalstag: baksidan och ändarna (framsidan hålls fri så att trappan syns), inte där en anslutning finns
  if (diag) for (let k = 0; k < nl; k++) { if (noDiag(k + 1, "D")) continue; const z0 = zl(k), z1 = zl(k + 1), a = k % 2 === 0;
    for (let i = 0; i + 1 < xs.length; i++) rod([a ? xs[i] : xs[i + 1], yB, z0], [a ? xs[i + 1] : xs[i], yB, z1], 0.014, STE2);
    if (!(cL && connAt(k + 1, false))) rod([x0, a ? yF : yB, z0], [x0, a ? yB : yF, z1], 0.014, STE2);
    if (!(cR && connAt(k + 1, true))) rod([x1, a ? yB : yF, z0], [x1, a ? yF : yB, z1], 0.014, STE2); }
  // översta räcket runt hela tornet (skyddar trapphålet)
  { const z = H; [0.5, 1.0].forEach((h, hi) => { const col = hi ? acc : STE; for (let i = 0; i + 1 < xs.length; i++) [yF, yB].forEach(y => { if (noRack(nl, y === yF ? "F" : "B")) return; if (!(off(nl, 1) && ((landRight(nl) && xs[i] >= x1 - land) || (!landRight(nl) && xs[i + 1] <= x0 + land)))) rod([xs[i], y, z + h], [xs[i + 1], y, z + h], 0.02, col); });
    if ((!connAt(nl, false) || landRight(nl)) && !noRack(nl, "V")) rod([x0, yF, z + h], [x0, yB, z + h], 0.02, col); if ((!connAt(nl, true) || !landRight(nl)) && !noRack(nl, "H")) rod([x1, yF, z + h], [x1, yB, z + h], 0.02, col); }); }
  // anslutningsbryggor + kopplingar mot ställning eller hiss
  [[true, x1, 1], [false, x0, -1]].forEach(([right, xe, sg]) => { for (let k = 1; k <= nl; k++) { if (!connAt(k, right)) continue; const z = zl(k);
    const bl = brAt(k, right);
    [yF + 0.12, yB - 0.12].forEach(y => { rod([xe, y, z + 0.04], [xe + sg * (bl + 0.12), y, z + 0.04], 0.022, EDGE); c.box("#6b7280", xe + sg * (bl + 0.12), y, z + 0.04, 0.06, 0.09, 0.09, null, 0.004, SMM); });   // koppling mot grannen
    if (bl > 0.05) { const cx = xe + sg * bl / 2; c.box(DECK, cx, 0, z + 0.045, bl, B - 0.1, 0.03, null, 0.006, { metal: 0.7, rough: 0.45 }); [0.5, 1.0].forEach((h, hi) => { rod([xe, yF, z + h], [xe + sg * bl, yF, z + h], 0.016, hi ? acc : STE); rod([xe, yB, z + h], [xe + sg * bl, yB, z + h], 0.016, hi ? acc : STE); }); } } });
  // förankring mot fasaden (baksidan) vid var 2:a nivå
  if (ank) for (let k = 2; k <= nl; k += 2) [x0, x1].forEach(x => smTie(c, x, yB, zl(k), smN(p, "avst", 0.5)));
  // skydd på de utsatta sidorna
  if (skydd !== "Inget") { const col = skydd === "Nät" ? "#16a34a" : "#e5e7eb", mat = skydd === "Nät" ? { transp: 0.55, rough: 1 } : { transp: 0.25, rough: 1 }, hh = H + 1.05, zc = hh / 2;
    c.box(col, 0, yF - 0.05, zc, L + 0.05, 0.01, hh, null, 0, mat);
    if (!cL) c.box(col, x0 - 0.04, 0, zc, 0.01, B + 0.05, hh, null, 0, mat); if (!cR) c.box(col, x1 + 0.04, 0, zc, 0.01, B + 0.05, hh, null, 0, mat); }
  // entré: grind med kätting, skylt och belysning
  if (grind) { const gx = dirRight(0) ? x0 - 0.02 : x1 + 0.02, gy = fy(0); c.box("#ef4444", gx, gy, 0.55, 0.02, sw, 1.0, null, 0, { transp: 0.45, rough: 0.6 }); c.box("#f8fafc", gx - 0.01, gy, 0.95, 0.015, sw, 0.1, null, 0, SMLIT); c.box("#f8fafc", gx - 0.01, gy, 0.65, 0.015, sw, 0.1, null, 0, SMLIT); }
  if (skylt) { c.rod("#6b7280", [x0 + 0.5, yF - 0.04, 0.2], [x0 + 0.5, yF - 0.04, 1.75], 0.015, 0.015, 6, SMM); c.box(SM_YEL, x0 + 0.5, yF - 0.07, 1.55, 0.5, 0.012, 0.36, null, 0.006, SMLIT); c.box("#111827", x0 + 0.5, yF - 0.08, 1.55, 0.36, 0.006, 0.05, null, 0, SMLIT); c.box("#111827", x0 + 0.5, yF - 0.08, 1.45, 0.28, 0.006, 0.04, null, 0, SMLIT); c.box("#111827", x0 + 0.5, yF - 0.08, 1.65, 0.2, 0.006, 0.04, null, 0, SMLIT); }
  if (ljus) for (let k = 1; k <= nl; k++) { if (off(k, 1)) continue; const right = landRight(k), x = right ? x1 : x0, z = zl(k) + 1.25; c.box("#374151", x, 0, z, 0.1, 0.1, 0.08, null, 0.01, SMM); c.box("#fff7cc", x, 0, z - 0.05, 0.08, 0.08, 0.03, null, 0, SMLIT); }
  if (tak) { c.box("#64748b", 0, 0, H + 1.16, L + 0.5, B + 0.6, 0.03, null, 0.01, { transp: 0.35, metal: 0.6, rough: 0.4 }); [x0, x1].forEach(x => [yF, yB].forEach(y => rod([x, y, H + 1.0], [x, y, H + 1.14], 0.02, "#64748b"))); }
  c.card({ title: String(p.name || "Trapptorn"), icon: "box", color: "#475569", left: ["m", smFmt(H, 1)], rows: [["Höjd × yta", `${smFmt(H, 1)} × ${smFmt(L, 2)} × ${smFmt(B, 2)} m`], ["Våningar / steg", `${nl} st · ${nl * nst} st`], ["Stigning", `${Math.round(rise * 1000)} mm · ${Math.round(G.deg)}°`], ["Anslutning", conn]], b0: yF - 0.9, zb: H + 1.4 });
}
const trapptornCalc = p => {
  const G = trapptornGeo(p), stege = smF(p, "trapptyp", "Trapp") === "Stege", off = smDeckOff(p); let nd = 0; for (let k = 1; k <= G.nl; k++) if (!off(k, 1)) nd++;
  return [["Höjd", smFmt(G.H, 1) + " m"], ["Våningar", `${G.nl} st à ${smFmt(G.vh, 1)} m`], ...(stege ? [["Upp-/nedgång", "Stege"]] : [["Steg", `${G.nl * G.nst} st à ${Math.round(G.rise * 1000)} mm`], ["Stegdjup", Math.round(G.run * 1000) + " mm"], ["Lutning", Math.round(G.deg) + "°" + (G.deg > 45 ? " – brant, förläng tornet" : "")], ["Trappbredd", smFmt(G.sw, 2) + " m"]]),
    ["Vilplan", `${nd} st (${smFmt(nd * G.land * G.B, 1)} m²)`], ["Vilplanets sida", (() => { const fl = smF(p, "entre", "Vänster") === "Höger", r = [], l = []; for (let k = 1; k <= G.nl; k++) (((k - 1) % 2 === 0) !== fl ? r : l).push(k); return `höger: ${r.join(", ") || "–"} · vänster: ${l.join(", ") || "–"}`; })()], ["Stolpar", `${(Math.max(1, Math.ceil(G.L / 3.2)) + 1) * (Math.max(1, Math.ceil(G.B / 3.2)) + 1)} st`]];
};
if (typeof SM !== "undefined") SM.trapptorn = { group: "Etablering", label: "Trapptorn", color: "#eab308", L: 3.6, B: 1.5, H: 8, icon: "box", calc: trapptornCalc, build: trapptornBuild,
  fields: [["H", "Höjd", "range", 8, { min: 2, max: 60, step: 0.5, unit: "m", dim: true }], ["L", "Längd", "range", 3.6, { min: 2, max: 20, step: 0.07, unit: "m", dim: true }], ["B", "Bredd (djup)", "range", 1.5, { min: 1, max: 12, step: 0.05, unit: "m", dim: true }],
    ["anslut", "Ansluter mot ställning/hiss", [["Ingen", "Ingen"], ["Vänster", "Vänster"], ["Höger", "Höger"], ["Båda", "Båda"]], "Ingen", { seg: true }], ["anplan", "Anslutningsplan", [["alla", "Alla våningar"], ["var2", "Varannan"], ["topp", "Bara överst"]], "alla"], ["entre", "Entré (första flygningen börjar)", ["Vänster", "Höger"], "Vänster", { seg: true }], ["anvan", "Brygga på våningar, sida och längd (t.ex. 1, 3H, 5V, 5H=1.2 – längd i m från hissen/ställningen; tomt = enligt plan)", "text", ""], ["brygga", "Brygga till grannen", "range", 0.4, { min: 0, max: 1.5, step: 0.05, unit: "m" }],
    ["vh", "Våningshöjd", "range", 2, { min: 1, max: 4, step: 0.01, unit: "m" }], ["trapptyp", "Upp-/nedgång", ["Trapp", "Stege"], "Trapp", { seg: true }], ["tbr", "Trappbredd", SM_TT_BR, "0.75"], ["skydd", "Skydd", [["Inget", "Inget"], ["Nät", "Nät"], ["Presenning", "Presenning"]], "Nät", { seg: true }],
    ["ank", "Förankring mot vägg", ["Ja", "Nej"], "Ja", { seg: true }], ["avst", "Avstånd till vägg", "range", 0.5, { min: 0.2, max: 3, step: 0.05, unit: "m" }], ["grind", "Grind i entrén", ["Ja", "Nej"], "Ja", { seg: true }], ["skylt", "Skylt vid entrén", ["Ja", "Nej"], "Ja", { seg: true }], ["ljus", "Belysning", ["Ja", "Nej"], "Nej", { seg: true }],
    ["spark", "Sparkplåt", ["Ja", "Nej"], "Ja", { seg: true }], ["diag", "Diagonalstag", ["Ja", "Nej"], "Ja", { seg: true }], ["tak", "Skyddstak överst", ["Inget", "Tak"], "Inget", { seg: true }], ["fot", "Lastfördelande plankor", ["Inget", "Plankor"], "Inget", { seg: true }],
    ...(typeof SM_UTAN_FIELD !== "undefined" ? [["utan", "Ta bort vilplan (våning – t.ex. 3, 2-4)", "text", ""], ...SM_UTAN_EXTRA("F B V H I")] : []), ["_calc", "Beräknat", "calc"]],
  groups: [["Mått", ["H", "L", "B"]], ["Ansluta", ["entre", "anslut", "anplan", "anvan", "brygga"]], ["Alternativ", ["vh", "trapptyp", "tbr", "skydd", "ank", "avst", "grind", "skylt", "ljus", "spark", "diag", "tak", "fot", "utan", ...(typeof SM_UTAN_KEYS !== "undefined" ? SM_UTAN_KEYS : [])], "fold"], ["Beräknat", ["_calc"]]] };
