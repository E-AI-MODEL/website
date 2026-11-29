# WP3 aanvullende bronaudit — 29 november 2026

## Pulsartelling

Donlon et al. (2025), [PRD 111 103036](https://doi.org/10.1103/PhysRevD.111.103036), [arXiv v2, sectie II](https://arxiv.org/html/2501.03409v2): 27 binaire pulsars met één gedeelde versnellingsmeting voor J0737-3039A/B. Auteursrepo gepind op 6cb4e31f6b2e732f5973b024634507c2e4f59988. Volledige v3-CSV: 53 rijen waarvan 27 eindige binaire versnellingen; 26 canonieke namen exact gelijk aan binary_only. A/B numeriek gelijk voor 17 vergeleken velden, in binary_only één rij.

v1 binary: 28 rijen; v2: 29; v3: 26. Ten opzichte van v2 zijn A/B samengevoegd en J1400-1431 en J2043+1711 verwijderd. README documenteert J2043+1711; reden voor J1400-1431 niet vastgesteld. Geen bewijs van reconstructie van alle publicatieselecties.

v3/binary_only.csv blob db71bfb53b9ef4981bf01bef4dae5307cf083af3; v3/data.csv blob 5e15cbabd91324909e4005b967b52b435a482a68. Van 459 numerieke vergelijkingen 457 gelijk. J1518+4904: PBDOT_ERR 2.2e-13 in binary_only tegenover 2.2e-14 in data.csv; ALOS_PB_ERR 2.790957910 tegenover 2.790869102 mm/s/jaar. [Ding et al. (2023)](https://doi.org/10.1093/mnras/stac3725) ondersteunt 2.2e-13; auteurs hebben oorzaak van afwijking niet bevestigd. Binary_only vooraf als primaire bron, andere gepubliceerde versnellingsfout als gevoeligheidsproef. Geen selectie op residu.

## Licentie

De preprint en de gepubliceerde APS-versie hebben afzonderlijke publicatievoorwaarden. Geen expliciete herpublicatielicentie voor de losse CSV's in de gepinde auteursrepo vastgesteld. Bronvermelding en gebruik van rechtmatig toegankelijke meetgegevens voor berekeningen zijn iets anders dan het opnieuw aanbieden van bronbestanden. Onderzoekscode haalt de gepinde bestanden rechtstreeks op, controleert hashes en schrijft uitsluitend naar de lokale uitvoeromgeving; geen ruwe catalogus in eigen repository of openbaar artifact. Publiceer eigen code, methoden, geaggregeerde uitkomsten en bronverwijzingen, met inachtneming van toepasselijke gebruiksvoorwaarden. Herpublicatie is niet nodig en geen startvoorwaarde voor WP4. Een latere spiegel vereist afzonderlijke rechtencontrole. Zie https://doi.org/10.1103/PhysRevD.111.103036 en https://docs.github.com/en/site-policy/github-terms/github-terms-of-service. Geen algehele juridische vrijgave geclaimd.

## Uitgevoerde controles

[Eerste run 46306211781](https://github.com/E-AI-MODEL/website/actions/runs/46306211781): tabelcontrole geslaagd, pulsarparser faalde op lege slotregel. [Herstelde run 46306322512](https://github.com/E-AI-MODEL/website/actions/runs/46306322512), Python 3.13.5, commit 96aff873cdc7d5a06ed55bc73ee3e6340703808e: beide scripts geslaagd. Alleen lege slotregel bij parsen genegeerd; bronbytes en hashes behouden. Zie python-run.log. validation.json blijft historische eerste ingestcontrole.

## Gaia

[Bronproef 46306424676](https://github.com/E-AI-MODEL/website/actions/runs/46306424676), gaia-probe.json: [Põder-auteurscatalogus](https://doi.org/10.5281/zenodo.8014011) 212,1 MB, MD5 1a6edec11f66858c66400b1a51ac9102 bevestigd, 665.660 rijen en unieke lossless source_id's, nul duplicaten. Niet gespiegeld.

Ou: [artikel en supplement](https://doi.org/10.1093/mnras/stae034), 120.309 oudercatalogus, 33.335 gebruikte sterren. Supplement spec_plx_dr17_kin_output_new_solar6d_all_AP.fits geïdentificeerd; eerste ophaalpoging HTTP 403. Feng: [artikel](https://doi.org/10.1093/mnras/stag011), 903 Cepheïden na selectie; exacte eindlijst ontbreekt. Eerste Gaia TAP-query leverde geen parseerbare CSV. [Tweede bronproef 46306663768](https://github.com/E-AI-MODEL/website/actions/runs/46306663768) faalde door incompatibiliteit NumPy/Astropy (ontbrekende numpy.in1d). Dat levert geen informatie over de overlap. [Herstelde bronproef 46307138011](https://github.com/E-AI-MODEL/website/actions/runs/46307138011) gebruikt gepinde versies en VizieR; liep nog bij laatste inspectie.

Benodigd: uiteindelijke 33.335 en 903 Gaia DR3 source_id's of volledig reproduceerbare selectie met hetzelfde lidmaatschap inclusief ruimtelijke maskers. Pas dan exacte intersecties met Põder berekenen, zonder float-conversie van 64-bit ID's. Overlap van oudercatalogi hoogstens bovengrens bij bewezen subsetrelatie. Ook bij nul overlap blijft gedeelde Gaia-kalibratie, zonneparameters en dynamische aannames relevant. Een mislukte download bewijst geen nul-overlap.

## Besluit

Pulsartelling en Python-controles afgehandeld. Herpublicatie niet in scope; geen spiegel, wel rechtstreeks reproduceerbaar brongebruik. Exacte Gaia-overlap nog open. WP4 niet gestart. Geen gecombineerde Gaia-likelihood of onafhankelijkheidsclaim. Eerder vastgelegde overige punten (definitieve Reid/Bovy-tabelvergelijking, covariantie, model-/foutdefinitie) blijven open. Geen modelscoring of wijziging van publieksmodel.
