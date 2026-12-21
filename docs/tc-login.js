/* Inloggning i Trimble Connect direkt från webbsidan (Victor 2026-12-21: "koppla 3d-editorns tidplanering på samma
   sätt som vi gjorde i grafik html … lägga till så att [man] loggar in i 3d-editorns organizer funktion också").

   Samma inloggning som NSV Grafik, SketchUp och Tekla: Trimble ID med PKCE och samma Client ID. Svaret tas emot av
   grafik.html (den adressen är redan registrerad som redirect URI i appen i Trimble Developer Console), som skickar
   koden tillbaka till fönstret som öppnade inloggningen och stänger sig. Inloggningen sparas med samma nycklar som
   NSV Grafik ("grafik.tc.*"), så att man bara behöver logga in en gång för båda sidorna.
   Förnyelsen är "seriell PKCE": nästa förnyelses utmaning skickas med varje gång. */

const TCL_ID = { auth: "https://id.trimble.com/oauth/authorize", token: "https://id.trimble.com/oauth/token" };
const TCL_HOSTS = { EU: "https://app21.connect.trimble.com/tc/api/2.0/", US: "https://app.connect.trimble.com/tc/api/2.0/", UK: "https://app22.connect.trimble.com/tc/api/2.0/", AU: "https://app32.connect.trimble.com/tc/api/2.0/", SG: "https://app31.connect.trimble.com/tc/api/2.0/" };
const TCL_CLIENT = "a2b00287-faa5-43b4-b85b-fcc4d2576eb5"; // samma app som SketchUp/Tekla/NSV Grafik – ett Client ID är inte hemligt
const tclCfg = () => ({ client: (localStorage.getItem("grafik.tc.client") || TCL_CLIENT).trim(), scope: localStorage.getItem("grafik.tc.scope") || "openid connect" });
const tclRedirect = () => new URL("grafik.html", location.href.split(/[?#]/)[0]).href;
const tclB64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function tclPkce() { const v = tclB64(crypto.getRandomValues(new Uint8Array(48))); return [v, tclB64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)))]; }
const tcl = { access: "", until: 0, projects: [], refreshing: null };
const tclLoggedIn = () => { try { return !!localStorage.getItem("grafik.tc.refresh"); } catch (e) { return false; } };
async function tclPostToken(f) {
  let r;
  try { r = await fetch(TCL_ID.token, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(f) }); }
  catch (e) { throw new Error("Trimble ID gick inte att nå från webbsidan (" + e.message + ")"); }
  const t = await r.text();
  if (!r.ok) { const e = new Error(`Trimble ID svarade ${r.status}: ${t.slice(0, 200)}`); e.status = r.status; throw e; }
  return JSON.parse(t);
}
function tclSave(t, nv) {
  tcl.access = t.access_token || ""; tcl.until = Date.now() + ((t.expires_in || 3600) - 60) * 1000;
  if (t.refresh_token) localStorage.setItem("grafik.tc.refresh", t.refresh_token);
  localStorage.setItem("grafik.tc.ver", nv);
}
/* Giltig åtkomstnyckel (förnyas vid behov, en förnyelse i taget). */
async function tclAccess() {
  if (tcl.access && Date.now() < tcl.until) return tcl.access;
  if (tcl.refreshing) return tcl.refreshing;
  tcl.refreshing = (async () => {
    const ref = localStorage.getItem("grafik.tc.refresh"), ver = localStorage.getItem("grafik.tc.ver");
    if (!ref || !ver) throw new Error("Logga in i Trimble Connect först");
    const [nv, nc] = await tclPkce();
    try { tclSave(await tclPostToken({ grant_type: "refresh_token", refresh_token: ref, client_id: tclCfg().client, code_verifier: ver, code_challenge: nc, code_challenge_method: "S256" }), nv); }
    catch (e) {
      // NSV Grafik i en annan flik kan just ha förnyat (nyckeln roterar): prova en gång till med det som nu är sparat.
      const ref2 = localStorage.getItem("grafik.tc.refresh"), ver2 = localStorage.getItem("grafik.tc.ver");
      if (ref2 && ref2 !== ref && ver2) { const [nv2, nc2] = await tclPkce(); tclSave(await tclPostToken({ grant_type: "refresh_token", refresh_token: ref2, client_id: tclCfg().client, code_verifier: ver2, code_challenge: nc2, code_challenge_method: "S256" }), nv2); return tcl.access; }
      if (e.status === 400 || e.status === 401) tclLogout();
      throw new Error("Inloggningen i Trimble Connect har gått ut – logga in igen. " + e.message);
    }
    return tcl.access;
  })().finally(() => { tcl.refreshing = null; });
  return tcl.refreshing;
}
function tclLogout() { ["grafik.tc.refresh", "grafik.tc.ver"].forEach(k => localStorage.removeItem(k)); tcl.access = ""; tcl.until = 0; tcl.projects = []; }
/* Öppnar Trimble ID i ett litet fönster; löftet uppfylls när inloggningen är klar. */
async function tclLogin() {
  const { client, scope } = tclCfg();
  const [ver, chal] = await tclPkce(), state = tclB64(crypto.getRandomValues(new Uint8Array(16)));
  localStorage.setItem("grafik.tc.pending", JSON.stringify({ ver, state }));
  const url = TCL_ID.auth + "?" + new URLSearchParams({ response_type: "code", client_id: client, redirect_uri: tclRedirect(), scope, state, code_challenge: chal, code_challenge_method: "S256" });
  const w = window.open(url, "tclogin", "width=520,height=720");
  if (!w) throw new Error("Webbläsaren stoppade inloggningsfönstret – tillåt popupfönster för sidan och försök igen.");
  return new Promise((res, rej) => {
    let done = false;
    const on = ev => {
      if (ev.origin !== location.origin || !ev.data || !ev.data.tcAuth) return;
      done = true; window.removeEventListener("message", on); clearInterval(poll);
      if (ev.data.error) rej(new Error("Trimble ID: " + ev.data.error)); else tclExchange(ev.data.code, ev.data.state).then(res, rej);
    };
    window.addEventListener("message", on);
    // Stängt utan att logga in: avbryt (efter en kort stund, så att ett sent svar hinner fram).
    const poll = setInterval(() => { let closed = false; try { closed = w.closed; } catch (e) { /* */ } if (closed && !done) { clearInterval(poll); setTimeout(() => { if (!done) { window.removeEventListener("message", on); rej(new Error("Inloggningen avbröts.")); } }, 1500); } }, 700);
  });
}
async function tclExchange(code, state) {
  const p = JSON.parse(localStorage.getItem("grafik.tc.pending") || "{}"); localStorage.removeItem("grafik.tc.pending");
  if (!p.state || p.state !== state) throw new Error("Inloggningssvaret hörde inte till den här inloggningen – försök igen");
  const [nv, nc] = await tclPkce();
  tclSave(await tclPostToken({ grant_type: "authorization_code", code, redirect_uri: tclRedirect(), client_id: tclCfg().client, code_verifier: p.ver, code_challenge: nc, code_challenge_method: "S256" }), nv);
}
/* Projekten i alla regioner: [{ id, name, location, forestId }]. */
async function tclProjects() {
  const H = { Authorization: "Bearer " + await tclAccess() }, out = [];
  await Promise.all(Object.entries(TCL_HOSTS).map(async ([reg, host]) => {
    try { const r = await fetch(host + "projects?pageSize=500&sortBy=%2Bname", { headers: H }); if (!r.ok) return; const d = await r.json(); (Array.isArray(d) ? d : d.items || []).forEach(p => { if (!out.some(x => x.id === p.id)) out.push({ id: p.id, name: p.name || p.id, location: p.location || (reg === "EU" || reg === "UK" ? "europe" : reg === "AU" ? "australia" : reg === "SG" ? "asia" : "northamerica"), forestId: p.forestId }); }); } catch (e) { /* regionen svarar inte */ }
  }));
  out.sort((a, b) => a.name.localeCompare(b.name, "sv"));
  return (tcl.projects = out);
}
