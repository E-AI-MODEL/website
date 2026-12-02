# Version 0.3 verification

- Main article: 6 pages; supplement: 10 pages. Both documents rendered and visually inspected. All 4 main figures and 3 supplement figures are present. No overfull box or unresolved citation/cross-reference warnings in final builds. Standard TeX font-size substitutions are reported.
- Original 11 aggregate CSV files match version 0.2 byte for byte. All eleven vector figures regenerated; the added observational/model contrast figure uses the existing trend CSV.
- The 47 numeric values for the two principal contrast figures were checked against the pinned archive trend-results blob `e3a2e33f6771caa54a5ad39ed6c6a1160cc02b6f`. Maximum absolute transcription rounding difference: 4.5207393384316674e-11 km/s.
- Independent arithmetic checks from the plotted mean-radius curves, primary sample counts, raw and detrended contrasts, and spatial-support accounting passed. See the executable `qa_checks.py`.
- Bibliographies, methods and conclusions remain those of v0.2. The exact numerical tables previously in the main manuscript and the full four-system matched curves are retained in the supplement. No expensive research pipeline rerun; no independent scientific review or confirmed redistribution clearance.
