# Productscan: uitgevoerde browserproef

Dit is een localhost-proef voor ontwikkelaars, geen Productscan-pagina. De rekenkern werkt in browserworkers. Er gaan geen echte gebruikersfoto's in deze proef. De enige echte afbeelding was een publiek verpakkingsbeeld van de fabrikant, lokaal bewaard buiten Git.

## Geobserveerd op Chromium 158, CPU/WASM

| Route | Invoer en uitkomst | Voorbereide gewichten / modelbestanden |
|---|---|---:|
| Tesseract Nederlands + Qwen3 0.6B | OCR las 3/3 fictieve etiketten exact. Qwen selecteerde 1/3 juiste vraaggroepen als ook een letter met extra tekst wordt meegeteld. De nagekeken transcriptie gaf dezelfde fouten. | 397 MB + 3 MB OCR |
| Tesseract Nederlands + Qwen3.5 0.8B | OCR las 8/8 exacte regels. Het model koos in alle acht gevallen de onzekere/overige groep, ook met nagekeken transcriptie: 3/8 juist. | 533 MB + 3 MB OCR |
| Tesseract Nederlands + multilingual-e5-small | 6/8 juiste vraaggroepen; zag twee verpakkingsaantallen aan voor een temperatuurvraag. Dit is een selectiemodel, geen generatief model. | 135 MB + 3 MB OCR |
| SmolVLM 256M, foto direct | 1/3 fictieve etiketten exact. 'Bonte was' werd ingekort tot 'Bonte'; het woord 'graden' werd ook weggelaten. | 263 MB |
| Openbare Robijn Color-voorkant | Tesseract gaf losse stukken tekst, vertrouwen 46; SmolVLM gaf 'Robjn Color.' en geen aantal. Op de afbeelding is **22** te zien; de [productpagina](https://www.robijndoetdewas.nl/producten/wasmiddel-vloeibaar/color.html) vermeldde **24**. Geen barcode zichtbaar, geen vastgestelde variant, geen productantwoord. | n.v.t. |

Afbeelding: gelinkt als og:image door die productpagina; ter controle SHA-256 `767d7f3726a7af538ede44e9290a0f1c9a5d9308b041978da1c7c38d32553112`. De naam van het bestand verwijst naar een GTIN-achtig nummer; dat is geen afgelezen barcode. De proef zegt niets over doseringen of de huidige correcte variant. De foto is niet opgeslagen in Git.

In de gemeten pagina-aanroepen: vóór de knop alleen HTML en het startscript. Na de knop alleen GET-verzoeken aan localhost, geen externe URL of request met inhoud gezien. Dit geldt voor deze proeven met vaste testinvoer en lokale assets, niet voor een nog te bouwen publieke distributie. De eerste bruikbare modeluitvoer werd gemeten op desktop-CPU; geen netwerkdownloadsnelheid voor bezoekers, herladen na cacheverlies of echte telefoontest gemeten. Bij Qwen3.5 duurde de verwerking per OCR-geval ongeveer 9 s in deze opstelling; cijfers van één proces en toestel zijn niet generaliseerbaar.

**Wat dit verandert:** exacte barcode en eenduidige koppeling aan het etiket en de bron vóór een productantwoord. Een snel tekstmodel dat “665 ml” met temperatuur associeert mag niet beslissen welke productinformatie als feit verschijnt. Eerst een regelbasis met brongebonden vraag-ID's, dan kijken of een model in moeilijke gevallen iets toevoegt. Geneesmiddelen blijven gesloten.

## Herhalen

Kies één proefpad. De voorbereiding haalt uitsluitend de daarvoor benodigde gewichten op met de versie en hashes uit het manifest. Het lokale serverproces is geen productieconfiguratie.

```sh
bash prepare.sh vision
python3 serve.py
# In een tweede proces; met Playwright en een beschikbare Chromium-binary:
BROWSER_BIN=/pad/naar/chromium python3 run.py vision
```

Voor de oorspronkelijke drie-labelproef, gebruik als vierde argument `v1` (bijvoorbeeld `python3 run.py qwen wasm synthetic v1`). Ook bruikbaar: `qwen`, `qwen35`, `e5`, `ocr-only`. De gewone invoer komt uit lokaal getekende fictieve etiketten. Het optionele derde CLI-argument `front` gebruikt uitsluitend een al aanwezige lokale `front.jpg`. Geen vrije tekst, productfoto's, gewichten, gegenereerde bundels of ruwe rapporten committen. Het compacte meetoverzicht in `observations.json` bevat alleen fictieve labels en samengevatte bevindingen. De browserproef is geen vrijgave; gestrande of onjuiste proeven blijven zichtbaar.

De aparte lokale ZXing-proef las een synthetische EAN correct. Het blanco beeld en de echte Robijn-voorkant gaven geen code. De code in `barcode-scan.mjs` werkt op één geselecteerd vlak; een gelezen nummer is nog geen vastgestelde variant. Integreer het dus met de bestaande bron- en etiketcontrole, niet als vervanging daarvan.

**EuroLLM 1.7B Instruct.** Het 1,045 GB-bestand heeft daadwerkelijk in Chromium gedraaid met een persistent testprofiel en streaming naar browseropslag. Na een nieuwe pagina met hetzelfde profiel werd het modelbestand niet opnieuw opgevraagd. De eerste pogingen faalden door een browsercrash en vervolgens een opslaglimiet in een tijdelijk profiel. Het model gaf bij de acht fictieve etiketten onder de ingestelde vijf-tokensgrens geen enkele juiste, strikt geldige vraagletter, ook niet met nagekeken transcriptie. Dat is een afwijzing voor dit proefprofiel, geen algemene beoordeling van EuroLLM of Nederlands.
