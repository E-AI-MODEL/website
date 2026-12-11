# Kan een lokaal model een slecht gelezen verpakking beter vinden?

Na lokale OCR kan een zoeker één kandidaat voorstellen of zich onthouden. Dit is alleen bedoeld om de gebruiker bij een nieuwe foto te helpen. Een kandidaat bevestigt geen barcode, uitvoering of bron en geeft nooit een antwoord vrij.

Voor deze proef kreeg de zoeker een kleine, vooraf gekozen productgroep. Dat is een gunstige voorwaarde: zonder bekende productgroep komt er in de praktijk nog een stap bij. De teksten bootsen Nederlandse OCR-fouten na. Het zijn geen OCR-uitkomsten van echte foto's.

- `identity-noise-v1.json`: twee merken/productgroepen voor afstelling, vier andere voor de toets. Acht afstelgevallen, zestien toetsgevallen, telkens in twee volgordes. SHA-256 `49bcb05484d9ae4edf3e730e8d2dce4c8f04610ad23b1c1660bee241cdedee25`.
- Vergeleken: lokaal mMARCO-int8 en genormaliseerde tekenafstand. Beide mogen niets kiezen. De grenzen zijn voor de afstelset zo gekozen dat geen ongeldige kandidaat werd gegeven; de toets is daarna uitgevoerd zonder bijstellen.
- Model: **20/32 juist**, waarvan 6/16 juiste voorstellen. Eén toetsgeval zonder merk werd in beide volgordes toch aan een specifiek product gekoppeld (2/16 fout op negatieve invoeren).
- Tekenafstand: **20/32 juist**, waarvan 4/16 juiste voorstellen en geen van de 16 negatieve invoeren onterecht gekoppeld. Beide missen veel wel vindbare varianten. De twee volgordes zijn geen onafhankelijke gevallen.
- Desktop Chromium 158.0.8127.0, WASM, één thread, model 64 ms mediaan tijdens de toetsronde en 2,41 s lokale modelstart. Geen onverwachte verzoeken of ontbrekende bestanden. Geen iPhone, Android of net gemeten verpakking.

Het model wint hier niet van een veel kleinere oplossing. Het doet bij drie afzonderlijke toetsgevallen een juist voorstel, tegen twee voor de regelzoeker maar accepteert ook één geval waarin het merk geheel ontbreekt. De korte modelstart is bovendien gemeten met lokaal aanwezige bestanden, niet met de eerste download. Deze richting verandert de huidige app daarom niet.

Reproduceer in dezelfde lokale rankingmap als de [bronproef](./MMARCO-HOLDOUT.md): `node identity-noise-v1-run.mjs calibration` en vervolgens `node identity-noise-v1-run.mjs holdout`. De runner overschrijft geen bestaande meting.
