# Research overview — local structure in the Galactic rotation curve

Research dossier: WP0–WP7 and the subsequent contrast and spatial-resampling analyses. The scientific evidence is pinned to [commit efc1a66](https://github.com/E-AI-MODEL/website/tree/efc1a66ecb525714018ab1e21262d0d93c7b56d0/docs/research/astronomy-validation/) (merged into main through [PR #421](https://github.com/E-AI-MODEL/website/pull/421) on 1 December 2026). This overview defines the proposed focus of the article; it does not change the original research plan or imply peer review.

## Research question

**To what extent does the local structure of the Milky Way rotation curve inferred from classical Cepheids trace the radial gravitational force, and how sensitive is its interpretation to the reconstruction method, tracer population and selection?**

In het Nederlands: in hoeverre weerspiegelt de lokale structuur van de uit Cepheïden afgeleide rotatiecurve de werkelijke radiale zwaartekracht van de Melkweg, en in hoeverre kan deze structuur ontstaan of veranderen door de reconstructiemethode, tracerpopulatie en selectie?

The original, broader question remains documented in [PLAN.md](PLAN.md): which statements about Galactic calculations and physical models are supported, and under which assumptions? Verification of the existing analytical implementation, parameter identification and multi-probe fitting support the focused article rather than constitute its main result.

## Why this matters

A circular-speed curve constrains the radial gravitational force and hence the distribution of baryonic and dark matter. A rotation curve reconstructed from stellar kinematics is an estimator of that quantity. A local residual relative to a smooth mass model may reflect gravitational structure, the dynamics and distribution of the tracer population, the measurement and reconstruction procedure, or several of these together.

[Feng et al. (2026)](https://doi.org/10.1093/mnras/stag011) reported a dip around 10–11 kpc followed by a rise around 13–14 kpc, also noted in earlier work. They deliberately avoided the affected radial region when constructing their combined curve for mass modelling. The existence of the reported feature is not a discovery of this project. [Koop et al. (2024)](https://doi.org/10.1051/0004-6361/202450911) already compared Jeans-inferred and force-based curves in cosmological simulations, including Auriga. [Ou et al. (2025), ApJ 994, 128](https://arxiv.org/abs/2503.05877) studied systematic departures in FIRE-2 Latte simulations and synthetic Gaia surveys. The general existence of Jeans-model systematics is established prior work.

The contribution examined here is narrower: apply the same fixed local contrast, with and without a fitted radial trend, to a source-level Cepheid candidate reconstruction, five specified smooth mass-model mean curves, and force-matched young-tracer reconstructions in four external simulated galaxies. The analysis separates a change in the background slope from a change in local shape and examines radial support under spatial resampling. Priority for this particular combination and contrast has not been established by an exhaustive literature review.

## Findings

All contrasts below are in km/s. The four target radii are 10.52, 11.42, 13.50 and 14.46 kpc. The affine baseline is fitted to the five sideband radii 7.49, 8.48, 9.50, 15.21 and 15.88 kpc. The original contrast is retained; the linear and quadratic sensitivities are retrospective, with fixed choices before each new calculation.

### Observations and analytical models

| Curve | Original contrast | Affine-adjusted | Quadratic-adjusted |
|---|---:|---:|---:|
| Published Feng curve | 5.31 | 6.59 | 5.62 |
| Gaia AIP candidate | 5.49 | 7.19 | 6.08 |
| Gaia IRSA candidate | 5.49 | 7.19 | 6.08 |
| Five analytical model means, primary log-prior analysis | -6.34 to -4.65 | -0.50 to 0.78 | -0.18 to 0.18 |

The candidate retains 899 stars versus 903 in the publication and has an interpolation RMSE of approximately 0.63 km/s on ten supported published radii. AIP and IRSA reuse Gaia observations. After removal of the affine trend, the local positive contrast persists and the five specified model mean curves remain close to zero. The numerical discrepancy from the published curve is smaller after detrending than for the original contrast; the residual shape difference is still present. These are comparisons of mean curves, not posterior probabilities of a feature or a calibrated model rejection.

Sources: [WP5a](wp5a/RESULTS.md), [WP5b](wp5b/RESULTS.md), [contrast method](review-followup/trend/PROTOCOL.md), [full trend results](review-followup/trend/results.json).

### Spatial support

The pinned AIP parent and astrometry values, selected IDs and archived bin calculations were reproduced. Seven schemes with 2,000 draws each give 14,000 bootstrap attempts. Two schemes satisfy the fixed 90% support requirement for the affine-adjusted contrast:

| Scheme | Supported draws | Conditional 2.5–97.5 percentile range |
|---|---:|---:|
| Ordinary star bootstrap | 1,873 / 2,000 | 4.14 to 9.90 |
| 0.5 kpc blocks, shifted origin | 1,814 / 2,000 | 3.93 to 10.13 |

The other five block schemes have 72.00–89.85% support; their supported-draw percentile ranges also have positive lower endpoints, but they fail the pre-specified reporting rule. All 1,069 single occupied-cell deletions across the six spatial grids remain supported and positive (range 6.01–8.30). This tests sampling and leverage within the chosen grids, not the full observational systematic covariance. The detrended sector difference is unsupported because the original negative sector lacks the required anchors. These results do not give a global detection significance.

Sources: [spatial protocol](review-followup/spatial/PROTOCOL.md), [successful run 46682345827](https://github.com/E-AI-MODEL/website/actions/runs/46682345827), [summary and all draw records](review-followup/spatial/runner-results/46682345827/).

### Force-reference comparison

| External system, primary age 20–300 Myr | Raw reconstruction minus force contrast | Affine-adjusted difference | Quadratic-adjusted difference |
|---|---:|---:|---:|
| FIRE m12f | -14.53 | -11.66 | -7.21 |
| FIRE m12i | -2.07 | 1.46 | 2.14 |
| FIRE m12m | -2.53 | 0.19 | 2.29 |
| Auriga Au6, mock-row weighting | -4.79 | -5.42 | -3.87 |
| Au6, equal-parent weighting | -2.75 | -2.70 | -1.78 |

The four primary raw differences are negative. The affine and quadratic analyses show that two of the differences become positive; m12m is close to zero in the affine case. This distinguishes overall slope from local shape bias. The equal-parent case is a sensitivity of Au6, not a fifth galaxy. FIRE uses an approximate, tested softened particle-ring force reference; Au6 uses published force grids. Age and spatial selection change the contrasts further. The simulated samples are young-tracer proxies, not an exact Cepheid survey.

Sources: [FIRE results](wp6d/FIRE-REPLICATION-RESULTS.md), [Au6 results](wp6d/AU6-SCIENCE-RESULTS.md), [parent weighting](wp6d/AU6-PARENT-RESULTS.md), [trend results](review-followup/trend/results.json).

## Interpretation for the article

The reported Cepheid structure is preserved under the tested trend choices and supported resampling comparisons. The local reconstruction-minus-force discrepancy depends on the tracer sample and definition of the contrast; a raw negative bias does not imply a negative local shape bias. A discrepancy from a smooth analytical mass model is therefore not sufficient, by itself, to attribute the structure uniquely to the mass distribution.

The project does not identify a unique cause of the real Galactic feature, estimate a universal correction, establish a preferred halo or claim that all smooth mass models are inadequate. The four external galaxies demonstrate possibilities within the tested systems, not population frequencies. The original feature was known when the contrast was selected.

## Evidence map and manuscript decision

| Location | Role |
|---|---|
| [WP0–WP2](wp1/README.md) / [physical audit](wp2/README.md) | Numerical verification and physical consistency of the baseline; technical supplement |
| [WP3](wp3/README.md) / [WP4a](wp4a/README.md) / [WP4e](wp4e/RESULTS.md) | Data, model definitions, multi-probe fits and external diagnostics; model comparison and supplement |
| [WP5a–b](wp5b/RESULTS.md) | Candidate Cepheid reconstruction and sensitivity checks |
| [WP6a](wp6a/RESULTS.md), [WP6b](wp6b/RESULTS.md), [WP6c](wp6c/RESULTS.md), [WP6d](wp6d/FIRE-REPLICATION-RESULTS.md) | Controlled and external force-reference comparisons |
| [Trend](review-followup/trend/) / [spatial resampling](review-followup/spatial/) | Main local-shape analysis |
| [WP7](wp7/RESULTS.md) | Frozen pre-follow-up evidence inventory and bounded offline replay; independent assessment remains open |
| [CURRENT-STATUS.md](CURRENT-STATUS.md) | Current execution, consolidation and remaining decisions |

**Research draft:** [*Local structure in the Galactic rotation curve: separating Cepheid reconstruction from the radial force*, v0.3](manuscript/v0.3/manuscript.pdf). The article, technical supplement, editable LaTeX source, figure-data provenance, metadata and checksums are in the [versioned manuscript directory](manuscript/README.md). The principal observed/model contrast and the simulation reconstruction-minus-force contrast appear in the main text; full matched curves and exact numerical tables remain in the supplement. Keep the broader verification record separate, not discarded. No new large simulations are required solely to prepare this focused manuscript. Independent scientific review, attribution details and the rights assessment for distribution of external source materials remain open.

This is a self-review of archived results, not an independent experiment, a publication decision or a claim of exhaustive novelty.
