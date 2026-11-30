# WP6d FIRE-2 three-galaxy replication

All three predeclared Latte Core targets at snapshot 600 completed. Source files were fully processed, and all host, count, identity, resolution and cutoff gates passed. Original result trees archived byte-for-byte; full result JSONs parsed. No new parameter fitting. m12f frozen code and source-only replication adapter are retained, and both replication jobs passed the AST and byte-replay gate.

16 complete shards; 34665600841 bytes transferred, 640306812 simulation particles including 55387953 star particles. 476114 selected young star particles with unique within-galaxy composite IDs; primary selection 266448. These are simulation particles, not independent observed Cepheids. The three galaxy cases are not a population-wide frequency estimate.

## Full azimuth, all predeclared age selections

| Galaxy | Age case | n | Jeans contrast | Reference at matched radii | Difference | Bin RMSE |
|---|---|---:|---:|---:|---:|---:|
| m12f | primary_20_300Myr | 86767 | -11.762 | 2.764 | -14.525 | 18.235 |
| m12f | age_0_100Myr | 37670 | 5.514 | 2.645 | 2.870 | 9.649 |
| m12f | age_0_500Myr | 161341 | -7.168 | 2.749 | -9.917 | 19.941 |
| m12i | primary_20_300Myr | 53777 | -5.400 | -3.332 | -2.068 | 4.750 |
| m12i | age_0_100Myr | 18890 | 3.287 | -3.329 | 6.616 | 4.272 |
| m12i | age_0_500Myr | 92689 | -7.600 | -3.326 | -4.274 | 5.704 |
| m12m | primary_20_300Myr | 125904 | -4.228 | -1.696 | -2.532 | 4.067 |
| m12m | age_0_100Myr | 45856 | -3.904 | -1.733 | -2.171 | 2.976 |
| m12m | age_0_500Myr | 222084 | -3.939 | -1.697 | -2.241 | 4.833 |

## All fixed wedge contrasts

| Galaxy | Age case | 0 degrees | 90 degrees | 180 degrees | 270 degrees |
|---|---|---:|---:|---:|---:|
| m12f | primary_20_300Myr | 6.052 | -3.943 | -26.750 | 13.313 |
| m12f | age_0_100Myr | -7.876 | 12.220 | 32.417 | 10.856 |
| m12f | age_0_500Myr | 4.144 | 19.032 | -22.229 | 12.912 |
| m12i | primary_20_300Myr | -21.618 | -2.390 | -20.325 | 7.704 |
| m12i | age_0_100Myr | -13.689 | 0.652 | not supported | 17.551 |
| m12i | age_0_500Myr | -19.889 | -2.072 | -19.845 | 8.514 |
| m12m | primary_20_300Myr | -12.358 | -18.017 | -0.378 | 13.796 |
| m12m | age_0_100Myr | -9.896 | -27.751 | 1.910 | 5.420 |
| m12m | age_0_500Myr | -8.589 | -10.528 | -3.799 | 9.687 |

All velocities in km/s. The reference is an axisymmetrized softened particle-ring calculation, not the exact GIZMO solver or an independently published potential model. The same source snapshot provides reference mass and tracer kinematics, so the galaxy simulation is external to our model, but the analysis is our own. Contrast changes with age selection and direction in all three cases; the primary all-azimuth bias is negative in all three, but differs markedly in magnitude. In each galaxy the primary four wedges include both positive and negative reconstructed contrasts. This does not establish a correction for Feng or isolate any causal mechanism. Missing support stays missing (see raw results and comparison.json); no interpolation over nonadjacent bins.

## Force sensitivity

| Galaxy | Max grid-resolution speed delta | Max 300/600 kpc cutoff delta | Max softening 0.05/0.2 versus 0.1 kpc speed delta |
|---|---:|---:|---:|
| m12f | 0.003 | 0.002 | 0.301 / 0.808 |
| m12i | 0.005 | 0.002 | 0.460 / 1.181 |
| m12m | 0.006 | 0.001 | 0.493 / 1.280 |

The 1 km/s acceptance threshold applies to resolution and cutoff, not softening; m12i/m12m exceed 1 km/s under the larger softening variation and this is disclosed, not hidden. Their maximum contrast changes from the softening test are below 0.132 km/s. Published matched-force comparison and realistic survey mocks remain outstanding. Auriga is next, using the published force grids and compatible stellar data, not another fit to these results.

## Provenance
- m12f: [run 46496747246](https://github.com/E-AI-MODEL/website/actions/runs/46496747246), archived result tree 361bb8cc686e921065914010fb93bda0a94ab6b3, JSON blob 5d023c9db5967dbade33cab9c6d1a7001e530af9.
- m12i: [run 46508346645](https://github.com/E-AI-MODEL/website/actions/runs/46508346645), archived result tree de182f2ff2abfdf66429fc898e287e32f8d5d942, JSON blob c0296f0410b1b7654dfb8d23a58d30d4d54457a5.
- m12m: [run 46508366616](https://github.com/E-AI-MODEL/website/actions/runs/46508366616), archived result tree cc4dca56b9ccf23a47140297f5949351fba3b220, JSON blob 5c158550de9462b279defda844e3a66917ee7600.
