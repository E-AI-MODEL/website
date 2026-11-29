# WP3 — aanvullende astronomische gegevens

29 november 2026. Eerste gegevensrelease, geen empirische validatie of modelafstelling. De rol van iedere dataset is voorafgaand aan WP4 vastgelegd in [PARTITION.md](PARTITION.md).

| Bron | Meetgrootheid | Omvang | Rol |
|---|---|---:|---|
| Ou et al. (2024) | Cirkelbaansnelheid met asymmetrische fouten | 37 radiale bins | Ontwikkeling: 28 binnen R <= 20 kpc |
| Bovy & Rix (2013) | Verticale kracht op 1,1 kpc hoogte, per chemische subpopulatie | 43 rijen | Ontwikkeling |
| Reid et al. (2019) | VLBI-parallax, eigenbeweging en radiële snelheid | 199 rijen, 198 verschillende bronnamen | Gereserveerde toets |
| Donlon et al. (2025), v3 binary_only | Relatieve zichtlijnversnelling uit pulsar-timing | 26 rijen in gepinde CSV | Gereserveerde toets; 27 pulsars in 26 metingen |

De eerste drie tabellen (279 rijen) zijn rechtstreeks uit versiegebonden numerieke arXiv-tabellen gehaald en in CSV opgeslagen. Alle rijen behouden; geen schattingen uit grafieken. De 37 Ou-rijen zijn bovendien numeriek vergeleken met alle 185 waarden in de gepubliceerde tabel: geen verschil. Alle drie de opgeslagen Git-blobhashes zijn teruggelezen en gecontroleerd.

De Ou-tabel bevat 33.335 sterren verdeeld over 37 bins, 6,27–27,31 kpc. Dat is niet hetzelfde als de 120.309 sterren waarvoor de auteurs parallaxes schatten. De statistische fouten zijn niet het volledige onzekerheidsbudget: §4 bespreekt 2–4% systematiek tot 22 kpc en meer dan 15% op grotere radii. De negen buiten het bestaande modelbereik worden niet verwijderd, maar apart behandeld.

De eerste ingestcontrole van Reid faalde op een onterechte aanname dat elke bronnaam uniek is. Rijen 172/173 hebben dezelfde naam G123.06-06.30, maar andere alias (NGC281/NGC281W), coördinaten en metingen. Beide zijn bewaard, met een unieke tabelrij-ID en een gedeelde afhankelijkheidsgroep. Niet stilzwijgend samenvoegen of als onafhankelijke bronnen tellen. Van 31 rijen is de relatieve parallaxfout >20%; geen naïeve parallaxinversie. De VizieR-catalogus bevestigt 199 rijen; vergelijking met de definitieve tabel per veld is nog open. De CDS-download was via de container niet bereikbaar.

De aanvullende [bronaudit](audit/README.md) verklaart de telling: J0737-3039A/B is één versnellingsmeting voor twee pulsars. Beide gepinde originele CSV's rechtstreeks opgehaald, op blobhash gecontroleerd en vergeleken. Binary_only is primair; twee onzekerheidsverschillen bij J1518+4904 gedocumenteerd voor gevoeligheidsanalyse. Geen expliciete herpublicatielicentie voor de losse GitHub-CSV's vastgesteld. Preprint en gepubliceerde tijdschriftversie hebben afzonderlijke publicatievoorwaarden. Gebruik van de rechtstreeks opgehaalde, gepinde bron voor berekeningen met bronvermelding is niet hetzelfde als herpublicatie. Geen spiegel of openbare brondata-artifact; beoordeel eventuele gebruiksvoorwaarden. Herpublicatie is geen vereiste voor dit onderzoek.

## Bestanden

- [Bronregister](registry.json), [historische ingestcontrole](validation.json) en [aanvullende bronaudit](audit/README.md)
- [Data-indeling en afspraken vóór de fit](PARTITION.md)
- [Data en eenheden](data/README.md)
- [Literatuurwaarden massabudget](data/context/mass_context.csv)
- [Controle na checkout](validate_wp3.py) en [pulsarbron ophalen](fetch_pulsars.py)

Geen fit of modelvoorspelling uitgevoerd. De uitgevoerde Python-run 46306322512 bevestigt de ingestcontrole. Põder: 665.660 geverifieerde unieke Gaia-ID's; exacte overlap met de uiteindelijke Ou- en Feng-selecties, covariantie en definitieve tabelvergelijking voor Reid/Bovy blijven open. WP4 is niet gestart. Geen gecombineerde Gaia-likelihood zonder selectie- en afhankelijkheidsmodel.
