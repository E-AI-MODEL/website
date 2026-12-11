# Qwen3 1,7B: welke etiketregel hoort bij de vraag?

Een passende term kan op de verpakking naast de verkeerde eigenschap staan. Hoort ‘dimmer’ bij de lamp zelf of bij het armatuur? Hoeveel weegt de hond maximaal, niet wat de sluiting in een trekproef hield? De proef liet het browsermodel één van twee regels kiezen, of geen van beide. De twee regels werden ook in omgekeerde volgorde aangeboden.

| Uitkomst | Vaste proefregels | Qwen3 1,7B |
|---|---:|---:|
| Juiste regel of juiste onthouding | 14/16 | 4/16 |
| Juiste regel als er bewijs staat | 6/8 | 2/8 |
| Terecht geen selectie | 8/8 | 2/8 |
| Dezelfde bedoeling correct in beide volgordes | 7/8 | 0/8 |

Alle modelreacties waren geldige cijfers. Toch verwees de keuze zes keer naar een regel terwijl er geen antwoord stond. Bij de dimbare lamp bleef het model ‘1’ kiezen toen de juiste regel naar plaats twee verhuisde. Bij de niet-dimbare lamp wees het juist beide keren niets aan, hoewel de ontkenning expliciet was. De vaste regels misten ‘driekwart liter’; hun voorsprong geldt alleen op deze beperkte proef, met formatspecifieke regels.

**Besluit:** niet aansluiten. Een geldig cijfer en een letterlijke passage zijn beide onvoldoende. Test volgende kandidaten eerst in dezelfde strikte proef, zonder enig effect op de bezoeker.

## Uitvoering

- [Oorspronkelijk model](https://huggingface.co/Qwen/Qwen3-1.7B) en [ggml-org Q4_K_M-export](https://huggingface.co/ggml-org/Qwen3-1.7B-GGUF/tree/daeb8e2d528a760970442092f6bf1e55c3b659eb), Apache-2.0. Bestand: 1.282.439.264 bytes; SHA-256 `d2387ca2dbfee2ffabce7120d3770dadca0b293052bc2f0e138fdc940d9bc7b5`. De exacte modelbytes zijn vóór de run gecontroleerd.
- Acht fictieve situaties, elk met twee volgordes; de lampgevallen zijn geïnspireerd op het proefpaar met fabrikantgegevens maar geen transcripties of actualiteitscontrole. SHA-256 van het vooraf vastgelegde `variant-qa-cases.mjs`: `d9a9bd26955c88643e26b64480ac6fcefcf48687af98a934fa1ddfa4ebd3924c`. Niet bijgesteld na inzage.
- Chromium 158.0.8127.0 op Linux; Wllama 4.0, single-thread WASM, 512 contexttokens, temperatuur 0, no-think-prompt, maximaal vier uitvoertokens. Eerste modelstart 8.454 ms via loopback, eerste vraag 24.322 ms, overige vragen 5.131–8.503 ms. Eén model-GET na de laadknop, nul model-GET's ervoor en geen onverwachte verzoeken. Geen telefoonmeting of werkelijk internet-downloadtempo.
- Twee unit-tests voor de cijferparser en omgekeerde volgorde. Browserproef: `node variant-qa-browser.mjs MODEL.gguf PROFIELMAP`. Gebruik voor de profielmap een plek met ruimte voor ten minste een tweede modelkopie.
