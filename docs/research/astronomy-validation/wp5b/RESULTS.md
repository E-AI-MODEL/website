# WP5b resultaten (AIP-kandidaat)

**Uitgevoerd binnen de afzonderlijk vastgelegde AIP-scope; exacte IRSA-sterreplay blijft open.** Run [46443460880](https://github.com/E-AI-MODEL/website/actions/runs/46443460880), uitvoercommit d8cc58450b3151d87593745f19a01e80f4650945. De oorspronkelijke resultaatboom 717d83d6b6d6b7bc671ef5198880a59da2d98908 is ongewijzigd opgenomen in [aip-candidate-results](aip-candidate-results/). Alle eerdere mislukte pogingen zijn behouden. De wetenschappelijke eindcontrole, preflight en SHA256-controle in de runner zijn geslaagd. Standalone Node-replay eveneens byte-identiek geslaagd.

## AIP versus IRSA

- Alle 13.077 Gaia-ID's aanwezig. Variabiliteitscatalogus en Skowron-waarden exact dezelfde canonieke hashes.
- Astrometrische AIP-hash verschilt van IRSA-hash; AIP opnieuw opgehaald via het vastgelegde jobresultaat en exact dezelfde AIP-hash gecontroleerd.
- 20/20 scenario's dezelfde geselecteerde ID-hash. Primair 899 sterren, 856 met IR-afstand, 815 IR-herselectie, 759 in beide selecties. Ook gematchte en IR-herselectiehashes gelijk.
- Grootste absolute circulaire-snelheidsverschil in overeenkomstige radiale groepen over alle 20 scenario's: 0,0062901 km/s. Grootste absolute contrastverschil in de twintig scenario's 0,0011954 km/s; over de zes afstandsstappen 0,0014650 km/s. Primair verschil -0,0010377 km/s (AIP minus IRSA).
- Dit is een sterke uitkomst voor gevoeligheid van deze berekening voor beide catalogusleveringen. Geen waarde-voor-waarde equivalentie bewezen; dezelfde Gaia-waarnemingen vormen geen onafhankelijke astronomische bevestiging.

| Afstandsstap | AIP contrast (km/s) | IRSA contrast (km/s) |
|---|---:|---:|
| Primair optisch | 5.486570 | 5.487608 |
| Gematcht optisch | 5.746741 | 5.747772 |
| IR, vaste optische groepen en optische R | 6.430123 | 6.431027 |
| IR, vaste groepen en IR gemiddelde R | 5.166218 | 5.167683 |
| IR, hergroepering | 5.707102 | 5.707848 |
| IR-herselectie | 5.021404 | 5.022221 |

## Gepaarde bootstrap (AIP)

2.000 gestratificeerde trekkingen, 1.972 gezamenlijk evalueerbaar, 28 niet evalueerbaar in de stap met IR-gemiddelde radii en vaste groepen. Percentielintervallen hieronder conditioneel op de 1.972 gezamenlijk geldige trekkingen. De mediaan van het aantal verschillende getrokken sterren is 543 (856 trekkingen met teruglegging per replicaat).

| Stadium | Mediaan | 2,5% | 97,5% |
|---|---:|---:|---:|
| Gematcht optisch | 5.749 | 3.126 | 8.239 |
| IR vaste groepen, optische R | 6.411 | 4.020 | 8.718 |
| IR vaste groepen, IR R | 5.191 | 2.634 | 7.382 |
| IR hergroepering | 5.618 | 3.151 | 7.971 |
| IR hergroepering minus optisch | -0.132 | -1.964 | 1.641 |

Alle vier de stadiumintervallen liggen boven nul. De drie opeenvolgende gepaarde verschilintervallen en het totale verschilinterval omvatten nul. Geen bewijs voor afwezigheid van een afstandseffect; geen totale systematische onzekerheid, ruimtelijke correlaties of onafhankelijke detectie gekwantificeerd. IR-herselectie alleen puntschatting.

## Afstandsuitschieters

73/856 met IR/optische afstandsratio >1,5, 24/856 >2, geen <0,5. Ratio mediaan 0,96349; 95e percentiel 1,72895. De vooraf vastgelegde gevoeligheidsselecties behouden 709 en 783 sterren; contrast na IR-hergroepering respectievelijk 5,739 en 5,743 km/s (alle 856: 5,707). Dit sluit niet alle afstandssystematiek uit. Oorzaak bovenstaart niet vastgesteld.

## Azimut en RV

| AIP-deelgroep | n | Contrast km/s |
|---|---:|---:|
| Negatieve azimutsector [-30,0) | 408 | 1.530176 |
| Niet-negatieve sector [0,30] | 491 | 8.055550 |
| Volledige primaire selectie | 899 | 5.486570 |
| Gemeenschappelijke RV-sterren, gecombineerde RV | 410 | 5.285012 |
| Dezelfde sterren, SOS RV | 410 | 5.030092 |

Sectorverschil +6,525374 km/s. Beschrijvend, na de eerder vastgelegde splitsing. Geen sector-bootstrap of selectie-gecorrigeerde significantietoets uitgevoerd. Azimutale selectie, stromingsbeweging, niet-axisymmetrische dynamiek en andere systematiek zijn kandidaatverklaringen, geen vastgestelde oorzaak. De RV-vergelijking houdt lidmaatschap en afstanden vast en laat contrast behouden.

## Besluit

WP5b AIP-kandidaatberekeningen uitgevoerd; exacte IRSA-replay op sterniveau en veld-voor-veld vergelijking blijven open. De vijf bestaande massamodellen zijn niet aangepast. WP6 kan afzonderlijk starten met bekende synthetische waarheden: eerst analytische en gecontroleerde mock-kinematica, daarna dynamische simulaties. Toets specifiek het verschil tussen werkelijke circulaire snelheid en waargenomen streaming, het effect van azimutselectie en Jeans-aannames. Sectorspecifieke onzekerheid blijft apart te bepalen. Geen merge, geen publicatie, geen claim van fysische oorzaak.

