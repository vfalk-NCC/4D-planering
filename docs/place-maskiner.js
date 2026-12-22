/* Maskiner och etablering i 3D-biblioteket (Victor 2026-12-22: "Bygg alla maskiner du föreslog som också dom är parametriska förstås").
   – Betongpump, borrigg, teleskoplastare, liftar, dumper, bygghiss, trapptorn, lastzon … är inbyggda modeller i mapparna Maskiner,
     Etablering och Säkerhet, i alla projekt. Alla ställs i rutan "Rörliga delar" (place-rigg.js, lagesplan-3drigg.js).
   – Geometrin ligger som statiska filer i docs/maskiner/, listan i docs/maskiner/maskiner-lista.js. Båda skrivs av
     tools/maskiner_bibliotek.js ur Victors artefakt "Mitt 3D-bibliotek", där modellerna byggs.
   – En placerad maskin är en vanlig modell ("model:maskin-…"): flytt, vridning, 4D och IFC-export fungerar som för egna modeller.
     Geometrin hämtas som för kranarna (placeKranMesh). */
const PLACE_MASKINER = (typeof PLACE_MASKINER_DATA !== "undefined" ? PLACE_MASKINER_DATA : []).map(m => ({
  ...m, kind: "mesh", builtin: true, maskin: true, source: "Mitt 3D-bibliotek", scale: 1, author: "", license: "",
}));
const placeMaskinById = new Map(PLACE_MASKINER.map(m => [m.id, m]));
const placeMaskinOf = type => (String(type || "").startsWith("model:") ? placeMaskinById.get(String(type).slice(6)) || null : null);
