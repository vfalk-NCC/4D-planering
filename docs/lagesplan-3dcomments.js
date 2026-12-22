/* 3D-vyn – kommentarer på objekt (Victor 2026-10-10: "lägga en kommentar med en popup när jag högerklickar
   på ett objekt … Där jag skriver text i en snygg popup-ruta med dagens datum").

   – Högerklick → Kommentar här… : en popup vid punkten med dagens datum och ditt namn; texten sparas.
   – Kommentaren sitter som en pratbubbla med nummer på punkten (följer med när man vrider), och vet vilket
     objekt den gäller (etableringsobjekt, planerat objekt eller IFC-objekt med GUID).
   – Tryck på bubblan: läs, svara, markera som klar (grå) eller ta bort.
   – Sparas i projects/<id>/plan_comments3d.json (egen fil, sammanslagen per kommentar), per arbetsyta. */

const l3k = { list: [], loaded: false, plan: null, hidden: false, showDone: true, els: new Map(), open: null, draft: null };
const l3kPath = () => `projects/${encodeURIComponent(projectId)}/plan_comments3d.json`;
const l3kDate = iso => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("sv-SE", { day: "numeric", month: "short", year: "numeric" }) + " " + d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" }); };
/* Färger (Victor 2026-10-10: "byta färger på kommentarerna"). Klara är alltid grå. */
const L3K_COLORS = ["#f97316", "#e11d48", "#db2777", "#7c3aed", "#2563eb", "#0891b2", "#16a34a", "#ca8a04", "#475569"];
const l3kCol = c => (c.done ? "#94a3b8" : c.color || L3K_COLORS[0]);
const l3kLight = hex => { const n = parseInt(String(hex).slice(1), 16), m = v => Math.round(v + (255 - v) * 0.28); return `rgb(${m(n >> 16 & 255)},${m(n >> 8 & 255)},${m(n & 255)})`; };
const l3kMe = () => (typeof settings !== "undefined" && settings.userName) || "Okänd";

async function l3kLoad() {
  if (l3k.plan !== (plan && plan.id)) { l3k.plan = plan && plan.id; l3k.list = []; l3k.loaded = false; }
  if (!l3k.loaded) {
    l3k.loaded = true;
    try { const a = await ghReadJSON(token, l3kPath()); l3k.list = (Array.isArray(a) ? a : []).filter(x => x && x.plan === (plan && plan.id)); }
    catch (e) { console.warn("Kunde inte läsa plan_comments3d.json", e); }
  }
  l3kDraw();
}
async function l3kWrite(c, remove) {
  try {
    await ghWriteJSON(token, l3kPath(), arr => { const a = (Array.isArray(arr) ? arr : []).filter(x => x.id !== c.id); return remove ? a : [...a, c]; }, remove ? "3D: kommentar borttagen" : `3D: kommentar – ${String(c.text).slice(0, 40)}`);
    if (typeof l3SaveState === "function") l3SaveState("ok", "Kommentaren sparad");
  } catch (e) { l3Status("Kunde inte spara kommentaren: " + e.message, true); }
}

/* Vad kommentaren gäller (från en träff i 3D). */
function l3kTarget(hit) {
  if (!hit) return { kind: "point", name: "Punkt" };
  const pid = typeof l3PlaceIdOf === "function" ? l3PlaceIdOf(hit.object) : null;
  if (pid) { const p = placements.find(x => x.id === pid); return { kind: "place", id: pid, name: (p && (p.name || (placeLib(p.type) || {}).label)) || "Etableringsobjekt" }; }
  if (hit.object.userData && hit.object.userData.l3b && typeof l3bsFromHit === "function") {
    const e = l3bsFromHit(hit);
    if (e) { const u = e.mesh.userData.l3b, r = u.ranges[e.ri]; return { kind: "ifc", guid: r.guid || null, model: u.model && u.model.name, name: r.name || "IFC-objekt" }; }
  }
  if (hit.object === l3.objMesh) {
    const ids = hit.object.userData.ids, id = ids && ids[hit.face ? hit.face.a : hit.index], it = id && (items || []).find(x => x.id === id);
    if (it) return { kind: "item", id, name: it.object_name || it.name || it.activity || "Planerat objekt" };
  }
  return { kind: "point", name: hit.object === l3.planMesh ? "Marken" : "Punkt" };
}
/* Högerklick → Kommentar här… */
function l3kNew(point, hit) {
  if (!point) { l3Status("Högerklicka på ett objekt eller marken för att kommentera där.", true); return; }
  l3kClose();
  const now = new Date().toISOString();
  l3k.draft = { id: ghNewId(), plan: plan && plan.id, pos: [point.x + l3.O[0], point.y + l3.O[1], point.z + l3.O[2]].map(v => Math.round(v * 1000) / 1000), target: l3kTarget(hit), text: "", by: l3kMe(), at: now, replies: [], done: false, folder: (typeof l3a !== "undefined" && l3a.cur) || null };
  l3k.hidden = false;
  l3kOpen(l3k.draft, true);
}

/* ---- Bubblorna ---------------------------------------------------------------------------------- */
function l3kDraw() {
  if (!l3) return;
  const host = l3.renderer.domElement.parentElement;
  l3k.els.forEach(el => el.remove()); l3k.els.clear();
  const list = l3k.list.filter(c => (l3k.showDone || !c.done) && (typeof l3aOn !== "function" || l3aOn(c)));
  list.forEach((c, i) => {
    const el = document.createElement("button");
    el.type = "button"; el.className = "v3-cpin" + (c.done ? " done" : "") + (l3k.open && l3k.open.id === c.id ? " on" : "");
    el.innerHTML = `<span>${l3k.list.indexOf(c) + 1}</span>`;
    el.style.background = l3kCol(c);
    el.title = `${c.target && c.target.name ? c.target.name + ": " : ""}${c.text}`.slice(0, 200);
    el.onclick = e => { e.stopPropagation(); l3kOpen(c); };
    el.onpointerdown = e => e.stopPropagation();
    host.appendChild(el); l3k.els.set(c.id, el);
  });
  l3kPlace();
  l3kSignsBuild();
  if (typeof l3LayersRender === "function") l3LayersRender();
  if (typeof l3kRenderTab === "function") l3kRenderTab();
  l3Render();
}
/* ---- Skyltar i 3D (Victor 2026-10-10: "om popupen går att få till som ett 3d-objekt") ---------------
   Varje kommentar som ett kort på en tunn stolpe ovanför punkten: skalar med avståndet och skyms av
   byggnaden som ett riktigt föremål. Tryck på skylten öppnar kommentaren. */
const l3kSigns = () => l3Prefs().cSigns !== false;
/* ---- Kortets layout (Victor 2026-12-15: "Kan du göra så att inbyggda kommentaren nästan ser likadan ut så att jag ser hur det blir vid export?
   Samt att jag ska kunna justera på alla olika rutor.") -------------------------------------------------------------------------------
   En och samma layout i meter används av skylten i 3D-vyn (ritad på canvas) och av IFC-exporten, så skylten i vyn är det som exporteras.
   Varje ruta kan ändras eller döljas per kommentar: c.card = { title, body, by, date, obj, hide: { body, by, date, svar, obj, status, nr } }.
   Tomt fält = standard (första raden i texten, resten av texten, vem, datum, objektets namn). */
const l3kLook = () => (l3Prefs().kIfcLook || "skylt") === "bubbla" ? "bubbla" : "skylt";
const l3kDay = iso => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("sv-SE", { day: "numeric", month: "short", year: "numeric" }); };
function l3kCardDefaults(c) {
  const txt = String(c.text || "").trim(), lines = txt.split("\n");
  return { title: lines[0] || "Kommentar", body: lines.slice(1).join(" ").trim(), by: c.by || "–", date: (c.at && l3kDay(c.at)) || "–",
    obj: c.target && c.target.kind !== "point" && c.target.name ? String(c.target.name) : "" };
}
const l3kTextW = () => typeof ifcCanvasTextWidth === "function" && typeof document !== "undefined" ? ifcCanvasTextWidth
  : (t, h) => (typeof ifcTextStrokes === "function" ? ifcTextStrokes(String(t).toUpperCase()).width / 6 : String(t).length * 0.55) * h;
/* Bild i kommentaren (Victor 2026-12-15: "bädda in en bild i en kommentar och exportera som ifc? T.ex en tidplan så jag slipper skriva saker"):
   c.img = { path, w, h } i 4D-data (projects/<id>/comment_images/…). Bilden visas längst ner på skylten, c.card.imgW meter bred (skala 1).
   I IFC-filen blir bilden färgade platta ytor: färgerna förenklas till en palett och varje färg spåras som text (ifc-canvastext.js). */
const L3K_IMG = new Map();   // path → { img, url, p }
function l3kImg(c) { const im = c && c.img; return im && im.path ? l3kImgAt(im.path, im.data) : null; }
/* PDF: sidan utan text (texten blir vektortext i IFC). */
function l3kImgBase(c) { const im = c && c.img; return im && im.base ? l3kImgAt(im.base, im.baseData) : null; }
function l3kImgAt(path, data) {
  let e = L3K_IMG.get(path);
  if (!e) {
    e = { img: null };
    L3K_IMG.set(path, e);
    e.p = (data ? Promise.resolve(data) : ghReadBinaryUrl(typeof token !== "undefined" ? token : "", path)).then(url => new Promise((ok, bad) => { const i = new Image(); i.onload = () => { e.img = i; ok(i); }; i.onerror = () => bad(new Error("bilden kunde inte läsas")); i.src = url; }))
      .then(i => { if (typeof l3kSignsBuild === "function") { l3kSignsBuild(); l3Render(); } return i; })
      .catch(er => { e.err = er; console.warn("Kommentarens bild", er); return null; });
  }
  return e.img;
}
async function l3kImgReady(cs) {
  const ps = [];
  cs.forEach(c => { if (!c.img) return; [[c.img.path, c.img.data], [c.img.base, c.img.baseData]].forEach(([p, d]) => { if (!p) return; l3kImgAt(p, d); const e = L3K_IMG.get(p); if (e && e.p) ps.push(e.p); }); });
  await Promise.all(ps);
}
/* Väljer, skalar ner (högst 1600 px) och laddar upp en bild till kommentaren. */
/* Bild, PDF eller SVG till skylten (Victor 2026-12-15: "PDF-stöd? SVG?"). PDF och SVG ritas skarpt i hög upplösning (3200 px) och räknas som
   dokument: då blir texten läsbar i IFC. Fotografiska bilder sparas i högst 1600 px. */
async function l3kImgSrc(file) {
  const name = file.name || "", pdf = file.type === "application/pdf" || /\.pdf$/i.test(name), svg = file.type === "image/svg+xml" || /\.svg$/i.test(name);
  if (pdf) {
    if (typeof pdfjsLib === "undefined") throw new Error("PDF-läsaren är inte laddad");
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    let nr = 1;
    if (doc.numPages > 1) { const a = prompt(`PDF:en har ${doc.numPages} sidor. Vilken sida ska in på skylten?`, "1"); if (a === null) return null; nr = Math.min(doc.numPages, Math.max(1, parseInt(a, 10) || 1)); }
    const page = await doc.getPage(nr), v0 = page.getViewport({ scale: 1 }), sc = 3200 / Math.max(v0.width, v0.height), vp = page.getViewport({ scale: sc });
    const W = Math.round(vp.width), H = Math.round(vp.height);
    const mk = () => { const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); return [cv, g]; };
    const [cv, g] = mk();
    await page.render({ canvasContext: g, viewport: vp }).promise;
    // Texten (Victor 2026-12-15: "texten är ju inte läsbar"): sidan ritas en gång till utan text, och texten blir riktig vektortext i IFC
    // (samma teknik som skylttexten) – skarp hur nära man än zoomar. Textens färg läses ur skillnaden mellan de två bilderna.
    const [cb, gb] = mk();
    gb.fillText = () => {}; gb.strokeText = () => {};
    await page.render({ canvasContext: gb, viewport: vp }).promise;
    delete gb.fillText; delete gb.strokeText;
    const tc = await page.getTextContent(), text = [];
    const A = g.getImageData(0, 0, W, H).data, B = gb.getImageData(0, 0, W, H).data;
    for (const it of tc.items) {
      // Ligaturer (Victor 2026-12-15: "Curing Ɵme", "Scaﬀolding"): Calibris ti-ligatur blir Ɵ, ﬀ/ﬁ/ﬂ delas upp (NFKC).
      const str = String(it.str || "").replace(/[\u019F\u0275]/g, "ti").normalize("NFKC"); if (!str.trim()) continue;
      const t = pdfjsLib.Util.transform(vp.transform, it.transform), h = Math.hypot(t[2], t[3]), ang = Math.atan2(t[1], t[0]);
      const w = (it.width || 0) * sc; if (!(h > 0.5) || !(w > 0)) continue;
      const x = t[4], y = t[5];
      const st = tc.styles && tc.styles[it.fontName], fo = page.commonObjs.has(it.fontName) ? page.commonObjs.get(it.fontName) : null;
      const fname = ((fo && (fo.name || fo.loadedName)) || "") + " " + ((st && st.fontFamily) || "");
      const bold = /bold|black|heavy|semibold|demi/i.test(fname);
      // Färg: bildpunkterna där sidan ändrades mest av texten.
      let col = "#111111";
      if (Math.abs(ang) < 0.01) {
        const x0 = Math.max(0, Math.floor(x)), x1 = Math.min(W - 1, Math.ceil(x + w)), y0 = Math.max(0, Math.floor(y - h * 0.8)), y1 = Math.min(H - 1, Math.ceil(y + h * 0.15));
        let mx = 0; const px = [];
        for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const i = (yy * W + xx) * 4, d = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); if (d > 30) { px.push([d, i]); if (d > mx) mx = d; } }
        const sel = px.filter(([d]) => d >= mx * 0.8);
        if (sel.length) { const m = [0, 1, 2].map(k => Math.round(sel.reduce((a, [, i]) => a + A[i + k], 0) / sel.length)); col = "#" + m.map(v => v.toString(16).padStart(2, "0")).join(""); }
        // En textpost kan rymma flera tabellceller ("1d   2026-12-01 04:00 A   2027-01-01"). Bläckets luckor (minst 0,4 radhöjd) delar
        // posten i grupper, och orden fördelas på grupperna efter sin bredd – så hamnar varje cell där den står i PDF:en.
        const ink = new Uint8Array(x1 - x0 + 1);
        for (const [d, i] of px) if (d > mx * 0.25) ink[((i / 4) % W) - x0] = 1;
        const seg = []; let s0 = -1, gap = 0;
        for (let k = 0; k < ink.length; k++) { if (ink[k]) { if (s0 < 0) s0 = k; else if (gap >= h * 0.4) { seg.push([s0, k - gap - 1]); s0 = k; } gap = 0; } else if (s0 >= 0) gap++; }
        if (s0 >= 0) seg.push([s0, ink.length - 1 - gap]);
        // Ingen synlig text (dold bakom något eller utanför PDF:ens urklipp): hoppas över – annars dyker den upp dubbelt i IFC.
        if (!seg.length) continue;
        const tok = str.trim().split(/\s+/), gm = ifcCtCtx(8, 8); gm.font = `${bold ? 700 : 400} 100px ${IFC_CT.font}`;
        const tw = tok.map(q => gm.measureText(q).width), sp = gm.measureText(" ").width, tot = tw.reduce((a2, v) => a2 + v, 0) + sp * (tok.length - 1);
        const push = (q, a2, b2) => text.push({ s: q, x: +(x0 + a2).toFixed(1), y: +y.toFixed(1), h: +h.toFixed(2), w: +(b2 - a2 + 1).toFixed(1), c: col, ...(bold ? { b: 1 } : {}) });
        if (seg.length > 1 && tok.length >= seg.length) {
          // Skala: bläckets totala bredd mot ordens; sedan tas ord till varje grupp tills gruppens bredd är fylld.
          const inkW = seg.reduce((a2, [u, v]) => a2 + v - u + 1, 0), wordsW = tot - sp * (seg.length - 1) * 0, kk = inkW / Math.max(1, tw.reduce((a2, v) => a2 + v, 0) + sp * (tok.length - seg.length));
          let ti = 0;
          seg.forEach(([u, v], si) => {
            const left = seg.length - si - 1; let acc = 0; const grp = [];
            while (ti < tok.length - left) { const add = (grp.length ? sp : 0) + tw[ti]; if (grp.length && acc + add / 2 > (v - u + 1) / kk) break; acc += add; grp.push(tok[ti++]); }
            if (si === seg.length - 1) while (ti < tok.length) grp.push(tok[ti++]);
            if (grp.length) push(grp.join(" "), u, v);
          });
        } else {
          // Delvis urklippt text (t.ex. datum vid staplarna som skärs av kolumnkanten): bara den synliga delen ritas.
          const a2 = seg[0][0], b2 = seg[seg.length - 1][1];
          if (b2 - a2 + 1 < w * 0.85) text.push({ s: str.trim(), x: +x.toFixed(1), y: +y.toFixed(1), h: +h.toFixed(2), w: +w.toFixed(1), c: col, cl: [+(x0 + a2 - 1).toFixed(1), +(x0 + b2 + 1).toFixed(1)], ...(bold ? { b: 1 } : {}) });
          else push(str.trim(), x - x0, x - x0 + w - 1);
        }
      } else {
        // Lutande/stående text ritas tillbaka i den textlösa bilden (vektortexten är vågrät).
        gb.save(); gb.translate(x, y); gb.rotate(ang); gb.font = `${bold ? 700 : 400} ${h}px ${IFC_CT.font}`; gb.fillStyle = "#111"; gb.fillText(str, 0, 0); gb.restore();
      }
    }
    return { src: cv, base: cb, text, w: W, h: H, kind: "doc" };
  }
  const url = URL.createObjectURL(file);
  try {
    const i = await new Promise((ok, bad) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => bad(new Error("bilden kunde inte läsas")); im.src = url; });
    let w = i.naturalWidth || 1600, h = i.naturalHeight || 1000;
    if (svg) { const k = 3200 / Math.max(w, h); w *= k; h *= k; }
    return { src: i, w, h, kind: svg ? "doc" : null };
  } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}
async function l3kImgSet(c, file) {
  // Excel/CSV = en tidplan: öppnas i verktyget som ritar om den för skylten (lagesplan-3dksched.js).
  if (file && /\.(xlsx|xlsm|xls|csv)$/i.test(file.name || "") && typeof l3ksOpen === "function") { l3ksOpen(c, file); return; }
  if (!file || !(/^image\//.test(file.type) || /\.(pdf|svg)$/i.test(file.name || "") || file.type === "application/pdf")) { l3Status("Välj en bild (PNG, JPG), en PDF, en SVG eller en tidplan i Excel.", true); return; }
  let S;
  try { l3Status("Läser in…"); S = await l3kImgSrc(file); } catch (e) { l3Status("Kunde inte läsa filen: " + e.message, true); return; }
  if (!S) return;
  if (await l3kImgApply(c, S)) l3Status(`${S.kind === "doc" ? "Sidan" : "Bilden"} ligger på skylten och följer med i IFC-exporten${c.img.text ? ` – ${c.img.text.length} textrader blir vektortext` : ""}.`);
}
/* Lägger en färdig bild på skylten: S = { src, w, h, kind?, base?, text? } (base + text = bilden utan text och texten som vektortext).
   extra läggs till i c.img (t.ex. sched för en omritad tidplan). Ger true när bilden är sparad. */
async function l3kImgApply(c, S, extra) {
  // Dokument (få platta färger) får behålla upp till 3200 px, foton högst 1600 px.
  const kind = S.kind || l3kImgKindOf(S.src, S.w, S.h), max = kind === "doc" ? 3200 : 1600;
  const s = Math.min(1, max / Math.max(S.w, S.h)), cv = document.createElement("canvas");
  cv.width = Math.round(S.w * s); cv.height = Math.round(S.h * s);
  const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.imageSmoothingQuality = "high"; g.drawImage(S.src, 0, 0, cv.width, cv.height);
  const blob = await new Promise(ok => cv.toBlob(ok, "image/png"));
  const path = `projects/${encodeURIComponent(projectId)}/comment_images/${c.id}_${Date.now()}.png`;
  l3Status("Laddar upp bilden…");
  try { await ghUploadBinary(token, path, blob, "3D: bild i kommentar"); }
  catch (e) { l3Status("Kunde inte spara bilden: " + e.message, true); return false; }
  const local = URL.createObjectURL(blob); L3K_IMG.set(path, { img: null, p: null });
  const e = L3K_IMG.get(path); e.p = new Promise(ok => { const im = new Image(); im.onload = () => { e.img = im; ok(im); }; im.src = local; });
  await e.p;
  c.img = { path, w: cv.width, h: cv.height };
  if (S.kind) c.img.kind = S.kind;
  if (S.base && S.text && S.text.length && s === 1) {
    const bb = await new Promise(ok => S.base.toBlob(ok, "image/png")), bpath = path.replace(/\.png$/, "_utantext.png");
    try {
      await ghUploadBinary(token, bpath, bb, "3D: bild i kommentar (utan text)");
      const bl = URL.createObjectURL(bb); L3K_IMG.set(bpath, { img: null, p: null });
      const eb = L3K_IMG.get(bpath); eb.p = new Promise(ok => { const im = new Image(); im.onload = () => { eb.img = im; ok(im); }; im.src = bl; }); await eb.p;
      c.img.base = bpath; c.img.text = S.text;
    } catch (er) { console.warn("Bild utan text", er); }
  }
  if (extra) Object.assign(c.img, extra);
  l3kOpen(c); l3kDraw(); await l3kWrite(c);
  return true;
}
/* Dokument eller foto? Ett dokument (tidplan, ritning, skärmbild av Excel) har nästan bara några få platta färger. */
function l3kImgKindOf(src, w, h) {
  const W = 160, H = Math.max(8, Math.round(W * h / w)), cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.drawImage(src, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, hist = new Map(), N = W * H;
  for (let i = 0; i < N; i++) { const k = (d[i * 4] >> 4) << 8 | (d[i * 4 + 1] >> 4) << 4 | d[i * 4 + 2] >> 4; hist.set(k, (hist.get(k) || 0) + 1); }
  const top = [...hist.values()].sort((a, b) => b - a).slice(0, 8).reduce((a, b) => a + b, 0);
  return top / N >= 0.8 ? "doc" : "photo";
}
function l3kImgKind(c, img) {
  const k = c.img && c.img.kind;
  if (k === "doc" || k === "photo") return k;
  if (!img) return "doc";
  if (!img._nsvKind) img._nsvKind = l3kImgKindOf(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
  return img._nsvKind;
}
/* Bildens färgytor för IFC: [{ color, mask: canvas, k }] i res pixlars bredd. Vitt (bakgrunden) hoppas över.
   Omgång 2 (Victor 2026-12-15: "högre upplösning utan att filstorleken exploderar", "svårt att läsa text"):
   - dokument: få färger, hög upplösning (texten behöver ca 10 bildpunkter i höjd för att gå att läsa);
   - foto: fler färger men fläckar under en viss yta får grannens färg (bruset var det som gjorde filen stor);
   - hål i en yta som bara rymmer senare lager fylls (texten ritas ovanpå i stället för att stansas ur bakgrunden), lagren staplas 0,8 mm isär.
   Provat på en tidplan: 2400 px ger läsbar 9 pt-text för ca 0,5 MB IFC (0,1 MB som .ifczip); 700 px gick inte att läsa. */
const L3K_IMGL = new Map();
function l3kImgLayers(img, res, kind) {
  const key = img.src + "|" + res + "|" + kind;
  if (L3K_IMGL.has(key)) return L3K_IMGL.get(key);
  const photo = kind === "photo", nCol = photo ? 14 : 8, minA = photo ? Math.round(35 * (res / 1400) ** 2) : 3;
  const W = Math.max(8, Math.round(res)), H = Math.max(8, Math.round(res * img.height / img.width)), N = W * H;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data;
  // Färgskillnad ungefär som ögat ser den ("redmean").
  const wd = (r1, g1, b1, r2, g2, b2) => { const rm = (r1 + r2) / 2, dr = r1 - r2, dg = g1 - g2, db = b1 - b2; return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db; };
  const dist = (a, b) => wd(a[0], a[1], a[2], b[0], b[1], b[2]);
  // Palett: k-means, startar i den vanligaste färgen och sedan om och om igen den som ligger längst från de valda (viktat med hur vanlig den är)
  // – så får svart text och små färgfält egna färger även om de är få bildpunkter.
  const hist = new Map();
  for (let i = 0; i < N; i++) { const k = (d[i * 4] >> 4) << 8 | (d[i * 4 + 1] >> 4) << 4 | d[i * 4 + 2] >> 4; hist.set(k, (hist.get(k) || 0) + 1); }
  const H4 = [...hist.entries()].map(([k, n]) => ({ c: [((k >> 8) & 15) * 17, ((k >> 4) & 15) * 17, (k & 15) * 17], n })).filter(x => x.n >= Math.max(3, N / 20000));
  H4.sort((a, b) => b.n - a.n);
  let C = H4.length ? [H4[0].c] : [[255, 255, 255]];
  while (C.length < nCol && C.length < H4.length) {
    let best = null, bs = -1;
    H4.forEach(x => { const dm = Math.min(...C.map(c0 => dist(c0, x.c))), sc0 = dm * Math.sqrt(x.n); if (sc0 > bs) { bs = sc0; best = x.c; } });
    if (!best || bs <= 0) break; C.push(best);
  }
  const lab = new Uint8Array(N);
  for (let it = 0; it < 7; it++) {
    const S = C.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < N; i++) {
      const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2]; let bi = 0, bd = 1e12;
      for (let j = 0; j < C.length; j++) { const e = wd(r, gg, b, C[j][0], C[j][1], C[j][2]); if (e < bd) { bd = e; bi = j; } }
      lab[i] = bi; const s0 = S[bi]; s0[0] += r; s0[1] += gg; s0[2] += b; s0[3]++;
    }
    C = C.map((c0, j) => S[j][3] ? [S[j][0] / S[j][3], S[j][1] / S[j][3], S[j][2] / S[j][3]] : c0);
  }
  // Kantutjämningen (Victor 2026-12-21: "få ner filstorleken och ändå behålla samma kvalité"): en uppskalad skärmbild har mjuka övergångar
  // runt varje bokstav och linje, och de blev egna gråa lager – tunna ringar runt varje tecken, tre–fyra gånger om, som var det mesta av
  // filen. En färg som ligger mellan två andra färger i närheten är en sådan övergång: varje bildpunkt läggs till den av de två den ligger
  // närmast (halva vägen, som när en bokstav ritas skarpt). Gäller bara dokument; foton behåller sina mellantoner.
  const up = W / Math.max(1, img.naturalWidth || img.width || W);   // uppskalning: en skärmbild på 564 px blir 3200 px
  // Bara uppskalade bilder (skärmbilder): en PDF-sida eller en omritad tidplan är redan skarp i full upplösning och klarar sig utan.
  if (!photo && C.length > 2 && up >= 1.5) {
    const R = Math.ceil(3 * up), nC = C.length;
    // Bitmasker per bildpunkt vidgas R bildpunkter åt alla håll (fyrkant): ELLER över ett glidande fönster, först rader sedan kolumner
    // (van Herk/Gil-Werman: förifrån- och bakifrån-ELLER i block om 2R+1, två uppslag per bildpunkt).
    const dilate = (bits, R) => {
      const K = 2 * R + 1, L = Math.max(W, H) + 2 * R + K, f = new Uint16Array(L), g = new Uint16Array(L), line = new Uint16Array(L);
      const run = n => {   // line[R .. R+n) → line2 = ELLER över [k-R, k+R]
        const M = n + 2 * R;
        for (let k = 0; k < M; k++) f[k] = k % K ? f[k - 1] | line[k] : line[k];
        g[M - 1] = line[M - 1]; for (let k = M - 2; k >= 0; k--) g[k] = (k + 1) % K ? g[k + 1] | line[k] : line[k];
      };
      const tmp = new Uint16Array(N), out = new Uint16Array(N);
      for (let y = 0; y < H; y++) {
        const o = y * W; line.fill(0); line.set(bits.subarray(o, o + W), R); run(W);
        for (let x = 0; x < W; x++) tmp[o + x] = g[x] | f[x + 2 * R];
      }
      for (let x = 0; x < W; x++) {
        line.fill(0); for (let y = 0; y < H; y++) line[y + R] = tmp[y * W + x]; run(H);
        for (let y = 0; y < H; y++) out[y * W + x] = g[y] | f[y + 2 * R];
      }
      return out;
    };
    const bitsOf = () => { const b = new Uint16Array(N); for (let i = 0; i < N; i++) b[i] = 1 << lab[i]; return b; };
    // near[i] = färgerna inom R bildpunkter. Inre = bildpunkter med bara sin egen färg inom R/3; fill[i] = bildpunkten ligger inom R från
    // ett inre i sin egen färg, dvs. hör till en yta (rubrikrad, ifylld cell) och inte till ett tunt streck.
    const b0 = bitsOf(), near = dilate(b0, R), Ri = Math.max(2, Math.ceil(R / 3)), nearI = dilate(b0, Ri);
    for (let i = 0; i < N; i++) if (nearI[i] !== b0[i]) b0[i] = 0;
    const innerD = dilate(b0, R);
    // Tunn text och tunna linjer: i en uppskalad skärmbild är ett streck ofta smalare än en bildpunkt i originalet, så det finns ingen
    // "kärna" i textens färg, bara mellantoner (och färgkanter från ClearType). Sammanhängande ytor utan inre (ingen bildpunkt med bara sin
    // egen färg runt om) är därför streck: varje bildpunkt som är mörkare än halvvägs mot bakgrunden blir streckets färg, resten bakgrund.
    // Streckets färg är den mörkaste gråa (texten) om den finns intill, annars den mörkaste färgen i strecket (en grå linje förblir grå,
    // blå text förblir blå). Ytor med inre (rubrikrader, ifyllda celler, grå summarader) behåller sina färger.
    const lum = c0 => (c0[0] + c0[1] + c0[2]) / 3, isGrey = c0 => Math.max(...c0) - Math.min(...c0) < 28 && lum(c0) < 236;
    const isBg = c0 => Math.max(...c0) - Math.min(...c0) < 28 && lum(c0) >= 236;
    const greys = C.map((c0, j) => j).filter(j => isGrey(C[j]));
    const ink = greys.length ? greys.reduce((x, y) => lum(C[y]) < lum(C[x]) ? y : x, greys[0]) : -1;
    // Ett streck: inte bläck, inte bakgrund, inte del av en yta – och ingen färgad yta intill (vit text på en blå rubrikrad och text i en
    // ifylld cell tas av nästa steg, mellan ytans färg och textens).
    let fillM = 0; for (let j = 0; j < nC; j++) if (j !== ink && !isBg(C[j])) fillM |= 1 << j;
    const strokeOk = i => { const l = lab[i]; return l !== ink && !isBg(C[l]) && !(innerD[i] & fillM); };
    const done = new Uint8Array(N);
    {
      const seen = new Uint8Array(N), stk = new Int32Array(N);
      for (let s0 = 0; s0 < N; s0++) {
        const j = lab[s0]; if (seen[s0] || !strokeOk(s0)) continue;
        const mem = []; let top = 0; stk[top++] = s0; seen[s0] = 1;
        while (top) {
          const i = stk[--top]; mem.push(i); const x = i % W;
          for (const k of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
            if (k < 0 || k >= N || seen[k] || !strokeOk(k)) continue;
            seen[k] = 1; stk[top++] = k;
          }
        }
        // Streckets färg: de mörkaste bildpunkterna i strecket (den mörkaste femtedelen) och den palettfärg som ligger närmast dem – svart
        // text blir bläcket, ljusgrå text förblir ljusgrå, blå text blå. Gränsen ligger halvvägs mellan dem och bakgrunden.
        const ls = mem.map(i => d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]).sort((x, y) => x - y), nd = Math.max(1, Math.ceil(mem.length / 5));
        let sr = 0, sg = 0, sb = 0, cnt = 0; const cut = ls[nd - 1];
        for (const i of mem) if (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2] <= cut) { sr += d[i * 4]; sg += d[i * 4 + 1]; sb += d[i * 4 + 2]; cnt++; }
        const dk = [sr / cnt, sg / cnt, sb / cnt];
        let nG = 0; for (const i of mem) if (isGrey(C[lab[i]])) nG++;
        const sat = c0 => Math.max(...c0) - Math.min(...c0), grayInk = sat(dk) < 50 || nG * 3 >= mem.length * 2;   // ClearTypes färgkanter i svart text ger en lätt färgton – det är fortfarande grått
        let inkL = -1, be = 1e18; for (let q = 0; q < nC; q++) { if (isBg(C[q]) || (grayInk && sat(C[q]) >= 50)) continue; const e = wd(dk[0], dk[1], dk[2], C[q][0], C[q][1], C[q][2]); if (e < be) { be = e; inkL = q; } }
        const Li = lum(dk);
        for (const i of mem) {
          // Bakgrunden: den ljusaste färgen intill som inte själv är ett streck (vitt, eller en ifylld cell).
          let bg = -1; const m = near[i]; for (let q = 0; q < nC; q++) if ((m & (1 << q)) && q !== inkL && (isBg(C[q]) || !isGrey(C[q])) && (bg < 0 || lum(C[q]) > lum(C[bg]))) bg = q;
          const Lb = bg >= 0 ? lum(C[bg]) : 255, L = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
          lab[i] = L <= (Li + Lb) / 2 || bg < 0 ? inkL : bg; done[i] = 1;
        }
      }
    }
    near.set(dilate(bitsOf(), R));
    // Gråa som just gjorts om till bläck eller bakgrund ska inte bli ändpunkter nedan.
    let skipM = 0; greys.forEach(j => { if (j !== ink) skipM |= 1 << j; });
    // Varje bildpunkt: finns två andra färger alldeles intill som dess färg ligger mellan (på linjen mellan dem), är den en övergång och
    // får den av de två den ligger närmast. Bildpunkter mitt i en yta (bara sin egen färg runt om, eller bara en annan) rörs inte, så en
    // grå cell eller en grå linje behåller sin färg; bara kantutjämningen mellan två färger försvinner.
    const cache = new Map(), lab2 = lab.slice();
    for (let i = 0; i < N; i++) {
      if (done[i]) continue;
      const j = lab[i], m = near[i] & ~(1 << j) & ~skipM;
      if (!(m & (m - 1))) continue;   // färre än två andra färger intill
      const r = d[i * 4], gg = d[i * 4 + 1], bb = d[i * 4 + 2];
      const key = (((r >> 3) << 10 | (gg >> 3) << 5 | bb >> 3) * 65536 + m) * 512 + (innerD[i] & fillM);
      let res = cache.get(key);
      if (res === undefined) {
        const c = [(r >> 3) * 8 + 4, (gg >> 3) * 8 + 4, (bb >> 3) * 8 + 4];
        let bd = 0.03; res = -1;
        const fm = innerD[i] & fillM;   // en ifylld yta intill: övergången går till eller från den (inte till en linje längre bort)
        for (let a2 = 0; a2 < nC; a2++) { if (!(m & (1 << a2))) continue;
          for (let b2 = a2 + 1; b2 < nC; b2++) { if (!(m & (1 << b2))) continue; if (fm && !(fm & ((1 << a2) | (1 << b2)))) continue;
            const P = C[a2], Q = C[b2], v0 = Q[0] - P[0], v1 = Q[1] - P[1], v2 = Q[2] - P[2], L2 = v0 * v0 + v1 * v1 + v2 * v2; if (L2 < 1) continue;
            const t = ((c[0] - P[0]) * v0 + (c[1] - P[1]) * v1 + (c[2] - P[2]) * v2) / L2; if (t < 0 || t > 1) continue;
            const e0 = P[0] + v0 * t - c[0], e1 = P[1] + v1 * t - c[1], e2 = P[2] + v2 * t - c[2], q = (e0 * e0 + e1 * e1 + e2 * e2) / L2;
            if (q < bd) { bd = q; res = t < 0.5 ? a2 : b2; }
          } }
        cache.set(key, res);
      }
      if (res >= 0) lab2[i] = res;
    }
    lab.set(lab2);
  }
  // Kantpixlar (kantutjämning) som hamnat i det vita men är mörkare än halvvägs räknas till närmaste färg. Gränsen ligger på halva vägen
  // (128): högre gräns gjorde texten fet och ihopflytande (Victor 2026-12-15, tät tidplan).
  const isW = C.map(c0 => Math.min(...c0) > 232), nonW = C.map((c0, j) => j).filter(j => !isW[j]);
  if (nonW.length) for (let i = 0; i < N; i++) {
    if (!isW[lab[i]]) continue;
    const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2]; if (Math.min(r, gg, b) > 128) continue;
    let bi = nonW[0], bd = 1e12; nonW.forEach(j => { const e = wd(r, gg, b, C[j][0], C[j][1], C[j][2]); if (e < bd) { bd = e; bi = j; } }); lab[i] = bi;
  }
  // Dokument: grå toner från kantutjämnad text slås ihop till textens mörkaste grå – tydligare text och färre lager.
  if (!photo) {
    const grey = C.map((c0, j) => !isW[j] && Math.max(...c0) - Math.min(...c0) < 28 && (c0[0] + c0[1] + c0[2]) / 3 < 205 ? j : -1).filter(j => j >= 0);
    // Bara gråa som till största delen ligger kant i kant med den mörkaste (textens kantutjämning) – en grå bakgrund (t.ex. summarader i
    // Powerproject) ska behålla sin färg och inte bli svart (Victor 2026-12-15).
    if (grey.length > 1) {
      const dk = grey.reduce((a, j) => (C[j][0] + C[j][1] + C[j][2] < C[a][0] + C[a][1] + C[a][2] ? j : a), grey[0]);
      const tot = new Uint32Array(C.length), adj = new Uint32Array(C.length);
      for (let i = 0; i < N; i++) {
        const l = lab[i]; if (l === dk || !grey.includes(l)) continue;
        tot[l]++; const x = i % W;
        if ((x > 0 && lab[i - 1] === dk) || (x < W - 1 && lab[i + 1] === dk) || (i >= W && lab[i - W] === dk) || (i < N - W && lab[i + W] === dk)) adj[l]++;
      }
      const go = grey.filter(j => j !== dk && tot[j] && adj[j] / tot[j] >= 0.5);
      if (go.length) for (let i = 0; i < N; i++) if (go.includes(lab[i])) lab[i] = dk;
    }
  }
  // Fläckar mindre än minA bildpunkter får den vanligaste färgen runt om (två varv).
  const st = new Int32Array(N);
  for (let pass = 0; pass < 2; pass++) {
    const seen = new Uint8Array(N);
    for (let s0 = 0; s0 < N; s0++) {
      if (seen[s0]) continue;
      const L = lab[s0], mem = []; let top = 0; st[top++] = s0; seen[s0] = 1;
      while (top) {
        const i = st[--top]; mem.push(i); const x = i % W;
        if (x > 0 && !seen[i - 1] && lab[i - 1] === L) { seen[i - 1] = 1; st[top++] = i - 1; }
        if (x < W - 1 && !seen[i + 1] && lab[i + 1] === L) { seen[i + 1] = 1; st[top++] = i + 1; }
        if (i >= W && !seen[i - W] && lab[i - W] === L) { seen[i - W] = 1; st[top++] = i - W; }
        if (i < N - W && !seen[i + W] && lab[i + W] === L) { seen[i + W] = 1; st[top++] = i + W; }
      }
      if (mem.length >= minA) continue;
      const cnt = new Map();
      for (const i of mem) { const x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < N - W ? i + W : -1]) if (j >= 0 && lab[j] !== L) cnt.set(lab[j], (cnt.get(lab[j]) || 0) + 1); }
      let bl = L, bn = 0; cnt.forEach((n, l) => { if (n > bn) { bn = n; bl = l; } });
      for (const i of mem) lab[i] = bl;
    }
  }
  const hex = c0 => "#" + c0.map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
  const cnt = C.map(() => 0); for (let i = 0; i < N; i++) cnt[lab[i]]++;
  const order = C.map((c0, j) => j).filter(j => !isW[j] && cnt[j]).sort((a, b) => cnt[b] - cnt[a]);   // störst yta underst
  const rank = new Int32Array(C.length).fill(-1); order.forEach((j, k) => { rank[j] = k; });
  const out = [];
  order.forEach((j, k) => {
    const mask = new Uint8Array(N); for (let i = 0; i < N; i++) if (lab[i] === j) mask[i] = 1;
    // Fyll hål som inte når kanten och bara rymmer lager som ritas ovanpå (inte vitt).
    const seen = new Uint8Array(N);
    for (let s0 = 0; s0 < N; s0++) {
      if (mask[s0] || seen[s0]) continue;
      const mem = []; let top = 0, ok = true; st[top++] = s0; seen[s0] = 1;
      while (top) {
        const i = st[--top]; mem.push(i); const x = i % W;
        if (x === 0 || x === W - 1 || i < W || i >= N - W) ok = false;
        if (ok && rank[lab[i]] < k) ok = false;
        if (x > 0 && !mask[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; st[top++] = i - 1; }
        if (x < W - 1 && !mask[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; st[top++] = i + 1; }
        if (i >= W && !mask[i - W] && !seen[i - W]) { seen[i - W] = 1; st[top++] = i - W; }
        if (i < N - W && !mask[i + W] && !seen[i + W]) { seen[i + W] = 1; st[top++] = i + W; }
      }
      if (ok) for (const i of mem) mask[i] = 1;
    }
    const m = document.createElement("canvas"); m.width = W; m.height = H;
    const mg = m.getContext("2d"), md = mg.createImageData(W, H);
    for (let i = 0; i < N; i++) if (mask[i]) md.data[i * 4 + 3] = 255;
    mg.putImageData(md, 0, 0); out.push({ color: hex(C[j]), mask: m, k, W, H });
  });
  L3K_IMGL.set(key, out);
  return out;
}
/* Bilden i IFC som färgade platta ytor (texturen, IfcBlobTexture, syntes inte i Trimble Connect – Victor 2026-12-15: "Det som fungerade var
   färgade ytor"). kImgRes = bildpunkter i bredd för dokument; foton får hälften (bruset kostar annars mycket). */
const L3K_RES = [[1200, "Låg"], [1800, "Medel"], [2400, "Hög"], [3200, "Max"]];
// Gamla värden (400/700/1000 från första versionen) räknas inte – då gäller Max, som behövs för en tät tidplan (Victor 2026-12-15).
const l3kImgRes = () => { const v = Number(l3Prefs().kImgRes); return L3K_RES.some(([x]) => x === v) ? v : 3200; };
function l3kIfcImg(doc, p, st) {
  const img = l3kImg(p.c); if (!img) return null;
  const kind = l3kImgKind(p.c, img), r0 = l3kImgRes();
  let res = Math.round(kind === "photo" ? r0 * 0.5 : r0), ppm = res / p.w;
  const base = p.c.img.text && l3kImgBase(p.c), src = base || img;
  if (base) { res = Math.min(res, 2000); ppm = res / p.w; }   // utan text räcker lägre upplösning för staplar och linjer
  const out = l3kImgLayers(src, res, kind).map(L => ifcCanvasSolid(doc, { w: p.w, h: p.h, ppm, x0: p.x0, y0: p.yTop, t: 0.003 + L.k * 0.0008, flat: true, tol: kind === "photo" ? 1.2 : Math.max(1, res / 2000), style: st(L.color, "Bild"),
    draw: g => { g.imageSmoothingEnabled = false; g.drawImage(L.mask, 0, 0, p.w * ppm, p.h * ppm); } }));
  if (base) out.push(...l3kIfcPdfText(doc, p, st));
  return out;
}
/* PDF-text som vektortext med återanvända tecken (Victor 2026-12-15: "liiite mindre och liiite mer skarp"): varje tecken (per typsnittsvikt,
   storlek och färg) spåras EN gång i hög kvalitet och läggs ut som IfcMappedItem på varje plats där det står. En tidplan har några tusen tecken
   men bara ett hundratal olika, så filen blir många gånger mindre samtidigt som bokstäverna kan göras mjukare. Tecknen läggs i p.mapped och
   blir ett eget objekt bredvid skylten (en avbildad representation får inte blandas med vanlig geometri). */
const L3K_GPX = 72;   // bildpunkter per radhöjd när ett tecken spåras
function l3kIfcPdfText(doc, p, st) {
  const im = p.c.img, k = p.w / (im.w || 1), z = 0.003 + 0.0008 * 12 + 0.002, E = doc.E, out = p.mapped || (p.mapped = []);
  const lib = doc._glyphs || (doc._glyphs = new Map());
  const org = doc._gOrg || (doc._gOrg = E(`IFCAXIS2PLACEMENT3D(${E("IFCCARTESIANPOINT((0.,0.,0.))")},$,$)`));
  const glyph = (ch, weight, h, col) => {
    const key = `${ch}|${weight}|${h}|${col}`; if (lib.has(key)) return lib.get(key);
    const ppm = L3K_GPX / h, font = `${weight} ${L3K_GPX}px ${IFC_CT.font}`, gm = ifcCtCtx(8, 8); gm.font = font;
    const adv = gm.measureText(ch).width / ppm;
    const m = ifcCanvasSolid(doc, { w: adv + h * 0.4, h: h * 1.35, ppm, x0: -h * 0.2, y0: h * 1.05, t: 0, flat: true, tol: 0.55, style: st(col, "Bildtext"),
      draw: g => { g.font = font; g.textBaseline = "alphabetic"; g.fillText(ch, h * 0.2 * ppm, h * 1.05 * ppm); } });
    const map = m ? E(`IFCREPRESENTATIONMAP(${org},${E(`IFCSHAPEREPRESENTATION(${doc.body},'Body','Tessellation',(${m}))`)})`) : null;
    lib.set(key, map); return map;
  };
  // Egen canvas för mätning: ifcCtCtx återanvänds (och nollställs) när tecknen spåras.
  const g0 = (l3kIfcPdfText.mc || (l3kIfcPdfText.mc = document.createElement("canvas").getContext("2d")));
  (im.text || []).forEach(t => {
    const h = Math.round(t.h * k * 4000) / 4000, weight = t.b ? 700 : 400, col = t.c || "#111111";   // storleken avrundas till 0,25 mm: färre olika tecken
    g0.font = `${weight} 100px ${IFC_CT.font}`;
    const nat = g0.measureText(t.s).width * h / 100, sx = nat > 0 ? Math.min(1.6, Math.max(0.6, t.w * k / nat)) : 1;
    const x0 = p.x0 + t.x * k, yb = p.yTop - t.y * k;
    const chars = [...t.s];
    let pre = "";
    chars.forEach(ch => {
      g0.font = `${weight} 100px ${IFC_CT.font}`;
      const x = x0 + g0.measureText(pre).width * h / 100 * sx; pre += ch;
      if (!ch.trim()) return;
      if (t.cl) { const cx = t.x + (x - x0) / k + g0.measureText(ch).width * h / 100 * sx / 2 / k; if (cx < t.cl[0] || cx > t.cl[1]) return; }
      const map = glyph(ch, weight, h, col); if (!map) return;
      out.push(E(`IFCMAPPEDITEM(${map},${E(`IFCCARTESIANTRANSFORMATIONOPERATOR3D($,$,${E(`IFCCARTESIANPOINT(${ifcPt([x, yb, z])})`)},$,$)`)})`));
    });
  });
  return [];
}
/* Primitiver i kortets plan (meter, origo i kortets mitt, Y uppåt): rrect, poly, line, text, ring, icon. base = kant, kort och spets; items = innehållet.
   Omgång 2 (Victor 2026-12-15: "ställa skalan på bokstäverna/siffrorna på en texthöjd", "justera status till Pågår, klar och ta bort delen jag pekar på
   [ringen]. Jag kan styra om den är klar genom att justera färg istället"): status Öppen/Pågår/Klar i kommentarens färg, ringen bara om Nummer bockas i,
   egna etiketter (t.ex. Entreprenör i stället för Av), en valfri rad, och texthöjden (rubrikens höjd i meter) skalar hela kortet. */
const L3K_TH = 0.34;   // rubrikens höjd vid skala 1
const l3kTh = c => { const v = Number(String((c.card || {}).th || l3Prefs().kTextH || L3K_TH).replace(",", ".")); return Number.isFinite(v) && v > 0 ? Math.max(0.05, Math.min(5, v)) : L3K_TH; };
const l3kStatus = c => (c.done ? "klar" : (c.card || {}).pagar ? "pagar" : "oppen");
const L3K_STATUS = { oppen: "Öppen", pagar: "Pågår", klar: "Klar" };
const L3K_LAB = { by: "Av", date: "Datum", obj: "Objekt" };
function l3kCardSpec(c, nr, look, W1 = l3kTextW()) {
  const bubble = look === "bubbla", k = l3kTh(c) / L3K_TH;
  const w1 = (t, h, w) => W1(t, h * k, w) / k;   // mått i skala 1
  const S = { ink: "#111827", body: "#374151", muted: "#6b7280", rule: "#b6bec8", edge: "#c3cad3",
    T: 0.07, rim: bubble ? 0.05 : 0.025, rad: bubble ? 0.3 : 0.18, pad: 0.26, tail: 0.5 };
  const o = c.card || {}, hide = o.hide || {}, lab = o.lab || {}, d = l3kCardDefaults(c);
  const val = key => (o[key] != null && String(o[key]).trim() !== "" ? String(o[key]).trim() : d[key]);
  const labl = key => (lab[key] != null ? String(lab[key]).trim() : L3K_LAB[key]);
  const stHex = c.color || L3K_COLORS[0], statusTxt = L3K_STATUS[l3kStatus(c)];
  const wrap = (t, n) => (typeof wrapText === "function" ? wrapText(t, n) : t).split("\n").filter(Boolean);
  const head = wrap(val("title"), 26).slice(0, 3).map(t => ({ t, h: 0.34, w: 600, c: S.ink }));
  const body = hide.body ? [] : wrap(val("body"), 36).slice(0, 3).map(t => ({ t, h: 0.22, w: 400, c: S.body }));
  const nRep = (c.replies || []).length;
  const LH = 0.16, VH = 0.23, colGap = 0.35;
  const rows = [];
  const r1 = [!hide.by && [labl("by"), val("by")], !hide.date && [labl("date"), val("date")], !hide.svar && nRep && ["Svar", String(nRep)]].filter(Boolean);
  if (r1.length) rows.push(r1);
  const obj = hide.obj ? "" : val("obj").slice(0, 44); if (obj) rows.push([[labl("obj"), obj]]);
  const extra = String(o.extra || "").trim().slice(0, 60); if (extra && !hide.extra) rows.push([[String(o.extraL || "").trim(), extra]]);
  rows.forEach(r => { r.colW = r.map(([l, v]) => Math.max(l ? w1(l, LH, 400) : 0, w1(v, VH, 400))); r.w = r.colW.reduce((a, b) => a + b, 0) + colGap * (r.length - 1); r.lab = r.some(([l]) => l); r.h = (r.lab ? LH * 1.25 : 0) + VH * 1.3; });
  const showSt = !hide.status, showNr = !!o.showNr, side = showSt || showNr;
  const leftW = Math.max(side ? 2.4 : 2.0, ...rows.map(r => r.w), ...[...head, ...body].map(l => w1(l.t, l.h, l.w)));
  const chipTW = w1(statusTxt, 0.2, 600), sideW = showNr ? Math.max(0.95, chipTW + 0.36) : chipTW + 0.36;
  const W = S.pad + leftW + S.pad + (side ? 0.01 + S.pad + sideW + S.pad : 0);
  const meta = rows.length > 0;
  const metaH = meta ? 0.14 + rows.reduce((a, r) => a + r.h, 0) + 0.1 * (rows.length - 1) : 0;
  const textH = [...head, ...body].reduce((a, l) => a + l.h * 1.22, 0);
  let Ht = Math.max(S.pad + textH + (meta ? 0.16 + metaH : 0) + S.pad * 0.9, !side ? 0.6 : showNr ? 1.5 : 0.9), W0 = W;
  // Bilden längst ner, över hela kortets bredd (minst bildbredden).
  const im = c.img && c.img.w && c.img.h && !hide.img ? c.img : null;
  const imgW = im ? Math.max(0.5, Number(String(o.imgW || "").replace(",", ".")) || Math.max(4, W0 - S.pad * 2)) : 0, imgH = im ? imgW * im.h / im.w : 0;
  const Wc = im ? Math.max(W0, imgW + S.pad * 2) : W0, H = Ht + (im ? imgH + S.pad * 0.6 : 0);
  const base = [{ k: "rrect", w: Wc + S.rim * 2, h: H + S.rim * 2, rt: S.rad + S.rim, rb: S.rad + S.rim, cx: 0, cy: 0, color: bubble ? stHex : S.edge, label: "Kant", role: "rim" },
    { k: "rrect", w: Wc, h: H, rt: S.rad, rb: S.rad, cx: 0, cy: 0, color: "#ffffff", label: "Kort", role: "board" }];
  let bottom = -H / 2 - S.rim;
  if (bubble) { const tw = Math.min(0.3, Wc / 6), y0 = -H / 2 - S.rim + 0.03; base.push({ k: "poly", pts: [[-tw, y0], [tw, y0], [0, y0 - S.tail]], color: stHex, label: "Kant", role: "tail" }); bottom = y0 - S.tail; }
  const items = [], x0 = -Wc / 2 + S.pad, xs = x0 + leftW + S.pad + (Wc - W0);   // högerkolumnen i kortets högra kant
  const T = (t, h, x, yTop, weight, color) => items.push({ k: "text", t, h, x0: x, yTop, weight, color });
  const L = (xa, ya, xb, yb, w) => items.push({ k: "line", xa, ya, xb, yb, w, color: S.rule });
  let y = H / 2 - S.pad;
  [...head, ...body].forEach(l => { T(l.t, l.h, x0, y, l.w, l.c); y -= l.h * 1.22; });
  if (meta) {
    y -= 0.1; L(x0, y, x0 + leftW, y, 0.02); y -= 0.14;
    rows.forEach((r, ri) => {
      let cx = x0;
      r.forEach(([l, v], i) => {
        if (l) T(l, LH, cx, y, 400, S.muted);
        T(v, VH, cx, y - (r.lab ? LH * 1.25 : 0), 400, S.ink);
        if (i < r.length - 1) L(cx + r.colW[i] + colGap / 2, y + 0.02, cx + r.colW[i] + colGap / 2, y - r.h + 0.08, 0.012);
        cx += r.colW[i] + colGap;
      });
      y -= r.h + (ri < rows.length - 1 ? 0.1 : 0);
    });
  }
  if (side) {
    L(xs - S.pad / 2, H / 2 - S.pad * 0.7, xs - S.pad / 2, H / 2 - Ht + S.pad * 0.7, 0.012);
    const scx = xs + sideW / 2, chipW = chipTW + 0.36, chipH = 0.36, chipY = H / 2 - S.pad - chipH / 2;
    if (showSt) {
      items.push({ k: "rrect", w: chipW, h: chipH, rt: chipH / 2, rb: chipH / 2, cx: scx, cy: chipY, color: stHex, label: "Status", chip: true });
      T(statusTxt, 0.2, scx - chipTW / 2, chipY + 0.125, 600, "#ffffff");
    }
    if (showNr) {
      const ringR = Math.min(sideW / 2 - 0.04, 0.42), ringY = showSt ? Math.min(chipY - chipH / 2 - 0.16 - ringR, 0) : 0;
      items.push({ k: "ring", cx: scx, cy: ringY, r: ringR, w: 0.085, color: stHex });
      const nt = String(nr); T(nt, 0.3, scx - w1(nt, 0.3, 600) / 2, ringY + 0.19, 600, S.ink);
    }
  }
  if (im) items.push({ k: "img", x0: -imgW / 2, yTop: H / 2 - Ht + S.pad * 0.1, w: imgW, h: imgH, c });
  // Skala hela kortet efter texthöjden (tjockleken T ändras inte).
  const sc = v => v * k, sp = p => { const q = { ...p }; ["w", "h", "rt", "rb", "cx", "cy", "xa", "ya", "xb", "yb", "x0", "yTop", "r", "size"].forEach(f => { if (typeof q[f] === "number") q[f] *= k; }); if (q.pts) q.pts = q.pts.map(([a, b]) => [a * k, b * k]); return q; };
  const S2 = { ...S, rim: sc(S.rim), rad: sc(S.rad), pad: sc(S.pad), tail: sc(S.tail) };
  return { W: sc(Wc), H: sc(H), S: S2, k, bubble, stHex, base: base.map(sp), items: items.map(sp), bottom: sc(bottom), top: sc(H / 2 + S.rim), half: sc(Wc / 2 + S.rim), title: head.map(l => l.t).join(" ") };
}
const l3kRRectPts = (w, h, rt, rb, cx = 0, cy = 0) => {
  const p = [], arc = (x, y, r, a0) => { if (r <= 0) { p.push([x, y]); return; } for (let i = 0; i <= 6; i++) { const a = a0 + i * Math.PI / 12; p.push([x + r * Math.cos(a), y + r * Math.sin(a)]); } };
  const xa = cx - w / 2, xb = cx + w / 2, ya = cy - h / 2, yb = cy + h / 2;
  arc(xb - rb, ya + rb, rb, -Math.PI / 2); arc(xb - rt, yb - rt, rt, 0); arc(xa + rt, yb - rt, rt, Math.PI / 2); arc(xa + rb, ya + rb, rb, Math.PI);
  return p;
};
/* Skylten i 3D-vyn: samma kort som i IFC-filen, ritat på en canvas (ppm pixlar per meter). */
function l3kCard(c, nr, look = l3kLook(), sel = false) {
  const sp = l3kCardSpec(c, nr, look), ppm = Math.min(150 / sp.k, 2000 / (sp.half * 2));
  const wM = sp.half * 2, hM = sp.top - sp.bottom, cv = document.createElement("canvas");
  cv.width = Math.ceil(wM * ppm); cv.height = Math.ceil(hM * ppm);
  const g = cv.getContext("2d"), X = x => (x + sp.half) * ppm, Y = y => (sp.top - y) * ppm;
  const font = (w, px) => typeof ifcCtFont === "function" ? ifcCtFont(w, px) : `${w} ${px}px "Segoe UI", Arial, sans-serif`;
  const poly = pts => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.closePath(); g.fill(); };
  [...sp.base, ...sp.items].forEach(p => {
    g.fillStyle = g.strokeStyle = p.color;
    if (p.k === "rrect") poly(l3kRRectPts(p.w, p.h, p.rt, p.rb, p.cx, p.cy));
    else if (p.k === "poly") poly(p.pts);
    else if (p.k === "line") { g.lineWidth = Math.max(1, p.w * ppm); g.beginPath(); g.moveTo(X(p.xa), Y(p.ya)); g.lineTo(X(p.xb), Y(p.yb)); g.stroke(); }
    else if (p.k === "text") { g.font = font(p.weight, p.h * ppm); g.textBaseline = "alphabetic"; g.textAlign = "left"; g.fillText(p.t, X(p.x0), Y(p.yTop - p.h * 0.92)); }
    else if (p.k === "ring") { g.lineWidth = p.w * ppm; g.beginPath(); g.arc(X(p.cx), Y(p.cy), (p.r - p.w / 2) * ppm, 0, Math.PI * 2); g.stroke(); }
    else if (p.k === "img") { const i2 = l3kImg(p.c); if (i2) g.drawImage(i2, X(p.x0), Y(p.yTop), p.w * ppm, p.h * ppm); else { g.fillStyle = "#e5e7eb"; g.fillRect(X(p.x0), Y(p.yTop), p.w * ppm, p.h * ppm); } }
    else if (p.k === "icon") {
      const s = p.size * ppm, ox = X(p.cx) - s / 2, oy = Y(p.cy) - s / 2;
      g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = s * 0.13; g.beginPath();
      if (p.kind === "klar") { g.moveTo(ox + s * 0.18, oy + s * 0.52); g.lineTo(ox + s * 0.42, oy + s * 0.76); g.lineTo(ox + s * 0.84, oy + s * 0.26); }
      g.stroke();
    }
  });
  if (sel) { const m = 0.05 * sp.k; g.strokeStyle = "#2563eb"; g.lineWidth = m * ppm; g.beginPath(); l3kRRectPts(sp.W + sp.S.rim * 2 - m, sp.H + sp.S.rim * 2 - m, sp.S.rad + sp.S.rim, sp.S.rad + sp.S.rim).forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.closePath(); g.stroke(); }   // markerad (Ctrl+klick) för export
  cv.spec = sp; cv.wM = wM; cv.hM = hM;
  return cv;
}
/* Stolpen (Victor 2026-12-15: "knäcka pratbubblorna så att jag kan anpassa dom mot varandra", "Jag måste ha flera brytpunkter ungefär som när
   jag gör lägesbilden. Och kanske en gizmo i varje punkt"): c.path = [[dx, dy, dz], …] i meter från punkten, i ordning ut mot skylten.
   Sista punkten är skyltens fäste (kortets underkant eller pratbubblans spets). Utan path: rakt upp c.lift (äldre c.off = knä i sidled). */
const l3kOff = c => (Array.isArray(c.off) && c.off.length === 2 && c.off.every(Number.isFinite) ? c.off : [0, 0]);
function l3kPole(c) {
  if (Array.isArray(c.path) && c.path.length && c.path.every(p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))) return c.path.map(p => p.slice());
  const lift = Number.isFinite(c.lift) ? c.lift : L3K_LIFT, o = l3kOff(c);
  return o[0] || o[1] ? [[o[0], o[1], 0], [o[0], o[1], lift]] : [[0, 0, lift]];
}
function l3kSetPath(c, path) {
  const r3 = v => Math.round(v * 1000) / 1000;
  const p = path.map(q => q.map(r3)), last = p[p.length - 1];
  delete c.off;
  if (p.length === 1 && !last[0] && !last[1]) delete c.path; else c.path = p;
  c.lift = last[2];
}
const l3kBent = c => { const p = l3kPole(c); return p.length > 1 || !!(p[0][0] || p[0][1]); };
function l3kPts(c) {
  const base = new THREE.Vector3(c.pos[0] - l3.O[0], c.pos[1] - l3.O[1], c.pos[2] - l3.O[2]);
  const pts = l3kPole(c).map(q => base.clone().add(new THREE.Vector3(q[0], q[1], q[2])));
  return { base, pts, top: pts[pts.length - 1], pole: [base, ...pts] };
}
function l3kSignsBuild() {
  if (!l3) return;
  if (!l3.groups.csigns) { const g = new THREE.Group(); g.name = "csigns"; l3.groups.csigns = g; l3.scene.add(g); }
  const grp = l3.groups.csigns;
  l3Clear(grp);
  grp.visible = !l3k.hidden && l3kSigns();
  if (!grp.visible) return;
  const look = l3kLook();
  l3k.list.forEach((c, i) => {
    if (!l3k.showDone && c.done) return;
    if (!(typeof l3aOn !== "function" || l3aOn(c))) return; // släckt mapp
    const P = l3kPts(c), base = P.base, lift = l3kLift(c);
    const cv = l3kCard(c, i + 1, look, l3kUi.sel.has(c.id)), tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    if ("encoding" in tex) tex.encoding = THREE.sRGBEncoding;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: true, depthTest: false, alphaTest: 0.05 }));
    sp.material.userData.noEdl = true;   // skriver djup så att djupskuggningen (EDL) inte mörkar skylten med punktmolnets djup bakom den
    // Samma storlek och läge som i IFC-filen: kortets mitt ligger lika högt över punkten som i exporten (pratbubblan: spetsen mot stolpen).
    const spc = cv.spec, up = lift + (spc.bubble ? spc.S.tail : 0) + spc.H / 2;
    sp.scale.set(cv.wM, cv.hM, 1);
    sp.center.set(0.5, -spc.bottom / cv.hM); sp.position.copy(P.top).add(new THREE.Vector3(0, 0, up - lift));
    sp.userData.dz = up - lift;
    sp.userData.commentId = c.id; sp.renderOrder = 1000;   // alltid överst – punktmoln och modeller ska inte skymma skylten (Victor 2026-11-11)
    const pole = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P.pole), new THREE.LineBasicMaterial({ color: new THREE.Color(l3kCol(c)) }));
    pole.userData.noHit = true; pole.raycast = () => {}; pole.userData.commentId = c.id; pole.userData.kPart = "pole";
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(l3kCol(c)) }));
    dot.position.copy(base); dot.userData.noHit = true; dot.raycast = () => {}; dot.userData.commentId = c.id; dot.userData.kPart = "dot";
    grp.add(pole, dot, sp);
  });
}
/* Tryck på en skylt: öppna kommentaren (anropas först i 3D-vyns tryck). */
function l3kTap(e) {
  if (l3k.pick) return l3kPickTap(e);
  if (!l3 || !l3.groups.csigns || !l3.groups.csigns.visible || !l3.groups.csigns.children.length) return false;
  const r = l3.renderer.domElement.getBoundingClientRect(), rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), l3.camera);
  const hit = rc.intersectObjects(l3.groups.csigns.children.filter(o => o.isSprite), false)[0];
  if (!hit) return false;
  // Byggnaden framför skylten vinner.
  const front = typeof l3Ray === "function" ? l3Ray(e, l3Surfaces())[0] : null;
  if (front && front.distance < hit.distance - 0.05) return false;
  const c = l3k.list.find(x => x.id === hit.object.userData.commentId);
  if (!c) return false;
  // Ctrl+klick: markera skylten (tillsammans med objekt) för Exportera markerade som IFC (Victor 2026-12-15).
  if (e.ctrlKey || e.metaKey) {
    if (l3kUi.sel.has(c.id)) l3kUi.sel.delete(c.id); else l3kUi.sel.add(c.id);
    l3kSignsBuild(); l3kRenderTab(); l3Render();
    l3Status(l3kUi.sel.size ? `${l3kUi.sel.size} kommentarer markerade. Högerklick på ett markerat objekt › Exportera markerade som IFC tar med dem i samma fil.` : "Inga kommentarer markerade.");
    return true;
  }
  l3kOpen(c);
  return true;
}
function l3kPlace() {
  if (!l3) return;
  const at = c => new THREE.Vector3(c.pos[0] - l3.O[0], c.pos[1] - l3.O[1], c.pos[2] - l3.O[2]);
  l3kHandlesPlace();
  l3k.els.forEach((el, id) => {
    const c = l3k.list.find(x => x.id === id);
    if (!c || l3k.hidden || l3kSigns()) { el.style.display = "none"; return; } // skyltarna i 3D har numret
    const q = l3ToScreen(at(c));
    el.style.display = q.behind ? "none" : "flex"; el.style.left = q.x + "px"; el.style.top = q.y + "px";
  });
  const pop = document.getElementById("v3CPop"), c = l3k.open;
  if (pop && c && !pop.classList.contains("hidden")) {
    const q = l3ToScreen(at(c)), host = l3.renderer.domElement.getBoundingClientRect();
    const w = pop.offsetWidth || 300, h = pop.offsetHeight || 200;
    pop.style.left = Math.max(8, Math.min(host.width - w - 8, q.x + 18)) + "px";
    pop.style.top = Math.max(8, Math.min(host.height - h - 8, q.y - 24)) + "px";
    pop.classList.toggle("far", !!q.behind);
  }
}

/* ---- Popupen ------------------------------------------------------------------------------------- */
/* Färgrutorna (kommentarens färg) – i redigeringen och under Färg. */
const l3kColsHtml = c => `${L3K_COLORS.map(col => `<button type="button" data-kcol="${col}" class="${(c.color || L3K_COLORS[0]) === col ? "on" : ""}" style="background:${col}" title="${col}"></button>`).join("")}<label class="v3-cpop-own" title="Egen färg"><input type="color" data-kcolin value="${escHtml(c.color || L3K_COLORS[0])}" />${uiIcon("plus")}</label>`;
function l3kOpen(c, edit) {
  l3k.open = c; l3k.editMode = !!edit && c !== l3k.draft;
  let pop = document.getElementById("v3CPop");
  if (!pop) { pop = document.createElement("div"); pop.id = "v3CPop"; pop.className = "v3-cpop"; l3.renderer.domElement.parentElement.appendChild(pop); pop.onpointerdown = e => e.stopPropagation(); pop.onclick = e => e.stopPropagation(); pop.onkeydown = e => e.stopPropagation(); }
  const esc = escHtml, isNew = c === l3k.draft, t = c.target || {};
  const kindLbl = { place: "Etablering", ifc: "IFC-objekt", item: "Planerat objekt", point: "" }[t.kind] || "";
  const I = n => uiIcon(n), col = l3kCol(c), nr = l3k.list.indexOf(c) + 1, stv = l3kStatus(c);
  const ini = n => String(n || "?").split(/[\s.@_-]+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join("") || "?";
  const msg = (by, at, text, cls) => `<div class="v3-cmsg ${cls}"><span class="v3-cav">${esc(ini(by))}</span><div><div class="v3-cpop-meta"><b>${esc(by || "Okänd")}</b>${esc(l3kDate(at))}</div><p>${esc(text).replace(/\n/g, "<br>")}</p></div></div>`;
  // Omgjord 2026-12-16 (Victor: "kommentarsmenyn saknar ikoner och ser allmänt basic och barnslig ut"): samma formspråk som resten av 3D-vyn –
  // ljus glasruta, raka linjeikoner, verktygsrad i rubriken, status som segment och svaret med skicka-knapp.
  pop.innerHTML = `<div class="v3-cpop-h"><span class="v3-cpop-badge" style="--kc:${col}">${isNew ? I("message") : nr}</span><div class="v3-cpop-t"><b title="${esc(t.name || "")}">${esc(t.name || (isNew ? "Ny kommentar" : "Kommentar"))}</b><em>${esc([kindLbl, t.model].filter(Boolean).join(" · ") || (isNew ? "Punkt i 3D" : l3kDate(c.at)))}</em></div>
      <div class="v3-cpop-tb">${isNew || edit ? "" : `<button type="button" data-k="edit" title="Ändra texten och läget">${I("pencil")}</button><button type="button" data-k="dup" title="Duplicera: klicka sedan där kopian ska sitta">${I("copy")}</button><button type="button" data-k="moveto" title="Flytta till ett annat objekt eller en annan plats">${I("move")}</button><button type="button" class="bad" data-k="del" title="Ta bort kommentaren">${I("trash")}</button><i></i>`}<button type="button" data-k="close" title="Stäng (Esc)">${I("x")}</button></div></div>
    ${isNew || edit ? `<div class="v3-cpop-cols" title="Kommentarens färg">${l3kColsHtml(c)}</div>
      <div class="v3-cpop-meta solo"><b>${esc(l3kMe())}</b>${esc(l3kDate(c.at))}</div>
      <textarea id="v3CText" rows="4" placeholder="Skriv en kommentar…">${esc(c.text || "")}</textarea>
      <div class="v3-cpop-f"><span class="v3-cpop-k">Ctrl+Enter sparar</span><button type="button" data-k="cancel">Avbryt</button><button type="button" class="pri" data-k="save">${I("check")}Spara</button></div>`
    : `<div class="v3-cpop-st" role="radiogroup" aria-label="Status">${Object.entries(L3K_STATUS).map(([k, v]) => `<button type="button" data-kst="${k}" class="s-${k} ${stv === k ? "on" : ""}" role="radio" aria-checked="${stv === k}"><i></i>${v}</button>`).join("")}</div>
      <div class="v3-cpop-body">
        ${msg(c.by, c.at, c.text, c.done ? "done" : "")}
        ${(c.replies || []).map(r => msg(r.by, r.at, r.text, "reply")).join("")}
      </div>
      <div class="v3-cpop-rp"><textarea id="v3CReply" rows="1" placeholder="Svara…"></textarea><button type="button" class="pri" data-k="reply" title="Skicka svaret (Ctrl+Enter)">${I("send")}</button></div>
      <details class="v3-csec" ${l3k.colOpen ? "open" : ""} data-sec="col"><summary>${I("palette")}<span>Färg</span><em><i class="sw" style="background:${col}"></i></em>${I("chevR")}</summary><div class="v3-cpop-cols">${l3kColsHtml(c)}</div></details>
      ${l3kCardUi(c)}`}`;
  pop.classList.remove("hidden");
  const on = (k, fn) => { const b = pop.querySelector(`[data-k="${k}"]`); if (b) b.onclick = fn; };
  on("close", l3kClose); on("cancel", l3kClose);
  const setCol = async col => { if (!col || c.color === col) return; c.color = col; const ta0 = pop.querySelector("#v3CText"), keep = ta0 ? ta0.value : null; l3kOpen(c, edit); if (keep != null) { const t2 = pop.querySelector("#v3CText"); if (t2) t2.value = keep; } if (!isNew) { l3kDraw(); await l3kWrite(c); } };
  pop.querySelectorAll("[data-kcol]").forEach(b => { b.onclick = () => setCol(b.dataset.kcol); });
  const ci = pop.querySelector("[data-kcolin]"); if (ci) ci.onchange = () => setCol(ci.value);
  on("save", async () => {
    const v = pop.querySelector("#v3CText").value.trim();
    if (!v) { pop.querySelector("#v3CText").focus(); return; }
    c.text = v;
    if (isNew) { l3k.list.push(c); l3k.draft = null; }
    else c.edited = new Date().toISOString();
    l3kOpen(c); l3kDraw();
    await l3kWrite(c);
    l3Status(`Kommentar sparad${c.target && c.target.name ? ` på ${c.target.name}` : ""}.`);
  });
  on("reply", async () => {
    const ta = pop.querySelector("#v3CReply"), v = ta.value.trim();
    if (!v) { ta.focus(); return; }
    c.replies = [...(c.replies || []), { by: l3kMe(), at: new Date().toISOString(), text: v }];
    l3kOpen(c); await l3kWrite(c);
  });
  pop.querySelectorAll("[data-kst]").forEach(b => { b.onclick = async () => { const v = b.dataset.kst; if (v === l3kStatus(c)) return; c.done = v === "klar"; c.card = c.card || {}; if (v === "pagar") c.card.pagar = true; else delete c.card.pagar; if (!Object.keys(c.card).length) delete c.card; l3kOpen(c); l3kDraw(); await l3kWrite(c); }; });
  const cs = pop.querySelector('[data-sec="col"]'); if (cs) cs.ontoggle = () => { l3k.colOpen = cs.open; };
  on("edit", () => l3kOpen(c, true));
  on("dup", () => l3kPickStart(c, true));
  on("moveto", () => l3kPickStart(c, false));
  l3kCardWire(pop, c);
  on("del", async () => {
    if (!(await uiConfirm("Ta bort kommentaren och dess svar?"))) return;
    l3k.list = l3k.list.filter(x => x.id !== c.id); l3kClose(); l3kDraw();
    await l3kWrite(c, true);
  });
  const ta = pop.querySelector("#v3CText");
  if (ta) { ta.focus(); ta.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) pop.querySelector('[data-k="save"]').click(); if (e.key === "Escape") l3kClose(); }; }
  const rp = pop.querySelector("#v3CReply");
  if (rp) rp.oninput = () => { rp.style.height = "auto"; rp.style.height = Math.min(120, rp.scrollHeight) + "px"; };
  if (rp) rp.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) pop.querySelector('[data-k="reply"]').click(); if (e.key === "Escape") l3kClose(); };
  l3kDraw();
}
/* Skyltens rutor i popupen (Victor 2026-12-15: "att jag ska kunna justera på alla olika rutor"): text och etikett per ruta (tomt = standard),
   en bock för att visa eller dölja rutan, status Öppen/Pågår/Klar, texthöjd och knäckt stolpe. Ändringen syns direkt på skylten i 3D-vyn
   och följer med i IFC-exporten. Dold bakom "Skylt". */
function l3kCardUi(c) {
  const esc = escHtml, o = c.card || {}, h = o.hide || {}, lab = o.lab || {}, d = l3kCardDefaults(c), look = l3kLook(), stv = l3kStatus(c);
  const chk = (hk, on, title) => `<input type="checkbox" ${hk ? `data-ch="${hk}"` : "disabled"} ${on ? "checked" : ""} title="${title || "Visa eller dölj rutan"}" />`;
  const txt = (k, ph, cls = "") => `<input type="text" class="${cls}" data-cf="${k}" value="${esc(o[k] || "")}" placeholder="${esc(ph || "–")}" />`;
  const labIn = k => `<input type="text" class="lab" data-cl="${k}" value="${esc(lab[k] != null ? lab[k] : "")}" placeholder="${esc(L3K_LAB[k])}" title="Etikett (t.ex. Entreprenör i stället för Av)" />`;
  const row = (name, inner, ck = "") => `<div class="v3-ccard-r"><span class="ck">${ck}</span><label>${name}</label>${inner}</div>`;
  const glob = Number(l3Prefs().kTextH) || L3K_TH;
  const I = n => uiIcon(n), sub = (ic, t) => `<div class="v3-ccard-sh">${I(ic)}${t}</div>`, sc = c.img && c.img.sched;
  return `<details class="v3-csec v3-ccard" ${l3k.cardOpen ? "open" : ""}><summary>${I("tag")}<span>Skylt</span><em>${look === "bubbla" ? "Pratbubbla" : "Skylt"}${c.img ? " · bild" : ""}</em>${I("chevR")}</summary>
    ${sub("sliders", "Utseende")}
    ${row("Form", `<select data-clook><option value="skylt" ${look === "skylt" ? "selected" : ""}>Skylt</option><option value="bubbla" ${look === "bubbla" ? "selected" : ""}>Pratbubbla</option></select>`)}
    ${row("Texthöjd", `<input type="text" inputmode="decimal" data-cf="th" value="${esc(o.th || "")}" placeholder="${String(glob).replace(".", ",")} m" title="Rubrikens höjd i meter. Resten av skylten skalas med. Tomt = samma som alla (${String(glob).replace(".", ",")} m)." /><button type="button" data-k="thall" title="Använd den här texthöjden på alla skyltar som inte har en egen">Alla</button>`)}
    ${row("Status", `<span class="v3-ccard-n">${L3K_STATUS[stv]} – visas som chip</span>`, chk("status", !h.status))}
    ${row("Nummer", `<span class="v3-ccard-n">Ring med kommentarens nummer</span>`, `<input type="checkbox" data-cnr ${o.showNr ? "checked" : ""} title="Ring med kommentarens nummer" />`)}
    ${sub("type", "Innehåll")}
    ${row("Rubrik", txt("title", d.title), chk(null, true, "Rubriken visas alltid"))}
    ${row("Text", txt("body", d.body || "Resten av texten"), chk("body", !h.body))}
    ${["by", "date", "obj"].map(k => `<div class="v3-ccard-r"><span class="ck">${chk(k, !h[k])}</span>${labIn(k)}${txt(k, d[k])}</div>`).join("")}
    <div class="v3-ccard-r"><span class="ck">${chk("extra", !h.extra)}</span><input type="text" class="lab" data-cf="extraL" value="${esc(o.extraL || "")}" placeholder="Etikett" title="Etikett för den egna raden (får vara tom)" />${txt("extra", "Valfri text")}</div>
    ${row("Svar", `<span class="v3-ccard-n">Antal svar</span>`, chk("svar", !h.svar))}
    ${sub("image", "Bild")}
    <div class="v3-ccard-img">${c.img ? `<span class="ck">${chk("img", !h.img)}</span>` : ""}<button type="button" data-k="imgpick" title="En bild, PDF eller SVG längst ner på skylten. Du kan också klistra in en skärmbild med Ctrl+V när rutan är öppen.">${I("upload")}${c.img ? "Byt bild" : "Bild eller PDF"}</button><button type="button" data-k="sched" title="${sc ? "Rita om tidplanen (t.ex. för en ny vecka) eller ändra urvalet" : "Läs in en tidplan från Excel (P6, Powerproject) och rita om den för skylten: bara perioden som gäller, korta namn och stor text"}">${I("calendar")}${sc ? "Ändra tidplan" : "Tidplan från Excel"}</button>${c.img ? `<button type="button" class="ic bad" data-k="imgdel" title="Ta bort bilden från skylten">${I("trash")}</button>` : ""}<input type="file" accept="image/*,.pdf,.svg,.xlsx,.xls,.csv,application/pdf,image/svg+xml" data-cimg hidden /></div>
    ${c.img ? row("Bredd", `<input type="text" inputmode="decimal" data-cf="imgW" value="${esc(o.imgW || "")}" placeholder="auto (m)" title="Bildens bredd i meter vid texthöjden ${String(L3K_TH).replace(".", ",")} m" />`) : ""}
    ${c.img ? row("I IFC", `<select data-cikind title="Dokument: få färger och skarp text (tidplan, ritning, PDF). Foto: fler färger och mindre brus (skärmbild av 3D, foto).">${[["", "Auto"], ["doc", "Dokument"], ["photo", "Foto"]].map(([v, l]) => `<option value="${v}" ${(c.img.kind || "") === v ? "selected" : ""}>${l}${v === "" && l3kImg(c) ? ` (${l3kImgKind({ img: {} }, l3kImg(c)) === "photo" ? "foto" : "dokument"})` : ""}</option>`).join("")}</select><select data-cires title="Upplösning: högre ger skarpare text men större fil. Max behövs för en tät tidplan.">${L3K_RES.map(([v, l]) => `<option value="${v}" ${(l3kImgRes()) === v ? "selected" : ""}>${l}</option>`).join("")}</select>`) : ""}
    ${l3kBent(c) ? sub("route", "Stolpe") + row("Brytpunkter", `<span class="v3-ccard-n">${((n2) => n2 === 0 ? "Sned stolpe" : n2 === 1 ? "1 brytpunkt" : n2 + " st")(l3kPole(c).length - 1)}</span><button type="button" data-k="cardstraight" title="Ta bort brytpunkterna: skylten rakt ovanför punkten igen">Rak stolpe</button>`) : ""}
    <div class="v3-ccard-f"><span>Tomt fält = standard. Stolpen: + lägger till en brytpunkt, dubbelklick tar bort.</span><button type="button" data-k="cardreset" title="Återställ skylten till standard">${I("undo")}Återställ</button></div></details>`;
}
function l3kCardWire(pop, c) {
  const det = pop.querySelector(".v3-ccard"); if (!det) return;
  det.ontoggle = () => { l3k.cardOpen = det.open; };
  let tm = null;
  const redraw = () => { clearTimeout(tm); tm = setTimeout(() => { l3kSignsBuild(); l3Render(); }, 120); };
  const tidy = () => {
    const o = c.card || {};
    Object.keys(o).forEach(k => { if (typeof o[k] === "string" && !o[k].trim()) delete o[k]; if (o[k] === false) delete o[k]; });
    ["hide", "lab"].forEach(g => { if (o[g]) { Object.keys(o[g]).forEach(k => { if (!o[g][k] && o[g][k] !== "") delete o[g][k]; }); if (!Object.keys(o[g]).length) delete o[g]; } });
    if (Object.keys(o).length) c.card = o; else delete c.card;
  };
  const save = async () => { tidy(); redraw(); await l3kWrite(c); };
  const card = () => (c.card = c.card || {});
  det.querySelectorAll("[data-cf]").forEach(inp => { inp.oninput = () => { card()[inp.dataset.cf] = inp.value; redraw(); }; inp.onchange = save; });
  // Etikett: tomt fält = standard (Av, Datum, Objekt). Ett mellanslag ger ingen etikett alls.
  det.querySelectorAll("[data-cl]").forEach(inp => { inp.oninput = () => { const o = card(); o.lab = o.lab || {}; if (inp.value === "") delete o.lab[inp.dataset.cl]; else o.lab[inp.dataset.cl] = inp.value; redraw(); }; inp.onchange = save; });
  det.querySelectorAll("[data-ch]").forEach(cb => { cb.onchange = () => { const o = card(); o.hide = o.hide || {}; o.hide[cb.dataset.ch] = !cb.checked; save(); }; });
  const nr = det.querySelector("[data-cnr]"); if (nr) nr.onchange = () => { card().showNr = nr.checked; save(); };
  const stt = det.querySelector("[data-cstat]"); if (stt) stt.onchange = async () => { const v = stt.value, was = c.done; c.done = v === "klar"; card().pagar = v === "pagar"; tidy(); if (was !== c.done) { l3kOpen(c); l3kDraw(); } else redraw(); await l3kWrite(c); };
  const lk = det.querySelector("[data-clook]"); if (lk) lk.onchange = () => { l3SetPref("kIfcLook", lk.value); redraw(); if (typeof l3kRenderTab === "function") l3kRenderTab(); };
  const on = (k, fn) => { const b = det.querySelector(`[data-k="${k}"]`); if (b) b.onclick = fn; };
  on("thall", () => { const v = Number(String((c.card || {}).th || "").replace(",", ".")); if (!(v > 0)) { l3Status("Skriv en texthöjd i meter först, t.ex. 0,6.", true); return; } l3SetPref("kTextH", v); delete c.card.th; save(); l3kOpen(c); l3Status(`Alla skyltar utan egen texthöjd har nu ${String(v).replace(".", ",")} m.`); });
  on("cardstraight", () => { const old = l3kPole(c); l3kSetPath(c, [[0, 0, old[old.length - 1][2]]]); l3kOpen(c); l3kPathCommit(c, old, "rak stolpe"); });
  const fi = det.querySelector("[data-cimg]");
  on("imgpick", () => fi && fi.click());
  if (fi) fi.onchange = () => { if (fi.files && fi.files[0]) l3kImgSet(c, fi.files[0]); };
  on("sched", () => { if (typeof l3ksOpen === "function") l3ksOpen(c); });
  on("imgdel", async () => { delete c.img; l3kOpen(c); l3kDraw(); await l3kWrite(c); });
  const im2 = det.querySelector("[data-cikind]"); if (im2) im2.onchange = async () => { if (im2.value) c.img.kind = im2.value; else delete c.img.kind; if (c !== l3k.draft) await l3kWrite(c); };
  const ir = det.querySelector("[data-cires]"); if (ir) ir.onchange = () => l3SetPref("kImgRes", Number(ir.value));
  // Klistra in en skärmbild (Ctrl+V) medan rutan är öppen.
  pop.onpaste = e => { if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !(e.clipboardData && [...e.clipboardData.items].some(x => /^image\//.test(x.type)))) return; const it = e.clipboardData && [...e.clipboardData.items].find(x => /^image\//.test(x.type)); if (!it) return; e.preventDefault(); l3kImgSet(c, it.getAsFile()); };
  on("cardreset", async () => { delete c.card; l3kOpen(c); l3kDraw(); await l3kWrite(c); });
}
/* Duplicera och flytta (Victor 2026-12-15: "duplicera och flytta runt kommentarer så jag slipper skriva om dom varje gång från början"):
   nästa klick i 3D bestämmer var kommentaren (eller kopian) ska sitta. Punkten fäster mot hörn och kanter, och kommentaren kopplas till
   objektet man klickar på. Esc avbryter. */
function l3kPickStart(c, copy) {
  l3kPickEnd();
  l3k.pick = { c, copy };
  const host = l3.renderer.domElement;
  l3k.pick.mv = ev => { if (typeof l3ShowMarker === "function") l3ShowMarker(!ev.altKey && typeof l3Snap === "function" ? l3Snap(ev) : null); };
  l3k.pick.key = ev => { if (ev.key === "Escape") { ev.stopPropagation(); l3kPickEnd(); l3Status(copy ? "Ingen kopia gjordes." : "Kommentaren står kvar."); } };
  host.addEventListener("pointermove", l3k.pick.mv); window.addEventListener("keydown", l3k.pick.key, true);
  host.style.cursor = "crosshair";
  const pop = document.getElementById("v3CPop"); if (pop) pop.classList.add("hidden");
  l3Status(copy ? "Klicka där kopian ska sitta (Esc avbryter)." : "Klicka där kommentaren ska sitta (Esc avbryter).");
}
function l3kPickEnd() {
  const k = l3k.pick; if (!k) return;
  l3.renderer.domElement.removeEventListener("pointermove", k.mv); window.removeEventListener("keydown", k.key, true);
  l3.renderer.domElement.style.cursor = "";
  if (typeof l3ShowMarker === "function") l3ShowMarker(null);
  l3k.pick = null;
}
function l3kPickTap(e) {
  const { c, copy } = l3k.pick;
  const hits = typeof l3Ray === "function" ? l3Ray(e, typeof l3Surfaces === "function" ? l3Surfaces() : [l3.scene]) : [];
  const sn = !e.altKey && typeof l3Snap === "function" ? l3Snap(e) : null;
  let pt = sn && sn.point ? sn.point.clone() : hits[0] ? hits[0].point.clone() : null;
  if (!pt && typeof l3pcPick === "function") { const pk = l3pcPick(e); if (pk && pk.point) pt = pk.point.clone(); }
  if (!pt) { l3Status("Klicka på ett objekt, marken eller punktmolnet (Esc avbryter).", true); return true; }
  l3kPickEnd();
  const pos = [pt.x + l3.O[0], pt.y + l3.O[1], pt.z + l3.O[2]].map(v => Math.round(v * 1000) / 1000), target = l3kTarget(hits[0] || null);
  if (copy) {
    const n = JSON.parse(JSON.stringify(c));
    Object.assign(n, { id: ghNewId(), pos, target, by: l3kMe(), at: new Date().toISOString(), replies: [], folder: (typeof l3a !== "undefined" && l3a.cur) || c.folder || null });
    delete n.edited;
    l3k.list.push(n); l3kDraw(); l3kOpen(n); l3kWrite(n);
    if (typeof l3VPush === "function") l3VPush(() => { l3k.list = l3k.list.filter(x => x.id !== n.id); if (l3k.open === n) l3kClose(); l3kDraw(); l3kWrite(n, true); }, () => { l3k.list.push(n); l3kDraw(); l3kWrite(n); }, "duplicera kommentar");
    l3Status(`Kopia ${l3k.list.length} skapad${target.kind !== "point" && target.name ? ` på ${target.name}` : ""} – ändra texten under ✎ eller Skylt (Ctrl+Z ångrar).`);
  } else {
    const was = { pos: c.pos.slice(), target: c.target }, now = { pos, target };
    const set = s2 => { c.pos = s2.pos.slice(); c.target = s2.target; l3kDraw(); l3kWrite(c); };
    set(now); l3kOpen(c);
    if (typeof l3VPush === "function") l3VPush(() => set(was), () => set(now), "flytta kommentar");
    l3Status(`Kommentaren är flyttad${target.kind !== "point" && target.name ? ` till ${target.name}` : ""} (Ctrl+Z ångrar).`);
  }
  return true;
}
function l3kClose() {
  const pop = document.getElementById("v3CPop");
  if (pop) pop.classList.add("hidden");
  l3k.open = null; l3k.draft = null; l3k.editMode = false;
  l3kDraw();
}
/* ---- Handtag (Victor 2026-10-10: "ett handtag på insättningspunkten för kommentaren så att jag kan flytta
   den i sidled och längsled och samma för kommentarbubblan också i höjdled") ---------------------------
   För kommentaren som är öppen eller ensam markerad i listan: ett handtag på punkten och ett där stolpen
   möter skylten (skyltens höjd över punkten, Skift: jämna 10 cm). Sparas när man släpper; Ctrl+Z ångrar.
   Punkten glider på ytan av det objekt kommentaren skapades på och lämnar det aldrig (Victor 2026-10-10:
   "punkten ska alltid ha koppling mot 3d-objekten den är skapad på") – utanför objektet står den kvar. */
const L3K_LIFT = 2.2;
const L3K_MOVE = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/></svg>';
const l3kLift = c => { const p = Array.isArray(c.path) && c.path.length ? c.path[c.path.length - 1] : null; return p && Number.isFinite(p[2]) ? p[2] : Number.isFinite(c.lift) ? c.lift : L3K_LIFT; };
const l3kH = { xy: null, z: null, drag: null };
function l3kActive() {
  if (l3k.hidden) return null;
  const a = l3kActive0();
  return a && (typeof l3aOn !== "function" || l3aOn(a)) ? a : null;
}
/* Handtagen visas först när redigeringen av kommentaren öppnats (Victor 2026-10-13: "inte alltid se handtagen när jag
   markerat en kommentar") – ✎ i kommentarens ruta. Bara markerad/öppnad kommentar har inga handtag. */
function l3kActive0() {
  // Handtag på insättningspunkten (flytta) och skylten (höjd) så fort en kommentar är öppen – även en ny som ännu inte sparats (Victor 2026-11-11).
  if (l3k.open && (l3k.list.includes(l3k.open) || l3k.open === l3k.draft)) return l3k.open;
  return null;
}
/* Handtag: punkten (glider på objektet) och en gizmo i varje brytpunkt: mitten drar fritt i sidled, pilarna längs X (öster), Y (norr)
   och Z (upp). + mitt på varje del av stolpen lägger till en brytpunkt; dubbelklick på en punkts mitt tar bort den. */
const L3K_SVG = p => `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`;
const L3K_AX = { x: { v: [1, 0, 0], col: "#dc2626", t: "öster–väster (X)" }, y: { v: [0, 1, 0], col: "#16a34a", t: "norr–söder (Y)" }, z: { v: [0, 0, 1], col: "#2563eb", t: "höjdled (Z)" } };
function l3kGz(key, cls, html, title, down, dbl) {
  l3kH.gz = l3kH.gz || new Map();
  let b = l3kH.gz.get(key);
  if (!b) {
    b = document.createElement("button"); b.type = "button"; b.className = "v3-khandle " + cls; b.title = title; b.innerHTML = html;
    b.onpointerdown = e => down(e); b.onclick = e => e.stopPropagation();
    if (dbl) b.ondblclick = e => { e.preventDefault(); e.stopPropagation(); dbl(); };
    l3.renderer.domElement.parentElement.appendChild(b); l3kH.gz.set(key, b);
  }
  b.dataset.used = "1";
  return b;
}
function l3kHandlesPlace() {
  const c = l3kActive(), visible = c && (l3k.showDone || !c.done);
  if (l3kH.gz) l3kH.gz.forEach(b => { b.dataset.used = ""; });
  if (!visible) { if (l3kH.xy) l3kH.xy.style.display = "none"; if (l3kH.gz) l3kH.gz.forEach(b => { b.style.display = "none"; }); return; }
  if (!l3kH.xy) {
    const b = document.createElement("button"); b.type = "button"; b.className = "v3-khandle xy"; b.title = "Dra för att flytta kommentarens punkt – den fäster mot hörn, kanter och mittpunkter och glider annars på objektets yta (Alt: utan fäste)";
    b.innerHTML = L3K_SVG("M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3");
    b.onpointerdown = e => l3kHDown(e, "xy"); b.onclick = e => e.stopPropagation();
    l3.renderer.domElement.parentElement.appendChild(b); l3kH.xy = b;
  }
  const P = l3kPts(c), col = l3kCol(c), drag = l3kH.drag;
  const put = (el, p, show, color = col) => { const q = l3ToScreen(p); el.style.display = show && !q.behind ? "grid" : "none"; el.style.left = q.x + "px"; el.style.top = q.y + "px"; el.style.borderColor = color; el.style.color = color; return q; };
  put(l3kH.xy, P.base, true); l3kH.xy.classList.toggle("drag", !!(drag && drag.kind === "xy"));
  const signs = l3kSigns();
  P.pts.forEach((p, i) => {
    const last = i === P.pts.length - 1;
    const ctr = l3kGz(`p${i}`, "kp", L3K_SVG("M12 5v14M5 12h14"), `${last ? "Skyltens fäste" : `Brytpunkt ${i + 1}`}: klicka för att visa pilarna, dra för att flytta i sidled. Den lägger sig i lod och våg med de andra punkterna (Alt: fritt, Skift: jämna 10 cm)${last ? "" : ". Dubbelklick tar bort punkten"}.`, e => l3kHDown(e, "pc", i), last ? null : () => l3kPointDel(c, i));
    const q = put(ctr, p, signs), on = l3kSelPt(c) === i;
    ctr.classList.toggle("drag", !!(drag && drag.kind === "pc" && drag.i === i));
    ctr.classList.toggle("mini", !on);
    Object.entries(L3K_AX).forEach(([a, ax]) => {
      const el = l3kGz(`p${i}${a}`, "ka", L3K_SVG("M5 12h14M13 6l6 6-6 6"), `Dra längs ${ax.t}`, e => l3kHDown(e, "pa", i, a));
      const q1 = l3ToScreen(p.clone().add(new THREE.Vector3(...ax.v))), vx = q1.x - q.x, vy = q1.y - q.y, L = Math.hypot(vx, vy);
      const show = on && signs && !q.behind && L > 4;   // bara den valda punkten har pilar; pilen rakt mot kameran går inte att dra
      el.style.display = show ? "grid" : "none"; if (!show) return;
      el.style.left = q.x + vx / L * 30 + "px"; el.style.top = q.y + vy / L * 30 + "px"; el.style.borderColor = ax.col; el.style.color = ax.col;
      el.firstChild.style.transform = `rotate(${Math.atan2(vy, vx)}rad)`;
      el.classList.toggle("drag", !!(drag && drag.kind === "pa" && drag.i === i && drag.a === a));
    });
  });
  // + mitt på varje del: ny brytpunkt där.
  P.pole.slice(1).forEach((p, i) => {
    const el = l3kGz(`add${i}`, "kadd", L3K_SVG("M12 6v12M6 12h12"), "Lägg till en brytpunkt här", e => { e.preventDefault(); e.stopPropagation(); l3kPointAdd(c, i); });
    put(el, P.pole[i].clone().lerp(p, 0.5), signs && !drag);
  });
  l3kH.gz.forEach(b => { if (!b.dataset.used) b.style.display = "none"; });
}
/* Vald brytpunkt (Victor 2026-12-15: "bara visa gizmo när man trycker i punkten"): bara den har X/Y/Z-pilar. */
function l3kSelPt(c) { const s = l3kH.sel; return s && c && s.id === c.id ? s.i : -1; }
/* Lod och våg (Victor 2026-12-15: "sätta dom i lod till varandra"): en punkt som dras nära en annan punkts X, Y eller höjd
   lägger sig exakt på den, så att delarna blir lodräta eller vågräta. Gäller stolpens egna punkter, punkten på objektet och
   de andra kommentarernas stolpar. En streckad linje visar vad den ligger i linje med. Alt: fritt. */
function l3kAlignCands(c, i) {
  const P = l3kPts(c), out = P.pole.filter((p, k) => k !== i + 1);
  l3k.list.forEach(o => { if (o === c || !o.pos || (!l3k.showDone && o.done) || (typeof l3aOn === "function" && !l3aOn(o))) return; try { out.push(...l3kPts(o).pole); } catch (er) { /* trasig */ } });
  return { base: P.base, pts: out };
}
function l3kAlign(cand, q, axes, tol) {
  const p = new THREE.Vector3(...q).add(cand.base), hits = [];
  axes.forEach(k => {
    const key = "xyz"[k]; let best = null, bd = tol;
    cand.pts.forEach(o => { const dd = Math.abs(o[key] - p[key]); if (dd < bd) { bd = dd; best = o; } });
    if (best) { p[key] = best[key]; hits.push(best); }
  });
  q[0] = p.x - cand.base.x; q[1] = p.y - cand.base.y; q[2] = p.z - cand.base.z;
  return hits.map(o => [o.clone(), p.clone()]);
}
function l3kGuide(segs) {
  let g = l3kH.guide;
  if (!segs || !segs.length) { if (g) g.visible = false; return; }
  if (!g) {
    g = l3kH.guide = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0xf97316, dashSize: 0.15, gapSize: 0.1, depthTest: false, transparent: true }));
    g.renderOrder = 999; g.frustumCulled = false; l3.scene.add(g);
  }
  g.geometry.dispose(); g.geometry = new THREE.BufferGeometry().setFromPoints(segs.flat()); g.computeLineDistances(); g.visible = true;
}
/* Brytpunkterna: undo med Ctrl+Z. */
function l3kPathCommit(c, was, label) {
  const now = l3kPole(c), set = p => { l3kSetPath(c, p); l3kDraw(); l3kWrite(c); };
  if (typeof l3VPush === "function") l3VPush(() => set(was), () => set(now), label);
  l3kDraw(); if (c !== l3k.draft) l3kWrite(c);
}
function l3kPointAdd(c, i) {
  const was = l3kPole(c), p = [[0, 0, 0], ...was], a = p[i], b = p[i + 1];
  was.splice(i, 0, a.map((v, k) => (v + b[k]) / 2));
  l3kH.sel = { id: c.id, i };
  const old = l3kPole(c); l3kSetPath(c, was); l3kPathCommit(c, old, "brytpunkt till");
  l3Status(`Brytpunkt ${i + 1} tillagd – dra i den (Ctrl+Z ångrar).`);
}
function l3kPointDel(c, i) {
  const old = l3kPole(c); if (i >= old.length - 1) return;
  const p = old.slice(); p.splice(i, 1); l3kSetPath(c, p); l3kPathCommit(c, old, "brytpunkt bort");
  l3Status("Brytpunkten är borttagen (Ctrl+Z ångrar).");
}
/* Flyttar skylt, stolpe och punkt för en kommentar utan att bygga om skyltarna (medan man drar). */
function l3kSignMove(c) {
  const g = l3.groups.csigns; if (!g) return;
  const P = l3kPts(c), base = P.base, top = P.top;
  g.children.forEach(o => {
    if (o.userData.commentId !== c.id) return;
    if (o.isSprite) o.position.copy(top).add(new THREE.Vector3(0, 0, o.userData.dz || 0));
    else if (o.userData.kPart === "dot") o.position.copy(base);
    else if (o.userData.kPart === "pole") { o.geometry.dispose(); o.geometry = new THREE.BufferGeometry().setFromPoints(P.pole); }
  });
}
/* Samma objekt som kommentaren gäller? (Kommentarer på marken eller en punkt får ligga på vilken yta som helst.) */
function l3kSameTarget(t, h) {
  if (!t || t.kind === "point") return true;
  const u = l3kTarget(h);
  if (u.kind !== t.kind) return false;
  if (t.kind === "ifc") return t.guid ? u.guid === t.guid : u.name === t.name && u.model === t.model;
  return u.id === t.id;
}
/* Punkten under markören på kommentarens objekt, eller null. */
function l3kSurfaceAt(ev, c) {
  const hits = typeof l3Ray === "function" ? l3Ray(ev, typeof l3Surfaces === "function" ? l3Surfaces() : [l3.scene]) : [];
  const pnt = c.target && c.target.kind === "point";   // fri punkt (mark, punktmoln): glider på valfri yta eller på punktmolnet
  const h = hits.find(x => pnt || l3kSameTarget(c.target, x));
  if (h) return h.point.clone();
  const pk = pnt && typeof l3pcPick === "function" ? l3pcPick(ev) : null;
  return pk && pk.point ? pk.point.clone() : null;
}
function l3kHDown(e, kind, i, a) {
  const c = l3kActive(); if (!c) return;
  e.preventDefault(); e.stopPropagation();
  const el = e.currentTarget; el.setPointerCapture(e.pointerId);
  const d = l3kH.drag = { kind, i, a, c, pos0: c.pos.slice(), path0: l3kPole(c), x0: e.clientX, y0: e.clientY, moved: false };
  const planeHit = ev => { const r = l3.renderer.domElement.getBoundingClientRect(), rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), l3.camera); return rc.ray.intersectPlane(d.plane, new THREE.Vector3()); };
  if (kind === "pc") { d.wasSel = l3kSelPt(c) === i; l3kH.sel = { id: c.id, i }; l3kHandlesPlace(); }
  if (kind === "xy") l3kH.sel = null;
  if (kind === "pc" || kind === "pa") {
    const p = l3kPts(c).pts[i];
    // Fångavstånd för lod/våg: ca 12 px vid punkten.
    const s0 = l3ToScreen(p), px = Math.max(...Object.values(L3K_AX).map(ax => { const s1 = l3ToScreen(p.clone().add(new THREE.Vector3(...ax.v))); return Math.hypot(s1.x - s0.x, s1.y - s0.y); }), 1);
    d.tol = 12 / px; d.cand = l3kAlignCands(c, i);
    if (kind === "pc") { d.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -p.z); d.h0 = planeHit(e); }
    else { const p0 = l3ToScreen(p), p1 = l3ToScreen(p.clone().add(new THREE.Vector3(...L3K_AX[a].v))); d.v = [p1.x - p0.x, p1.y - p0.y]; d.vv = d.v[0] * d.v[0] + d.v[1] * d.v[1] || 1; }
  }
  const r3 = v => Math.round(v * 1000) / 1000, snap = (v, ev) => (ev.shiftKey ? Math.round(v * 10) / 10 : v);
  const mv = ev => {
    if (Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) > 2) d.moved = true;
    if (!d.moved) return;
    if (kind === "xy") {
      // Fäster mot objektens hörn, kanter och mittpunkter (samma fästen som måttverktyget) så att calloutens punkt sitter exakt på objektet
      // (Victor 2026-12-15: "insättningspunkten ska liksom snappa mot objekt så att jag riktigt kan få till en snygg callout"). Alt: utan fäste.
      const sn = !ev.altKey && typeof l3Snap === "function" ? l3Snap(ev) : null, fast = sn && sn.point && !/^(face|ground|grid)$/.test(sn.kind);
      const h = fast ? sn.point.clone() : l3kSurfaceAt(ev, c);
      if (typeof l3ShowMarker === "function") l3ShowMarker(fast ? sn : null);
      el.classList.toggle("off", !h);
      if (!h) return; // utanför objektet: punkten står kvar på objektet
      c.pos = [r3(h.x + l3.O[0]), r3(h.y + l3.O[1]), r3(h.z + l3.O[2])];
    } else {
      const path = d.path0.map(q => q.slice()), q = path[i];
      if (kind === "pc") { const h = planeHit(ev); if (!h || !d.h0) return; q[0] = snap(d.path0[i][0] + h.x - d.h0.x, ev); q[1] = snap(d.path0[i][1] + h.y - d.h0.y, ev); }
      else { const k = "xyz".indexOf(a); q[k] = snap(d.path0[i][k] + ((ev.clientX - d.x0) * d.v[0] + (ev.clientY - d.y0) * d.v[1]) / d.vv, ev); }
      l3kGuide(ev.altKey ? null : l3kAlign(d.cand, q, kind === "pc" ? [0, 1] : ["xyz".indexOf(a)], d.tol));
      if (i === path.length - 1) q[2] = Math.max(0.3, q[2]);   // skylten minst 30 cm över punkten
      l3kSetPath(c, path);
    }
    try { l3kSignMove(c); } catch (er) { /* ny kommentar utan skylt än */ }
    l3Render();
  };
  const up = () => {
    el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
    l3kH.drag = null; el.classList.remove("off"); l3kGuide(null);
    if (kind === "xy" && typeof l3ShowMarker === "function") l3ShowMarker(null);
    if (!d.moved) { if (kind === "pc" && d.wasSel) l3kH.sel = null; l3kHandlesPlace(); l3Render(); return; }   // klick på vald punkt döljer pilarna
    if (c === l3k.draft) { l3Render(); return; }   // ny kommentar: läget följer med när den sparas
    if (kind !== "xy") { if (JSON.stringify(l3kPole(c)) !== JSON.stringify(d.path0)) { l3kPathCommit(c, d.path0, "flytta brytpunkt"); l3Status("Stolpen är ändrad (Ctrl+Z ångrar)."); } else l3Render(); return; }
    if (c.pos.join() === d.pos0.join()) { l3Status("Punkten står kvar – den kan bara flyttas på objektet den sitter på."); l3Render(); return; }
    const now = c.pos.slice(), was = d.pos0, apply = s => { c.pos = s.slice(); l3kDraw(); l3kWrite(c); };
    if (typeof l3VPush === "function") l3VPush(() => apply(was), () => apply(now), "flytta kommentaren");
    l3kDraw(); l3kWrite(c);
    l3Status("Kommentarens punkt är flyttad (Ctrl+Z ångrar).");
  };
  el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
}
function l3kToggle() { l3k.hidden = !l3k.hidden; if (l3k.hidden) l3kClose(); l3kDraw(); }

/* ---- Fliken Kommentarer (Victor 2026-10-10: "en egen meny bredvid grupper") ---------------------- */
const l3kUi = { q: "", sel: new Set(), anchor: null };
function l3kRenderTab() {
  const host = document.getElementById("v3PalComments");
  if (!host || host.classList.contains("hidden")) return;
  if (!l3k.loaded) { host.innerHTML = `<div class="v3-pal-hint"><span class="pm-spin"></span> Hämtar kommentarerna…</div>`; l3kLoad().then(() => l3kRenderTab()); return; }
  const esc = escHtml, I = L3_ICO, t = l3kUi.q.trim().toLowerCase();
  const all = l3k.list.map((c, i) => ({ c, nr: i + 1 }));
  const list = all.filter(({ c }) => (l3k.showDone || !c.done) && (!t || [c.text, c.by, c.target && c.target.name, ...(c.replies || []).map(r => r.text)].join(" ").toLowerCase().includes(t)));
  const open = l3k.list.filter(c => !c.done).length, done = l3k.list.length - open;
  // Markeringen: bara kommentarer som finns kvar (Victor 2026-10-10: "ctrl klick för att välja flera och shift klicka för att välja flera på rad").
  l3kUi.sel.forEach(id => { if (!l3k.list.some(c => c.id === id)) l3kUi.sel.delete(id); });
  const nSel = l3kUi.sel.size;
  host.innerHTML = `<div class="v3-kc-top"><input type="search" class="v3-pp-q" id="v3KQ" placeholder="Sök i kommentarerna…" value="${esc(l3kUi.q)}" /></div>
    <div class="v3-kc-opts">
      <label class="v3-chk"><input type="checkbox" id="v3KShow" ${l3k.hidden ? "" : "checked"} /> Visa i 3D</label>
      <label class="v3-chk"><input type="checkbox" id="v3KSigns" ${l3kSigns() ? "checked" : ""} /> Som skyltar</label>
      <label class="v3-chk"><input type="checkbox" id="v3KDone" ${l3k.showDone ? "checked" : ""} /> Klara (${done})</label>
    </div>
    ${typeof l3aHtml === "function" ? l3aHtml() : ""}
    <button type="button" class="v3-msec-h v3-ksec-h" id="v3KListHead" aria-expanded="${!l3Prefs().kListShut}" title="Fäll ihop eller ut kommentarerna"><i>›</i>Kommentarer <span>${l3k.list.length}${nSel ? ` · ${nSel} markerade` : ""}</span></button>
    <div class="v3-ksec-b" ${l3Prefs().kListShut ? "hidden" : ""}>
    <div class="v3-kc-list">${list.length ? list.map(({ c, nr }) => `<div class="v3-kc ${typeof l3aOn !== "function" || l3aOn(c) ? "" : "off"} ${c.done ? "done" : ""} ${l3k.open && l3k.open.id === c.id ? "on" : ""} ${l3kUi.sel.has(c.id) ? "sel" : ""}">
        <label class="v3-kc-col" title="Byt färg"><input type="color" data-kccol="${esc(c.id)}" value="${esc(c.color || L3K_COLORS[0])}" /><i style="background:${l3kCol(c)}">${nr}</i></label>
        <button type="button" class="v3-kc-b" data-kcgo="${esc(c.id)}" title="Klick: zooma till kommentaren · Ctrl+klick: välj flera · Skift+klick: välj flera i rad"><b>${esc(String(c.text).slice(0, 160))}</b><em>${c.folder && typeof l3aFolderName === "function" && l3aFolderName(c.folder) ? `<span class="v3-fchip">${esc(l3aFolderName(c.folder))}</span>` : ""}${esc([c.target && c.target.name, c.by, new Date(c.at).toLocaleDateString("sv-SE", { day: "numeric", month: "short" }), (c.replies || []).length ? `${c.replies.length} svar` : ""].filter(Boolean).join(" · "))}</em></button>
        <button type="button" class="v3-ic" data-kcdone="${esc(c.id)}" title="${c.done ? "Öppna igen" : "Markera som klar"}">${uiIcon(c.done ? "undo" : "check")}</button>
        <button type="button" class="v3-ic" data-kcdup="${esc(c.id)}" title="Duplicera: klicka sedan där kopian ska sitta">${uiIcon("copy")}</button>
        <button type="button" class="v3-ic" data-kcmove="${esc(c.id)}" title="Flytta kommentaren: dra punkten (flytta på ytan) och skylten (höjd) i 3D">${uiIcon("move")}</button>
        <button type="button" class="v3-ic" data-kcdel="${esc(c.id)}" title="Ta bort">${I.trash}</button>
      </div>`).join("") : `<div class="v3-pal-hint">${l3k.list.length ? "Ingen kommentar matchar." : "Inga kommentarer än. Högerklicka på ett objekt i 3D → Kommentar här…"}</div>`}</div>
    ${l3k.list.length ? `<div class="v3-grp-acts"><select id="v3KLook" title="Hur kommentarerna ser ut i IFC-filen"><option value="skylt" ${(l3Prefs().kIfcLook || "skylt") === "skylt" ? "selected" : ""}>Skylt</option><option value="bubbla" ${l3Prefs().kIfcLook === "bubbla" ? "selected" : ""}>Pratbubbla</option></select><button type="button" id="v3KIfcSel" ${nSel ? "" : "disabled"} title="De markerade kommentarerna (Ctrl+klick / Skift+klick i listan) som 3D-skyltar i en ny IFC-fil i Trimble Connect">${I.upload} Exportera markerade${nSel ? ` (${nSel})` : ""}</button>${nSel ? `<button type="button" id="v3KSelClr" title="Avmarkera alla">Avmarkera</button>` : ""}<button type="button" id="v3KIfc" title="Alla kommentarer som syns i listan som riktiga 3D-skyltar (skylt, stolpe, 3D-text och egenskaper) i en ny IFC-fil i Trimble Connect – vända mot vyn du har nu">${I.upload} Exportera alla som 3D-skyltar</button></div>` : ""}
    ${l3k.list.length ? `<div class="v3-pal-hint">${open} öppna${done ? ` · ${done} klara` : ""} · högerklick i 3D → Kommentar här… skapar en ny.</div>` : ""}
    </div>
    ${typeof l3mTabHtml === "function" ? l3mTabHtml() : ""}
    ${typeof l3phTabHtml === "function" ? l3phTabHtml() : ""}
    ${typeof l3rtTabHtml === "function" ? l3rtTabHtml() : ""}`;
  if (typeof l3mBindTab === "function") l3mBindTab(host);
  if (typeof l3phBindTab === "function") l3phBindTab(host);
  if (typeof l3rtBindTab === "function") l3rtBindTab(host);
  if (typeof l3aBind === "function") l3aBind(host);
  const kh = host.querySelector("#v3KListHead"); if (kh) kh.onclick = () => { l3SetPref("kListShut", !l3Prefs().kListShut); l3kRenderTab(); };
  const q = host.querySelector("#v3KQ");
  q.oninput = () => { l3kUi.q = q.value; const pos = q.selectionStart; l3kRenderTab(); const n = document.getElementById("v3KQ"); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
  host.querySelector("#v3KShow").onchange = e => { l3k.hidden = !e.target.checked; if (l3k.hidden) l3kClose(); l3kDraw(); };
  host.querySelector("#v3KSigns").onchange = e => { l3SetPref("cSigns", e.target.checked); l3kDraw(); };
  host.querySelector("#v3KDone").onchange = e => { l3k.showDone = e.target.checked; l3kDraw(); };
  const find = id => l3k.list.find(x => x.id === id);
  const exBtn = (id, ids) => { const ex = host.querySelector(id); if (ex) ex.onclick = async () => { ex.disabled = true; try { await l3kExportIfc(ids && ids()); } catch (e) { /* statusraden */ } if (ex.isConnected) ex.disabled = !!ids && !l3kUi.sel.size; }; };
  exBtn("#v3KIfc", null);
  const look = host.querySelector("#v3KLook"); if (look) look.onchange = () => { l3SetPref("kIfcLook", look.value); l3kSignsBuild(); l3Render(); };
  exBtn("#v3KIfcSel", () => [...l3kUi.sel]);
  const clr = host.querySelector("#v3KSelClr"); if (clr) clr.onclick = () => { l3kUi.sel.clear(); l3kUi.anchor = null; l3kRenderTab(); };
  // Klick zoomar bara till kommentaren (öppnar inte redigeringen); Ctrl+klick väljer flera, Skift+klick ett intervall.
  const ids = list.map(({ c }) => c.id);
  host.querySelectorAll("[data-kcgo]").forEach(b => { b.onclick = e => {
    const c = find(b.dataset.kcgo); if (!c) return;
    if (e.shiftKey && l3kUi.anchor && ids.includes(l3kUi.anchor)) {
      const a = ids.indexOf(l3kUi.anchor), z = ids.indexOf(c.id);
      if (!(e.ctrlKey || e.metaKey)) l3kUi.sel.clear();
      ids.slice(Math.min(a, z), Math.max(a, z) + 1).forEach(id => l3kUi.sel.add(id));
      l3kRenderTab(); l3Render(); return;
    }
    if (e.ctrlKey || e.metaKey) { if (l3kUi.sel.has(c.id)) l3kUi.sel.delete(c.id); else l3kUi.sel.add(c.id); l3kUi.anchor = c.id; l3kRenderTab(); l3Render(); return; }
    l3kUi.sel.clear(); l3kUi.sel.add(c.id); l3kUi.anchor = c.id;
    l3k.hidden = false; l3kDraw();
    l3FlyTo(new THREE.Vector3(c.pos[0] - l3.O[0], c.pos[1] - l3.O[1], c.pos[2] - l3.O[2]), 18);
    l3kRenderTab();
  }; });
  host.querySelectorAll("[data-kccol]").forEach(inp => { inp.onchange = async () => { const c = find(inp.dataset.kccol); if (!c) return; c.color = inp.value; l3kDraw(); if (l3k.open === c) l3kOpen(c); await l3kWrite(c); }; });
  host.querySelectorAll("[data-kcdone]").forEach(b => { b.onclick = async () => { const c = find(b.dataset.kcdone); if (!c) return; c.done = !c.done; l3kDraw(); if (l3k.open === c) l3kOpen(c); await l3kWrite(c); }; });
  host.querySelectorAll("[data-kcmove]").forEach(b => { b.onclick = e => { e.stopPropagation(); const c = find(b.dataset.kcmove); if (!c) return; if (l3k.hidden) { l3k.hidden = false; l3kDraw(); } l3kOpen(c, true); if (typeof l3FlyTo === "function") l3FlyTo(new THREE.Vector3(c.pos[0] - l3.O[0], c.pos[1] - l3.O[1], c.pos[2] - l3.O[2]), 14); l3Status("Dra i handtagen vid kommentaren: punkten fäster mot objektet, stolpens punkter flyttas med pilarna. Till ett annat objekt: Flytta till… i kommentarens ruta."); }; });
  host.querySelectorAll("[data-kcdup]").forEach(b => { b.onclick = e => { e.stopPropagation(); const c = find(b.dataset.kcdup); if (!c) return; if (l3k.hidden) { l3k.hidden = false; l3kDraw(); } l3kPickStart(c, true); }; });
  host.querySelectorAll("[data-kcdel]").forEach(b => { b.onclick = async () => { const c = find(b.dataset.kcdel); if (!c || !(await uiConfirm("Ta bort kommentaren och dess svar?"))) return; l3k.list = l3k.list.filter(x => x !== c); if (l3k.open === c) l3kClose(); l3kDraw(); await l3kWrite(c, true); }; });
}

/* ---- Kommentarerna som riktiga 3D-skyltar i IFC (Victor 2026-10-10: "riktig solid 3d så jag kan
   exportera till tc och visa dom där") ----------------------------------------------------------------
   Varje kommentar: en skylt (platta i kommentarens färg) på en stolpe ovanför punkten och en markering
   vid punkten, med texten som 3D-text på båda sidor. Skylten vänds mot den vy man har när man exporterar.
   Egenskaperna (text, av, datum, status, svar, objekt) ligger i "4D-planering". Ny fil i TC varje gång. */
const L3K_IFC = { T: 0.06, tT: 0.02, pad: 0.12 };
function l3kIfcBuild(list) {
  if (!list.length) return null;
  const doc = ifcDoc("4D-planering – " + (plan ? plan.name : ""), "Kommentarer från 3D-vyn i Lägesplan"), E = doc.E;
  // Vyns riktning (vågrätt): skylten vänds mot den som tittar. r = läsriktning, n = skyltens framsida.
  const d = l3.orbit.target.clone().sub(l3.camera.position); d.z = 0;
  if (d.lengthSq() < 1e-9) d.set(0, 1, 0);
  d.normalize();
  const r = [d.y, -d.x], n = [-d.x, -d.y];
  const elems = [];
  /* Utseende (Victor 2026-12-15): kortet efter SketchUp-tilläggets bubblor, eller pratbubbla (pref kIfcLook). Layouten kommer från l3kCardSpec,
     samma som skylten i 3D-vyn. Kant, kort och spets blir tunna kroppar; innehållet (riktigt typsnitt via ifc-canvastext.js, linjer, chip, ring)
     blir platta ytor strax framför kortet, byggda en gång och använda på båda sidor. Saknas canvas/THREE används streckfonten. */
  const look = l3kLook();
  const canvasOk = typeof ifcCanvasSolid === "function" && typeof THREE !== "undefined" && THREE.ShapeUtils && typeof document !== "undefined";
  const sty = {};
  const st = (hex, label) => sty[hex] || (sty[hex] = doc.style("kom-" + hex, hex, label));
  const dir = v => E(`IFCDIRECTION(${ifcPt(v)})`);
  const W1 = (t, h, w) => canvasOk ? ifcCanvasTextWidth(t, h, w) : ifcTextStrokes(String(t).toUpperCase()).width * h / 6;
  const text = (t, h, x0, yTop, weight, color) => canvasOk
    ? ifcCanvasText(doc, t, { h, t: 0.008, x0, yTop, weight, style: st(color, "Text"), flat: true })
    : ifcTextSolid(doc, t, { h: h * 0.72, t: 0.012, rx: 1, ry: 0, start: x0, across: yTop - h * 0.5, style: st(color, "Text") });
  const slab = (poly, z0, t, color, label) => {
    const pl = E(`IFCPOLYLINE((${[...poly, poly[0]].map(q => E(`IFCCARTESIANPOINT((${ifcNum(q[0])},${ifcNum(q[1])}))`)).join(",")}))`);
    const it = E(`IFCEXTRUDEDAREASOLID(${E(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${pl})`)},${E(`IFCAXIS2PLACEMENT3D(${E(`IFCCARTESIANPOINT(${ifcPt([0, 0, z0])})`)},${dir([0, 0, 1])},${dir([1, 0, 0])})`)},${dir([0, 0, 1])},${ifcNum(t)})`);
    E(`IFCSTYLEDITEM(${it},(${st(color, label)}),$)`); return it;
  };
  const rod = (x, y, z, len, rad, color, label, axis = [0, 1, 0], ref = [1, 0, 0]) => {
    const it = E(`IFCEXTRUDEDAREASOLID(${E(`IFCCIRCLEPROFILEDEF(.AREA.,$,$,${ifcNum(rad)})`)},${E(`IFCAXIS2PLACEMENT3D(${E(`IFCCARTESIANPOINT(${ifcPt([x, y, z])})`)},${dir(axis)},${dir(ref)})`)},${dir([0, 0, 1])},${ifcNum(len)})`);
    E(`IFCSTYLEDITEM(${it},(${st(color, label)}),$)`); return it;
  };
  const icon = (kind, cx, cy, size, color) => !canvasOk ? null : ifcCanvasSolid(doc, { w: size, h: size, ppm: 140 / size, x0: cx - size / 2, y0: cy + size / 2, t: 0.004, flat: true, style: st(color, "Ikon"), draw: (g, k) => {
    const s = size * k; g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = s * 0.13;
    if (kind === "klar") { g.beginPath(); g.moveTo(s * 0.18, s * 0.52); g.lineTo(s * 0.42, s * 0.76); g.lineTo(s * 0.84, s * 0.26); g.stroke(); }
  } });
  list.forEach(({ c, nr }) => {
    const sp = l3kCardSpec(c, nr, look, W1), S = sp.S, T = S.T, W = sp.W, H = sp.H, col = l3kCol(c);
    const first = sp.title || "Kommentar";
    const P = c.pos, lift = l3kLift(c) + (sp.bubble ? S.tail : 0), up = lift + H / 2;   // S.tail är skalad med texthöjden
    const axes = (o, rx, ry, nx, ny) => E(`IFCLOCALPLACEMENT(${doc.sitePl},${E(`IFCAXIS2PLACEMENT3D(${E(`IFCCARTESIANPOINT(${ifcPt(o)})`)},${dir([nx, ny, 0])},${dir([rx, ry, 0])})`)})`);
    const path = l3kPole(c), last = path[path.length - 1], center = [P[0] + last[0], P[1] + last[1], P[2] + up];
    // Skyltens koordinatsystem: X = läsriktning, Y = uppåt, Z = mot betraktaren (kortet centrerat i Z).
    const parts = sp.base.map(b => b.role === "board"
      ? slab(l3kRRectPts(b.w, b.h, b.rt, b.rb, b.cx, b.cy), -T / 2 - 0.006, T + 0.012, b.color, b.label)
      : slab(b.k === "poly" ? b.pts : l3kRRectPts(b.w, b.h, b.rt, b.rb, b.cx, b.cy), -T / 2 - 0.004, T + 0.008, b.color, b.label));
    // Stolpen genom alla brytpunkter (Victor 2026-12-15): en stav per del, från punkten ut till skyltens fäste och sedan upp till kortet.
    const loc = w => { const dx = w[0] - last[0], dy = w[1] - last[1]; return [dx * r[0] + dy * r[1], w[2] - up, dx * n[0] + dy * n[1]]; };
    const seg = (a2, b2) => {
      const v = [b2[0] - a2[0], b2[1] - a2[1], b2[2] - a2[2]], L = Math.hypot(...v); if (L < 0.005) return;
      const ax = v.map(x => x / L), rf = Math.abs(ax[1]) < 0.9 ? [ax[2], 0, -ax[0]] : [0, -ax[2], ax[1]], rl = Math.hypot(...rf);
      parts.push(rod(a2[0], a2[1], a2[2], L + 0.015, 0.03, "#9aa3ad", "Stolpe", ax, rf.map(x => x / rl)));
    };
    const pl = [[0, 0, 0], ...path].map(loc);
    for (let k = 0; k + 1 < pl.length; k++) seg(pl[k], pl[k + 1]);
    const anc = pl[pl.length - 1]; seg(anc, [anc[0], -H / 2 + 0.02, anc[2]]);
    const bp = pl[0];
    parts.push(rod(bp[0], bp[1], bp[2], 0.05, 0.18, col, "Markering"));
    parts.push(rod(bp[0], bp[1] + 0.05, bp[2], 0.03, 0.1, "#ffffff", "Markering"));
    const name = `Kommentar ${nr}: ${first.slice(0, 60)}`;
    const el = doc.proxy(name, c.text || "", "4D-kommentar", axes(center, r[0], r[1], n[0], n[1]), doc.shape(parts.join(","), "SweptSolid"), c.id);
    elems.push(el);
    doc.props(el, [["Text", c.text || ""], ["Av", c.by || ""], ["Datum", c.at ? c.at.slice(0, 16).replace("T", " ") : ""], ["Status", L3K_STATUS[l3kStatus(c)]],
      ["Svar", (c.replies || []).map(x => `${x.by || ""}: ${x.text}`).join(" | ")], ["Objekt", (c.target && c.target.name) || ""], ["Objektets GUID", (c.target && c.target.guid) || ""],
      ["Nummer", nr], ["Arbetsyta", plan ? plan.name || "" : ""]]);
    // Innehållet: platta ytor strax framför kortet (byggs en gång, används på båda sidor).
    const z = 0.002;
    const line = p => { const dx = p.xb - p.xa, dy = p.yb - p.ya, L = Math.hypot(dx, dy) || 1, nx = -dy / L * p.w / 2, ny = dx / L * p.w / 2; return slab([[p.xa + nx, p.ya + ny], [p.xa - nx, p.ya - ny], [p.xb - nx, p.yb - ny], [p.xb + nx, p.yb + ny]], 0, z, p.color, "Linje"); };
    const items = sp.items.map(p => {
      if (p.k === "text") return text(p.t, p.h, p.x0, p.yTop, p.weight, p.color);
      if (p.k === "line") return line(p);
      if (p.k === "rrect") return slab(l3kRRectPts(p.w, p.h, p.rt, p.rb, p.cx, p.cy), 0, p.chip ? 0.004 : z, p.color, p.label);
      if (p.k === "icon") return icon(p.kind, p.cx, p.cy, p.size, p.color);
      if (p.k === "img") return l3kIfcImg(doc, p, st);
      if (p.k === "ring" && canvasOk) {
        const sz = p.r * 2 + 0.02;
        return ifcCanvasSolid(doc, { w: sz, h: sz, ppm: 220 / sz, x0: p.cx - sz / 2, y0: p.cy + sz / 2, t: z, flat: true, style: st(p.color, "Ring"), draw: (g, k) => {
          g.lineWidth = p.w * k; g.beginPath(); g.arc(sz * k / 2, sz * k / 2, (p.r - p.w / 2) * k, 0, Math.PI * 2); g.stroke();
        } });
      }
      return null;
    });
    const its = items.flat().filter(Boolean); if (!its.length) return;
    const shp = doc.shape(its.join(","), "Tessellation");
    const mapped = sp.items.flatMap(p => p.mapped || []), shp2 = mapped.length ? doc.shape(mapped.join(","), "MappedRepresentation") : null;
    [[1, 1], [-1, -1]].forEach(([sr, sn]) => {
      const dz = T / 2 + 0.006 + 0.004;   // 4 mm framför kortet (1 mm flimrade i Trimble Connect, Victor 2026-12-15)
      const o = [center[0] + sn * n[0] * dz, center[1] + sn * n[1] * dz, center[2]];
      elems.push(doc.proxy(`${name} – text`, "Text", "4D-kommentartext", axes(o, sr * r[0], sr * r[1], sn * n[0], sn * n[1]), shp, c.id, `${c.id}|text|${sr > 0 ? "fram" : "bak"}`));
      if (shp2) elems.push(doc.proxy(`${name} – bildtext`, "Text i bilden", "4D-kommentartext", axes(o, sr * r[0], sr * r[1], sn * n[0], sn * n[1]), shp2, c.id, `${c.id}|bildtext|${sr > 0 ? "fram" : "bak"}`));
    });
  });
  const d2 = new Date(), p2 = x => String(x).padStart(2, "0");
  const fileName = `Kommentarer ${plan ? plan.name : ""} ${d2.getFullYear()}-${p2(d2.getMonth() + 1)}-${p2(d2.getDate())} kl ${p2(d2.getHours())}.${p2(d2.getMinutes())}.${p2(d2.getSeconds())}.ifc`.replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ");
  const fn = typeof tcUniqueName === "function" ? tcUniqueName(fileName) : fileName;
  return { text: doc.finish(elems, fn), fileName: fn, n: list.length };
}
/* ids: bara de kommentarerna (markerade i listan); annars alla som syns. Numret är alltid kommentarens nummer i listan. */
async function l3kExportIfc(ids) {
  const want = ids ? new Set(ids) : null;
  const list = l3k.list.map((c, i) => ({ c, nr: i + 1 })).filter(({ c }) => want ? want.has(c.id) : (l3k.showDone || !c.done) && (typeof l3aOn !== "function" || l3aOn(c)));
  if (!list.length) { l3Status("Inga kommentarer att exportera.", true); return null; }
  await l3kImgReady(list.map(x => x.c));
  const r = l3kIfcBuild(list);
  let file = new File([new TextEncoder().encode(r.text)], r.fileName, { type: "application/x-step" });
  // Stora filer (bilder) packas som .ifczip – Trimble Connect läser det direkt och filen blir ca 5 ggr mindre.
  if (file.size > 400e3 && typeof ifcZipBytes === "function") {
    try { if (typeof fflate === "undefined" && typeof l3msScript === "function") await l3msScript("vendor/three/fflate.min.js", () => typeof fflate !== "undefined"); r.fileName = r.fileName.replace(/\.ifc$/i, ".ifczip"); file = new File([ifcZipBytes(r.text, r.fileName.replace(/\.ifczip$/i, ".ifc"))], r.fileName, { type: "application/zip" }); }
    catch (e) { console.warn("Kunde inte packa", e); }
  }
  r.kB = Math.round(file.size / 1024);
  const key = "kifc";
  busyProgress(key, `Sparar ${r.fileName}`, 0.3);
  try {
    if (!window.opener || window.opener.closed) { if (typeof downloadBlob === "function") downloadBlob(file, r.fileName); busyProgress(key, "", null); l3Toast(`${r.n} kommentarer hämtade som IFC till datorn: ${r.fileName}. Öppna lägesplanen via 4D-planering för att också spara i Trimble Connect.`, null, null, 9000); return r; }
    const up = await askOpener("tcUpload", { folder: "Lägesplan", files: [file] }, 10 * 60 * 1000);
    busyProgress(key, "", null);
    l3Toast(`${r.n} kommentarer sparade som 3D-skyltar i Trimble Connect: ${r.fileName} (${r.kB} kB)${up && up.folder ? ` (${up.folder})` : ""}.`, null, null, 9000);
    return r;
  } catch (e) { busyProgress(key, "", null); l3Status("Kunde inte spara kommentarerna i Trimble Connect: " + e.message, true); throw e; }
}
/* Kommentarer som följer med Exportera markerade som IFC (Victor 2026-12-15: "markera både kommentaren och mobilkranen i bilden och tryck på
   exportera ifc"): de som är markerade (Ctrl+klick på skylten eller i listan) och de som sitter på något av de markerade objekten.
   Numret är kommentarens nummer i listan. */
function l3kForExport(pids, guids) {
  const P = new Set(pids || []), G = new Set(guids || []);
  return l3k.list.map((c, i) => ({ c, nr: i + 1 })).filter(({ c }) => {
    if (l3kUi.sel.has(c.id)) return true;
    if (!(l3k.showDone || !c.done) || !(typeof l3aOn !== "function" || l3aOn(c)) || l3k.hidden) return false;
    const t = c.target || {};
    return (t.kind === "place" && P.has(t.id)) || (t.kind === "ifc" && t.guid && G.has(t.guid));
  });
}
