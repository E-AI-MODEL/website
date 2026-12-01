# Plan van aanpak — Melkwegvalidatie

> **Actuele stand (1 december 2026):** zie [CURRENT-STATUS.md](CURRENT-STATUS.md). De oorspronkelijke planstatus en voortgangsnotities hieronder zijn historisch; ze beschrijven de stand op het betreffende moment, niet de actuele uitvoeringsstatus. WP7 is voorbereid, geen onafhankelijke beoordeling voltooid.

**Versie 0.1 | 29 november 2026 | onderzoeksplan, geen afgeronde wetenschappelijke validatie**

## Onderzoeksvraag

Welke uitspraken over de berekeningen en fysieke modellen van de Melkweg zijn aantoonbaar houdbaar, en onder welke aannames? Beoordelen van de methode en metingen van Qikang Feng et al. (2026) is een deelvraag. De twee gepubliceerde rotatiecurves van Põder en Feng zijn geen concurrerende formules. Een afwijking van de eigen voorspelling kan aan ons model, de meetmethode, systematiek of meerdere oorzaken liggen.

## Werkpakketten

| WP | Werk | Uitkomst / besliscriterium | Status |
|---|---|---|---|
| WP0 | Bevries bestaande code, brondata, softwareversies, rapporten, checksums en CI-run | Herleidbare baseline, ongewijzigde bron en volledige herkomst | Deels voltooid |
| WP1 | Hoogprecisie-referentie uit potentialen; vaste, extreme en willekeurige testcombinaties; doelbewuste mutaties | Originele rekenfuncties voldoen aan vooraf bestaande toleranties; positieve en negatieve controles vastgelegd | Uitgevoerd; externe review ontbreekt |
| WP2 | Herkomst constanten, eenheden, massadefinities, parameterwaarden en fysieke aannames; controleer NFW M200/r200/concentratie en impliciete kosmologie, schijf/bulge/Toomre-Q | Parameterregister met primaire bron, conventie, geldigheidsgebied en onzekerheid; analytische tegenproeven en alternatieve verklaringen | Eerste natuurkundige audit uitgevoerd; herkomst en review deels open |
| WP3 | Nieuwe meetreeksen, tracers, catalogusoverlap, geometrie, gegevenslicenties en herleidbaarheid | Afzonderlijke ontwikkel- en toetsdata vooraf vastleggen; geen dubbele telling van gedeelde waarnemingen | Pulsartelling en scripts geverifieerd; geen herpublicatie broncatalogi nodig; exacte Gaia-overlap open |
| WP4 | Gevoeligheidsanalyse, gedeelde zonneparameters, correlaties, likelihoods, priors en onzekerheidspropagatie | Vergelijk modellen op gelijkwaardige voorwaarden; controleer parameteridentificeerbaarheid en modelmisspecificatie; behoud negatieve uitkomsten | WP4a protocol gecontroleerd; WP4b 19 scenario's uitgevoerd; WP4c primaire posterior uitgevoerd; bloktoets en gevoeligheid open; WP4d–e niet uitgevoerd |
| WP5 | Reconstructie Feng et al. (2026), selectie van Cepheïden, afstandsbepaling, Jeans-correctie, binning en systematiek | Reproduceer de tabel uit brondata indien beschikbaar; registreer afwijkingen en onverklaarde verschillen; geen resultaat toeschrijven aan Feng zonder passende toets | Gepland |
| WP6 | Toets reconstructiemethoden met synthetische stelsels / simulaties met bekende waarheid | Test herstel van een bekende rotatiecurve onder evenwicht, verstoring, geometrie en selectiefouten; bepaal waar methode faalt | Gepland |
| WP7 | Externe reproduceerbaarheid en rapportage | Zelfstandig deelbaar pakket; onafhankelijke beoordelaar krijgt vraag, bronnen en versies zonder gewenst oordeel; beperk claims tot daadwerkelijk bewijs | Gepland |

## Afspraken vóór nieuwe empirische toetsing

- Behoud de oorspronkelijke technische benchmark als regressietest. Beoordeel wetenschappelijke fit los daarvan; slechtere fit op bekende data mag niet automatisch een fysiek alternatief blokkeren.
- Leg hypothesen, toegestane modellen, parameterruimtes, priorverdelingen, foutmaten, onzekerheden, dataselectie, uitsluitcriteria en beslisregels vast vóór nieuwe toetsresultaten worden bekeken. Dit is nog geen preregistratie.
- Toets eerst de verklaring dat ons eigen standaardmodel te lage snelheden geeft. Behoud ook de nulhypothese dat het verschil door gedeelde aannames of tracer/systematische effecten wordt verklaard.
- Houd technische verificatie, empirische validatie, statistische inferentie en externe reproductie apart. Aantallen berekeningen zijn geen aantallen onafhankelijke astronomische waarnemingen.
- Gebruik geen gewone willekeurige 80/20-splitsing van twaalf bekende geaggregeerde radiale punten als bewijs van generaliseerbaarheid. Bij modelafstelling: reserveer werkelijk ongeziene, zo onafhankelijk mogelijke data; behandel gedeelde systematiek/covariantie expliciet.
- SPARC is een apart generalisatieonderzoek naar massamodellen voor andere sterrenstelsels, geen directe toets van Fengs Gaia-Melkwegmeting. MCMC en Bayes-factoren pas inzetten na inhoudelijke model- en likelihooddefinitie.
- Registreer elke proef met commit/blob, uitvoeromgeving, fixtures, random seed, hypothese, acceptatiecriteria, ruwe uitvoer, negatieve resultaten, tijdstip en beperking. Behoud oude evidence bij reparaties; wijzig geen oorspronkelijke tolerantie om een gewenste uitkomst te krijgen.
- Maak een zelfstandig, minimaal deelbaar onderzoekspakket zonder volledige website-repository, persoonsgegevens of private gegevens. Deel niets extern en wijzig geen publieksmodel zonder afzonderlijke beoordeling.

## Primaire aanknopingspunten

- Põder et al. (2023), A&A 676 A134: https://doi.org/10.1051/0004-6361/202346474
- Feng et al. (2026), MNRAS stag011: https://doi.org/10.1093/mnras/stag011
- Koop et al. (2024), toetsing Jeans-methodiek met simulaties: https://doi.org/10.1051/0004-6361/202450911
- Ou et al. (2024), rotatiecurve en systematiek: https://academic.oup.com/mnras/article/528/1/693/7513209
- Oberkampf & Roy, Verification and Validation in Scientific Computing: https://www.cambridge.org/core/books/verification-and-validation-in-scientific-computing/05CA1F8F3CCB5AE5445FDF55239A0183

Dit plan gebruikt bronnen uit eerder onderzoek, niet een volledig nieuw literatuuronderzoek. WP2 bevat een uitgevoerde eerste fysische audit. Zie [WP2](wp2/README.md). Zie [WP3](wp3/README.md) voor de gegevens en vastgelegde indeling. Zie [WP3-bronaudit](wp3/audit/README.md). WP4a is gestart na expliciete scopekeuze: geen gecombineerde Gaia-likelihood. Zie [WP4a](wp4a/README.md). WP4b uitgevoerd, zie [resultaten](wp4b/README.md); Zie [WP4c](wp4c/README.md): primaire posterior uitgevoerd, bloktoets en gevoeligheid open; WP4d–e nog niet uitgevoerd. Het publieksmodel blijft ongewijzigd.

## Actuele stand WP4

WP4a, WP4b en WP4c uitgevoerd binnen vastgelegde scope. Zie [WP4c vervolgresultaten](wp4c/EXTENSION-RESULTS.md). WP4d nog niet begonnen; bron-specifiek protocol en numerieke toetsen vóór externe scoring. WP4e–WP7 open. Geen wijziging publieksmodel.


WP4d afgerond binnen afgesproken scope: [resultaten en beperkingen](wp4d/RESULTS.md). Alle 35 externe scenario's voldoen aan de numerieke integratietolerantie. M2 heeft in de eindresolutie 35/35 positieve scores op beide families, maar in dev_w_1 wisselt de kleine pulsardelta tussen resoluties van teken; geen robuuste tekenclaim, modelkeuze of publicatiewijziging. WP4e blijft open.


WP4e uitgevoerd: 59 scenario's en 295 modelvergelijkingen. [Resultaten en beperkingen](wp4e/RESULTS.md). Geen van de vijf bevroren modellen reproduceert de positieve Feng-contrastmaat bij primaire aannames; oorzaak niet vastgesteld. WP4a–e uitgevoerd binnen vastgelegde scope. WP5–7 open. Geen publiekswijziging.


WP5a uitgevoerd binnen de bevroren kandidaat-scope: [resultaten](wp5a/RESULTS.md), 13077/13077 Gaia-ID's gekoppeld, 3424 Skowron-afstanden, twintig scenario's, 899 geselecteerde sterren (Feng 903), interpolatie-RMSE 0,626 km/s op tien punten. Exacte selectie, volledige reproductie en externe review niet vastgesteld. WP5b, WP6 en WP7 open.

WP5b AIP-kandidaat uitgevoerd: [resultaten](wp5b/RESULTS.md), 20/20 gelijke selecties, maximale bin-snelheidsafwijking tegenover IRSA 0,00629 km/s, 2.000 gepaarde bootstrap-trekkingen (1.972 gezamenlijk evalueerbaar), sectorcontrastverschil 6,525 km/s beschrijvend. Exacte IRSA-sterreplay, veldvergelijking, sectoronzekerheid en externe review blijven open. WP6 kan onafhankelijk beginnen; publieksmodel ongewijzigd.

WP6a uitgevoerd: [resultaten](wp6a/RESULTS.md), 15 gecontroleerde kinematische proeven. Zes bekende waarheidcontroles geslaagd; opgelegde stroming plus asymmetrische selectie geeft +4,539 km/s bij vlakke waarheid. Geen fysische verklaring vastgesteld; geconstrueerde snelheidsvelden, geen zelfconsistente dynamische simulaties. WP6b baanintegratie en verdere onafhankelijke simulaties open. Publieksmodel ongewijzigd.

WP6b uitgevoerd binnen vastgelegde testdeeltjesscope: [resultaten](wp6b/RESULTS.md), 16.384 tracers per potentiaal, drie potentialen, twee tijden, vier richtingen. Numerieke gates geslaagd. Bij sterkste verstoring na 1 Gyr contrast -3,745 tot +6,469 km/s over vier wedges bij vlakke axisymmetrische achtergrond; nulcontrole heeft ook niet-nul contrast. Contrastconvergentie en realistische onafhankelijke simulaties blijven open. Geen fysische verklaring vastgesteld of publiekswijziging.

WP6c uitgevoerd: [resultaten](wp6c/RESULTS.md), 150 contrastvergelijkingen, maximale resolutieafwijking 0,187474 km/s, één tekenwisseling; drie stationaire DF's met juiste gradiënten herstellen de vlakke waarheid, oorspronkelijke Jeans-aannames geven contrast -0,932 tot +0,837 km/s. WP6d externe simulaties nog open. Geen publiekswijziging.

WP6d eerste externe FIRE-2-pilot m12f uitgevoerd: [resultaten](wp6d/M12F-RESULTS.md). Alle vier snapshotbestanden, 161.341 unieke jonge sterdeeltjes, krachtveldresolutieverschil maximaal 0,003432 km/s. Primair contrastverschil -14,525 km/s tegenover dezelfde-snapshot krachtreferentie; sterpopulatie en richting beïnvloeden de uitkomst. Benaderd krachtveld, geen Cepheïden-mock of fysische oorzaak vastgesteld. m12i/m12m, Auriga en externe toetsing blijven open.

WP6d FIRE-2-replicatie uitgevoerd: [drie stelsels](wp6d/FIRE-REPLICATION-RESULTS.md). 16/16 snapshotdelen; 476.114 jonge sterdeeltjes, primaire contrastafwijkingen -14,525, -2,068, -2,532 km/s. Alle numerieke gates geslaagd. Benaderde krachtreferentie, geen exacte GIZMO-zwaartekracht, geen Cepheïden-mock of causale verklaring. Auriga, gepubliceerde krachtmodelvergelijking en WP7 blijven open.

WP6d Au6 volledige externe krachtveld/mock-proef geslaagd: [resultaten](wp6d/AU6-SCIENCE-RESULTS.md). Alle 277 bestanden/804.707.820 catalogusregels, 4.119.929 geselecteerde jonge mocksterren uit 14.326 parent-ID's. Primair contrast -9,164 tegenover -4,374 km/s krachtveld bij overeenkomstige binradiï, verschil -4,789 km/s. Sterpopulatie en selectie beïnvloeden de uitkomst; twee primaire richtingen en gepaard geobserveerd/waar contrast ontbreken wegens radiale dekking. Geen Cepheïden-identificatie of causale verklaring. Parent- en footprintgevoeligheid, andere observers, FIRE-potentialen en onafhankelijke beoordeling blijven open.


WP6d parentweging uitgevoerd: [resultaten](wp6d/AU6-PARENT-RESULTS.md). 35 checkpoints, 15 oorspronkelijke curves exact gereproduceerd, vier fixtures geslaagd. Primair contrastverschil -4,789 naar -2,752 km/s; jongste leeftijd -0,908 naar +2,074 km/s. De alternatieve weging is een gevoeligheidsproef, geen bewezen correctie. De uitgevoerde WP6d-scope is afgerond; WP7 overdracht en onafhankelijke beoordeling nog open. Zie [actuele synthese](CURRENT-STATUS.md) en [WP7 protocol](wp7/PROTOCOL.md).


WP7 pakketbouw en afgebakende offline reproductie uitgevoerd: [resultaten](wp7/RESULTS.md). Run 46641124923 geslaagd. 1.227 oorspronkelijke bestanden, 69 historische checksumlijsten met 1.141 regels zonder afwijking; 9/9 tests opnieuw uitgevoerd, WP1 oorspronkelijke resultaten byte-identiek. Onafhankelijke beoordeling en herpublicatierechten blijven open; geen nieuwe grootschalige catalogusberekening, merge of publieke modelwijziging.
