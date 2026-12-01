# Astronomy validation WP1 — brongebonden rekenproef

29 november 2026. Deze proef controleert de uitvoering van drie gespecificeerde potentiaalmodellen (Miyamoto–Nagai, Hernquist, NFW), de totale cirkelbaansnelheid, omlooptijd en illustratieve Toomre-Q. Geen empirisch bewijs van de juistheid van de massaverdeling, en geen externe onafhankelijke review. De bestaande benchmark en broncode zijn niet gewijzigd.

## Herkomst en reproductie

De 956 bytes in `source-extract.js` zijn met de GitHub-connector automatisch geëxtraheerd uit het originele HTML-bronbestand (blob `99cdb04df4335063cb05a5055016ca986e3129d7`). Dit is dezelfde blob die bij commit `f678a07d5fbda145d26faeacfce9c5955b5bc4aa` is geïnspecteerd. De connector haalde de actuele `main`-versie op; de code is als base64 overgebracht en niet opnieuw uitgeschreven. SHA-256 van de extractie: `6d6ba548fc91c8211925a165d9ae1468dbf7318adcfd1ee04907b3e0a87fdaa0`. De extractie bevat de oorspronkelijke constanten, modeldefaults en functies, met een minimale synthetische `state`-wrapper. Volledige HTML en browser zijn niet uitgevoerd; de container kon GitHub niet rechtstreeks bereiken. Alleen de relevante functies zijn opgenomen, geen complete repository of webapp. De bron-URL is desgewenst intern terug te vinden in de eerdere gespreksdocumentatie.

Node 22.16.0, Python 3.13.5, mpmath 1.3.0. Voer uit:

```
python -m pip install mpmath==1.3.0
python audit.py
python observation_diagnostic.py
```

Met een lokale kopie van het oorspronkelijke HTML-bestand kan `python audit.py /pad/naar/melkweg.html` dezelfde extractie automatisch uitvoeren; de SHA-256 moet overeenkomen, anders stopt de proef. Deze lokale-HTML-route is geïmplementeerd maar niet met de volledige originele HTML getest. De originele functies zijn wel uitgevoerd via de connector-extractie. De fixture is automatisch uit de GitHub-fixture gehaald en als compact JSON overgebracht. Geen volledige bronbestanden of persoonsgegevens gedeeld.

## Testopzet en uitkomst

- Negen oorspronkelijke parametercombinaties × 200 stralen × 6 grootheden = 10.800 vergelijkingen.
- Zestien combinaties van alle minima/maxima en 64 pseudowillekeurige combinaties × 48 stralen × 6 = 23.040 extra vergelijkingen. Seed 20261129; bereik 0,5–20 kpc; dezelfde vier parameterintervallen als de vaste bestaande benchmark. De willekeurige verdeling is een testontwerp, geen empirische verdeling of prior.
- Referentie: 40 cijfers werkprecisie met mpmath, afgeleiden van de drie potentialen; voor de periode een onafhankelijke conversie via astronomische eenheid, parsec en Juliaans jaar. Dezelfde fysieke constanten en modelparameters voor de potentiaalberekening. Oorspronkelijke toleranties ongewijzigd.
- Alle 33.840 vergelijkingen van de ongewijzigde code voldoen. Niet onafhankelijk statistisch bewijs: alle zes grootheden zijn afgeleid uit dezelfde functies en 89 scenario's zijn niet 89 empirische waarnemingen.
- De eerste poging (`initial/`) bevatte 12 mutaties; 11 werden ontdekt in de uitgebreide matrix. Een afwijking van 1 ppm in de tijdconversie viel binnen de originele tolerantie van 1e-6. De eerste proef voldeed dus niet aan de aanvankelijk te strenge eis dat iedere mutatie moest falen. De tweede proef behield de oude tolerantie, voegde een 2-ppm-mutatie toe als positieve controle en registreerde apart een verkennende periodegrens van 1e-8. Deze ontdekte beide kleine mutaties zonder de originele waarden af te wijzen. Dit is een achteraf gekozen diagnostische grens, geen vooraf vastgelegde nieuwe acceptatiegrens.
- Een opzettelijke interactiefout (disk > 8 en halo < .4) wordt door de oorspronkelijke matrix niet ontdekt, door de uitgebreide wel (1.150 afwijkingen). Dit is een bewijs van testdekking, geen defect in de originele code.

`results.json` bevat resultaten per scenariofamilie en mutatie, maximale relatieve afwijkingen en eerste tegenvoorbeelden. `original-results.json` bevat de oorspronkelijke uitgevoerde waarden, invoer en referentie-uitkomsten per punt. De ruwe gemuteerde uitkomsten worden opnieuw berekend door de scripts; daarvan zijn nu de aggregaten en eerste tegenvoorbeelden opgeslagen. `initial/` bewaart de eerste proef inclusief ontsnapte mutatie.

## Afzonderlijke verkennende observatievergelijking

Vergelijk beide bekende meetreeksen in hun overlappende radiale bereik (6,58–13 kpc, zonder interpolatie of herschaling). De RMSE is dan 7,26 km/s voor Põder (6 punten) en 9,77 km/s voor Feng (7 punten). Alle betrokken modelwaarden liggen onder de gemeten waarden. Dit wijst op een relevant alternatief: een algemene onderschatting door de gekozen standaardparameters en/of modelaannames. De afwijking is niet causaal verklaard; de meetpunten liggen niet op dezelfde radii en zonneparameters en onzekerheden zijn nog niet geharmoniseerd. Dit is bekende data, geen ongeziene validatie.

## Beslissing en volgende stap (WP2)

Behoud bestaande referentietest. Voeg deze onafhankelijke rekentoets alleen als afzonderlijke testlaag toe na beoordeling van code en afgesproken toleranties. Leg vóór nieuwe observatievergelijkingen de modelparameters, hun bron, priors en massadefinities vast. Controleer NFW-normalisatie en de impliciete r200/H0-conventie; toets de herkomst van schijf- en bulgeparameters, de gekozen vorm van de halo en de Toomre-Q-beperking. Gebruik daarna een vooraf gekozen dataset voor afstelling en een andere voor toetsing; harmoniseer de zonneparameters en modelleer gecorreleerde systematische onzekerheden. Geen wijziging van het publieksmodel, geen publicatieclaim over Feng en geen regressiegrenzen voor wetenschappelijke conclusies op basis van bekende meetreeksen.
