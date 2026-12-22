# Een passage is nog geen bewijs voor een vraag

Kan Productscan in gelezen etikettekst aanwijzen waarom een vraag past? We vergeleken een regel voor herkenbare woorden of eenheden met een lokaal model dat een letterlijk tekstfragment aanwijst. Het model krijgt alleen fictieve etikettekst en vooraf gekozen vragen. Dit is geen antwoordfunctie voor bezoekers.

| Nieuwe voorbeelden | Vaste regels | XLM-R met onthoudgrens |
|---|---:|---:|
| Exacte passage bij passend etiket | 4/4 | 0/4 |
| Onterechte selectie bij ontbrekende informatie | 6/8 | 0/8 |

De modelgrens wees alles af. Die nul onterechte selecties betekent hier dus ook nul bruikbare selecties. Zonder die grens gaf het model alle vier gezochte passages letterlijk terug, maar bij een brillendoos met een **aluminium behuizing** wees het dat materiaal ook aan als antwoord op de vraag over de **voering**. Het scoorde dat verkeerde fragment hoger dan alle vier juiste fragmenten. Een hogere of lagere grens kan dat in deze proef niet oplossen. Ook pakten beide benaderingen informatie over vergelijkbare maar verkeerde zaken, zoals liters van een afgebeelde emmer in plaats van de gieter.

**Besluit:** niet aansluiten. Gebruik een passage alleen als het onderwerp én de eigenschap overeenkomen, en houd de gecontroleerde bronroute apart. Leg de volgende proef vooral op voorwerpen en eigenschappen met verwisselbare waarden, zodat die controle niet alleen op toevallig goede voorbeelden slaagt.

## Meting herhalen

- [Oorspronkelijk model](https://huggingface.co/deepset/xlm-roberta-base-squad2-distilled), [ONNX-export](https://huggingface.co/onnx-community/xlm-roberta-base-squad2-distilled-ONNX/tree/484112fae76dde6ad01b640192d559cbc2d488e1) met gewichten van 278.655.643 bytes, SHA-256 `7e9eb6a4b524a076b137eb976d0457378216e195b218a4d63fd6f4f694bc26cc`. De export is alleen een onderzoeksproef.
- Zes afstelgevallen, twaalf nieuwe gevallen in vier andere families. Vóór uitvoering vastgelegd: SHA-256 `ba1a87392fd5883033f24a482c0e91ba56f02b60598cf677883b07b639a30e50` van `span-qa-cases.mjs`. De controle gebruikt letterlijke overeenkomst; een onvolledige hoeveelheid zoals ‘12’ in plaats van ‘12 stiften’ telt niet als correct.
- Ruwe scores: beste toegestane start-/eindcombinatie min de score voor geen antwoord (CLS). Een fragment moet ook letterlijk voorkomen. Drempel alleen op afstelgevallen gekozen: 12, bij 0/3 bruikbare en 0/3 onterechte selecties. Niet achteraf bijgesteld.
- Chromium 158.0.8127.0 / WASM: 4.969 ms laden en 2.139 ms voor 18 paren. Alleen zeven toegestane statische paden na starten, geen verboden verzoeken. Geen telefoon-, productie- of onafhankelijke proef.
- Uitvoeren: `node span-qa-browser.mjs /pad/naar/modelbestanden`, met dezelfde browserafhankelijkheden als de eerdere proeven.
