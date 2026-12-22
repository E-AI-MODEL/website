# Galactic Dynamics Research Archive

Origin, contents and potential applications

## Background

This research grew out of the development of the EAI Science Observatory, a website designed to provide interactive scientific visualisations that represent physical reality as faithfully as possible, using established mathematical models and available observational data.

During the development of the Milky Way observatory, I noticed a discrepancy. Although the numerical calculations agreed closely with established astronomical software, the resulting rotation curve differed from published observational measurements.

This raised a question that could not be answered by checking the calculations alone. Were the differences caused by the implementation, the physical assumptions of the model, the way observational measurements were reconstructed, or a combination of these factors?

What started as the scientific validation of an interactive website gradually developed into a broader investigation of Galactic mass models, stellar dynamics, observational reconstruction and statistical inference.

The original website and astronomical observatories:

- [EAI Model](https://eaimodel.nl/)
- [Milky Way Observatory](https://eaimodel.nl/tools/science-observatory/labs/melkweg/)
- [Leo Observatory](https://eaimodel.nl/tools/science-observatory/labs/leeuw/)

The Galactic Dynamics Research Archive originates specifically from the investigation of the Milky Way model. The [original validation documentation](https://github.com/E-AI-MODEL/website/blob/c58c0353e28bd801cffbb5ca562ab31fa2cf3ae0/content/science-observatory/VALIDATION.md) records the distinction between verification of the calculations and comparison with published observations.

## The research collection

The archive brings together analytical models, selected astronomical data, statistical analyses, controlled numerical experiments and derived results from externally produced cosmological simulations. It contains the results and the methods used to obtain them. Individual components can be investigated independently of the current research article.

The following inventory refers to the [documented snapshot of 1 December 2026](https://github.com/E-AI-MODEL/website/tree/c58c0353e28bd801cffbb5ca562ab31fa2cf3ae0/docs/research/astronomy-validation/), before the manuscript package and this description were added.

| Component | Volume | Basis |
|---|---:|---|
| Archived research files | 1,280 | Git tree 366efcbb174650e0df6f8832abc1db1648e2e629; non-truncated recursive listing |
| Stored research material | 330,628,467 bytes (330.6 MB) | Sum of file sizes in that tree, not the compressed repository or external catalogue size |
| Primary retained posterior draws | 128,000 | [WP4c primary results](wp4c/results/index.json) |
| Additional retained MCMC draws | 2,464,000 | [WP4c block, sensitivity and synthetic fits](wp4c/EXTENSION-RESULTS.md) |
| Analysed curves and scenario variants | 611 | [Trend analysis results](review-followup/trend/results.json) |
| Spatial bootstrap attempts | 14,000 | [Spatial results](review-followup/spatial/runner-results/46682345827/summary.json) |
| Numerical reference comparisons | 33,840 | [WP1 verification](wp1/README.md) |
| External simulated galaxies | 4 | [FIRE-2](wp6d/FIRE-REPLICATION-RESULTS.md) and [Auriga Au6](wp6d/AU6-SCIENCE-RESULTS.md) |

The two MCMC counts total 2,592,000 retained draws across the stated primary and additional analyses. These quantities describe different parts of the archive and must not be added together as a sample of independent astronomical observations.

## Contents

| Research area | Available material | Start here |
|---|---|---|
| Analytical Galactic models | Gravitational potentials, mass distributions, rotation curves and vertical gravitational forces | [WP2](wp2/README.md), [model definitions](wp4a/README.md) |
| Numerical verification | Reference calculations, regression tests, deliberately introduced errors and numerical tolerances | [WP1](wp1/README.md) |
| Observational astronomy | Selected tables, source references and derived results from Gaia, Cepheids, VLBI, pulsar timing and vertical-force measurements | [Source register](wp3/registry.json), [data roles](wp3/PARTITION.md) |
| Statistical inference | Posterior samples, parameter correlations, alternative covariance assumptions, predictive comparisons and sensitivity analyses | [Primary results](wp4c/results/), [additional results](wp4c/extension-results/), [reserved prediction tests](wp4d/RESULTS.md) |
| Controlled experiments | Synthetic stellar populations, stationary distribution functions, streaming motions and numerical orbit integrations | [WP6a](wp6a/RESULTS.md), [WP6b](wp6b/RESULTS.md), [WP6c](wp6c/RESULTS.md) |
| Cosmological simulations | Derived results from three FIRE-2 galaxies and the Auriga Au6 system | [FIRE-2](wp6d/FIRE-REPLICATION-RESULTS.md), [Au6](wp6d/AU6-SCIENCE-RESULTS.md) |
| Observational reconstruction | Jeans estimators, distance comparisons, spatial selection, tracer populations and resampling | [Cepheid reconstruction](wp5b/RESULTS.md), [trend analysis](review-followup/trend/), [spatial analysis](review-followup/spatial/) |
| Research reproducibility | Source code, experimental protocols, execution records, version identifiers and integrity checks | [WP7](wp7/RESULTS.md), [original evidence register](EVIDENCE.md) |

Most numerical data are stored in JSON and compressed NumPy NPZ files. The collection also includes CSV tables, compressed JSON, Python and JavaScript analysis scripts, workflow definitions, protocols and logs. It is a versioned file-based research archive, not a single relational database.

## Development of the archive

The investigation began with a numerical comparison of the original website implementation against independently implemented reference calculations. This established whether the mathematical expressions were evaluated correctly within the tested parameter ranges.

The next stage examined the physical assumptions behind those expressions. Five analytical mass-model configurations were subsequently compared using rotation-curve measurements, vertical gravitational forces and reserved observational datasets.

The observational investigation included a candidate reconstruction of the classical Cepheid rotation curve published by [Feng et al. (2026)](https://doi.org/10.1093/mnras/stag011). The reconstruction retained 899 stars, compared with the 903 reported in the original publication, and achieved an RMS difference of approximately 0.63 km/s across ten supported comparison radii.

Controlled experiments were then developed to investigate how stellar dynamics, tracer selection and reconstruction assumptions could affect an inferred rotation curve. The experiments included deliberately specified kinematics, integrated trajectories and stationary distributions in known potentials.

The investigation was extended to existing cosmological simulations. This involved processing 640,306,812 simulation particles from FIRE-2 and scanning 804,707,820 synthetic catalogue rows from Auriga Au6. The original simulations were produced by external research groups. The full source archives are not mirrored here. The collection retains derived research results, processing methods, source references and verification records; some temporary selected-row checkpoints are not retained.

Successful results, failed runs, unsupported comparisons and findings that contradicted earlier expectations are preserved. AI-assisted programming, analysis and documentation were used extensively throughout the project under human direction.

## Potential applications

The research collection may be relevant to several fields of astronomical and computational research.

**Galactic dynamics**

Researchers can examine relationships between stellar kinematics, reconstructed rotation curves and gravitational-force references. The stored results allow comparisons across tracer ages, spatial selections, reconstruction assumptions and model configurations. The source experiments and their limitations are documented in the [findings index](FINDINGS.md).

**Galactic mass modelling**

The analytical reference calculations and retained posterior samples provide material for investigating parameter identifiability, model degeneracy and the relationship between radial and vertical gravitational forces.

**Statistical and computational research**

The archive contains alternative covariance models, synthetic recovery experiments, numerical convergence studies and predictive comparisons. These provide examples of how statistical assumptions affect physical interpretation, including cases where successful numerical convergence does not guarantee accurate parameter recovery.

**Astronomical software development**

The numerical reference cases, validation scripts and controlled experiments provide test material for implementations of gravitational potentials, coordinate transformations and stellar-kinematic reconstruction methods. The documented processing of large external catalogues may also be useful when developing astronomical research software. For example, the Au6 production scan used range reads of the external archive instead of downloading the complete archive; the [source processing report](wp6d/AU6-SCIENCE-RESULTS.md) describes the actual transfer and its verification limits.

**Higher education and research training**

The collection provides worked research material for students investigating numerical physics, Galactic dynamics, statistical modelling and scientific reproducibility. Individual archived experiments can be examined, reproduced where the inputs are available, or extended without repeating the entire investigation.

These are proposed applications supported by the available contents, not evidence that external researchers have already adopted the collection.

## Further analysis using existing material

A substantial part of the archive remains available for questions beyond those addressed in the current manuscript.

The retained posterior samples allow additional physical quantities and parameter relationships to be examined without repeating the original MCMC calculations. For example, the complete posterior distributions of local rotation-curve contrasts could be compared with the reported Cepheid contrast, rather than comparing posterior mean curves alone.

The existing simulation comparisons also provide material for studying tracer age, viewing geometry, spatial selection and differences between inferred rotation curves and gravitational-force references. A matched comparison with the local force in each direction, or an exact observational mock of the Cepheid selection, would require additional source data or calculations.

The collection therefore provides a starting point for further investigations. Its usefulness is not determined solely by the conclusions or novelty of one article.

## Access, citation and reproducibility

The research collection is maintained in a version-controlled GitHub repository.

- [Galactic Dynamics Research Archive](https://github.com/E-AI-MODEL/website/tree/main/docs/research/astronomy-validation/)
- [Consolidated scientific evidence, commit efc1a66](https://github.com/E-AI-MODEL/website/tree/efc1a66ecb525714018ab1e21262d0d93c7b56d0/docs/research/astronomy-validation/)
- [Documented inventory snapshot, commit c58c035](https://github.com/E-AI-MODEL/website/tree/c58c0353e28bd801cffbb5ca562ab31fa2cf3ae0/docs/research/astronomy-validation/)
- [Manuscript and supplementary material](manuscript/README.md)

To inspect a particular experiment, start with the corresponding results document above, then follow its links to the protocol, inputs, numerical outputs and execution record. The original result files specify units, model conventions and selection rules. The recorded reproduction steps use the documented software environments and versioned inputs. The [WP7 report](wp7/RESULTS.md) describes nine completed offline checks and identifies the external inputs needed for those checks. It is not a full rerun of every expensive calculation.

When referring to the collection, cite the archive title, the exact Git commit and relevant file paths; cite the original research publications and source releases for material derived from them. The article has its own citation metadata. No separate archive DOI has yet been assigned.

Independent scientific assessment and verification of third-party redistribution rights remain separate tasks. Some externally sourced tables and fixtures are present in the repository; public access alone does not grant permission to redistribute them. The WP7 candidate packages exclude six source copies pending rights verification. Users should consult the relevant original terms before redistributing source materials.

The collection originated from a practical question about the accuracy of a scientific visualisation. It has since become a research resource that can be examined, challenged and extended independently of the website or any individual manuscript.
