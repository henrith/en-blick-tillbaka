# Metod och källor

Läget den 30 december 2026. Anorna räknas uppåt från paret i mitten av trädet. Det finns inget bestämt årtal som mål. Varje gren följs så långt källorna håller.

## Källor som fungerar

| Källa | Täckning | Åtkomst |
|---|---|---|
| Riksarkivets register över födda, döda och vigda | Födda till 1914, vigda till 1929, döda till 1951. Träffar bara i Västernorrlands, Jämtlands, Gotlands, Blekinge, Kristianstads, Malmöhus och (lite) Hallands län | `verktyg/ra.py` |
| Ortregistret TORA | 51 000 bebyggelser med koordinater, till kartan | `verktyg/ra.py` |
| Förteckning över alla böcker i ett sockenarkiv | Hela landet, med år och bildnummer | `verktyg/bocker.py`, till exempel `python3 verktyg/bocker.py Mortorp` |
| Handskrivna protokoll som en dator har läst av | Mest hovrätternas och Bergskollegiums böcker, 1600-tal till 1800-tal. Kyrkböckerna ingår inte | `verktyg/textsok.py`, till exempel `python3 verktyg/textsok.py Runtorp` |
| Folkräkningar 1860 till 1910 och 1930 | Hela landet, över 24 miljoner personer. 1930 visar bara personer äldre än 100 år | Webbläsaren. En människa måste kryssa i "Jag är inte en robot" |
| Skannade originalsidor (bildvisaren) | Kyrkböcker, mantalslängder 1642 till 1820, jordeböcker med mera | Webbläsaren, `sok.riksarkivet.se/bildvisning/<bildid>` |
| Lantmäteriets gamla kartor och akter | Hela landet, från 1630-talet. Vem som hade vilken gård, delägare, arvingar, underskrifter och bomärken | Webbläsaren, `historiskakartor.lantmateriet.se`. Öppet utan konto |

Volymer med uppgifter yngre än 110 år kräver ett eget gratis konto hos Riksarkivet.

## Regler för beläggen

- **Belagt:** originalet är läst, och minst två uppgifter utöver namnet stämmer (till exempel dag, by, föräldrar eller make).
- **Troligt:** originalet är läst, men något led vilar på färre uppgifter. Den som står bakom ett troligt led är själv högst trolig.
- **Osäkert:** namn och ort stämmer, men det finns fler möjliga personer eller en lucka.
- **Bara i boken än så länge:** uppgiften står i familjens bok, men originalet är inte läst.
- **Berättat av släkten:** någon i släkten vet eller minns det.
- Namnlikhet räcker aldrig för att koppla ihop två led.

## Vad som har gett flest nya led

1. **Dödsböcker från 1700-talet.** I Västmanland och Östergötland skrev prästen ofta var den döde var född och vad båda föräldrarna hette. Kungsåra, Kärrbo och Björksta är de bästa exemplen.
2. **Husförhörslängder med födelsesocken.** De visar vilken sockens dopbok som ska läsas härnäst.
3. **Gården som ledtråd.** När familjen bor kvar på samma gård går det att följa den bakåt även när bara förnamnet står i dopboken. Sådana led märks som troliga tills en andra uppgift bekräftar dem.
4. **Lantmäteriets akter.** De ger inga nya led av sig själva, men de visar vilken gård någon hade och när gården gick till arvingarna. I Sörby i Ramnäs stämde akten inte med dödsdagen i husförhörslängden, den 3 mars 1806. Dödboken gav akten rätt: Olof Danielsson dog den 25 juni.

## Vem hittade vad

Varje uppgift är märkt med vem som bidrog med den. Guld är familjens bok, blått är arkivfynd och rosa är släktens egna tillägg. När arkivet bekräftar något som boken redan hade är fyndet fortfarande bokens, och arkivet är belägget.

Boendeår som boken inte anger är uppskattade ur sammanhanget och märkta så på sidan.

## Svagast just nu

- **Vigseln mellan Emil och Ester 1929** kommer bara från boken. Vigselböcker från 1920-talet kräver ofta inloggning.
- **Åren efter 1911** för Emils familj, och efter 1905 för Esters, kommer mest från boken.

Emils och Esters föräldrar var länge det svagaste i hela trädet, eftersom födelseböckerna kräver inloggning. Församlingsböckerna för samma år är öppna, och där står hela familjerna: Trottorp i Halltorp (sida 109) och Gysinge i Österfärnebo (sida 242). Vigseln 1890 fanns i Nora i Uppland, och det gick att räkna ut från flyttningsanteckningen i Gysinge.

På sidan, under "Det vi inte vet än", står det för varje gren var den slutar och vad som bör läsas härnäst. Texterna ligger i `steg` i filerna i `data/grenar/`. Under "Forska vidare" står mer utförligt vad som redan är läst, varför det tog slut och vad som går att pröva. De texterna ligger i `stopp` i samma filer.
