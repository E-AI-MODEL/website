# Productscan: van foto naar een bruikbaar antwoord

Productscan komt op de EAI-website. EAIwork is de werkplaats: taakgrenzen, testbewijs, beoordeling en het volgen van de release. Het besloten dashboard publiceert zelf niets. Schapcheck blijft bron voor de beproefde, lokale OCR, niet voor de productlogica.

## Eerste werkronde

1. **Vaste route.** Herken één verpakkingsvariant. Een barcode en de zichtbare productnaam moeten overeenkomen. Bij onleesbare, onbekende of conflicterende invoer volgt geen antwoord. De testbare bouwsteen staat in deze map; zij is nog niet op de camera aangesloten.
2. **Gewone producten.** Begin met één of twee in Nederland verkrijgbare wasmiddelen. Leg etiket, fabrikant, variant, herkomst, datum, gebruiksrechten en de precieze sectie per vraag vast. Test eerst zonder taalmodel. De proefbestanden bevatten geen echte fabrikantantwoorden of goedgekeurde bronnen.
3. **Geneesmiddelen apart.** In de eerste proef is dit een gesloten route zonder inhoudelijk antwoord. De [CBG Geneesmiddeleninformatiebank](https://www.cbg-meb.nl/onderwerpen/goed-gebruik/bijsluiter) is vertrekpunt voor latere broncontrole. Een [tablet](https://www.geneesmiddeleninformatiebank.nl/nl/rvg33451) en [zetpil](https://www.geneesmiddeleninformatiebank.nl/nl/rvg28828) kunnen allebei “Paracetamol 500 mg” heten. Dezelfde naam en sterkte bewijzen dus niet dezelfde variant. Geen persoonlijke dosering, geen gebruiksmetingen.
4. **Taalmodel onder voorwaarden.** Eén proef met dezelfde Nederlandstalige foto's en vragen, met vaste volgorde en lokale modelrangschikking. Het model krijgt alleen ruimte om toegestane vragen te ordenen; de bron levert antwoordtekst. Als de keuze van vragen niet verbetert, komt het model niet in de app.
5. **Werk en vrijgave.** Het EAIwork-pack legt zes toetsvragen en een eigen vrijgavebesluit vast. Dot wijst eigenaar en reviewer per taak toe volgens het werkcontract. De waarschuwingen in het pack zijn geen deploymentbeveiliging: Dot verifieert elke testuitkomst, laat veiligheidsfouten als regressietest staan en publiceert uitsluitend na toestemming.

## Wat deze ronde bewijst

`node --test scripts/productscan-proef/product-route.test.mjs`: vijf tests voor vraagvolgorde, bronverwijzing, ontbrekende bron, fout product en gesloten medicijnroute. Synthetische invoer. Geen browsercamera, menselijk bronbesluit of lokaal model gevalideerd. Bronstatus en hash komen uit een vertrouwd buildbestand; dit prototype haalt of verifieert dat bestand nog niet.

`node packages/cli/src/eai.ts lint-pack /pad/naar/website/scripts/productscan-proef/pack.json` in EAIwork valideert de bestaande packvorm. Er zijn geen workers gestart, productgegevens doorgestuurd of dashboardinstellingen gewijzigd.
