/* Lägger maskinerna och etableringen ur Victors "Mitt 3D-bibliotek" som inbyggda objekt i 3D-editorn (docs/maskiner).
   Kör: node tools/maskiner_bibliotek.js <fil.nsv3d.json>   (filen sparas från 3D-biblioteket med "Spara som fil", detaljnivå Lätt)
   Kranarna (även kranbilen) tas av tools/kranar_bibliotek.js. Samma id ersätts, övriga i listan behålls. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const DOCS = path.join(__dirname, '..', 'docs'), UT = path.join(DOCS, 'maskiner'), LF = path.join(UT, 'maskiner-lista.js');
const GRUPP = {
  'Betongpump': 'Maskiner', 'Pål- och borrigg': 'Maskiner', 'Teleskoplastare': 'Maskiner', 'Bomlift': 'Maskiner', 'Saxlift': 'Maskiner', 'Dumper': 'Maskiner', 'Lastbil': 'Maskiner', 'Hjullastare': 'Maskiner', 'Grävmaskin': 'Maskiner', 'Betongbil': 'Maskiner',
  'Klätterform': 'Etablering', 'Bygghiss': 'Etablering', 'Trapptorn': 'Etablering', 'Lastzon': 'Etablering', 'Avlastningsbrygga': 'Etablering', 'Bodetablering': 'Etablering', 'Väderskydd': 'Etablering', 'Belysningsmast': 'Etablering', 'Upplag': 'Etablering', 'Byggarbetare': 'Etablering', 'Stängsel med grind': 'Säkerhet',
};
const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(DOCS, 'place-rigg.js'), 'utf8') + ';this.startDelar = placeRiggStartDelar', ctx);
fs.mkdirSync(UT, { recursive: true });
let lista = []; if (fs.existsSync(LF)) { const t = fs.readFileSync(LF, 'utf8'); lista = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1)); }
for (const m of JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).modeller) {
  const grupp = GRUPP[m.namn]; if (!grupp) continue;
  const slug = m.namn.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-'), rig = m.mesh.rig, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  delete rig.start;
  ctx.startDelar(m.mesh).forEach(q => q.p.forEach((v, k) => { const j = k % 3; mn[j] = Math.min(mn[j], v / 1000); mx[j] = Math.max(mx[j], v / 1000); }));
  const tris = m.mesh.parts.reduce((s, q) => s + q.i.length / 3, 0), json = JSON.stringify(m.mesh), r3 = v => Math.round(v * 1000) / 1000;
  fs.writeFileSync(path.join(UT, slug + '.json'), json);
  lista = lista.filter(k => k.id !== 'maskin-' + slug);
  lista.push({ id: 'maskin-' + slug, file: `maskiner/${slug}.json`, name: `${m.namn} · ställbar`, grupp, title: `Ställbar: ${rig.leder.filter(l => !l.folj && !l.dold).map(l => (l.namn || l.id).toLowerCase()).join(', ')}`, bbox: { min: mn.map(r3), max: mx.map(r3) }, tris, size: json.length });
  console.log(`${slug}: ${grupp}, ${tris} trianglar, ${json.length >> 10} kB`);
}
const ord = Object.keys(GRUPP); lista.sort((a, b) => ord.indexOf(a.name.split(' · ')[0]) - ord.indexOf(b.name.split(' · ')[0]));
fs.writeFileSync(LF, '/* Skapas av tools/maskiner_bibliotek.js – ändra inte för hand. */\nconst PLACE_MASKINER_DATA = ' + JSON.stringify(lista).replace(/\},\{"id"/g, '},\n{"id"') + ';\n');
