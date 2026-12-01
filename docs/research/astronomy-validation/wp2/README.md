# WP2 — fysische aannames en modelbias

29 november 2026. Onderzoek op de bevroren WP1-bron, niet op een nieuw gefit model. Bron: [HTML](https://github.com/E-AI-MODEL/website/blob/f678a07d5fbda145d26faeacfce9c5955b5bc4aa/content/science-observatory/labs/melkweg.html), blob 99cdb04df4335063cb05a5055016ca986e3129d7, functies uit [WP1](../wp1/source-extract.js).

**Uitkomst:** de numerieke verificatie blijft overeind. De gekozen fysische aannames geven meetbare modelafhankelijkheid, en de illustratieve Q gebruikt een ander oppervlakteprofiel dan de dynamische schijf. Geen bewijs dat Feng onjuist is.

## 1. Eenheden en halo

De IAU nominale zonne-massaparameter geeft omgerekend G in de gebruikte zonne-eenheden 4.300917270036279e-6 kpc (km/s)^2/Msun. App: 4.30091e-6, relatief verschil -1.69 ppm. Dit is een vergelijking met een nominale conversiefactor, niet een nieuwe meting van G. De tijdconversie 0.001022712165 tegenover 0.0010227121650456948 en lichtjaarconversie 3261.5638 tegenover 3261.563777167434 kloppen op hun weergegeven precisie. Een andere G-conventie verandert v(R0) slechts circa 0.0002 km/s.

NFW: M(<r) = M200 f(r/rs)/f(c), f(x)=ln(1+x)-x/(1+x). Bij de interpretatie M200 = massa binnen 200 maal kritische dichtheid geldt r200^3 = G M200/(100 H0^2). De code kiest r200=210*(M200/1e12)^(1/3) kpc; daaruit volgt H0=68.147705 km/s/Mpc. Bij de default is r200=218.08475 kpc en rs=21.80848 kpc. De normalisatie op r200 is gecontroleerd. Dit is een impliciete conventie, geen gevonden historische bron van de waarde 210. De documentatie geeft M200 aan maar legt niet vast hoe de halo-massadefinitie zich verhoudt tot totale massa inclusief baryonen. NFW wordt niet afgekapt bij r200; M200 is geen eindige totale NFW-massa. Planck (2020) geeft 67.4 ± 0.5 onder base-LCDM; de illustratieve H0=73 is een contrast, geen nieuwe voorkeurswaarde. Dutton & Macciò (2014) geven een concentratie-massarelatie voor donkere-materiesimulaties: vergelijking (8) voor c200, niet cvir. De scenario-uitkomst met hun relatie (h=.674) is uitsluitend context, geen volledige kosmologische of baryonische reconstructie.

Bij R0=8.2 kpc: v=229.413714 km/s, componenten 173.0772, 67.4846, 134.6134 km/s (kwadratisch opgeteld); NFW-dichtheid 0.008107 Msun/pc^3 (ca. 0.308 GeV/cm^3); helling -3.370 km/s/kpc. McMillan (2017) rapporteert 0.0101 ± 0.0010 Msun/pc^3 en 232.8 ± 3.0 km/s onder zijn aannames; Feng (2026) 0.33–0.40 GeV/cm^3 onder verschillende baryonische modellen en 236.8 ± 0.8 km/s uit hun gecombineerde curve. Dit zijn contextwaarden, niet onafhankelijke nieuwe tests of gelijksoortige onzekerheidsintervallen. Het model is niet afgestemd op deze waarden.

## 2. Kwantitatieve tegenproeven

21 scenario's inclusief baseline, telkens acht vaste stralen (0.5–20 kpc), plus een vast raster van 301 stralen tussen 5 en 20 kpc voor maximale snelheidsverschillen. Dezelfde modelaannames zijn in Python uitgeschreven; acht baselinewaarden vergeleken met de echte bevroren JavaScript-functie, max absolute afwijking 8.53e-14 km/s. De varianten zijn geen statistische priors, geen MCMC en geen onzekerheidspropagatie. De waarden ±10% en c=8/12 zijn gekozen contrasterende scenario's, niet geschatte 1-sigma-intervallen. Alle 8 en 12 bekende waarnemingspunten blijven in de RMSE-diagnostiek, niet gebruikt om een model te kiezen.

| Scenario | Delta v bij R0 (km/s) | RMSE Põder | RMSE Feng |
|---|---:|---:|---:|
| Baseline | 0 | 9.031 | 14.422 |
| H0=67.4 | -0.470 | 9.223 | 14.947 |
| H0=73 | +3.024 | 8.404 | 11.130 |
| c=8 | -8.597 | 14.803 | 23.970 |
| c=12 | +8.295 | 10.060 | 6.655 |
| Mdisk +10% | +6.438 | 10.384 | 10.353 |
| Mdisk -10% | -6.624 | 11.624 | 19.245 |
| Mhalo +10% | +1.750 | 8.358 | 12.059 |
| Mhalo -10% | -1.875 | 10.129 | 16.989 |
| Voeg Sgr A* toe | +0.0049 | 9.031 | 14.419 |

c=12 verlaagt RMSE voor Feng, maar verhoogt die voor Põder. Geen voorkeur afleiden uit deze bekende data. De weggelaten puntmassa van 4.297e6 Msun heeft op 5–20 kpc maximaal 0.0077 km/s effect; nabij het centrum geldt deze conclusie niet. De S2-demo is een ander rekenpad, niet onderdeel van deze audit.

## 3. Schijfprofiel en Q: aangetoonde modelinconsistentie

In vParts staat één Miyamoto–Nagai-potentiaal met a=2.6 en b=.28 kpc. toomreQ gebruikt de oppervlakte-dichtheid van een exponentiële schijf met dezelfde massa en schaal 2.6. Die twee profielen zijn niet equivalent. Projectie van de bij de MN-potentiaal behorende dichtheid via verticale kwadratuur (40 cijfers werkprecisie) geeft bij R0 44.844 Msun/pc^2 tegenover 68.341 in de exponentiële formule. De proef controleert de kwadratuur op de analytische Plummer-projectie en Kuzmin-dunnelimiet bij drie stralen elk. Q wordt in de tegenproef alleen herschaald voor de andere dichtheid, met dezelfde app-kappa en sigma.

| R (kpc) | Sigma exp | Sigma MN | Q app | Q bij MN-Sigma |
|---:|---:|---:|---:|---:|
| 0.5 | 1320.882 | 1436.336 | .848 | .780 |
| 1 | 1089.798 | 1248.576 | .616 | .537 |
| 5 | 233.992 | 159.872 | .687 | 1.006 |
| 8.2 | 68.341 | 44.844 | 1.315 | 2.004 |
| 10 | 34.199 | 25.822 | 2.107 | 2.791 |
| 13 | 10.787 | 12.189 | 5.044 | 4.464 |
| 17.58 | 1.853 | 5.047 | 21.420 | 7.865 |
| 20 | .731 | 3.449 | 47.497 | 10.059 |

Een theoretische grens van Q=1 wordt bij 5 kpc gepasseerd. Dit bewijst een materieel verschil in de illustratieve diagnose, niet dat de werkelijke Melkweg stabiel of instabiel is. Ook MN-Sigma met de dunne-schijfformule is geen zelfconsistent model van een eindig dikke, meercomponentenschijf. De app noemt Q reeds illustratief en geeft aan dat dikte, gas en resonanties ontbreken. De numerieke benchmark vergeleek dezelfde exponentiële Sigma, dus kon deze keuze niet toetsen.

Smith et al. (2015) gebruiken drie MN-componenten om een exponentiële schijf nauwkeurig te benaderen. Mogelijke onderzoekspaden: een expliciet hybride onderwijsmodel blijven documenteren; dezelfde MN-massa gebruiken voor de indicatieve Q; of een consistent meercomponentenmodel met gas en dikte. Geen wijziging kiezen op basis van deze proef alleen.

## 4. Identificeerbaarheid: rotatiecurve is niet genoeg

In het middenvlak is v_disk afhankelijk van a+b, niet afzonderlijk van a en b. Drie scenario's met a+b=2.88 kpc leveren exact dezelfde rotatiecurve op (gelijkheid analytisch en in de geteste rekenpunten).

| a (kpc) | b (kpc) | v(R0) km/s | Sigma MN (Msun/pc^2) | verticale frequentie alleen schijf (km/s/kpc) |
|---:|---:|---:|---:|---:|
| 2.8 | .08 | 229.413714 | 46.650 | 126.642 |
| 2.6 | .28 | 229.413714 | 44.844 | 67.693 |
| 2.0 | .88 | 229.413714 | 40.590 | 38.184 |

De verticale frequentie volgt analytisch uit d²Phi_disk/dz² bij z=0, geen gemeten frequentie. De dunste/dikste contrasten zijn demonstratief, niet empirisch passende modellen. Een rotatiecurve kan deze dikte niet identificeren, ongeacht het aantal punten. Ook sigma_R beïnvloedt v_c niet in dit model. Voor WP3 hebben we daarom aanvullende waarnemingen nodig: verticale kracht/dichtheid, gas- en stellair massaprofiel, en tracerafhankelijke dispersie, naast nieuwe rotatiecurves. Houd overlappende data en gedeelde systematiek bij.

## 5. Reproductie en bewijsgrenzen

Zie [parameterregister](PARAMETERS.md), [code](physical_audit.py), [ruwe uitvoer](results.json.gz), [hashes](SHA256SUMS), [samenvatting](summary.csv) en [bronnen](SOURCES.md).

```sh
python -m pip install mpmath==1.3.0
python physical_audit.py ../wp1 > /tmp/wp2-results.json
gzip -dc results.json.gz > /tmp/wp2-original.json
sha256sum /tmp/wp2-original.json
```

Python 3.13.5, Node 22.16.0, mpmath 1.3.0, uitgevoerd lokaal. Zeven groepen checks geslaagd (twee inputhashes, JS-baseline, M200-normalisatie, middenvlakdegeneratie, Plummer, Kuzmin). De ruwe uitvoer bevat alle scenario-aggregaten, acht snelheidsverschillen per variant, acht dichtheidsvergelijkingen, drie verticale gevallen en uitkomsten van de bekende meetreeksen. Het 301-puntenraster wordt deterministisch opnieuw berekend en is niet punt voor punt gearchiveerd. Geen browser- of onafhankelijke externe review. De exact historische herkomst van de meeste app-defaults blijft open; niet vervangen door een achteraf gevonden literatuurcitaat. Geen fit, geen modelwijziging, geen Bayes-factor of onafhankelijke nieuwe waarnemingen. Dit is een eerste uitgevoerde WP2-audit, geen afgeronde fysische validatie. WP3 kan worden voorbereid met de hierboven geïdentificeerde databehoefte.
