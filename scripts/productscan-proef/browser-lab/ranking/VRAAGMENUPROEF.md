# Vraagmenu zonder bekende gebruikersintentie

Een verpakking kan aanleiding geven tot meer dan één vraag. Als het etiket niets onderscheidends toont, is een neutraal menu beter te verantwoorden dan één vraag naar voren schuiven.

De regels en zestien fictieve etiketteksten zijn vóór de run vastgelegd. De proef start ná OCR. Bij één aanwijzing telt de eerste vraag; bij twee tellen de eerste twee in om het even welke volgorde. Zonder aanwijzing telt het neutrale menu. Onvoldoende leesbare, tegenstrijdige of uitgesloten voorbeelden krijgen geen menu. Dit meet niet welke vraag mensen werkelijk zouden kiezen.

| Route | Eén aanwijzing (7) | Twee (2) | Neutraal (2) | Uitgesloten (5) |
|---|---:|---:|---:|---:|
| Vaste volgorde | 1 | 0 | 2 | 5 |
| Bevroren regels | 4 | 2 | 2 | 5 |
| mMARCO | 4 | 1 | 0 | 5 |
| mMARCO alleen bij één expliciet regelsignaal | 2 | 2 | 2 | 5 |

Het model herkende twee parafrases die de regels misten («licht tintelend» en «een kwart van een liter»), maar rangschikte bij een duidelijke inhoudsaanduiding en bij een smaakbeschrijving de bruisvraag hoger. Op beide neutrale etiketten zette het die vraag ook bovenaan. De vijf uitsluitingen stammen uit vaste invoercontrole, niet uit modelonthouding. Omgekeerde kandidaatvolgorde veranderde geen enkele eerste modelvraag. Model onbeschikbaar valt in de hybride route terug op de regels.

Chromium 158, lokaal ONNX/WASM, 135,7 MB modelbestanden na expliciete download, geen onverwachte verzoeken. Voorbereiding 3,9 seconden op loopback; 22 rangschikkingen samen 2,1 seconden. Geen smartphone, camera, echt etiket of bronantwoord getest.

**Besluit:** mMARCO niet inzetten als standaard voor onbekende etiketten. De parafrasewinst is te smal en gaat ten koste van expliciete aanwijzingen en neutrale gevallen. In een volgende proef moet een model vooral impliciete varianten herkennen zonder duidelijke aanwijzingen te overschrijven; de bron bepaalt nog steeds of er een antwoord getoond mag worden.

Reproductie: `node question-menu-browser-probe.mjs MODEL_DIR`, met dezelfde gepinde bestanden als de toestemmingsproef. SHA-256 vóór de run: regels `96af3a4b1c5b14c778c6fdac678e636554cc7e566d41fc0287d5c0d05c22a785`, gevallen `b794e4e3fef27596a885c6ad763700e92ac1f2181936df4052079854c8fb68c8`.
