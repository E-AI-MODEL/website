# Herkent het model het verschil tussen wasgoed en verpakkingskleur?

MiniLM kende bij een eerdere proef soms een vraag toe aan een tekst die over iets anders ging. Deze proef geeft het model per onderwerp drie passende voorbeelden en drie teksten die erop lijken, maar niet bij dat onderwerp horen. Zo vergelijken we 'bonte was' niet alleen met andere formuleringen voor gekleurd wasgoed, maar ook met tekst over de kleur van de doos.

## Uitkomst

| Selectie | Passende vraag (uit 12) | Vraag gekozen terwijl geen vraag past (uit 12) |
| --- | ---: | ---: |
| Vaste woordregels | 7 | 0 |
| MiniLM met alleen passende voorbeelden | 8 | 8 |
| MiniLM met passende én afleidende voorbeelden | 5 | 5 |

De extra voorbeelden hielpen bij één bekende verwisseling: de buitenlamp leidde niet meer tot een vraag over dimmen. Toch zag het model een verpakking met een bonte kleurenmix nog steeds aan voor wasmiddel voor gekleurde was. Ook koppelde het een antisliplaag op de handpalm aan invriezen. De aanpak verlaagt het aantal missers niet genoeg en geeft ook minder goede selecties. Daarom komt deze selector niet in de camera.

## Zo is het gemeten

- De 24 fictieve etiketteksten en drempels lagen vóór de run vast (SHA-256 van `contrast-cases.mjs`: `a8c76ca61ee6b8636fc0edee53d437ea30cb8ddcfeef7f4a8bbe361cf9c0cd21`). De proef test nieuwe formuleringen bij bekende onderwerpen, geen onbekende productfamilies. Elk geval kreeg twee vraagonderwerpen en de mogelijkheid niets te kiezen. De omgekeerde volgorde gaf dezelfde keuzes.
- Beide modelvarianten gebruiken de hoogste gelijkenis met een passend voorbeeld. De contrastvariant trekt daarvan de hoogste gelijkenis met een afleidend voorbeeld af. De minimumgelijkenis was 0,45, het verschil tussen eerste en tweede minstens 0,08. De contrastvariant vraagt ook minstens 0,08 verschil tussen passend en afleidend.
- Zelfde [MiniLM-export](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/tree/2c4055b12046f11709e9df2c122e59ffbdc2f900) als in de semantische proef: 118.308.126 bytes, SHA-256 `66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc`. Chromium 158, lokaal WASM: 3,883 s laden, 1,253 s voor 60 teksten. Geen modelverzoek vóór de klik en geen verzoek buiten de toegestane lokale bestanden. In de proef doet de browser de inferentie en de testcode de vergelijking; geen meting van de camera, netwerkdownload of fysieke telefoon.

Draai `node --test contrast-cases.test.mjs` en `node contrast-browser.mjs /pad/naar/model` met dezelfde modelbestanden en afhankelijkheden als in de semantische proef. De proef doet geen product- of bronuitspraken en beïnvloedt de publicatie niet.
