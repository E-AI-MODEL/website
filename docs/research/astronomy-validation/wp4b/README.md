# WP4b: 3D-krachten en modelvergelijking

29 november 2026. Uitgevoerd conform WP4a-v1.1 (protocolblob 70b3a0278d54a45587766ea08610f2570c2bb1a8). Alle vijf modellen blijven beschikbaar voor vervolgonderzoek. Geen model vervangen of gekozen op basis van trainingsfit; geen gereserveerde pulsar- of VLBI-meting of Põder/Feng-doelwaarde ingelezen door de fitter.

## Bron en numerieke controles

De gepubliceerde Bovy & Rix (2013) Table 3 is rechtstreeks uit de uitgevers-HTML gehaald (apj486512t3, revision1). Alle 43 rijen en 344 numerieke velden identiek aan de bevroren CSV. Zie [broncontrole](bovy-source-check.json). Ou was in WP3 al vergeleken met zijn uitgeversversie. Geen data aangepast.

[Rekenproef 46308892497](https://github.com/E-AI-MODEL/website/actions/runs/46308892497): 1.297 controles geslaagd. Maximale relatieve afwijking massa-integratie 1.4562e-13, krachten 4.0484e-9, rotatiesnelheid tegenover de originele JS 6.1123e-16. De 3D-krachten zijn tegen numerieke potentiaalafgeleiden en geïntegreerde halo-dichtheid getoetst, beide gamma's, 64 parameter-/positiegevallen per gamma. Dit bewijst implementatie van de gekozen potentiaal, niet de fysieke juistheid van het model.

[Hoofdproef 46309034024](https://github.com/E-AI-MODEL/website/actions/runs/46309034024): preflight, 19 fitscenario-jobs en archivering geslaagd (21 jobs). De fitter vergelijkt 8.960 voorspelling- en Jacobian-elementen in synthetische gevallen; maximale veldafwijking 2.6442e-15, maximale geschaalde Jacobian-afwijking 2.8181e-8. Alle 19 covariance-varianten blijven bitgelijk bij wijziging van de synthetische doelwaarden; conditionele voorspelling getoetst met een analytisch tweedimensionaal Gaussisch voorbeeld. Covariance positief-definiet gecontroleerd voor de daadwerkelijk gebruikte matrices.

## Uitvoering

19 vooraf vastgelegde scenario's, 9 scopes per scenario (gezamenlijke fit, beide afzonderlijke families, zes vooraf vastgelegde radiale blokken), 5 modellen. 855 model-scope-evaluaties, waarvan 684 met vrije parameters en 171 vaste referenties. 21.888 L-BFGS-B optimalisatiepogingen: 32 per vrije model-scope-combinatie, geen extra restartbatches nodig volgens het bevroren criterium. Alle combinaties voldeden aan de gekozen numerieke convergentiecriteria. Niet gelijkstellen aan een bewijs van een globaal optimum of 21.888 onafhankelijke observaties. Er zijn 71 ontwikkelrijen en gedeelde onzekerheidsaannames.

Covariance-schaal q is M0 op de oorspronkelijke native tabelradii; q blijft gelijk bij verandering van model, fitblok en geometrie. Voor Bovy-voorspellingen wordt R=R0-(R0-R) gebruikt zoals vastgelegd; radii van Ou blijven native. Dit is een expliciete implementatiekeuze binnen de vooraf vastgelegde native-row regel. Optimalisatie in log-parameters met analytische Jacobian; ftol=1e-12, gtol=1e-7, maxls=40. Deze numerieke solverinstellingen zijn gekozen vóór eerste hoofdresultaten. Geen verandering van grenzen of modelklassen na de uitkomsten.

## Primaire resultaten

| Model | NLL (gezamenlijk) | RMSE Ou (km/s) | RMSE Bovy (Kz/2piG, M_sun/pc^2) | Delta conditionele logscore Ou / rij | Delta conditionele logscore Bovy / rij |
|---|---:|---:|---:|---:|---:|
| M0 | 233.476 | 5.220 | 15.364 | 0.000000 | 0.000000 |
| M1 | 232.189 | 5.741 | 14.325 | -0.398372 | -0.006515 |
| M2 | 230.337 | 2.609 | 21.505 | -0.046762 | -0.004271 |
| M3 | 226.619 | 2.719 | 17.958 | -0.035405 | -0.118607 |
| M4 | 226.262 | 2.580 | 17.764 | -0.006299 | -0.111693 |

NLL lager is betere trainingsfit onder dezelfde werklikelihood. Voor delta logscore is positief beter dan M0 op de weggelaten radiale blokken. Alle vier afgestelde modellen verbeteren de gezamenlijke trainings-NLL, maar hebben bij de primaire covariance voor beide meetfamilies een lagere conditionele logscore dan M0. M4 verlaagt de trainings-RMSE van Ou, maar verhoogt die van Bovy. Dit is geen extern of blind validatieresultaat.

## Gevoeligheidsresultaten

| Model | Betere Ou-blokscore (van 19) | Betere Bovy-blokscore (van 19) | Beide beter (van 19) |
|---|---:|---:|---:|
| M1 | 0 | 0 | 0 |
| M2 | 2 | 3 | 1 |
| M3 | 5 | 0 | 0 |
| M4 | 6 | 0 | 0 |

Alleen M2 bij verdubbelde correlatielengtes (Lscale_2) heeft op beide families een positieve delta (+0.108529 en +0.007037 per rij). Geen variant heeft consistente verbetering op beide families over alle scenario's. Dit zijn geen onafhankelijke stemmen of statistische significanties; de scenario's gebruiken dezelfde data, andere aannames.

Alle 76 vrije gezamenlijke fits raken minstens één vooraf vastgelegde parametergrens. In 76 staat de bulgemassa op de ondergrens (0,2 in 10^10 M_sun). De schijf-dikteparameter b ligt in 32 gezamenlijke fits binnen 1% van een grens; c2 in 3. M3/M4 primair: b=1 kpc (bovengrens). Dat is een waarschuwing voor model-/parameterafhankelijkheid en de gekozen grenzen, niet een meting van de werkelijke schijfhoogte. Alle gezamenlijke Jacobians hebben numeriek volle rang; grootste geschaalde conditiegetal circa 1.134e3, maar grensoptima en correlatie blijven materieel. Niet stiekem grenzen uitbreiden. WP4c onderzoekt priorgevoeligheid, posteriorvorm en parameteridentificatie. Bloktoets gebruikt plug-in parameters, geen geïntegreerde parameteronzekerheid.

## Afzonderlijke solver-tegenproef

Een lokale tweede implementatie met SciPy least_squares en numerieke 3-puntsafgeleiden, acht starts per vrije variant, controleert de vijf primaire gezamenlijke NLL-waarden. De twee CSV's zijn byte-identiek aan de bronblobs gecontroleerd. Maximaal absoluut NLL-verschil 7.1054e-13. Geen tweede wetenschappelijk experiment; dezelfde data, aannames en covariance. Exacte lokale code en uitvoer (git blobs c4d787df01ae4a84f52e1d4b69a2cb88b63d6fa8 en 9a34c47db0b98ee5f76f7bc0d924e6a08260469b) staan in [solver_check](solver_check/README.md).

## Bewijspakket

[Resultatenindex](results/index.json), 19 volledige gecomprimeerde JSON-bestanden, 19 samenvattingen, SHA256SUMS (40 bestanden). De gecomprimeerde uitvoer bewaart alle startpunten, eindparameters, NLL, gradient, convergentiestatus, voorspellingen, residuen, rij-indices, fit- en blokscore, covariantie-eigenwaarden. Alle resultaten zijn afkomstig uit de hoofdproef, commit 83c8e343ec5e6397dd756561f709ea2ddf59272d. Kopieer niet over historische uitvoer heen. De ruwe broncatalogi worden niet opnieuw gespiegeld. Workflowkopieën zijn documentatie, geen actieve website-CI.

Uitvoeren met Python 3.13.5, NumPy 2.3.5, SciPy 1.17.0 en Node 22.16.0:

```sh
pip install -r requirements.txt
python ../wp4a/validate_protocol.py
python test_physics.py
python fit_development.py --test
python fit_development.py --scenario primary --output /tmp/wp4b-new
(cd results && sha256sum -c SHA256SUMS)
```

WP4b is uitgevoerd binnen de bevroren scope. WP4c (NUTS, posterior/priors en simulatieherstel) nog niet uitgevoerd. Exacte Gaia-overlap onbekend; geen gecombineerde Gaia-likelihood. De foutmatrices zijn werkhypothesen, niet gemeten covariantie. De afzonderlijke definitieve Reid-tabelcontrole, bron-specifieke externe likelihood, geometrie en selectie moeten vóór WP4d worden vastgelegd. Geen wetenschappelijke superioriteitsclaim, geen wijziging van het publieksmodel.
