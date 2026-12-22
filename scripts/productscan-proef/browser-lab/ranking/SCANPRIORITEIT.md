# Welke vraag komt eerst na alleen een foto?

De gebruiker geeft geen zoekopdracht. Na herkenning krijgt de proef alleen de variant en een vooraf nagekeken productnotitie. Alle aangeboden vragen hebben al een antwoord. We meten of het browsermodel de vraag over de afwijkende productvoorwaarde vooraan zet, niet of het die voorwaarde uit een fysieke foto kan halen. Veiligheidsvragen staan los van deze rangschikking.

- Nieuwe fictieve set `scan-priority-v1.json`: twaalf varianten uit vier families, drie vragen per variant, twee invoervolgordes. Verwachte keuzes vastgelegd vóór uitvoering. SHA-256 `0125b8a72701d64111cbd6eccdf4a75a06ede9754d30b426d80a0bf955c4bb1c`.
- Het lokale mMARCO-model maakte de juiste eerste keuze in **18 van de 24** invoeren; een vaste volgorde per categorie in **8 van de 24**. De eerste keuze bleef bij omkering in 12 van de 12 gevallen gelijk; in 9 van de 12 gevallen was ze ook in beide volgordes juist.
- Chromium 158.0.8127.0 op desktop, WASM met één thread. Lokaal laden: 3,93 s; mediaan per variant: 166 ms. Geen onverwachte verzoeken of ontbrekende bestanden. Zelfde int8-bestanden (ongeveer 130 MiB inclusief tokenizer) als in [de bronproef](./MMARCO-HOLDOUT.md).
- Reproduceer in dezelfde lokale rankingmap met `node scan-priority-v1-run.mjs`. De runner overschrijft geen bestaande meting.

Geen modelrelease. De test bevestigt dat de bronnotitie signalen bevat die in het categoriegemiddelde ontbreken. De mens die de notitie maakt, kan echter ook de belangrijkste vraag bij de variant vastleggen. Deze proef laat niet zien dat de browserdownload iets toevoegt boven zo'n brongebonden prioriteit. Ze meet geen echte winkelvraag, camera, Android of iPhone.

Bij de volgende vergelijking blijft variantgebonden broncuratie de sterke basis. Onderzoek waar een lokaal model op nieuwe invoer nog wél een probleem oplost, bijvoorbeeld het voorstellen van een zoekkandidaat bij ruis op de voorkant, zonder een variant te mogen bevestigen of een antwoord vrij te geven.
