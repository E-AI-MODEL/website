# WP5a: uitgevoerde kandidaat-reconstructie

**Status:** uitgevoerd binnen de bevroren reconstructiescope; exacte Feng-reproductie en externe review blijven open.

De eerste drie bronroutes en de herstelrun zijn behouden. [Herstelrun 46395693662](https://github.com/E-AI-MODEL/website/actions/runs/46395693662) bevestigt de oorspronkelijke Skowron-tabel, 3424 unieke positieve afstanden, vier Q=9999-markeringen. Gaia-join bleef geblokkeerd (ESA HTTP 200 i.p.v. UWS-redirect, AIP job COMPLETED maar onverwacht resultaataantal, ARI QUEUED, NOIRLab 502).

[IRSA-run 46396123210](https://github.com/E-AI-MODEL/website/actions/runs/46396123210) is geslaagd. Broncommit f06c6c96e3954d3331644080eec71eeee023f8b6. De 15021 Gaia-variabiliteitsrijen en de 13077 DCEP-ID's voldoen aan beide eerder vastgelegde membership-hashes. IRSA leverde eerst de acht proef-ID's, daarna alle 13077 unieke aangevraagde ID's met de gevraagde astrometrie/RV-velden. De 3424 Skowron-rijen zijn rechtstreeks van de uitgever verkregen. Preflight, 20 scenario's, IR-vergelijking en archiefchecks geslaagd. Geen ruwe catalogus opgenomen, geen onafhankelijke waarde-voor-waarde controle van IRSA tegen een tweede dienst uitgevoerd. De oorspronkelijk bevroren reconstructieblob 526d8e35279bf0ef6c4319668719512027927558 bleef intact.

## Hoofdresultaten

| Grootheid | Feng (publicatie) | Kandidaat |
|---|---:|---:|
| Na hemelmasker, RUWE, RV, epoch | 1986 | 1987 |
| Na alle selectiecriteria | 903 | 899 |
| Binnen 6–18 kpc | onbekend | 893 |
| Bins met minstens 5 sterren | n.v.t. | 12 |
| Interpolatie-RMSE (10 van 12 gepubliceerde R-waarden) | n.v.t. | 0.626 km/s |
| Bekende dip/bump-contrastmaat (WP4e) | 5.310 km/s | 5.488 km/s |

Het eerste en laatste gepubliceerde R-punt liggen buiten het bereik van de kandidaat-binmiddens en zijn niet geïnterpoleerd. Dit is geen RMSE over twaalf punten en geen exacte reproductie van bronlidmaatschap of binning. Het verschil met Feng is een vergelijking van meetmethoden, niet de voorspellingsfout van ons eigen massamodel.

## Gevoeligheid

De volgende beschrijvende contrastberekening is achteraf gemaakt op de opgeslagen uitvoer, met de al in WP4e gedefinieerde contrastmaat en zonder nieuwe afstelling. RMSE-punten verschillen per scenario; vergelijk die scores niet als gelijke toetssets.

| Scenario | Eindselectie | Interpolatiepunten | RMSE km/s | Contrast km/s |
|---|---:|---:|---:|---:|
| primary | 899 | 10 | 0.626 | 5.488 |
| mask_1 | 899 | 10 | 0.626 | 5.488 |
| mask_2 | 899 | 10 | 0.626 | 5.488 |
| mask_3 | 899 | 10 | 0.626 | 5.488 |
| epoch_1 | 919 | 10 | 0.649 | 5.530 |
| epoch_2 | 854 | 10 | 0.756 | 6.018 |
| mode_1 | 925 | 10 | 0.637 | 5.448 |
| distance_scale_1 | 978 | 10 | 2.553 | 4.833 |
| distance_scale_2 | 843 | 11 | 1.876 | 5.613 |
| wedge_1 | 607 | 10 | 1.254 | 5.397 |
| wedge_2 | 1192 | 10 | 1.218 | 5.739 |
| wedge_3 | 1441 | 10 | 4.501 | 1.046 |
| wedge_frame_1 | 126 | 8 | 3.103 | 6.028 |
| solar_v_1 | 899 | 10 | 9.571 | 5.120 |
| solar_v_2 | 899 | 10 | 9.405 | 5.850 |
| rd_1 | 899 | 10 | 0.698 | 5.231 |
| rd_2 | 899 | 10 | 0.769 | 5.642 |
| rsigma_1 | 899 | 10 | 1.107 | 4.945 |
| drift_1 | 899 | 10 | 1.766 | 6.120 |
| tilt_1 | 903 | 10 | 0.535 | 5.336 |

20/20 berekenbare scenario's hebben een positief contrast. Dit is geen aantal onafhankelijke proeven. Het tilt-scenario levert toevallig 903 sterren; dat bewijst niet dat de individuele selectie gelijk is aan Feng. Selecteer het scenario niet achteraf op dat aantal.

## Skowron

856 van 899 optisch geselecteerde sterren hebben een unieke bruikbare IR-afstand. 815 voldoen bij IR-herselectie aan de kandidaatcriteria; 759 voldoen aan beide, 56 uitsluitend aan de IR-selectie en 97 uitsluitend aan de optische selectie met IR-afstand. Het gepubliceerde referentieaantal 760 kan zonder oorspronkelijke Feng-ID's niet als exacte overlap worden bevestigd.

- De mediane IR/optische afstandsratio is 0.9635; 5–95-percentiel 0.8601 tot 1.7289. De hoge bovenstaart vraagt afzonderlijke controle in WP5b.
- Contrast op de 856 gematchte optische sterren: optische afstanden 5.748 km/s, IR-afstanden 5.708 km/s; IR-herselectie 5.022 km/s. Radiale binlidmaatschappen kunnen verschuiven. De opgeslagen zelfde-sterren/zelfde-optische-bin-diagnostiek moet afzonderlijk worden gelezen.
- RV-vergelijking bij minstens acht RV-transits: 601 gemeenschappelijke sterren, gemiddeld verschil -0.403 km/s, standaarddeviatie 6.345 km/s. Bij exact zeven zijn er slechts zes; geen robuuste drempelclaim.

WP5b moet onderzoeken welke verschillen door afstand, selectie, binning en aannames verklaard worden en welke overblijven. De positieve contrastmaat bij de kandidaat is geen bewijs voor een unieke fysische oorzaak of voor een nieuw massamodel. WP6-simulatie en WP7-externe review blijven open. Geen wijziging publiekswebsite of massamodel.

## Bewijs

- Herstelrun: resultaatboom bf6519abb3b15c472012e8aba8228c4701c4d6a7, [retry-results](retry-results/).
- IRSA-run: resultaatboom a0f91c5227b47a8ac6f22920f3aabec1aa160ff1, [irsa-results](irsa-results/).
- [Beschrijvende contrastberekening](contrast-diagnostic.json), afgeleid van opgeslagen resultaten zonder herberekening van de sterren. Beide oorspronkelijke bomen exact opgenomen.
