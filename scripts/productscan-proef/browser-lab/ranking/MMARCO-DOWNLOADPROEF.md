# Model laden na een keuze

Deze proef draait de echte meertalige mMARCO-rangschikker, los van de camera. De vaste producttekst is fictief. Het model rangschikt twee vragen maar maakt geen antwoorden. De proef kiest geen productiemodel.

| Handeling | Waargenomen in Chromium 158 op desktop |
|---|---|
| Pagina openen en model inschakelen met lege browsercache | Geen modelbestand opgehaald. De downloadknop is een aparte keuze. |
| Download kiezen | Drie bestanden, samen 135.703.112 bytes. De passende materiaalvraag komt boven de vraag naar een niet genoemde kabellengte. |
| Pagina heropenen met gevulde cache | Dezelfde rangschikking, zonder een modelbestand opnieuw op te halen. |
| Alleen de gewichten ontbreken | Geen download bij inschakelen. Na een bewuste keuze vraagt de browser alleen het ontbrekende bestand op. |
| Een byte gewijzigd; bestand even groot | Hashcontrole weigert het bestand. De app rangschikt niets en slaat het bestand niet op. Na een nieuwe downloadkeuze werkt de rangschikking weer. |

Geen onverwachte HTTP-verzoeken, muterende verzoeken of ontbrekende runtimebestanden in de proef. Browsercode en de lokale WASM-runtime zijn afzonderlijke bestanden. De checks kijken naar de herkomst, het exacte pakket en de toestemming, niet naar de inhoudelijke kwaliteit van het model. Met een lokale testserver duurde de eerste laadstap 3,15 s; heropening met bestaand model 1,35 s. Dat is geen meting van mobiele downloadtijd, geheugengebruik of Safari.

Gebruik de gepinde modelrevisie en het int8-bestand uit [MMARCO-PROEF.md](MMARCO-PROEF.md). De adapter heeft alleen de twee tokenizerbestanden en de gewichten nodig. Installeer bij de bestaande browserproef Playwright, Chromium en Transformers.js 4.3.2 met ONNX Runtime Web 1.31.0-dev.20260914-8d85527a0. Draai `node mmarco-consent-browser-probe.mjs /pad/naar/models/mmarco`. Zet de modelgewichten niet in Git.

Nog niet gebeurd: op echte telefoons meten, uitzoeken hoe het pakket op de website wordt geleverd en aantonen dat de vraagkeuze beter is dan een gecontroleerde productlijst. De besloten cameracheck bevat deze adapter niet.
