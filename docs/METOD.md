# Metod och källor

Läget den 28 december 2026. Anorna räknas uppåt från paret i mitten av trädet. Det finns inget bestämt årtal som mål. Varje gren följs så långt källorna håller.

## Källor som fungerar

| Källa | Täckning | Åtkomst |
|---|---|---|
| Riksarkivets register över födda, döda och vigda | Födda till 1914, vigda till 1929, döda till 1951. Träffar bara i Västernorrlands, Jämtlands, Gotlands, Blekinge, Kristianstads, Malmöhus och (lite) Hallands län | `verktyg/ra.py` |
| Ortregistret TORA | 51 000 bebyggelser med koordinater, till kartan | `verktyg/ra.py` |
| Folkräkningar 1860 till 1910 och 1930 | Hela landet, över 24 miljoner personer. 1930 visar bara personer äldre än 100 år | Webbläsaren. En människa måste kryssa i "Jag är inte en robot" |
| Skannade originalsidor (bildvisaren) | Kyrkböcker, mantalslängder 1642 till 1820, jordeböcker med mera | Webbläsaren, `sok.riksarkivet.se/bildvisning/<bildid>` |

Volymer med uppgifter yngre än 110 år kräver ett eget gratis konto hos Riksarkivet.

## Regler för beläggen

- **Belagt:** originalet är läst, och minst två uppgifter utöver namnet stämmer (till exempel dag, by, föräldrar eller make).
- **Troligt:** originalet är läst, men något led vilar på färre uppgifter. Den som står bakom ett troligt led är själv högst trolig.
- **Osäkert:** namn och ort stämmer, men det finns fler möjliga personer eller en lucka.
- **Bara i boken än så länge:** uppgiften står i familjens bok, men originalet är inte läst.
- **Berättat av släkten:** någon i släkten vet eller minns det.
- Namnlikhet räcker aldrig för att koppla ihop två led.

## Vem hittade vad

Varje uppgift är märkt med vem som bidrog med den. Guld är familjens bok, blått är arkivfynd och rosa är släktens egna tillägg. När arkivet bekräftar något som boken redan hade är fyndet fortfarande bokens, och arkivet är belägget.

Boendeår som boken inte anger är uppskattade ur sammanhanget och märkta så på sidan.

## Svagast just nu

- **Emil 1900 och Ester 1904:** kopplingen till deras föräldrar kommer bara från boken. Födelseposterna ligger troligen i Halltorp C/8 och Österfärnebo C/8, som kräver inloggning.
- **Johan Hellman och Kristina:** vigseln 1890 är inte läst.

På sidan, under "Det vi inte vet än", står det för varje gren var den slutar och vad som bör läsas härnäst. Texterna ligger i `steg` i filerna i `data/grenar/`.
