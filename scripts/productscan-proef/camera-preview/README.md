
## Afgebakende bundel voor een besloten toestelproef

Serveer niet de hele werkmap. Maak een nieuwe doelmap met alleen de interface, twee lokale herkenners en de lege productlijst:

```sh
bash browser-lab/prepare.sh ocr-only
node camera-preview/make-preview-bundle.mjs /pad/naar/nieuwe-proefmap
node camera-preview/bundle-browser-probe.mjs /pad/naar/nieuwe-proefmap
```

Voer dit uit vanuit `scripts/productscan-proef`. De laatste regel gebruikt Playwright en `@sparticuz/chromium`, zoals de eerdere browsertests. De doelmap bevat geen foto's, modelgewichten voor vraagselectie, ruwe projectmetingen of echte productantwoorden. Het manifest bevat grootte en SHA-256 per bestand. De OCR-voorbereiding gebruikt de eigen map voor npm en installeert geen taalmodelbibliotheek in `ocr-only`-modus.

De gebouwde bundel bevatte 19 runtime- en licentiebestanden (17.873.774 bytes, exclusief het manifest). Chromium 158.0.8127.0 gebruikte twaalf verschillende bestanden voor de eerste geslaagde OCR-leesproef en het scannen van een fictieve EAN. Daarbij waren de OCR en barcodelezer echt, de twee afbeeldingen door de test gegenereerd. Het model was niet aangesloten. De herkenbare voorkant opende alleen de vervolgstap en de leesbare onbekende barcode gaf geen antwoord. Geen onverwacht netwerkverzoek. De loopback-test serveert uitsluitend bestanden uit het manifest en weigert queryparameters en bodies; het is geen hostconfiguratie voor productie.

Voor fysieke telefoons is nog een afgeschermde HTTPS-host nodig. Controleer zonder sessie niet alleen de HTML, maar ook elke runtime-URL en de bronlijst. De lege bundel is geschikt voor een technische foto-, barcode- en OCR-proef, niet voor een inhoudelijke productproef. Let op: een toegangslaag die voor de bronlijst een sessiecookie vereist, is niet zonder meer compatibel. De productieachtige bronlezer stuurt bij `approved.json` bewust geen cookies en volgt geen redirects. Maak die lijst daarom niet openbaar als noodoplossing. Voor een inhoudelijke besloten proef moet vooraf worden getest hoe die broncontrole onder de toegangslaag werkt.

### Tweede browserengine

Dezelfde bundelproef slaagde met Chromium 158.0.8127.0 én Playwright WebKit 27.2 (WPE op Linux). Beide lazen de synthetische voorkant en herkenden de fictieve barcode die niet in de catalogus staat. Beide ontvingen alleen de twaalf verwachte HTTP-bestanden; WebKit registreerde daarnaast de twee lokale afbeeldingsvoorbeelden als `blob:`-verzoeken. Die zijn afzonderlijk van HTTP gemeten. Alleen leesverzoeken naar een blob die door dezelfde pagina-origin is aangemaakt zijn toegestaan in de proef. Er was geen onverwacht HTTP-verkeer.

Draai naast de Chromium-opdracht `node camera-preview/bundle-browser-probe.mjs /pad/naar/nieuwe-proefmap webkit` met de door Playwright geleverde WebKit-runtime. Dit is bewijs in een tweede engine, **geen Safari-test op een iPhone** en geen meting van de camera-opname zelf.
