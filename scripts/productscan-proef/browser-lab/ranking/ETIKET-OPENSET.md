# Welke vraag past bij de voorkant van de verpakking?

Deze proef begint bij de gelezen etikettekst, niet bij een door de gebruiker getypte vraag. Het model vergelijkt de tekst met twee vooraf toegestane vraagonderwerpen per product. Het mag ook geen vraag uitlichten. Dit is een proef voor vraagselectie, niet voor productherkenning of voor het beantwoorden van een vraag.

## Uitkomst

| Methode | Juiste uitlichting | Onterechte uitlichting bij onvoldoende bewijs |
|---|---:|---:|
| Vaste woordregels | 0/6 | 0/12 |
| Multilingual MiniLM, met onthouding | 1/6 | 0/12 |

MiniLM koppelde ‘Alleen honden tot 12 kg’ aan de vraag over maximaal gewicht, terwijl de woordregels die formulering misten. Bij vijf andere passende vermeldingen leverde het model geen uitlichting op. Zo viel ‘Kan na gebruik op de composthoop’ onder de ingestelde grens. Verder hield de gedeelde stopregel twee juiste vermeldingen tegen: ‘155 en 185 centimeter’ en ‘Rol op en stop terug in het etui’. Het woord ‘en’ is dus geen goede aanwijzing dat een etiket twee onderwerpen bevat. De woordregels zijn hier alleen een lichte controle, geen afgestemde productbaseline.

Geen model aansluiten op basis van deze proef. Een volgende vergelijking moet een gewone taalkundige verbinding onderscheiden van twee afzonderlijke claims, en meerdere passende vragen mogen tonen zonder informatie te raden. Bron- en varianttoelating blijven harde voorwaarden buiten het model.

## Reproduceerbaarheid

- 12 synthetische voorbeelden in twee families voor afstelling; 18 in drie andere families voor controle. Vastlegging vóór uitvoering: SHA-256 van `label-open-cases.mjs`: `ad680b0c5681acccad8bc762e45a780c62863914e7a439fe4162fd46e9fcf78b`. Geen aanpassing na het zien van de score.
- Drempels uitsluitend gekozen op het afstelpanel: minimumscore 0,75 en verschil 0,18. Op dat panel lichtte het model 1 van 4 passende onderwerpen uit. De stopregel geldt voor beide methoden.
- Zelfde [MiniLM-export](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/tree/2c4055b12046f11709e9df2c122e59ffbdc2f900) als in de semantische vraagselectieproef: q8 ONNX, 118.308.126 bytes, SHA-256 `66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc`. Dit is een encoder, geen generatief model.
- Chromium 158.0.8127.0, WASM: 4.608 ms laden en 837 ms voor 40 teksten, één uitvoering via localhost. Geen modelbestanden vóór de startknop; zeven toegestane statische paden en geen verboden verzoeken. Geen telefoon-, productie- of onafhankelijke test.
- Uitvoeren: `node label-open-browser.mjs /pad/naar/modelbestanden`, met dezelfde browserafhankelijkheden als de eerdere semantische proef.
