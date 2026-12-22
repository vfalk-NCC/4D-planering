/* Lägger kranarna ur Victors "Mitt 3D-bibliotek" bland de inbyggda kranarna (docs/kranar, mappen Kranar i 3D-editorn).
   Kör: node tools/kranar_bibliotek.js <fil.nsv3d.json>   (filen sparas från 3D-biblioteket med "Spara som fil", utan markering = alla modeller)
   Bara modeller med krok och spets tas med. Samma id ersätts, övriga kranar i listan behålls. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const DOCS = path.join(__dirname, '..', 'docs'), LF = path.join(DOCS, 'kranar', 'kranar-lista.js');
const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(DOCS, 'place-rigg.js'), 'utf8') + ';this.riggBerakna = riggBerakna', ctx);
const t = fs.readFileSync(LF, 'utf8'); let lista = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1));
const sv = v => String(Math.round(v * 10) / 10).replace('.', ',');
for (const m of JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).modeller.filter(x => x.grupp === 'Kranar')) {
  const slug = 'bibliotek-' + m.namn.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-'), rig = m.mesh.rig, L = ctx.riggBerakna(rig, {});
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; let tris = 0;
  m.mesh.parts.forEach(q => { tris += q.i.length / 3; q.p.forEach((v, k) => { const j = k % 3; mn[j] = Math.min(mn[j], v / 1000); mx[j] = Math.max(mx[j], v / 1000); }); });
  const s = L.punkt('spets'), R = Math.round(Math.hypot(s[0], s[1]) / 10) / 100, led = id => rig.leder.find(l => l.id === id), info = [];
  if (led('bom')) info.push(['Bomvinkel', `${sv(led('bom').v0)}°`]);
  if (led('tele')) info.push(['Bomlängd', `${sv(led('tele').v0)} m`]);
  if (led('jibb')) info.push(['Jibbvinkel', `${sv(led('jibb').v0)}°`]);
  info.push(['Radie', `${sv(R)} m`], ['Spetshöjd', `${sv(s[2] / 1000)} m`]);
  const json = JSON.stringify(m.mesh); fs.writeFileSync(path.join(DOCS, 'kranar', slug + '.json'), json);
  lista = lista.filter(k => k.id !== 'kran-' + slug);
  lista.push({ id: 'kran-' + slug, file: `kranar/${slug}.json`, family: m.namn, state: 'Ställbar', name: `${m.namn} · ställbar`, ifc: '', src: 'Mitt 3D-bibliotek', title: m.namn, R, bbox: { min: mn, max: mx }, tris, size: json.length, info, rig: 1 });
  console.log(`${slug}: R ${R} m, ${tris} trianglar, ${json.length >> 10} kB`);
}
lista.sort((a, b) => (a.src ? 0 : 1) - (b.src ? 0 : 1) || a.family.localeCompare(b.family, 'sv') || /Montage/.test(a.state) - /Montage/.test(b.state) || (a.R || 0) - (b.R || 0));
fs.writeFileSync(LF, t.slice(0, t.indexOf('[')) + JSON.stringify(lista).replace(/\},\{"id"/g, '},\n{"id"') + ';\n');
