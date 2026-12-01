> **Actuele stand:** [CURRENT-STATUS.md](CURRENT-STATUS.md). Dit oorspronkelijke bewijsregister blijft als historische bron behouden; latere werkpakketten en actuele conclusies staan in het overzicht.

# Bewijsregister — 29 november 2026

## Oorspronkelijke baseline

- Broncommit: d81def4e25261e04be6f844e0619ceb5f23029c2; later geïnspecteerde commit f678a07d5fbda145d26faeacfce9c5955b5bc4aa.
- Oorspronkelijke geslaagde GitHub Actions-run: [45562544068](https://github.com/E-AI-MODEL/website/actions/runs/45562544068). De connector bevestigde een geslaagde numerical-validation-job en artifact 14998732037, digest sha256:1b1b7cc139b15560cf4574bf797fb94698c7e83976fc57e26d7a9bb83aafd005.
- [Oorspronkelijke baseline](../../../tests/fixtures/astronomy-baseline.json), [fixture](../../../tests/fixtures/astronomy-rotation-curves.json), [validatiescript](../../../scripts/validate_astronomy.py), [documentatie](../../../content/science-observatory/VALIDATION.md).
- 9 combinaties × 200 stralen × 6 grootheden = 10.800 numerieke vergelijkingen; galpy 1.11.0, Astropy 6.1.7, NumPy 1.26.4. Niet 10.800 onafhankelijke waarnemingen.

## Eerste aparte tegenproef

Handmatig overgenomen functies, Python mpmath met 40 cijfers werkprecisie, 10.800 vergelijkingen binnen oorspronkelijke grenzen. Zeven opzettelijke fouten ontdekt. De eerste proef is een voorlopige zelfreview, geen onafhankelijke externe validatie. Origineel lokaal pakket: astronomy-tegenproef.zip, SHA-256 fef55e5f76dbee57e51df166b0cff2579785f49ee85c6532d1a92d39a112f68a.

## WP1 brongebonden proef

Blob van de originele HTML: 99cdb04df4335063cb05a5055016ca986e3129d7. De 956-byte extractie heeft SHA-256 6d6ba548fc91c8211925a165d9ae1468dbf7318adcfd1ee04907b3e0a87fdaa0. Origineel lokaal pakket: astronomy-wp1-broncontrole.zip, SHA-256 559870d7f3e55077ab54ece76690bb63abde00935ac7196919e1fca2c1734018.

Uitgevoerde proef: Node 22.16.0, Python 3.13.5, mpmath 1.3.0; seed 20261129. Alle 33.840 oorspronkelijke vergelijkingen binnen bestaande toleranties. 89 scenario's, 5.640 stralen over scenario's, zes afgeleide grootheden. De oude matrix mist een doelbewuste interactiefout; de uitgebreide matrix detecteert 1.150 afwijkingen. Twaalf van dertien mutaties boven de bestaande toleranties. De 1-ppm-periodevariant ontsnapt; de later gekozen diagnostische grens van 1e-8 vindt die én de 2-ppm-variant zonder de oorspronkelijke waarden af te wijzen. Geen echte fout in het model afleiden uit opzettelijke mutaties.

Verkennende bekende meetreeksen, geen fit: binnen overlappend bereik 6,58–13 kpc Põder 6 punten (RMSE 7,26 km/s), Feng 7 punten (RMSE 9,77 km/s); alle 13 modelwaarden lager dan metingen. Geen bewijs voor de oorzaak. Geen geharmoniseerde zonneparameters of covariance-analyse.

## Opslag en controle

De originele WP1-ZIP (18 bestanden, 745.101 bytes als ZIP) is volledig uitgepakt in [wp1/](wp1/). De vier grote JSON-bestanden zijn via een afzonderlijke GitHub Actions-reproductie hersteld; de workflow accepteerde uitsluitend bestanden die exact overeenkwamen met hun historische SHA-256. De overige bestanden zijn overgezet of hergebruikt op basis van de oorspronkelijke Git-blobidentificatie. De complete archiefmanifesten staan in [ARCHIVE.md](wp1/ARCHIVE.md) en [ARCHIVE-SHA256SUMS](wp1/ARCHIVE-SHA256SUMS). De run [46301377016](https://github.com/E-AI-MODEL/website/actions/runs/46301377016) is geslaagd; de herstelworkflow blijft buiten deze onderzoeksbranch.

De losse eerdere tegenproef (astronomy-tegenproef.zip) blijft vooralsnog alleen beschikbaar als lokaal origineel. De ZIP-container van WP1 is niet als binair bestand toegevoegd; wel alle oorspronkelijke uitgepakte bestanden. Dit sluit het ontbrekende WP1-bestandsarchief; de overige WP0-taken, volledige WP1-review en WP2–WP7 blijven afzonderlijk open.

## WP2 — eerste fysische audit

Bronextractie en fixture zijn met de historische hashes gecontroleerd. Uitgevoerd met Python 3.13.5, Node 22.16.0, mpmath 1.3.0. Zeven controlegroepen geslaagd, 21 scenario's en dichtheids-/verticale tegenproeven. Broncode en gecomprimeerde oorspronkelijke JSON zijn byte-identiek met de lokale proef; gedecomprimeerde JSON SHA-256 e9397b61e6aee339d36c3791ef64f852e05e1e12ecc7f687e28795f5824bf7ef. Zie [rapport](wp2/README.md), [parameters](wp2/PARAMETERS.md), [bronnen](wp2/SOURCES.md) en [controlehashes](wp2/SHA256SUMS). Geen fit of nieuwe waarnemingsdataset; geen wijziging van het publieksmodel. Geen onafhankelijke externe beoordeling.

## WP3 — eerste gegevensrelease

37 Ou-rijen, 43 Bovy & Rix-rijen en 199 Reid-rijen (198 verschillende bronnamen) uit de versiegebonden publicatietabellen genormaliseerd. De Ou-tabel is vergeleken met de gepubliceerde 185 numerieke velden; geen verschillen. De drie CSV-blobhashes zijn na opslag gecontroleerd. Donlon v3 binary_only.csv ingelezen: 26 rijen, terwijl het artikelabstract 27 noemt. Gepind via broncommit en blob; geen spiegel wegens onduidelijke licentie. Rijen 172/173 van Reid delen een bronnaam; beide bewaard, afhankelijkheid niet verondersteld afwezig. Zie [WP3](wp3/README.md), [bronregister](wp3/registry.json), [controles](wp3/validation.json) en [rolverdeling](wp3/PARTITION.md). Geen fit of voorspelling op nieuwe data. Geen bewijs van volledige statistische onafhankelijkheid. Het controlescript is meegeleverd; ingest- en readbackcontroles zijn daadwerkelijk uitgevoerd. Directe HTTP-ophaalroute niet uitgevoerd wegens DNS.

## WP3 — uitgevoerde aanvullende bronaudit

Zie [audit](wp3/audit/README.md), [uitvoer](wp3/audit/python-run.log) en [Gaia-bronproef](wp3/audit/gaia-probe.json). Run 46306211781: drie tabellen geslaagd, pulsarparser faalde op lege slotregel. Run 46306322512: beide scripts geslaagd, beide originele pulsar-CSV's op blobhash gecontroleerd, niet gespiegeld. 27 pulsars, 26 metingen; A/B één meting. Van 459 numerieke vergelijkingen 457 gelijk; twee onzekerheidsvelden bij J1518+4904 gedocumenteerd. Põder daadwerkelijk opgehaald, checksum bevestigd, 665.660 unieke ID's. Exacte Ou/Feng-eindlijsten en overlap niet vastgesteld. Mislukte downloads betekenen geen nul-overlap. Geen modelscoring of fit. De eerdere paragraaf en validation.json blijven historische eerste controle.

## Verduidelijking bronrechten en nieuwe Gaia-proef

De toestemming voor herpublicatie van de losse Donlon-CSV's is niet vastgesteld en wordt niet als voorwaarde gesteld voor de berekeningen zonder spiegel. De eerdere generieke CC BY-vermelding voor het gepubliceerde artikel is gecorrigeerd; de preprint, uitgeversversie en losse data hebben afzonderlijke voorwaarden. Geen ruwe broncatalogi in deze repository of openbare artifacts. Gaia-run 46306663768 faalde door ontbrekende numpy.in1d in de NumPy/Astropy-combinatie. Herstelde run 46307138011 was bij laatste inspectie bezig. Geen overlapwaarde afleiden uit een mislukte of lopende proef. WP4 nog niet gestart.

## WP4a: protocol voorafgaand aan afstelling

Gebruiker autoriseert beperkte voortgang met Ou en Bovy & Rix, zonder gecombineerde Gaia-likelihood en zonder bronbestanden te spiegelen. [Toetsprotocol](wp4a/README.md), [machineleesbare instellingen](wp4a/protocol.json), [bronnen](wp4a/SOURCES.md) en [protocolcontrole](wp4a/validate_protocol.py). Vijf modellen, vaste inputidentiteiten, brede priorgrenzen, expliciete systematische foutscenario's, radiale bloktoets, optimizer- en samplercriteria en externe-reserveringsregels. Geen fit, geen score op gereserveerde data. Historische WP3-register blijft bevroren als provenance; de latere scopebeslissing staat hier. Exacte Gaia-overlap blijft onbekend. De gerapporteerde nul-cross-correlatie is een werkmodel, geen bewijs van onafhankelijkheid. WP4b–e nog niet gestart.

WP4a-v1.1 corrigeert vóór afstelling de covariance-schaal: vaste M0-voorspelling op rijposities, geen gemeten doelwaarde of gefit model. [Run 46307945957](https://github.com/E-AI-MODEL/website/actions/runs/46307945957) geslaagd; vier inputblobs, 243 synthetische covariance-gevallen en negen negatieve controles. [Uitvoerlog](wp4a/audit.log). Geen astronomische fit of score op gereserveerde data. Gaia-run 46307138011 geannuleerd; geen overlapuitkomst. Exacte overlap en andere eerder genoemde beperkingen blijven open. De toekomstige fitter en volledige 3D-krachtberekening zijn nog niet geïmplementeerd of gecontroleerd.

## WP4b: uitgevoerde 3D-rekenproef en ontwikkelvergelijking

344/344 Bovy-velden gecontroleerd tegen definitieve publicatietabel. Numerieke run 46308892497: 1.297 controles geslaagd. Hoofdproef 46309034024: 21 jobs groen, 8.960 synthetische fitter-/Jacobian-elementen, 19 scenario's, 855 model-scope-evaluaties, 21.888 optimalisatiepogingen, nul volgens criterium inconclusieve fits. Alle 40 resultaatbestanden behouden; aparte lokale solvercontrole. Bij primaire foutaannames verbeteren alle afgestelde modellen de gezamenlijke trainings-NLL maar niet de conditionele radiale blokscore op beide families. Geen algemene winnaar, alle 76 vrije joint fits met minstens één parameter bij grens. [Rapport](wp4b/README.md), [runmanifest](wp4b/run-manifest.json), [resultaten](wp4b/results/index.json). Geen gereserveerde metingen gescoord; WP4c–e open. De daadwerkelijke empirische covariantie is onbekend, exacte Gaia-overlap open. Geen wijziging publieksmodel.

## WP4c: primaire posterior

Run 46309910360: 12 jobs geslaagd, alle acht MCMC-combinaties voldoen aan afgesproken numerieke diagnostiek; 128.000 bewaarde trekkingen. Beide synthetische herstelproeven numeriek geconvergeerd, maar 71/71 versus 0/71 latente waarden binnen marginale 90%-intervallen bij verschillende ruisrealisaties. Negatieve uitkomst behouden; onafhankelijke deterministische ruiswissel toont vergelijkbare verschuiving voor beide halovormen. Geen dekking gekalibreerd. M1 ook onafhankelijk met kwadratuur geïntegreerd. [Rapport](wp4c/README.md), [manifest](wp4c/run-manifest.json), [resultaten](wp4c/results/index.json). Primaire posterior uitgevoerd; radiale posteriorbloktoets en overige covariantiegevoeligheid nog open. Geen gereserveerde score, geen publiekswijziging.

WP4c: archiefcontrole 46310378355 geslaagd, zes vergelijkingen met onafhankelijke M1-integratie en ruisreproductie. Bewijs overgenomen uit auditcommit eefbfb17751fa60528d61892ac1feb8bc9bd6808. Vervolgprotocol en 154 cases vooraf vastgelegd in [EXTENSION.md](wp4c/EXTENSION.md); resultaten nog niet beschikbaar. Geen externe score.

WP4c-uitbreiding: run 46311082420 preflight gefaald op KeyError 'block' door naamverschil met counts.blocks. Installatie geslaagd, cases overgeslagen. Tellerkoppeling hersteld, negatieve tellercontroles toegevoegd, geen wijzigingen aan bevroren ontwerp of sampler. Nieuwe uitvoering vereist geslaagde regressie en preflight.

WP4c vervolg: run 46311446160, 35/35 jobs groen, 154/154 cases voldoen aan samplercriteria, 2.464.000 nieuwe bewaarde trekkingen, nul divergenties en tree-depth saturaties. [Resultaten](wp4c/EXTENSION-RESULTS.md). M3/M4 betere Ou posterior-blokscore, slechtere Bovy-score; geen algemene winnaar. Gepaarde synthetische proeven en omgewisselde ruissleutels bevestigen sterke ruisgevoeligheid; geen dekkingkalibratie. Volledige resultaatboom 823eb665b4a5a31449131e5798bc0cca2c282409 behouden. WP4c uitgevoerd binnen afgesproken scope. WP4d externe score niet uitgevoerd.


WP4d afgerond binnen afgesproken scope: [resultaten en beperkingen](wp4d/RESULTS.md). Alle 35 externe scenario's voldoen aan de numerieke integratietolerantie. M2 heeft in de eindresolutie 35/35 positieve scores op beide families, maar in dev_w_1 wisselt de kleine pulsardelta tussen resoluties van teken; geen robuuste tekenclaim, modelkeuze of publicatiewijziging. WP4e blijft open.


WP4e uitgevoerd: 59 scenario's en 295 modelvergelijkingen. [Resultaten en beperkingen](wp4e/RESULTS.md). Geen van de vijf bevroren modellen reproduceert de positieve Feng-contrastmaat bij primaire aannames; oorzaak niet vastgesteld. WP4a–e uitgevoerd binnen vastgelegde scope. WP5–7 open. Geen publiekswijziging.
