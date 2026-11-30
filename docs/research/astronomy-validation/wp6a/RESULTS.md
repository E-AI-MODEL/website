# WP6a: controlled mock results

Run [46445140967](https://github.com/E-AI-MODEL/website/actions/runs/46445140967) succeeded, execution commit e160acc09b0301ee70194164523940382a1dd01d. Exact result tree 2be3a2491f1413a636df3d9702949390ca2493cc preserved in run-results/. All 15 frozen experiments, six known-truth controls, streaming sign reversal, asymmetric sampling null and no-extrapolation gates passed. Python 3.12.10, NumPy 2.2.6, Astropy 7.1.1.

## Known truth
Maximum absolute bin-speed error over the six controls 1.02131e-6 km/s; maximum projected velocity component error 1.59381e-5 km/s. The moment-matched controls satisfy the estimator's Jeans identity by construction; these are implementation tests, not independent validation of physical equilibrium. Localized truth has analytic contrast 8.760532 km/s but interpolated ring truth 8.596434 km/s; the estimator recovers the latter, not the former. This explicitly preserves binning/interpolation approximation.

## Flat underlying circular speed (230 km/s; true contrast zero)
| Experiment | Reconstructed contrast km/s | Negative sector | Positive sector |
|---|---:|---:|---:|
| Flat moment-matched | -0.000000001 | -0.000000017 | 0.000000015 |
| Streaming +8, symmetric | -0.000499 | -13.622537 | 13.622873 |
| Streaming -8, symmetric | -0.000499 | 13.622872 | -13.622538 |
| Streaming +8, asymmetric | 4.538704 | -13.622537 | 13.622873 |
| No streaming, asymmetric | 0.000000004 | -0.000000017 | 0.000000015 |
| Distance -7% | 0.621943 | 0.664124 | 0.579906 |
| Distance +7% | -0.550809 | -0.586591 | -0.514906 |
| Rd=3 kpc | 0.014370 | 0.014370 | 0.014370 |
| Rd=5 kpc | -0.008661 | -0.008661 | -0.008661 |
| Rsigma=8 kpc | 0.030383 | 0.030383 | 0.030383 |

All control counts 288/288, asymmetric sample 432/432. The imposed opposite-sign streaming was built using a radial profile with a dip and bump near the known diagnostic radii. Its sector asymmetry is much larger than the AIP observed sector contrast difference; neither amplitude nor radial profile is inferred from real dynamics. Symmetric sampling nearly cancels it, asymmetric sampling produces +4.54 km/s even when underlying truth is flat. This is an existence example under imposed kinematics, not a frequency estimate, realistic Galaxy simulation or explanation of Feng. No physical model fit. Next: WP6b orbit integration in specified potentials with independently generated initial tracers; compare to the known axisymmetric force curve, quantify numerical convergence and retain null/negative results. Later full dynamical/cosmological simulations remain open.
