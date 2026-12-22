# Vraagselectie bij een uitgesproken bedoeling

Een etiket kan aantonen welk product het is, maar vertelt niet welke vraag de gebruiker wil stellen. Deze proef geeft het lokale model daarom alleen een korte, expliciete bedoeling en twee vragen die voor die fictieve variant vooraf zijn toegestaan. Het model vergelijkt de betekenis van de teksten. Het kan een toegestane vraag kiezen, maar haalt geen nieuwe productfeiten op en geeft geen antwoord.

Kalibratie en controle gebruiken verschillende productfamilies. De drempel komt uit twaalf kalibratiegevallen; de aparte controlegroep bevat achttien gevallen. Beide methoden houden de volgorde neutraal bij geen bedoeling, een expliciete ontkenning, twee vragen tegelijk of een ontbrekende bron voor een kandidaat. De woordgrens voor ‘én’ werkte in de eerste run niet. De herhaling corrigeert die gesignaleerde parserfout, gebruikt dezelfde set en geldt daarom niet als een definitieve blinde validatie.

| Proef op de controlegroep | Juiste eerste vraag (6) | Onterecht een vraag gekozen (12) |
|---|---:|---:|
| Vaste woordregels | 2 | 0 |
| Lokaal MiniLM met drempel uit kalibratie | 3 | 1 |

MiniLM herkent de bedoeling van ‘Waar laat ik hem zodra de verpakking open is?’ beter, maar verwijst bij ‘Kan ik het licht dimmen?’ ten onrechte naar buitengebruik. De fout kreeg een sterkere overeenkomst dan de juiste keuzes. **Niet aansluiten op Productscan.** De volgende proef moet kunnen herkennen dat geen van de aangeboden vragen past, niet alleen bepalen welke het meest op de invoer lijkt.

Uitgevoerd in Chromium 158 op desktop, WASM met één thread. Voor de eerste klik werden geen modelbestanden geladen; daarna alleen toegestane statische loopbackpaden. Eerste lokale laadstap 3,15 s; 38 unieke teksten in ongeveer 0,78 s. Geen beeld, cacheheropening, fysieke telefoon of echte bron getest. Dit is een meertalige semantische encoder, geen generatief model.

Model: [Xenova/paraphrase-multilingual-MiniLM-L12-v2](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/tree/2c4055b12046f11709e9df2c122e59ffbdc2f900), gepinde ONNX q8-export. Modelbestand 118.308.126 bytes, SHA-256 `66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc`. Controleer alle bestanden met `sha256sum -c semantic-model.sha256` vanuit de modelmap. Download de tokenizer/configuratie van dezelfde revisie; vier kleine bestanden inclusief tokenizer zijn samen 17.084.362 bytes. Gebruik de proefafhankelijkheden uit Productscan workbench en voer `node semantic-browser-probe.mjs MODELMAP` uit. Gewichten horen niet in Git.
