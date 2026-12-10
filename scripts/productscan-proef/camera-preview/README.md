# Camera-interface: besloten proef

Het pad is foto kiezen → barcode lezen → etiket lezen → bron controleren → vraag aantikken. De camera-adapters werken lokaal; de vaste bronlijst wordt op hetzelfde domein gelezen zonder product-, foto- of gebruikersinformatie in het verzoek. Er is hier nog geen bijbehorende modeldownloadknop: de modellen draaien in de afzonderlijke browserproef, want er is nog geen winnaar.

De meegeleverde catalogus is leeg. Testgegevens horen alleen in een isolatiekopie en zijn geen productgegevens. Laat `barcode-local.mjs` en de OCR-bestanden voorbereiden via `../browser-lab/prepare.sh ocr-only`. Serveer op de proefserver met `connect-src 'self'`; gebruik geen publieke uitrol voor dit concept. De publieke Robijn-afbeelding is niet in Git opgeslagen.

## Getest op desktop-Chromium 158

Op 390 en 1280 pixels daadwerkelijk doorgeklikt. Zonder leesbare barcode geeft de echte Robijn-voorkant geen vragen. Met een volledig fictieve heldere EAN- en etiketfixture opent de tikvraag de goedgekeurde fictieve bron. Nadat de aparte bronlijst is bijgewerkt, weigert dezelfde reeds geopende sessie een nieuwe tik en verwijdert ze de vragen. Beide maten: nul externe HTTP-verzoeken en nul verzoeken met een body gemeten. Dit zijn geen telefoontoetsen en geen controle van echte inhoudelijke productantwoorden.

Claude deed een onafhankelijke beoordeling met samenvattingen van de broncode, niet met volledige bron of browserbewijs. De controle dat een ingetrokken bundel in een warme sessie nog kon gelden tot zijn afloopdatum is als concrete regressie verwerkt: de vaste bronlijst wordt vóór het tonen van vragen en bij de tik gecontroleerd. De twee adapters krijgen dezelfde onveranderlijke beeldopname; conflicterende varianttekst weigert. Een SHA-256-check is geen vervanging van bronbeoordeling of een gemeten privacycontrole. 
