# WP6b: prescribed-potential tracer dynamics, executed results

[Run 46459827297](https://github.com/E-AI-MODEL/website/actions/runs/46459827297) succeeded. Execution commit e64ec887fa72255957d6553f19fcd5cb3e8a2bb2. Original result tree 956cf0c46e453a20a384db987ac8fb5cf89977dd is retained byte-for-byte; runner SHA256 verification and the scientific scope gate passed. results.json (1,895,218 bytes) is too large to return through the connector; summary below is extracted from the six SNAPSHOT log records, not an independent full JSON replay. The full numerical output is archived. The scientific gate explicitly checked the galpy and SciPy solver results and the six convergence/invariant checks.

Max fine/coarse endpoint displacement 0.010022 kpc; max speed discrepancy 0.484180 km/s (predeclared limits 0.03 kpc, 1 km/s). Max unperturbed angular momentum drift 5.728751e-14, max unperturbed energy drift 9.446364e-6, max post-ramp Jacobi drift 1.047725e-5. All within declared gates. This bounds endpoint and integral errors, not contrast convergence under discontinuous bin membership; a separate audit of archived fine/coarse contrast differences is needed.

## All predetermined wedge results

| epsilon | Gyr | all azimuth | wedge 0° | 90° | 180° | 270° |
|---:|---:|---:|---:|---:|---:|---:|
| 0 | 0.5 | 1.283 | 0.720 | 1.089 | 2.111 | 1.859 |
| 0 | 1 | 0.855 | 0.248 | -0.019 | 1.633 | 0.521 |
| 0.0025 | 0.5 | 1.494 | 1.812 | 0.815 | 2.801 | 1.664 |
| 0.0025 | 1 | 0.589 | -1.611 | 1.713 | -1.509 | 2.934 |
| 0.005 | 0.5 | 1.783 | 2.694 | -0.074 | 3.466 | 1.557 |
| 0.005 | 1 | 1.258 | -3.730 | 4.749 | -3.745 | 6.469 |

Contrast in km/s. Same initial 16,384 tracers per potential; the two times and four orientations are not independent simulations. Neither the unperturbed initial tracer distribution nor the fixed exponential density assumption is known to be equilibrium-correct. Null runs yield nonzero contrasts. In the perturbed runs, the true axisymmetric background curve stays flat (230 km/s); the nonaxisymmetric total force has no unique local circular velocity. This is not a self-consistent simulated galaxy.

## Matched initial null subtraction

| epsilon | Gyr | all azimuth | wedge 0° | 90° | 180° | 270° |
|---:|---:|---:|---:|---:|---:|---:|
| 0.0025 | 0.5 | 0.212 | 1.092 | -0.274 | 0.690 | -0.196 |
| 0.0025 | 1 | -0.265 | -1.859 | 1.732 | -3.142 | 2.413 |
| 0.005 | 0.5 | 0.501 | 1.974 | -1.164 | 1.355 | -0.303 |
| 0.005 | 1 | 0.403 | -3.977 | 4.768 | -5.379 | 5.948 |

These are differences of selected-sample estimators in evolutions sharing initial conditions, not paired per-star causal estimates. Strongest perturbation at 1 Gyr produces wedge contrasts from -3.745 to +6.469 km/s and different signs across fixed orientations. The unperturbed wedges range -0.019 to 2.111 km/s; both the perturbation and tracer/geometry/estimator can affect the result. Across the four orientations at the strongest perturbation and 0.5 Gyr, sector differences include +7.926 and -5.862 km/s. Observed WP5b +6.525 km/s is not a validation target and no match is claimed. These constructed potentials show that dynamical motion and selection can generate effects of the same order as the observed contrast, not their probability or physical cause.

Next: audit archived contrast-level convergence; isolate equilibrium tracer-density assumptions with an exact planar distribution function in a known potential; assess independent published simulation data (AuriGaia/Auriga, FIRE-2). No mass-model refit, no public website change. WP6 remains open for survey-realistic independent simulations and external review.
