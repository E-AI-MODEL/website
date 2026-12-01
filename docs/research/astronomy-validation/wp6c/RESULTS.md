# WP6c executed results

[Run 46460687559](https://github.com/E-AI-MODEL/website/actions/runs/46460687559) passed all steps. Execution commit c22956de6b851cae11c84d994d0015243df9a8a6; original results tree 93d9644f5a285ef4b9d4f0679b6b4265d6ffd121 preserved unchanged. The runner verified both WP6b hashes, replayed stored contrasts and log summaries, tested quadrature and gradient convergence and verified output SHA256. Results below supported by the actual run logs. The full WP6c result JSON was also retrieved and parsed.

## WP6b numerical contrast audit

150/150 contrasts jointly supported, 1,512/1,512 bin comparisons. Maximum fine/coarse contrast difference 0.187474 km/s, two exceed 0.1, none exceed 0.5 or 1.0 km/s. One sign change, 125 bins change counts. Worst absolute change is epsilon=0.0025, 1 Gyr, observer 90° sector difference (-0.651502 vs -0.838976 km/s). Sign-changing records: [{"epsilon":0.0025,"Gyr":0.5,"group":"90/nonnegative","fine":-0.00214498375413541,"coarse":0.0010354314594849257,"delta":-0.0031804152136203356,"sign_change":true,"delta_over_abs_fine":1.4827222851868556}]. This is a finite two-resolution comparison, not a proof of asymptotic convergence. The changes are substantially smaller than the strongest multi-km/s wedge effects; signs near zero need caution.

## Exact stationary planar distributions

| DF | True contrast | Correct gradient | Frozen assumptions | Correct density only | Correct dispersion only |
|---|---:|---:|---:|---:|---:|
| Power law | 0 | ~0 | 0.836562 | 0.191091 | 0.649169 |
| Exponential taper | 0 | ~0 | 0.208284 | 0.191091 | 0.016560 |
| Outer cutoff | 0 | ~0 | -0.932419 | 0.191091 | -1.129276 |

All units km/s. Maximum residual with correct gradients 1.768e-11 km/s across all 36 analytic ring results. Four finite-sample realizations of 2,000 tracers per radius and DF (288,000 generated samples across 12 realizations), using the fixed seeds. Common seeds reused across DF families, not 12 independent experiments. Correct-gradient sample contrasts range -0.570 to +0.126 km/s; frozen assumptions -1.492 to +0.957. These are illustrative finite-sample results, not confidence bounds. The known DF is exactly stationary in a prescribed planar potential; it is not an actual Cepheid density/velocity model or self-consistent simulated galaxy. These three density/dispersion choices alone produce smaller contrast effects than the measured Feng contrast; other density profiles and systematics remain open.

Next WP6d: verify external cosmological simulation data access, units, forces and identity before comparison. No scientific result from Auriga or FIRE-2 claimed yet. No public model changes, no merge.
