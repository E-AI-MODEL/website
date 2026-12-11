# Vraagkeuze met voorbeelden in plaats van alleen vragen

Vergelijk hetzelfde Nederlandse vraagmenu met twee manieren om het kleine meertalige E5-model te gebruiken. Eén vergelijkt etikettekst rechtstreeks met de vier vragen. De andere vergelijkt met drie korte voorbeeldfragmenten per vraag. De fragmenten komen uit de eerdere testtaal, niet uit de score-uitvoer van deze run. De zestien fictieve gevallen zijn ongewijzigd uit de vorige proef. Dit is een vergelijking op dezelfde set, geen nieuw onafhankelijk resultaat.

| Route | Eén aanwijzing (7) | Twee (2) | Neutraal (2) | Uitgesloten (5) |
|---|---:|---:|---:|---:|
| Bevroren regels | 4 | 2 | 2 | 5 |
| mMARCO | 4 | 1 | 0 | 5 |
| E5 met alleen vraagteksten | 4 | 0 | 0 | 5 |
| E5 met voorbeeldfragmenten | 5 | 1 | 0 | 5 |
| E5 met voorbeeldfragmenten, alleen bij één expliciete aanwijzing | 3 | 2 | 2 | 5 |

De voorbeeldvariant herkende «zet na gebruik koud weg» en «een kwart van een liter», waar de regels geen aanwijzing zagen. Ze miste «licht tintelend» en zette smaak boven inhoud bij «25 cl». Bij een etiket zonder onderscheidend detail leverde het model uit zichzelf geen neutraal menu. Uitsluitingen komen uit dezelfde vaste toegangscontrole; geen bewijs van modelonthouding. Omgekeerde kandidaatvolgorde veranderde geen eerste keuze.

Chromium 158, lokaal ONNX/WASM. De [MIT-modelkaart](https://huggingface.co/intfloat/multilingual-e5-small) beschrijft voorvoegsels en normalisatie. De [gepinde browserexport](https://huggingface.co/Xenova/multilingual-e5-small/tree/761b726dd34fb83930e26aab4e9ac3899aa1fa78) vroeg 135,1 MB model- en tokenizerbestanden, pas na expliciete download. Geen onverwachte verzoeken. De voorbeeldvariant deed 22 rangschikkingen in 3,4 s op loopback; dit is geen toestelmeting. De mMARCO-toestemmingsproef slaagde opnieuw na hergebruik van de adapter.

**Besluit:** geen E5 als standaardmenu. Vaste vragen en een gecontroleerde productbank blijven de basis. De volgende waardetoets moet laten zien of een model netto iets toevoegt als tweede lezer van onduidelijke tekst, zonder bevestigde aanwijzingen te overschrijven of een bronantwoord vrij te geven.

Reproductie: `node question-menu-browser-probe.mjs MODEL_DIR examples`; vervang `examples` door `questions` voor de versie zonder voorbeelden. Zonder derde argument draait mMARCO met zijn eigen modelmap.
