# Data en eenheden

De oorspronkelijke numerieke tabelvolgorde en meeteenheden zijn bewaard. Zie [registry](../registry.json) voor versies, DOI's en blobhashes.

- development/ou2024_table1.csv: R in kpc; vc en positieve asymmetrische boven-/onderfouten in km/s; aantal sterren per bin. Native R0 8.178 kpc en z_sun .0208 kpc.
- development/bovy_rix2013_table3.csv: Fe/H en alpha/Fe in dex; native R, R0-R in kpc; Sigma tot |z|=1.1 kpc in Msun/pc^2. Kz/(2piG) is als positieve krachtgrootte weergegeven in Msun/pc^2. Om naar (km/s)^2/kpc te converteren: vermenigvuldig met 2piG en 1e6 voor G in kpc(km/s)^2/Msun. Voor z>0 wijst de kracht naar het vlak. Gebruik Sigma en Kz niet dubbel.
- reserved/reid2019_table1.csv: row_id = volgnummer in tabel; bron_id is de originele bronnaam; alias mag leeg zijn. RA/Dec J2000 sexagesimaal, parallax mas, pm east = mu_alpha cos(delta), pm north in mas/yr, v_LSR in km/s, arm en referenties zoals bronartikel. De plus/minus-waarden zijn in afzonderlijke kolommen verdeeld. Rijen 172/173 delen bronnaam; beide behouden. Geen conversie naar Galactocentrische snelheid of afstand.
- context/mass_context.csv: contextwaarden, niet automatisch fit-input. Foutmarge leeg betekent niet gerapporteerd in de geciteerde samenvatting, niet nul.
- Donlon v3 binary_only.csv: niet hier gespiegeld; zie gepinde bron in registry.json. ALOS_PB mm/s/jaar, DIST kpc, niet noodzakelijk 1/PX. 26 metingen voor 27 pulsars (A/B gedeeld); beide originele v3-bestanden opgehaald en op blobhash gecontroleerd. Geen herpublicatie van de oorspronkelijke bestanden nodig. Haal de gepinde bron rechtstreeks op, controleer de hash en citeer de auteurs; zie [audit](../audit/README.md).

Numerieke gegevens zijn overgenomen uit aangehaalde publicatietabellen, niet de artikelen zelf. Citeer de oorspronkelijke auteurs bij hergebruik. Geen volledige catalogusmirrors of herdistributielicentie geclaimd. Controle van aanvullende voorwaarden voor bredere herpublicatie blijft open.
