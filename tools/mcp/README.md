# Claude ↔ 3D-editorn (MCP-brygga)

Låter Claude se och bygga i din öppna 3D-editor i 4D-planering: skapa lådor/prismor/cylindrar/linjer, placera biblioteksobjekt (kran, ställning, bod …), lägga ut etableringsobjekt
(stängsel, väg, ställning med breddningar …), flytta/färga/kopiera/ta bort, flyga kameran och **ta skärmdump** för att kontrollera resultatet. Allt kan ångras (Ctrl+Z eller verktyget `undo`).

## Snabbstart på Windows – utan administratör (jobbdator)
Kör `tools/mcp/installera-windows-utan-admin.cmd` (Download raw file → dubbelklicka). Den hämtar en portabel Node och bryggan till `%USERPROFILE%\4D-brygga` utan att installera något, och skriver ut raden att klistra in i Claude Desktop.

## Snabbstart på Windows (nästan allt i kommandofönstret, kräver att winget får installera)
1. Ladda ner filen `tools/mcp/installera-windows.cmd` (på GitHub: öppna filen → **Download raw file**) och dubbelklicka på den. Den installerar Node, Git och Claude Code vid behov (via `winget`), hämtar 4D-planering till `%USERPROFILE%\4D-planering` och lägger till bryggan i Claude Code. Står det att du ska öppna ett nytt fönster: gör det och kör filen igen.
2. Öppna ett kommandofönster och skriv `claude`.
3. Öppna 3D-vyn i Chrome/Edge och klicka **🔌 Claude** nere till vänster. Skriv sedan till Claude: *Kör status och ta en skärmdump.*

## Installera (en gång)
1. Node 18 eller nyare på datorn. Inga paket behöver installeras.
2. Lägg bryggan i Claude:
   - **Claude Code:** `claude mcp add 4d-planering -- node /sökväg/till/4D-planering/tools/mcp/4d-bridge.mjs`
   - **Claude Desktop:** i `claude_desktop_config.json` under `mcpServers`:
     ```json
     "4d-planering": { "command": "node", "args": ["/sökväg/till/4D-planering/tools/mcp/4d-bridge.mjs"] }
     ```
     Starta om Claude Desktop.

## Använda
1. Öppna lägesplanen och 3D-vyn (Chrome/Edge).
2. Klicka på **🔌 Claude** nere till vänster i 3D-vyn (blir grön: "Claude kopplad"). Valet minns till nästa gång. Adressen kan också få `?bridge=8787`.
3. Skriv till Claude, t.ex. *"Börja med status och en skärmdump. Lägg en 12 m hög ställning längs fasaden mellan punkterna …, med en plattform vid trapphuset."*

## Avancerad modellering och rendering
- **Modellera:** `push_pull` (som SketchUp: dra en yta till en kropp eller ändra höjden), `offset_outline`, `transform_object` (flytta, vrid, skala, spegla), `array_copy` (serie), `create_wall` (öppen eller sluten med rum), `create_gable_roof`, `create_stairs`, `measure`.
- **Se:** `screenshot` (snabb bild av vyn), `set_view_mode` (skuggad, tråd, X-Ray, realistisk) och `set_sun` (riktning och höjd för skuggor).
- **Rendera:** `render_image` ritar en riktig stillbild med motorn i `docs/lagesplan-3drender.js`: många delbilder läggs ihop (kantutjämning, mjuka skuggor från solens skiva, ambient occlusion från himlen, skärpedjup via linsprovtagning, bloom). Färgerna räknas i linjärt ljus (sRGB in och ut), himlen är fysikalisk (Rayleigh/Mie, soldisk, moln, `lagesplan-3drsky.js`) och ger även miljöbelysning. Skuggkartan är 4096 px och läggs över det kameran ser. Kvalitet `fast`/`good`/`best` (12/48/160 delbilder). Stora bilder (8K) delas i rutor; `panorama` ger en 360°-bild (2:1) från kamerans plats. Samma motor finns i knappen **🎬 Rendera** nere till vänster i 3D-vyn (Bild, Material, Mark, Miljö, Film). Vyn ändras inte av en rendering.

## Renderingsmaterial, mark och miljö (frikopplat från editorn)
Renderingsläget har ett eget utseende som **inte** påverkar 3D-editorns material, färger eller texturer – motorn byter material bara medan bilden ritas och sätter tillbaka allt. Det sparas i projektet (`plan.render`).
- **Material:** ca 50 PBR-material (mark, betong, murverk, trä, metall, glas & vatten, puts/färg/tak) med färg, relief, råhet, metall och genomskinlighet i verklig storlek. Ytan läggs på från alla håll (triplanar), så det fungerar på ritade objekt, biblioteksobjekt och IFC-delar.
- **Så lägger du på (🎬 Rendera → Material):** välj mål (markerade objekt, en IFC-klass som alla väggar, eller alla med samma färg), klicka på ett material, justera skala/vridning/tona. Objekt går före IFC-klass, som går före färg.
- **Mark:** grundmaterial för hela marken (ersätter planens bild i renderingen och tar emot skuggor) plus markytor och vägar. Rita en yta eller linje i editorn, markera den och klicka "Markyta av markerad yta" / "Väg av markerad linje" – ritobjektet göms i bilden.
- **Miljö:** tid på dygnet (morgon … kväll), sol, moln (mjukare, svagare sol och gråare himmel), dis och exponering.
- **Förhandsvisning:** uppdateras automatiskt efter varje ändring (4 delbilder, lågupplöst).
- **MCP:** `list_render_materials`, `get_render_setup`, `set_render_material`, `remove_render_material`, `set_ground_material`, `add_ground_area`, `remove_ground_area`, `set_render_environment` (tid, sol, moln, dis, regn, snö, blött underlag), `get_render_effects` / `set_render_effects` / `add_render_effect` / `remove_render_effect` (djup i berg, ljusstrålar, speglande vatten, växter, damm/dimma/gnistor, lampor), `set_ground_area_effects` (skog på en markyta, ström i vatten), `define_render_material` / `delete_render_material` (egna material med egna bilder: färgbild, normalkarta, råhetskarta). `animate_object` nyckelsätter objekt och maskiner (`mach:crane`, `mach:excavator`, `mach:truck`, `mach:loader`, `mach:human` via `place_library`) på filmens tidslinje: körning, vridning, synlighet och arbete. `render_film_start` / `render_film_status` / `render_film_stop` renderar filmen bild för bild med samma motor (WebM eller JPEG-ZIP, körs i bakgrunden). `render_image` använder lagret automatiskt (`use_render_materials: false` stänger av det).

## Säkerhet
- Bryggan lyssnar bara på `127.0.0.1` (din dator) och svarar bara webbplatser i `FOURD_ORIGINS` (standard: GitHub Pages och localhost). Ändra port med `FOURD_PORT`.
- Sidan *hämtar* uppdrag; bryggan kan inte starta något i sidan själv. Koppla från med ett klick på 🔌.
- `eval_js` (fri JavaScript) kräver att du godkänner varje körning i webbläsaren.
- Geometri och punktmoln skickas inte till Claude – bara objektlistor, mått, skärmdumpar och det du ber om.

## Verktyg
`tools.json` listar alla (status, screenshot, render_image, list_objects, get_object, list_library, list_site_items, create_box/prism/cylinder/polyline, create_wall/gable_roof/stairs, place_library, add_site_item, update_site_item,
delete_site_item, update_object, transform_object, push_pull, offset_outline, array_copy, duplicate_object, delete_objects, select, fly_to, set_camera, set_view_mode, set_sun, measure, undo, redo, eval_js). Koordinater är projektets (meter); `status` visar origo och kamera.
Nya verktyg läggs till i `docs/lagesplan-l3api.js` (`l3api.methods.<namn>`) och beskrivs i `tools.json` – testet `test/test_lagesplan_l3api.js` kontrollerar att de hänger ihop.

## Starta med en knapp (Windows)

Bryggan körs av Claude Code och startar av sig själv när du startar Claude Code (`claude`). Den behöver alltså inte startas för hand.
Vill du ha en ikon att dubbelklicka på, hämta `starta-claude.cmd` till skrivbordet (kör i ett vanligt cmd-fönster):

    curl -L -o "%USERPROFILE%\Desktop\Starta Claude.cmd" https://raw.githubusercontent.com/vfalk-NCC/4D-planering/main/tools/mcp/starta-claude.cmd

Dubbelklicka på **Starta Claude** → Claude Code startar i ett fönster, bryggan startar med det. Öppna sedan 3D-vyn och klicka **Claude** nere till vänster.
Vill du att 3D-editorn öppnas samtidigt: lägg dess adress (en rad) i `%USERPROFILE%\4D-brygga\editor-url.txt`.

