# Van gelezen verpakking naar bronantwoord

De proef vraagt om één afbeelding met een barcode en een variantnaam. Chromium las beide met ZXing en Tesseract.js. Bij het fictieve 'Testmerk Kleur 22' verschenen twee vragen, met de veiligheidsvraag eerst. Na een tik verscheen de proeftekst met bronlink. Dezelfde barcode met 'Testmerk Kleur 24' leverde geen vragen op.

Na het eerste getoonde antwoord trok de proefserver de bron in. Een tweede tik verwijderde het oude antwoord, de link en de vragen. Ook opnieuw scannen gaf geen antwoord, zowel na intrekking als bij een onbereikbare bronlijst.

De browser vroeg de bronlijst zes keer op via hetzelfde pad, zonder cookies, referrer, queryparameters of upload. De proef blokkeerde ieder ander dan toegestaan statisch verkeer. De brontekst, productvariant en goedkeuring zijn fictief. Ze bestaan alleen in het geheugen van de loopback-proefserver; de bestanden in de proefbundel blijven ongewijzigd.

## Herhalen

Gebruik de opgebouwde proefbundel en de bestaande Playwright/Chromium-runtime:

```sh
PRODUCTSCAN_SYNTHETIC_ANSWER=1 node camera-preview/bundle-browser-probe.mjs /pad/naar/proefbundel
```

Ook de standaardproef met lege productlijst slaagde in Chromium 158.0.8127.0. Deze proef toetst de koppeling van de echte leesstap aan de interface en broncontrole, niet een in-browser taalmodel, een echte verpakking, de besloten site of een fysieke telefoon.
