# Kan E5 aanvullen als de vaste regels niets vinden?

De browser gebruikt E5 alleen bij een scherp genoeg fictief sapetiket zonder expliciete aanwijzing uit de vaste regels. Het model mag dan één bestaande vraag naar voren schuiven, of het menu ongemoeid laten. De vraag is geen productclaim; antwoorden en vrijgave blijven buiten deze proef.

Op zeven kalibratieteksten kiezen we vooraf de laagste scoreafstand tussen nummer één en twee die minstens twee juiste suggesties en nul onjuiste geeft. Dit resulteerde in 0,02076, met drie juiste aanvullingen. Die grens werd vervolgens ongewijzigd toegepast op dertien andere fictieve teksten.

| Uitkomst op nieuwe teksten | Met vaste scoregrens | Model kiest altijd als het wordt aangeroepen |
|---|---:|---:|
| Juiste aanvulling bij impliciete aanwijzing (4) | 2 | 3 |
| Verkeerde aanvulling bij impliciete aanwijzing (4) | 0 | 1 |
| Suggestie bij neutraal, wel modelgeschikt etiket (4) | 1 | 4 |
| Niet naar model bij onvoldoende leesbaar, ander product of medicijnsignaal (3) | 3 | 3 |
| Bestaande expliciete aanwijzingen ongemoeid (2) | 2 | 2 |

Het model kreeg bij «terug in de koeling» en bij een frisse appeltoon de beoogde vraag bovenaan. Bij een recyclingtekst over een plastic fles rangschikte het echter de inhoudsvraag bovenaan, met een hoger verschil dan bij één van de juiste aanvullingen. Met deze score alleen is er dus geen betrouwbare scheiding. Dit is een kleine fictieve test, geen schatting van foutpercentages in gebruik.

Chromium 158, lokaal ONNX/WASM. Dezelfde opt-in en drie E5-modelbestanden (135,1 MB), geen onverwachte netwerkverzoeken. Voorbereiding 3,9 seconden; vijftien classificaties samen 0,54 seconde op loopback. Geen camera, werkelijk etiket, antwoord of telefoon getest.

**Besluit:** E5 ook niet inzetten als automatische tweede lezer op basis van deze scoregrens. Een volgende kandidaat moet inhoudelijke meerwaarde én goed gedrag op tekenende maar irrelevante verpakkingsinformatie aantonen; de neutrale basis blijft de controle.

Reproductie: `node second-reader-browser-probe.mjs MODEL_DIR`. Kalibratie- en toetsgevallen vóór uitvoering vastgelegd in `second-reader-cases.mjs`, SHA-256 `0346c4f4b2b146ba2144fbc881f14f5733ba3312540d281b8fe1e18e19b10455`.
