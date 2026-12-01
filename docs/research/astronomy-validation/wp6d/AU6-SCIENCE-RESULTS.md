# WP6d Au6 external force-grid / complete AuriGaia mock result

[Run 46613535101](https://github.com/E-AI-MODEL/website/actions/runs/46613535101) completed all 34 jobs, including the full scientific gate. Runner output commit fce0836c558e6d561be1f26809e734358a2adb92. Exact derived evidence tree 242bf4a89cc0e9306659e4c01edfdf18d7171106, result JSON blob bb4c1535dcd4b08c9174a131abe91b6dd24c3e38, collection blob 47b9547e39b34841996d83c360ce308ad3e752ab. Full result parsed, not inferred from a green badge. 35/35 groups, 277/277 files; independent sums of each family's row counts match the header totals, 99 bright files 117,667,825 rows and 178 faint files 687,039,995 rows. All group audit and selected NPZ checksums, source metadata, global row identity and original plan matched. Collection has no issues or missing groups. The collection flag scientific_external_comparison_completed remains false in the engineering collection record by construction; the scientific results.json flag is true and the final gate separately checks it. No change to science thresholds. This is a self-review of executed outputs, not an external reviewer sign-off.

Remote range bytes 27401388032 compared with original tar 167388712960 bytes, 83.63% less transfer for the production scan (excludes earlier probes, manifest indexing, and artifact transfers). Original archive remains on Durham server. No full archive download or raw catalogue committed. Total selected derived arrays 378451784 bytes below original 805306368 byte cap. Full source-file hashes not verified in range-only mode; source identity, tar header hashes, per-member range transcript hashes and exact checkpoint checksums retained. Both failed initial attempts and all engineering evidence remain archived.

## Published force reference

Unchanged 121-point azimuth-averaged Au6 midplane force grid, contrast -4.427 km/s. Max force/potential derivative speed discrepancy 0.625 km/s, RMS 0.165, cart/polar overlap 0.022, azimuth resolution 0.005. These are consistency checks on published approximate grids, not an exact solver error or a direct observation.

## Primary and alternate age selections, all azimuths

| Age selection | Mock rows | Distinct parent IDs | Jeans contrast | Reference at matched radii | Bias | Bin speed RMSE |
|---|---:|---:|---:|---:|---:|---:|
| primary_20_300Myr | 2459344 | 8743 | -9.164 | -4.374 | -4.789 | 7.974 |
| age_0_100Myr | 937224 | 3918 | -5.285 | -4.376 | -0.908 | 7.733 |
| age_0_500Myr | 4119929 | 14326 | -9.325 | -4.389 | -4.936 | 7.957 |

All speeds/contrasts km/s. Primary bias -4.7895 km/s. Negative bias in all three age cases; different magnitudes. This is a fourth simulated galaxy with an independently produced source force grid, analyzed by our own unchanged estimator. The signed bias is a discrepancy for this mock selection, not a causal explanation, independent observational measurement, correction to Feng, or validation of a published mass model.

| Age selection | 0 degrees | 90 degrees | 180 degrees | 270 degrees |
|---|---:|---:|---:|---:|
| primary_20_300Myr | -9.497 | unsupported | unsupported | -5.577 |
| age_0_100Myr | -5.745 | -5.363 | unsupported | -1.280 |
| age_0_500Myr | -9.666 | -5.891 | unsupported | -1.987 |

The wedge angles are rotations within one observer-030 catalogue, not four separate observer catalogues. The primary 0-degree wedge contains 2221359 of 2459344 rows (90.32%). The 90 and 180 degree primary contrasts are unsupported; do not fill gaps or claim sign reversals. The source selection is magnitude/latitude dependent, not azimuth-complete sampling. Mock rows sharing a simulation parent are dependent; 2,459,344 primary synthetic rows arise from 8,743 parent IDs and 4,119,929 young geometry-selected rows arise from 14,326 parents. Counts do not justify small independent-star standard errors.

## Paired truth / simulated observation diagnostic

From 110,403 paired rows across ages 0–500 Myr, primary 20–300 Myr contains 41246 rows and 1788 distinct parents. On the same truth-selected rows the aggregate bin-speed RMSE is 9.937 km/s for truth and 9.785 km/s for perturbed observations. **Both all-azimuth contrasts are unsupported**; the paired sample does not provide contiguous interpolation support at all four target radii. Do not interpret the RMSE change as an improvement in the full contrast or an effect of Gaia measurement errors on it. No exact Cepheid classification, no Gaia DR3 selection, no independent uncertainty estimates. Preserve each bin, including absent bins, and all null contrasts.

## Next decisive checks

Before strengthening a scientific claim, quantify how parent multiplicity and the highly asymmetric mock footprint affect the discrepancy; use existing selected checkpoints while available, predeclare weighting/support diagnostics, retain the original star-row-weighted result. The paired observed/truth contrast cannot be rescued by interpolation over missing bins or retuning the sample post hoc. Other observer catalogues, realistic Cepheid selection, matched FIRE published-potential comparison and external review remain open. No mass-model refit or public site update.
