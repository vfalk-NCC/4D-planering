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
    buckets = {}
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
                pts = [(x - o[0], y - o[1], z - o[2]) for x, y, z in pts]
                c, tr = style.get(it, ("#bfbfbf", 0))
                b = buckets.setdefault((c, tr, 0 if base else 1), {"vmap": {}, "p": [], "i": []})
                loc = []
                for p in pts:
                    q = tuple(round(v * 1000) for v in p)
                    if q not in b["vmap"]: b["vmap"][q] = len(b["p"]) // 3; b["p"].extend(q)
                    loc.append(b["vmap"][q])
                for t3 in tris:
                    a1, a2, a3 = (loc[x - 1] for x in t3)
                    if a1 != a2 and a2 != a3 and a1 != a3: b["i"].extend((a1, a2, a3))
    parts = []
    for (c, tr, s), b in sorted(buckets.items(), key=lambda x: (x[0][2], x[0][0], x[0][1])):
        pt = {"c": c, "t": tr, "p": b["p"], "i": b["i"]}
        if s: pt["s"] = 1
        parts.append(pt)
    allp = [b["p"] for b in buckets.values()]
    ax = lambda j: [v for p in allp for v in p[j::3]]
    bbox = {"min": [min(ax(j)) / 1000 for j in range(3)], "max": [max(ax(j)) / 1000 for j in range(3)]}
    return {"v": 1, "parts": parts}, title, props, bbox, sum(len(b["i"]) // 3 for b in buckets.values())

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
                    "ifc": fname, "title": title, "R": rad, "bbox": bbox, "tris": tris, "size": len(s), "info": info})
        print(f"{slug}: {fam} · {state}  {tris} tri  {len(s) // 1024} kB")
    lst.sort(key=lambda x: (x["family"], "Montage" in x["state"], x["R"] or 0))
    js = ("/* Genererad av tools/kranar.py – ändra inte för hand. Kranarna i 3D-biblioteket (place-kranar.js). */\n"
          "const PLACE_KRANAR_DATA = " + json.dumps(lst, ensure_ascii=False, separators=(",", ":")).replace('},{', '},\n{') + ";\n")
    open(os.path.join(out, "kranar-lista.js"), "w", encoding="utf-8").write(js)

if __name__ == "__main__": main(sys.argv[1:])
