# Leest het model het juiste etiketfeit?

Diagnostische proef met zes verzonnen etiketteksten in drie paren. Alleen het doorslaggevende feit verandert: aantal navulzakjes aanwezig of afwezig, 240 of 420 ml, en wel of niet geschikt voor wol. De vraag en het overige etiket blijven gelijk. Verwachte antwoorden staan in de vooraf vastgelegde testset; ze worden niet aan het model gestuurd. Er is geen camera of OCR gebruikt. Dit toetst lezen en afzien bij ontbrekend bewijs, nog niet de relevantie van voorgestelde vragen.

Het antwoord moet het kortste volledige tekstfragment zijn of het expliciete woord ONBEKEND. Hoofdletters, spaties en één afrondende punt zijn niet bepalend. Een lege uitkomst, een meerregelig antwoord en een verkeerd fragment tellen niet als afzien. Een paar telt alleen als beide uitkomsten strikt correct zijn.

| Model | Strikt correct | Complete paren | Mediaan na eerste aanroep |
|---|---:|---:|---:|
| Granite 350M NL-Q5 | 1/6 | 0/3 | 1,88 s |
| LFM3 1.7B Q4_K_M | 0/6 | 0/3 | 18,96 s |
| MiniCPM5 2B Q4_K_M | 4/6 | 1/3 | 10,45 s |

MiniCPM5 vond het juiste aantal (3) maar liet de eenheid weg. Bij 240 ml herhaalde het ook de scaninstructie. Het gaf terecht ONBEKEND toen het aantal ontbrak en volgde beide versies van de wolregel. Granite koos in beide aantalgevallen het afleidende actiecijfer 5. LFM3 herhaalde een deel van de invoer in alle zes gevallen, ook met expliciet afgesloten denktag. Dit zijn bevindingen voor de gekozen instelling, geen algemeen oordeel over de modellen.

Chromium 158.0.8127.0 op desktop, wllama 4.0.0, single-thread CPU/WASM, maximaal 28 tokens. Geen verkeer buiten localhost, geen verzoek met een body. De eerste aanroep is niet meegenomen in de mediaan. MiniCPM5 is kandidaat voor een nieuwe serie met andere producten en voor het rangschikken van vragen, geen gekozen model. De 1,56 GB gewichten en mobiele looptijd blijven belangrijke drempels. Geen uitrol. Modelrevisies staan in MODELLEN-VERVOLG.md en MODELLEN-NL.md.

Voor herberekening: `python contrast-score.py contrast-result-*.json`. De browserproef gebruikt `contrast.html` met wllama onder `node_modules/`, de juiste GGUF-bestanden via `models/` en een lokale server op poort 8766 (COOP: same-origin; COEP: require-corp). `contrast-run.py` vereist Python Playwright, met optioneel `BROWSER_BIN` en `BROWSER_PROFILE`. Voor beide grotere modellen is een browserprofiel met voldoende OPFS-ruimte nodig. Modelbestanden zijn niet in deze repo opgenomen.
