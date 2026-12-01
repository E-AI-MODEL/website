# Melkwegvalidatie: stand van het onderzoek op 1 december 2026

Dit overzicht geeft de actuele stand na de consolidatie op main via [PR #421](https://github.com/E-AI-MODEL/website/pull/421), commit `efc1a66ecb525714018ab1e21262d0d93c7b56d0`. Voor de hoofdvraag, wetenschappelijke betekenis en voorgestelde artikelrichting: [Research overview](OVERVIEW.md). Het oorspronkelijke plan, de eerdere statusnotities, de ruwe resultaten en de mislukte pogingen blijven bewaard. Een geslaagde rekentoets is geen bewijs dat een gekozen massamodel de echte Melkweg juist beschrijft.

## Wat is uitgevoerd?

| Werkpakket | Uitgevoerd resultaat | Wat nog ontbreekt |
|---|---|---|
| WP0 | Bevroren bron en bewijsarchief voor de uitgevoerde onderzoeken; WP1-archief gecontroleerd | De eerdere afzonderlijke tegenproef is niet volledig overgezet; volledige baseline-inventaris voor externe overdracht |
| WP1 | 33.840 vergelijkingen van de oorspronkelijke functies binnen de oorspronkelijke toleranties | Onafhankelijke beoordeling; geen volledige browser- of empirische toets |
| WP2 | 21 scenario's, eenheden en fysische aannames; aantoonbaar verschil tussen MN-schijf en exponentiële Q-dichtheid | Historische parameterherkomst, interpretatie en keuze eventuele correctie |
| WP3 | Bron- en selectiecontroles, pulsartelling, catalogusgebruik zonder spiegeling | Exacte overlap van uiteindelijke Gaia-selecties, broncovariantie |
| WP4a–e | Vijf bevroren modellen, optimalisatie/posterior, bloktoets, gevoeligheid, externe VLBI/pulsartoets en vergelijking met Põder/Feng | Geen modelwinnaar bewezen; werkcovariantie, prior- en modelafhankelijkheid, kleine niet-tekenstabiele scoreverschillen |
| WP5a–b | Kandidaat-reconstructie van Feng, twee Gaia-leveringen, afstands- en geometriegevoeligheid | Exact lidmaatschap 903 publicatiesterren, veld-voor-veld IRSA-replay, totale systematische onzekerheid |
| WP6a–d | Bekende waarheid, dynamische tegenproeven, exacte stationaire DF's, drie FIRE-2-stelsels en volledige Au6-mock, parentweging | Geen exacte GIZMO-kracht, representatieve Cepheïden-mock of causale verklaring; andere observers open |
| WP7 | Twee gecontroleerde overdrachtspakketten; 1.227 oorspronkelijke bestanden, 1.141 historische checksumregels zonder afwijking en 9/9 afgebakende offline reproductietests geslaagd | Pakketten dateren van vóór de aanvullende analyses; onafhankelijke beoordeling, externe herpublicatierechten en model-/publicatiebeslissingen nog open |
| Aanvullende trendcorrectie | 550 oorspronkelijke contrasten gereproduceerd; 611 curves doorgerekend, 580 ondersteunen de affine en kwadratische maat | Retrospectief gekozen contrast; vergelijking van modelgemiddelden, geen gekalibreerde detectie of modelverwerping |
| Ruimtelijke bootstrap | 14.000 pogingen; gepinde AIP-bronnen en 36 oorspronkelijke bingroepen gereproduceerd; twee van zeven schema's voldoen aan de vooraf gekozen 90%-dekking voor de affine maat | Vijf schema's onvoldoende radiale dekking; detrended sectorverschil niet evalueerbaar, totale systematische onzekerheid niet gekalibreerd |

## Wat kunnen we nu zeggen?

**De oorspronkelijke rekencode voert de gekozen analytische modellen nauwkeurig uit binnen de geteste scope.** Dat maakt een afwijking van de metingen niet automatisch een fout van de waarnemers. WP2 laat bijvoorbeeld zien dat de illustratieve Toomre-Q bij R=8,2 kpc 1,315 is met het exponentiële dichtheidsprofiel en 2,004 met de bijbehorende Miyamoto–Nagai-dichtheid, onder gelijk gehouden kappa en sigma. Dat verschil is concreet en vraagt een afzonderlijke beslissing over de publieksillustratie.

**Geen van de vijf bevroren massamodellen reproduceert de positieve lokale contrastmaat uit Feng onder de primaire aannames.** Gepubliceerd contrast +5,310 km/s; M0–M4 -5,506, -4,647, -5,634, -6,272, -6,344 km/s. De contrastmaat was gekozen met kennis van de dip/bump, dus geen blinde ontdekking. M2 is interessant op de externe scores maar de kleinste pulsardelta wisselde van teken tussen integratieresoluties. Geen bewijs voor een algemene modelwinnaar.

**De positieve contrastmaat is goed benaderd in de kandidaat-reconstructie.** IRSA +5,487608, AIP +5,486570 km/s, 899 geselecteerde sterren tegenover 903 in de publicatie, interpolatie-RMSE 0,626 km/s over 10 van 12 publicatiepunten. Alle twintig scenario's op beide leveringen dezelfde selectiehash; grootste binverschil 0,0062901 km/s. Dezelfde Gaia-waarnemingen zijn geen onafhankelijke detecties. De 20 oorspronkelijke scenario's zijn gevoeligheidsvarianten. Bij AIP is het oorspronkelijke sectorverschil +6,525374 km/s; de aanvullende resampling is uitgevoerd, maar het trendgecorrigeerde sectorverschil blijft niet evalueerbaar door ontbrekende ankerpunten in de negatieve sector. De gepaarde afstandsstapintervallen omvatten nul; dat bewijst niet dat afstandssystematiek afwezig is.

**De reconstructie is aantoonbaar gevoelig voor dynamische aannames, waarnemingsgeometrie, tracerleeftijd en weging.** Bij exact geconstrueerde controles is het maximale snelheidsresidu 1,02131e-6 km/s. De ontworpen stroming plus asymmetrische selectie geeft +4,539 km/s bij vlakke krachtreferentie; de sterkste voorgeschreven dynamische verstoring geeft -3,745 tot +6,469 km/s in vier wedges. De contrastniveau-resolutieaudit heeft max 0,187474 km/s verschil en één tekenwisseling vlak bij nul. De drie exact stationaire DF's geven met de vaste gradiënten -0,932 tot +0,837 km/s contrast, met juiste gradiënten vrijwel nul. Deze gecontroleerde systemen tonen mogelijkheden, geen kansverdeling voor de Melkweg.

| Extern stelsel, primaire leeftijd 20–300 Myr | Referentie op overeenkomstige binradiï | Reconstructie | Verschil |
|---|---:|---:|---:|
| FIRE m12f | 2,764 | -11,762 | -14,525 |
| FIRE m12i | -3,332 | -5,400 | -2,068 |
| FIRE m12m | -1,696 | -4,228 | -2,532 |
| Auriga Au6 | -4,374 | -9,164 | -4,789 |
| Au6, alternatieve gelijke parentweging | -4,382 | -7,134 | -2,752 |

Alle waarden km/s; de laatste rij is een gevoeligheidsvariant van hetzelfde Au6-stelsel, geen vijfde stelsel. FIRE-referenties zijn benaderde ringkrachten van dezelfde snapshots; Au6 gebruikt gepubliceerde krachtvelden. De vier primaire oorspronkelijke verschillen zijn negatief, maar andere leeftijden/richtingen/wegingen kunnen een ander teken geven. Bij Au6 0–100 Myr verandert het verschil van -0,908 naar +2,074 km/s door de alternatieve parentweging. De mock is geen exacte Cepheïden-selectie. Geen causale verklaring van Feng, geen universele correctie of statistische frequentie uit vier simulaties.

## Aanvullende analyses (1 december 2026)

De nieuwe affine contrastmaat verwijdert de algemene lineaire trend. Feng: +6,592 km/s; AIP: +7,188 km/s; IRSA: +7,188 km/s. De vijf primaire modelgemiddelden liggen tussen -0,495 en +0,780 km/s. De afwijking ten opzichte van Feng wordt kleiner dan bij het oorspronkelijke contrast, maar het verschil in lokale vorm blijft aanwezig. Kwadratische en andere affine trendkeuzes zijn in het volledige resultaat opgenomen. Zie [trendprotocol](review-followup/trend/PROTOCOL.md) en [resultaten](review-followup/trend/results.json).

De [geslaagde ruimtelijke bootstrap](https://github.com/E-AI-MODEL/website/actions/runs/46682345827) gebruikt exact dezelfde gepinde AIP-bronwaarden en selectie. De 899 sterren (893 binnen 6–18 kpc) zijn onder zeven schema's opnieuw getrokken. Voor het affine contrast voldoen de gewone bootstrap (1.873/2.000 geldige trekkingen, conditioneel bereik 4,14–9,90 km/s) en de verschoven 0,5-kpc-blokken (1.814/2.000, 3,93–10,13 km/s) aan de vooraf vastgelegde 90%-grens. Alle zes ruimtelijke schema's hebben positieve conditionele 2,5%-kwantielen; vijf daarvan voldoen niet aan de grens. Bij alle 1.069 verwijderingen van één bezette cel blijft de contrastmaat positief en ondersteund. Dit is een toets binnen de gekozen rasters en selectie, geen totale meetonzekerheid of globale significantie. Zie [protocol](review-followup/spatial/PROTOCOL.md) en [uitvoer](review-followup/spatial/runner-results/46682345827/).

De affine reconstructie-minus-krachtverschillen voor m12f, m12i, m12m en Au6 zijn respectievelijk -11,66, +1,46, +0,19 en -5,42 km/s. Daarmee verdwijnt de uniforme negatieve richting van het oorspronkelijke contrast; m12m ligt dicht bij nul. De alternatieve Au6-parentweging geeft -2,70 km/s. Geen universele correctie of unieke fysische verklaring.

## Omvang zonder dubbeltelling

FIRE: 16 volledige snapshotdelen, 640.306.812 simulatiedeeltjes en 476.114 geselecteerde jonge sterdeeltjes. Au6: 277 bestanden, 804.707.820 synthetische catalogusregels, 4.119.929 geselecteerde jonge mockregels uit 14.326 parent-ID's; primair 2.459.344 regels uit 8.743 parents. De 804 miljoen regels zijn geen 804 miljoen onafhankelijke waarnemingen. Au6 range-overdracht 27.401.388.032 bytes in de productiescan tegenover 167.388.712.960 bytes taromvang, 83,63% minder; de volledige bron blijft bij Durham. De meetfoutdiagnostiek telt 41.246 primaire gepaarde regels, maar beide contrasten zijn niet evalueerbaar wegens ontbrekende radiale dekking. Dit blijft een ontbrekend resultaat, niet een nul-effect.

## Besluit voor vervolg

Stop het toevoegen van nieuwe grootschalige catalogi als standaardroute. De gecontroleerde WP7-pakketten en afgebakende offline herberekeningen zijn voltooid; zie [uitgevoerde resultaten](wp7/RESULTS.md). Geef nu een afzonderlijke beoordelaar de onderzoeksvraag zonder gewenste conclusie. Maak drie beslissingen expliciet: welke correcties aan het huidige model zijn aantoonbaar nodig, welke fysische varianten verdienen een nieuwe vooraf vastgelegde toets, en welke uitspraken over Feng zijn houdbaar. De aangetoonde Q-profielinconsistentie kan afzonderlijk worden hersteld na beoordeling; geen massamodel kiezen of fit aanpassen op de reeds bekende Feng-contrastmaat.

Nog uit te voeren mogelijke studies zijn geen opdracht om eindeloos door te rekenen. Geef voor ieder vervolg de beslisvraag, verwachte informatiewinst, noodzakelijke data, vaste stopcriteria en de uitkomst die een bestaande conclusie kan veranderen. De oorspronkelijke websitepublicatie en het publieksmodel zijn ongewijzigd. De onderzoeksbestanden zijn gemerged naar main; alle 30 jobs van de [website-CI op de geconsolideerde PR](https://github.com/E-AI-MODEL/website/actions/runs/46699418727) waren geslaagd. De merge heeft geen bestandsverschillen geïntroduceerd ten opzichte van de geconsolideerde onderzoeksbranch. De Codex-review is niet voltooid wegens de gebruikslimiet. Externe wetenschappelijke beoordeling en herpublicatierechten blijven open. De hoofdvraag en bijdrage zijn vastgelegd in [OVERVIEW.md](OVERVIEW.md). [Manuscript v0.3](manuscript/README.md) bevat het artikel (6 pagina's), technisch supplement (10 pagina's), LaTeX-bronnen, elf vectorfiguren, elf ongewijzigde aggregate CSV-bestanden, bronverwijzingen, metadata en checksums. De twee belangrijkste contrastgrafieken staan in de hoofdtekst. De 47 bijbehorende getallen zijn vergeleken met de gepinde trendresultaten; maximale afrondingsafwijking 4,521e-11 km/s. De oorspronkelijke wetenschappelijke resultaten, website en publieksmodel zijn niet gewijzigd. De afzonderlijke beoordeling door een astronoom, definitieve auteursgegevens en herpublicatierechten blijven open.

## Bronnen binnen dit dossier

- [WP1](wp1/README.md), [WP1 archief](wp1/ARCHIVE.md), [WP2](wp2/README.md), [WP3 audit](wp3/audit/README.md).
- [WP4a protocol](wp4a/README.md), [WP4c vervolg](wp4c/EXTENSION-RESULTS.md), [WP4d](wp4d/RESULTS.md), [WP4e](wp4e/RESULTS.md).
- [WP5a](wp5a/RESULTS.md), [WP5b](wp5b/RESULTS.md).
- [WP6a](wp6a/RESULTS.md), [WP6b](wp6b/RESULTS.md), [WP6c](wp6c/RESULTS.md), [FIRE-replicatie](wp6d/FIRE-REPLICATION-RESULTS.md), [Au6 volledig](wp6d/AU6-SCIENCE-RESULTS.md), [Au6 parentweging](wp6d/AU6-PARENT-RESULTS.md).
- [Trendcorrectie](review-followup/trend/PROTOCOL.md), [ruimtelijke bootstrap](review-followup/spatial/PROTOCOL.md), [resultaatarchief](review-followup/spatial/runner-results/46682345827/).
- [WP7 beoordelingsprotocol](wp7/PROTOCOL.md), [uitgevoerde pakket- en reproductietoetsen](wp7/RESULTS.md).

Deze synthese is een brongebonden zelfreview op de aangehaalde uitgevoerde resultaten, geen nieuw experiment of onafhankelijke beoordeling. De oorspronkelijke bronversies en archieven zijn leidend.
