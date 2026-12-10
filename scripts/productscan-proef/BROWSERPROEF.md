# Gepaarde browserproef

Leg twee modelroutes en de regelbasis naast elkaar op dezelfde verpakkingsfoto. Foto en OCR blijven op het testtoestel. Gebruik een vaste catalogus en hetzelfde brongebonden antwoordpad. Een model stelt hoogstens toegestane vraag-ID's voor; het schrijft geen gebruiksinstructies.

| Route | Invoer | Wat telt |
|---|---|---|
| Regels | Dezelfde beschikbare identificatie en bron | Vaste volgorde als vergelijkingsbasis |
| OCR + tekstmodel | Alleen de OCR-tekst uit de geselecteerde foto | Juiste variant, relevante vragen, terechte weigering |
| Direct beeldmodel | Diezelfde foto lokaal in het beeldmodel | Dezelfde metingen; beschikbare barcode afzonderlijk noteren |

**Diagnose bij verschil:** geef hetzelfde gepinde tekstmodel ook de nagekeken transcriptie van exact die foto. Niet als vierde productroute of extra gebruikersscherm. Als nagekeken tekst werkt en OCR-tekst niet, onderzoek de leesstap vóór een andere modelkeuze. Houd transcriptie, beeldinformatie en barcodebewijs apart; een barcode die zichtbaar lijkt is niet hetzelfde als een uitgelezen geldige code.

## Workers en bewijs

- Bronworker ziet alleen goedgekeurde publieke exemplaren en bronverwijzingen; levert variantmatch en bronstatus, geen productiepublicatie.
- Twee afzonderlijke EAIwork-atomen beoordelen de meetwaarden per route. De vergelijkingsworker ontvangt alleen het gecontroleerde samenvattende bewijs en de twee gedeclareerde uitkomsten. Foto, OCR, transcriptie en vrije modeltekst komen nooit in hun taakcontext. De browserworker voert inferentie apart en lokaal uit.
- Leg op het toestel de fixture-ID, toestel/browser, modelrevisie, cachetoestand, tijd tot bruikbaar resultaat en netwerkmetingen vast. Vóór toestemming geen modeldownload; bij warme cache geen herdownload; na cacheverlies opnieuw toestemming. Controleer mislukte en geweigerde paden net als geslaagde.
- Gebruik echte Nederlandse verpakkingen (glans, kleine druk, afgesneden tekst, ontkenningen, gelijkende varianten) én een vooraf vastgelegde weigercasus. Registreer een fysieke iPhone met Safari en Android met Chrome. Desktop helpt bij diagnose; simulatie telt niet als mobiel bewijs.
- `browser-comparison.mjs` toetst volledigheid, houdbaarheid en grensoverschrijdingen van meetregels, niet de authenticiteit van de ingevoerde meting. Lever bij elke echte meting apart een controleerbaar bronbestand; alleen de testcoördinator markeert een meting als fysiek en de verpakking als geverifieerd. Een correct geweigerd antwoord en een foutloze productherkenning worden apart geteld. De uitvoer is bewijs voor beoordeling, geen automatisch vrijgavebesluit.

```sh
node --test scripts/productscan-proef/browser-comparison.test.mjs
```

De tests zijn gesimuleerde meetregels. Ze bewijzen dat de vergelijker weigert bij ontbrekende tegenmetingen, verkeerde varianten en ongewenst netwerkverkeer. Ze bewijzen nog geen modelinferentie, fysieke telefoonmeting of draaiende productie-Werkers. De EAIwork-werkketen blijft een gesloten proef totdat echte bewijsbronnen zijn gekoppeld.
