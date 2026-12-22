# Twee aanwijzingen op één etiket

Een etiket kan meerdere vragen rechtvaardigen. Deze proef leest afzonderlijke regels of tekst tussen puntkomma’s als losse aanwijzingen. Het woord ‘en’ onderbreekt een aanwijzing niet. Zowel vaste woordregels als MiniLM kregen dezelfde tekst en dezelfde vooraf toegestane vragen. Beide mochten niets, één vraag of meerdere vragen uitlichten.

| Op 21 nieuwe synthetische etiketvoorbeelden | Vaste woordregels | MiniLM |
|---|---:|---:|
| Alle verwachte vragen, en geen andere | 4/9 | 5/9 |
| Beide vragen bij twee afzonderlijke aanwijzingen | 3/3 | 2/3 |
| Ten onrechte een vraag bij 12 voorbeelden zonder aanleiding | 0/12 | 1/12 |

MiniLM herkende de handmaat in ‘Voor een hand tussen 18 en 20 cm omtrek’. Het koppelde ‘Vingertoppen met extra grip’ ten onrechte aan handwas. De gedeelde voorfilter weigerde in het afstelpanel ook de bruikbare aanwijzing ‘De onderzijde laat geen water door’. Losse aanwijzingen zijn bruikbaar in de proef, maar de modeluitkomst is niet betrouwbaar genoeg om uit te lichten. De gedeelde stopregel is bovendien geen beoordeling van de betekenis van een ontkenning.

**Besluit:** MiniLM niet aansluiten. Meer gelijkenisdrempels afstellen is nu geen prioriteit. Vergelijk een aanpak die per voorgestelde vraag een concrete, passende passage aanwijst en expliciet onderscheid maakt tussen een ontkenning, ontbrekende informatie en een aanwijzing die de vraag wel relevant maakt. Antwoorden blijven uit toegelaten bronnen komen.

## Opzet

Twaalf afstelgevallen in twee productfamilies, daarna 21 vastgelegde controlegevallen in drie andere families. Etiketten, bronstatus en vragen zijn fictief. SHA-256 van `label-span-cases.mjs` vóór uitvoering: `a394772512d9a8201b09f9760b22672591d597174e84117ca0b1e005cc68ea09`. Geen aanpassing na het zien van de score. De vaste woordregels vormen een eenvoudige controle, geen op echte producten afgestemde oplossing.

Zelfde [MiniLM q8-export](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/tree/2c4055b12046f11709e9df2c122e59ffbdc2f900) als in de vorige proef (118.308.126 bytes). Drempels alleen op het afstelpanel gekozen: score ≥ 0,55 en verschil ≥ 0,18. Met Chromium 158.0.8127.0 op WASM: 4.345 ms laden, 693 ms voor 34 teksten. Geen modelverzoeken vóór de startknop en geen verboden netwerkverzoeken. Dit is geen fysieke telefoonproef, productcatalogus of productiecontrole.

Uitvoeren met de bestaande browserafhankelijkheden: `node label-span-browser.mjs /pad/naar/modelbestanden`.
