# WP4c: eerste posterioronderzoek

29 november 2026. Uitgevoerd voor de primaire gezamenlijke ontwikkelset (28 Ou-bins en 43 Bovy-rijen). WP4a-v1.1 en WP4b-inputs ongewijzigd. M0 is een vaste referentie, geen MCMC. M1–M4 met log-uniforme en lineair uniforme priors. De gereserveerde toetsdata en Põder/Feng blijven buiten de afstelling.

## Numerieke verificatie en samplerdiagnostiek

[Run 46309910360](https://github.com/E-AI-MODEL/website/actions/runs/46309910360): 12 jobs geslaagd, preflight, twee synthetische proeven, acht posteriorjobs, archivering. NumPyro 0.19.0, JAX 0.6.2 (float64), ArviZ 0.22.0. Python 3.12.10. Top-level versies gepind, werkelijk geïnstalleerde transitive dependencies vastgelegd per job in pip-freeze.txt. JAX-rekenfuncties vergeleken met WP4b: 79.520 elementen, max relatieve veldafwijking 2.7477e-15, max geschaalde Jacobian-afwijking 1.7020e-13. 2.048 priorpredictieve trekkingen per combinatie: positieve eindige voorspellingen, geen bewijs dat de brede priors astrofysisch gekalibreerd zijn. Analytische Gaussian: exact gemiddelde 1.04, sd 0.44721; MCMC 1.04541, 0.44086. Diagnostiek geslaagd.

Alle acht posteriorcombinaties in eerste ronde: vier ketens, 2.000 warmup en 4.000 bewaarde trekkingen per keten. In totaal 128000 bewaarde trekkingen (niet onafhankelijke observaties). Max Rhat 1.001382, min bulk ESS 3095.0, min tail ESS 2681.3, min E-BFMI 0.7652, nul divergenties, nul tree-depth saturaties. Dit geeft geen garantie voor volledige posterior-exploratie of fysieke juistheid.

## Posteriorparameters

Mediaan [5%, 95%], afhankelijk van model, priors en primaire werkcovariantie. Md en Mb in 1e10 Msun, Mh in 1e12 Msun, a en b in kpc; c2 dimensieloos.

| Model / prior | Md | Mb | Mh | c2 | a | b |
|---|---|---|---|---|---|---|
| M1 / log | 6.955 [5.923, 7.903] | 0.416 [0.214, 1.280] | 1.204 [0.896, 1.578] | vast | vast | vast |
| M1 / linear | 6.805 [5.639, 7.798] | 0.627 [0.233, 1.722] | 1.234 [0.927, 1.614] | vast | vast | vast |
| M2 / log | 5.989 [4.671, 7.362] | 0.381 [0.212, 1.108] | 0.729 [0.530, 1.299] | 17.223 [9.853, 23.904] | vast | vast |
| M2 / linear | 5.937 [4.553, 7.327] | 0.547 [0.226, 1.502] | 0.756 [0.539, 1.402] | 16.689 [9.321, 23.781] | vast | vast |
| M3 / log | 7.281 [5.416, 9.422] | 0.522 [0.219, 1.758] | 0.577 [0.382, 1.083] | 17.964 [9.027, 24.215] | 3.640 [2.875, 4.347] | 0.515 [0.105, 0.948] |
| M3 / linear | 7.657 [5.656, 9.532] | 0.939 [0.261, 2.130] | 0.578 [0.375, 1.285] | 16.827 [7.567, 24.081] | 3.741 [2.966, 4.387] | 0.715 [0.204, 0.975] |
| M4 / log | 7.238 [5.462, 9.383] | 0.547 [0.219, 1.820] | 0.499 [0.345, 0.745] | 19.312 [12.008, 24.388] | 3.536 [2.753, 4.290] | 0.481 [0.101, 0.945] |
| M4 / linear | 7.594 [5.664, 9.521] | 0.994 [0.271, 2.211] | 0.491 [0.333, 0.793] | 18.508 [10.791, 24.222] | 3.655 [2.861, 4.363] | 0.699 [0.198, 0.972] |

De grensoptima uit WP4b worden niet als precieze massametingen geïnterpreteerd. De bulgemassa blijft breed en priorgevoelig. M3/M4 b blijft over een groot deel van de toegestane 0.08–1 kpc verdeeld. M2: correlatie tussen log(Mh) en log(c2) -0.841 en -0.861 voor beide priors. Dat is een aanwijzing voor uitwisselbaarheid van halo-massa en concentratie, geen causale relatie. Beide families delen onbekende systeemfouten. Geen Bayes-factor tussen de modellen uitgevoerd.

## Synthetische herstelproeven: negatieve uitkomst behouden

M3, seed 20261133: alle zes ware parameters en 71/71 latente voorspellingen binnen marginale 90%-intervallen. M4, seed 20261134: vier van zes ware parameters en 0/71 latente voorspellingen binnen die intervallen. Beide samplers voldoen aan diagnostiek. Dit is geen kalibratie van dekking: twee afzonderlijke ruisrealisaties, sterk gecorreleerde rijen, vast gekozen waarheid, geen herhaalde prior-generatieve SBC.

Afzonderlijk lokaal nagebouwde synthetische data en least_squares-toets (Python 3.13.5, NumPy 2.3.5, SciPy 1.17.0): seed 20261134 geeft gemiddelde verschuiving +18.2037 km/s en -29.2892 Kz/(2piG), respectievelijk 3.246 en -2.724 standaardafwijkingen van het familiegemiddelde volgens de gekozen C. De gewhite-noise chi2 is 82.649 bij 71 dimensies. Verwisseling van de ruissleutels toont hetzelfde patroon voor beide halovormen bij de deterministische optimizer:

| Model | Ruisseeds | RMSE latent Ou | RMSE latent Bovy |
|---|---:|---:|---:|
| M3 | 20261133 | 2.217 | 1.171 |
| M4 | 20261133 | 2.227 | 0.994 |
| M3 | 20261134 | 18.248 | 25.545 |
| M4 | 20261134 | 18.530 | 25.793 |

De sterke gecorreleerde ruis is een aantoonbare verklaring voor het verschuivingspatroon; geen bewijs dat de volledige MCMC-dekking gekalibreerd is, noch bewijs tegen M4. De omgewisselde ruisproeven zijn deterministische fits, geen aanvullende NUTS-runs. [Code](synthetic_audit/inspect_synthetic.py). Herhaalde, gepaarde synthetische herstelproeven blijven nodig vóór een sterkere onzekerheidsclaim.

## Tweede methode

[Gauss-Legendre-kwadratuur](quadrature/README.md): M1 posterior onafhankelijk numeriek geïntegreerd op drie resoluties, maximaal 512.000 integratieknopen per prior. MCMC-kwantielen sluiten zichtbaar aan op de integratie. De formele vergelijking is uitgevoerd in run 46310378355: alle zes parameter/prior-vergelijkingen geslaagd. Zie audit/independent-check.json. De verwisselde ruisproef is opnieuw uitgevoerd; zie audit/synthetic_audit.json. Geen onafhankelijk empirisch bewijs.

## Bewijs en vervolg

[Resultatenindex](results/index.json), volledige ruwe trekkingen, samplerdiagnostiek, synthetische uitkomsten en per-job versieoverzichten. Oorspronkelijke resultaatboom 40d217440408bda6c11dd8f12d8aaade1ff5fb5a, archive commit 6ccef757ded6d7f9ccb3879887d1d4b562dca7f8; hashes in results/SHA256SUMS. Workflowkopie is documentatie. Exacte Gaia-overlap en gemeten covariantie onbekend. De primaire posterior is uitgevoerd; WP4c nog niet volledig afgerond: radiale posteriorpredictieve bloktoets, overige covariantiegevoeligheid en ruimere synthetische herstelproef staan open. Pas daarna externe bron-specifieke bevriezing en WP4d. Geen gereserveerde score, geen modelwijziging en geen merge.

## Vervolg

[Vooraf vastgelegde vervolgproef](EXTENSION.md): 48 posterior-bloktoetsen, 72 een-factor gevoeligheidsafstellingen en 34 synthetische herstelproeven. Uitvoering en nieuwe resultaten worden afzonderlijk geregistreerd.

## Afsluiting WP4c

De vervolgproef is uitgevoerd: [resultaten en beperkingen](EXTENSION-RESULTS.md). 154 afstellingen voldoen aan de samplercriteria. WP4c is afgerond binnen de afgesproken scope; geen volledige dekkingkalibratie geclaimd. WP4d: eerst bron-specifiek protocol bevriezen en numeriek verifiëren; externe metingen nog niet gescoord. Eerdere open-statusregels in dit verslag beschrijven de toestand van de oorspronkelijke primaire proef, niet de huidige stand.
