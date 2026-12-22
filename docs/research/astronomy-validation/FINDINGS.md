# Research findings

This index covers the full Galactic Dynamics Research Archive, including investigations that fall outside the current Cepheid manuscript. It summarises executed results and links to the original evidence. The [resource description](DATA-RESOURCE.md) explains the origin and use of the archive. The [article overview](OVERVIEW.md) covers the narrower publication question.

Scientific source snapshot: [efc1a66](https://github.com/E-AI-MODEL/website/tree/efc1a66ecb525714018ab1e21262d0d93c7b56d0/docs/research/astronomy-validation/). The original result files and definitions govern interpretation.

## Numerical verification and physical consistency

| Finding | Evidence and scope |
|---|---|
| The tested original functions agree with high-precision reference calculations. | All 33,840 numerical comparisons pass the original tolerances; the expanded test matrix detects a deliberately introduced interaction error missed by the old matrix. [WP1](wp1/README.md). This verifies the implemented equations, not the physical truth of their assumptions. |
| The illustrative stability calculation mixes different disc profiles. | At 8.2 kpc, the exponential and projected Miyamoto–Nagai surface densities are 68.341 and 44.844 solar masses per square parsec. With the original epicyclic frequency and dispersion, illustrative Toomre Q changes from 1.315 to 2.004. [WP2](wp2/README.md). This comparison does not establish real Galactic stability. |
| A midplane rotation curve cannot identify both Miyamoto–Nagai scale parameters in isolation. | At fixed disc mass and a+b=2.88 kpc, three tested configurations give exactly the same midplane rotation curve. The disc-only vertical frequencies at 8.2 kpc are 126.642, 67.693 and 38.184 km/s/kpc. [WP2](wp2/README.md). These are demonstrative configurations, not three observationally fitted solutions. |

## Model comparison and statistical inference

| Finding | Evidence and scope |
|---|---|
| Improving the fit to rotation data need not improve vertical-force prediction. | M3 and M4 improve the Ou radial block scores under both primary priors, but not the Bovy–Rix scores. [WP4c](wp4c/EXTENSION-RESULTS.md). Comparisons depend on the specified models and working covariance. |
| Successful MCMC diagnostics do not guarantee recovery of the underlying physical parameters. | The additional 154 fits pass their sampler gates. In the fixed-truth synthetic controls, exchanging the specified correlated-noise realisations exchanges the extreme coverage outcomes (0/71 versus 71/71 latent predictions within the 90% intervals). [WP4c](wp4c/EXTENSION-RESULTS.md). This demonstrates a failure mode in these controls, not calibrated coverage for real observations. |
| Predictive comparisons across distinct observational probes can favour different model configurations. | M2 has positive stored composite score differences against M0 for both reserved VLBI and pulsar families in all 35 scenarios at the highest used resolution. One small pulsar difference changes sign between integration resolutions. M3/M4 often improve VLBI scores more but usually worsen the raw pulsar scores. [WP4d](wp4d/RESULTS.md). No general model winner is established. |
| The five specified model mean curves do not reproduce the local positive Cepheid contrast under the primary analysis. | Raw model contrasts range from -6.34 to -4.65 km/s, affine-adjusted contrasts from -0.50 to +0.78 km/s, compared with +6.59 km/s for the detrended published curve. [WP4e](wp4e/RESULTS.md), [trend results](review-followup/trend/results.json). The detrended comparison uses mean curves, not full posterior contrast distributions. |

## Observational reconstruction

| Finding | Evidence and scope |
|---|---|
| The published Cepheid rotation curve is closely approached by a source-level candidate reconstruction. | 899 selected stars versus 903 reported; interpolation RMS difference 0.626 km/s over ten supported published radii. Across twenty scenarios the two Gaia deliveries agree in selected source IDs, with a maximum corresponding bin-speed difference of 0.0062901 km/s. [WP5a](wp5a/RESULTS.md), [WP5b](wp5b/RESULTS.md). Both deliveries use the same underlying Gaia observations. |
| The tested optical/infrared distance substitution retains a positive raw contrast. | Matched optical median 5.749 km/s; regrouped infrared median 5.618 km/s. The paired difference median is -0.132 km/s, with conditional 2.5–97.5 percentiles -1.964 to +1.641 km/s, based on 1,972 jointly supported draws. [WP5b](wp5b/RESULTS.md). This does not rule out distance systematics. |
| The local Cepheid contrast persists under the examined detrending choices. | AIP raw +5.487, affine-adjusted +7.188, quadratic-adjusted +6.078 km/s; single sideband omissions give affine contrasts of 6.383–8.083 km/s. [Trend results](review-followup/trend/results.json). The contrast was chosen retrospectively. |
| Spatial resampling reveals both stability and loss of radial support. | Two of seven schemes meet the pre-specified 90% support criterion for the affine contrast: the individual-star bootstrap and the shifted 0.5-kpc blocks. Their supported-draw percentile ranges are 4.14–9.90 and 3.93–10.13 km/s. All 1,069 single-cell deletions across six spatial grids remain supported and positive (6.01–8.30 km/s). [Spatial results](review-followup/spatial/runner-results/46682345827/summary.json). The other five schemes fail the support threshold; the detrended sector difference is unsupported. These are not unconditional detection intervals or a complete systematics budget. |

## Controlled dynamics and force comparisons

| Finding | Evidence and scope |
|---|---|
| Streaming and unequal spatial selection can produce apparent rotation-curve structure even in a flat force reference. | The designed moment-matched examples yield +4.539 km/s raw contrast with imposed streaming and asymmetric selection, and nearly zero when the streaming contributions cancel. [WP6a](wp6a/RESULTS.md). The prescribed streaming profile is not inferred from real Cepheids. |
| Evolved tracer distributions produce direction-dependent reconstruction contrasts. | In the strongest prescribed spiral perturbation at 1 Gyr, four wedges give raw contrasts from -3.745 to +6.469 km/s. Across the separate numerical audit, the maximum contrast-level resolution change is 0.187474 km/s. [WP6b](wp6b/RESULTS.md), [WP6c](wp6c/RESULTS.md). The reference is the flat axisymmetric background, not the total local non-axisymmetric force. |
| Fixed tracer gradients can introduce contrast even in exactly stationary distributions. | The three stationary controls return the flat reference to numerical precision with correct gradients; fixed assumptions give raw contrasts of -0.932 to +0.837 km/s. [WP6c](wp6c/RESULTS.md). These examples do not identify the actual Cepheid density profile. |
| Removing the radial trend changes the interpretation of reconstruction-minus-force differences. | In the four primary external systems, the raw differences are -14.525, -2.068, -2.532 and -4.789 km/s; the affine-adjusted differences are -11.656, +1.457, +0.186 and -5.421 km/s. [FIRE-2](wp6d/FIRE-REPLICATION-RESULTS.md), [Au6](wp6d/AU6-SCIENCE-RESULTS.md), [trend results](review-followup/trend/results.json). The FIRE reference uses tested approximate particle rings, and Au6 uses published force grids. |
| Spatial direction, age and synthetic-catalogue weighting affect the comparisons. | The twelve primary FIRE wedge comparisons include both positive and negative reconstructed contrasts in each galaxy; they use an azimuthally averaged force reference. In Au6 the youngest sample's raw reconstruction-minus-force difference changes from -0.908 to +2.074 km/s under alternative equal-parent weighting. [FIRE-2](wp6d/FIRE-REPLICATION-RESULTS.md), [Au6 parent weighting](wp6d/AU6-PARENT-RESULTS.md). Four external galaxies do not calibrate a population distribution, and the age selections are proxies rather than exact Cepheid surveys. |

The full force-matched curves, values, protocols, sensitivity variants and missing-support cases remain in their original result files. The [article overview](OVERVIEW.md) gives the specific observational and simulation contrast tables used in manuscript v0.3.

## What remains open

The observed local Cepheid contrast is not uniquely attributable to a physical mass feature on the basis of these comparisons. A universal correction to the Jeans estimator, a preferred halo for the Milky Way, and priority for the specific local diagnostic have not been established. The breadth of the numerical and statistical investigation is independent of those outstanding scientific questions.

The next analyses are listed in [CURRENT-STATUS.md](CURRENT-STATUS.md). This index does not claim that they have been executed.
