/* 3D-editorn – spela in Montageordningens kalender som video (Victor 2026-12-28: "det måste ju gå att spela in så att jag kan delge mitt arbete").

   Bild för bild, inte i realtid: en tung modell ger en långsammare inspelning men aldrig en hackig film. MP4 (H.264) i första hand, så att filen går att
   öppna i telefonen, Teams, PowerPoint och Outlook; WebM om webbläsaren saknar H.264-kodare. Kodningen görs i webbläsaren (WebCodecs), inget laddas upp.
   I bilden: rubrik, datum och vecka, vad som pågår och en tidslinje. Kameran står still, följer filmens kameravyer eller går sakta runt platsen.
   Efteråt sätts kamera, datum och storlek tillbaka. Prefix l3v4. */

const l3v4 = { open: false, st: null, last: null, url: "" };
const L3V4_DEF = { res: 1080, fps: 30, cam: "still", look: "view", title: null, from: "", to: "" };
const l3v4Opt = () => (l3v4.o || (l3v4.o = { ...L3V4_DEF, ...((typeof l3Prefs === "function" && l3Prefs().m4Video) || {}), title: null, from: "", to: "" }));
const l3v4Mb = n => (n / 1e6).toFixed(1).replace(".", ",") + " MB";

/* ---- MP4-skrivare: ett H.264-spår, indexet först så att filmen börjar spelas direkt i telefon och webb ------------------------------------------ */
class L3V4Mp4 {
  constructor(w, h, fps) { this.w = w; this.h = h; this.fps = fps; this.avcc = null; this.s = []; }
  add(data, ms, key) { this.s.push({ data, ms, key: !!key }); }
  finish() {
    const T = 90000, d = Math.round(T / this.fps), n = this.s.length, dur = n * d, u8 = (...a) => Uint8Array.from(a), str = t => Uint8Array.from(t, c => c.charCodeAt(0));
    const u32 = (...a) => { const b = new Uint8Array(a.length * 4), v = new DataView(b.buffer); a.forEach((x, i) => v.setUint32(i * 4, x >>> 0)); return b; }, u16 = (...a) => { const b = new Uint8Array(a.length * 2), v = new DataView(b.buffer); a.forEach((x, i) => v.setUint16(i * 2, x)); return b; };
    const box = (t, ...p) => { const len = 8 + p.reduce((a, x) => a + x.length, 0), o = new Uint8Array(len); o.set(u32(len)); o.set(str(t), 4); let k = 8; p.forEach(x => { o.set(x, k); k += x.length; }); return o; }, full = (t, v, f, ...p) => box(t, u32((v << 24) | f), ...p);
    const mtx = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000), cto = this.s.map((s, i) => Math.round(s.ms * T / 1000) - i * d), re = cto.some(c => Math.abs(c) > 1);
    const avc1 = box("avc1", new Uint8Array(6), u16(1), new Uint8Array(16), u16(this.w, this.h), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xFFFF), box("avcC", this.avcc), box("colr", str("nclx"), u16(1, 1, 1), u8(0)));
    const moov = off => box("moov",
      full("mvhd", 0, 0, u32(0, 0, T, dur, 0x10000), u16(0x100, 0), u32(0, 0), mtx, new Uint8Array(24), u32(2)),
      box("trak", full("tkhd", 0, 3, u32(0, 0, 1, 0, dur, 0, 0), u16(0, 0, 0, 0), mtx, u32(this.w * 65536, this.h * 65536)),
        box("mdia", full("mdhd", 0, 0, u32(0, 0, T, dur), u16(0x55C4, 0)), full("hdlr", 0, 0, u32(0), str("vide"), u32(0, 0, 0), str("Video\0")),
          box("minf", full("vmhd", 0, 1, new Uint8Array(8)), box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1))),
            box("stbl", full("stsd", 0, 0, u32(1), avc1), full("stts", 0, 0, u32(1, n, d)), ...(re ? [full("ctts", 1, 0, u32(n, ...cto.flatMap(c => [1, c])))] : []),
              full("stss", 0, 0, (() => { const k = this.s.flatMap((s, i) => (s.key ? [i + 1] : [])); return u32(k.length, ...k); })()), full("stsc", 0, 0, u32(1, 1, n, 1)),
              full("stsz", 0, 0, u32(0, n), (() => { const b = new Uint8Array(n * 4), v = new DataView(b.buffer); this.s.forEach((s, i) => v.setUint32(i * 4, s.data.length)); return b; })()), full("stco", 0, 0, u32(1, off)))))));
    const ftyp = box("ftyp", str("isom"), u32(0x200), str("isomiso2avc1mp41")), off = ftyp.length + moov(0).length + 8, size = this.s.reduce((a, s) => a + s.data.length, 0);
    return new Blob([ftyp, moov(off), u32(size + 8), str("mdat"), ...this.s.map(s => s.data)], { type: "video/mp4" });
  }
}
/* Kodaren: H.264 i MP4 om den finns, annars VP9/VP8 i WebM (lagesplan-3drfilm.js). */
async function l3v4Encoder(W, H, fps) {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return null;
  const bitrate = Math.round(W * H * fps * 0.12), lv = H > 1440 ? "33" : H > 1080 ? "32" : "28";
  for (const codec of ["avc1.6400" + lv, "avc1.4d00" + lv, "avc1.4200" + lv]) {
    const cfg = { codec, width: W, height: H, bitrate, framerate: fps, latencyMode: "quality", avc: { format: "avc" } }; try { if (!(await VideoEncoder.isConfigSupported(cfg)).supported) continue; } catch (e) { continue; }
    const mux = new L3V4Mp4(W, H, fps); let err = null;
    const enc = new VideoEncoder({ output: (ch, m) => { const c = m && m.decoderConfig && m.decoderConfig.description; if (c) mux.avcc = ArrayBuffer.isView(c) ? new Uint8Array(c.buffer.slice(c.byteOffset, c.byteOffset + c.byteLength)) : new Uint8Array(c.slice(0)); const d = new Uint8Array(ch.byteLength); ch.copyTo(d); mux.add(d, ch.timestamp / 1000, ch.type === "key"); }, error: e => { err = e; } });
    try { enc.configure(cfg); } catch (e) { continue; } return { enc, ext: "mp4", mux, get err() { return err; } };
  }
  const box = {}; const e = typeof l3rfEncoder === "function" ? await l3rfEncoder(W, H, fps, bitrate, (d, ms, key) => box.mux.add(d, ms, key)) : null; if (!e) return null;
  box.mux = new L3RfWebm(W, H, e.codec, fps); return { enc: e.enc, ext: "webm", mux: box.mux, get err() { return e.err; } };
}

/* ---- Texten i bilden ---------------------------------------------------------------------------------------------------------------------------- */
function l3v4Overlay(ctx, W, H, cal, t, from, to, title) {
  const s = Math.min(W / 1920, H / 1080), F = (w, px) => `${w} ${Math.round(px * s)}px system-ui, -apple-system, "Segoe UI", sans-serif`, dt = new Date(Math.min(t, to - 1)), rr = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
  const fit = (txt, w) => { if (ctx.measureText(txt).width <= w) return txt; let a = txt; while (a.length > 1 && ctx.measureText(a + "…").width > w) a = a.slice(0, -1); return a.trimEnd() + "…"; };
  ctx.save(); ctx.textBaseline = "middle"; ctx.textAlign = "left";
  const date = dt.toLocaleDateString("sv-SE", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" }), wk = typeof l3plWeekNo === "function" ? `v. ${l3plWeekNo(dt)}` : "";
  // datum och vecka i en ruta med fast bredd, så att den inte hoppar mellan dagarna
  ctx.fillStyle = "rgba(15,23,42,.82)"; rr(36 * s, 36 * s, 480 * s, 84 * s, 14 * s); ctx.fill(); ctx.fillStyle = "#fff"; ctx.font = F(700, 38); ctx.fillText(date, 60 * s, 79 * s); ctx.font = F(600, 28); ctx.fillStyle = "#cbd5e1"; ctx.textAlign = "right"; ctx.fillText(wk, 494 * s, 79 * s); ctx.textAlign = "left";
  if (title) { ctx.font = F(700, 32); const tx = fit(title, W - 640 * s), w = ctx.measureText(tx).width + 48 * s; ctx.fillStyle = "rgba(15,23,42,.82)"; rr(W - 36 * s - w, 36 * s, w, 84 * s, 14 * s); ctx.fill(); ctx.fillStyle = "#fff"; ctx.fillText(tx, W - 36 * s - w + 24 * s, 79 * s); }
  // underkanten: vad som pågår och tidslinjen
  const y0 = H - 148 * s, x0 = 60 * s, x1 = W - 60 * s, X = v => x0 + (x1 - x0) * Math.max(0, Math.min(1, (v - from) / (to - from)));
  ctx.fillStyle = "rgba(15,23,42,.82)"; ctx.fillRect(0, y0, W, H - y0); ctx.font = F(600, 30); ctx.fillStyle = "#fff"; ctx.fillText(fit(l3m4NowText(cal), W - 120 * s), x0, y0 + 36 * s);
  const yl = y0 + 76 * s; ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.fillRect(x0, yl, x1 - x0, 8 * s);
  cal.xs.forEach(x => { if (x.b <= from || x.a >= to) return; ctx.fillStyle = (L3SQ_KIND[x.ev.k] || ["", "#999"])[1]; ctx.fillRect(X(x.a), yl, Math.max(1, X(x.b) - X(x.a)), 8 * s); });
  // månader, eller veckor/dagar när perioden är kort
  const days = (to - from) / L3M4_DAY, tick = []; ctx.font = F(500, 22); ctx.fillStyle = "#cbd5e1";
  if (days > 75) { const d = new Date(from); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1); for (; d.getTime() < to; d.setUTCMonth(d.getUTCMonth() + 1)) tick.push([d.getTime(), d.toLocaleDateString("sv-SE", { timeZone: "UTC", month: "short" }).replace(".", "") + (d.getUTCMonth() === 0 ? " " + d.getUTCFullYear() : "")]); }
  else for (let v = from; v < to; v += L3M4_DAY) { const d = new Date(v), mon = d.getUTCDay() === 1; if (days <= 14) tick.push([v, d.toLocaleDateString("sv-SE", { timeZone: "UTC", day: "numeric", month: "short" }).replace(".", "")]); else if (mon) tick.push([v, typeof l3plWeekNo === "function" ? "v" + l3plWeekNo(d) : l3mtSd(l3m4Iso(v))]); }
  let end = -1e9; tick.forEach(([v, tx]) => { const x = X(v), w = ctx.measureText(tx).width; if (x < end + 18 * s || x + w > x1) return; ctx.fillRect(x, yl + 12 * s, Math.max(1, 2 * s), 10 * s); ctx.fillText(tx, x + 6 * s, yl + 34 * s); end = x + 6 * s + w; });
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(X(t), yl + 4 * s, 11 * s, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

/* ---- Inspelningen ------------------------------------------------------------------------------------------------------------------------------- */
/* o: { from, to (iso), sec, fps, res, cam: "still"|"keys"|"orbit", look: "view"|"render", title }. Returnerar { name, blob, frames, w, h, ext, stopped }. */
async function l3v4Film(o) {
  if (l3v4.st) throw new Error("En inspelning pågår redan"); if (!l3m4On()) l3m4Set(true); const cal0 = l3m4Cal(); if (!cal0) throw new Error("Sekvensen har inga steg");
  const from = Math.max(cal0.lo, o.from ? l3m4Ms(o.from) : cal0.lo), to = Math.min(cal0.hi, o.to ? l3m4Ms(o.to) + L3M4_DAY : cal0.hi); if (!(to > from)) throw new Error("Välj ett intervall inom sekvensens datum");
  const fps = Number(o.fps) || 30, H = Number(o.res) || 1080, W = Math.round(H * 16 / 9 / 2) * 2, sec = Math.max(1, Number(o.sec) || 40), run = Math.max(2, Math.round(sec * fps)), hold = Math.round(1.5 * fps), frames = run + hold;
  l3m4Stop(); const E = await l3v4Encoder(W, H, fps); if (!E) throw new Error("Webbläsaren kan inte skapa video. Prova Chrome eller Edge.");
  const st = l3v4.st = { stop: false, done: 0, frames, t0: performance.now() }, R = l3.renderer, pr0 = R.getPixelRatio(), cam = l3.camera, c0 = { p: cam.position.clone(), t: l3.orbit.target.clone() }, t0 = l3m4.t, keys = o.cam === "keys" ? l3plKeys() : [];
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const ctx = cv.getContext("2d"), draw = typeof l3pcRenderScene === "function" ? () => l3pcRenderScene() : () => R.render(l3.scene, cam); st.cv = cv; l3v4Cover(); let ok = false;
  try {
    for (let i = 0; i < frames && !st.stop; i++) {
      const u = Math.min(1, i / (run - 1)), t = from + (to - from) * u; l3m4Seek(t); const cal = l3m4Cal();
      if (keys.length) { const c = l3plCamAt(keys, t); if (c) l3plCamApply(c); }
      else if (o.cam === "orbit") { const v = c0.p.clone().sub(c0.t).applyAxisAngle(new THREE.Vector3(0, 0, 1), i / (frames - 1) * Math.PI / 2); cam.position.copy(c0.t).add(v); cam.lookAt(c0.t); cam.updateMatrixWorld(); }
      if (o.look === "render" && typeof l3rnRender === "function") { const r = await l3rnRender({ width: W, height: H, samples: 4, sticky: true, time: i / fps, edges: false }); ctx.drawImage(r.canvas, 0, 0, W, H); }
      else {   // vyn i filmens storlek (ställs om varje bild: fönstret eller den adaptiva upplösningen kan ha ändrat den)
        R.setPixelRatio(1); R.setSize(W, H, false); if (cam.isOrthographicCamera) { const h = cam.top - cam.bottom; cam.left = -h * W / H / 2; cam.right = h * W / H / 2; } else cam.aspect = W / H; cam.updateProjectionMatrix();
        draw(); ctx.drawImage(R.domElement, 0, 0, W, H);
      }
      l3v4Overlay(ctx, W, H, cal, t, from, to, o.title);
      while (E.enc.encodeQueueSize > 4 && !E.err) await new Promise(r => setTimeout(r, 5)); if (E.err) throw E.err;
      const vf = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); E.enc.encode(vf, { keyFrame: i % (fps * 2) === 0 }); vf.close();
      st.done = i + 1; if (i % 5 === 0) l3v4Progress(); await new Promise(r => setTimeout(r, 0));
    }
    await E.enc.flush(); if (E.err) throw E.err; const blob = E.mux.finish(); ok = true;
    const name = `4D ${String(l3mt.cur.name).replace(/[^\wåäöÅÄÖ .-]+/g, "_").slice(0, 60)} ${l3m4Iso(from)} – ${l3m4Iso(to - 1)}.${E.ext}`;
    return { name, blob, frames: st.done, w: W, h: H, ext: E.ext, sec: st.done / fps, stopped: st.stop, ms: Math.round(performance.now() - st.t0) };
  } finally {
    try { E.enc.close(); } catch (e) { /* redan stängd */ } l3v4.st = null; if (!ok) l3v4CoverEnd();
    if (o.look === "render" && typeof l3rnRelease === "function") l3rnRelease();
    R.setPixelRatio(pr0); l3Resize(); cam.position.copy(c0.p); l3.orbit.target.copy(c0.t); cam.lookAt(c0.t); cam.updateMatrixWorld(); if (l3.orbit.update) l3.orbit.update(); if (l3m4On()) l3m4Seek(t0); l3Render();
  }
}
async function l3v4Go() {
  const o = l3v4Opt(); try { l3SetPref("m4Video", { res: o.res, fps: o.fps, cam: o.cam, look: o.look }); } catch (e) { /* */ }
  l3v4DropUrl();
  try { const f = await l3v4Film({ ...o, sec: l3m4.dur, title: o.title == null ? l3mt.cur.name : o.title.trim() }); if (f.stopped) { l3v4CoverEnd(); l3mt.msg = "Inspelningen avbröts, inget sparades."; l3mtRender(true); return; } l3v4.last = f; downloadBlob(f.blob, f.name); l3v4.open = false; l3v4Done(); l3mt.msg = "✓ " + f.name; l3mtRender(); }
  catch (e) { console.warn("Inspelning", e); l3v4CoverEnd(); await uiAlert("Kunde inte spela in: " + ((e && e.message) || e)); }
}

/* ---- Rutan över vyn: förhandsbild och förlopp, sedan den färdiga filmen med Spara och Dela ----------------------------------------------------------- */
function l3v4Cover() {
  l3v4CoverEnd(); const host = document.getElementById("v3Canvas"); if (!host) return; const el = document.createElement("div"); el.id = "v3V4"; el.className = "v3-v4";
  ["pointerdown", "wheel", "contextmenu", "dblclick", "click", "keydown", "keyup"].forEach(t => el.addEventListener(t, e => e.stopPropagation())); el.addEventListener("click", l3v4CoverClick);
  el.innerHTML = `<div class="v3-v4-b"><div class="v3-v4-img"></div><div class="v3-v4-r"><b id="v4Msg">Spelar in …</b><span class="v3-v4-bar"><i id="v4Bar"></i></span><button type="button" data-v4="stop">Avbryt</button></div></div>`; el.querySelector(".v3-v4-img").appendChild(l3v4.st.cv); host.appendChild(el);
}
function l3v4Progress() {
  const s = l3v4.st, m = document.getElementById("v4Msg"); if (!s || !m) return; const f = s.done / s.frames, left = (performance.now() - s.t0) / s.done * (s.frames - s.done) / 1000;
  m.textContent = `Spelar in: ${Math.round(f * 100)} %${s.done > 20 ? `, ${left > 90 ? `cirka ${Math.round(left / 60)} min` : `${Math.max(1, Math.round(left))} s`} kvar` : ""}`; document.getElementById("v4Bar").style.width = (f * 100).toFixed(1) + "%";
}
const l3v4File = () => { const f = l3v4.last; return f && typeof File !== "undefined" ? new File([f.blob], f.name, { type: f.blob.type }) : null; };
function l3v4Done() {
  const el = document.getElementById("v3V4"), f = l3v4.last; if (!el || !f) return; l3v4.url = URL.createObjectURL(f.blob); let share = false; try { share = !!(navigator.canShare && navigator.canShare({ files: [l3v4File()] })); } catch (e) { /* */ }
  el.querySelector(".v3-v4-b").innerHTML = `<div class="v3-v4-img"><video controls playsinline src="${l3v4.url}"></video></div><div class="v3-v4-r"><span><b>Filmen är sparad i Hämtade filer</b><small>${l3mtE(f.name)} · ${f.w} × ${f.h} · ${Math.round(f.sec)} s · ${l3v4Mb(f.blob.size)}${f.ext === "webm" ? " · WebM: webbläsaren saknar MP4-kodare, prova Chrome eller Edge om mottagaren inte kan öppna filen" : ""}</small></span>${share ? `<button type="button" data-v4="share" class="pri">Dela …</button>` : ""}<button type="button" data-v4="again">Spara igen</button><button type="button" data-v4="close">Stäng</button></div>`;
}
function l3v4DropUrl() { if (l3v4.url) { URL.revokeObjectURL(l3v4.url); l3v4.url = ""; } }
function l3v4CoverEnd() { const el = document.getElementById("v3V4"); if (el) el.remove(); l3v4DropUrl(); }
async function l3v4CoverClick(e) {
  const b = e.target.closest("[data-v4]"); if (!b) return; const k = b.dataset.v4;
  if (k === "stop") { if (l3v4.st) l3v4.st.stop = true; } else if (k === "close") l3v4CoverEnd(); else if (k === "again") downloadBlob(l3v4.last.blob, l3v4.last.name);
  else if (k === "share") { try { await navigator.share({ files: [l3v4File()], title: l3v4.last.name }); } catch (x) { if (x && x.name !== "AbortError") await uiAlert("Det gick inte att dela härifrån. Filen ligger i Hämtade filer."); } }
}

/* ---- Inställningarna i kalenderraden ---------------------------------------------------------------------------------------------------------------- */
function l3v4Html(cal) {
  if (!l3v4.open) return ""; const o = l3v4Opt(), E = l3mtE, sel = (k, list) => `<select data-v4o="${k}">${list.map(([v, t]) => `<option value="${v}"${String(o[k]) === String(v) ? " selected" : ""}>${t}</option>`).join("")}</select>`, keys = typeof l3plKeys === "function" ? l3plKeys().length : 0, lo = l3m4Iso(cal.lo), hi = l3m4Iso(cal.hi - 1);
  if (o.cam === "keys" && !keys) o.cam = "still";
  return `<div class="v3-v4-set"><label>Rubrik <input data-v4o="title" value="${E(o.title == null ? l3mt.cur.name : o.title)}" style="width:190px"></label><label>Från <input type="date" data-v4o="from" min="${lo}" max="${hi}" value="${E(o.from || lo)}"></label><label>Till <input type="date" data-v4o="to" min="${lo}" max="${hi}" value="${E(o.to || hi)}"></label><label>Kamera ${sel("cam", [["still", "Som vyn står nu"], ["orbit", "Sakta runt platsen"], ...(keys ? [["keys", `Filmens kameravyer (${keys})`]] : [])])}</label><label>Bild ${sel("look", [["view", "Som 3D-vyn"], ...(typeof l3rnRender === "function" ? [["render", "Renderad (tar längre tid)"]] : [])])}</label><label>Storlek ${sel("res", [[720, "HD 720"], [1080, "Full HD 1080"], [2160, "4K"]])}</label><button type="button" data-m4="recgo" class="pri">Spela in ${l3m4.dur < 120 ? l3m4.dur + " s" : l3m4.dur / 60 + " min"}</button></div>`;
}
function l3v4Field(t) { if (!t.dataset.v4o) return false; const o = l3v4Opt(), k = t.dataset.v4o; o[k] = k === "res" ? Number(t.value) : t.value; return true; }
