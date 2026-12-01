# WP5b: method effects versus model discrepancy

Status: aggregate diagnostics executed 30 November 2026 on the immutable WP5a output; star-level follow-up not yet executed. Stacked research branch from WP5a, no public website/model changes.

## Reproducible result

Run `node docs/research/astronomy-validation/wp5b/aggregate.mjs` from the repository. The diagnostic calculation and seven classes of checks were executed on the three connector-verified input blobs; the standalone Node wrapper has not separately been run. The same calculation function is archived. See [aggregate-results.json](aggregate-results.json) for exact values, sources, checks and all scenario results.

Contrast = mean at 13.50 and 14.46 kpc minus mean at 10.52 and 11.42 kpc. All stages use interpolation without extrapolation, at least five stars per constituent bin and adjacent original bin labels. Stages are ordered bookkeeping, not unique causal attribution.

| Stage | Contrast km/s | Change km/s |
|---|---:|---:|
| primary_optical | 5.488 | n/a |
| matched_optical | 5.748 | 0.260 |
| IR_same_stars_same_optical_bins_optical_R | 6.431 | 0.683 |
| IR_same_stars_same_optical_bins_IR_mean_R | 5.168 | -1.263 |
| IR_same_stars_rebinned | 5.708 | 0.540 |
| IR_reselected | 5.022 | -0.686 |

Net change -0.465 km/s. The fixed optical-bin stage uses IR velocities/circular-speed correction but locates the groups at the optical mean radii; this is a diagnostic coordinate convention, not a physical curve. The next stage changes the interpolation coordinates to IR mean radii without reassigning membership. The following stage reassigns individual stars to IR radial bins; the final stage reselects. The same Gaia kinematics are reused throughout. Effects are order-dependent and no covariance is available. The upper distance-ratio tail (95th percentile 1.729) is unresolved; no outliers silently removed.

The 20 frozen scenarios replay exactly, with 11 distinct final membership hashes, and contrast range 1.046 to 6.120 km/s. Not 20 independent observations. All ten primary-prior/model posterior mean contrasts from WP4e remain negative; their difference from the primary reconstruction ranges 10.078 to 11.978 km/s. These are descriptive differences only. Neither significance nor physical causation has been established. The mean azimuthal speed and RMS contrasts are retained separately in the JSON; they are not interchangeable with circular speed.

## Next empirical tests (fixed before obtaining new star-level results)

Reacquire using the successful AIP/IRSA and publisher route, reusing frozen WP5a functions. Require exact parent/DCEP membership and original selected-ID hashes; compare canonical value hashes of each full response against WP5a, flag any difference before interpreting and archive failures. Never overwrite WP5a.

* Compute paired bootstrap of the distance and binning contrasts using 2,000 draws, fixed seed 20261130, sampling stars with replacement within their optical bins; propagate membership migration consistently. Report paired percentile intervals, valid/invalid draws and effective counts. Sampling intervals alone omit shared distance/astrometric calibration errors and spatial correlations.
* Report optical/IR ratio quantiles by radial bin, pulsation mode, quality fields and distance uncertainty; explicitly report Q=9999 separately pending verified source definition. Keep the primary all-star result. Fixed sensitivity intervals for ratio 0.8–1.2 and 0.5–1.5, plus all stars, with exclusion counts. Report the full distribution and investigate the 1.729 upper tail; no retuning.
* Split azimuth -30 to 0 and 0 to +30 degrees, plus full sample, fixed 1-kpc bins; minimum five per bin, report non-evaluable contrasts rather than extrapolate. Diagnose radial streaming and vertical motion and repeat with alternative RV field only in matched common stars.
* Audit Jeans assumptions, source quality metadata and comparison to independent tracer families before WP6. Keep the five frozen mass models and original predictions. No claim that a residual identifies a mass feature rather than disequilibrium or correlated systematics.

References: Feng et al. (2026) https://doi.org/10.1093/mnras/stag011; Skowron et al. (2025) https://doi.org/10.3847/1538-4365/adc3f3. The known dip/bump prompted the diagnostic; not a new blind discovery. Exact Feng membership, second-service value-level verification and external review remain open.
