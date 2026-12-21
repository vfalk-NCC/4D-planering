/* 3D-biblioteket, ny layout (Victor 2026-12-21: "Lägg in detta, gillar det").
   Fliken Bibliotek får två lägen med flikar – Objekt (de placerade, #v3Mine) och Bibliotek – samt ett ⚙ med reglagen Placerade objekt/Skyltar och mapphantering.
   Biblioteket: sökruta (/ fokuserar, ↑↓ väljer, Enter placerar, Esc rensar), Favoriter (★) och Senast använda överst, kategorichips (lagesplan-3dmenus.js) och
   hopfällda grupper. Ett valt chip visar bara den kategorin som rutnät; kranar och andra familjer ("LR 1300 · …") grupperas till en ruta som öppnas med lägena.
   Ligger ovanpå l3RenderLib (lagesplan-3dlib.js): mapparnas egna knappar (byta namn, ta bort, tänd/släck, dra) finns kvar under "Hantera mappar". */
const l3lv = { tab: "lib", manage: false, edit: false, open: new Set(), grp: new Set(), sel: 0, gear: false };
const l3lvE = s => (typeof escHtml === "function" ? escHtml(s) : String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
const L3LV_DEFFAV = ["Ställning", "Trapptorn", "Bod", "Container"];
const l3lvPrefArr = k => { const v = typeof l3Prefs === "function" ? l3Prefs()[k] : null; return Array.isArray(v) ? v : null; };

function l3lvItemsByKey() { const m = new Map(); l3libItems().forEach(it => m.set(it.k, it)); return m; }
function l3lvFavKeys() {
  const f = l3lvPrefArr("libFav"); if (f) return f;
  const items = l3libItems(); return L3LV_DEFFAV.map(n => (items.find(it => it.label === n) || {}).k).filter(Boolean);
}
function l3lvToggleFav(k) {
  const cur = l3lvFavKeys(), next = cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k];
  l3SetPref("libFav", next); l3RenderLib();
}
function l3lvRecent(k) { const r = [k, ...(l3lvPrefArr("libRecent") || []).filter(x => x !== k)].slice(0, 8); l3SetPref("libRecent", r); }
/* Samma som en tryckning på ett objekt i den gamla listan (lagesplan-3dlib.js), plus senast använda. */
function l3lvPick(k) {
  if (typeof l3SetTool === "function" && l3.tool !== "select") l3SetTool("select");
  l3.fenceId = null;
  l3.addType = l3.addType === k ? null : k;
  if (l3.addType) l3lvRecent(k);
  if (l3.addType && window.innerWidth < 700) { const pal = document.getElementById("v3Pal"), po = document.getElementById("v3PalOpen"); if (pal && po) { pal.classList.add("hidden"); po.classList.remove("hidden"); } }
  l3Status(l3.addType ? ((placeLib(k) || {}).fence ? "Tryck första punkten, sedan nästa – Enter när du är klar." : "Tryck där objektet ska stå (marken eller ett objekt). Esc avbryter.") : "");
  l3RenderLib();
}
/* Familjer: "LR 1300 · Bom 29 m …" → grupp "LR 1300" när minst två delar namnet före " · ". */
function l3lvGroups(list) {
  const by = new Map(); list.forEach(it => { const i = it.label.indexOf(" · "); if (i > 0) { const p = it.label.slice(0, i); (by.get(p) || by.set(p, []).get(p)).push({ ...it, rest: it.label.slice(i + 3) }); } });
  const gs = new Map([...by].filter(([, v]) => v.length >= 2)), used = new Set([...gs.values()].flat().map(x => x.k)), out = [], seen = new Set();
  list.forEach(it => { if (used.has(it.k)) { const p = it.label.slice(0, it.label.indexOf(" · ")); if (!seen.has(p)) { seen.add(p); out.push({ group: p, items: gs.get(p), color: gs.get(p)[0].color }); } } else out.push(it); });
  return out;
}
function l3lvTile(it, favs, edit) {
  const on = l3 && l3.addType === it.k, fav = favs.has(it.k);
  return `<div class="v3-lv-t${on ? " on" : ""}"><button type="button" data-v3add="${l3lvE(it.k)}" title="${l3lvE(it.label)} – tryck och sedan i 3D. Esc avbryter."><i style="background:${it.color}"></i><span>${l3lvE(it.label)}</span></button>${fav || edit ? `<button type="button" class="v3-lv-star${fav ? " on" : ""}" data-lvfav="${l3lvE(it.k)}" title="${fav ? "Ta bort från favoriter" : "Lägg till bland favoriterna"}" aria-label="Favorit">★</button>` : ""}</div>`;
}
function l3lvGroupTile(g) {
  const open = l3lv.grp.has(g.group), act = g.items.some(x => l3 && l3.addType === x.k);
  return `<div class="v3-lv-t v3-lv-g${open || act ? " on" : ""}"><button type="button" data-lvgrp="${l3lvE(g.group)}" aria-expanded="${open}" title="${l3lvE(g.group)} – visa lägena"><i style="background:${g.color}"></i><span>${l3lvE(g.group)}</span><em>${g.items.length} lägen ${open ? "▾" : "▸"}</em></button></div>`;
}
function l3lvDrawer(g) {
  return `<div class="v3-lv-dr"><div class="v3-lv-drh">${l3lvE(g.group)} – välj läge att placera</div>${g.items.map(x => { const m = /^(.*?)\s*\bR\s?(\d+(?:[.,]\d+)?)\s*$/.exec(x.rest), name = m ? m[1] || x.rest : x.rest; return `<button type="button" class="v3-lv-v${l3 && l3.addType === x.k ? " on" : ""}" data-v3add="${l3lvE(x.k)}" title="${l3lvE(x.label)}"><u style="background:${x.color}"></u><span>${l3lvE(name)}</span>${m ? `<b>R ${l3lvE(m[2])}</b>` : ""}</button>`; }).join("")}</div>`;
}
/* Rutnätet för en lista: grupper blir rutor, och en öppnad grupp lägger sin lista direkt under raden. */
function l3lvGrid(list, favs, edit) {
  const ents = l3lvGroups(list); let html = "", row = [];
  const flush = () => { if (row.length) { html += `<div class="v3-lv-grid">${row.join("")}</div>`; row = []; } };
  ents.forEach(e => {
    if (e.group) { row.push(l3lvGroupTile(e)); if (l3lv.grp.has(e.group)) { flush(); html += l3lvDrawer(e); } }
    else row.push(l3lvTile(e, favs, edit));
  });
  flush(); return html;
}
function l3lvHi(label, q) { const i = label.toLowerCase().indexOf(q); return i < 0 ? l3lvE(label) : l3lvE(label.slice(0, i)) + "<mark>" + l3lvE(label.slice(i, i + q.length)) + "</mark>" + l3lvE(label.slice(i + q.length)); }

function l3lvTop() {
  const add = document.getElementById("v3PalAdd"); if (!add) return null;
  let top = document.getElementById("v3LvTop");
  if (!top) {
    top = document.createElement("div"); top.id = "v3LvTop"; top.className = "v3-lv-top"; add.prepend(top);
    top.innerHTML = `<div class="v3-lv-seg" role="tablist"><button type="button" data-lvtab="obj" role="tab">Objekt<span class="v3-lv-c" id="v3LvCObj"></span></button><button type="button" data-lvtab="lib" role="tab">Bibliotek<span class="v3-lv-c" id="v3LvCLib"></span></button></div><button type="button" class="v3-lv-gear" id="v3LvGearB" title="Visning och mappar" aria-haspopup="true" aria-expanded="false">⚙</button><div class="v3-lv-gearp hidden" id="v3LvGear"></div>`;
    const gp = top.querySelector("#v3LvGear");
    [document.getElementById("v3PlacedSw"), document.getElementById("v3SignSw")].forEach(i => { const lab = i && i.closest("label"); if (lab) gp.appendChild(lab); });   // reglagen flyttas (samma element, samma funktion)
    gp.insertAdjacentHTML("beforeend", `<div class="v3-lv-gbtns"><button type="button" data-lvgo="manage">Hantera mappar…</button><button type="button" data-lvgo="newf">＋ Ny mapp</button></div>`);
    top.addEventListener("click", e => {
      const t = e.target.closest("[data-lvtab]"); if (t) { l3lv.tab = t.dataset.lvtab; l3lv.manage = false; l3lv.gear = false; l3RenderLib(); return; }
      if (e.target.closest("#v3LvGearB")) { l3lv.gear = !l3lv.gear; l3lvSyncGear(); return; }
      const g = e.target.closest("[data-lvgo]"); if (g) { l3lv.gear = false; if (g.dataset.lvgo === "manage") { l3lv.manage = true; l3lv.tab = "lib"; l3RenderLib(); } else if (typeof l3libNewFolder === "function") l3libNewFolder(); l3lvSyncGear(); }
    });
    document.addEventListener("pointerdown", e => { if (l3lv.gear && !e.target.closest("#v3LvTop")) { l3lv.gear = false; l3lvSyncGear(); } }, true);
  }
  return top;
}
function l3lvSyncGear() { const p = document.getElementById("v3LvGear"), b = document.getElementById("v3LvGearB"); if (p) p.classList.toggle("hidden", !l3lv.gear); if (b) b.setAttribute("aria-expanded", String(!!l3lv.gear)); }

function l3lvApply() {
  const lib = document.getElementById("v3Lib"), add = document.getElementById("v3PalAdd"), search = document.getElementById("v3PalSearch"); if (!lib || !add || !search || typeof l3libItems !== "function") return;
  const top = l3lvTop(); if (!top) return;
  lib.classList.add("v3-lv"); add.classList.add("v3-lv-on");
  const items = l3libItems(), nObj = typeof placements !== "undefined" ? placements.length : 0;
  const co = document.getElementById("v3LvCObj"), cl = document.getElementById("v3LvCLib"); if (co) co.textContent = nObj.toLocaleString("sv-SE"); if (cl) cl.textContent = items.length;
  top.querySelectorAll("[data-lvtab]").forEach(b => { const on = !l3lv.manage && b.dataset.lvtab === l3lv.tab || (l3lv.manage && b.dataset.lvtab === "lib"); b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
  add.classList.toggle("v3-lv-tabobj", l3lv.tab === "obj" && !l3lv.manage);
  lib.classList.toggle("v3-lv-manage", !!l3lv.manage);
  if (!l3lv.manage) lib.querySelectorAll(":scope > :not(#v3Mine):not(#v3Bygg):not(#v3LvBody):not(#v3LvBack)").forEach(e => e.remove());   // den gamla listan byggs om vid nästa rendering – bara Hantera mappar behöver den
  let body = document.getElementById("v3LvBody"); if (!body) { body = document.createElement("div"); body.id = "v3LvBody"; lib.appendChild(body); }
  if (l3lv.manage) { body.innerHTML = ""; if (!document.getElementById("v3LvBack")) lib.insertAdjacentHTML("afterbegin", `<button type="button" class="v3-lv-back" id="v3LvBack">← Tillbaka till biblioteket</button>`); return; }
  const back = document.getElementById("v3LvBack"); if (back) back.remove();
  if (l3lv.tab === "obj") { body.innerHTML = ""; return; }
  const q = (search.value || "").trim().toLowerCase(), favSet = new Set(l3lvFavKeys()), byKey = l3lvItemsByKey(), folders = l3libFolders(), chip = (typeof l3mu !== "undefined" && l3mu.libChip) || "";
  const folderName = id => (folders.find(f => f.id === id) || {}).name || "";
  const chipsRow = document.getElementById("v3MuLibChips");
  let html = "";
  if (q) {
    const hits = items.filter(it => it.label.toLowerCase().includes(q));
    l3lv.sel = Math.max(0, Math.min(l3lv.sel, hits.length - 1)); l3lv.hits = hits;
    html = `<div class="v3-lv-h">${hits.length} ${hits.length === 1 ? "träff" : "träffar"}</div>` + (hits.length ? hits.map((it, i) => `<button type="button" class="v3-lv-hit${i === l3lv.sel ? " sel" : ""}" data-v3add="${l3lvE(it.k)}" data-lvhit="${i}"><u style="background:${it.color}"></u><span><b>${l3lvHi(it.label, q)}</b><small>${l3lvE(folderName(l3libFolderOf(it.k)))}</small></span>${i === l3lv.sel ? `<kbd>Enter ↵</kbd>` : ""}</button>`).join("") : `<div class="v3-lv-tip">Inget i biblioteket heter så. Rensa sökningen med Esc.</div>`) + `<div class="v3-lv-tip">Tryck på ★ vid ett objekt för att lägga det bland favoriterna. Tryck <b>/</b> var som helst för att söka.</div>`;
    if (chipsRow && chipsRow.parentNode !== search.parentNode) search.after(chipsRow);
    if (chipsRow) chipsRow.classList.add("v3-lv-nochips");
    body.innerHTML = html; return;
  }
  if (chipsRow) chipsRow.classList.remove("v3-lv-nochips");
  l3lv.hits = null;
  if (chip) {
    const list = items.filter(it => l3libFolderOf(it.k) === chip), gs = l3lvGroups(list).filter(e => e.group).length;
    html = `<div class="v3-lv-h">${l3lvE(folderName(chip))}${gs ? ` <span>· ${gs} ${gs === 1 ? "modell" : "modeller"}</span>` : ""}<a data-lvedit>${l3lv.edit ? "Klar" : "Favoriter"}</a></div>` + (list.length ? l3lvGrid(list, favSet, l3lv.edit) : `<div class="v3-lv-tip">Mappen är tom. Dra objekt hit under Hantera mappar.</div>`);
    html = `<div id="v3LvChipSlot"></div>` + html;
  } else {
    const favItems = [...favSet].map(k => byKey.get(k)).filter(Boolean), rec = (l3lvPrefArr("libRecent") || []).map(k => byKey.get(k)).filter(Boolean).slice(0, 4);
    html += `<div class="v3-lv-h">★ Favoriter<a data-lvedit>${l3lv.edit ? "Klar" : "Ändra"}</a></div>` + (favItems.length ? `<div class="v3-lv-grid">${favItems.map(it => l3lvTile(it, favSet, true)).join("")}</div>` : `<div class="v3-lv-tip">Inga favoriter än. Öppna en kategori och tryck Ändra, sedan ★ på det du ofta placerar.</div>`);
    if (rec.length) html += `<div class="v3-lv-h">Senast använda</div><div class="v3-lv-rec">${rec.map(it => `<button type="button" data-v3add="${l3lvE(it.k)}" class="${l3 && l3.addType === it.k ? "on" : ""}" title="${l3lvE(it.label)}"><u style="background:${it.color}"></u>${l3lvE(it.label.length > 24 ? it.label.slice(0, 23) + "…" : it.label)}</button>`).join("")}</div>`;
    html += `<div class="v3-lv-h">Kategorier</div><div id="v3LvChipSlot"></div>`;
    html += folders.map(f => { const list = items.filter(it => l3libFolderOf(it.k) === f.id); if (!list.length) return ""; const open = l3lv.open.has(f.id) || list.some(it => l3 && l3.addType === it.k), gs = l3lvGroups(list).filter(e => e.group).length;
      return `<button type="button" class="v3-lv-sec${open ? " open" : ""}" data-lvsec="${l3lvE(f.id)}" aria-expanded="${open}"><i>${open ? "▾" : "▸"}</i><span>${l3lvE(f.name)}</span><em>${gs ? `${gs} modeller · ` : ""}${list.length}</em></button>` + (open ? l3lvGrid(list, favSet, l3lv.edit) : ""); }).join("");
  }
  body.innerHTML = html;
  const slot = body.querySelector("#v3LvChipSlot"); if (slot && chipsRow) slot.replaceWith(chipsRow); else if (slot) slot.remove();
}

function l3lvBind() {
  const lib = document.getElementById("v3Lib"); if (!lib || lib._lv) return; lib._lv = true;
  lib.addEventListener("click", e => {
    const a = e.target.closest("#v3LvBody [data-v3add], #v3LvBody .v3-lv-rec [data-v3add]"); if (a) { e.preventDefault(); e.stopPropagation(); l3lvPick(a.dataset.v3add); return; }
    const f = e.target.closest("[data-lvfav]"); if (f) { e.stopPropagation(); l3lvToggleFav(f.dataset.lvfav); return; }
    const g = e.target.closest("[data-lvgrp]"); if (g) { const n = g.dataset.lvgrp; l3lv.grp.has(n) ? l3lv.grp.delete(n) : l3lv.grp.add(n); l3RenderLib(); return; }
    const s = e.target.closest("[data-lvsec]"); if (s) { const n = s.dataset.lvsec; l3lv.open.has(n) ? l3lv.open.delete(n) : l3lv.open.add(n); l3RenderLib(); return; }
    if (e.target.closest("[data-lvedit]")) { l3lv.edit = !l3lv.edit; l3RenderLib(); return; }
    if (e.target.closest("#v3LvBack")) { l3lv.manage = false; l3RenderLib(); }
  }, true);
  const q = document.getElementById("v3PalSearch");
  if (q && !q._lv) { q._lv = true;
    q.addEventListener("input", () => { l3lv.sel = 0; });
    q.addEventListener("keydown", e => {
      if (e.key === "Escape") { if (q.value) { q.value = ""; l3lv.sel = 0; l3RenderLib(); e.stopPropagation(); e.preventDefault(); } else q.blur(); return; }
      const n = (l3lv.hits || []).length; if (!n) return;
      if (e.key === "ArrowDown") { l3lv.sel = (l3lv.sel + 1) % n; l3RenderLib(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { l3lv.sel = (l3lv.sel - 1 + n) % n; l3RenderLib(); e.preventDefault(); }
      else if (e.key === "Enter") { const it = l3lv.hits[l3lv.sel]; if (it) { e.preventDefault(); l3lvPick(it.k); } }
    });
    q.placeholder = "Sök i biblioteket…";
  }
  // "/" fokuserar sökrutan (när man inte skriver i ett fält)
  document.addEventListener("keydown", e => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName) || (e.target && e.target.isContentEditable)) return;
    const v = document.getElementById("view3d"), s = document.getElementById("v3PalSearch"); if (!v || v.classList.contains("hidden") || !s || !s.offsetParent && !document.getElementById("v3Pal")) return;
    if (typeof l3PalTab === "function" && document.getElementById("v3PalAdd") && document.getElementById("v3PalAdd").classList.contains("hidden")) l3PalTab("add");
    l3lv.tab = "lib"; l3lv.manage = false; l3RenderLib(); setTimeout(() => { const s2 = document.getElementById("v3PalSearch"); if (s2) { s2.focus(); s2.select(); } }, 0); e.preventDefault();
  });
}
(function l3lvInit() {
  const t0 = Date.now(), t = setInterval(() => {
    if (Date.now() - t0 > 30000) return clearInterval(t);
    if (typeof l3RenderLib !== "function" || !l3RenderLib._mu || l3RenderLib._lv || !document.getElementById("v3Lib") || !document.getElementById("v3PalSearch")) return;
    clearInterval(t);
    const r0 = l3RenderLib, f = function () { const out = r0.apply(this, arguments); try { l3lvBind(); l3lvApply(); } catch (e) { console.warn("Biblioteket", e); } return out; };
    f._lv = true; f._mu = true; window.l3RenderLib = f; try { l3RenderLib = f; } catch (e) { /* global */ }
    l3RenderLib();
  }, 250);
})();
