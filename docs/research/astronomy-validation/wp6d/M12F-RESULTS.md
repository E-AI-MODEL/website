# WP6d m12f scientific pilot results

[Run 46496747246](https://github.com/E-AI-MODEL/website/actions/runs/46496747246) passed all scientific gates. Execution commit ff97964e13cc02b196c14c82de68540d57a1a7a8. Full result parsed; original exact tree 361bb8cc686e921065914010fb93bda0a94ab6b3 archived unchanged. Frozen executed code blob 28fc8443816600f8bb0b2551bdf6fff236aff72f. Both preceding failures retained. Complete Core FIRE-2 m12f_res7100 snapshot 600, z=0. All four source-file SHA256 hashes match the preceding full acquisition. 9685764728 source bytes, 200204573 particles accounted for including 16066489 star particles. All 161341 selected young particle triples unique; 86 repeated base-ID rows, confirming the source-specific identity repair. No rows deduplicated.

## Reference force

Axisymmetrized, Plummer-softened direct particle-ring calculation in the host disk plane, same raw snapshot, not the exact GIZMO force or independent fitted potential. Reference contrast at four fixed radii 2.700 km/s. Max fine/coarse speed difference 0.003432 km/s; 300/600 kpc cutoff difference 0.002371 km/s. Softening variation 0.05/0.2 versus 0.1 kpc changes speeds by at most 0.301/0.808 km/s. This supports numerical stability in the chosen force approximation, not exact agreement with the simulated force law. Host young inner angular-momentum alignment abs cos 0.9999996667432778. All archived preflight and scientific gates passed.

## All azimuth results (km/s)

Reference interpolated at the same bin mean radii as each estimator.

| Age selection | n | Jeans contrast | Reference contrast | Difference | Bin-speed RMSE |
|---|---:|---:|---:|---:|---:|
| primary_20_300Myr | 86767 | -11.762 | 2.764 | -14.525 | 18.235 |
| age_0_100Myr | 37670 | 5.514 | 2.645 | 2.870 | 9.649 |
| age_0_500Myr | 161341 | -7.168 | 2.749 | -9.917 | 19.941 |

## All fixed wedges (contrast km/s)

| Age selection | 0 degrees | 90 degrees | 180 degrees | 270 degrees |
|---|---:|---:|---:|---:|
| primary_20_300Myr | 6.052 | -3.943 | -26.750 | 13.313 |
| age_0_100Myr | -7.876 | 12.220 | 32.417 | 10.856 |
| age_0_500Myr | 4.144 | 19.032 | -22.229 | 12.912 |

Primary all-azimuth result without Hubble term -11.656 km/s. The primary tracer radial RMS is about 55–72 km/s over the 12 bins; these are young star particles but not an observed Cepheid population. The fixed Jeans assumptions, spatial sampling, actual velocity moments, non-equilibrium, and reference approximation all matter. The large bias is an observed discrepancy in this external simulation, not a causal decomposition or a correction to apply to Feng. One unsupported sector contrast in the youngest sample is retained. The galaxy and its underlying particle realization were independently developed by FIRE; the analysis is our own, not an independent review.

Next: repeat unchanged calculation for predeclared m12i and m12m. Source-specific metadata, shard count and transfer budget may differ. No selection by contrast; no fit or publication change. Auriga paired source, published potential comparison and realistic survey mocks remain open.
