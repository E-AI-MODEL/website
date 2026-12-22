# Dezelfde Nederlandse labels rechtstreeks uit beeld gelezen

Leest een klein beeldmodel méér van een verpakking dan OCR? Deze proef laat [SmolVLM-256M-Instruct](https://huggingface.co/HuggingFaceTB/SmolVLM-256M-Instruct/tree/d039ab0d4b9311b617e8ffec1d06c8464364aeb3) de twee regels van dezelfde acht fictieve etiketten als in de [OCR-proef](OCR-VRAAGPROEF.md) overschrijven. De foto gaat rechtstreeks naar het beeldmodel. We vergelijken dezelfde scherpe en kleine versies, zonder de vraagtekst of het juiste antwoord mee te geven.

De modelopdracht is in het Engels, met expliciete instructie om de Nederlandse tekst letterlijk te kopiëren en een onleesbare regel als vraagteken te markeren. De proef meet dan twee dingen: of beide regels letterlijk terugkomen, afgezien van hoofdletters en leestekens, en wat de bestaande vraagregels met het transcript zouden doen. Dat tweede is een offline diagnose, geen vrijgavecontrole of antwoord.

## Uitkomst

| Beeld | SmolVLM: beide regels juist | OCR: beide regels juist | Passende eerste vraag na SmolVLM / OCR + mMARCO |
|---|---:|---:|---:|
| Scherp | 0/8 | 8/8 | 0/4 tegenover 3/4 |
| Klein drukwerk | 0/8 | 0/8 | 0/4 tegenover 2/4 |

De vraagscore telt alleen de vier afbeeldingen per conditie met een beoogde vraag. Bij klein drukwerk liet de OCR-proef ook alle vier uitgesloten voorbeelden ten onrechte door. SmolVLM liet geen uitgesloten voorbeeld door, maar evenmin één van de acht positieve voorbeelden. Dat is geen aanwijzing dat het model een afwijzing onderbouwde. Het gaf bijvoorbeeld bij een scherpe '240 ml' ook niet-afgedrukte '2000 ml' en las een variantnaam verkeerd of liet die weg.

De volledig lokale Chromium-uitvoering gebruikte één WASM-thread en één beeldtegel per foto. Met standaard opdeling in tegels kwam in de korte eerste poging geen volledig voorbeeld terug; die poging is gestopt en niet gescoord. Met één tegel duurde een voorbeeld 8,8–19,3 seconden, mediaan 9,85 seconden. Na de downloadknop duurde modelinitialisatie inclusief levering vanaf loopback ongeveer 3 seconden; dat is geen internetdownloadmeting. De browser deed alleen twaalf toegestane bestandverzoeken en verstuurde geen foto, transcript of resultaat.

**Besluit:** dit model vervangt OCR niet. Ook OCR mag bij een onvolledig etiket geen betrouwbaar antwoord suggereren. De volgende modelproef richt zich op de stap ná het lezen: een lokale taalcomponent moet bij een voldoende zekere productidentificatie aantoonbaar een relevantere vraag kiezen dan de vaste volgorde, zonder een variant of bron te verzinnen.

## Uitvoeren

Gebruik Transformers.js 4.3.2 met ONNX Runtime Web 1.31.0-dev.20260914-8d85527a0 en Playwright/Chromium. De modelbestanden zijn gepind op `d039ab0d4b9311b617e8ffec1d06c8464364aeb3`, onder Apache-2.0. Decoder en tokengewichten gebruiken q4, de beeldencoder int8. De negen modelbestanden zijn samen 297.936.901 bytes (297,9 MB), zonder de runtime. Controleer de bestanden met `sha256sum -c beeld-model.sha256` vanuit de map waarin `model/` staat.

```sh
node ocr-vraagproef.mjs /pad/naar/proefbundel /pad/naar/mmarco-model > ocr-resultaat.json
node beeld-vraagproef.mjs model > beeld-resultaat.json
node beeld-vraagproef-analyse.mjs beeld-resultaat.json ocr-resultaat.json
```

Dit is een loopback-proef, geen productimplementatie. Modelbestanden worden pas aangevraagd na de knop; deze opstelling gebruikt geen browsercache voor de grote bestanden. Er zijn geen echte verpakkingen, mobiele toestellen of publieke bronantwoorden getest.
