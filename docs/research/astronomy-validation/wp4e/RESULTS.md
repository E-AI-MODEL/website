# WP4e: uitgevoerde diagnostiek

[Run 46366220361](https://github.com/E-AI-MODEL/website/actions/runs/46366220361) stopte voor de eerste score op een configuratiepad. De twee velden bevinden zich in metrics, niet op het hoogste niveau. Herstelcommit 219e60c9268e257266427db0585514143e97acfd wijzigde alleen de code en regressiecontrole, niet het bevroren protocol. [Run 46366551212](https://github.com/E-AI-MODEL/website/actions/runs/46366551212) slaagde. 80 posteriorbestanden geverifieerd; 59 scenario's, 295 modelvergelijkingen. Maximaal verschil tegenover oorspronkelijke JS op 20 radii 1.4210854715202004e-13 km/s. Alle 59 foutmatrices invariant bij wijziging van de doelwaarden. Geen nieuwe afstelling, geen gecombineerde Gaia-likelihood.

## Primaire vergelijking

| Model | RMSE Põder | RMSE Feng | Bias Feng | Feng contrast |
|---|---:|---:|---:|---:|
| M0 | 9.031 | 14.422 | -13.240 | -5.506 |
| M1 | 8.692 | 14.849 | -14.004 | -4.647 |
| M2 | 7.084 | 11.752 | -10.474 | -5.634 |
| M3 | 5.393 | 13.497 | -12.392 | -6.272 |
| M4 | 4.961 | 13.186 | -12.051 | -6.344 |

Alle waarden in km/s. RMSE van de posteriorgemiddelde voorspelling; bias voorspelling minus waarneming. Bij Põder scoort M4 bij beide primaire priors de laagste RMSE. Bij Feng heeft M2 de laagste primaire RMSE, maar alle vijf gemiddelden vallen buiten alle twaalf gepubliceerde bootstrapintervallen. Niet gelijkstellen aan twaalf onafhankelijke falsificaties. M2 heeft bij de primaire logprior een surrogaat-predictieve 90%-intervalovereenkomst van 8/12. De werkcovariance is niet de gemeten broncovariance.

| Model | Lagere RMSE Põder | Lagere RMSE Feng | Hogere werklogscore Põder | Hogere werklogscore Feng | Feng staartgevoelige score |
|---|---:|---:|---:|---:|---:|
| M1 | 24/30 | 7/29 | 30/30 | 25/29 | 1/29 |
| M2 | 29/30 | 27/29 | 30/30 | 28/29 | 2/29 |
| M3 | 30/30 | 27/29 | 30/30 | 26/29 | 3/29 |
| M4 | 30/30 | 28/29 | 30/30 | 26/29 | 4/29 |

De bekende Feng-contrastmaat (gemiddelde 13.50/14.46 minus 10.52/11.42 kpc) is +5.31 km/s. Alle modellen hebben bij beide primaire priors een negatieve voorspelling, ook hun latente 90%-intervallen zijn negatief. De waargenomen contrastmaat valt buiten alle vijf primaire surrogaat-predictieve 90%-intervallen. Dit contrasteert met een uniforme snelheidsoffset, die exact wegvalt in het contrast. De keuze van dit contrast volgt uit de reeds bekende dip/bump; geen nieuwe ontdekking, p-waarde of blind toetsresultaat. Een niet-axisymmetrisch massaveld, tracerbeweging, selectie, afstands- en zonneparameters of andere effecten kunnen bijdragen. De oorzaak is niet vastgesteld.

WP4e uitgevoerd binnen de bevroren scope. Alle vijf modellen behouden; geen selectie op diagnostische curves of publicatiewijziging. Exacte Gaia-overlap en broncovariance blijven onbekend. WP5 reconstrueert de gepubliceerde meetmethode en onderzoekt de ontbrekende keuzes. WP6 toetst bekende waarheden met simulaties. Zie [resultaten](results/results.json), [samenvatting](results/summary.json), [hashes](results/SHA256SUMS). Exacte resultaatboom 3dd2c71970be3cd35c746c0c38c6cacd4381e459, 4 bestanden, broncommit b4a2a471e69036799237693bf923d784845d92ce. Geen extra archiefrun.
