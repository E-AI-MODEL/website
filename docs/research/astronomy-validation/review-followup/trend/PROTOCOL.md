# Post-review contrast analysis (1 December 2026)

Source commit: 40473f26ffc0609b7c04854fc4cb3acdf5b037f5. The original WP0–WP7 evidence remains unchanged. This is a retrospective, descriptive sensitivity analysis, not a preregistered or independent test. The radii were selected in the earlier work after the Feng feature was known.

## Fixed calculation

Preserve original C. Fit an unweighted linear trend to the archived/interpolated speeds at 7.49, 8.48, 9.50, 15.21 and 15.88 kpc (five points outside the four original contrast targets). C_lin is C applied to residuals relative to that fit, equivalently C minus 3.01 kpc times the fitted slope. Alternative quadratic fit on the same anchors, affine fit on all ten common radii, and leave-one-anchor-out sensitivity. No optimisation of the window after computing results. Interpolate only between adjacent supported bins. No extrapolation. Unsupported values remain null. C_lin removes a constant and affine trend, not arbitrary smooth curvature or all selection effects. The anchors include 15.21 kpc, potentially part of the feature; sensitivity to reference choice is explicitly retained. The same operator is applied to reconstruction and force reference at matched mean radii; no model refit.

## Source and execution

`analysis.mjs` contains the computational function executed twice in the review session against the pinned Git blobs; its standalone Node entrypoint checks every source blob hash. Reproduce from a checkout: `node docs/research/astronomy-validation/review-followup/trend/analysis.mjs > /tmp/contrast.json`. The Node entrypoint has not yet been executed in GitHub CI; compare with results.json numerically (floating-point formatting can differ). No original source tables or raw catalogues newly copied. Results are derived from existing archived curves, not a new independent observation. The alternative baseline weighting and simulation age cases are dependent. Posterior means only, no new posterior interval or model selection. Original four-radius contrast replay and synthetic null tests are recorded in results.json.

## Uncertainty limits

Conditional propagation uses archived AIP marginal bin bootstrap dispersions and Feng reported interval widths as working marginal standard deviations, fixed mean radii and assumed radial correlation lengths 0,1,3,5 kpc, or common correlation 0.5. The triangle inequality gives an upper bound on the standard deviation for the supplied marginals under arbitrary covariance, not a calibrated total error. Existing bootstrap draws store only contrasts, not the underlying curves, so no detrended replicate distribution can be reconstructed. Source-level spatial bootstrap remains unexecuted: the archived AIP Gaia result has no raw catalogue and the local AIP access attempt failed DNS. Sector results remain descriptive. To execute: retrieve the exact pinned AIP star table and Cepheid parent table, verify value and selected-ID hashes, then predefine spatial block sizes/origins, resample entire blocks and repeat the unchanged binning, estimator, interpolation, trend fit and sector comparison per draw. Preserve failed support and vary block scale; do not treat sectors or multiple mock rows as independent galaxies. Independent review and redistribution rights remain open.

## Interpretation

The original raw contrast mixed an overall slope with local departures. The primary Feng value becomes +6.59 km/s (quadratic sensitivity +5.62); AIP/IRSA become +7.19 each. Model posterior mean contrasts for the primary log prior lie between -0.50 and +0.78 km/s, not all negative. This strengthens the descriptive evidence of a shape discrepancy but is not a detection probability or causal attribution. Both routes reuse Gaia. All 19 supported scenarios per route retain a positive linear contrast, with one scenario per route unsupported by the new anchors.

For the four primary simulation selections the linear reconstruction-minus-force contrasts are -11.66 (m12f), +1.46 (m12i), +0.19 (m12m), and -5.42 (Au6) km/s. The original observation that all four raw biases are negative does not survive trend removal. The quadratic baseline and equal-parent sensitivity are retained. The negative AIP azimuth sector lacks support for all new anchors; do not compute a detrended sector difference from mismatched supports.

This revision does not alter the original model or website. A revised manuscript requires explicit separation of raw and detrended contrasts and disclosure of remaining uncertainty.
