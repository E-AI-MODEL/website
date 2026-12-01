# Local structure in the Galactic rotation curve — revised manuscript v0.3

Research draft dated 1 December 2026. The English manuscript and technical supplement use the MNRAS LaTeX class; neither has been submitted or independently peer reviewed. Author attribution, affiliation, final bibliographic and facility acknowledgement checks, and third-party redistribution rights require confirmation.

## Evidence and scope

Research archive: https://github.com/E-AI-MODEL/website/tree/efc1a66ecb525714018ab1e21262d0d93c7b56d0/docs/research/astronomy-validation

Version 0.3 puts the observation/model contrast and the simulation reconstruction-minus-force contrast directly in the main article. The exact numerical tables and the full four-system matched curves are retained in the supplement. No data, method, or scientific conclusion has changed from v0.2. The research overview is pinned to commit c58c0353e28bd801cffbb5ca562ab31fa2cf3ae0. The earlier WP0–WP7 calculations, assumptions, provenance, unsuccessful runs and replay limitations remain documented in the technical supplement. The earlier WP7 reviewer package refers to its own earlier frozen snapshot and has not been rebuilt. This revision does not rerun the expensive research pipeline or establish priority or independent scientific approval.

## Build

Use a TeX installation with `mnras.cls`, `newtx`, `natbib`, `amsmath`, `graphicx`, `booktabs`, `array`, `hyperref`, `url`, `placeins` and `microtype`. In the extracted directory:

```sh
for name in manuscript supplement; do
  pdflatex -interaction=nonstopmode -halt-on-error "$name.tex"
  pdflatex -interaction=nonstopmode -halt-on-error "$name.tex"
  pdflatex -interaction=nonstopmode -halt-on-error "$name.tex"
done
```

The included bibliographies `references_main.tex` and `references_supplement.tex` contain each document's cited entries, derived from `references.tex`. The full editable bibliography is also supplied as `references.bib`. Update the included bibliographies when changing citations.

Eleven vector figure PDFs and eleven small aggregate CSVs are included, including figures retained for optional use from the previous draft. Run `python figures.py` with NumPy and Matplotlib to regenerate them. Run `python qa_checks.py` to check the plot inputs, primary counts, reconstructed contrasts, detrended contrasts and bootstrap support transcription. These checks passed for this revision. All 47 values in the two contrast-figure CSVs were compared against the pinned trend-results Git blob; the maximum absolute difference was 4.521e-11 km/s (transcription rounding). They do not reproduce the original stellar or simulation data pipelines. See `data/README.md` for source mappings.

No original Gaia, FIRE or AuriGaia catalogue rows or third-party source tables are newly bundled here. Public availability of the repository is not redistribution clearance.

## Version and citation

`metadata.json` records the release, exact evidence and overview identities, build environment and the distinction between completed checks and independent scientific review. `CITATION.cff` supplies draft citation metadata without an invented DOI or confirmed affiliation. `FIGURE-SOURCES.json` maps every figure to the aggregate inputs and archived evidence. `SHA256SUMS` covers the shipped payload (excluding itself). Check it from this directory with `sha256sum -c SHA256SUMS`. The build script provides a fixed timestamp for repeatable compilation in the recorded software environment; rebuilding with a different TeX or plotting stack may produce different PDF bytes. Do not equate a matching file checksum with scientific approval.
