# Current research status

Scientific results are consolidated in the archive. [FINDINGS.md](FINDINGS.md) indexes the substantive results across all work packages; [DATA-RESOURCE.md](DATA-RESOURCE.md) describes the collection itself. The [article overview](OVERVIEW.md) addresses one particular scientific question, not the scope of the whole archive.

## Execution and remaining decisions

| Work | Executed | Remaining |
|---|---|---|
| WP0–WP2: baseline and physics | Original functions frozen, numerical tests and physical assumption audit completed | The first separate preliminary counter-test is not fully included; historical parameter provenance and decision on the illustrative Q inconsistency |
| WP3: observational inputs | Source register, source checks and data roles recorded before fitting | Exact overlap of final Gaia selections, original covariance and some field-by-field catalogue checks |
| WP4a–e: mass models | Five specified models, primary and additional posterior fits, radial block tests, reserved VLBI and pulsar predictions, published-curve diagnostics | Full posterior distribution of the new detrended contrast not yet evaluated; model choice and calibrated systematic uncertainty remain open |
| WP5a–b: Cepheid reconstruction | IRSA and AIP candidate calculations, distance and selection sensitivity | Exact published sample membership, field-by-field IRSA replay and total observational uncertainty |
| WP6a–d: dynamical experiments | Controlled kinematics, orbit experiments, stationary distributions, three FIRE-2 snapshots and one Au6 mock, parent-weighting sensitivity | Local matched force comparison, actual tracer gradients, exact survey-like Cepheid selection and additional independent review |
| Trend and spatial follow-up | Common local contrast, alternative trends, seven bootstrap schemes and single-cell deletions executed | Missing radial support limits some intervals and detrended sector comparisons |
| WP7: reproducibility | Two frozen candidate packages and nine bounded offline replay checks completed | Full rerun of expensive external-input analyses, independent scientific review and external source-material rights assessment |
| Manuscript | English research draft v0.3, six-page article and ten-page supplement, editable sources and figure metadata | Independent scientific assessment, definitive author/affiliation details and submission decision |

## Proposed reuse of existing material

The retained posterior draws can be used to calculate the distribution of trend-adjusted contrasts for the existing mass models without repeating MCMC. The archived results also allow a structured comparison of direction, age, parent weighting and other scenario variations. These are proposed analyses, not additional completed experiments.

Any further source-intensive calculation should answer a specific scientific question. Comparisons of the reconstructed contrast with direction-matched local forces and checks of tracer density and dispersion gradients are possible extensions. Their source coverage, physical definitions and acceptance rules need to be specified before execution.

## Evidence history and access

The original scientific evidence was consolidated through [PR #421](https://github.com/E-AI-MODEL/website/pull/421) at commit efc1a66ecb525714018ab1e21262d0d93c7b56d0. Its [website CI](https://github.com/E-AI-MODEL/website/actions/runs/46699418727) passed all 30 jobs. The automated review of that consolidation was unavailable because of a usage limit. This technical result is separate from scientific review.

The [WP7 frozen inventory and replay](wp7/RESULTS.md) precede the trend and spatial follow-up. It covers 1,227 original files, verifies 1,141 historical checksum records without discrepancy and reports nine bounded offline checks. The review packages are candidates for external distribution; permissions for excluded third-party tables are not established.

The [manuscript directory](manuscript/README.md) contains the v0.3 package. The original plan, evidence register, work-package files, run records and all numerical results are retained. The [previous detailed status synthesis](https://github.com/E-AI-MODEL/website/blob/3848f11e5df36b38640c19b53db2f7f671e4f00c/docs/research/astronomy-validation/CURRENT-STATUS.md) is available at its exact archived revision, including the earlier tables, counts and execution notes.

No new physical model has been selected, no new calculation is claimed by this documentation update, and the public website model is unchanged.
