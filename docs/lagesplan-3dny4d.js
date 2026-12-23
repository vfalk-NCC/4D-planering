/* 4D-planering i nya utseendet (prefix l3n4). Fliken har en sak i taget: tidplanen överst, vad modellen visar, sök och filter, och sedan aktiviteterna.
   Film och inställningar öppnas som egna sidor i fliken. Det man sällan gör ligger bakom ⋯. Allt använder editorns egna funktioner och val, så tavlan, Gantten och tidslinjen följer med. */
const l3n4 = { sida: "", filt: false, fall: new Map(), y: 0, val: "" };
const l3n4L = v => (Array.isArray(v) ? v : v ? [v] : []);
const L3N4_MAN = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"], L3N4_DAG = ["sön", "mån", "tis", "ons", "tor", "fre", "lör"];
const l3n4D = (iso, ar) => { const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number); return `${d} ${L3N4_MAN[m - 1]}${ar ? " " + y : ""}`; };
const l3n4Span = (a, b) => { const x = a.slice(0, 10), y = b.slice(0, 10); return x === y ? l3n4D(x) : x.slice(0, 7) === y.slice(0, 7) ? `${+x.slice(8)}–${l3n4D(y)}` : `${l3n4D(x)} – ${l3n4D(y)}`; };
const l3n4Antal = lf => ["area", "activity", "contractor"].filter(k => l3n4L(lf[k]).length).length + ["status", "within", "hideDone", "onlyDone", "today", "uncoupled"].filter(k => lf[k]).length;
const l3n4Kalla = () => { const s = l3plLinkSrc(); return s === "excel" ? "excel" : s === "both" ? "both" : l3opOn() ? "org" : "pp"; };
const L3N4_LAGE = [["off", "Visa hela modellen"], ["isolate", "Visa bara det kopplade"], ["hide", "Visa bara det okopplade"], ["time", "Visa bygget dag för dag"]];
/* Raden med datum, uppspelning och tidslinje (ritas om för sig medan man drar eller spelar). */
function l3n4Tid() {
  const d = l3plDay(), r = l3gmRange2(), tid = l3gm.mode === "time", v = L3N4_DAG[new Date(d + "T12:00").getDay()];
  return `<div class="v3-n4-dag"><button type="button" data-n4d="-1" title="En dag bakåt" aria-label="En dag bakåt">‹</button><label title="Välj datum"><span>${v} ${l3n4D(d, true)}</span><input type="date" id="v3N4Datum" value="${d}" /></label><button type="button" data-n4d="1" title="En dag framåt" aria-label="En dag framåt">›</button><button type="button" data-n4d="0" class="v3-n4-idag" ${d === todayIso() ? "disabled" : ""}>Idag</button></div>
    ${tid && r ? `<div class="v3-n4-spel"><button type="button" id="v3N4Spela" title="${l3gm.timer ? "Pausa" : "Spela upp bygget"}" aria-label="${l3gm.timer ? "Pausa" : "Spela upp"}">${uiIcon(l3gm.timer ? "pause" : "play") || (l3gm.timer ? "❚❚" : "▶")}</button><input type="range" id="v3N4Reg" min="0" max="${Math.max(1, l3gaDays(r[0], r[1]))}" value="${Math.max(0, l3gaDays(r[0], d))}" aria-label="Datum" /></div>` : ""}`;
}
function l3n4TidBind(h) {
  const B = h.querySelector(".v3-n4-tid"); if (!B) return; const satt = d => { l3gmStopPlay(); l3plSetDay(d); l3gmApply(true); if (l3pl.dock) l3plDockRender(); l3plRenderTab(); };
  B.querySelectorAll("[data-n4d]").forEach(b => { b.onclick = () => satt(b.dataset.n4d === "0" ? todayIso() : l3gaAdd(l3plDay(), +b.dataset.n4d)); });
  const i = B.querySelector("#v3N4Datum"); i.onchange = () => { if (i.value) satt(i.value); }; i.parentElement.onclick = () => { try { i.showPicker(); } catch (e) { /* öppnas av webbläsaren */ } };
  const s = B.querySelector("#v3N4Spela"); if (s) s.onclick = () => { l3gmPlay(); l3n4TidOm(); };
  const g = B.querySelector("#v3N4Reg"); if (g) { g.oninput = () => { const r = l3gmRange2(); l3gmStopPlay(); l3gmSetDay(l3gaAdd(r[0], +g.value)); B.querySelector(".v3-n4-dag span").textContent = `${L3N4_DAG[new Date(l3plDay() + "T12:00").getDay()]} ${l3n4D(l3plDay(), true)}`; }; g.onchange = () => { l3gmApply(true); l3plRenderTab(); }; }
}
function l3n4TidOm() { const h = document.getElementById("v3PalPlan"), B = h && !h.classList.contains("hidden") && h.querySelector(".v3-n4-tid"); if (!B || document.activeElement && document.activeElement.id === "v3N4Reg") return; B.innerHTML = l3n4Tid(); l3n4TidBind(h); }

function l3n4Lista(acts, P, day) {
  const E = escHtml, by = P.groupBy === undefined ? "area" : P.groupBy, G = new Map(); acts.forEach(a => { const k = l3gaLaneKey(a, by); if (!G.has(k)) G.set(k, []); G.get(k).push(a); });
  const ks = [...G.keys()].sort((x, y) => x.localeCompare(y, "sv", { numeric: true })), std = acts.length <= 60 || ks.length === 1;
  const rad = a => { const ph = zonePhase(a.rows, day), sub = [l3n4Span(a.start, a.end), by === "contractor" ? a.area : a.contractor].filter(Boolean).join(" · ");
    return `<div class="v3-ga-li v3-n4-a ${l3n4.val === a.key ? "vald" : ""}" data-plk="${E(a.key)}" title="${E(PHASE_LABELS[ph] || ph)}. Klicka: visa i modellen. Dubbelklicka: ändra. Högerklicka: fler val."><i class="v3-n4-p" style="background:${phaseColor(ph)}"></i><div class="v3-n4-t"><b>${E(a.name)}</b><span>${E(sub)}</span></div><div class="v3-n4-h">${a.coupled ? `<em>${a.progress ? a.progress + " %" : ""}</em>` : `<em class="v3-n4-los" title="Inga objekt i modellen är kopplade">Ej kopplad</em>`}</div>${a.progress > 0 && a.progress < 100 ? `<u><s style="width:${a.progress}%;background:${phaseColor(ph)}"></s></u>` : ""}</div>`; };
  return ks.map(k => { const g = G.get(k), opp = l3n4.fall.has(k) ? l3n4.fall.get(k) : std; g.sort((x, y) => (x.start + x.end).localeCompare(y.start + y.end)); return `${by ? `<div class="v3-n4-g"><button type="button" data-n4fall="${E(k)}" aria-expanded="${opp}"><i>›</i><span>${E(k)}</span><em>${g.length}</em></button><button type="button" class="v3-n4-mk" data-gamark="${E(k)}" title="Markera allt i ${E(k)} i modellen">${L3_ICO.focus}</button></div>` : ""}${opp || !by ? g.map(rad).join("") : ""}`; }).join("");
}
function l3n4Filter(P, alla) {
  const E = escHtml, lf = P.lf || {}, fler = (k, alt, ord) => { const v = l3n4L(lf[k]); return `<button type="button" class="v3-n4-v ${v.length ? "satt" : ""}" data-galm="${k}">${E(!v.length ? alt : v.length === 1 ? v[0] : `${v.length} ${ord}`)}</button>`; };
  const val = (id, cur, L) => `<select id="${id}" class="${cur ? "satt" : ""}">${L.map(([v, t]) => `<option value="${v}" ${String(cur || "") === v ? "selected" : ""}>${E(t)}</option>`).join("")}</select>`, rad = (t, c) => `<div class="v3-n4-r"><span>${t}</span>${c}</div>`;
  return `<div class="v3-n4-filt">${rad("Område", fler("area", "Alla", "områden"))}${rad("Aktivitet", fler("activity", "Alla", "aktiviteter"))}${rad("Entreprenör", fler("contractor", "Alla", "entreprenörer"))}
    ${rad("Status", val("v3N4St", lf.status, [["", "Alla"], ...["planerad", "pagaende", "forsenad", "klar", "pausad"].map(k => [k, PHASE_LABELS[k] || k])]))}${rad("Startar inom", val("v3N4In", lf.within, [["", "När som helst"], ["7", "1 vecka"], ["14", "2 veckor"], ["28", "4 veckor"]]))}${rad("Klara", val("v3N4Kl", lf.onlyDone ? "e" : lf.hideDone ? "d" : "", [["", "Visas"], ["d", "Döljs"], ["e", "Bara klara"]]))}</div>`;
}
function l3n4Rita(h) {
  const E = escHtml, P = l3gaP(), lf = P.lf || {}, alla = l3plLinkActs(P.split), acts = l3gaListFilter(alla, lf), day = l3plDay(), kalla = l3n4Kalla(), nF = l3n4Antal(lf), sc = h.querySelector(".v3-n4-l"), y = sc ? sc.scrollTop : l3n4.y;
  const rot = l3opOn() ? "org" : "pp", ks = [["pp", "Powerproject"], ["org", "Organizer i Trimble Connect"], ["excel", "Excel"], ["both", (rot === "org" ? "Organizer" : "Powerproject") + " och Excel"]];
  const r = alla.length ? [alla[0].start, alla.reduce((m, a) => (a.end > m ? a.end : m), alla[0].end)] : null, snabb = [["today", "Idag", lf.today], ["within", "2 veckor", lf.within === "14"], ["late", "Försenade", lf.status === "forsenad"], ["uncoupled", "Okopplade", lf.uncoupled]];
  const vy = v => l3pl.dock && (P.view === v), topp = `<div class="v3-n4-topp"><select id="v3N4Kalla" aria-label="Tidplan" title="Vilken tidplan som visas">${ks.map(([v, t]) => `<option value="${v}" ${v === kalla ? "selected" : ""}>${t}</option>`).join("")}</select><button type="button" class="v3-ic" id="v3N4Mer" title="Fler val" aria-label="Fler val">⋯</button></div>${r ? `<div class="v3-n4-sum">${alla.length} aktiviteter · ${l3n4D(r[0], l3gaDays(r[0], r[1]) > 364)} – ${l3n4D(r[1], true)}</div>` : ""}`;
  const org = l3opOn() ? l3opHtml() : "";
  if (!alla.length) {
    h.innerHTML = `<div class="v3-n4">${topp}${org}<div class="v3-n4-tomt"><b>Ingen tidplan än</b><p>${l3pl.err ? "Tidplanen gick inte att läsa: " + E(l3pl.err) : "Öppna en Powerproject-fil, eller välj Organizer eller Excel ovan."}</p><button type="button" class="v3-primary" id="v3N4Imp">Öppna Powerproject-fil …</button></div></div>`;
  } else h.innerHTML = `<div class="v3-n4">${topp}${org}
    <div class="v3-n4-vyer" role="group" aria-label="Öppna">${[["board", "Tavla", "layout"], ["bars", "Gantt", "calendar"], ["film", "Film", "film"]].map(([v, t, i]) => `<button type="button" data-n4vy="${v}" class="${vy(v) ? "on" : ""}" aria-pressed="${vy(v)}">${v === "board" ? L3GA_ICO.board : v === "bars" ? L3GA_ICO.bars : uiIcon(i)}<span>${t}</span></button>`).join("")}</div>
    <div class="v3-n4-lage"><select id="v3N4Lage" aria-label="Vad modellen visar" title="Vad modellen visar" class="${l3gm.mode !== "off" ? "satt" : ""}">${L3N4_LAGE.map(([v, t]) => `<option value="${v}" ${l3gm.mode === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
    <div class="v3-n4-tid">${l3n4Tid()}</div>
    <div class="v3-n4-sok"><input type="search" class="v3-pp-q" id="v3N4Q" placeholder="Sök aktivitet, område …" value="${E(P.q || "")}" /><button type="button" id="v3N4F" class="${l3n4.filt ? "on" : ""} ${nF ? "satt" : ""}" aria-expanded="${l3n4.filt}" title="Filter">${uiIcon("filter")}${nF ? `<em>${nF}</em>` : ""}</button></div>
    <div class="v3-n4-snabb">${snabb.map(([k, t, on]) => `<button type="button" data-n4s="${k}" class="${on ? "on" : ""}" aria-pressed="${!!on}">${t}</button>`).join("")}</div>
    ${l3n4.filt ? l3n4Filter(P, alla) : ""}
    <div class="v3-n4-grp"><span>Gruppera</span><select id="v3N4Gr" title="Rubrikerna i listan. Område kommer från tidplanen: kodbiblioteket du valde vid importen (t.ex. WBS), annars sammanfattningsraden.">${[["area", "WBS / område"], ["contractor", "Entreprenör"], ["activity", "Aktivitet"], ["-", "Ingen, en enda lista"]].map(([v, t]) => `<option value="${v}" ${(P.groupBy === undefined ? "area" : P.groupBy || "-") === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
    <div class="v3-n4-l">${l3n4Lista(acts, P, day) || `<div class="v3-n4-tomt"><b>Inget matchar</b><p>Ändra sökningen eller rensa filtret.</p></div>`}</div>
    <div class="v3-n4-fot">${nF || P.q ? `<span>${acts.length} av ${alla.length}</span><button type="button" id="v3N4Rensa">Rensa</button>` : `<span>${acts.length} aktiviteter</span>`}<button type="button" class="v3-primary" id="v3N4Visa" ${acts.some(a => a.coupled) ? "" : "disabled"} title="Markera aktiviteternas objekt i modellen och zooma dit">Visa i modellen</button></div></div>`;
  if (org) l3opBind(h);
  const om = () => { l3plRenderTab(); if (l3pl.dock) l3plDockRender(); }, S = o => { const n = { ...(l3gaP().lf || {}), ...o }; Object.keys(n).forEach(k => { if (!n[k] || (Array.isArray(n[k]) && !n[k].length)) delete n[k]; }); l3plSet("lf", n); om(); if (l3gaP().follow && l3gm.mode === "time") l3gmApply(true); };
  const on = (id, ev, fn) => { const e = h.querySelector("#" + id); if (e) e[ev] = () => fn(e); };
  l3gaBind(h, om, () => l3plLinkActs(l3gaP().split));
  h.querySelectorAll("[data-plk]").forEach(e => { const f = e.onclick; e.onclick = ev => { l3n4.val = e.dataset.plk; h.querySelectorAll(".v3-n4-a.vald").forEach(x => x.classList.remove("vald")); e.classList.add("vald"); f.call(e, ev); }; });
  on("v3N4Kalla", "onchange", e => { const v = e.value; if (v === "pp" || v === "org") { l3plSet("linkSrc", "pp"); if ((v === "org") !== l3opOn()) l3opSetOn(v === "org"); om(); } else { l3plSet("linkSrc", v); l3plLoadX().then(om); } });
  on("v3N4Mer", "onclick", e => l3n4Mer(e)); on("v3N4Imp", "onclick", () => l3piPick());
  h.querySelectorAll("[data-n4vy]").forEach(b => { b.onclick = () => { const v = b.dataset.n4vy; if (v === "film") { l3n4.sida = "film"; l3plRenderTab(); return; } if (vy(v)) l3plDockToggle(false); else { l3plSet("view", v); l3plDockToggle(true); } }; });
  on("v3N4Lage", "onchange", e => { l3gmSetMode(e.value); l3plRenderTab(); });
  l3n4TidBind(h);
  on("v3N4Q", "oninput", e => { l3plSet("q", e.value); const p = e.selectionStart; om(); const n = document.getElementById("v3N4Q"); if (n) { n.focus(); n.setSelectionRange(p, p); } });
  on("v3N4F", "onclick", () => { l3n4.filt = !l3n4.filt; l3plRenderTab(); });
  h.querySelectorAll("[data-n4s]").forEach(b => { b.onclick = () => { const k = b.dataset.n4s, av = b.classList.contains("on"); S(k === "within" ? { within: av ? "" : "14" } : k === "late" ? { status: av ? "" : "forsenad" } : { [k]: !av }); }; });
  on("v3N4St", "onchange", e => S({ status: e.value })); on("v3N4In", "onchange", e => S({ within: e.value })); on("v3N4Kl", "onchange", e => S({ hideDone: e.value === "d", onlyDone: e.value === "e" })); on("v3N4Gr", "onchange", e => { l3plSet("groupBy", e.value === "-" ? "" : e.value); om(); });
  on("v3N4Rensa", "onclick", () => { l3plSet("q", ""); l3plSet("lf", {}); om(); });
  on("v3N4Visa", "onclick", () => l3gaSelectActs(l3gaListFilter(l3plLinkActs(l3gaP().split), l3gaP().lf || {}), true, "Filtrerat"));
  h.querySelectorAll("[data-n4fall]").forEach(b => { b.onclick = () => { l3n4.fall.set(b.dataset.n4fall, b.getAttribute("aria-expanded") !== "true"); l3plRenderTab(); }; });
  const l = h.querySelector(".v3-n4-l"); if (l) { l.scrollTop = y; l.onscroll = () => { l3n4.y = l.scrollTop; }; }
}
function l3n4Mer(b) {
  const r = b.getBoundingClientRect(), f = l3plPrefs().follow, sida = s => () => { l3n4.sida = s; l3plRenderTab(); }, har = n => typeof window[n] === "function";
  l3Pop(r.left, r.bottom + 4, l3nmGrupper(
    [["Markera allt som är kopplat", () => l3gaSelectActs(l3plLinkActs(l3gaP().split).filter(a => a.coupled), true, "Alla kopplade"), { ic: "target" }], ["Tidsläget följer filtret", () => { l3plSet("follow", !f); if (!f && l3gm.mode !== "time") l3gmSetMode("time", true); else l3gmApply(true); l3plRenderTab(); }, { ic: "filter", key: f ? "På" : "" }]],
    [har("l3mtToggle") && ["Montageordning…", () => l3mtToggle(true), { ic: "play" }], har("l3brOpen") && ["Veckogenomgång…", () => l3brOpen(), { ic: "target" }], har("l3scOpen") && ["Jämför scenarier…", () => l3scOpen(), { ic: "files" }], har("l3bubPanel") && ["Info-bubblor…", () => l3bubPanel(), { ic: "message" }]],
    [["Uppdatera tidplanen", () => l3gmRefresh(null), { ic: "refresh" }], ["Läs in kopplade modeller", () => l3gmLoadModels(null), { ic: "box" }]],
    [har("l3piPick") && ["Öppna Powerproject-fil…", () => l3piPick(), { ic: "upload" }], har("l3gaPpExport") && ["Exportera till Powerproject…", () => l3gaPpExport(), { ic: "download" }], har("l3ofOpen") && ["Förbered för offline…", () => l3ofOpen(), { ic: "offline" }]],
    [["Inställningar", sida("inst"), { ic: "settings" }]]), "");
}
/* Film och Inställningar: samma innehåll som förut, på en egen sida med tillbakaknapp. */
function l3n4Sida(h, f, a) {
  const P = l3plPrefs(), s = P.secOpen, film = l3n4.sida === "film", y = l3n4.sy || 0; l3plSet("secOpen", { film, link: false, other: !film, fil: false });
  try { f.apply(null, a); } finally { l3plSet("secOpen", s); }
  const sec = h.querySelector(`[data-plsec="${film ? "film" : "other"}"]`), op = !film && h.querySelector(".v3-op"); if (!sec) { l3n4.sida = ""; return l3n4Rita(h); }
  const w = document.createElement("div"); w.className = "v3-n4 v3-n4-sida"; w.innerHTML = `<button type="button" class="v3-n4-bak"><span aria-hidden="true">‹</span>${film ? "Film" : "Inställningar för 4D"}</button>`; const c = document.createElement("div"); c.className = "v3-n4-l"; if (op && l3opOn()) c.append(op); c.append(sec); w.append(c); h.replaceChildren(w); c.scrollTop = y; c.onscroll = () => { l3n4.sy = c.scrollTop; };
  w.querySelector(".v3-n4-bak").onclick = () => { l3n4.sida = ""; l3n4.sy = 0; l3plRenderTab(); };
}
/* Tavlan och Gantten som en fast panel under modellen. Modellen krymper i stället för att täckas; höjden dras i kanten och panelen går att fälla ihop. */
function l3n4Mitt() {
  const c = document.getElementById("v3Canvas"), w = document.getElementById("v3NyMitt"); if (!c) return null;
  if (l3ny.on && !w) { const m = document.createElement("div"); m.id = "v3NyMitt"; c.before(m); m.append(c); return m; }
  if (!l3ny.on && w) { const d = document.getElementById("v3PlanDock"); if (d) c.append(d); w.replaceWith(c); return null; } return w;
}
const l3n4Mat = () => { if (typeof l3dkResize === "function") l3dkResize(); else window.dispatchEvent(new Event("resize")); if (typeof l3Render === "function") l3Render(); };
function l3n4Dock(f, a) {
  const w = l3n4Mitt(); if (!w) return f.apply(null, a); let d = document.getElementById("v3PlanDock"); const hade = !!d;
  if (l3pl.dock && !d) { d = document.createElement("div"); d.id = "v3PlanDock"; d.className = "v3-pldock"; w.append(d); ["pointerdown", "wheel", "contextmenu", "dblclick", "click", "keydown"].forEach(t => d.addEventListener(t, e => e.stopPropagation())); }
  const r = f.apply(null, a); d = document.getElementById("v3PlanDock"); if (d) try { l3n4DockStil(d, w); } catch (e) { console.warn("Gantt", e); } if (!!d !== hade || (d && d.dataset.h !== d.style.height)) { if (d) d.dataset.h = d.style.height; l3n4Mat(); } return r;
}
function l3n4DockStil(d, w) {
  const P = l3gaP(), min = l3n4.min && !P.full, max = Math.max(160, w.clientHeight - 180), h = Math.min(P.dockH || 300, max); d.classList.toggle("v3-n4-min", !!min); d.style.height = P.full ? "" : min ? "35px" : h + "px";
  const q = s => d.querySelector(s), rad = q(".v3-ga-row1"), pop = q("#v3GaViewPop"), r2 = q(".v3-ga-row2"), gm = q(".v3-gm-row"); if (!rad) return;
  if (!q(".v3-n4-min-b")) { const b = document.createElement("button"); b.type = "button"; b.className = "v3-ga-ib v3-n4-min-b"; b.onclick = () => { l3n4.min = !l3n4.min; l3plDockRender(); }; rad.insertBefore(b, q("#v3PlClose")); }
  { const b = q(".v3-n4-min-b"); b.innerHTML = min ? L3GA_ICO.up : L3GA_ICO.down; b.title = min ? "Fäll upp" : "Fäll ihop"; b.setAttribute("aria-label", b.title); }
  rad.querySelectorAll("[data-plview]").forEach(b => { const f0 = b.onclick; b.onclick = e => { l3n4.min = false; f0.call(b, e); l3plRenderTab(); }; if (b.dataset.plview === "bars") b.querySelector("span").textContent = "Gantt"; });
  if (r2 && pop) { const vis = q("#v3GaViewBtn"), per = r2.querySelector(".v3-ga-per"), sista = q("#v3GaUndo"); if (per) rad.insertBefore(per, sista); if (vis) rad.insertBefore(vis, sista); d.append(pop); const lag = document.createElement("div"); lag.className = "v3-n4-pop"; r2.querySelectorAll(".v3-ga-sel, .v3-ga-dates").forEach(x => lag.append(x)); const t = pop.querySelector(".v3-ga-vp-t"); if (t) t.after(lag); else pop.prepend(lag); const fs = gm && gm.querySelector("#v3GmScaleBtn"); if (fs) pop.append(fs); r2.remove(); if (l3ga.viewOpen) l3gaViewPop(d, true); }
  const g = q(".v3-pldock-grip"); if (g) g.onpointerdown = e => { if (P.full) return; e.preventDefault(); l3n4.min = false; d.classList.remove("v3-n4-min"); const y0 = e.clientY, h0 = d.offsetHeight, mv = ev => { d.style.height = Math.max(120, Math.min(max, h0 + y0 - ev.clientY)) + "px"; l3n4Mat(); }, upp = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", upp); l3plSet("dockH", d.offsetHeight); d.dataset.h = d.style.height; l3n4Mat(); l3plDockRender(); }; addEventListener("pointermove", mv); addEventListener("pointerup", upp); };
}
(function () {
  const start = () => {
    l3nlOm("l3plRenderTab", (f, a) => { const h = document.getElementById("v3PalPlan"); if (!h || h.classList.contains("hidden") || !l3ny.on) { if (h) h.classList.remove("v3-n4-h"); return f.apply(null, a); } h.classList.add("v3-n4-h"); if (!l3pl.rows && !l3opOn() && !l3pl.err) return f.apply(null, a); if (l3plLinkSrc() !== "pp" && !l3pl.xrows) l3plLoadX().then(() => l3plRenderTab()); return l3n4.sida ? l3n4Sida(h, f, a) : l3n4Rita(h); });
    l3nlOm("l3gaListFilter", (f, a) => { const r = f.apply(null, a), q = l3ny.on ? String(l3gaP().q || "").trim().toLowerCase() : ""; return q ? r.filter(x => `${x.name} ${x.objs.join(" ")} ${x.area} ${x.contractor}`.toLowerCase().includes(q)) : r; });
    l3nlOm("l3gmSetDay", (f, a) => { const r = f.apply(null, a); if (l3ny.on) l3n4TidOm(); return r; });
    l3nlOm("l3gmStopPlay", (f, a) => { const gick = !!l3gm.timer, r = f.apply(null, a); if (l3ny.on && gick) l3n4TidOm(); return r; });
    l3nlOm("l3plDockRender", l3n4Dock); if (l3ny.on) { l3n4Mitt(); if (l3pl.dock) l3plDockRender(); }
    /* 4D-knappen i verktygsraden: samma ordning och ord som i fliken, inget dubbelt */
    l3nlOm("l3muRender", (f, a) => { if (l3ny.on && a[0].id === "v3Mn4d") { const vy = v => () => { l3plSet("view", v); l3plDockToggle(true); }, till = s => () => { l3n4.sida = s; l3PalTab("plan"); }; a[0] = { ...a[0], items: [{ t: "Tidplanen", ico: "calendar", run: till("") }, { t: "Tavla", ico: "layout", run: vy("board") }, { t: "Gantt", ico: "chart", run: vy("bars") }, "-", { t: "Montageordning…", ico: "play", fn: ["l3mtToggle", true] }, { t: "Veckogenomgång…", ico: "target", fn: ["l3brOpen"] }, { t: "Film…", ico: "film", run: till("film") }, "-", { t: "Jämför scenarier…", ico: "files", el: "#v3ScenBtn" }, { t: "Info-bubblor…", ico: "message", fn: ["l3bubPanel"] }] }; } return f.apply(null, a); });
  };
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})();

/* Gantten: pilen vid ett område visar om det är ihopfällt. */
window.addEventListener("load", () => l3nlOm("l3plDockRender", (f, a) => { const r = f(...a); if (l3ny.on) document.querySelectorAll("#v3PlanDock .v3-ga-fold").forEach(b => b.classList.toggle("ny-stangd", b.textContent.trim() !== "▾")); return r; }));

/* ---- Filmens tidslinje: en verktygsrad och en hel rad med månader och veckor. Månadsnamn som inte får plats kortas i stället för att gå in i varandra. ---- */
window.addEventListener("load", () => {
  l3nlOm("l3fsRender", (f0, a) => {
    const r = f0(...a), el = document.getElementById("v3FilmStrip"); const box = document.getElementById("view3d");
    if (el && l3ny.on && box.classList.contains("ny-tid")) { l3ny.filmTid = true; l3nyTid(false); } else if (!el && l3ny.filmTid) { l3ny.filmTid = false; if (l3ny.on) l3nyTid(true); }   // filmens tidslinje har redan datumet
    if (!el || !l3ny.on) return r;
    if (typeof l3dkPlace === "function") l3dkPlace();
    const tr = el.querySelector("#v3FsTrack"); if (!tr || tr.dataset.ny) return r; tr.dataset.ny = "1";
    const W = parseFloat(tr.style.getPropertyValue("--w")) || 0, M = [...el.querySelectorAll(".v3-fs-axis > span.m")], V = [...el.querySelectorAll(".v3-fs-axis > span.w")];
    const x = e => parseFloat(e.style.left) || 0, plats = (L, i) => (i + 1 < L.length ? x(L[i + 1]) : W) - x(L[i]);
    M.forEach((e, i) => { const p = plats(M, i), [m, ar] = e.textContent.split(" "); e.title = e.textContent; e.style.width = Math.max(0, p - 1) + "px"; e.textContent = ar && p >= 62 ? `${m} ${ar}` : ar ? (p >= 38 ? ar : "\u2019" + ar.slice(2)) : p >= 30 ? m : p >= 14 ? m[0].toUpperCase() : ""; e.classList.toggle("ar", !!ar); });
    let slut = -9; V.forEach(e => { const p = x(e); if (!e.textContent) return; if (p < slut + 6 || p + 24 > W) e.textContent = ""; else slut = p + 24; });
    const k = el.querySelector("#v3FsAKey"); if (k) k.innerHTML = '<i class="ny-romb"></i>Nyckel';
    return r;
  });
  /* Längd och datum för filmen ställs in på filmsidan till vänster; här finns det som gäller där huvudet står. */
  l3nlOm("l3feRender", (f0, a) => {
    const r = f0(...a), el = document.getElementById("v3FilmEdit"); if (!el || !l3ny.on) return r;
    ["#feSec", "#feFrom"].forEach(q => { const i = el.querySelector(q); if (i) i.closest(q === "#feSec" ? "label" : ".fe-row").classList.add("ny-dub"); });
    [["from", "Börja filmen här"], ["to", "Sluta filmen här"]].forEach(([k, t]) => { const b = el.querySelector(`[data-fe="${k}"]`); if (b) b.textContent = t; });
    const sh = el.querySelectorAll('[data-fe="sh"]'); if (sh.length) { const h = document.createElement("div"); h.className = "fe-sub ny-hel"; h.textContent = "Flytta allt efter huvudet"; sh[0].before(h); sh.forEach(b => { const d = +b.dataset.d; b.textContent = `${d > 0 ? "+" : "\u2212"}1 ${Math.abs(d) === 7 ? "vecka" : "dag"}`; }); }
    el.classList.toggle("v3-docked", !!el.closest(".v3-dock-body"));   // originalet skriver om klassen vid varje ritning
    el.querySelectorAll(".fe-st, .fe-c button, .fe-h b").forEach(b => { const n = [...b.childNodes].find(x => x.nodeType === 3 && x.nodeValue.trim()); if (!n || !/\p{L}|\d/u.test(n.nodeValue)) return; n.nodeValue = n.nodeValue.replace(/^[^\p{L}\p{N}\uFF0B\u2212+-]+/u, ""); b.querySelectorAll(":scope > .ny-ik").forEach(e => e.remove()); });
    return r;
  });
});
