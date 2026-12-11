# GTE vergeleken met mMARCO

**Besluit: GTE niet meenemen naar de Productscan-toestelproef.** De grotere download levert in deze proef slechtere prioritering op. Dit zegt niets over andere toepassingen of over de kwaliteit van Nederlands in het algemeen.

| Dezelfde twaalf fictieve varianten, twee volgordes | GTE int8 | mMARCO int8 |
|---|---:|---:|
| Juiste eerste vraag | 12/24 | 18/24 |
| In beide volgordes goed | 6/12 | 9/12 |
| Mediaan per rangschikking na laden (desktop) | 645 ms | 166 ms |
| Gewichtbestand | 340.858.200 B | 118.620.017 B |

De vaste categorievolgorde haalt 8/24. De referentie is een vooraf gekozen vraag bij een fictieve bronnotitie, geen oordeel van eindgebruikers en geen bewijs tegenover een echte productcurator. De tijdvergelijking gebruikt twee lokale runs in dezelfde desktopbrowserengine, maar is geen gelijktijdige prestatietest en geen schatting voor mobiel. GTE heeft daarnaast een tokenizer van 17.082.999 B; de vijf modelbestanden samen zijn 357.945.081 B, exclusief runtime. De gemeten start van 2.506 ms gebruikt al lokaal aanwezige bestanden, niet een download over mobiel internet.

De [maker](https://huggingface.co/Alibaba-NLP/gte-multilingual-reranker-base) vermeldt Apache 2.0. De [ONNX-export](https://huggingface.co/onnx-community/gte-multilingual-reranker-base/tree/5807a06097ed1e68331fec2201751ccaf356d96b) is vastgezet op revisie `5807a06097ed1e68331fec2201751ccaf356d96b`. Het int8-bestand is lokaal geverifieerd tegen het LFS-kenmerk `ccf51dba7f8aa9205753761cfaa68c55f741792501463a3bf25d7e5bcdac7c35`. Geen modelbestanden in de repo.

Met Transformers.js 4.3.2 weigert de automatische modelkiezer modeltype `new`. De proef gebruikt alleen de lokale tokenizer van Transformers.js, met expliciete token-type-IDs conform het geëxporteerde model, en voert de ONNX-grafiek rechtstreeks uit in ONNX Runtime Web 1.31.0-dev.20260914-8d85527a0 (WASM, één thread). De proef draaide in Chromium 158.0.8127.0 met uitsluitend toegestane loopbackbestanden en zonder onverwachte verzoeken; niet op een fysieke telefoon.

Reproduceren: plaats `config.json`, `tokenizer.json`, `tokenizer_config.json`, `special_tokens_map.json` en `onnx/model_int8.onnx` uit die revisie onder `models/gte/`. Gebruik Playwright 1.58.2 en @sparticuz/chromium 158.0.1 met bovengenoemde runtime. Draai `node gte-priority-probe.mjs` in een aparte werkkopie zonder bestaand resultaatbestand. De proef weigert een gewijzigde testset.
