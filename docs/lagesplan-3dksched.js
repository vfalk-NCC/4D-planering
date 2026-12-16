/* Tidplan till skylten (Victor 2026-12-16: "Skulle vi kunna bygga ett verktyg för att anpassa tidplanen till att se så bra ut som möjligt
   på bilden?"). En Excel-export ur P6 eller Powerproject (eller en CSV) ritas om till en egen, luftig Gantt som är gjord för att läsas
   på en skylt i Trimble Connect:
   – bara perioden som spelar roll (från den här veckan och några veckor framåt), bara områden med arbete i perioden
   – korta namn: delen som upprepar gruppens namn tas bort ("742 Sikthall - Concrete works - Kontrefor J14 - Part 2 - Casting" → "Casting")
   – omslagsgrupper utan egna aktiviteter (Huvudtidplan › Work in Progress › Focus Areas) hoppas över
   – detaljnivå: djupare rader slås ihop till en summastapel för sin grupp
   – textstorleken väljs så stor som bredden tillåter, och bildens bredd på skylten sätts så att texten får en vald höjd i meter
   – få, platta färger (en per område) och all text som riktig vektortext (c.img.text), så IFC-filen blir liten och skarp.
   Den inlästa tidplanen sparas bredvid bilden (comment_images/…_tidplan.json) med inställningarna i c.img.sched, så den kan ritas om
   (t.ex. nästa vecka) utan att Excel-filen läses in igen. */

const L3KS_W = 3200;   // bildens bredd i bildpunkter (samma som en PDF-sida)
const L3KS_PAL = ["#2f7bff", "#0f9d8a", "#e08a00", "#7c5cff", "#e0445a", "#0b8bd1", "#6a9a1f", "#c2410c"];
// Få färger i bakgrunden: varje färg blir ett lager i IFC-filen och ljusa nyanser nära vitt slås annars ihop med vitt.
// Helger, rutnät och områdenas rader delar därför en ljus ton, och veckolinjerna en mellanton.
const L3KS_INK = "#1b2a3d", L3KS_MUTE = "#5d6f86", L3KS_GRID = "#dfe6ef", L3KS_WEND = "#dfe6ef", L3KS_MID = "#aab6c6", L3KS_TODAY = "#e0244a";
const L3KS_DEF = { merge: true, layout: "list", ncol: 0, noise: null, start: "week", from: "", weeks: 3, depth: 0, hideDone: true, cols: { id: false, start: true, finish: true, dur: false }, colorBy: "grp", title: "", textCm: 12, strip: "", skip: [] };
const L3KS_MON = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const l3ksDay = 864e5;

/* ---- Läsa tidplanen ------------------------------------------------------------------------------------------------ */
async function l3ksXlsx() {
  if (window.XLSX) return window.XLSX;
  await loadScript(typeof XLSX_URL !== "undefined" ? XLSX_URL : "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js");
  if (!window.XLSX) throw new Error("Excel-läsaren kunde inte laddas");
  return window.XLSX;
}
/* Datum ur en cell: Date, Excel-serienummer eller text ("2026-11-26 04:00 A", "26-Nov-26", "26.11.2026"). Klockslag 00:00 i Slut betyder
   att aktiviteten slutar dagen innan (P6 skriver slutet som midnatt efter sista dagen). */
function l3ksDate(v, end) {
  if (v == null || v === "") return null;
  let d = null;
  if (v instanceof Date) d = new Date(v.getTime());
  else if (typeof v === "number" && v > 20000 && v < 80000) d = new Date(Math.round((v - 25569) * l3ksDay));
  else {
    const s = String(v).trim();
    let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
    if (m) d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
    else if ((m = s.match(/(\d{1,2})[-\s]([A-Za-zåäöÅÄÖ]{3})[a-zåäö]*[-\s](\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?/))) {
      const mi = ["jan", "feb", "mar", "apr", "ma", "jun", "jul", "aug", "sep", "o", "nov", "dec"].findIndex(x => m[2].toLowerCase().startsWith(x === "ma" ? "ma" : x === "o" ? "o" : x));
      const yy = +m[3] < 100 ? 2000 + +m[3] : +m[3];
      if (mi >= 0) d = new Date(yy, m[2].toLowerCase().startsWith("maj") || m[2].toLowerCase().startsWith("may") ? 4 : m[2].toLowerCase().startsWith("mar") ? 2 : mi, +m[1], +(m[4] || 0), +(m[5] || 0));
    } else if ((m = s.match(/(\d{1,2})[./](\d{1,2})[./](\d{2,4})/))) d = new Date(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1]);
  }
  if (!d || isNaN(d)) return null;
  // Celler från SheetJS (cellDates) kan ligga några sekunder fel – runda till minut.
  d = new Date(Math.round(d.getTime() / 6e4) * 6e4);
  if (end && d.getHours() === 0 && d.getMinutes() === 0) d = new Date(d.getTime() - 6e4);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
/* Rader ur bladet: rubrikraden letas upp (Activity Name / Aktivitet / Namn, Start, Finish/Slut). Gruppernas nivå kommer från en
   kolumn som "Outline level"/"Nivå" om den finns, annars från indraget i första kolumnen (P6 skriver två blanksteg per nivå). */
function l3ksParseRows(aoa) {
  const norm = v => String(v == null ? "" : v).trim().toLowerCase();
  let hr = -1, col = {};
  for (let r = 0; r < Math.min(aoa.length, 30) && hr < 0; r++) {
    const row = aoa[r] || [], c = {};
    row.forEach((v, i) => {
      const t = norm(v);
      if (!t) return;
      if (c.name == null && /^(activity name|task name|aktivitet(snamn)?|namn|name|beskrivning|description)$/.test(t)) c.name = i;
      else if (c.id == null && /^(activity id|task id|id|aktivitets-?id|nr|wbs)$/.test(t)) c.id = i;
      else if (c.start == null && /^(start|startdatum|start date|planned start|early start|tidig start|bl start)$/.test(t)) c.start = i;
      else if (c.fin == null && /^(finish|slut|slutdatum|finish date|end|end date|planned finish|early finish|tidigt slut)$/.test(t)) c.fin = i;
      else if (c.as == null && /actual start|faktisk start/.test(t)) c.as = i;
      else if (c.af == null && /actual finish|faktiskt slut/.test(t)) c.af = i;
      else if (c.dur == null && /dur|varaktighet|längd/.test(t)) c.dur = i;
      else if (c.lvl == null && /outline level|nivå|level$/.test(t) && !/^!/.test(t)) c.lvl = i;
      else if (c.pct == null && /% complete|färdig|% klar|complete %/.test(t)) c.pct = i;
    });
    if (c.start != null && c.fin != null && (c.name != null || c.id != null)) { hr = r; col = c; }
  }
  if (hr < 0) throw new Error("hittar ingen rubrikrad med Namn, Start och Slut");
  if (col.name == null) col.name = col.id;
  const first = Math.min(...[col.id, col.name].filter(v => v != null));
  const rows = [];
  for (let r = hr + 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    const raw0 = row[first] == null ? "" : String(row[first]);
    const s = l3ksDate(row[col.start]), f = l3ksDate(row[col.fin], true);
    const nm = String(row[col.name] == null ? "" : row[col.name]).trim();
    const ind = raw0.length - raw0.replace(/^[\s ]+/, "").length;
    const lvl = col.lvl != null && Number.isFinite(+row[col.lvl]) ? +row[col.lvl] : Math.floor(ind / 2);
    if ((s == null && f == null) || (!nm && col.name !== first && raw0.trim())) {
      // Grupprad (P6: bara första kolumnen ifylld – WBS-rader kan ha summadatum, men har aldrig aktivitetsnamn).
      const g = (nm && col.name !== first ? "" : nm) || raw0.trim();
      if (g) rows.push({ k: "g", lvl, n: g });
      continue;
    }
    if (!nm && !raw0.trim()) continue;
    const af = col.af != null ? l3ksDate(row[col.af], true) : null, as = col.as != null ? l3ksDate(row[col.as]) : null;
    const pct = col.pct != null ? parseFloat(String(row[col.pct]).replace(",", ".")) : NaN;
    const isA = v => /\bA\s*$/.test(String(v || "").trim());   // P6 i text: "2026-12-04 00:00 A" = faktiskt datum
    const done = af != null || isA(row[col.fin]) || pct >= 100;
    rows.push({ k: "a", lvl, id: col.id != null && col.id !== col.name ? String(row[col.id] || "").trim() : "", n: nm || raw0.trim(), s: s != null ? s : f, f: f != null ? f : s, dur: col.dur != null ? String(row[col.dur] || "").trim() : "", done: !!done, act: as != null || isA(row[col.start]) });
  }
  if (!rows.some(r => r.k === "a")) throw new Error("hittar inga aktiviteter med datum");
  return rows;
}
async function l3ksReadFile(file) {
  const X = await l3ksXlsx();
  const wb = X.read(new Uint8Array(await file.arrayBuffer()), { type: "array", cellDates: true });
  let best = null, err = null;
  for (const sn of wb.SheetNames) {
    const aoa = X.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: null, blankrows: false });
    try { const rows = l3ksParseRows(aoa); if (!best || rows.length > best.rows.length) best = { sheet: sn, rows }; } catch (e) { err = err || e; }
  }
  if (!best) throw err || new Error("tom arbetsbok");
  return { name: (file.name || "Tidplan").replace(/\.[^.]+$/, ""), rows: best.rows, at: new Date().toISOString() };
}

/* ---- Trädet: grupper, korta namn och omslag -------------------------------------------------------------------------- */
const l3ksTok = s => String(s || "").split(/\s+[-–]\s+/).map(t => t.trim()).filter(Boolean);
const l3ksKey = t => t.toLowerCase().replace(/\s+/g, " ").replace(/\s*\/\s*/g, "/");
/* Det som upprepar förälderns namn tas bort ord för ord (" - " skiljer delarna); "Ta bort ur namnen" tar bort valfria delar överallt. */
function l3ksShort(name, parentName, strip) {
  // Brusorden tas bort först, så att jämförelsen med föräldern inte stannar på dem.
  const t0 = l3ksTok(name), keep = t0.filter(x => !(strip || []).includes(l3ksKey(x)));
  let t = keep.length ? keep : t0;
  const p = l3ksTok(parentName).map(l3ksKey).filter(x => !(strip || []).includes(x));
  const same = (a, b) => a === b || (a.length > 5 && (b.startsWith(a + " ") || b.startsWith(a + "(")));
  let i = 0; while (i < p.length && i < t.length - 1 && same(l3ksKey(t[i]), p[i])) i++;
  // Även när föräldern stavas lite annorlunda: delar som finns någonstans i föräldern tas bort först i namnet.
  while (i < t.length - 1 && p.some(q => same(l3ksKey(t[i]), q))) i++;
  t = t.slice(i);
  return t.join(" – ") || String(name || "");
}
/* Ord som bara är brus i namnen (t.ex. "Concrete works" mitt i nästan varje rad): delar som står i minst 4 namn och en femtedel av dem,
   aldrig sist i ett namn och utan siffror. De föreslås i dialogen och tas bort tills man bockar ur dem. */
function l3ksNoise(data) {
  const cnt = new Map(), last = new Set(); let n = 0;
  data.rows.forEach(r => { const t = l3ksTok(r.n); if (t.length < 2) return; n++; last.add(l3ksKey(t[t.length - 1])); new Set(t.slice(1, -1).map(x => x)).forEach(x => { const k = l3ksKey(x); const e = cnt.get(k) || { t: x, n: 0 }; e.n++; cnt.set(k, e); }); });
  return [...cnt.entries()].filter(([k, e]) => e.n >= Math.max(4, n * 0.2) && !last.has(k) && !/\d/.test(k)).sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([k, e]) => ({ k, t: e.t, n: e.n }));
}
function l3ksTree(data, opt) {
  const noise = opt.noise == null ? l3ksNoise(data).map(x => x.k) : opt.noise;
  const strip = [...noise, ...String(opt.strip || "").split(/[,;\n]/).map(s => l3ksKey(s.trim())).filter(Boolean)];
  const root = { k: "g", n: "", kids: [], lvl: -1, path: "" }, st = [root];
  data.rows.forEach(r => {
    while (st.length > 1 && st[st.length - 1].lvl >= r.lvl) st.pop();
    const par = st[st.length - 1];
    if (r.k === "g") {
      const g = { k: "g", n: r.n, lvl: r.lvl, kids: [], par, path: par.path + "/" + r.n };
      par.kids.push(g); st.push(g);
    } else par.kids.push({ ...r, par });
  });
  // Omslag: en grupp med bara en undergrupp och inga egna aktiviteter hoppas över (Huvudtidplan › Work in Progress › Focus Areas).
  let top = root;
  while (top.kids.length === 1 && top.kids[0].k === "g") top = top.kids[0];
  const fix = (g, d, pName) => {
    g.depth = d; g.sn = d === 0 ? "" : l3ksShort(g.n, pName, strip);
    g.kids.forEach(k => { if (k.k === "g") fix(k, d + 1, g.n); else { k.depth = d + 1; k.sn = l3ksShort(k.n, g.n, strip); } });
  };
  fix(top, 0, "");
  return top;
}
/* Periodens första dag: måndagen i den här veckan, nästa vecka eller ett valt datum. */
function l3ksFrom(opt) {
  const now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (opt.start === "date" && opt.from) { const d = l3ksDate(opt.from); if (d != null) return d; }
  const mon = new Date(t0.getTime() - ((t0.getDay() + 6) % 7) * l3ksDay);
  return new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + (opt.start === "next" ? 7 : 0)).getTime();
}
const l3ksWeek = t => { const d = new Date(t), x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), dn = (x.getUTCDay() + 6) % 7; x.setUTCDate(x.getUTCDate() - dn + 3); const y0 = new Date(Date.UTC(x.getUTCFullYear(), 0, 4)); return 1 + Math.round(((x - y0) / l3ksDay - 3 + ((y0.getUTCDay() + 6) % 7)) / 7); };
const l3ksDstr = t => { const d = new Date(t); return `${d.getDate()} ${L3KS_MON[d.getMonth()]}`; };

/* Raderna som ritas: grupper och aktiviteter som har något i perioden, upp till vald detaljnivå (djupare slås ihop till summastapel). */
function l3ksRows(top, opt, t0, t1) {
  const skip = new Set(opt.skip || []);
  const today = new Date(); const tday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  // Exporten saknar faktiska datum (inga A-datum, inget % klart): det som enligt planen är avslutat räknas som klart, inte försenat.
  const noAct = !l3ksHasAct(top), isDone = a => a.done || (noAct && a.f < tday);
  const actIn = a => a.f >= t0 && a.s <= t1 && !(opt.hideDone && isDone(a) && a.f < tday);
  const span = g => { let s = Infinity, f = -Infinity, n = 0, dn = 0; const walk = x => x.kids.forEach(k => { if (k.k === "g") { if (!skip.has(k.path)) walk(k); } else if (actIn(k)) { s = Math.min(s, k.s); f = Math.max(f, k.f); n++; if (k.done) dn++; } }); walk(g); return n ? { s, f, n, done: dn === n } : null; };
  const out = [];
  const maxD = opt.depth > 0 ? opt.depth : 99;
  let ci = 0;
  const walk = (g, col) => {
    g.kids.forEach(k => {
      if (k.k === "g") {
        if (skip.has(k.path)) return;
        const sp = span(k); if (!sp) return;
        const c2 = k.depth === 1 ? (opt.colorBy === "one" ? L3KS_PAL[0] : L3KS_PAL[ci++ % L3KS_PAL.length]) : col;
        const roll = k.depth >= maxD;
        out.push({ k: "g", d: k.depth, n: k.sn, s: sp.s, f: sp.f, col: c2, roll, cnt: sp.n, done: sp.done, path: k.path });
        if (!roll) walk(k, c2);
      } else if (actIn(k)) out.push({ k: "a", d: k.depth, n: k.sn, id: k.id, s: k.s, f: k.f, dur: k.dur, done: isDone(k), col });
    });
  };
  walk(top, L3KS_PAL[0]);
  return out;
}
function l3ksHasAct(top) { if (top._act != null) return top._act; let a = false; const w = g => g.kids.forEach(k => { if (k.k === "g") w(k); else if (k.done || k.act) a = true; }); w(top); return (top._act = a); }
/* Hur många rader varje detaljnivå ger – för "Auto": den djupaste nivån som får plats på ungefär 40 rader. */
function l3ksAutoDepth(top, opt, t0, t1) {
  let best = 1;
  for (let d = 1; d <= 8; d++) { const n = l3ksRows(top, { ...opt, depth: d }, t0, t1).length; if (n <= 40) best = d; else break; }
  return best;
}
/* Gruppträdet för urvalet i dialogen (bara grupper med något i perioden). */
function l3ksGroups(top, opt, t0, t1) {
  const out = [];
  const walk = g => g.kids.forEach(k => { if (k.k !== "g") return; const n = l3ksRows({ kids: [k] }, { ...opt, skip: [] }, t0, t1).filter(r => r.k === "a" || r.roll).length; if (!n && !(opt.skip || []).includes(k.path)) return; out.push({ path: k.path, n: k.sn, d: k.depth, cnt: n }); if (k.depth < 2) walk(k); });
  walk(top);
  return out;
}

/* ---- Ritningen ------------------------------------------------------------------------------------------------------- */
const l3ksMix = (hex, a) => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, m = v => Math.round(255 - (255 - v) * a); return "#" + [m(r), m(g), m(b)].map(v => v.toString(16).padStart(2, "0")).join(""); };
function l3ksRender(data, opt0) {
  const opt = { ...L3KS_DEF, ...opt0, cols: { ...L3KS_DEF.cols, ...(opt0.cols || {}) } };
  const top = l3ksTree(data, opt);
  const t0 = l3ksFrom(opt), days = Math.max(7, Math.round(opt.weeks * 7)), t1 = t0 + (days - 1) * l3ksDay;
  const depth = opt.depth > 0 ? opt.depth : l3ksAutoDepth(top, opt, t0, t1);
  const rows = l3ksRows(top, { ...opt, depth }, t0, t1);
  if (opt.layout === "list") return l3ksList(data, opt, rows, { top, t0, t1, days, depth });
  const W = L3KS_W, font = (w, px) => `${w} ${px}px ${IFC_CT.font}`;
  const m = document.createElement("canvas").getContext("2d");
  const tw = (s, px, w = 400) => { m.font = font(w, px); return m.measureText(s).width; };
  const cols = opt.cols, dateW = px => tw("30 sep", px) + px * 1.1;
  const nameW = px => Math.max(tw("Aktivitet", px, 700), ...rows.map(r => tw(r.n, px, r.k === "g" && !r.roll ? 700 : 400) + (r.d - 1) * px * 1.1)) + px * 2.1;
  const idW = px => cols.id ? Math.max(tw("ID", px, 700), ...rows.map(r => tw(r.id || "", px))) + px * 1.2 : 0;
  const durW = px => cols.dur ? Math.max(tw("Tid", px, 700), ...rows.map(r => tw(r.dur || "", px))) + px * 1.2 : 0;
  const fixedW = px => px * 1.2 * 2 + idW(px) + Math.min(nameW(px), W * 0.34) + (cols.start ? dateW(px) : 0) + (cols.finish ? dateW(px) : 0) + durW(px);
  // Textstorleken: så stor som bredden tillåter. En dag behöver minst ~1,5 radhöjd för sitt datum; långa perioder visar bara veckor.
  const perDay = days <= 28 ? 1.55 : days <= 56 ? 0.5 : 0.25;
  let f = 64;
  while (f > 18 && fixedW(f) + days * perDay * f > W) f -= 1;
  const rh = Math.round(f * 1.8), pad = Math.round(f * 1.2);
  const title = String(opt.title || "").trim() || `Tidplan v.${l3ksWeek(t0)}${days > 7 ? "–" + l3ksWeek(t1) : ""}`;
  const titleH = Math.round(f * 2.9), hdrH = Math.round(f * (days <= 28 ? 3.4 : 1.9));
  const H = titleH + hdrH + rows.length * rh + pad + Math.round(f * 0.4);
  const mk = () => { const cv = document.createElement("canvas"); cv.width = W; cv.height = Math.max(200, H); const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, W, cv.height); return [cv, g]; };
  const [cb, g] = mk();
  const text = [];
  // Text: mäts med samma typsnitt som IFC-exporten och kortas med … om den inte får plats.
  const T = (s, x, y, px, col, w = 400, maxW = Infinity, align = "l") => {
    s = String(s || ""); if (!s) return;
    let ww = tw(s, px, w);
    if (ww > maxW) { while (s.length > 1 && tw(s + "…", px, w) > maxW) s = s.slice(0, -1); s = s.replace(/[\s–-]+$/, "") + "…"; ww = tw(s, px, w); }
    const x0 = align === "c" ? x - ww / 2 : align === "r" ? x - ww : x;
    text.push({ s, x: +x0.toFixed(1), y: +y.toFixed(1), h: px, w: +ww.toFixed(1), c: col, ...(w >= 600 ? { b: 1 } : {}) });
  };
  const R = (x, y, w, h, col, r = 0) => { g.fillStyle = col; if (!r) { g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); return; } g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  // Kolumner
  const x0 = pad, xId = x0, xName = xId + idW(f), wName = Math.min(nameW(f), W * 0.34), xS = xName + wName, xF = xS + (cols.start ? dateW(f) : 0), xD = xF + (cols.finish ? dateW(f) : 0), xT = xD + durW(f) + f * 0.4;
  const tlW = W - pad - xT, dW = tlW / days, X = t => xT + ((t - t0) / l3ksDay) * dW;
  const yH = titleH, yR = titleH + hdrH, line = Math.max(3, Math.round(f * 0.07));
  // Rubrik
  T(title, x0, titleH * 0.62, Math.round(f * 1.55), L3KS_INK, 700, W * 0.6);
  const now = new Date();
  T(`${data.name ? data.name.slice(0, 60) + " · " : ""}utdrag ${now.getDate()} ${L3KS_MON[now.getMonth()]} ${now.getFullYear()}`, W - pad, titleH * 0.62, Math.round(f * 0.8), L3KS_MUTE, 400, W * 0.38, "r");
  // Helger och tidsaxel
  for (let i = 0; i < days; i++) { const t = t0 + i * l3ksDay, wd = new Date(t).getDay(); if (wd === 0 || wd === 6) R(X(t), yH, dW, hdrH + rows.length * rh, L3KS_WEND); }
  R(x0, yH + hdrH - line, W - pad * 2, line, L3KS_INK);
  for (let i = 0; i <= days; i++) {
    const t = t0 + i * l3ksDay, wd = new Date(t).getDay();
    if (wd === 1 || i === 0 || i === days) R(X(t) - line / 2, yH, line, hdrH + rows.length * rh, L3KS_MID);
    else if (days <= 28) R(X(t) - line / 2, yH + hdrH, line, rows.length * rh, L3KS_GRID);
  }
  for (let i = 0; i < days; i++) {
    const t = t0 + i * l3ksDay, d = new Date(t), wd = d.getDay();
    if (wd === 1 || i === 0) {
      const wEnd = Math.min(days, i + (wd === 1 ? 7 : (8 - wd) % 7 || 7));
      const cx = (X(t) + X(t0 + wEnd * l3ksDay)) / 2;
      const lab = days <= 56 ? `v.${l3ksWeek(t)} · ${l3ksDstr(t)}` : `v.${l3ksWeek(t)}`;
      T(tw(lab, Math.round(f * 0.9), 700) < (wEnd - i) * dW - f * 0.4 ? lab : `v.${l3ksWeek(t)}`, cx, yH + f * 1.25, Math.round(f * 0.9), L3KS_INK, 700, (wEnd - i) * dW - f * 0.3, "c");
    }
    const isToday = t === new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime();
    if (days <= 28) T(String(d.getDate()), X(t) + dW / 2, yH + hdrH - f * 0.55, Math.round(f * 0.85), isToday ? "#ffffff" : wd === 0 || wd === 6 ? L3KS_MUTE : L3KS_INK, isToday ? 700 : 400, dW, "c");
  }
  // Kolumnrubriker
  const hy = yH + hdrH - f * 0.55, hp = Math.round(f * 0.85);
  if (cols.id) T("ID", xId, hy, hp, L3KS_MUTE, 700);
  T("Aktivitet", xName + f * 0.7, hy, hp, L3KS_MUTE, 700);
  if (cols.start) T("Start", xS, hy, hp, L3KS_MUTE, 700);
  if (cols.finish) T("Slut", xF, hy, hp, L3KS_MUTE, 700);
  if (cols.dur) T("Tid", xD, hy, hp, L3KS_MUTE, 700);
  // Raderna
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const stCol = r => r.done ? "#9aa8b9" : r.s <= today && r.f >= today ? "#0f9d8a" : r.f < today ? "#e0445a" : "#2f7bff";
  rows.forEach((r, i) => {
    const y = yR + i * rh, cy = y + rh / 2, base = y + rh / 2 + f * 0.36;
    const col = opt.colorBy === "status" ? stCol(r) : r.col;
    if (r.k === "g" && r.d === 1) { R(x0, y, W - pad * 2, rh, L3KS_WEND); if (opt.colorBy !== "status") R(x0, y, Math.round(f * 0.28), rh, r.col); }
    if (i > 0 && r.k === "g" && r.d === 1) R(x0, y - line / 2, W - pad * 2, line, L3KS_MID);
    const ind = (r.d - 1) * f * 1.1 + f * 0.7, ink = r.k === "a" && r.done ? L3KS_MUTE : L3KS_INK;
    if (cols.id && r.id) T(r.id, xId, base, f, L3KS_MUTE, 400, idW(f) - f * 0.6);
    T(r.n, xName + ind, base, f, ink, r.k === "g" && !r.roll ? 700 : 400, wName - ind - f * 0.6);
    if (cols.start) T(l3ksDstr(r.s), xS, base, f, L3KS_MUTE, 400, dateW(f));
    if (cols.finish) T(l3ksDstr(r.f), xF, base, f, L3KS_MUTE, 400, dateW(f));
    if (cols.dur && r.dur) T(r.dur, xD, base, f, L3KS_MUTE, 400, durW(f));
    // Stapeln (klipps mot perioden; pilspets där den fortsätter utanför)
    const a = Math.max(t0, r.s), b = Math.min(t1, r.f), xa = X(a) + dW * 0.06, xb = X(b + l3ksDay) - dW * 0.06;
    if (xb <= xa) return;
    if (r.k === "g" && !r.roll) {
      const bh = Math.round(f * 0.42), by = cy - bh / 2;
      R(xa, by, xb - xa, bh, opt.colorBy === "status" ? "#5d6f86" : L3KS_INK, bh * 0.3);
      return;
    }
    const bh = Math.round(r.k === "g" ? f * 0.95 : f * 1.05), by = cy - bh / 2;
    const fill = r.done ? l3ksMix(col, 0.42) : col;
    g.fillStyle = fill; g.beginPath(); g.roundRect(xa, by, xb - xa, bh, Math.min(bh * 0.28, (xb - xa) / 2)); g.fill();
    if (r.s < t0) { g.beginPath(); g.moveTo(xa - f * 0.15, cy); g.lineTo(xa + f * 0.45, by); g.lineTo(xa + f * 0.45, by + bh); g.fill(); }
    if (r.f > t1) { g.beginPath(); g.moveTo(xb + f * 0.15, cy); g.lineTo(xb - f * 0.45, by); g.lineTo(xb - f * 0.45, by + bh); g.fill(); }
  });
  // Idag
  if (today >= t0 && today <= t1) {
    const xt = X(today) + dW * 0.5, yt = days <= 28 ? yH + hdrH - f * 1.45 : yH + hdrH;
    R(xt - line * 0.75, yt, line * 1.5, yR + rows.length * rh - yt, L3KS_TODAY);
    if (days <= 28) R(xt - Math.max(dW * 0.46, f * 0.75), yH + hdrH - f * 1.45, Math.max(dW * 0.92, f * 1.5), f * 1.2, L3KS_TODAY, f * 0.3);
  }
  R(x0, yR + rows.length * rh, W - pad * 2, line, L3KS_INK);
  // Samma bild med texten (visas i 3D-vyn och i dialogens förhandsvisning)
  const [cs, gs] = mk();
  gs.drawImage(cb, 0, 0);
  text.forEach(t => { gs.font = font(t.b ? 700 : 400, t.h); gs.fillStyle = t.c; gs.textBaseline = "alphabetic"; gs.fillText(t.s, t.x, t.y); });
  return { src: cs, base: cb, text, w: W, h: cb.height, kind: "doc", f, rows: rows.length, depth, autoDepth: opt.depth > 0 ? 0 : depth, t0, t1, top, days, groups: l3ksGroups(top, opt, t0, t1) };
}

/* ---- Listläget (Victor 2026-12-16: "vi måste komprimera mer, kanske radbryt om det ser bra ut. Behöver vi verkligen gantten och all text?") ----
   Ingen tidsaxel: per område en rubrik, under den aktiviteterna med datumintervall, en statusprick och namnet radbrutet. Raderna fördelas
   på 1–3 spalter så att bilden blir ungefär liggande A-format, och texten blir stor eftersom inga datumkolumner eller staplar tar plats. */
const L3KS_ST = [["pagar", "#0f9d8a", "Pågår"], ["kommande", "#2f7bff", "Kommande"], ["sen", "#e0445a", "Försenad"], ["klar", "#9aa8b9", "Klar"]];
const l3ksRange = (s, f) => { const a = new Date(s), b = new Date(f); if (s === f) return l3ksDstr(s); return a.getMonth() === b.getMonth() ? `${a.getDate()}–${l3ksDstr(f)}` : `${l3ksDstr(s)} – ${l3ksDstr(f)}`; };
function l3ksList(data, opt, rows0, X) {
  let rows = rows0;
  const W = L3KS_W, font = (w, px) => `${w} ${px}px ${IFC_CT.font}`;
  const m = document.createElement("canvas").getContext("2d");
  const tw = (s, px, w = 400) => { m.font = font(w, px); return m.measureText(s).width; };
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const st = r => r.done ? "klar" : r.s <= today && r.f >= today ? "pagar" : r.f < today ? "sen" : "kommande";
  const wrap = (s, px, w, maxW, maxL = 3) => {
    const words = String(s).split(/\s+/).filter(Boolean), out = []; let cur = "";
    words.forEach(wd => { const t = cur ? cur + " " + wd : wd; if (tw(t, px, w) <= maxW || !cur) cur = t; else { out.push(cur); cur = wd; } });
    if (cur) out.push(cur);
    if (out.length > maxL) { const keep = out.slice(0, maxL); let last = keep[maxL - 1] + " " + out.slice(maxL).join(" "); while (last.length > 1 && tw(last + "…", px, w) > maxW) last = last.slice(0, -1); keep[maxL - 1] = last.replace(/[\s–-]+$/, "") + "…"; return keep; }
    return out;
  };
  // Steg på en rad: en grupp vars rader bara är aktiviteter (Armering, Form, Gjutning, Härdning) blir en rad med gruppens datum och stegen efter varandra.
  if (opt.merge) {
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (r.k === "g" && !r.roll && r.d >= 2) {
        let j = i + 1; const kids = [];
        while (j < rows.length && rows[j].d > r.d) { kids.push(rows[j]); j++; }
        if (kids.length >= 1 && kids.every(k => k.k === "a" && k.d === r.d + 1)) {
          const a = Math.min(...kids.map(k => k.s)), b = Math.max(...kids.map(k => k.f));
          const cur = kids.find(k => !k.done && k.s <= today && k.f >= today);
          out.push({ k: "a", d: r.d, n: r.n, s: a, f: b, done: kids.every(k => k.done), col: r.col, steps: kids, cur });
          i = j - 1; continue;
        }
      }
      out.push(r);
    }
    rows = out;
  }
  const used = new Set(rows.filter(r => r.k === "a" || r.roll).map(st));
  const build = ncol => {
    const pad = Math.round(W * 0.018), gap = Math.round(W * 0.03), colW = (W - pad * 2 - gap * (ncol - 1)) / ncol;
    const f = Math.round(Math.min(64, colW / 26)), lh = Math.round(f * 1.28), dateW = Math.max(...rows.map(r => r.k === "a" || r.roll ? tw(l3ksRange(Math.max(r.s, X.t0 - 9 * l3ksDay), r.f), f * 0.86) : 0), tw("30 dec", f * 0.86)) + f * 0.9;
    // Poster: höjd och innehåll (koordinater relativt postens överkant och spaltens vänsterkant)
    const items = rows.map(r => {
      const ind = Math.max(0, r.d - 2) * f * 0.9;
      if (r.k === "g" && !r.roll) {
        if (r.d === 1) { const px = Math.round(f * 1.12), L = wrap(r.n, px, 700, colW - f * 1.4, 2); return { r, head: 1, px, L, h: Math.round(L.length * px * 1.25 + f * 0.75), gapT: f * 0.55 }; }
        const L = wrap(r.n, f, 700, colW - ind - f * 0.2, 2); return { r, sub: 1, L, ind, h: L.length * lh + Math.round(f * 0.3), gapT: f * 0.3 };
      }
      if (r.steps) {
        const L = wrap(r.n, f, 700, colW - ind - dateW - f * 1.3, 2), sp = Math.round(f * 0.84);
        // Stegens gemensamma början (t.ex. "742 Sikthall – Stödmur Linje I/10-12 –" på alla) tas bort.
        const tk = r.steps.map(k => l3ksTok(k.n.replace(/ – /g, " - "))); let cp = 0;
        while (tk.every(t => t.length > cp + 1 && l3ksKey(t[cp]) === l3ksKey(tk[0][cp]))) cp++;
        const S2 = wrap(tk.map(t => t.slice(cp).join(" – ")).join("  ·  "), sp, 400, colW - ind - dateW - f * 1.3, 3);
        return { r, L, S2, sp, ind, h: L.length * lh + S2.length * Math.round(sp * 1.25) + Math.round(f * 0.4), gapT: f * 0.15 };
      }
      const L = wrap(r.n, f, 400, colW - ind - dateW - f * 1.3); return { r, L, ind, h: L.length * lh + Math.round(f * 0.32), gapT: 0 };
    });
    // Spalter: fyll till ungefär lika höjd, och bryt hellre före en rubrik än mitt i en grupp.
    const total = items.reduce((a, it) => a + it.h + it.gapT, 0), target = total / ncol;
    const colsA = [[]]; let hcur = 0;
    items.forEach((it, i) => {
      const nextHead = it.head || it.sub;
      if (colsA.length < ncol && colsA[colsA.length - 1].length && hcur + it.h > target * (nextHead ? 0.9 : 1.08)) { colsA.push([]); hcur = 0; }
      colsA[colsA.length - 1].push(it); hcur += it.h + (colsA[colsA.length - 1].length > 1 ? it.gapT : 0);
    });
    const titleH = Math.round(f * 2.6), footH = Math.round(f * 1.9);
    // En spalt som börjar mitt i ett område får områdets rubrik igen ("forts.").
    colsA.forEach((c, ci) => { if (!ci || c[0].head) return; let j = items.indexOf(c[0]); while (j > 0 && !items[j].head) j--; if (items[j] && items[j].head) { const h0 = items[j]; const L2 = wrap(h0.r.n + " (forts.)", h0.px, 700, colW - f * 1.4, 2); c.unshift({ ...h0, L: L2, h: Math.round(L2.length * h0.px * 1.25 + f * 0.75) }); } });
    const colH = colsA.map(c => c.reduce((a, it, k) => a + it.h + (k ? it.gapT : 0), 0));
    const H = titleH + Math.max(...colH) + footH + pad + Math.round(f * 0.8);
    return { ncol, pad, gap, colW, f, lh, dateW, colsA, titleH, footH, H };
  };
  let L = null;
  if (opt.ncol > 0) L = build(opt.ncol);
  else for (let n = 1; n <= 3; n++) { const b2 = build(n); if (!L || Math.abs(b2.H / W - 0.62) < Math.abs(L.H / W - 0.62)) L = b2; }
  const { pad, gap, colW, f, lh, dateW, colsA, titleH, footH, H } = L;
  const mk = () => { const cv = document.createElement("canvas"); cv.width = W; cv.height = Math.max(200, Math.round(H)); const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, W, cv.height); return [cv, g]; };
  const [cb, g] = mk(), text = [];
  const T = (s, x, y, px, col, w = 400, align = "l") => { s = String(s || ""); if (!s) return; const ww = tw(s, px, w); text.push({ s, x: +(align === "r" ? x - ww : x).toFixed(1), y: +y.toFixed(1), h: px, w: +ww.toFixed(1), c: col, ...(w >= 600 ? { b: 1 } : {}) }); };
  const R = (x, y, w, h, col, r = 0) => { g.fillStyle = col; g.beginPath(); if (r) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); };
  const line = Math.max(3, Math.round(f * 0.07));
  // Rubrik och periodens datum
  const title = String(opt.title || "").trim() || `Tidplan v.${l3ksWeek(X.t0)}${X.days > 7 ? "–" + l3ksWeek(X.t1) : ""}`;
  T(title, pad, titleH * 0.62, Math.round(f * 1.5), L3KS_INK, 700);
  T(`${l3ksDstr(X.t0)} – ${l3ksDstr(X.t1)} · idag ${l3ksDstr(today)}`, W - pad, titleH * 0.62, Math.round(f * 0.85), L3KS_MUTE, 400, "r");
  R(pad, titleH - line, W - pad * 2, line, L3KS_INK);
  colsA.forEach((col, ci) => {
    const x0 = pad + ci * (colW + gap); let y = titleH + f * 0.35;
    if (ci) R(x0 - gap / 2 - line / 2, titleH + f * 0.4, line, H - titleH - footH - f * 0.6, L3KS_GRID);
    col.forEach((it, k) => {
      if (k) y += it.gapT;
      const r = it.r;
      if (it.head) {
        R(x0, y, colW, it.h - f * 0.2, L3KS_WEND, f * 0.25); if (opt.colorBy !== "status") R(x0, y, Math.round(f * 0.28), it.h - f * 0.2, opt.colorBy === "one" ? L3KS_PAL[0] : r.col);
        it.L.forEach((t, i) => T(t, x0 + f * 0.75, y + f * 0.3 + (i + 1) * it.px * 1.12, it.px, L3KS_INK, 700));
      } else if (it.sub) {
        it.L.forEach((t, i) => T(t, x0 + it.ind, y + f * 0.15 + i * lh + f * 0.98, f, L3KS_INK, 700));
      } else {
        const s2 = st(r), c2 = (L3KS_ST.find(x => x[0] === s2) || L3KS_ST[1])[1], base = y + f * 0.15 + f * 0.98;
        T(l3ksRange(Math.max(r.s, X.t0 - 9 * l3ksDay), r.f), x0 + it.ind, base, Math.round(f * 0.86), s2 === "sen" ? "#c81e3f" : L3KS_MUTE, s2 === "pagar" ? 700 : 400);
        g.fillStyle = c2; g.beginPath(); g.arc(x0 + it.ind + dateW - f * 0.15, base - f * 0.34, f * 0.27, 0, Math.PI * 2); g.fill();
        it.L.forEach((t, i) => T(t, x0 + it.ind + dateW + f * 0.45, base + i * lh, f, r.done ? L3KS_MUTE : L3KS_INK, r.steps ? 700 : 400));
        if (it.S2) it.S2.forEach((t, i) => T(t, x0 + it.ind + dateW + f * 0.45, base + (it.L.length - 1) * lh + (i + 1) * Math.round(it.sp * 1.25) + f * 0.05, it.sp, L3KS_MUTE, 400));
      }
      y += it.h;
    });
  });
  // Teckenförklaring
  const fy = H - pad - footH * 0.35; let fx = pad;
  R(pad, H - pad - footH, W - pad * 2, line, L3KS_GRID);
  L3KS_ST.filter(x => used.has(x[0])).forEach(([, c2, lab]) => { g.fillStyle = c2; g.beginPath(); g.arc(fx + f * 0.3, fy - f * 0.3, f * 0.27, 0, Math.PI * 2); g.fill(); T(lab, fx + f * 0.8, fy, Math.round(f * 0.85), L3KS_MUTE); fx += f * 0.8 + tw(lab, Math.round(f * 0.85)) + f * 1.4; });
  const [cs, gs] = mk(); gs.drawImage(cb, 0, 0);
  text.forEach(t => { gs.font = font(t.b ? 700 : 400, t.h); gs.fillStyle = t.c; gs.fillText(t.s, t.x, t.y); });
  return { src: cs, base: cb, text, w: W, h: cb.height, kind: "doc", f, rows: rows.length, depth: X.depth, t0: X.t0, t1: X.t1, top: X.top, days: X.days, ncol: L.ncol, groups: l3ksGroups(X.top, opt, X.t0, X.t1) };
}

/* ---- Dialogen ------------------------------------------------------------------------------------------------------ */
const l3ksS = { data: null, opt: null, c: null, el: null, R: null, tm: 0 };
/* Öppnar dialogen för kommentaren c. file = en Excel/CSV att läsa in; annars ritas den sparade tidplanen om. */
async function l3ksOpen(c, file) {
  l3ksS.c = c;
  try {
    if (file) { l3Status("Läser tidplanen…"); l3ksS.data = await l3ksReadFile(file); l3ksS.dataPath = null; l3ksS.noise = null; }
    else if (c.img && c.img.sched && c.img.sched.data) { l3Status("Hämtar tidplanen…"); const got = await ghGetFile(token, c.img.sched.data); l3ksS.data = got && got.data; if (!l3ksS.data || !Array.isArray(l3ksS.data.rows)) throw new Error("den sparade tidplanen hittades inte – läs in Excel-filen igen"); l3ksS.dataPath = c.img.sched.data; l3ksS.noise = null; }
    else { l3ksPick(c); return; }
  } catch (e) { l3Status("Kunde inte läsa tidplanen: " + e.message, true); return; }
  l3Status("");
  l3ksS.opt = JSON.parse(JSON.stringify({ ...L3KS_DEF, ...((c.img && c.img.sched && c.img.sched.opt) || {}) }));
  l3ksUi();
}
function l3ksPick(c) {
  const fi = document.createElement("input"); fi.type = "file"; fi.accept = ".xlsx,.xls,.xlsm,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  fi.onchange = () => { if (fi.files && fi.files[0]) l3ksOpen(c, fi.files[0]); };
  fi.click();
}
const l3ksIco = n => (typeof uiIcon === "function" ? uiIcon(n) : "");
function l3ksUi() {
  let el = l3ksS.el;
  if (!el) {
    el = l3ksS.el = document.createElement("div"); el.className = "l3ks"; document.body.appendChild(el);
    el.onkeydown = e => { e.stopPropagation(); if (e.key === "Escape") l3ksClose(); };
    el.onpointerdown = e => { e.stopPropagation(); if (e.target === el) l3ksClose(); };
  }
  const o = l3ksS.opt, esc = escHtml;
  const noise = l3ksS.noise || (l3ksS.noise = l3ksNoise(l3ksS.data)), noiseOn = o.noise == null ? noise.map(x => x.k) : o.noise;
  const seg = (k, vals) => `<div class="l3ks-seg" data-seg="${k}">${vals.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(o[k]) === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
  el.innerHTML = `<div class="l3ks-box" role="dialog" aria-label="Tidplan till skylten">
    <header><span class="l3ks-ic">${l3ksIco("calendar")}</span><div><b>Tidplan till skylten</b><em>${esc(l3ksS.data.name || "")} · ${l3ksS.data.rows.filter(r => r.k === "a").length} aktiviteter</em></div><button type="button" class="l3ks-x" data-a="close" title="Stäng (Esc)">${l3ksIco("x")}</button></header>
    <div class="l3ks-main">
      <aside>
        <section><h4>${l3ksIco("calendar")}Period</h4>
          ${seg("start", [["week", "Den här veckan"], ["next", "Nästa vecka"], ["date", "Datum"]])}
          <div class="l3ks-r" ${o.start === "date" ? "" : "hidden"}><label>Från</label><input type="date" data-o="from" value="${esc(o.from || "")}" /></div>
          <div class="l3ks-r"><label>Veckor</label>${seg("weeks", [[1, "1"], [2, "2"], [3, "3"], [4, "4"], [6, "6"], [8, "8"], [12, "12"]])}</div>
          <label class="l3ks-ck"><input type="checkbox" data-o="hideDone" ${o.hideDone ? "checked" : ""} /> Dölj det som redan är klart</label>
        </section>
        <section><h4>${l3ksIco("sliders")}Utseende</h4>
          <div class="l3ks-r"><label>Form</label>${seg("layout", [["list", "Lista"], ["gantt", "Gantt"]])}</div>
          <div class="l3ks-r" ${o.layout === "list" ? "" : "hidden"}><label>Spalter</label>${seg("ncol", [[0, "Auto"], [1, "1"], [2, "2"], [3, "3"]])}</div>
          <label class="l3ks-ck" ${o.layout === "list" ? "" : "hidden"} title="En grupp som bara består av steg (armering, form, gjutning, härdning) blir en rad med stegen efter varandra"><input type="checkbox" data-o="merge" ${o.merge ? "checked" : ""} /> Stegen på en rad</label>
        </section>
        <section><h4>${l3ksIco("layers")}Detaljnivå</h4>
          <div class="l3ks-r">${seg("depth", [[0, "Auto"], [1, "Område"], [2, "2"], [3, "3"], [4, "4"], [9, "Allt"]])}</div>
          <p class="l3ks-n" data-n="depth"></p>
          <div class="l3ks-grp" data-grp></div>
        </section>
        <section><h4>${l3ksIco("type")}Innehåll</h4>
          <div class="l3ks-r"><label>Rubrik</label><input type="text" data-o="title" value="${esc(o.title || "")}" placeholder="Tidplan v.51–53" /></div>
          <div class="l3ks-r" ${o.layout === "list" ? "hidden" : ""}><label>Kolumner</label><div class="l3ks-chips">${[["id", "ID"], ["start", "Start"], ["finish", "Slut"], ["dur", "Tid"]].map(([k, l]) => `<label class="${o.cols[k] ? "on" : ""}"><input type="checkbox" data-col="${k}" ${o.cols[k] ? "checked" : ""} />${l}</label>`).join("")}</div></div>
          <div class="l3ks-r"><label>${o.layout === "list" ? "Område" : "Färg"}</label>${seg("colorBy", [["grp", "Område"], ["status", "Status"], ["one", "En färg"]])}</div>
          <div class="l3ks-r"><label title="Delar av namnen som ska bort överallt. Förslagen är ord som står mitt i många namn; klicka för att behålla dem.">Ta bort</label><input type="text" data-o="strip" value="${esc(o.strip || "")}" placeholder="Egna ord, skilj med komma" /></div>
          ${noise.length ? `<div class="l3ks-chips l3ks-noise">${noise.map(x => `<label class="${noiseOn.includes(x.k) ? "on" : ""}" title="Står i ${x.n} namn"><input type="checkbox" data-nz="${esc(x.k)}" ${noiseOn.includes(x.k) ? "checked" : ""} />${esc(x.t)}</label>`).join("")}</div>` : ""}
        </section>
        <section><h4>${l3ksIco("ruler")}Storlek på skylten</h4>
          <div class="l3ks-r"><label>Texthöjd</label><input type="range" min="4" max="30" step="1" data-o="textCm" value="${o.textCm}" /><span class="l3ks-v" data-n="cm"></span></div>
          <p class="l3ks-n" data-n="size"></p>
        </section>
      </aside>
      <div class="l3ks-prev"><div class="l3ks-pv" data-pv></div><div class="l3ks-leg" data-leg></div></div>
    </div>
    <footer><span class="l3ks-n" data-n="foot"></span><button type="button" data-a="file">${l3ksIco("upload")}Annan fil…</button><button type="button" data-a="close">Avbryt</button><button type="button" class="pri" data-a="apply">${l3ksIco("check")}Lägg på skylten</button></footer>
  </div>`;
  el.querySelectorAll("[data-seg]").forEach(sg => sg.querySelectorAll("button").forEach(b => { b.onclick = () => { const k = sg.dataset.seg, v = b.dataset.v; o[k] = /^\d+$/.test(v) ? +v : v; if (k === "start" || k === "weeks") o.skip = []; l3ksUi(); }; }));
  el.querySelectorAll("[data-o]").forEach(inp => {
    const k = inp.dataset.o;
    const set = () => { o[k] = inp.type === "checkbox" ? inp.checked : inp.type === "range" ? +inp.value : inp.value; l3ksPreview(); };
    inp.oninput = set; inp.onchange = set;
  });
  el.querySelectorAll("[data-nz]").forEach(inp => { inp.onchange = () => { const cur = new Set(o.noise == null ? noise.map(x => x.k) : o.noise); if (inp.checked) cur.add(inp.dataset.nz); else cur.delete(inp.dataset.nz); o.noise = [...cur]; inp.parentElement.classList.toggle("on", inp.checked); l3ksPreview(); }; });
  el.querySelectorAll("[data-col]").forEach(inp => { inp.onchange = () => { o.cols[inp.dataset.col] = inp.checked; inp.parentElement.classList.toggle("on", inp.checked); l3ksPreview(); }; });
  el.querySelectorAll("[data-a]").forEach(b => { b.onclick = () => ({ close: l3ksClose, apply: l3ksApply, file: () => l3ksPick(l3ksS.c) })[b.dataset.a](); });
  l3ksPreview(true);
  const f = el.querySelector("input,button"); if (f) f.focus({ preventScroll: true });
}
function l3ksPreview(now) {
  clearTimeout(l3ksS.tm);
  if (!now) { l3ksS.tm = setTimeout(() => l3ksPreview(true), 90); return; }
  const el = l3ksS.el; if (!el) return;
  const o = l3ksS.opt, R = l3ksS.R = l3ksRender(l3ksS.data, o);
  const pv = el.querySelector("[data-pv]"); pv.innerHTML = ""; R.src.className = "l3ks-cv"; pv.appendChild(R.src);
  const c = l3ksS.c, k = (typeof l3kTh === "function" ? l3kTh(c) : 0.34) / 0.34;
  const imgW = l3ksImgW(R, o), cm = o.textCm;
  const q = s => el.querySelector(`[data-n="${s}"]`);
  q("cm").textContent = `${cm} cm`;
  q("size").textContent = `Bilden blir ${l3ksM(imgW)} × ${l3ksM(imgW * R.h / R.w)} m på skylten. Skyltens rubrik är ${Math.round(0.34 * k * 100)} cm.`;
  q("depth").textContent = `${R.rows} rader${o.depth === 0 ? ` · nivå ${R.depth} valdes för att få plats` : ""}.`;
  const ratio = R.h / R.w;
  q("foot").innerHTML = ratio > 1.1 ? `<b class="warn">${l3ksIco("alert")}Hög bild (${R.rows} rader) – välj färre veckor, lägre detaljnivå eller bocka ur områden.</b>` : `${R.text.length} texter · ${R.days} dagar · ${l3ksDstr(R.t0)} – ${l3ksDstr(R.t1)}`;
  // Områden att visa (bocka ur för att dölja)
  const gEl = el.querySelector("[data-grp]");
  gEl.innerHTML = R.groups.length ? R.groups.map(g2 => `<label class="d${g2.d}"><input type="checkbox" data-gp="${escHtml(g2.path)}" ${(o.skip || []).includes(g2.path) ? "" : "checked"} /><span>${escHtml(g2.n)}</span><em>${g2.cnt}</em></label>`).join("") : `<p class="l3ks-n">Inget i perioden.</p>`;
  gEl.querySelectorAll("[data-gp]").forEach(cb => { cb.onchange = () => { const s = new Set(o.skip || []); if (cb.checked) s.delete(cb.dataset.gp); else s.add(cb.dataset.gp); o.skip = [...s]; l3ksPreview(); }; });
  const leg = el.querySelector("[data-leg]");
  leg.innerHTML = o.colorBy === "status" ? [["#0f9d8a", "Pågår"], ["#2f7bff", "Kommande"], ["#e0445a", "Försenad"], ["#9aa8b9", "Klar"]].map(([c2, l]) => `<span><i style="background:${c2}"></i>${l}</span>`).join("") : "";
}
const l3ksM = v => (Math.round(v * 10) / 10).toLocaleString("sv-SE");
/* Bildens bredd (meter, skala 1) så att tidplanens text blir textCm hög. */
const l3ksImgW = (R, o) => Math.max(1.5, Math.min(40, (o.textCm / 100) * R.w / R.f));
function l3ksClose() { if (l3ksS.el) { l3ksS.el.remove(); l3ksS.el = null; } }
async function l3ksApply() {
  const R = l3ksS.R, c = l3ksS.c, o = l3ksS.opt; if (!R || !c) return;
  const btn = l3ksS.el && l3ksS.el.querySelector('[data-a="apply"]'); if (btn) btn.disabled = true;
  // Tidplanen sparas bredvid bilden så den kan ritas om senare (t.ex. nästa vecka) utan Excel-filen.
  let dataPath = l3ksS.dataPath;
  if (!dataPath) {
    dataPath = `projects/${encodeURIComponent(projectId)}/comment_images/${c.id}_${Date.now()}_tidplan.json`;
    try { await ghUploadBinary(token, dataPath, new Blob([JSON.stringify(l3ksS.data)], { type: "application/json" }), "3D: tidplan till kommentar"); l3ksS.dataPath = dataPath; }
    catch (e) { console.warn("Tidplanen sparades inte", e); dataPath = null; }
  }
  const k = (typeof l3kTh === "function" ? l3kTh(c) : 0.34) / 0.34;
  c.card = c.card || {};
  c.card.imgW = String(Math.round(l3ksImgW(R, o) / k * 100) / 100).replace(".", ",");   // bildbredden anges i skala 1
  const ok = await l3kImgApply(c, { src: R.src, base: R.base, text: R.text, w: R.w, h: R.h, kind: "doc" }, dataPath ? { sched: { data: dataPath, opt: o, name: l3ksS.data.name } } : null);
  if (ok) { l3ksClose(); l3Status(`Tidplanen ligger på skylten: ${R.rows} rader, text ${o.textCm} cm hög. Rita om den när som helst under Skylt › Tidplan.`); }
  else if (btn) btn.disabled = false;
}
