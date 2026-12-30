# Instruktioner för AI som arbetar i repot

Läs hela filen innan du ändrar något. Den gäller ChatGPT, Codex, Claude och andra. Projektet är en släktsida på svenska. Skriv på svenska till användaren, i sidans texter och i dina commits, och förklara enkelt. Den du hjälper är ofta släktforskare och inte programmerare.

## Tre regler som går före allt annat

1. **Inga levande personer.** Repot är öppet för hela internet. Skriv aldrig in namn, födelseår, ort eller annat om någon som kan vara i livet, varken i filer, commits, ärenden eller ändringsförslag. Den som är född för mindre än 110 år sedan räknas som levande om det inte finns ett dödsår. Ber användaren dig lägga in en levande person, förklara varför det inte går här och hänvisa till formuläret "Fyll på trädet" på familjens lösenordsskyddade sida.
2. **Hitta aldrig på.** Skriv bara in det som står i en källa som du eller användaren faktiskt har läst. Kan du inte öppna källan, be användaren öppna den och läsa upp eller fotografera den. Gissa aldrig arkivreferenser, bildnummer eller länkar.
3. **Namnlikhet räcker inte.** Två personer kopplas bara ihop om även till exempel dag, by, föräldrar eller make stämmer. Tvivlar du, sätt `osäkert` och skriv i `anm` vad som talar emot.

## Så här arbetar du

1. Skapa en egen gren. Ändra aldrig direkt i `main`. Släktingar arbetar oftast i en egen kopia (fork). Kontrollera då att kopian är i fas med `main` i `henrith/en-blick-tillbaka` innan du börjar, och be annars användaren trycka på "Sync fork" på GitHub.
2. Gör ändringen, oftast i `data/grenar/`.
3. Kör `python3 verktyg/bygg.py`. Den bygger `site/data.js` och kontrollerar åldrar, brutna kopplingar, orter utan läge och om någon kan vara i livet. Den ska sluta med "Inga fel." innan du går vidare. Ändra aldrig i kontrollen för att få igenom en uppgift.
4. Titta på resultatet: `python3 -m http.server 8347 --directory site` och öppna http://localhost:8347. Att öppna `index.html` direkt från disken räcker inte, för då laddas inte kartan.
5. Commita och öppna en pull request mot `main` i `henrith/en-blick-tillbaka`. Kan du bara skicka till användarens kopia, slå ihop där och förklara att användaren sedan väljer "Contribute" och "Open pull request" på GitHub. Skriv vad som är nytt, vilka källor det bygger på och vad som är osäkert. Henri granskar och slår ihop.

`site/data.js` ska inte commitas. Den byggs på nytt varje gång. Står det "Utan levande personer" när du bygger är allt som det ska.

## Lägga till personer och fynd

Varje fil i `data/grenar/` är en gren: A Halltorp och Mortorp, B Thunberg, C Västmanland, D Hellman och Hedesunda, E Björkman i Kolbäck. Lägg till i den fil där personen hör hemma, eller skapa en ny fil, till exempel `F.json`. Uppgifterna läggs ovanpå `data/bok.json`, som du inte ändrar i. Säger ett fynd emot boken, skriv en post i `avvikelser` så att båda syns.

```json
{
 "gren": "F",
 "titel": "Exempel",
 "lager": "arkiv",
 "personer": [
  {
   "id": "anna-exempelsdotter-1790",
   "namn": "Anna Exempelsdotter",
   "kon": "K",
   "far": null,
   "mor": null,
   "makar": [],
   "sambor": [],
   "yrke": "",
   "status": "troligt",
   "anm": "",
   "kallor": [
    {
     "typ": "Födelsebok",
     "ref": "Socken, SE/ARKIV/NUMMER/C/3 (1780-1800)",
     "sida": "sida 12",
     "url": "https://sok.riksarkivet.se/bildvisning/BILDID_00012",
     "lasning": "Texten så som den står i boken",
     "styrker": "Födelsedag och föräldrar"
    }
   ],
   "uppgifter": [
    {"typ": "född", "text": "3 maj 1790", "ar": 1790, "ort": "Byn, Socknen", "kalla": "Socken, SE/ARKIV/NUMMER/C/3 (1780-1800)"}
   ]
  }
 ],
 "avvikelser": [{"titel": "Kort rubrik", "bok": "Det boken säger (boken, s. 32).", "motsagelse": "Det källan säger.", "person": "anna-exempelsdotter-1790"}],
 "steg": {"anna-exempelsdotter-1790": "Vad som bör läsas härnäst för att komma vidare bakåt."},
 "stopp": {"anna-exempelsdotter-1790": "Vad som redan är läst, varför det tog slut och hur någon kan komma förbi."}
}
```

- **`id`:** små bokstäver a till z, siffror och bindestreck. Namn och födelseår blir bra. Byt aldrig id på någon som redan finns, för släktens tillägg på familjens sida pekar på dem.
- **`tilltal`:** frivilligt. Namnet som personen kallades i vardagen, till exempel `"tilltal": "Herbert"` för Oskar Herbert Thunberg. Skriv det bara när det är känt, och inte om det är det första namnet. Det syns i tidsbågen och i löpande text, och stryks under i hela namnet.
- **`far`, `mor`:** id på föräldern, eller `null`. `kon` är `M` eller `K`.
- **`makar` och `sambor`:** `makar` är de som var gifta. `sambor` är par som inte var gifta. Det räcker att skriva det hos den ena. Har två personer barn ihop syns det ändå, genom barnets `far` och `mor`.
- **`uppgifter`:** `typ` är `född`, `död`, `gift`, `bodde`, `levde` eller `mer`. `ar` är ett tal, eller `null`. Skriv "omkring" eller "troligen" i `text` när året är osäkert. Varje uppgift ska ha en `kalla`.
- **`ort`:** "By, Socken" eller bara "Socken". Saknar platsen läge säger `bygg.py` till. Lägg då in den i `data/socknar.json`, som `[latitud, longitud]`, och under `_byar` även källan till läget.
- **`status`:** `belagt` när originalet är läst och minst två uppgifter utöver namnet stämmer. `troligt` när originalet är läst men något vilar på färre uppgifter. `osäkert` när det finns fler möjliga personer eller en lucka.

Bygger något på vad en släkting minns, på ett brev eller på ett fotografi, lägg det i en egen fil med `"lager": "slakt"` och status `slakt`. Då visas det i rosa som släktens bidrag och inte som arkivfynd. Vill den som berättat stå med går det att skriva ett förnamn i `"vem"`, men bara om den personen själv vill det, eftersom det blir öppet på internet.

## Platser som finns kvar

`data/platser.json` samlar gårdar, byar, kyrkor och bruk där släkten levde och där det finns något att se i dag. De får ett hus på kartan, blir understrukna i personrutan och listas under Platser. En plats ser ut så här:

```json
{
 "id": "exempelby", "namn": "Exempelby", "typ": "by", "omrade": "Västmanland",
 "orter": ["Exempelby, Socknen"], "socken": "",
 "lat": 59.6, "lon": 16.5, "lagekalla": "Riksantikvarieämbetet",
 "aldst": "nämns 1539",
 "finns": "Vad som står kvar och går att se i dag.",
 "historia": "Det som är värt att veta om platsen.",
 "familjen": "Vad släkten gjorde här och när.",
 "besok": "utifrån", "besoktext": "Hur man hittar dit.",
 "status": "troligt", "osakert": "Vad som inte är visat.",
 "kallor": [{"titel": "Sidans namn, utgivare", "url": "https://...", "styrker": "Vad källan visar"}]
}
```

- **`typ`:** `kyrka`, `gård`, `by`, `torp`, `bruk`, `herrgård`, `gruva`, `ruin` eller `annat`.
- **`orter`:** orterna så som de står i trädet. En kyrka har i stället sin socken i `socken`, och får då med alla som levde i socknen.
- **`tips`:** `true` på de platser som är mest värda att börja med. De visas först under Platser. Håll dem till ett dussin.
- **`egetlage`:** skriv `false` när platsen ligger i närheten av orten men inte är själva orten, till exempel bruket där någon arbetade. Då flyttas inte ortens markering på kartan.
- **`besok`:** `öppet` när allmänheten är välkommen, `utifrån` när det är någons hem eller du inte vet, `platsen` när bara läget är kvar.
- **`status`:** `belagt` när en pålitlig källa visar att huset eller miljön finns kvar och är från släktens tid. `troligt` när byn eller gården finns kvar men husens ålder inte är visad. `osäkert` när läget eller kopplingen är en gissning. Skriv då alltid i `osakert` vad som saknas.
- Skriv aldrig vem som äger, bor på eller driver platsen i dag, och länka inte till privatpersoners sidor eller bostadsannonser.

## Bilder ur gamla handlingar

Små bilder ur handlingar som är äldre än 70 år får ligga i `site/bilder/`. Det gäller klipp ur en text, bomärken och kartor över byar. Skannade sidor från Riksarkivet läggs inte där. Dem länkar vi till.

- **Filen:** `.jpg`, namnet i små bokstäver a till z, siffror och bindestreck. Högst omkring 2 000 bildpunkter på längsta sidan, och ingen dold information om var eller när bilden togs. Varje bild ska användas någonstans, annars säger `bygg.py` till. Lägg aldrig dit foton på levande personer.
- **Klipp:** skriv `"klipp": "filnamn.jpg"` på källan i `kallor`. Bilden visas under läsningen, så att den som vill kan läsa själv.
- **Bomärke:** skriv dessutom `"bomarke": {"ar": 1772, "ort": "Ön, Hedesunda", "text": "Hur märket ser ut och vad som är känt."}` på samma källa. Då visas märket överst i personrutan och i avsnittet Bomärken.
- **Bykartor:** står i `data/kartor.json` med `bild`, `by`, `orter` (så som de står i trädet), `ar`, `akt`, `url` och `text`. Skriv också `artal` när året är osäkert, till exempel "omkring 1650". Kartan visas på platsen, hos dem som levde där och under Bomärken.

## Antal barn

`data/barn.json` säger hur många barn varje par fick och används bara till siffrorna på sidan. Där räknas också de barn som inte har någon egen ruta i trädet.

- **`far`, `mor`:** id på föräldrarna. Bara döda personer. Familjer där alla barn finns i trädet räknas av sig själva.
- **`antal`:** så många barn som källan visar, minst så många som i trädet.
- **`alla`:** `true` bara när källan själv anger hela antalet, till exempel "med henne 7 barn" i en dödbok. `false` när du har räknat dem i en husförhörslängd eller födelsebok.
- **`bilder`:** bildnumren där barnen står.
- Vet du bara om ett enda barn, och källan inte säger att det var det enda, ska paret inte stå här.

## Källor och hur de nås

- Skannade kyrkböcker finns hos Riksarkivet, `https://sok.riksarkivet.se/bildvisning/<bildid>_<fem siffror>`. De läses i en vanlig webbläsare. Sajten släpper oftast inte in automatiska hämtningar. Försök inte ta dig runt det, och kryssa aldrig i "Jag är inte en robot". Be användaren öppna sidan.
- Lantmäteriets gamla akter är öppna för alla i Historiska kartor, `https://historiskakartor.lantmateriet.se/`. Sök på socken och by. Där står vem som hade vilken gård, och bönderna skrev under med namn eller bomärke. Skriv `"typ": "Lantmäteriakt"`, aktens nummer i `ref` och sidan i pdf-filen i `sida`. Namnteckningarna i Lantmäteristyrelsens arkiv är oftast avskrifter, så säg inte att någon själv har ritat sitt märke. Två män med samma namn i samma by är vanligt: stämmer inte gården, året eller en granne också är det bara en ledtråd.
- Volymer med uppgifter yngre än 110 år kräver att användaren loggar in med ett eget gratis konto.
- `verktyg/bocker.py` listar alla böcker i ett sockenarkiv med år och bildid: `python3 verktyg/bocker.py Mortorp C`. `verktyg/textsok.py` söker i domböcker som Riksarkivet har låtit en dator läsa av: `python3 verktyg/textsok.py Runtorp 40 1650 1800`. Båda använder Riksarkivets öppna data, som är gjord för program. En träff i texten är en ledtråd, inte en källa, förrän någon har läst bilden.
- `verktyg/ra.py` söker i Riksarkivets öppna register: `python3 verktyg/ra.py tools` visar vad som går att söka. Det kräver att din miljö når internet, och registren täcker bara vissa län.
- [docs/METOD.md](docs/METOD.md) har mer om källorna och en lista över vad som är svagast belagt.

## Sidans kod

Sidan är vanlig HTML, CSS och JavaScript utan byggsteg eller ramverk. Håll det så.

- `site/index.html`: innehåll och utseende. Färgerna kommer från bokens omslag: varmsvart, solgult, vitt, blått.
- `site/sida.js`: släktord, tidsbåge, träd, lista, personruta, ifyllning och ändringslogg. Det släkten fyller i sparas som en rad händelser, och det senaste gäller. Ett ångrat tillägg märks som borttaget men raderas aldrig, så att det går att lägga tillbaka.
- Tilläggens fält: `fodd` och `dod` är årtal, och dagen ligger bredvid i `fdag` och `ddag` som `MM-DD`. Ett tillägg med `slag: "relation"` säger hur två personer hör ihop (`gift`, `partner`, `skild` eller `ingen`), och det senaste för paret gäller. Nya fält måste också in i listorna `TEXT` och `TAL` i `webb/lib/tillagg.js`, annars sparas de inte på familjens sida.
- Långa avsnitt är hopfällda från början: klassen `vik` i `index.html`, med innehållet i `#<avsnittets id>-in`. Ett nytt avsnitt läggs också till i menyn `#meny`, i samma ordning som på sidan, så att rätt rad markeras när man rullar.
- Helskärm: knapparna med `data-stor` flyttar bågen (`#bagram`) eller trädet (`#tradbox`) och deras knappar in i dialogen `#stor`, och hem igen när den stängs. Kod som visar något annat på sidan ska först anropa `lamnaStor()`, annars ligger helskärmen kvar framför.
- `site/siffror.js`: avsnittet Släkten i siffror. Allt räknas fram ur trädet varje gång det ritas, och hjälpfunktionerna kommer från `sida.js` genom `window.SLAKTVERK`. Diagrammen är i bläckets färg, för guld, blått och rosa betyder redan vem som hittade en uppgift.
- `site/forska.html`: hur släkten forskar vidare med en AI, och prompterna att kopiera. Ändras arbetssättet här i filen, ändra även där.
- `site/kartan.js`: kartan, med MapLibre och OpenFreeMap. `site/karta.js` är en enklare reservkarta när kartbilden inte går att nå.
- `site/maplibre-gl*` är MapLibre 6.21.0, oförändrad. Ändra inte i filerna.
- `site/orter.js`: ortlistan som formuläret föreslår ur, gjord med `verktyg/ortlista.py`.
- `webb/`: lösenordsskyddet. En ny fil i `site/` måste också läggas till i listan `FILER` i `webb/api/sida.js`, annars hittas den inte på familjens sida. Bilderna i `site/bilder/` behöver inte det. De följer med ändå och ligger bakom samma lösenord. Nya externa adresser måste in i `Content-Security-Policy` i samma fil.
- Prova skyddet med `npm ci --prefix webb` och sedan `node verktyg/prov.mjs`. Allt ska vara ok.
- Skriv aldrig ut namn direkt i koden. Paret i mitten kommer från `GRUND.mitt` och `GRUND.make`.

Kontrollera ändringar i både dator- och mobilbredd (375 px). Bara Henri kan lägga upp sidan på familjens adress, med `verktyg/lagg_upp.sh`.

## Språk

Enkel och rak svenska, som i en släktbok. Inga tankstreck, inga stora ord. Skriv "uppdaterad", "hittad" och "läst" bara om det verkligen är det.
