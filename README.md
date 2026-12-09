# 4D-planering – insticksprogram för Trimble Connect

Ett insticksprogram (Extension) för visuell produktionsplanering i
Trimble Connect 3D-visaren. Byggt på **Trimble Connect Workspace API**
(https://developer.trimble.com/docs/connect/workspace-api/).

## Snabbguide – alla funktioner

Samma översikt finns överst i appen (📚 *Guide – alla funktioner*) och i en längre guide (`docs/guide.html`, knappen **?** i sidhuvudet). Detaljer finns i avsnitten längre ner.

| Område | Funktioner |
| --- | --- |
| **Planera** | Koppla markerade objekt till område, aktivitet, entreprenör, status och datum; gruppera/sortera listan; Välj alla i grupp; Visa namn i 3D; hitta objekt via koordinat; ångra/gör om |
| **Tidslinje** | Datum + slider + ▶ färgar modellen i TC (planerad, pågående, försenad, klar); färger, opacitet och hastighet; eget intervall |
| **Import & export** | Excel-import/export, 4-veckorsplanering (Excel), **Powerproject** (`.pp`/`.ppb` med områdesträd, delar kan tas bort), säkerhetskopior |
| **Avancerat per aktivitet** | **Temporär**, **Rivning**, **Egen färg efter slut** (färg + opacitet), resurser |
| **Lägesplan 2D** | PDF-ritning med zoner, kalibrering mot 3D, status/framdrift per zon, datum, DXF, foton, etablering, noteringar, dagsplanering, A1/A3-utskrift |
| **Lägesplan 3D (editorn)** | Byggnaden från TC, etablering/3D-bibliotek, markera/mät/snitt/flytta IFC, Lager, punktmoln, foton, kommentarer, grupper, film, bubblor, HTML-export |
| **Stödmur, pålar & spont** | Verktyg för stödmur, betongmur, stålrörspålar med mellanspont och kopplingslås (även lutande), spont/slitsmur m.fl. Pållista i redigerbar tabell (Littera, Påltyp, X, Y, Lutning, ÖK, Pållängd), inklistring av pållista, bock per mellanspont, justerbart fönster. Detaljval per påltyp/mur: dränering, bärlager, räcke, stämp. Placerade murar/pålar och byggvägar kan redigeras igen (✎). Flyttverktyget roterar inte vyn. |
| **Byggdelar (egen modul)** | Separat verktyg från Stödmur: 10 trä-/finishtyper, minns fält per typ, finns även i biblioteket. Regelvägg, takstolar, trä-bjälklag och skivplacering byggs som egna typer/moduler. |
| **3D-text** | Text på linje (centrerad hoppar till linjens mitt), flytt med gizmo, snabb färguppdatering, ✕ städar bort texten helt. |
| **Mät → Lutning** | Mäter lutning i grader, procent och förhållande (1:n) mellan två punkter. |
| **Punktmoln** | Redigera/ta bort punkter (även LOD-moln), bortklippta delar som namngivna lager (visa/dölj, döp om, exportera), export av utklippet eller hela molnet direkt som LAZ/LAS. Uppdelning efter WBS-zoner ger LAZ-filer i en ZIP. ✂ Dela jämnt i bitar: streck visas i 3D, välj antal bitar (−/＋/Jämnt), ＋ delar en bit på mitten, ✕ tar bort ett streck, avstånd kan skrivas in; en LAZ-fil per bit. Snitten kan vridas fritt (vinkel, ±1/±15°, Väst→Öst, Syd→Nord eller längs ritningens rutnät) och klippas åt båda hållen samtidigt så att molnet delas i rutor. Klick på ett punktmoln i 3D markerar det (ram, sidopanel med verktyg). Bortklippta lager tänds/släcks utan att molnet laddas om, och har papperskorg. Rutstorlek ner till 0,1 m i mesh – stora meshar delas automatiskt i flera modeller (ZIP med en DXF eller IFC per modell), eller välj en zon under Område. Visa-menyn är en samlad dropdown med sök och sektioner, och en snabbknapp för ritningen (PDF) sitter bredvid koordinaterna. Alla punktmolnsverktyg (zooma, exportera LAZ, dela upp efter zoner, dela i bitar/rutor, skapa mesh) finns också på de bortklippta lagren (⋯ på lagret), och lagren kan fällas ihop under huvudmolnet (▾/▸). ▲ Skapa mesh: triangulera molnet till en mesh – TIN (Delaunay) eller regelbundet rutnät, höjd per ruta (medel/lägst/högst), största kantlängd, spikfilter (tar bort punkter som sticker iväg), live-förhandsvisning i 3D som uppdateras direkt när du ändrar valen (med dölj moln och nät), färg enligt samma val som punktmolnet (skanningens färger, intensitet, höjd, enfärgad, skillnad); resultat som DXF (3DFACE med färg), IFC (en färgad yta per färg i en palett, 128 som standard). Platta ut områden: markera maskiner och skräp i 3D (rita område eller cirkel) så ersätts punkterna med en yta på medelhöjden runt eller en yta som följer kanten. Områdena har handtag: ＋ lägger till hörn, hörn dras och cirklar har mitt- och radiehandtag. Höjdskala för mesh: egen nivå från/till och steg (t.ex. 400–430 m), egna färgband, höjdlinjer, yta per nivåband (CSV) samt ett lager/objekt per band i DXF och IFC eller ritat objekt. LAZ-exporterna behåller alltid molnets upplösning. |
| **Scenarier (tidplansjämförelse)** | Från början tomma och olänkade scenarier (t.ex. kontraktstidplan, nuvarande, före omplanering): koppla modellobjekt till egna aktiviteter, valfritt koppla mot Powerproject-tidplanen, visa status vid valt datum, jämför och exportera rapport (PDF/bild). Öppnas under Vyer → Scenarier. |
| **Övrigt i editorn** | Förhandsobjekt (pålar, byggvägar, text) kan snappas och orbitas redan i redigeringsläget; extra bekräftelse vid papperskorg för modeller och punktmoln; ”Armera”-genväg på betongobjekt. |
| **Gantt i 3D** | Tavla/Staplar/Lista, 3D-lägen Alla · Kopplade · Okopplade · ⏱ Tid, dragstreck, pulsera/markera pågående, Ctrl-markering, redigering, Powerproject-export |
| **Samspel** | 4D-dashboardens Gantt har företräde i TC:s 3D-vy mot 4D-planering |
| **Tekla** | Reglaget **Tekla** i tidslinjen färgar också objekten som Tekla-verktyget (NSV Tidplan › ⋯ › 4D-data › Skicka) kopplat, från `tekla_items.json`. Bara läsning, egna kopplingar går före. |

## Vad det gör

- Du markerar objekt i modellen och kopplar dem till område, aktivitet,
  entreprenör, status samt start-/slutdatum.
- En tidslinje (datumväljare + slider + "spela upp") visar hur projektet
  byggs upp: objekt som inte påbörjats, pågående objekt och färdigställda
  objekt får var sin färg (valbara i inställningarna).
- Filtrering på område/aktivitet/entreprenör/status samt "kommande veckor"
  ger en snabb lägesbild i modellen (isolerar matchande objekt).
- Excel-import: en fil med kolumnerna `ObjektID, Namn, Område, Aktivitet,
  Entreprenör, Status, Startdatum, Slutdatum` (samt valfria `Verklig
  start`, `Verkligt avslut` och `Uppskattade timmar`) läses in och
  skriver/uppdaterar planeringen. Data sparas i en databas (inte i
  webbläsaren) så att den finns kvar mellan sessioner och delas mellan
  alla i projektet.
- **Excel-export**: knappen "Exportera till Excel" i samma panel skriver ut
  en `.xlsx`-fil med samma kolumner som importen (`ObjektID, Namn,
  Område, Aktivitet, Entreprenör, Status, Startdatum, Slutdatum, Verklig
  start, Verkligt avslut, Uppskattade timmar`), så filen går att redigera
  och importera tillbaka rakt av. Exporten respekterar det som just nu
  visas i "Planerade objekt" – dvs. sökningen och ev. "Dölj
  klarmarkerade" – men inte grupperingen, som bara organiserar listan.
  Filen namnges `4D-planering-ÅÅÅÅ-MM-DD.xlsx`.
- **4-veckorsplanering (Excel)**: en andra, egen import längre ner i samma
  panel, för att synka in en redan befintlig, detaljerad Excel-planering
  (en flik per WBS-område, rubriker, elementkoder med faser) rakt av –
  utan att den behöver skrivas om till den enkla ObjektID-tabellen ovan
  först. Se eget avsnitt nedan.
- **Hitta objekt via koordinat**: markera en grupp kandidatobjekt i 3D-vyn
  (t.ex. alla fundament på en yta) och ange en X/Y-koordinat (i meter) – 
  extensionen hittar och markerar det objekt i markeringen som ligger
  närmast, i stället för att behöva klicka blint eller leta i Organizer-
  tabellen.
- **Gruppering och sortering av objektlistan**: listan "Planerade objekt"
  kan grupperas på område, aktivitet, entreprenör eller status, med eller
  utan alfabetisk sortering inom varje grupp. Varje grupp går att minimera
  (klicka på pilen eller rubriken) för att få bättre överblick i långa
  listor, och knappen "Välj alla" i gruppens rubrikrad markerar samtliga
  objekt i gruppen i 3D-vyn med ett klick.
- **Genomskinlighet per tidslinjefärg**: varje tidslinjefärg (ej påbörjad /
  pågående / färdigställd) har ett eget opacitetsreglage i inställningarna,
  så att t.ex. ej påbörjade objekt kan tonas ner utan att döljas helt.
- **Justerbar uppspelningshastighet**: hur många sekunder realtid varje
  simulerad dag ska visas när man trycker på "spela upp" (▶) på
  tidslinjen går att ställa in i inställningarna.
- **Visa markerade objekts namn och datum som 3D-etiketter**: knappen "Visa
  namn i 3D" i objektlistan ritar ut namn samt planerat start-/slutdatum
  (t.ex. "K16" och "260101 - 260105" på en egen rad, i det korta
  formatet ÅÅMMDD för att inte bli för mycket text) som textetiketter i
  3D-vyn – men bara för de rader som just då är markerade i "Planerade
  objekt" (samma Ctrl/Cmd- och Shift-markering som används för "Radera
  markerade"), inte alla kopplade objekt. Knappen är inaktiv tills minst en
  rad är markerad. "Rensa etiketter" tar bort dem igen. (Etiketterna
  använder Trimble Connects inbyggda textmarkup-funktion, som har fast
  utseende – font och bakgrundsfärg går inte att anpassa.)
- **Ihopfällbara paneler**: klicka på en panelrubrik (t.ex. "Koppla
  markering", "Tidslinje", "Filter") för att minimera den och få mer
  utrymme i sidopanelen. Vilka paneler som är minimerade sparas lokalt i
  webbläsaren och finns kvar nästa gång du öppnar extensionen.
- **Radera en koppling**: soptunneknappen (🗑️) på varje rad i "Planerade
  objekt" tar bort planeringskopplingen för det objektet, efter en
  bekräftelsefråga ("Är du säker på att du vill radera kopplingen?").
  Själva 3D-objektet i modellen påverkas inte – bara planeringsdatan i
  databasen.
- **Markera flera objekt samtidigt i listan**: håll in Ctrl (⌘ på Mac) och
  klicka på flera rader i "Planerade objekt" för att lägga till/ta bort dem
  ur markeringen, eller håll in Shift och klicka för att markera hela
  intervallet mellan senast klickade rad och den nya (som i Utforskaren) –
  samma objekt markeras då automatiskt även i 3D-vyn, så att t.ex. 8 objekt
  kan väljas på en gång utan att behöva klicka blint i modellen. Ett
  vanligt klick (utan Ctrl/Shift) ersätter markeringen med bara den raden.
- **Radera flera kopplingar på en gång**: knappen "Radera markerade" under
  listan tar bort planeringskopplingen för alla markerade rader i ett svep,
  efter en bekräftelsefråga. Precis som vid enskild radering påverkas bara
  planeringsdatan – 3D-objekten i modellen ligger kvar. Stora markeringar
  (t.ex. tusentals objekt) delas automatiskt upp i flera mindre
  databasanrop i bakgrunden, så det finns ingen praktisk gräns för hur
  många man kan radera på en gång.
- **Ändra höjden på objektlistan**: dra i det lilla handtaget längst ner i
  högra hörnet av listan "Planerade objekt" för att göra den högre eller
  lägre, så att fler (eller färre) rader syns samtidigt.
- **Status "Ej planerad"**: ett extra statusalternativ (utöver Planerad,
  Pågående, Försenad, Klar, Pausad) för objekt som är kopplade men ännu
  inte har någon verklig plan – går att välja i formuläret, filtrera på
  och skriva i Excel-importen.
- **Framdriftsprocent**: varje objekt har ett eget reglage (0–100 %) i
  "Koppla markering"/redigeringsformuläret för att ange hur långt kommet
  det är. Procenten visas i objektlistan tillsammans med en liten
  förloppsstapel under varje rad.
- **Planerat start-/slutdatum i listan**: "Planerade objekt" visar nu
  datumintervallet (t.ex. "2026-02-01 → 2026-02-10") direkt i listan, inte
  bara i redigeringsformuläret.
- **Kommentarer på objekt**: 💬-knappen på varje rad öppnar en
  kommentarstråd för det objektet – ungefär som cellkommentarer i Excel.
  Varje kommentar loggas med namn och datum/tid, och går att svara på
  (svaren visas indragna under sin kommentar). Namnet du senast skrev in
  sparas lokalt och förifylls nästa gång. Så fort ett objekt har minst en
  kommentar syns en liten siffra ovanpå 💬-knappen på dess rad (antal
  kommentarer, inkl. svar), så att man ser vilka objekt som diskuterats utan
  att behöva öppna varje kommentarstråd.
- **Lösenordsgrind**: extensionen visar "Du har ej åtkomst" tills rätt
  lösenord anges (se avsnittet nedan). Enbart en enkel klientsidesspärr,
  inte riktig säkerhet.
- **Dölj klarmarkerade objekt**: kryssrutan "Dölj klarmarkerade" ovanför
  listan filtrerar bort alla objekt med status "Klar", oavsett om listan
  samtidigt är grupperad (område/aktivitet/entreprenör/status) eller
  sorterad – de två går att kombinera fritt.
- **Endast idag**: kryssrutan "Endast idag" ovanför listan visar bara
  objekt som pågår just idag (dagens datum ligger mellan start- och
  slutdatum, eller startdatum har passerat utan att slutdatum är satt) –
  bra snabböverblick t.ex. inför ett morgonmöte. Går att kombinera fritt
  med "Dölj klarmarkerade"/"Visa endast klarmarkerade".
- **Redigera markerade**: knappen "✏️ Redigera markerade" under listan
  ändrar status, entreprenör, område och/eller aktivitet på alla markerade
  rader i ett svep (lämna ett fält tomt för att inte ändra det), och kan
  även förskjuta start-/slutdatum ett valfritt antal dagar framåt eller
  bakåt – t.ex. för att flytta hela nästa veckas objekt en vecka framåt.
- **Automatisk status "Klar" vid ifyllt verkligt avslut**: fyller man i
  "Verkligt avslut" för hand i "Koppla markering" sätts statusen
  automatiskt till "Klar" (om den inte redan är det) – speglar den
  omvända auto-ifyllningen (Klar → dagens datum i Verkligt avslut).
- **Underaktiviteter i "Koppla markering"**: knappen "+ Lägg till
  delaktivitet" låter dig lägga till flera aktivitet+datum-rader (t.ex.
  Formning, Gjutning) för samma koppling. Så länge minst en rad finns
  räknas Aktivitet (ihopslagna namn), Startdatum (tidigaste) och
  Slutdatum (senaste) automatiskt fram och går inte att skriva för hand –
  ta bort alla delaktivitetsrader igen för att skriva dem manuellt som
  förut. Delaktiviteterna sparas som egna poster (i
  `plan_item_activities.json`, en fil per projekt) och laddas tillbaka in
  automatiskt nästa gång du öppnar samma objekt för redigering.
- **Collapsa alla**: knappen (⊟/⊞) längst till höger i headern minimerar
  eller expanderar samtliga block i ett klick – samma knapp och beteende
  som i 4D-dashboard. Går även fortsatt att fälla in/ut varje block för
  sig genom att klicka på dess rubrik.
- **Verklig start**: ett nytt, valfritt fält bredvid "Verkligt avslut" i
  "Koppla markering". Tillsammans utgör de en hopfälld "extra"-sektion
  ("+ Verklig start/avslut (valfritt)") som fälls ut automatiskt om
  objektet redan har någon av datumen ifyllda, annars börjar den hopfälld
  så formuläret känns kompakt i vanliga fallet. Varje fält har en egen
  nollställ-knapp (✕) bredvid datumväljaren. Fyller man i båda blir
  cykeltidsanalysen i 4D-dashboard betydligt mer träffsäker – se dess
  README för hur det används.
- **Anpassat intervall på tidslinjens slider**: under Tidslinje-panelen
  finns "Anpassat intervall på slidern" (hopfällt som standard) där du
  kan ange ett eget Från-/Till-datum för slidern, t.ex. bara ett kvartal
  – annars täcker den automatiskt hela det inplanerade intervallet (minst
  2025-01-01–2030-12-31). "Återställ (automatiskt)" ger tillbaka det
  breda auto-intervallet. Valet sparas lokalt i webbläsaren.
- **Uppskattade timmar**: ett nytt, valfritt fält i "Koppla markering" för
  hur lång tid hela objektet beräknas ta. Fylls i för hand, eller – om du
  använder underaktiviteter – summeras automatiskt från delaktiviteternas
  egna timmar-fält och låses (samma mönster som Aktivitet/Start/Slut).
  Driver panelen "Resurstimmar (planerat)" i 4D-dashboard, se dess README.
- **Beroenden** (Victors förfrågan 2026-09-21): i "Koppla markering" finns
  nu ett fält "Beroenden" – sök upp och klicka ett eller flera andra
  sparade objekt som måste vara klarmarkerade innan det här kan starta
  (t.ex. "Gjutning Pelare B" beror på "Formning Pelare A"), valda
  beroenden visas som borttagningsbara chips. Ett objekt kan inte väljas
  som beroende åt sig själv eller åt något som (direkt eller indirekt)
  redan beror på det – cykelskyddet filtrerar bort sådana förslag redan i
  sökrutan. Objektlistan visar direkt "⛔ Väntar på: ..." när ett beroende
  inte är klarmarkerat. Att radera ett objekt städar automatiskt bort det
  ur andra objekts beroendelistor. Sparas som `depends_on` (en array av
  id:n) på objektet – 4D-dashboard visar konsekvenserna (risk-flagga,
  beroendekedja, "vad blockerar det här") i sitt Gantt-schema, se dess
  README.
- **Synliga block**: i inställningarna (kugghjulet) kan du bocka ur vilka
  block ("Koppla markering", "Planerade objekt", "Tidslinje", "Filter",
  "Excel import/export", "Hitta objekt via koordinat") som ska visas.
  Ett urbockat block försvinner direkt – valet sparas lokalt i
  webbläsaren. Till skillnad från 4D-dashboard finns ingen separat
  export per block här (all data exporteras alltid i samma Excel-fil),
  så det här styr bara vad som visas i sidopanelen.

- **🗺️ Lägesplan**: knappen i headern öppnar en egen sida
  (`lagesplan.html`) där en PDF-plan, t.ex. en planritning med PM-zoner,
  färgas efter framdriften. Samma fasberäkning och statusfärger som i
  3D-modellen används.
  - **Ny plan från PDF**: PDF:en sparas i
    `projects/<id>/status_plans/<planId>.pdf`. Planerna och zonerna sparas
    i `status_plans.json`, så alla i projektet ser samma lägesplan.
  - **🔍 Hitta zoner i PDF:en**: letar upp färgade rutor och polygoner,
    både som markeringar (annotations, t.ex. Bluebeam) och som färgade
    ytor i själva ritningen, och kopplar dem till kodtexten i eller intill
    rutan. Koden matchar kodmönstret, som standard `PM\s*\d+\s*[A-Z]?`.
    Zoner kan också ritas för hand med **▭ Rita zon**.
  - **📐 Kalibrera mot 3D**: klicka två punkter i PDF:en (t.ex.
    rutnätskryss) och samma två punkter i 3D-modellen. **📍 Hämta
    positioner** läser sedan objektens läge (bounding box) från de modeller
    som är öppna i Trimble Connect och sparar det i
    `plan_item_positions.json`. Varje objekt kopplas till den zon dess
    mittpunkt ligger i på ritningen, så PM-koderna behöver inte finnas i
    planeringen. Nivå (Z från–till, meter) begränsar vilka våningar som
    räknas, och **🎯 Markera i 3D** markerar en zons objekt i modellen.
    Lägesplanen är en egen flik som pratar med 4D-planering via
    `postMessage`: token och inställningar hämtas därifrån, eftersom
    webbläsaren inte delar extensionens localStorage med en vanlig flik.
    Låt därför 4D-planering vara öppen i Trimble Connect.
  - **Koppling via kod**: automatiskt kopplas en zon också till de planerade objekt där
    koden finns i område, aktivitet, namn eller entreprenör. "PM010" och
    "PM10" räknas som samma kod. Klicka på en zon om du vill koppla den
    till ett valfritt fält och värde i stället, t.ex. Område = "Zon Nord".
  - **Status och framdrift**: zonens färg är *försenad* om något kopplat
    objekt är försenat, *klar* om allt är klart och *pågående* om något
    har påbörjats. Procenten är framdriften viktad på uppskattade timmar.
  - **Datum**: datum och slider visar läget vid valfri tidpunkt.
  - **📷 Spara som bild**: exporterar en PNG med datum och förklaring.

## Lägesplan 2D – så använder du den

Öppna med kartikonen i sidhuvudet (lägesplanen är en egen flik som pratar med 4D-planering – låt 4D-planering vara öppen i TC).
1. **Ny plan från PDF**: ladda upp ritningen. Zoner hittas automatiskt (🔍 *Hitta zoner*, färgade rutor/annotations med kodtext som PM 10) eller ritas för hand (▭ *Rita zon*).
2. **Kalibrera mot 3D** (📐): klicka två punkter i PDF:en och samma två i modellen, sedan 📍 *Hämta positioner*. Då kopplas objekt till zoner efter läge. *Nivå* (Z från–till) begränsar våningar. 🎯 *Markera i 3D* markerar zonens objekt.
3. **Status per zon**: *försenad* om något objekt är försenat, *klar* om allt är klart, annars *pågående*. Procenten är viktad på uppskattade timmar. Datum och slider visar läget vid valfri tidpunkt.
4. **Lager**: DXF-underlag (skarpa linjer, kan redigeras), ortofoto, foton (med datum/zon-filter), etablering, noteringar och andra PDF:er – tänds/släcks per lager.
5. **Dagsplanering**: lag, leveranser och lyft per dag, krockkontroll, väder och dagblad.
6. **Utskrift**: A1/A3-ritningsblad med ritningshuvud, förklaring, QR och symboler (vektorer). *Spara som bild* ger en PNG med datum och förklaring.

## Lägesplan 3D (editorn) – så använder du den

### Nyare funktioner i 3D-editorn (sammanställning)

- **Stödmur, pålar & spont**: Verktyg för stödmur, betongmur, stålrörspålar med mellanspont och kopplingslås (även lutande), spont/slitsmur m.fl. Pållista i redigerbar tabell (Littera, Påltyp, X, Y, Lutning, ÖK, Pållängd), inklistring av pållista, bock per mellanspont, justerbart fönster. Detaljval per påltyp/mur: dränering, bärlager, räcke, stämp. Placerade murar/pålar och byggvägar kan redigeras igen (✎). Flyttverktyget roterar inte vyn.
- **Byggdelar (egen modul)**: Separat verktyg från Stödmur: 10 trä-/finishtyper, minns fält per typ, finns även i biblioteket. Regelvägg, takstolar, trä-bjälklag och skivplacering byggs som egna typer/moduler.
- **3D-text**: Text på linje (centrerad hoppar till linjens mitt), flytt med gizmo, snabb färguppdatering, ✕ städar bort texten helt.
- **Mät → Lutning**: Mäter lutning i grader, procent och förhållande (1:n) mellan två punkter.
- **Punktmoln**: Redigera/ta bort punkter (även LOD-moln), bortklippta delar som namngivna lager (visa/dölj, döp om, exportera), export av utklippet eller hela molnet direkt som LAZ/LAS. Uppdelning efter WBS-zoner ger LAZ-filer i en ZIP. ✂ Dela jämnt i bitar: streck visas i 3D, välj antal bitar (−/＋/Jämnt), ＋ delar en bit på mitten, ✕ tar bort ett streck, avstånd kan skrivas in; en LAZ-fil per bit.
- **Scenarier (tidplansjämförelse)**: Från början tomma och olänkade scenarier (t.ex. kontraktstidplan, nuvarande, före omplanering): koppla modellobjekt till egna aktiviteter, valfritt koppla mot Powerproject-tidplanen, visa status vid valt datum, jämför och exportera rapport (PDF/bild). Öppnas under Vyer → Scenarier.
- **Övrigt i editorn**: Förhandsobjekt (pålar, byggvägar, text) kan snappas och orbitas redan i redigeringsläget; extra bekräftelse vid papperskorg för modeller och punktmoln; ”Armera”-genväg på betongobjekt.


Tryck **3D** i lägesplanen. Ritningen blir mark, de planerade objekten visas i statusfärg vid valt datum och byggnaden kan läsas in från TC.
- **Byggnaden**: *Lager → Trimble Connect* (eller *Läs in modeller* i Gantt-raden) läser de IFC-modeller som är tända i TC. De cachas i webbläsaren; kopplade objekt (GUID) färgas efter status vid datumet. iPad/iPhone använder en lätt geometrikopia i datalagret.
- **Navigera**: musschema *Tekla* (vänster markerar/drar ruta, mitten panorerar, Ctrl/Skift + mitten roterar) eller *Standard*. Standardvyer, fokus på markering, **Gå runt** (WASD i ögonhöjd), snitt med dragbar sax.
- **Markera**: klick, Skift/Ctrl, ruta (vänster→höger = helt inne, höger→vänster = nuddar). Högerpanelen visar alla egenskaper (Psets/UDA), mängder, koppling till planeringen; *färg/genomskinlighet* på de markerade (bara i sessionen).
- **Verktyg**: Flytta, Vrid, Rikta, Mät (avstånd, vinkel, yta, volym, punkt, polylinje) med fästpunkter; kopiera special; handtag för längd/bredd/höjd; kollisionskontroll; kommentarer (högerklick) och mått i mappar.
- **Flytta IFC-objekt** och **spara som ny IFC** i TC – originalet skrivs aldrig över. **Grupper** av IFC-objekt (egna eller Organizer från TC) kan skrivas som UDA.
- **3D-bibliotek** (etablering, maskiner, säkerhet, egna modeller i mappar), **punktmoln** (LAS/LAZ/XYZ/PLY), **fotomarkörer** med GPS-höjd.
- **Film**: fliken *4D-planering → Film* – intervall, längd, upplösning, kameravyer på datum, ◆ Nyckel för objektanimering, grafik (datumskylt, Pågår nu, glöd, milstolpar, förloppsmätare, tidslinje). Sparas som video på datorn.
- **Info-bubblor**: HTML-kort per aktivitet vid dess objekt (namn, datum, framdrift, område, aktivitet). **Pågående: kontur** ger gul kontur på aktiva objekt.
- **HTML-export**: lägesplanen och 3D i en fil för offline-visning, valfritt med tidslinje.
- **Skydd**: allt som sparas visar först en ruta med exakt vad som ändras; i TC skrivs inget över (nya filer får nya namn).

## Gantt och tidslinje i 3D-editorn

Fliken **4D-planering** i 3D visar Powerproject-tidplanen som *Tavla*, *Staplar* eller *Lista* – med samma funktioner som i 4D-dashboardens Gantt:
- **3D-lägen**: *Alla · Kopplade · Okopplade · ⏱ Tid*. I Tid-läget är det som inte startat släckt (*Kommande* visar det), pågående/försenat/klart har egna färger och klart kan ha egen opacitet.
- **Tidsrad**: dragstreck över Gantten, ▶, reglage, datum, *Idag*, *Från/Till/Auto*, färger, *Klart*-opacitet, *Pulsera pågående* (▾), *Markera pågående*, sammanfattning.
- **Ctrl-klick** på flera aktiviteter: *Visa i 3D* / *Bara dessa* / ✕ (Esc rensar).
- **Redigerbar**: dra lappar/staplar, dubbelklicka. Dialogen har **Temporär**, **Rivning**, **Egen färg efter slut** och **Objekt i aktiviteten** (klick markerar/zoomar, ✕ tar bort ett objekt). Sparas först efter bekräftelse och kan ångras.
- **Uppdatera**, **Läs in modeller** och **Exportera till Powerproject** (MS Project-XML med din Powerproject-mall).
- **Fasreglerna** är desamma som i dashboarden och 4D-planering: pågående kräver minst 1 % framdrift (annars försenad); före planerad start är aktiviteten planerad; Temporär syns bara mellan start och slut; Rivning syns före start och försvinner efter slut.

## Powerproject, Temporär och Rivning

- **Importera**: välj *📅 Powerproject* överst, sedan *Import & verktyg → Powerproject*. Du får ett **områdesträd** som i Powerproject (rullgardin + kryssruta per nivå). Samma val görs för en baseline-fil (`.ppb`). Delar som inte ska med tas bort i listan *I planen* (✕).
- **Temporär** (t.ex. mobilkran, stämp): syns i 3D bara mellan start och slut; utanför tiden dold eller svag (⚙). **Rivning**: syns före start, färgas under aktiviteten, försvinner efter slut. **Egen färg efter slut**: färg och opacitet efter slutdatum, så att arbeten innanför färdiga delar syns.
- **Exportera nya aktiviteter**: i Gantten → *Exportera till Powerproject* (se ovan).

## Samspel med 4D-dashboarden

Dashboardens Gantt har högsta prioritet i TC:s 3D-vy. Medan den styr (Kopplade, Okopplade eller Tid) skriver 4D-planering **inget** automatiskt till modellen (tidslinjens färger, temporära objekts synlighet, återställningar, rensning av markeringen) och visar raden *Dashboardens Gantt styr 3D-vyn*. 4D-planeringens tidslinjereglage flyttar då dashboardens datum i Tid-läget, och dashboardens datum visas här. Släpper dashboarden tar 4D-planering över igen. Kommunikationen sker via `BroadcastChannel "4d-gantt-link"` (filen `docs/dashboard-link.js`) och kräver att båda ligger på samma adress.

## Arkitektur

```
docs/              -> Frontend som körs inuti Trimble Connect (sidopanel)
                     index.html + app.js + github-storage.js + style.css + manifest.json
                     Hostas gratis via GitHub Pages direkt från det här (publika) repot.
```

Det finns **ingen egen server och ingen extern databastjänst längre**.
Tidigare versioner använde först en egen Node/Express-server med SQLite,
sedan Supabase (Postgres). Båda är borta nu – all lagring ligger i stället
i ett separat, **privat** GitHub-repo (`vfalk-NCC/4D-data`), som nås
direkt från klienten via GitHub Contents API, precis som Supabase nåddes
direkt via PostgREST tidigare:

```
Trimble Connect (3D-visare)
   -> docs/ (statiska filer på GitHub Pages, gratis, direkt från DETTA repot)
        -> GitHub Contents API mot det PRIVATA repot vfalk-NCC/4D-data
             -> projects/<projekt-id>/<tabell>.json (en fil per "tabell" och Trimble-projekt)
```

Varför två repon? GitHub Pages kräver ett publikt repo för att hosta gratis
– men publik data hade gjort all planeringsdata (namn, kommentarer,
bemanning m.m.) sökbar för vem som helst på internet. Lösningen är att
hålla dem isär: det här repot (`4D-planering`) är publikt och innehåller
bara själva appkoden (ingen känslig data), medan `4D-data` är privat och
innehåller all faktisk data. Se `GITHUB_TOKEN_SETUP.md` (skickat separat)
för hur åtkomsten till `4D-data` sätts upp.

> **Viktigt att känna till**: token:en som ger åtkomst till `4D-data`
> blir lika synlig i klientkoden/`localStorage` som den gamla Supabase
> anon-nyckeln var – samma förtroendemodell, bara en annan leverantör.
> Den är scopead till enbart detta ena repo för att begränsa skadan om
> den läcker.

> **Varför GitHub Pages och inte t.ex. Netlify?** GitHub Pages hostar
> statiska filer direkt från repot utan några kredit- eller
> byggminuts-gränser att råka slå i. Netlify användes tidigare men pausar
> nya deploys när gratiskontots byggkrediter tar slut för perioden – då
> slutar ändringar synas i Trimble Connect trots att de ligger pushade på
> GitHub. GitHub Pages har ingen sådan gräns för statiska filer.

## Datamodell (per objekt)

| Fält        | Beskrivning                                      |
|-------------|---------------------------------------------------|
| objectId    | Objektets externa ID (IFC GUID) – stabilt över tid |
| modelId     | Vilken modell objektet tillhör                   |
| area        | Område                                           |
| activity    | Aktivitet                                        |
| contractor  | Entreprenör                                      |
| status      | ej_planerad / planerad / pagaende / forsenad / klar / pausad |
| startDate   | Planerat startdatum (ÅÅÅÅ-MM-DD)                 |
| endDate     | Planerat slutdatum (ÅÅÅÅ-MM-DD)                  |
| dependsOn   | Id:n för andra objekt som måste vara klarmarkerade innan detta kan starta (`depends_on` i lagringen) |

Tidslinjens tre färger räknas fram automatiskt utifrån valt datum jämfört
med start-/slutdatum – de är alltså skilda från fältet "status", som är
till för filtrering/rapportering (t.ex. att markera förseningar).

## Komma igång

### 1. Skapa en GitHub-token för datalagret

All data lagras i det privata repot `vfalk-NCC/4D-data`. Se
`GITHUB_TOKEN_SETUP.md` (skickad separat) för hur du skapar en
fine-grained personal access token scopead till enbart det repot – tar
under en minut och behöver bara göras en gång (samma token används i
både 4D-planering och 4D-dashboard).

### 2. Publicera frontend (GitHub Pages)

Extensionen är en helt statisk webbsida (`docs/index.html` + `docs/app.js`
+ `docs/style.css`), så den hostas gratis direkt från repot via GitHub
Pages – ingen extern tjänst, inget kontokrav och inga kredit-/
byggminutsgränser att slå i:

1. Gå till repots **Settings → Pages**.
2. Under **Build and deployment**, välj **Deploy from a branch**.
3. Välj branch `main` och mapp `/docs`, spara.
4. Efter någon minut är sidan live på
   `https://<ditt-github-användarnamn>.github.io/4D-planering/`.
5. Uppdatera `url` i `docs/manifest.json` om adressen skiljer sig från
   den som redan står där (t.ex. om användarnamnet ändras).

Varje ny `git push` till `main` publiceras automatiskt igen inom någon
minut – helt utan kredit- eller byggkvoter att ta slut.

### 3. Koppla extensionen till datalagret

1. Öppna projektet i Trimble Connect for Browser och aktivera
   extensionen (se nästa steg om den inte redan är tillagd).
2. Om lösenordsgrinden visas ("Du har ej åtkomst"): ange lösenordet.
3. Klicka på kugghjulet (⚙) uppe till höger i panelen.
4. Klistra in **GitHub-token** från steg 1.
5. Klicka **Spara**. Varningen om saknad token ska försvinna.

Token:en sparas lokalt i webbläsaren (`localStorage`) hos varje
användare, precis som Supabase-uppgifterna gjorde tidigare – själva
planeringsdatan delas dock av alla via det privata `4D-data`-repot.

### 4. Registrera extensionen i Trimble Connect (om det inte redan är gjort)

1. Öppna projektet i Trimble Connect for Browser.
2. Inställningar → Extensions.
3. Ange manifest-URL:en, t.ex.
   `https://<ditt-github-användarnamn>.github.io/4D-planering/manifest.json`,
   och lägg till. (Om du tidigare registrerat den gamla Netlify-URL:en
   behöver du ta bort den och lägga till den nya GitHub Pages-URL:en i
   stället – Trimble Connect byter inte URL automatiskt.)
4. Aktivera extensionen under "Custom Extensions".

## Excel-import – automatisk uppdatering

I den här grundversionen läser användaren in filen manuellt via
"Importera"-knappen, vilket uppdaterar planeringen direkt i modellen.

**Verklig automatik** (filen uppdateras och modellen följer med utan
manuellt klick) skulle kräva att något pollar filen med jämna mellanrum
och skriver till `4D-data`-repot, t.ex. ett schemalagt skript som läser
filen från en delad mapp (SharePoint/OneDrive) eller från Trimble
Connects egna filer via dess REST-API. Kryssrutan "Bevaka fil för
automatisk uppdatering" i gränssnittet är en platshållare för detta.

## 4-veckorsplanering (Excel) – detaljerad import

En egen import (skild från "Excel-import/export" ovan) för att läsa in en
redan befintlig, detaljerad flerveckorsplanering rakt av – tolkningen
(`docs/plan-excel-parser.js`) förväntar sig samma struktur som Victors
egen produktionsfil: en flik per WBS-område (t.ex. `742 - SIKTHALL`),
rubrikgrupper (t.ex. "Linje J") och därunder antingen en elementkod med
flera faser (t.ex. "M30 - Fundament", "M30 - Formning", ...) eller en
fristående aktivitetsrad. Kolumnerna Start-/slutdatum, Verklig
start/slut och Framdrift (%) läses; Typ/DP/BLOCK/ÄTA/Helgarbete och
filtertaggen importeras medvetet inte (Victors beslut 2026-09-22).

- **Elementkoder blir ETT objekt**: en elementkod (t.ex. "M30") blir en
  enda planeringspost du kopplar en gång till 3D-modellen, med faserna
  sparade som delaktiviteter under den. Rader utan igenkänd elementkod
  blir egna, fristående objekt.
- **Status räknas ut automatiskt** ur framdrift/datum (100 % → Klar,
  dagens datum inom intervallet → Pågående, slutdatum passerat utan att
  vara klar → Försenad, annars → Planerad) – filen har ingen egen
  statuskolumn.
- **Koppling i efterhand**: nyimporterade objekt har ingen 3D-koppling än
  (taggen "◇ Ej kopplad" i listan). Klicka 🔗-knappen på en sådan rad och
  klicka sedan objektet i 3D-modellen – kopplingen sparas direkt, utan
  att röra något annat på posten (motsatt ordning mot "Koppla markering"
  ovan, som utgår från en 3D-markering).
- **Säker omimport**: varje importerad post får en dold, radnummer-
  oberoende nyckel (flik + rubrik + elementkod/aktivitetstext). En ny
  import av en uppdaterad Excel-fil matchas mot den nyckeln – datum,
  framdrift och faser uppdateras, men en redan gjord 3D-koppling och
  eventuella kommentarer rörs inte. En förhandsgranskning (nya/
  uppdaterade objekt, samt en varning om tidigare importerade objekt
  saknas i den nya filen) visas alltid innan något sparas skarpt.
  **Begränsning**: byts en rubrik eller elementkod till ett nytt namn i
  Excel mellan två importer tolkas den som ett helt nytt objekt – den
  gamla postens koppling/kommentarer "ärvs" inte automatiskt.
- Källfilen (`.xlsx`/`.xlsm`) ändras aldrig – importen är skrivskyddad
  mot den och läser bara ut data.

## Viktiga begränsningar att känna till

- **Lösenordsgrinden är ingen riktig säkerhet**: "Du har ej åtkomst" /
  lösenordet är enbart en klientsidesspärr för att hålla utomstående ute
  av misstag. Koden och all data är fortsatt fullt synlig för den som
  öppnar webbläsarens utvecklarverktyg.
- **GitHub-gränser**: GitHub Contents API tillåter 5000 anrop/timme
  generellt och 500/timme + 80/minut för skrivande anrop – gott om
  marginal för en handfull användare med manuell uppdatering, men gör
  extensionen inte om till ett högfrekvent integrationsverktyg (t.ex.
  automatisk polling var några sekunder).
- **Flera modeller**: om projektet har flera modeller behöver
  Excel-filen även innehålla en `ModellID`-kolumn, annars antas objekten
  tillhöra samma modell som redan importerats.
- **Färgläggning är sessionsbaserad**: `viewer.setObjectState` färgar
  objekt i den aktuella visningen. Planeringsdatan i sig är permanent
  (lagras i `4D-data`-repot); färgerna räknas om varje gång tidslinjen
  flyttas eller extensionen laddas om.
- **Selection-händelser**: exakt eventnamn för "objekt markerat i
  modellen" kan skilja mellan versioner av Trimble Connect. Just nu
  hämtas markeringen explicit när användaren trycker på "Koppla
  markerade objekt", vilket är robust oavsett eventnamn.
- **Säkerhet**: GitHub-token:en ger läs- och skrivåtkomst till alla som
  har den, precis som anon-nyckeln gjorde tidigare – skillnaden är att
  den är scopead till enbart det privata `4D-data`-repot. Dela den inte
  i publika kanaler.
- Du kan när som helst öppna `projects/<projekt-id>/plan_items.json`
  direkt i `vfalk-NCC/4D-data` på GitHub för att granska eller manuellt
  rätta data.

## Nästa steg (utbyggnad)

- Behörighetsstyrning (t.ex. olika token/roller för läs- kontra
  skrivåtkomst).
- Historik/logg per objekt (vem ändrade vad och när).
- Exportera lägesbild till PDF/bild för veckomöten.
- Koppling mot riktiga tidplaneverktyg (t.ex. MS Project) i stället för
  enbart Excel.
