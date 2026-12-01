# WP3 — data-indeling vastgelegd vóór de fit

Datum 29 november 2026. Dit is een vastgelegde onderzoekskeuze, geen vooraf geregistreerd blind experiment. Publicaties en tabellen zijn bekeken; de gereserveerde datasets zijn niet tegen ons model gescoord. Zij mogen niet worden gebruikt bij parameter- of modelkeuze.

| Rol | Dataset | Regels |
|---|---|---|
| Ontwikkeling | Ou: 28 van 37 bins binnen R <= 20 kpc | De overige negen blijven als out-of-domain diagnose. Geen fit op alleen de formele statistische fouten. |
| Ontwikkeling | Bovy & Rix: 43 chemische subpopulaties | Gebruik uitsluitend de Kz-kolom, niet ook de afgeleide Sigma-kolom. Bewaar R-R0 bij andere zonneafstand. |
| Bekende diagnose | Põder 8 punten; Feng 12 punten | Al bekeken in WP1/WP2; geen blinde toets. Niet als extra onafhankelijke likelihood optellen bij Ou. |
| Gereserveerde toets | Reid: 199 rijen | Voorwaarts model in waarnemingsruimte; afstand als latente variabele; zonneparameters, LSR-conventie, peculiar motions, streaming en groep 172/173 expliciet. |
| Gereserveerde toets | Donlon: gepinde binary_only v3, 26 rijen | 26 versnellingsmetingen voor 27 pulsars, J0737-3039A/B eenmaal; gebruik relatieve versnelling, geen spindown-afgeleide acceleratie. |
| Context/kandidaat-priors | Licquia & Newman; Nakanishi & Sofue; Lutsenko; GRAVITY | Alleen na expliciete eenheden-, overlap- en modelconventiecontrole; niet als vier onafhankelijke extra likelihoods. |

## Afhankelijkheden en onzekerheid

Põder, Feng en Ou delen Gaia DR3. Zij gebruiken verschillende tracers en selecties; exacte bron-ID-overlap onbekend; de Põder-input met 665.660 unieke ID's en correcte MD5 is opgehaald. Geen conclusie uit mislukte downloads. Gedeelde astrometrische kalibratie, zonneparameters en dynamische aannames geven afhankelijkheid ook zonder gedeelde sterren. Eilers 2019 en Ou delen APOGEE en methodiek. Geen diagonale gezamenlijke chi-kwadraat over deze studies zonder onderbouwd foutmodel.

Bovy & Rix gebruiken SEGUE G-dwergen. De 43 chemische groepen delen afstandskalibratie en dynamische aannames. Per groep zijn Sigma tot 1,1 kpc en Kz/(2piG) twee representaties uit dezelfde modelinferentie. De oorspronkelijke R0 is 8 kpc; behoud R0-R zoals de auteurs aangeven. De verticale kracht is geen directe meting van de MN-oppervlaktedichtheid.

Reid gebruikt radio-interferometrie en radio-lijnsnelheden. Instrumenteel anders dan Gaia, maar jonge stervormingsgebieden kunnen systematisch van cirkelbeweging afwijken en meerdere metingen delen een regio. Bewaar RA/Dec, parallax, oost/noord-eigenbeweging en LSR-snelheid. Geen kinematische afstand uit ons eigen model gebruiken als toets. De bronlijst bevat 198 verschillende namen, niet 199 bewezen onafhankelijke objecten. Gebruik niet de uit dezelfde gegevens afgeleide Reid-parameters als onafhankelijke prior én als toets.

Donlon gebruikt binaire baanperiodeverandering, gecorrigeerd voor Shklovskii-effect en intrinsieke GR-afname. Voor ALOS_PB vereist een model de projectie van (a_object-a_zon) op de zichtlijn, met juiste teken- en tijdseenheidconventie. Afstandsfouten propagateren; lokale verstoringen of begeleiders kunnen een rol spelen. Gepubliceerde dichtheid uit dezelfde timing niet ook als onafhankelijke meting gebruiken. Telling opgelost; beide gepinde CSV's opgehaald. Binary_only primair; andere gerapporteerde ALOS_PB_ERR van J1518+4904 als gevoeligheidsproef. Geen bron of foutmarge kiezen op modelresidu. Zie [audit](audit/README.md).

De gasbudgetten van Nakanishi/Sofue gebruiken een aangenomen rotatiecurve en kinematische afstanden. Niet als onafhankelijke rotatievalidatie inzetten. De fotometrische Gaia-massatelling heeft andere observabelen, maar deelt instrument en IMF-aannames; gemiddelde dichtheid binnen 100 pc is geen directe midplane-dichtheid.

## Gate voor WP4

WP4 niet gestart. Herpublicatie van de oorspronkelijke pulsarbestanden is geen onderzoeksdoel; de gepinde bron wordt bij uitvoering opgehaald zonder te spiegelen. Geen herpublicatielicentie als startvoorwaarde voor de berekeningen. Exacte Gaia-overlap nog open. Põder en Feng uitsluitend bekende diagnoses. Gecombineerde Gaia-likelihood geblokkeerd. Alleen na expliciete scopebeslissing kan ontwikkeling met Ou en Bovy zonder extra Põder/Feng-likelihood doorgaan; onzekerheidsmodel blijft vereist.

Vóór eerste fit: versie van modelklassen (huidig MN/Hernquist/NFW, fysisch gemotiveerde alternatieven), parameters, priors, zonneconventies, likelihood per bronfamilie, correlaties en gevoeligheidsscenario's, domeinen en uitsluitcriteria, metrics en stopcriteria vastleggen. Exacte hertransformatie van geaggregeerde curves vereist individuele gegevens; geen simpele universele verschuiving in R of v. Gebruik native conventies of gemotiveerde gevoeligheid, voor gereserveerde ruwe observabelen een voorwaarts model. De gereserveerde data pas na vastlegging van de ontwikkelfit voorspellen en beoordelen. Bij bijstelling is een nieuwe, ongebruikte toets nodig. Geen Bayes-factor tussen Põder en Feng: verschillende datasets zijn geen rivaliserende modellen. Geen automatische gelijkstelling van statistische en systematische onzekerheid.
