# WP6d Au6 parent-weighting sensitivity: executed results

[Run 46636630240](https://github.com/E-AI-MODEL/website/actions/runs/46636630240) completed successfully, execution output commit 84121a208a330e5fd12fd09a0e8aed5a3f2afc63. Exact derived evidence tree 4a495416d2fa182a0b0137c4c549c7b922aa7d28, JSON blob cbd779749976624426d6e1a1d4a345697a795214 (173,501 bytes), full result inspected. All 35 original checkpoints verified; 15/15 original age/azimuth group curves replayed exactly and all four diagnostic fixtures passed. No source catalogue reread or modification of original result. This is post-pilot sensitivity, not a new independent experiment.

Each parent has equal total weight **within each radial bin and group**. Original unweighted estimator retained as reference. Five distinct parents required for each weighted bin, compared with row-weighted results under the same support gate; no extrapolation across gaps. The force reference is evaluated at the corresponding bin mean radii in each variant. Both mock-row weights and equal-parent weights are different estimands, not a demonstrated correction.

| Age selection | Mock rows | Parent IDs | Row-weighted contrast | Row-weighted bias | Parent-weighted contrast | Parent-weighted bias | Change in bias on common gate |
|---|---:|---:|---:|---:|---:|---:|---:|
| primary_20_300Myr | 2459344 | 8743 | -9.164 | -4.789 | -7.134 | -2.752 | 2.038 |
| age_0_100Myr | 937224 | 3918 | -5.285 | -0.908 | -2.314 | 2.074 | 2.983 |
| age_0_500Myr | 4119929 | 14326 | -9.325 | -4.936 | -7.478 | -3.085 | 1.852 |

All velocities in km/s. The primary negative bias persists at -2.752 km/s with equal-parent weighting, rather than -4.789 km/s. The youngest age case changes sign to +2.074 km/s. Equal-parent weighting is not demonstrably preferable for the intended observational population.

## All fixed directions (bias, km/s)

| Age case | Wedge | Mock rows | Parent IDs | Original row-weighted | Row-weighted, parent support gate | Equal-parent weight | Difference on common gate |
|---|---:|---:|---:|---:|---:|---:|---:|
| primary_20_300Myr | 0 | 2221359 | 5129 | -5.126 | -5.126 | -5.458 | -0.332 |
| primary_20_300Myr | 90 | 9328 | 503 | not supported | not supported | not supported | not supported |
| primary_20_300Myr | 180 | 90 | 21 | not supported | not supported | not supported | not supported |
| primary_20_300Myr | 270 | 10464 | 414 | -1.171 | not supported | not supported | not supported |
| age_0_100Myr | 0 | 812310 | 1860 | -1.373 | -1.373 | -0.570 | 0.803 |
| age_0_100Myr | 90 | 9196 | 435 | -0.982 | -0.982 | -3.403 | -2.421 |
| age_0_100Myr | 180 | 426 | 55 | not supported | not supported | not supported | not supported |
| age_0_100Myr | 270 | 7994 | 264 | 3.110 | not supported | not supported | not supported |
| age_0_500Myr | 0 | 3756439 | 8470 | -5.277 | -5.277 | -5.877 | -0.600 |
| age_0_500Myr | 90 | 13182 | 786 | -1.517 | -1.517 | -3.682 | -2.166 |
| age_0_500Myr | 180 | 443 | 70 | not supported | not supported | not supported | not supported |
| age_0_500Myr | 270 | 15327 | 720 | 2.407 | 2.407 | 1.306 | -1.101 |

The original primary 270-degree contrast loses support under the five-parent requirement; the same occurs for the 0–100 Myr 270-degree group. The 0-degree primary bias changes from -5.126 to -5.458, opposite to the change in all-azimuth bias. In the 7–8 kpc primary bin the largest 1% of parents account for 13.45% of mock rows; per-bin parent-share concentration measures are not independent effective sample sizes. The original paired truth/observed contrast remains unsupported. A parent can appear in more than one group or bin, and there is no bootstrap over independently sampled galaxies or a calibrated observational covariance.

## Decision
The executed WP6d scope is complete: three external FIRE-2 systems, one external Au6 published force grid and its complete HITS 030 catalogue, and one bounded parent-weighting diagnostic. Do not claim that all biases are negative, that the sign is independent of age or weight, that the reconstructed contrast is a universal correction, or that Feng's measurement is explained. Other observer views, realistic Cepheid selection, FIRE published-potential cross-check and independent review remain open extensions, not silently completed. Consolidate WP0–WP6 for WP7 before choosing another scientific experiment.
