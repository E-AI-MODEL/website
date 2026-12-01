# Figure inputs

The evidence archive for v0.3 is the main merge `efc1a66ecb525714018ab1e21262d0d93c7b56d0`. The earlier WP7 frozen snapshot is `e1571938e8e8191457eab63a0508a020c53f25b4`; the pre-follow-up dossier is `40473f26ffc0609b7c04854fc4cb3acdf5b037f5`. Paths below are relative to `docs/research/astronomy-validation/` in the pinned archive. These are rounded aggregate transcriptions, not raw observations. The underlying dossier retains the full numerical precision and negative outcomes. The supplement maps the experiments to execution records.

| File | Source |
|---|---|
| `q_profiles.csv` | WP2 density/Q comparison in `wp2/README.md`, with original results in `wp2/results.json.gz`. |
| `aip_primary.csv` | `wp5b/aip-candidate-results/aip-reconstruction.json`, primary bin radii, circular speeds, bootstrap SD and counts. |
| `aip_publication_residual.csv` | Same AIP reconstruction, interpolation diagnostic on ten supported publication radii. Contains residuals, not the original publication table. |
| `diagnostic_contrasts.csv` | `wp4e/RESULTS.md`, `wp5a/RESULTS.md`, `wp5b/RESULTS.md`, `CURRENT-STATUS.md`. |
| `orbit_wedges_1gyr.csv` | `wp6b/RESULTS.md`, prescribed potentials at 1 Gyr. |
| `simulation_primary.csv` | `wp6d/comparison.json`, primary all-azimuth bins per FIRE galaxy, and `wp6d/au6-science-summary.json`, primary all-available-azimuth Au6 bins. |
| `age_contrasts.csv` | `wp6d/FIRE-REPLICATION-RESULTS.md`, `wp6d/AU6-SCIENCE-RESULTS.md`, `wp6d/AU6-PARENT-RESULTS.md`. |
| `wedge_contrasts.csv` | Same FIRE and Au6 summary files; absent support is empty, not zero. |
| `spatial_contrasts.csv` | `review-followup/spatial/runner-results/46682345827/summary.json`, supported and attempted draw counts, conditional percentiles, grid counts. |
| `trend_observational_contrasts.csv` | `review-followup/trend/results.json`, Feng, candidate and model-mean contrasts. |
| `trend_simulation_contrasts.csv` | `review-followup/trend/results.json`, FIRE/Auriga primary raw, affine and quadratic reconstruction-minus-force contrasts. |

The baseline figure is an evaluation of the analytical equations using the frozen original M0 defaults in `wp1/source-extract.js` (source HTML blob `99cdb04df4335063cb05a5055016ca986e3129d7`). This is a new plot of existing equations, not a new scientific validation run. The other figures display archived results. Curves are rounded to six decimal places; other table quantities follow the precision of the published internal summaries. The contrast is the mean interpolated speed at 13.50 and 14.46 kpc minus that at 10.52 and 11.42 kpc. All four requested radii must be supported.

## Main-text figures (v0.3)

- `cepheid.pdf`: `aip_primary.csv`, `aip_publication_residual.csv`, frozen M0 model.
- `observational_contrast.pdf`: `trend_observational_contrasts.csv`.
- `spatial_contrast.pdf`: `spatial_contrasts.csv`.
- `simulations.pdf`: `simulation_primary.csv`.
- `simulation_contrast.pdf`: `trend_simulation_contrasts.csv`.

The full numerical tables formerly printed in the main article are retained in the supplement. No aggregate data have been changed.
