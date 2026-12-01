# WP4a: statistisch toetsprotocol

Versie 1.1, 29 november 2026. Vastgelegd vóór de eerste WP4-fit. De bekende resultaten uit WP1–WP3 zijn niet blind; dit is een gedateerde interne protocolbevriezing, geen openbare preregistratie of onafhankelijk onderzoek. De uitvoerbare instellingen staan in [protocol.json](protocol.json). De huidige website en benchmark blijven intact.

## Vraag en toetsbare verwachtingen

Kan het huidige analytische Melkwegmodel tegelijk de rotatiecurve en de verticale kracht verklaren binnen verdedigbare onzekerheden? Is extra vrijheid in de massa's voldoende, of is de vorm van schijf of halo van belang? Een lagere fout na fitten is op zichzelf geen bewijs. Het ongewijzigde model blijft een volwaardige referentie. De vijf varianten mogen ook allemaal onvoldoende blijken.

| ID | Model | Vrije parameters | Vraag |
|---|---|---:|---|
| M0 | Exacte defaults WP1, MN + Hernquist + NFW | 0 | Hoe goed is het huidige model zonder afstelling? |
| M1 | Zelfde vormen, vrije drie massa's | 3 | Is de afwijking vooral een keuze van massa's? |
| M2 | M1 plus vrije haloconcentratie | 4 | Is de vaste concentratie te beperkend? |
| M3 | M2 plus vrije MN-parameters a en b | 6 | Voegen verticale krachten informatie over schijfvorm toe? |
| M4 | M3 met gNFW, binnenhelling gamma=0 | 6 | Is een halo met eindige centrale dichtheid op gelijke voorwaarden een alternatief? |

M0 heeft geen centrale puntmassa in de rotatieberekening; behoud dit voor alle hoofdvarianten. Voeg de in WP2 genoemde Sgr A*-massa uitsluitend toe in een gevoeligheidsproef. De primaire G en impliciete H0 blijven zoals WP1. De bulgeschaal blijft 0,6 kpc. Geen gascomponent bijfitten zonder afzonderlijk vooraf vastgelegd vervolgexperiment. De enkele MN-schijf is een effectieve massacomponent, niet een gemeten zuivere stellaire massa.

NFW en de cored gNFW hebben gelijke buitenhelling -3. Vergelijk dezelfde definitie c2=r200/r_-2, waarbij r_-2=(2-gamma)rs en r200^3=G Mh/[100(H0/1000)^2]. Mh is hier de halo-massa binnen die normalisatiestraal, geen universeel totaal inclusief baryonen. Bij gamma=1 is F(x)=ln(1+x)-x/(1+x); bij gamma=0 is F(x)=ln(1+x)-x/(1+x)-0.5[x/(1+x)]^2. M(<r)=Mh F(r/rs)/F(r200/rs). Voor kleine x stabiele reeks gebruiken. Dit legt M4 vast zonder een extra vrije parameter. Zie [bronnen](SOURCES.md).

## Toegestane parameters

| Parameter | Default | Onder- en bovengrens | Eenheid |
|---|---:|---:|---|
| Schijfmassa Md | 6,8 | 2–10 | 10^10 M_sun |
| Bulgemassa Mb | 1 | 0,2–2,5 | 10^10 M_sun |
| Halomassa Mh | 1,12 | 0,2–3 | 10^12 M_sun |
| c2 | 10 | 4–25 | dimensieloos |
| a | 2,6 | 1,5–4,5 | kpc |
| b | 0,28 | 0,08–1 | kpc |

Dit zijn vooraf gekozen brede verkenningsgrenzen, geen door literatuur geschatte 95%-intervallen. Ze omvatten de WP2-contrasten en de oorspronkelijke waarden. Primaire prior per vrije parameter: onafhankelijk uniform in log(p) binnen deze grenzen, dus dichtheid 1/[p ln(max/min)] in fysieke eenheden. Gevoeligheid: uniform in p op dezelfde grenzen. Geen van de eerder bekende meetreeksen of uit dezelfde toetsdata afgeleide massaparameters als prior toevoegen. Bij grensoptima, grote priorafhankelijkheid of slecht bepaalde parameters: melden, niet de grenzen vergroten totdat een gewenst resultaat verschijnt. Uitbreiding is een nieuw protocol.

## Data: vaste afbakening

- Ou 2024: 28 van de 37 gepubliceerde bins met R<=20 kpc. De negen overige blijven ongewijzigd, buiten het primaire modelbereik. Gebruik gepubliceerde R en v_c, geen uniforme correctie naar een andere zonneafstand. De auteurs berekenen v_c met eigen tracer- en zonneconventies.
- Bovy & Rix 2013: alle 43 MAP-rijen, uitsluitend positieve |Kz|/(2 pi G) op |z|=1,1 kpc in M_sun/pc^2. De Sigma-kolom niet ook gebruiken. Voor primaire R0=8,2 kpc: R=R0-(R0-R)_tabel. De auteurs testen dit verschuivingsprincipe voor twee MAPs; het is een benadering voor alle 43, geen volledige heranalyse. Test R0=8, 8,178 en 8,277 als afzonderlijke gevoeligheden.
- Põder en Feng: al bekende diagnostiek, buiten de ontwikkellikelihood. De onbekende exacte Gaia-ID-overlap blokkeert geen Ou-only rotatiefit, maar wel een gezamenlijke onafhankelijke-likelihoodclaim. Geen resultaten uit de nog lopende bronproef gebruiken om de fitregels aan te passen.
- Reid en Donlon: gereserveerd voor WP4d. Geen fit, modelkeuze of model-residu-inspectie op deze gegevens in WP4b/WP4c. De bronbestanden van Donlon worden rechtstreeks opgehaald met hashcontrole, niet gespiegeld. Beide externe families kunnen gedeelde fysische aannames en zonneparameters hebben.
- Geen nieuwe rijen verwijderen op grond van residuen. Alle aantallen, gebruikte rijen, uitgesloten rijen en redenen in uitvoer. Geen domeinuitbreiding na tegenvallende uitkomst.

## Rekengrootheden en meetmodel

Gebruik één 3D-potentiaal voor v_c, Kz en relatieve versnelling; niet de exponentiële Q-dichtheid uit de app. Voor MN: B=sqrt(z²+b²), D=sqrt(R²+(a+B)²), a_R=-G Md R/D³, a_z=-G Md (a+B)z/(B D³). Voor Hernquist: r=sqrt(R²+z²), a=-G Mb/(r+ab)² * (R,z)/r. Voor de sferische halo: a=-G M(<r)/r²*(R,z)/r. Sommeer krachten, v_c=sqrt(-R a_R(R,0)); Kz=|a_z(R,1.1)|/(2 pi G 10^6). Q wordt niet gefit. Teken-, eenheden-, normalisatie- en gradientcontroles plus WP1-JS-vergelijking zijn verplicht vóór fitten. De app is niet gevalideerd als 3D-waarnemingsmodel; de nieuwe krachtimplementatie moet dit afzonderlijk aantonen.

## Foutmodel vóór afstelling

Ou rapporteert 2–4% systematiek tot 22 kpc, los van kleine statistische tabelonzekerheden. Bovy & Rix: gepubliceerde Kz-punten zijn inferenties uit chemische subpopulaties binnen een fiducieel model; hun sectie IV.3 toont onder andere gevoeligheid voor aangenomen rotatiecurvehelling. Geen bron levert hier de volledige covariance. Gebruik daarom expliciete werkmodellen voor correlatie, geen alsof-gemeten covariantie.

Voor één bronfamilie: C_ij = delta_ij s_i² + q_i q_j f² [w+(1-w) exp(-0.5((R_i-R_j)/L)²)]. q is de positieve voorspelling van het bevroren M0-model op de gepubliceerde rijposities onder de primaire geometrie. Bereken q uitsluitend uit de rijposities en de vaste referentieparameters, niet uit de gemeten doelwaarden. Bevries q voor alle modellen, blokken en gevoeligheden, ook bij geometrievarianten. Hierdoor kan de gemeten doelwaarde van een weggelaten blok de variantie niet ongemerkt beïnvloeden. Primaire Ou s=(err_plus+err_minus)/2, f=3%, L=3 kpc. Bovy s=gepubliceerde Kz-fout, f=10%, L=1 kpc. w=0,5 is het globale aandeel van de systematische variantie. De Bovy 10% en kernelvorm zijn gekozen stresstest-aannames, geen gemeten standaarddeviaties; ook Ou's 2–4% is niet aangetoond als Gaussische 1-sigma. Werk met een Gaussische werklikelihood inclusief logdet(C); niet alleen chi-kwadraat. Primaire cross-familiecorrelatie nul, conditioneel werkmodel en geen claim van onafhankelijkheid. Sensitiviteit: gedeelde globale termen met rho=-0,5 en +0,5, cross-block rho f_Ou f_Bovy w q_i q_j. Controleer positief-definietheid met Cholesky. Rapporteer per familie ook afzonderlijke fits en scores.

Vooraf vastgelegde gevoeligheden, elk één factor gewijzigd ten opzichte van primair: Ou f=2 en 4%; Bovy f=5 en 15%; w=0 en 1; beide L half/dubbel; de boven- en onderfout afzonderlijk voor Ou; cross-rho +/-0,5; de R0-varianten, H0=67,4/73 en puntmassa. Niet alleen gunstige scenario's tonen. Behoud binnen-familiecorrelatie bij bloktoetsen. Bij een mislukte covariance- of eenhedentest: stop. Dit levert scenario-afhankelijke onzekerheidsintervallen op, geen volledige gemeten foutverdeling.

## WP4b: optimalisatie en interne toetsen

Werk in log-parameters; maximale werklikelihood binnen fysieke grenzen, niet prior-posterior verwarren. Voor elke vrije variant 32 vooraf bepaalde starts (baseline + 31 seed 20261129 uniforme log-starts), L-BFGS-B, max 3000 iteraties; archiveer alle starts, status, parameters, objectief en gradient. Minstens drie geslaagde starts binnen absolute 1e-4 van beste NLL; anders eenmaal 32 nieuwe starts met seed 20261130, daarna inconclusief. Bepaal grensafstand in log-ruimte; minder dan 1% bereik markeren. SVD van ge-whitende Jacobian in geschaalde log-parameters: conditiegetal >1e6 of rangtekort als waarschuwing. Geen inverse Hessian als betrouwbaar interval bij grens of degeneratie. Rapporteer per familie RMSE, bias, NLL, whitened residuen; M0 niet overslaan.

Radiale bloktoets: Ou op native R [<10,10–<15,>=15]; Bovy [<6,6–<7,>=7]. Per blok trainen op overige blokken plus andere ontwikkelfamilie; geen random splitsing van gecorreleerde punten. Voor testblok B en training A: conditionele voorspelling mu_B+C_BA C_AA^-1(y_A-mu_A), covariance C_BB-C_BA C_AA^-1 C_AB. Rapporteer ook marginale voorspelling zonder residuele correctie; WP4b plug-in voorspelling zonder parameteronzekerheid, WP4c posterior predictive. Gemiddelde en opgetelde logscore per familie, met gepaarde verschillen ten opzichte van M0; alle blokken, RMSE in eigen eenheden en bias. Geen onafhankelijke-fold standaardfout rapporteren. Interne bloktoets is voorspellingsdiagnostiek binnen bekende bronfamilies, geen onafhankelijk experiment. Alle scenario's en negatieve uitkomsten behouden. Geen winnaar op trainingsfit alleen.

## WP4c: onzekerheid en identificeerbaarheid

NUTS, vier afzonderlijke ketens, 2.000 warmup en 4.000 bewaarde draws per keten, seed 20261130 met afgeleide chain seeds, target_accept 0,95 en max tree depth 12. Leg de concrete versieomgeving vóór uitvoering vast; geen stille samplerwissel. Gebruik een correcte transformatie en Jacobian voor log-uniform versus lineaire prior. Test priorpredictieve plausibiliteit zonder gereserveerde data, en parameter-/voorspellingsherstel op synthetische data met bekende waarheid (geen belofte dat niet-identificeerbare parameters herstelbaar zijn). Rank-normalized split-Rhat <1,01, bulk- en tail-ESS >=400, nul divergenties en tree-depth-saturaties, E-BFMI >=0,3 per keten. Hoogstens twee verdubbelingen van warmup/draws met gedocumenteerde diagnose; anders geen betrouwbare posteriorclaim. M0 vaste parameters, geen zinloze MCMC. Rapporteer correlaties, posterior-/priorgevoeligheid en 50/90/95%-intervallen voor parameters en voorspellingen. Test of de extra verticale informatie de degeneratie a+b vermindert; verwacht niet noodzakelijk identificatie van b uit één hoogte. Geen massaparameter als meting van de werkelijke Melkweg presenteren zonder verdere toets.

## WP4d en WP4e: vooraf gereserveerde tests

Vóór WP4d: bevries ontwikkelcode, inputhashes, parameter-/posteriorbestanden en alle vijf modelvarianten. Bevries daarna apart de bron-specifieke likelihoods, uitsluitregels en nuisancepriors op basis van bronmethoden, zonder modelresiduen te bekijken. Pas dan externe voorspellingen. WP4a geeft de verplichtingen, niet een reeds uitgevoerde of definitieve bron-specifieke scorer.

- Reid: verifieer eindtabel en radio-LSR-conventie, werk in parallax en eigenbeweging/v_LSR, latente positieve afstand uit een vooraf gespecificeerd ruimtelijk prior en parallaxlikelihood, geen naïeve 1/parallax bij grote fout; gebruik geen snelheden om toetsafstand af te stellen. Zonnebeweging en bron-peculiar/armbeweging vooraf vastleggen; geen Reid-fitparameters als prior uit dezelfde toets. R=4–20 kpc en |z|<=3 kpc is voorgestelde domeinafbakening voor een glad axisymmetrisch model; definitieve selectie op afstandswaarneming/vooraf bepaalde kansmassa (niet modelresidu), groep 172/173 apart. Binnen balkgebied en buiten domein apart rapporteren. Geen verwijdering van outliers na scoring.
- Donlon: 26 systemen, differential acceleration (a_obj-a_zon) dot n; tekenconventie en mm/s/yr-conversie toetsen. Curated DIST, afstandsonzekerheid samen met Shklovskii-term verwerken; geen onafhankelijke dubbele telling van afstand en afgeleide ALOS_PB-fout. Bij herberekening uit PB, PBDOT, PM en afstand de benodigde covariantie expliciet beoordelen. J1518+4904 alternatief als vaste gevoeligheidsproef. Lokale verstoringen en noord-zuidasymmetrie kunnen smooth-modelafwijkingen geven; niet als fout van de auteurs bestempelen.
- Scores: per externe familie log-predictieve dichtheid, RMSE en bias in oorspronkelijke observabelen, 50/90%-predictieve dekking; rapporteer onzekerheid en groepsafhankelijkheid, alle meetrijen en uitgesloten domeinrijen. Rapporteer per model de verschillen in log-predictieve dichtheid tegenover M0 per externe familie en gevoeligheid. Een positief verschil in beide families onder alle vooraf gekozen scenario's is hoogstens consistente beschrijvende verbetering. Statistische superioriteit vereist een vooraf vastgelegde onzekerheidsschatting die bron- en groepsafhankelijkheid respecteert; die is nog niet vastgesteld. Geen model kiezen of bijstellen op basis van de gereserveerde scores. Geen herfit na inspectie van reserved data; bij nieuwe hypothesen nieuwe toetsdata of expliciet exploratief label.
- WP4e: Põder en Feng afzonderlijk op bekende meetpunten, met hun eigen onzekerheidsconventies en mogelijke gedeelde systematiek. Geen Bayes-factor tussen datasets. Indien ooit Bayes-factor tussen M3/M4: exact dezelfde gegevens, genormaliseerde likelihood/priors en aparte, vooraf vastgelegde evidence-methode vereist; niet noodzakelijk voor WP4.

## Startvoorwaarden

[Protocolcontrole](validate_protocol.py) verifieert vastgelegde inputidentiteiten, datascheidingen en model-/covariantieconfiguratie; test alleen synthetische covariancevoorbeelden. Geen astronomische fit of gereserveerde score. De inhoudelijke start van WP4b vereist daarna een nieuwe uitvoeropdracht. Voor de eerste fit is v1.0 vervangen door v1.1: de schaal van het foutmodel is nu onafhankelijk van de gemeten doelwaarden, ook in weggelaten blokken. Er was nog geen fit of score. Open: exacte Gaia-crossmatch, volledige covariance, eindversiecontrole Reid/Bovy (Bovy primair gebruiken met gepinde preprint en controle tegen gepubliceerde tabel vóór afstelling), externe bron-specifieke scorer, en historische parameterherkomst. Geen van deze open punten mag verdwijnen uit het bewijsregister.

## Uitgevoerde protocolcontrole

[Run 46307945957](https://github.com/E-AI-MODEL/website/actions/runs/46307945957), Python 3.13.5, testcommit 5db23b85a59de434ffff0106a5aa246e1ab2ab1b, geslaagd. Vier inputblobs gecontroleerd; de configuratie schrijft 28 en 43 ontwikkelrijen voor. Alle 243 synthetische covariance-matrices positief-definiet; negen bewust ongeldige gevallen geweigerd. Zie [audit.log](audit.log) en [negative_controls.py](negative_controls.py). De tests zijn configuratie- en covariance-controles, geen empirische modelvalidatie of garantie dat een toekomstige fitter de regels afdwingt. De fitter en krachtberekeningen worden pas in WP4b gebouwd en afzonderlijk getest. Gaia-bronproef 46307138011 is beëindigd met status cancelled; geen overlapuitkomst. De exacte Gaia-overlap blijft open, zonder gezamenlijke Gaia-likelihood.
