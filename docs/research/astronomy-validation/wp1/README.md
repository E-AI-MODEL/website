# WP1 — brongebonden rekenproef

Uitgevoerd op 29 november 2026. Deze proef vergelijkt de bestaande JavaScript-functies met potentiaalafgeleiden op 40 cijfers werkprecisie in mpmath. Het is codeverificatie bij dezelfde fysische aannames, geen empirische validatie of externe review.

## Reproductie

Node 22.16.0, Python 3.13.5, mpmath 1.3.0. Vanuit deze map:

```sh
python -m pip install -r requirements.txt
python audit.py
python observation_diagnostic.py
```

De bronextractie van 956 bytes is automatisch opgehaald uit de HTML-blob 99cdb04df4335063cb05a5055016ca986e3129d7 (broncommit f678a07d5fbda145d26faeacfce9c5955b5bc4aa). Zij bevat de oorspronkelijke functies, constanten, defaults en een minimale state-wrapper. De proef draaide op de extractie in een Node VM, niet in de volledige browser.

Optioneel kan het script rechtstreeks een lokale kopie van de HTML extraheren: `python audit.py ../../../../content/science-observatory/labs/melkweg.html`. De hash van de extractie moet overeenkomen. Deze route was in de eerdere proef nog niet met de volledige HTML uitgevoerd.

## Resultaten

| Groep | Scenario's | Vergelijkingen | Buiten tolerantie |
|---|---:|---:|---:|
| Baseline | 9 | 10800 | 0 |
| Uiterste combinaties | 16 | 4608 | 0 |
| Pseudowillekeurig | 64 | 18432 | 0 |
| Totaal | 89 | 33840 | 0 |

Seed 20261129. Extra scenario's testen 0,5–20 kpc, 48 stralen per scenario. De parameters zijn uniform gekozen binnen de oorspronkelijke slidergrenzen, niet uit empirische priors. De zes berekende grootheden zijn afhankelijk van elkaar.

Dertien opzettelijke mutaties, waarvan twaalf gedetecteerd met de oorspronkelijke toleranties. Een interactiefout bij een zware schijf en lichte halo ontsnapt aan de baseline maar veroorzaakt 1150 afwijkingen in de uitgebreide matrix. Een 1-ppm-mutatie van de tijdconversie ontsnapt aan de bestaande grens van 1e-6. De achteraf gekozen diagnostische grens van 1e-8 ontdekt deze en een 2-ppm-variant; zij is nog geen formeel vooraf vastgesteld criterium.

- [Oorspronkelijke uitvoerlog](run.log)
- [Log eerste poging](initial/run.log)
- [Bronextractie](source-extract.js), [testmatrix en mutaties](probe.mjs), [hoogprecisie-referentie](audit.py)
- [Observatiediagnose](observation_diagnostic.py), [brondata](fixture.json)
- [Originele SHA-256-controlelijst](SHA256SUMS)

De SHA-256-lijst bevat ook drie oorspronkelijke JSON-resultaatbestanden die niet naar GitHub zijn overgebracht. De uitvoerlog, testcode, fixture, bronextractie en requirements zijn wel byte-identiek met de lokale originelen; de Git blob-hashes zijn na opslag vergeleken. Gebruik de originele ZIP voor de historische ruwe uitvoer. Een nieuwe run genereert nieuwe JSON-bestanden en mag niet met de historische uitvoer worden verwisseld. Zie [bewijsregister](../EVIDENCE.md).

## Volgende stap

WP2: herkomst en onzekerheid van de fysieke parameters, NFW-normalisatie en massadefinities, geometrie, Toomre-Q. De bekende overlappende meetreeksen tonen een onderschatting bij alle 13 geselecteerde punten; dit is een aanwijzing voor onderzoek naar onze modelkeuzes, geen bewijs tegen Feng.
