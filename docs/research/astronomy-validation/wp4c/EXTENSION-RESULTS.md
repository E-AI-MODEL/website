# WP4c vervolg: resultaten en besluit

[Run 46311446160](https://github.com/E-AI-MODEL/website/actions/runs/46311446160), uitvoeringcommit 2a45cb709579c67596bd8e94a98c89590cdf96fd, resultaatcommit 3e6d74683c2e51849f6a9166a0db6056f84cddb2. De eerdere mislukte preflight 46311082420 blijft bewaard. De herstelde run slaagde voor alle 35 jobs: vier negatieve tellercontroles, volledige preflight, 33 batches en archivering. De bevroren planblob d23f12544398553a48a116e87dc2aaf05208f372 en samplerblob 61e4f4bbf2823032e796f3275344b0cf623de631 zijn ongewijzigd. Alle 154 case-ID's en instellingen komen overeen met de vooraf vastgelegde cases. Dit betreft de onderzoeksrun, niet de checks van de gestapelde PR.

## Numerieke uitvoering

48/48 posterior-bloktoetsen, 72/72 gevoeligheidsafstellingen, 34/34 synthetische afstellingen voldoen aan de samplercriteria in hun eerste ronde. 2464000 bewaarde trekkingen, naast de 128.000 van de primaire posterior. Max Rhat 1.003555, min bulk ESS 2025.3, min tail ESS 1215.9, min E-BFMI 0.6996. Nul divergenties en nul treedepth-saturaties. De 19 covariance-configuraties bleven invariant bij wijziging van de doelwaarden; 16 synthetische paren delen waarheid, ruis en covariance. De analytische M0-referentie en logdichtheidscontrole zijn geslaagd. Dit bewijst uitvoering van het vastgelegde werkmodel, niet correcte fysica of gekalibreerde empirische onzekerheid.

## Posterior-bloktoetsen

Verschil in log-predictieve dichtheid per rij ten opzichte van het vaste M0, geaggregeerd over de drie radiale blokken per meetfamilie. Positief is beter dan M0. De scores integreren de onzekerheid over parameters; conditioneel wordt de in het vooraf vastgelegde werkmodel gedeelde ruis tussen trainings- en toetsblok verwerkt. Marginaal gebeurt dat niet. De score is geen RMSE en blokken zijn geen onafhankelijke experimenten.

| Model | Prior | Ou conditioneel | Bovy conditioneel | Ou marginaal | Bovy marginaal |
|---|---|---:|---:|---:|---:|
| M1 | log | -0.06925 | -0.00417 | -0.10648 | -0.00586 |
| M1 | linear | -0.09457 | -0.00356 | -0.12690 | -0.00921 |
| M2 | log | 0.00421 | -0.00296 | -0.04180 | -0.03603 |
| M2 | linear | -0.02830 | -0.00261 | -0.07115 | -0.03693 |
| M3 | log | 0.15857 | -0.06440 | 0.04399 | -0.04128 |
| M3 | linear | 0.17115 | -0.06599 | 0.05672 | -0.04206 |
| M4 | log | 0.18546 | -0.06350 | 0.06274 | -0.04157 |
| M4 | linear | 0.20328 | -0.06543 | 0.07724 | -0.04259 |

Bij de primaire werkcovariance verbeteren M3 en M4 beide soorten logscore voor Ou onder beide priors, maar niet voor Bovy. Dit wijkt af van de WP4b plug-in conditionele voorspellingen en laat zien dat de verwerking van parameteronzekerheid gevolgen heeft voor de vergelijking. M2/log heeft een kleine positieve conditionele delta op Ou, niet op Bovy. Geen afgesteld model verbetert beide families onder beide priors. Geen algemene modelwinnaar of onafhankelijkheidsclaim.

## Gevoeligheid

Bereik van de posterior-medianen over de 18 niet-primaire joint scenario's met log-uniforme prior. Md en Mb in 1e10 Msun, Mh in 1e12 Msun, a en b in kpc. Dit zijn bereiken van medianen over verschillende werklikelihoods, geen 90%-intervallen.

| Model | Md | Mb | Mh | c2 | a | b |
|---|---|---|---|---|---|---|
| M1 | 6.216–7.265 | 0.232–0.535 | 1.037–1.226 | 10.000–10.000 | 2.600–2.600 | 0.280–0.280 |
| M2 | 5.029–6.836 | 0.271–0.475 | 0.669–0.839 | 13.667–24.695 | 2.600–2.600 | 0.280–0.280 |
| M3 | 6.488–7.482 | 0.468–0.610 | 0.540–0.734 | 14.825–23.300 | 3.088–3.798 | 0.347–0.714 |
| M4 | 6.256–7.434 | 0.479–0.622 | 0.475–0.604 | 16.681–23.288 | 2.965–3.699 | 0.330–0.588 |

De schijfdikte blijft in M3 en M4 breed en gevoelig voor het foutmodel: over de 18 scenario's loopt de envelop van de marginale 90%-intervallen voor b van 0.094 tot 0.970 kpc, bij grenzen 0.08 en 1. De halomassa en concentratie hangen ook af van de modelvorm en foutaannames. Geen van deze waarden is op zichzelf een meting van de fysieke Melkweg. De sensitiviteit is één factor per keer; alle priors, blokken en scenario's zijn niet volledig gekruist.

## Synthetische tegenproeven

Gemiddelde fractie van rijen binnen de marginale 90%-intervallen per kunstmatig gegevensbestand, vervolgens gemiddeld over acht bestanden per model-priorcombinatie. Latent = ware modelvoorspelling, replicaat = nieuwe kunstmatige meting. De twee halovormen delen per paar de waarheid en gestandaardiseerde ruis; dit zijn geen onafhankelijke groepen. De 28/43 meetrijen zijn gecorreleerd.

| Model | Prior | Bestanden | Ou latent | Bovy latent | Ou replicaat | Bovy replicaat |
|---|---|---:|---:|---:|---:|---:|
| M3 | log | 8 | 91.5% | 94.8% | 91.5% | 88.7% |
| M3 | linear | 8 | 96.0% | 75.0% | 79.9% | 89.2% |
| M4 | log | 8 | 90.6% | 95.3% | 92.4% | 88.7% |
| M4 | linear | 8 | 96.9% | 75.0% | 80.8% | 89.5% |

Het herstel varieert sterk tussen simulaties. Voor Bovy is bij de lineaire prior in beide halovormen ten minste één latente dekking van nul aangetroffen. Bij de verwisselde vaste-waarheidproeven levert seed 20261134 op M3 0/71 ware latente voorspellingen binnen het 90%-interval; seed 20261133 op M4 71/71. De eerder uitgevoerde M3 en M4 proeven hadden de omgekeerde seeds en de omgekeerde uitkomst. Dit ondersteunt de verklaring dat gecorreleerde ruis de sterke verschuiving kan veroorzaken bij beide modelvormen. Een geslaagde samplerdiagnose is niet hetzelfde als geslaagd parameterherstel of goede dekking. Acht paren per prior volstaan niet om de 90%-dekking nauwkeurig te kalibreren. Negatieve uitkomsten behouden. Geen volledige simulation-based calibration of empirische kalibratie geclaimd.

## Besluit en archief

WP4c is uitgevoerd binnen de vooraf afgesproken scope. De hoofdproef, oorspronkelijke primaire posterior en onafhankelijke M1-kwadratuur staan vast. Alle vijf modellen worden meegenomen naar WP4d; de gereserveerde pulsar- en VLBI-metingen zijn nog niet gebruikt voor modelafstelling of scoring. WP4d vereist eerst de afzonderlijke bevriezing en numerieke toets van de bron-specifieke externe voorspellingen, selectieregels, geometrie, nuisancepriors en onzekerheidspropagatie. De volledige Reid-eindtabelcontrole en onbekende meetafhankelijkheden blijven aandachtspunten. Põder/Feng worden apart behandeld. Geen wijziging aan het publieksmodel, geen merge.

De volledige resultaatboom 823eb665b4a5a31449131e5798bc0cca2c282409 is overgenomen uit de uitvoering; 686 bestanden, 249923809 bytes. [Index](extension-results/index.json), [SHA256SUMS](extension-results/SHA256SUMS), [samenvatting](extension-summary.json). Er is geen extra volledige reken- of archiefrun toegevoegd; de exacte Git-tree-identiteit wordt na overdracht gecontroleerd. De resultaatbestanden komen uit dezelfde uitvoering en vormen geen nieuwe onafhankelijke proef.
