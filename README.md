# En blick långt tillbaka

En släktsida med träd, karta och källor, och forskningen bakom den. Den utgår från familjens bok om släkten Thunberg, Karlsson, Björkman och Hellman, och bygger vidare med fynd i Riksarkivets kyrkböcker. I slutet av december 2026 fanns 513 döda personer här, den äldsta född omkring 1611, och 65 gårdar, byar, kyrkor och bruk från släktens tid där det finns något att se i dag.

Repot är öppet för släkten att bygga vidare på. Det går att göra för hand eller med hjälp av ChatGPT, Claude eller någon annan AI.

## Levande personer finns inte här

Vem som helst på internet kan läsa det här repot. Därför innehåller det bara döda personer. Barn, barnbarn och andra levande släktingar finns på familjens egen sida, som har lösenord. I den öppna versionen står det "Mittpersonen" och "Maken" där de annars skulle stå.

- Lägg aldrig in namn, födelseår eller annat om någon som kan vara i livet. Det gäller även i kommentarer, ärenden (issues) och ändringsförslag (pull requests).
- Levande släktingar läggs i stället in på familjens sida, under "Fyll på trädet".

## Så kan du hjälpa till

- **Rätta eller lägga till en uppgift:** öppna ett ärende under fliken Issues och beskriv vad du vet och varifrån.
- **Lägga till personer och källor:** ändra i `data/grenar/` och skicka ett ändringsförslag. Formatet beskrivs i [AGENTS.md](AGENTS.md).
- **Ändra själva sidan:** koden finns i `site/`.

### Med ChatGPT eller en annan AI

1. Skaffa ett gratis konto på GitHub och logga in.
2. Tryck på **Fork** högst upp på den här sidan. Då får du en egen kopia som du kan ändra i utan att något här går sönder.
3. Koppla din AI till GitHub och ge den tillgång till din kopia.
4. Be den läsa `AGENTS.md` först och berätta sedan vad du vill lägga till. En färdig prompt att kopiera finns på familjens sida under "Forska vidare", och i filen `site/forska.html`.
5. När du är nöjd: öppna din kopia på GitHub och välj **Contribute** och **Open pull request**. Då kommer förslaget hit.

Har det gått en tid sedan sist, tryck på **Sync fork** i din kopia innan du börjar, så att du har det senaste.

Sidan "Forska vidare" (`site/forska.html`) visar var varje gren tar stopp just nu, varför, och vad nästa steg kan vara. Där är det lättast att börja.

Henri går igenom ändringsförslagen, slår ihop dem och lägger upp dem på familjens sida.

## Se sidan på din egen dator

Du behöver Python 3, som redan finns på de flesta datorer med Mac och Linux. Bygg sidan:

```bash
python3 verktyg/bygg.py
```

Starta den, och öppna sedan http://localhost:8347 i webbläsaren:

```bash
python3 -m http.server 8347 --directory site
```

## Vad som finns var

| Mapp eller fil | Innehåll |
|---|---|
| `data/bok.json` | Uppgifterna ur familjens bok, med sidhänvisning |
| `data/grenar/` | Fynden i arkiven, en fil per gren |
| `data/socknar.json` | Lägen på kartan för socknar och byar |
| `data/platser.json` | Gårdar, byar, kyrkor och bruk som finns kvar att se, med källor |
| `data/kartor.json` | Gamla kartor över byar där släkten levde |
| `site/` | Själva sidan |
| `site/bilder/` | Klipp, bomärken och kartor ur Lantmäteristyrelsens arkiv |
| `verktyg/` | Skript som bygger och kontrollerar sidan, och som söker i Riksarkivets öppna data |
| `webb/` | Lösenordsskyddet på familjens webbadress |
| `docs/METOD.md` | Källor, regler för beläggen och vad som återstår |

## Kartan

Kartan ritas med [MapLibre](https://maplibre.org), som är fri kod. Kartbilden kommer från [OpenStreetMap](https://www.openstreetmap.org/copyright) genom [OpenFreeMap](https://openfreemap.org).
