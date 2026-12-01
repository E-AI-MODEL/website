# WP4c vervolg: bevroren uitvoering

De primaire posterior en onafhankelijke M1-integratie zijn afgerond. De [archiefcontrole](https://github.com/E-AI-MODEL/website/actions/runs/46310378355) is geslaagd: zes parameter/prior-vergelijkingen, controle van opgeslagen posteriorbytes en reproductie van de verwisselde ruis. De originele uitvoer blijft ongewijzigd. Zie audit/independent-check.json en audit/synthetic_audit.json voor de daadwerkelijk waargenomen resultaten.

Voor de aanvullende proef blijven WP4a-v1.1, de 71 ontwikkelrijen, modelgrenzen, priortransformaties, NUTS-instellingen, diagnostiek en de scheiding met gereserveerde data intact. De concrete batch-indeling is vooraf vastgelegd in extension-plan.json. Dit vervolg is geen nieuw modelonderzoek en geen blind experiment.

| Onderdeel | Aantal nieuwe NUTS-afstellingen | Bereik |
|---|---:|---|
| Posterior-bloktoets | 48 | 6 radiale blokken, 4 vrije modellen, 2 priors; primaire covariance |
| Gevoeligheid | 72 | alle 18 overige vooraf vastgelegde fout-/geometriescenario's, 4 vrije modellen, log-uniforme prior |
| Synthetisch herstel | 34 | 16 gepaarde prior-generatieve proeven (8 per prior), telkens beide halovormen; 2 extra proeven met de verwisselde oorspronkelijke ruissleutels |
| Totaal | 154 | Geen MCMC voor vaste M0 |

Gevoeligheidskeuze: wijzig steeds één factor; de lineair uniforme prior is al vergeleken bij de primaire covariance. De 48 bloktoetsen gebruiken beide priors bij de primaire covariance. Een volledige kruising van alle prior-, geometrie-, covariance- en blokvarianten is niet uitgevoerd of vereist voor deze beperkte een-factor-proef. De keuze staat vóór de nieuwe resultaten vast. WP4b bewaart de plug-in blokdiagnoses voor alle 19 scenario's.

Bloktoets: fit alleen de trainingsrijen, bereken de conditionele en marginale predictieve logdichtheid op het weggelaten blok door integratie over de posterior. Vergelijk met de analytische M0-voorspelling; rapporteer scores per blok en meetfamilie, per-keten scores als aanwijzing voor Monte Carlo-variatie. Geen onafhankelijke-fold standaardfout en geen algemene wetenschappelijke rangschikking uit deze scores. Controleer eerst alle M0-blokken tegen WP4b, de logdichtheidsberekening tegen een analytische Gaussische proef en de target-onafhankelijkheid van alle covariance-matrices.

Synthetisch: per paar delen M3/M4 de fysieke waarheid en gestandaardiseerde ruis. Trek voor de 16 nieuwe paren uit de vastgelegde prior en simuleer met de primaire werkcovariance; bewaar ook een nieuwe onafhankelijke kunstmatige meting conditioneel op de waarheid. De twee oorspronkelijke vaste waarheden worden met omgewisselde seeds opnieuw met NUTS getoetst. Rapporteer per simulatie en per meetfamilie de dekking van de ware parameters, latente voorspelling en nieuwe kunstmatige meting. Geen 71 onafhankelijke dekkingsproeven per dataset; de eenheid van herhaling is het gesimuleerde gegevensbestand. Met acht paren per prior is de onzekerheid over dekking groot; geen claim van gekalibreerde posterior of volledige SBC. Alle niet-convergerende gevallen behouden.

De uitvoering gebruikt de bestaande sample.py en de daadwerkelijk geregistreerde versieomgeving uit de eerdere M1-run. Bewaar volledige output per case in een afzonderlijke uitvoerbranch; vat die later samen in deze PR zonder de originele bestanden te overschrijven. Geen externe meting, modelselectie, publiekswijziging of merge. WP4d mag pas beginnen nadat het vervolgresultaat is beoordeeld en de eigen bronspecifieke toetsregels vooraf zijn bevroren.

## Preflightherstel

[Run 46311082420](https://github.com/E-AI-MODEL/website/actions/runs/46311082420) stopte met KeyError: 'block' in gate(): de cases gebruiken de enkelvoudige soortnaam block, het bevroren plan de telling blocks. De afhankelijkheden zijn succesvol geïnstalleerd; de afsteljobs zijn overgeslagen. Expliciete koppeling van de drie soortnamen aan de bestaande telvelden, inclusief totaalcontrole, toegevoegd. De bevroren configuratie, sampler en brondata zijn ongewijzigd. De regressietest accepteert het oorspronkelijke plan en weigert elk van vier foutieve tellingen. De test en volledige preflight moeten slagen vóór afstelling. De mislukte run blijft behouden; nieuwe uitvoering gebruikt een afzonderlijke schone branch.

## Uitvoering afgerond

[Resultaten en beperkingen](EXTENSION-RESULTS.md). Run 46311446160: 35/35 jobs geslaagd, 154/154 cases voldoen aan de samplercriteria. Niet gelijkstellen aan 154 geslaagde wetenschappelijke herstelproeven. De oorspronkelijke foutieve run blijft bewaard.
