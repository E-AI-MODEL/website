# WP1 archiefverantwoording

Bron: astronomy-wp1-broncontrole.zip (SHA-256 `559870d7f3e55077ab54ece76690bb63abde00935ac7196919e1fca2c1734018`, 745.101 bytes). De bovenliggende ZIP-map is vervangen door `wp1/`. Alle 18 oorspronkelijke bestandsnamen en subpaden zijn behouden; de oorspronkelijke README en SHA256SUMS blijven ongewijzigd.

- `initial/`: eerste poging inclusief de ontsnapte mutatie, eigen scripts, fixture, bronextractie, resultaat en log.
- `audit.py`, `probe.mjs`, `fixture.json`, `source-extract.js`, `requirements.txt`: definitieve WP1-opzet.
- `results.json` en `run.log`: resultaten per mutatie en oorspronkelijke uitvoerlog.
- `original-results.json`: de 5.640 oorspronkelijke invoer-/referentierekenpunten (1.917.054 bytes).
- `observation_diagnostic.py` en `observation-diagnostic.json`: afzonderlijke verkennende diagnose van bekende meetreeksen.

## Controle en reconstructie

Vier JSON-bestanden zijn gereproduceerd met Node 22.16.0, Python 3.13.5 en mpmath 1.3.0 in [GitHub Actions-run 46301377016](https://github.com/E-AI-MODEL/website/actions/runs/46301377016). De run slaagde voor de vooraf vastgelegde SHA-256-waarden van de oorspronkelijke ZIP-bestanden. Voor `initial/results.json` is uitsluitend het verschil tussen eerste en tweede poging uit de gereproduceerde definitieve JSON verwijderd; dit leverde de exacte oorspronkelijke bytes op. De oorspronkelijke eerste run is niet opnieuw uitgevoerd in deze herstelrun.

De twee oorspronkelijke scripts in `initial/` zijn hersteld uit hun gedocumenteerde verschillen met de definitieve scripts en vergeleken met de Git-blobhashes van de ZIP. Alle 18 verwachte blobidentificaties en SHA-256-waarden zijn opgenomen in `archive-manifest.json`. De ZIP-container zelf is niet gecommit; het archief is inhoudelijk byte-identiek op bestandsniveau.

Controleer na checkout vanuit `wp1/`:

```sh
sha256sum -c ARCHIVE-SHA256SUMS
```

Deze archiefcontrole is geen nieuwe empirische validatie. Reproduceer nieuwe runs in een tijdelijke kopie, zodat de historische JSON niet wordt overschreven.

Aanvullende repositorybestanden: deze ARCHIVE.md, ARCHIVE-SHA256SUMS, archive-manifest.json, summary.json en initial/README.md zijn niet afkomstig uit de ZIP. De tijdelijke herstelworkflow is niet opgenomen in de onderzoeksbranch.
