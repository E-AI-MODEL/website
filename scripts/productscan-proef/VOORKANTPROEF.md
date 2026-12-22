# Productscan: vragen vanaf de voorkant

De besloten proef maakt onderscheid tussen **een bruikbare vraag** en **een antwoord over deze verpakking**.

- De camera laat de gebruiker eerst merk en variant groot in beeld brengen. Lokale OCR probeert drie uitsneden. Bij voldoende zekerheid en exact gelezen `Robijn Color` verschijnen twee vraagknoppen. De OCR-tekst is geen bewijs van een barcode, inhoud of formule. Onder deze route worden alleen vaste vraag-ID’s gebruikt; geen model verzint namen, antwoorden of adviezen.
- Tik op een vraag en de proef vraagt gericht om een foto met barcode en variantnaam. Geen foto, OCR-gegevens of barcode gaan naar een server. Een nieuw beeld wist de vorige staat. De variant- en broncontrole blijven dezelfde als voorheen: barcode en variantnaam uit hetzelfde beeld, precies één vertrouwd record, en bij tonen én antwoorden een geldige, actuele bron. De familienaam geeft daar geen rechten. Een geneesmiddel krijgt geen antwoorden.
- De [fabrikantpagina](https://www.robijndoetdewas.nl/producten/wasmiddel-vloeibaar/color.html) was alleen de herkomst van het proefbeeld en de familienaam. Het beeld vermeldt 22 wasjes; de pagina noemt 24. Daarom is geen echte variant goedgekeurd en verschijnt geen dosering, temperatuuradvies of hoeveelheid uit die pagina. Het leveranciersbeeld is niet in deze repo opgenomen.

## Gemeten

Op een publiek fabrikantbeeld las de gerichte uitsnede beide grote woorden; een eerdere brede uitsnede deed dat niet. In Chromium op desktop verschenen de twee vragen zonder barcode bij vensterbreedtes 390 en 1280 px in respectievelijk ca. 1,3 en 0,8 s. Dat is één gecontroleerde uitsnedeproef, geen meting van telefoons of winkelfoto's. De daaropvolgende volledige bronroute is apart gecontroleerd met een duidelijk fictief proefetiket en ingetrokken testbron. Beide runs zagen nul verzoeken buiten de testserver en nul verzoeken met een body. 26 Node-tests geslaagd.

De publieke productcatalogus van deze branch blijft leeg; er is geen livegang. De browserproef gebruikt voor vragen een beperkte vaste lijst als nulmeting. Een generatief model mag hooguit toegestane vraag-ID’s rangschikken nadat het heeft aangetoond dat het meerwaarde heeft en kan weigeren; nooit feiten of gebruiksadvies leveren.
