"""3D-biblioteket -> GLB för grafik-HTML:en (docs/grafik.html).

Läser bibliotekets mesh-JSON (plan_models.json + models/<id>.json, mm, x fram, y vänster, z upp) och
kranarna i docs/kranar/, och skriver docs/grafik/bibliotek/<id>.glb (meter, Y upp) + lista.json.
Normalerna räknas i webbläsaren (vinkelstyrda), så filerna blir små.

    python tools/grafik_bibliotek.py <mapp med plan_models.json och models/> [mapp med förhandsbilder]
"""
import json, os, re, shutil, struct, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "docs", "grafik", "bibliotek")

KAT = [
    ("Kranar", r"kran|crane|lr1300|ltm|terex|lyftkort"),
    ("Maskiner", r"grav|lastare|dumper|vält|bandschakt|väghyvel|borrigg|asfalt|excavator|lift|truck|krossverk|betongpump|aggregat"),
    ("Fordon", r"bil|lastbil|pickup|transport$"),
    ("Etablering", r"bod|container|dass|toalett|avfall|eltavla|mast|grind|barriär|staket|trapptorn|ställning|släck|hjälpen"),
    ("Material", r"profil|håldäck|element|virke|armering|rör|pall|upplag|makadam|leverans|låda"),
]
SKIP = r"lyftkort|riskzon|samlingsplats|utrymning|transportväg|avvikelse|egenkontroll|höjdpunkt|gjutetapp|kranplats|vägskylt|informationsskylt"


def kat(name, iid):
    s = (name + " " + iid).lower()
    for k, rx in KAT:
        if re.search(rx, s):
            return k
    return "Övrigt"


def glb(parts, path, k=1.0):
    """parts: [(färg '#rrggbb', transparens 0–1, punkter mm [x,y,z,...], index)] -> GLB, en primitiv per färg."""
    groups = {}
    s = k / 1000.0
    for c, t, p, idx in parts:
        g = groups.setdefault((c.lower(), round(float(t or 0), 2)), ([], []))
        base = len(g[0]) // 3
        for j in range(0, len(p) - 2, 3):  # mm, z upp -> m, y upp
            g[0].extend((p[j] * s, p[j + 2] * s, -p[j + 1] * s))
        if idx:
            g[1].extend(i + base for i in idx)
        else:
            g[1].extend(range(base, base + len(p) // 3))
    buf = bytearray(); views = []; accs = []; mats = []; prims = []
    lo = [1e9] * 3; hi = [-1e9] * 3
    for (c, t), (pos, ind) in groups.items():
        if not ind:
            continue
        n = len(pos) // 3
        mn = [min(pos[a::3]) for a in range(3)]; mx = [max(pos[a::3]) for a in range(3)]
        lo = [min(a, b) for a, b in zip(lo, mn)]; hi = [max(a, b) for a, b in zip(hi, mx)]
        while len(buf) % 4: buf.append(0)
        views.append({"buffer": 0, "byteOffset": len(buf), "byteLength": n * 12, "target": 34962})
        buf += struct.pack("<%df" % len(pos), *pos)
        accs.append({"bufferView": len(views) - 1, "componentType": 5126, "count": n, "type": "VEC3", "min": mn, "max": mx})
        big = n > 65535
        while len(buf) % 4: buf.append(0)
        views.append({"buffer": 0, "byteOffset": len(buf), "byteLength": len(ind) * (4 if big else 2), "target": 34963})
        buf += struct.pack("<%d%s" % (len(ind), "I" if big else "H"), *ind)
        accs.append({"bufferView": len(views) - 1, "componentType": 5125 if big else 5123, "count": len(ind), "type": "SCALAR"})
        rgb = [int(c[i:i + 2], 16) / 255.0 for i in (1, 3, 5)] if re.match(r"#[0-9a-f]{6}$", c) else [0.7, 0.7, 0.7]
        lin = [((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in rgb]
        m = {"name": c, "pbrMetallicRoughness": {"baseColorFactor": lin + [1 - t], "metallicFactor": 0.0, "roughnessFactor": 0.6}, "doubleSided": True}
        if t > 0:
            m["alphaMode"] = "BLEND"
        mats.append(m)
        prims.append({"attributes": {"POSITION": len(accs) - 2}, "indices": len(accs) - 1, "material": len(mats) - 1})
    while len(buf) % 4: buf.append(0)
    gl = {"asset": {"version": "2.0", "generator": "4D-planering tools/grafik_bibliotek.py"}, "scene": 0, "scenes": [{"nodes": [0]}],
          "nodes": [{"mesh": 0}], "meshes": [{"primitives": prims}], "materials": mats, "accessors": accs, "bufferViews": views,
          "buffers": [{"byteLength": len(buf)}]}
    js = json.dumps(gl, separators=(",", ":")).encode()
    while len(js) % 4: js += b" "
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)))
        f.write(struct.pack("<II", len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack("<II", len(buf), 0x004E4942)); f.write(buf)
    return lo, hi


def main():
    src = sys.argv[1]; thumbs = sys.argv[2] if len(sys.argv) > 2 else None
    os.makedirs(os.path.join(OUT, "forhand"), exist_ok=True)
    lista = []
    for m in json.load(open(os.path.join(src, "plan_models.json"), encoding="utf-8")):
        iid, name = m["id"], m.get("name") or m["id"]
        f = os.path.join(src, "models", iid + ".json")
        if not os.path.exists(f) or re.search(SKIP, name.lower()):
            continue
        d = json.load(open(f, encoding="utf-8"))
        lo, hi = glb([(p["c"], p.get("t", 0), p["p"], p.get("i")) for p in d["parts"]], os.path.join(OUT, iid + ".glb"),
                     m.get("scale") if abs((m.get("scale") or 1) - 1) > 0.01 else 1.0)
        e = {"id": iid, "name": name, "kat": kat(name, iid), "size": [round(hi[i] - lo[i], 2) for i in range(3)]}
        if m.get("author"):
            e["credit"] = "%s, %s (%s)" % (m.get("author"), m.get("source", ""), m.get("license", ""))
        if thumbs and os.path.exists(os.path.join(thumbs, iid + ".png")):
            shutil.copy(os.path.join(thumbs, iid + ".png"), os.path.join(OUT, "forhand", iid + ".png")); e["img"] = True
        lista.append(e)
    # Kranarna (docs/kranar, genererade av tools/kranar.py)
    kl = open(os.path.join(ROOT, "docs", "kranar", "kranar-lista.js"), encoding="utf-8").read()
    for k in json.loads(kl[kl.index("["):kl.rindex("]") + 1]):
        d = json.load(open(os.path.join(ROOT, "docs", k["file"]), encoding="utf-8"))
        iid = k["id"]
        lo, hi = glb([(p["c"], p.get("t", 0), p["p"], p.get("i")) for p in d["parts"]], os.path.join(OUT, iid + ".glb"))
        lista.append({"id": iid, "name": k.get("name") or iid, "kat": "Kranar", "size": [round(hi[i] - lo[i], 2) for i in range(3)],
                      "img": os.path.exists(os.path.join(OUT, "forhand", iid + ".png"))})
    order = [k for k, _ in KAT] + ["Övrigt"]
    lista.sort(key=lambda e: (order.index(e["kat"]), e["name"].lower()))
    json.dump(lista, open(os.path.join(OUT, "lista.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(len(lista), "modeller")


if __name__ == "__main__":
    main()
