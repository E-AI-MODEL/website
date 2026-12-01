# WP7: research-only candidate and executed offline replay

Source commit e1571938e8e8191457eab63a0508a020c53f25b4; frozen research tree e74845beeca4f35b8835eb5ee36d5fc4e1c37866. Executed [run 46641124923](https://github.com/E-AI-MODEL/website/actions/runs/46641124923) passed all steps. Runner result commit 881e532d0badf2165754aecfa6daba4f4e1048b2, exact evidence tree 0526b5b06238b76c0050a883a4c5343abf0cc580. The package builder verified all 1,227 original Git blobs (319,805,703 bytes) and 1,141 historical checksum records in 69 manifests, with zero discrepancies. Both generated archives were extracted and verified against their complete inventories.

| Artifact | Original dossier files | ZIP bytes | ZIP SHA-256 |
|---|---:|---:|---|
| Reviewer candidate | 1175 | 272264211 | c47b9e5660a3db83a88a415fa31e7796162ed884a36946866ecbfa28b88c5011 |
| Author context | 46 | 193748 | 9f63eabd923a441c735b52c317352ed0a468fba93e40115a9e8c5b36c69844a9 |

Artifacts (30-day retention requested by workflow): [review candidate](https://github.com/E-AI-MODEL/website/actions/runs/46641124923/artifacts/15485287262), [author context](https://github.com/E-AI-MODEL/website/actions/runs/46641124923/artifacts/15485467308), [build and replay evidence](https://github.com/E-AI-MODEL/website/actions/runs/46641124923/artifacts/15485072575). Six original table/fixture copies are referenced, not bundled; the executed private scratch replay restored them from the frozen source snapshot. No original full external catalogue or temporary Au6 selected-row checkpoints in the packages. The standalone package can be rebuilt from the pinned source using the supplied builder. The rights review for external distribution is still open; the candidates have not been independently reviewed or distributed to an external reviewer.

## Actual re-execution

From an extracted and hydrated scratch directory without repository history, Python 3.13.5 / Node 22.16.0 and Python 3.12.10:

| Check | Result |
|---|---|
| WP1 original functions and mutation diagnostics | 33,840 original comparisons passed; both results.json and original-results.json byte-identical to archive; all recorded mutation counts and exploratory period counts equal |
| WP4a frozen input and protocol | Passed |
| WP4a negative controls | Passed, nine controls rejected |
| WP4b numerical physics | Passed original assertions |
| WP5a reconstruction fixtures | Passed; no real Gaia catalogue reread |
| WP6a controlled mocks | 15 scenarios; 60 contrast comparisons agree within 1e-8 km/s |
| WP6c stationary DF and WP6b archive audit | 39 contrast comparisons agree within 1e-8 km/s; 150 archived WP6b contrasts audited |
| WP6d checkpoint fixtures | 11 fixtures; exact JSON equality |
| WP6d parent-weighting fixtures | Four fixtures passed; no reread of temporary full Au6 checkpoints |

Full reports, logs and rerun outputs are preserved under [run-results/](run-results/). No fresh MCMC, full external observational-data rerun, independent observational measurement, or external scientific review was executed. Earlier expensive runs retain their own evidence. The nine checks verify this explicitly bounded replay scope, not every research calculation or physical interpretation.

## Status

Candidate package and bounded offline self-reproduction completed. The neutral brief [review-questions.md](review-questions.md) is available separately from the author synthesis. The frozen review package necessarily retains some methods that discuss preceding experiments; it is not a fully blinded experiment. Independent review, response to material objections and the decisions on physical model changes and publication remain open. No merge or deployment performed.
