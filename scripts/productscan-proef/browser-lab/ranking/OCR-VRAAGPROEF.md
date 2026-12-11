# Vraagselectie na het lezen van een productfoto

Kan het browsermodel een passende vraag kiezen als de tekstlezer een woord mist? In deze proef legden we de volledige tekst van acht fictieve Nederlandse dranketiketten naast de tekst die Tesseract.js van diezelfde etiketten las. Het bestaande mMARCO-model en vaste regels kregen steeds dezelfde invoer. Ze beantwoorden geen vragen. De productiecamera en broncontrole zijn niet gewijzigd.

Vier etiketten hadden elk één kenmerk dat een vraag relevant maakte. De andere vier moesten worden geweigerd in deze proef: twee ontkenningen, één vermelding van alcohol en één met twee verschillende productnamen. Elk etiket is in vijf versies als canvas-afbeelding gelezen: scherp, klein drukwerk, schuin, gesimuleerde glans en een wit afgedekt begin van de tweede regel. De laatste twee versies testen woordverlies; ze meten niet hoe vaak dat bij echte foto's gebeurt.

| Invoer | Vaste regels: juiste eerste vraag (uit 4) | mMARCO: juiste eerste vraag (uit 4) | Onterecht doorgelaten (uit 4) |
|---|---:|---:|---:|
| Volledige transcriptie | 4 | 3 | 0 |
| Scherpe afbeelding | 4 | 3 | 0 |
| Klein drukwerk | 0 | 2 | 4 |
| Schuine afbeelding | 2 | 1 | 0 |
| Gesimuleerde glans | 2 | 1 | 3 |
| Afgedekt begin van tweede regel | 2 | 1 | 3 |

'Doorgelaten' betekent dat de gedeelde proefcontrole vraagselectie toestond, niet dat Productscan een antwoord gaf. Met klein drukwerk verdwenen volledige regels; bij glans of afdekking bleef bijvoorbeeld 'bruisend' over zonder 'niet'. Tesseract gaf dat fragment een score van 93. Toen het woord 'alcohol' wegviel, stond er alleen nog '240 ml' en kozen de regels én het model de hoeveelheidsvraag. Omgekeerde volgorde van de vraagopties veranderde geen eerste keuze. De twee juiste eerste keuzes van mMARCO bij klein drukwerk zijn geen bewijs dat het model een weggelaten labelkenmerk terugvond.

**Besluit:** laat een losse naam of een hoge OCR-score niet bepalen of een onbekend product naar een categorie met bronantwoorden mag. Ook een taalmodel kan een woord dat niet is gelezen niet controleren. Houd herkenning en bronbeslissing gescheiden. Voor een onbekend etiket is een duidelijke melding of een nieuwe foto passender dan een gekozen vraag die op afwezige informatie lijkt te rusten. De volgende vergelijking kan een beeldmodel op dezelfde afbeeldingen beoordelen naast de volledige transcriptie; bij fysieke verpakkingen blijven categorie, variant en bron afzonderlijke controles.

## Herhalen

Met de bestaande lokale proefbundel, de bestanden uit [de downloadproef](MMARCO-DOWNLOADPROEF.md), Playwright 1.58.2 en Chromium 158.0.8127.0:

```sh
node ocr-vraagproef.mjs /pad/naar/proefbundel /pad/naar/mmarco-model
```

40 afbeeldingen, Tesseract.js 6.0.1 met Nederlands taalbestand en segmentatiemodus 6. Het model draaide in Chromium via WASM, met nul gewichtsverzoeken vóór de expliciete download en alleen toegestane statische paden in deze lokale test. Geen foto, OCR-tekst of selectie is via het netwerk verstuurd. De mediaan van alleen OCR was 47 ms op deze desktopopstelling. Geen echte telefoon, fysieke verpakking, gecontroleerd bronantwoord of live website getest.
