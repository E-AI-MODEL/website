# WP4d: externe toets, afgerond binnen de vooraf vastgelegde scope

Alle vijf modellen zijn zonder nieuwe afstelling beoordeeld in 35 vooraf vastgelegde scenario's. De broncontrole, selectie en werkhypothesen staan in [protocol.json](protocol.json), [README.md](README.md) en [source-check.json](source-check.json). De scores zijn composiete marginale voorspelscores, geen gezamenlijke likelihood van onafhankelijke meetrijen. De geselecteerde VLBI-set telt 160 rijen en 159 unieke bronnamen; de pulsarset telt 25 metingen. De overige 39 VLBI-rijen en één pulsarmeting zijn buiten het vooraf gekozen domein gehouden op basis van afstandsondersteuning, niet op basis van modelresiduen. Geen gereserveerde meetwaarden gebruikt om parameters af te stellen.

## Uitvoering en archiefherstel

De oorspronkelijke [run 46313285875](https://github.com/E-AI-MODEL/website/actions/runs/46313285875) had 36 geslaagde jobs (preflight en 35 scores); de archiefjob stopte op bit-exacte vergelijking van selectiegetallen. De eerste [herstelrun 46313877339](https://github.com/E-AI-MODEL/website/actions/runs/46313877339) stopte op een strikte kansgrens. De tweede [herstelrun 46314876205](https://github.com/E-AI-MODEL/website/actions/runs/46314876205) slaagde. Alle 36 oorspronkelijke ZIP-digests gecontroleerd en JSON-bestanden bytegetrouw behouden. Identiteiten, selectie, redenen en aantallen gelijk. Maximaal absoluut kansverschil 1.887379141862766e-15; maximale overschrijding van de eenheidsgrens 8.881784197001252e-16. Geen kanswaarden afgekapt of herschreven. Geen voorspellingen opnieuw berekend. De oorspronkelijke mislukte runs blijven zichtbaar. Zie [archiefcontrole](results/archive-recovery.json). Alle 35 scenario's voldoen aan de vooraf vastgelegde integratietolerantie; dit is niet hetzelfde als zekerheid over het teken van ieder klein scoreverschil.

## Resultaten

Delta composiete logscore per bronnaam of pulsarmeting tegenover M0; positief betekent betere voorspelscore in dat specifieke scenario, geen statistische significantie.

| Model | VLBI beter | Pulsars beter | Beide beter | VLBI bereik delta | Pulsars bereik delta |
|---|---:|---:|---:|---:|---:|
| M1 | 31/35 | 1/35 | 1/35 | -0.232154 tot 0.078703 | -0.056147 tot 0.014836 |
| M2 | 35/35 | 35/35 | 35/35 | 0.016390 tot 0.234633 | 0.000782 tot 0.057195 |
| M3 | 34/35 | 2/35 | 2/35 | -0.012182 tot 0.322534 | -0.047592 tot 0.031517 |
| M4 | 34/35 | 1/35 | 1/35 | -0.015650 tot 0.325143 | -0.052590 tot 0.019084 |

M2 heeft in de hoogste gebruikte integratieresolutie in alle 35 scenario's positieve scores op beide families. M3/M4 verbeteren VLBI vaak sterker, maar verslechteren de rauwe pulsarscore meestal. De pulsarverbetering van M2 is klein: bij primaire logprior +0.010982 nat per meting, RMSE 2.937280 versus 2.940468 mm/s/jaar en bij beide 76% van de 25 metingen binnen het 90%-predictieve interval. De scenario's delen meetgegevens en zijn geen onafhankelijke herhalingen. De afzonderlijke gecorrigeerde ALOS-score is een plug-in diagnose en is niet bij de rauwe pulsarscore opgeteld.

**Numerieke grens van de conclusie:** in dev_w_1 (w=0, geen gemeenschappelijke constante component in de ontwikkelcovariance) is de pulsardelta voor M2 -0.001550477 bij 2^13 trekkingen; 0.000781880 bij 2^14 trekkingen. Beide resoluties voldoen aan de vooraf vastgelegde tolerantie, maar het teken wisselt. De telling 35/35 beschrijft de uiteindelijke opgeslagen scores; een positieve delta in elk scenario is niet met tekenstabiele precisie vastgesteld. Geen nieuwe modelkeuze op basis van deze kleine verschillen. M2 is een kandidaat voor verder onderzoek, geen bewezen superieur fysisch model. Andere onzekerheden blijven bestaan: de werkcovariantie, afstandsprior, maserselectie, niet-cirkelvormige beweging, pulsartimingcovariantie en mogelijke afhankelijkheid tussen bronnen. Het experiment is niet blind.

## Volgende stap

WP4d uitgevoerd binnen het vastgelegde protocol, inclusief de hierboven beschreven resolutiebeperking. WP4e vergelijkt de vijf bevroren modellen afzonderlijk met de reeds bekende Põder- en Feng-rotatiecurves. Beide zijn diagnostische gegevens, geen blind gereserveerde metingen. De exacte Gaia-overlap is onbekend; geen gezamenlijke likelihood of Bayesfactor tussen de datasets. Geen nieuwe fit, geen wijziging aan het publieksmodel, geen merge.

[Alle resultaten](results/index.json), [bestandshashes](results/SHA256SUMS), [oorspronkelijke artifactmanifest](artifact-manifest.json). Resultaatboom 2552bd13a95ea157947616992b01942dba160572 (39 bestanden), broncommit cbe24bb84d3f0434e93d43d2ac0e4adaa282c348. De archiefherstelcode en workflowkopie bewaren de twee reparaties. Geen nieuwe volledige archiefrun vereist: na overdracht wordt de Git-tree-identiteit gecontroleerd.
