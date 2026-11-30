# WP4d: externe voorspelling zonder nieuwe modelafstelling

Vastgelegd vóór de eerste modelscore op de gereserveerde metingen. De vijf massamodellen, priors, parameters en posterioren uit WP4a–c blijven bevroren. Dit is geen blind experiment: de bronpublicaties en tabellen waren al bekend. De externe doelwaarden zijn niet gebruikt in de ontwikkelfits. De nieuwe code mag alleen voorspellen. Geen modelkeuze, gewichtsoptimalisatie, extra fouttermen of uitsluiting op basis van residuen.

## Broncontrole

Reid et al. (2019): de volledige machineleesbare uitgeversversie van Table 1 is vergeleken met 199 opgeslagen rijen. Alle posities, acht meetvelden per rij, bronnamen, armen en referenties gelijk. Veertien alternatieve namen zijn in de uitgeversversie afgekort; de oorspronkelijke langere namen blijven bewaard, geen invloed op berekeningen. De twee rijen met dezelfde bronnaam G123.06-06.30 blijven beide aanwezig en krijgen samen het gewicht van één naam in de primaire score. Het is niet vastgesteld dat het twee onafhankelijke bronnen zijn. De source-check.json bevat vergelijking en beperkingen.

Donlon et al. (2025): 27 pulsars, 26 metingen. Bron via de bestaande hash-gecontroleerde fetch_pulsars.py, geen spiegel. Herberekening van de gerapporteerde Shklovskii-correctie, afgeleide versnelling en fout uit de afgeronde velden levert kleine verschillen op, maximaal 0,00447 relatief voor Shklovskii en 0,04172 mm/s/jaar voor de afgeleide versnelling. De oorspronkelijke waarden blijven intact. Geen exacte reconstructie geclaimd.

## Geometrie en selectie

Gebruik ICRS naar Galactic rotatie voor Reid (J2000 als ICRS benadering), de gepubliceerde GL/GB voor Donlon. Cartesiaans GC x naar de zon, y in draairichting en z naar noord; linkshandig, dus geen ongedocumenteerde kruisproducten. Zon op (R0,0,zsun). Een rotatie met alpha=atan(zsun/R0) brengt de heliocentrische richting naar GC-coordinaten. Controleer de projectie en snelheidstekenconventies tegen Astropy en analytische gevallen.

Reid: p(d|parallax) evenredig d^2 exp(-d/L) maal Gaussische parallaxlikelihood met gemiddelde 1/d mas. L=3 kpc, gevoeligheid L=1,5/6 kpc; werkprior, geen gereconstrueerde selectie van maseronderzoek. Positieve afstand, geen inversie van grote parallaxfout. Donlon: positieve afgeknotte Gaussische verdeling rond de gecureerde DIST met DIST_ERR, niet 1/PX. Alle afstanden worden geintegreerd, niet aangepast via snelheid of versnelling.

Selectie uitsluitend op sky position en afstandsinformatie: primaire kansmassa minstens 0,95 in het doorsnededomein voor alle vastgelegde R0-waarden (Reid 4–20 kpc, pulsars 0,5–20 kpc, |z|<=3 kpc). Integreer over datzelfde domein, bewaar per rij de kansmassa en reden; houd selectie gelijk bij alle modellen en scenario's. Meld buiten-domeinrijen apart zonder er een valide modelscoreset van te maken. Niet bijstellen na het zien van residuen. De bekende 31 relatieve parallaxfouten >20% zijn geen automatische uitsluitingen. Vergelijk twee afstandsgridresoluties.

## Reid: snelheden in waarnemingsruimte

Op de getrokken positie gebruikt de ster een cirkelvormige azimutale snelheid v_c(R) uit de bevroren potentiaal in het middenvlak; dit is een werkmodel voor jonge sterren, geen oplossing voor een 3D-baan. Zonnevelociteit: v_c(R0) plus onafhankelijke peculiaire prior (U,V,W)=(11,1;12,24;7,25) met sd=(1,5;2;1) km/s uit Schonrich et al. en McMillan. Sgr A* als afzonderlijke gevoeligheid: V_total=4.74047 R0 * (6,411+normale fout 0,008) plus 2,23 km/s onzekerheid in Sgr A*-beweging; niet als nieuwe likelihood of bijstelling. Geen parameters uit Reid 2019 fit A5 gebruiken. Standaard radio-LSR volgens Reid 2014: (10,15,7) km/s; dit is een conventie, niet de geschatte werkelijke zonnebeweging. Radiale heliocentrische snelheid plus standaardprojectie geeft v_LSR. Projecteer relatieve snelheid op oost/noord-eenheidsvector en deel door 4.74047*d voor mas/jaar.

Peculiaire spreiding 10 km/s isotroop en een armspreiding 5 km/s (werkhypothesen); marginaal per rij in quadratuur toegevoegd aan formele meetfouten. Gevoeligheid 5/20 en 0/10 km/s; ook tangentiale lag -5 km/s. Onbekende tussencomponent- en tussensource-covariantie niet gereconstrueerd. De score integreert de drie gemeten snelheidscomponenten binnen een rij conditioneel op parallax. Parallax zelf niet nogmaals als kinematische doelwaarde scoren. De positie-afhankelijke selectie/distance prior is onafhankelijk van het massamodel. Per bronnaam gemiddelde logdichtheid van de bijbehorende rijen; over bronnamen een gelijke gewichtsverdeling. Rapporteer ook ruwe rijscore, armgroepen en meeteenheid-specifieke RMSE/bias/dekking. Dit is een composiete marginale logscore, geen gezamenlijke cataloguslikelihood. Gedeelde arm- en zonneafhankelijkheid maakt een naive onafhankelijke standaardfout onjuist.

## Donlon: rauwe baanperiode in plaats van dubbel gecorrigeerde versnelling

Werk met y=c*(PBDOT_obs-PBDOT_GR_obs)/PB_obs, omgerekend naar mm/s/jaar. Voorspel (PB_true/PB_obs)*(a_gal+a_shk), waarbij a_gal=(a_obj-a_zon) dot n en a_shk=mu^2*d (positief). PB_true en mu getrokken uit positieve afgeknotte Gaussische meetverdelingen. GR-fout en PBDOT-fout in dezelfde eenheid; onafhankelijke fouten als primaire aanname, rho +/-0,5 als stresstest. D-mu-correlatie onbekend, afzonderlijke Gaussian-copula stress rho +/-0,5 tussen conditionele onzekerheidsverdelingen. Voeg primaire 0,5 mm/s/jaar extra scatter toe voor niet-axisymmetrische/lokale versnelling; 0 en 1 als stresstests. Dit is niet een gemeten scatter uit Donlon en vangt geen volledige asymmetrie op. Gebruik NIET tegelijk PBDOT_SHK_ERR of ALOS_PB_ERR in de rauwe likelihood: afstand en eigenbeweging worden al geintegreerd. PBDOT_GR en PB kunnen uit dezelfde timingfit komen, volledige covariantie ontbreekt. J1518+4904 alternatief gebruikt de gedocumenteerde andere PBDOT_ERR. Afzonderlijke plug-in diagnose met ALOS_PB en zijn gerapporteerde totale onzekerheid bij nominale afstand, inclusief alternatief ALOS_PB_ERR, zonder nieuwe afstandspropagatie of dubbele telling. De plug-in score nooit combineren met rauwe score. Geen bronbytes of gereconstrueerde bronrijen in openbare resultaten.

## Voorspellingsintegratie en scenarios

Primaire log-uniforme posterior; lineaire prior als eerste gevoeligheid. Alle 18 overige ontwikkelcovariantie-/geometriescenario's met hun reeds opgeslagen log-posterior en bijbehorende geometrie. Daarnaast 15 een-factor externe nuisancevarianten op de primaire log-posterior. Zie protocol.json voor 35 vooraf bepaalde scenario's. Geen cartesische kruising. Voor elk model: trek uit de bevroren primaire/gevoeligheidsposterior (exacte archive hash en vorm gecontroleerd), nooit uit een nieuwe fit; M0 heeft vaste parameters. Voorwaardelijke nuisance-integratie met scrambled Sobol-punten, 8192 en 16384 trekkingen met verschillende vooraf gekozen scrambles. Bij verschil in familie-gemiddelde delta >0,05 nat per groep of RMSE >2% relatief, voer ook 65536 trekkingen uit; blijft verschil groot, label numeriek inconclusief. Metrieken zijn benaderingen met eindige Monte Carlo-precisie. Per-model verschillen in logscore vs M0, in oorspronkelijke meetruimte en per familie, niet beide families optellen. Behoud alle scores, geen ongunstige uitkomst verwijderen.

## Bronnen en grenzen

- Reid 2019 DOI 10.3847/1538-4357/ab4a11, machine-readable Table 1, secties 4–5; standaard radio-LSR uit Reid 2014 DOI 10.1088/0004-637X/783/2/130.
- Schonrich, Binney & Dehnen 2010 DOI 10.1111/j.1365-2966.2010.16292.x; McMillan 2017 DOI 10.1093/mnras/stw2759.
- Bailer-Jones 2015 DOI 10.1086/683116 (positieve exponentieel afnemende afstandsprior). L is hier gekozen gevoeligheidsparameter.
- Reid & Brunthaler 2020 DOI 10.3847/1538-4357/ab75e8, https://arxiv.org/abs/2001.04386.
- Donlon 2025 DOI 10.1103/PhysRevD.111.103036 en https://github.com/thomasdonlon/Empirical_Model_MSP_Spindown_Accels/tree/6cb4e31f6b2e732f5973b024634507c2e4f59988/v3 ; baanperiode, afstand en Shklovskii-conventie.
- Geen gemeten volledige covariantie, geen bewezen onafhankelijkheid, geen dichtheids-/tracerselectiemodel voor de masers, geen claim van empirische kalibratie. Geen algemene superioriteitsclaim. Een positieve score in beide families over de relevante vooraf vastgelegde varianten zou hoogstens beschrijvende verbetering tonen. Het huidige model blijft intact. WP4e (Poder/Feng) blijft apart.

Uitvoering begint met onafhankelijke geometrie-, teken-, eenheden-, afstands-, posterior- en likelihoodcontroles. Geen externe modelscore zolang die niet slagen.


## Actuele stand

[Resultaten en beperkingen](RESULTS.md). De 35 scenario's zijn uitgevoerd, alle originele uitvoer is hersteld zonder nieuwe berekeningen. WP4e open.
