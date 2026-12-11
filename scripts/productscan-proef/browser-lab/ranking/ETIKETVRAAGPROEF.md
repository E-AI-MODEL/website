# Vraagkeuze bij een onbekend etiket

Kan de lokale mMARCO-rangschikker na het lezen van een Nederlands etiket de beste vervolgvraag kiezen, zonder te doen alsof het exacte product bekend is?

## Proef

Veertien vooraf vastgelegde, fictieve OCR-uitkomsten: acht met een onderscheidend detail over sap en zes buiten de proef (zoals tegenstrijdige tekst, medicijnsignaal of onvoldoende OCR-zekerheid). Een vaste selectie bepaalt of het model wordt aangeroepen. Het model rangschikt maximaal vier bestaande vragen en levert geen productidentificatie of antwoord. De proef start ná OCR; de camera en publieke website zijn niet aangepast.

| Route | Juiste eerste vraag (8) | Geen vraag buiten scope (6) |
|---|---:|---:|
| Vaste volgorde | 2 | 6 |
| mMARCO, originele volgorde | 6 | 6 |
| mMARCO, omgekeerde volgorde | 6 | 6 |
| Enkele trefwoorden, achteraf op dezelfde set | 8 | 6 |

Omgekeerde invoervolgorde gaf op alle acht gevallen dezelfde eerste vraag. Het model koos bij «met koolzuur» smaak in plaats van bruis, en bij «smaak van groene appel» juist bruis. De zes weigeringen komen door vaste regels, niet door het model. De trefwoordvergelijking is achteraf toegevoegd: dit is geen prestatiemeting op nieuwe etiketten.

Chromium 158 met echte ONNX/WASM-inferentie: drie bekende modelbestanden (135,7 MB), geen download vóór de downloadknop en geen onverwachte netwerkverzoeken. Voorbereiding 3,8 s op loopback; 16 rangschikkingen samen 1,6 s. Dit zijn geen mobiele of internetsnelheden. De aparte toestemmingsproef voor cachehergebruik en een beschadigd modelbestand slaagt nog.

**Besluit:** niet aansluiten op de cameraversie op basis van deze proef. Het model verslaat een vaste volgorde, maar de eenvoudige achterafvergelijking zet de meerwaarde opnieuw ter discussie. Een beslissende proef vergelijkt op ongeziene verpakkingen met vooraf bevroren vragen en een serieuze vaste basis. Zonder exacte variant en goedgekeurde bron geeft de app geen antwoord.

Reproductie met het eerder vastgelegde modelpad, Transformers.js, ONNX Runtime en Playwright: `PRODUCTSCAN_FRONT=1 node mmarco-consent-browser-probe.mjs MODEL_DIR`. Zonder de variabele draait de bestaande toestemmingsproef.
