# WP3 — aanvullende astronomische gegevens

29 november 2026. Eerste gegevensrelease, geen empirische validatie of modelafstelling. De rol van iedere dataset is voorafgaand aan WP4 vastgelegd in [PARTITION.md](PARTITION.md).

| Bron | Meetgrootheid | Omvang | Rol |
|---|---|---:|---|
| Ou et al. (2024) | Cirkelbaansnelheid met asymmetrische fouten | 37 radiale bins | Ontwikkeling: 28 binnen R <= 20 kpc |
| Bovy & Rix (2013) | Verticale kracht op 1,1 kpc hoogte, per chemische subpopulatie | 43 rijen | Ontwikkeling |
| Reid et al. (2019) | VLBI-parallax, eigenbeweging en radiële snelheid | 199 rijen, 198 verschillende bronnamen | Gereserveerde toets |
| Donlon et al. (2025), v3 binary_only | Relatieve zichtlijnversnelling uit pulsar-timing | 26 rijen in gepinde CSV | Gereserveerde toets, bronverschil nog open |

De eerste drie tabellen (279 rijen) zijn rechtstreeks uit versiegebonden numerieke arXiv-tabellen gehaald en in CSV opgeslagen. Alle rijen behouden; geen schattingen uit grafieken. De 37 Ou-rijen zijn bovendien numeriek vergeleken met alle 185 waarden in de gepubliceerde tabel: geen verschil. Alle drie de opgeslagen Git-blobhashes zijn teruggelezen en gecontroleerd.

De Ou-tabel bevat 33.335 sterren verdeeld over 37 bins, 6,27–27,31 kpc. Dat is niet hetzelfde als de 120.309 sterren waarvoor de auteurs parallaxes schatten. De statistische fouten zijn niet het volledige onzekerheidsbudget: §4 bespreekt 2–4% systematiek tot 22 kpc en meer dan 15% op grotere radii. De negen buiten het bestaande modelbereik worden niet verwijderd, maar apart behandeld.

De eerste ingestcontrole van Reid faalde op een onterechte aanname dat elke bronnaam uniek is. Rijen 172/173 hebben dezelfde naam G123.06-06.30, maar andere alias (NGC281/NGC281W), coördinaten en metingen. Beide zijn bewaard, met een unieke tabelrij-ID en een gedeelde afhankelijkheidsgroep. Niet stilzwijgend samenvoegen of als onafhankelijke bronnen tellen. Van 31 rijen is de relatieve parallaxfout >20%; geen naïeve parallaxinversie. De VizieR-catalogus bevestigt 199 rijen; vergelijking met de definitieve tabel per veld is nog open. De CDS-download was via de container niet bereikbaar.

De auteurs-CSV van Donlon is via GitHub gelezen en gecontroleerd op kolommen, unieke namen, eindige waarden, afstand, coördinaten en positieve fouten voor de benodigde velden. De aangetroffen v3-versie bevat 26 rijen, terwijl het artikelabstract 27 binaire bronnen noemt. Dit verschil moet worden verklaard vóór externe scoring. De upstream blob is gepind; geen expliciete hergebruiklicentie gevonden, dus het bronbestand niet opnieuw gespiegeld. Het ophaalscript controleert exacte bytes; de directe HTTP-route is nog niet uitgevoerd wegens DNS-problemen.

## Bestanden

- [Bronregister](registry.json) en [uitgevoerde datacontroles](validation.json)
- [Data-indeling en afspraken vóór de fit](PARTITION.md)
- [Data en eenheden](data/README.md)
- [Literatuurwaarden massabudget](data/context/mass_context.csv)
- [Controle na checkout](validate_wp3.py) en [pulsarbron ophalen](fetch_pulsars.py)

Geen fit of modelvoorspelling uitgevoerd op deze nieuwe datasets. Geen claim van blinde toets of volledig onafhankelijke waarnemingen. De exacte Gaia-bron-ID-overlap, covariantie, definitieve tabelvergelijking voor Reid/Bovy en pulsarversieverschil blijven open. De controle van de drie CSV's bij ingest en de blob-readback zijn uitgevoerd; het meegeleverde Python-controlescript is niet opnieuw uitgevoerd in de lokale container. WP4 begint met het bevriezen van modelklassen, foutmodel, priors en toetsprotocol; niet met het optimaliseren op de gereserveerde data.
