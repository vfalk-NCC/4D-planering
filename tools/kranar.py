#!/usr/bin/env python3
"""Kranarna i 3D-biblioteket (Victor 2026-12-16): läser kran-IFC:erna (LR1300, LTM1500, Terex CC2200 …) och skriver
   docs/kranar/<id>.json (samma mesh-format som egna modeller: { v, parts: [{ c, t, p (mm), i, s }] }) och
   docs/kranar/kranar-lista.js (listan som biblioteket visar).
   – Delarna delas i UNDERVAGN (band, stödben, axlar, centerram, centralballast, svängkrans) och ÖVERDEL (allt annat, s: 1),
     så att överdelen med bom, jibb, linor och motvikt kan vridas kring svängaxeln (origo) i editorn.
   – Delar med samma färg slås ihop per undervagn/överdel (få ritanrop), hörnen delas och anges i hela millimeter.
   Användning: python3 tools/kranar.py <mapp eller IFC-filer …>"""
import re, sys, json, os, glob
DOCS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs")
BASE = re.compile(r"^(Bandvagn|Centerram|Centralmotvikt|Centralballast|Stödben|Axel \d|Bärarram|Lastfördelningsplatta|Svängkrans|Larvband"
                  r"|Crawler|Track|Drive sprocket|Carbody|Wheel|Outrigger|Carrier|Driver cab|Mirror|Headlight|Front grille|Front bumper"
                  r"|Side storage box|Side stripe|Warning stripe|Slewing ring)")

def dec(s):
    s = re.sub(r"\\X2\\([0-9A-F]+)\\X0\\", lambda m: "".join(chr(int(m.group(1)[i:i + 4], 16)) for i in range(0, len(m.group(1)), 4)), s)
    return s.replace("''", "'")

def conv(path):
    txt = open(path, encoding="latin-1").read()
    ents = {int(m.group(1)): (m.group(2), m.group(3)) for m in re.finditer(r"^#(\d+)\s*=\s*(IFC\w+)\((.*)\);\s*$", txt, re.M)}
    refs = lambda s: [int(x) for x in re.findall(r"#(\d+)", s)]
    style = {}
    for k, (t, a) in ents.items():
        if t != "IFCSTYLEDITEM": continue
        r = refs(a); sh = [x for x in refs(ents[r[1]][1]) if ents[x][0] == "IFCSURFACESTYLESHADING"][0]
        col, tr = ents[sh][1].split(",")
        rgb = [float(v) for v in re.findall(r"[-\d.Ee]+", ents[int(col[1:])][1].split(",", 1)[1])]
        style[r[0]] = ("#%02x%02x%02x" % tuple(max(0, min(255, round(v * 255))) for v in rgb), round(float(tr), 2))
    groups = {k: dec(re.findall(r"'([^']*)'", a)[1]) for k, (t, a) in ents.items() if t == "IFCELEMENTASSEMBLY"}
    base_ids = set()
    for k, (t, a) in ents.items():
        if t == "IFCRELAGGREGATES":
            r = refs(a)
            if r[0] in groups and groups[r[0]].startswith("01 |"): base_ids.update(r[1:])
    title = [v for v in groups.values() if not re.match(r"^\d", v)][0]
    props = {}
    for k, (t, a) in ents.items():
        m = re.match(r"'([^']*)',\$,IFC\w+\(([^)]*)\)", a) if t == "IFCPROPERTYSINGLEVALUE" else None
        if m: props[dec(m.group(1))] = dec(m.group(2).strip("'"))
    # Liebherr-IFC:erna (2026-12-18) ligger i SWEREF 99 20 15 med svängcentrum i projekteringsnollan: flytta till origo
    o = [num(props.get(k)) or 0.0 for k in ("Projekteringsnolla_Easting_X_m", "Projekteringsnolla_Northing_Y_m", "Projekteringsnolla_Z_m")]
    pt3 = lambda i: tuple(float(v) for v in re.findall(r"[-\d.Ee+]+", ents[i][1].split("(", 1)[1])[:3])
    items = []
    for k, (t, a) in ents.items():
        if t != "IFCBUILDINGELEMENTPROXY": continue
        name = dec(re.findall(r"'([^']*)'", a)[1])
        base = k in base_ids or bool(BASE.match(name))
        pds = [x for x in refs(a) if ents[x][0] == "IFCPRODUCTDEFINITIONSHAPE"][0]
        for sr in refs(ents[pds][1]):
            if ents[sr][0] != "IFCSHAPEREPRESENTATION": continue
            for it in refs(ents[sr][1]):
                if ents[it][0] == "IFCTRIANGULATEDFACESET":
                    fa = ents[it][1]
                    pts = [tuple(float(v) for v in p.split(",")) for p in re.findall(r"\(([-\d.Ee+]+,[-\d.Ee+]+,[-\d.Ee+]+)\)", ents[refs(fa)[0]][1])]
                    tris = [tuple(int(x) for x in t3.split(",")) for t3 in re.findall(r"\((\d+,\d+,\d+)\)", re.search(r"\.[TFU]\.,\((\(.*?\))\)", fa).group(1))]
                elif ents[it][0] == "IFCFACETEDBREP":
                    # Plana ytor (IfcFace/IfcPolyLoop) -> triangelsolfjädrar
                    pts, tris, pidx = [], [], {}
                    for fc in refs(ents[refs(ents[it][1])[0]][1]):
                        for bd in refs(ents[fc][1]):
                            loop = [pidx.setdefault(q, len(pidx)) for q in refs(ents[refs(ents[bd][1])[0]][1])]
                            tris += [(loop[0] + 1, loop[j] + 1, loop[j + 1] + 1) for j in range(1, len(loop) - 1)]
                    pts = [None] * len(pidx)
                    for q, j in pidx.items(): pts[j] = pt3(q)
                else: continue
                c, tr = style.get(it, ("#bfbfbf", 0))
                items.append({"name": name, "base": base, "c": c, "t": tr,
                              "p": [(round((x - o[0]) * 1000), round((y - o[1]) * 1000), round((z - o[2]) * 1000)) for x, y, z in pts],
                              "i": [(a1 - 1, a2 - 1, a3 - 1) for a1, a2, a3 in tris]})
    montage = "montage" in os.path.basename(path).lower()
    pieces, rig = rigga(items, montage)
    buckets = {}
    for pc in pieces:
        b = buckets.setdefault((pc["c"], pc["t"], pc["d"]), {"vmap": {}, "p": [], "i": []})
        loc = []
        for q in pc["p"]:
            if q not in b["vmap"]: b["vmap"][q] = len(b["p"]) // 3; b["p"].extend(q)
            loc.append(b["vmap"][q])
        for t3 in pc["i"]:
            a1, a2, a3 = (loc[x] for x in t3)
            if a1 != a2 and a2 != a3 and a1 != a3: b["i"].extend((a1, a2, a3))
    order = {d: n for n, d in enumerate(["undervagn", "överdel", "bom", "tele2", "bomtopp", "jibb", "krok"])}
    parts = []
    for (c, tr, d), b in sorted(buckets.items(), key=lambda x: (order.get(x[0][2], 9), x[0][2], x[0][0], x[0][1])):
        pt = {"c": c, "t": tr, "p": b["p"], "i": b["i"]}
        if d != "undervagn": pt["s"] = 1
        if rig: pt["d"] = d
        parts.append(pt)
    allp = [b["p"] for b in buckets.values()]
    ax = lambda j: [v for p in allp for v in p[j::3]]
    bbox = {"min": [min(ax(j)) / 1000 for j in range(3)], "max": [max(ax(j)) / 1000 for j in range(3)]}
    mesh = {"v": 1, "parts": parts}
    if rig: mesh["rig"] = rig
    return mesh, title, props, bbox, sum(len(b["i"]) // 3 for b in buckets.values())

# ---------- Rörliga delar (Victor 2026-12-21: bomvinkel, jibbvinkel och utskjut) ----------
# Varje del får en roll (d) och modellen en rigg i 3D-editorns format (place-rigg.js): leder, punkter och vad delarna följer.
ROLL = [("krok", r"^(Lyftlina|Lyftlinor|Krokblock|Lastkrok)"), ("SPLIT_TOPP", r"^Toppskiva och blockskiva"),
        ("SPLIT_LED", r"^Ledtappar och topphuvud"), ("jibb", r"^(Rörlig fackverksjibb|Rörlig jibb|Brytskiva)"),
        ("bomtopp", r"^(Jibbled|Jibbens resbommar|Bakre jibbsträva|Främre jibbsträva|TN-adapter|Teleskopbom • sektion 3|Spetsgaffel)"),
        ("tele2", r"^Teleskopbom • sektion 2"), ("bom", r"^(Huvudbom|Teleskopbom • sektion 1|Bomfotstapp)"),
        ("CYL", r"^Bomlyftcylindrar"), ("LINA", r"^(Bombarduner|Jibbarduner|Resblockets linor|Bärstag)")]

def komponenter(it):
    """Delar en IFC-del i sammanhängande bitar (trianglar som delar hörn)."""
    n = len(it["p"]); par = list(range(n)); same = {}
    def f(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    for j, q in enumerate(it["p"]):
        if q in same: par[f(j)] = f(same[q])
        else: same[q] = j
    for a, b, c in it["i"]:
        par[f(b)] = f(a); par[f(c)] = f(a)
    grp = {}
    for t in it["i"]: grp.setdefault(f(t[0]), []).append(t)
    out = []
    for tris in grp.values():
        vs = sorted({v for t in tris for v in t}); m = {v: k for k, v in enumerate(vs)}
        out.append({**it, "p": [it["p"][v] for v in vs], "i": [tuple(m[v] for v in t) for t in tris]})
    return out

def rigga(items, montage):
    import numpy as np
    for it in items:
        it["d"] = "undervagn" if it["base"] else "överdel"
        if it["base"] or montage: continue
        for d, rx in ROLL:
            if re.match(rx, it["name"]): it["d"] = d; break
    if montage or not any(it["d"] == "bom" for it in items) or not any(it["d"] == "krok" for it in items):
        for it in items:
            if it["d"] not in ("undervagn",): it["d"] = "överdel"
        return items, None
    P = lambda d: np.array([q for it in items if it["d"] == d for q in it["p"]], float)
    mid = lambda a: (a.min(0) + a.max(0)) / 2
    bom = P("bom"); tele = any(it["d"] == "tele2" for it in items)
    jib = any(it["d"] == "jibb" for it in items) or any(it["name"].startswith("Rörlig") for it in items)
    fot = [it for it in items if it["name"].startswith("Bomfotstapp")]
    if fot: F = mid(np.array(fot[0]["p"], float))
    else:  # bommens nedre ände
        low = bom[bom[:, 2] < bom[:, 2].min() + 800]; F = mid(low)
    lina = P("krok"); rope = [it for it in items if re.match(r"^Lyftlin", it["name"])]
    R = np.array([q for it in rope for q in it["p"]], float) if rope else lina
    S = np.array([R[:, 0].mean(), 0, R[:, 2].max()])                  # där lyftlinan hänger
    K = np.array([S[0], 0, lina[:, 2].min() + 300])                    # krokens insida
    led = [it for it in items if it["name"].startswith("Jibbled")]
    pieces = []
    for it in items:
        if it["d"] in ("SPLIT_TOPP", "SPLIT_LED"):
            cs = komponenter(it); zs = [mid(np.array(c["p"], float))[2] for c in cs]; zm = (min(zs) + max(zs)) / 2
            for c, z in zip(cs, zs):
                if it["d"] == "SPLIT_TOPP": c["d"] = ("jibb" if jib else "bomtopp") if z >= zm else "krok"
                else: c["d"] = "bomtopp" if (z < zm or not jib) else "jibb"
                pieces.append(c)
        else: pieces.append(it)
    if led: Jt = mid(np.array(led[0]["p"], float))
    elif jib:
        Jt = mid(np.array([q for c in pieces if c["d"] == "bomtopp" and c["name"].startswith("Ledtappar") for q in c["p"]], float))
    else: Jt = None
    if Jt is None:  # ingen jibb: bomtoppen = där lyftlinan hänger
        hi = bom[bom[:, 2] > bom[:, 2].max() - 800]; Jt = mid(hi)
    sk = [c for c in pieces if c["d"] == "jibb" and re.match(r"^(Brytskiva|Toppskiva)", c["name"])]
    Sc = mid(np.array([q for c in sk for q in c["p"]], float)) if sk else S
    a0 = np.degrees(np.arctan2(Jt[2] - F[2], Jt[0] - F[0]))
    j0 = np.degrees(np.arctan2(Sc[2] - Jt[2], Sc[0] - Jt[0])) if jib else None
    u = (Jt - F); u[1] = 0; u /= np.linalg.norm(u)
    # Linor och stag: varje bit sträcks mellan två punkter som följer delen närmast respektive ände
    fast = [c for c in pieces if c["d"] in ("överdel", "bom", "tele2", "bomtopp", "jibb")]
    FP = np.array([q for c in fast for q in c["p"]], float); FD = [c["d"] for c in fast for _ in c["p"]]
    def narmast(x):
        d2 = ((FP - x) ** 2).sum(1); return FD[int(d2.argmin())]
    ut, lin, pkt, delar, n = [], {}, {}, {}, 0
    def ander(A):
        m = A.mean(0); w = np.linalg.svd(A - m)[2][0]; t = (A - m) @ w; a, b = m + w * t.min(), m + w * t.max()
        return (b, a) if a[2] > b[2] else (a, b)
    cyl = [q for c in pieces if c["d"] == "CYL" for q in c["p"]]
    if cyl: lin["bomlyftcylinder"] = dict(zip(("a", "b"), ander(np.array(cyl, float))), l=("överdel", "bom"), cyl=True)
    for c in pieces:
        if c["d"] not in ("LINA", "CYL"): ut.append(c); continue
        if c["d"] == "CYL":
            c["d"] = "bomlyftcylinder " + ("kolv" if "Bearbetat" in c["name"] else "hus"); ut.append(c); continue
        for k in komponenter(c):
            a, b = ander(np.array(k["p"], float))
            la, lb = narmast(a), narmast(b)
            if la == lb: k["d"] = la; ut.append(k); continue
            key = None
            for kk, v in lin.items():  # vänster/höger lina mellan samma delar slås ihop
                if not v["cyl"] and v["l"] == (la, lb) and abs(v["a"][0] - a[0]) < 300 and abs(v["a"][2] - a[2]) < 300 and abs(v["b"][0] - b[0]) < 300 and abs(v["b"][2] - b[2]) < 300: key = kk
            if key is None:
                n += 1; key = f"lina {n}"; lin[key] = {"l": (la, lb), "a": a, "b": b, "cyl": False}
            k["d"] = key; ut.append(k)
    lednamn = {"överdel": "slew", "bom": "bom", "tele2": "tele2", "bomtopp": "tele" if tele else "bom", "jibb": "jibb" if jib else ("tele" if tele else "bom")}
    mm = lambda v: [int(round(v[0])), 0 if abs(v[1]) < 1 else int(round(v[1])), int(round(v[2]))]
    for key, v in lin.items():
        pkt[key + " a"] = {"led": lednamn[v["l"][0]], "p": mm([v["a"][0], 0, v["a"][2]])}
        pkt[key + " b"] = {"led": lednamn[v["l"][1]], "p": mm([v["b"][0], 0, v["b"][2]])}
        if v["cyl"]:
            delar[key + " hus"] = {"mellan": [key + " a", key + " b"], "satt": "a"}
            delar[key + " kolv"] = {"mellan": [key + " a", key + " b"], "satt": "b"}
        else: delar[key] = {"mellan": [key + " a", key + " b"], "satt": "toj"}
    lt = any(it["name"].startswith("Teleskopbom") for it in items)
    leder = [{"id": "slew", "namn": "Sväng", "par": None, "typ": "vrid", "p": [0, 0, 0], "a": [0, 0, 1], "min": -180, "max": 180, "v0": 0, "enhet": "°"},
             {"id": "bom", "namn": "Bomvinkel", "par": "slew", "typ": "vrid", "p": mm(F), "a": [0, -1, 0],
              "min": 0 if lt else 20, "max": 84 if lt else 88, "v0": round(float(a0), 2), "enhet": "°"}]
    if tele:
        s2 = np.array([q for c in ut if c["d"] == "tele2" for q in c["p"]], float); l2 = float(((s2 - F) @ u).max() - ((s2 - F) @ u).min()) / 1000
        ax = [round(float(u[0]), 5), 0, round(float(u[2]), 5)]
        leder.append({"id": "tele", "namn": "Utskjut", "par": "bom", "typ": "skjut", "p": mm(F), "a": ax, "min": -round(2 * (l2 - 1.5), 1), "max": 0, "v0": 0, "enhet": "m"})
        leder.append({"id": "tele2", "namn": "Teleskop, mittsektion", "par": "bom", "typ": "skjut", "p": mm(F), "a": ax, "min": -round(l2 - 1.5, 1), "max": 0, "v0": 0, "enhet": "m",
                      "folj": {"led": "tele", "faktor": 0.5}})
    if jib:
        leder.append({"id": "jibb", "namn": "Jibbvinkel mot bommen", "par": "tele" if tele else "bom", "typ": "vrid", "p": mm(Jt), "a": [0, -1, 0],
                      "min": -100, "max": 0, "v0": round(float(j0 - a0), 2), "enhet": "°"})
    pkt["spets"] = {"led": lednamn["jibb"], "p": mm(S)}
    pkt["krok"] = {"led": None, "hang": "spets", "p": mm(K)}
    pkt["bomfot"] = {"led": "slew", "p": mm(F)}
    pkt["bomtopp"] = {"led": lednamn["bomtopp"], "p": mm(Jt)}
    for d in ("undervagn", "överdel", "bom", "tele2", "bomtopp", "jibb"):
        if any(c["d"] == d for c in ut): delar[d] = {"led": None if d == "undervagn" else lednamn[d]}
    delar["krok"] = {"hang": "spets"}
    return ut, {"leder": leder, "punkter": pkt, "delar": delar}

def num(v):
    try: return float(v)
    except Exception: return None
def sv(v, d=1):
    s = f"{v:.{d}f}".rstrip("0").rstrip(".")
    return s.replace(".", ",")

def describe(fname, title, P):
    f = fname.lower()
    if f.startswith("liebherr"):
        fam = P.get("Model", "").replace("Liebherr ", "")
        hb, jb = num(P.get("Main_boom_m") or ""), num(P.get("Jib_m") or "")
        state = f"Bom {sv(hb)} m" + (f" + jibb {sv(jb)} m" if jb else "")
        v = num(P.get("Main_boom_angle_deg") or "")
        if v and fam.startswith("LR"): state += f" {sv(v)}°"
        rad = num(P.get("Model_tip_radius_m") or "")
        if rad: state += f" R{sv(rad)}"
        cf = P.get("Configuration", "")
        cf = ("Huvudbom + luffande jibb" if "luffing" in cf and "Main" in cf else "Teleskopbom + luffande gitterjibb" if "luffing" in cf
              else "Teleskopbom" if cf.startswith("T") else cf)
        info = [["Konfiguration", cf]]
        if hb: info.append(["Huvudbom", f"{sv(hb)} m"])
        if v is not None: info.append(["Bomvinkel", f"{sv(v)}°"])
        if jb: info.append(["Jibb", f"{sv(jb)} m"])
        if rad: info.append(["Spetsradie", f"{sv(rad)} m"])
        tip = num(P.get("Model_tip_height_m") or "")
        if tip: info.append(["Spetshöjd", f"{sv(tip)} m"])
        if P.get("Hook_radius_m"): info.append(["Krokradie", f"{P['Hook_radius_m'].replace('.', ',')} m"])
        if P.get("Counterweight_t"): info.append(["Motvikt", f"{P['Counterweight_t'].replace('.0', '').replace('.', ',').rstrip(',')} t"])
        if P.get("Tail_swing_radius_m"): info.append(["Svängradie bak", f"{sv(num(P['Tail_swing_radius_m']))} m"])
        if P.get("Outrigger_base_m"): info.append(["Stödbas", P["Outrigger_base_m"].replace(".", ",") + " m"])
        if P.get("Source_drawing"): info.append(["Källa", P["Source_drawing"]])
        return fam, state, rad, info
    if f.startswith("lr1300"):
        fam = "LR 1300 kran " + re.search(r"crane-(\d+)", f).group(1)
    elif f.startswith("ltm1500"): fam = "LTM 1500-8.1"
    else: fam = "Terex CC2200"
    rad = num(P.get("Arbetsradie") or P.get("Ritningens radie") or "")
    lage = P.get("Läge") or P.get("Arbetsläge") or ""
    if fam.startswith("Terex"):
        state = lage.replace(" | ", " ")
        if "montage" in lage: state += f" {sv(num(P.get('Planmått svängaxel–bomspets')) or 0)} m"
        elif rad: state += f" R{sv(rad)}"
    elif "montage" in lage.lower():
        state = f"Montage {sv(num(P.get('Planlängd svängaxel till yttersta ände')) or 0)} m"
    elif lage == "Maxhöjd": state = f"Maxhöjd R{sv(rad)}"
    else: state = f"Arbetsläge R{sv(rad)}"
    info = []
    hb, jb = num(P.get("Huvudbom")), num(P.get("Jibb") or P.get("Jibblängd") or "")
    if hb: info.append(["Huvudbom", f"{sv(hb)} m"])
    if jb: info.append(["Jibb", f"{sv(jb)} m"])
    v = num(P.get("Huvudbomsvinkel från horisontalplan [°]") or P.get("Huvudbomsvinkel [°]") or "")
    if v is not None: info.append(["Bomvinkel", f"{sv(v)}°"])
    jv = num(P.get("Jibbvinkel från horisontalplan [°]") or P.get("Jibbvinkel mot horisontalplan [°]") or "")
    if jb and jv is not None: info.append(["Jibbvinkel", f"{sv(jv)}°"])
    if rad: info.append(["Radie", f"{sv(rad)} m"])
    tip = num(P.get("Spetsreferens över lokal mark") or P.get("Skivcentrum över lokal mark") or "")
    if tip: info.append(["Spetshöjd", f"{sv(tip)} m"])
    for k, lab in (("Bakre motvikt", "Motvikt"), ("Centralmotvikt", "Centralballast"), ("Superliftballast", "Superlift")):
        m = num(P.get(k) or "")
        if m: info.append([lab, f"{sv(m / 1000, 0)} t"])
    for k, lab in (("Nyttolast enligt ritning", "Nyttolast"), ("Tabellkapacitet", "Tabellkapacitet")):
        m = num(P.get(k) or "")
        if m: info.append([lab, f"{sv(m / 1000)} t"])
    return fam, state, rad, info

def main(args):
    files = []
    for a in args: files += sorted(glob.glob(os.path.join(a, "*.ifc"))) if os.path.isdir(a) else [a]
    out = os.path.join(DOCS, "kranar"); os.makedirs(out, exist_ok=True)
    lf = os.path.join(out, "kranar-lista.js")
    lst = []
    if os.path.exists(lf):  # befintliga kranar behålls; samma id ersätts
        t = open(lf, encoding="utf-8").read()
        lst = json.loads(t[t.index("["):t.rindex("]") + 1])
    for f in files:
        fname = re.sub(r"^[0-9a-f]{8}-", "", os.path.basename(f))[:-4]
        mesh, title, P, bbox, tris = conv(f)
        slug = re.sub(r"-sweref99-2015$", "", fname.lower().replace("_", "-").replace(".", "-"))
        s = json.dumps(mesh, separators=(",", ":"))
        open(os.path.join(out, slug + ".json"), "w").write(s)
        fam, state, rad, info = describe(fname, title, P)
        lst = [x for x in lst if x["id"] != "kran-" + slug]
        lst.append({"id": "kran-" + slug, "file": f"kranar/{slug}.json", "family": fam, "state": state, "name": f"{fam} · {state}",
                    "ifc": fname, "title": title, "R": rad, "bbox": bbox, "tris": tris, "size": len(s), "info": info, **({"rig": 1} if "rig" in mesh else {})})
        print(f"{slug}: {fam} · {state}  {tris} tri  {len(s) // 1024} kB")
    lst.sort(key=lambda x: (x["family"], "Montage" in x["state"], x["R"] or 0))
    js = ("/* Genererad av tools/kranar.py – ändra inte för hand. Kranarna i 3D-biblioteket (place-kranar.js). */\n"
          "const PLACE_KRANAR_DATA = " + json.dumps(lst, ensure_ascii=False, separators=(",", ":")).replace('},{', '},\n{') + ";\n")
    open(os.path.join(out, "kranar-lista.js"), "w", encoding="utf-8").write(js)

if __name__ == "__main__": main(sys.argv[1:])
