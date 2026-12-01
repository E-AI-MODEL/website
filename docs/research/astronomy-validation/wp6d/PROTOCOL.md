# WP6d — external cosmological simulation acquisition and schema gate

Frozen before new source access. WP6c results preserved. Goal: locate an actual stellar phase-space dataset and independently supplied force reference for the same galaxy, epoch and coordinate system, before applying the frozen WP5a estimator. An HTTP success, directory listing or single HDF5 shard is not scientific completion.

## Candidate sources fixed without viewing rotation contrasts

Auriga: all six AuriGaia haloes (6,16,21,23,24,27) remain the target. Pilot lowest halo number Au6, Original level 3, HITS family, published fiducial 030-degree orientation, extinction-included mock if available. The publisher offers direct mock downloads and an account-requiring query system. Probe the publisher's documented directory and two original Au6 force-grid URLs; obtain the official C reader only for format/unit inspection, do not execute external code. Grid coverage: coarse polar grid begins at 10 kpc; central fine Cartesian grid has a 21 kpc side. Both are needed for a 6–18 kpc reference, and their overlap must be tested. The paper explicitly cautions that mock positions and velocities need not correspond to bound orbits in the simulation. Parent-particle IDs and the same simulation frame matter.

FIRE-2: use the three original Latte/Ananke targets m12f, m12i and m12m (res7100), z=0, snapshot 600 subject to checking header time/redshift. Pilot ordering lexicographic, not chosen by contrast. Inspect the official Flatiron HTTP listings and potential subdirectories. Probe the first numbered snapshot shard, not a purported complete sample. Prefer raw star particles (PartType4) as the first scientific test; synthetic Ananke catalogues are a distinct later survey-selection test. The potential products and published compact AGAMA models are fitted representations, not automatically exact forces; verify convention, epoch, radial coverage, centring, alignment and representation error. Never use spherical enclosed mass as the disk-plane force reference. Preserve candidate failures and do not silently substitute other haloes.

## Access and schema tests

Use only public documented endpoints, no credentials. Bounded GETs, at most 2 MiB per textual listing, 4 KiB for force grid prefix, and at most 24 MiB/192 HTTP range requests per HDF5 file for metadata inspection. Reject ignored or inconsistent Range responses; do not download multi-GB snapshots. Inspect HDF5 magic, exact Content-Range and total length, Header attributes and PartType4 dataset shape/type/attributes. Read one row of coordinates/velocity and formation scale factor if budget permits, record only shape/finiteness and hash (no raw row values). Capture access status, final URL, ETag/Last-Modified if present, header units and file/shard counts. Use actual file names from directory listings where possible. Record data and licence references, and no raw simulation material in Git.

Two types of result remain distinct: source-access probe completed (including recorded failures) versus verified paired stellar+force dataset ready for scientific use. A green access-probe job means the former only. A complete source-to-force match, all snapshot shards and units, centre/velocity and disk-frame convention, tracer-age and selection definitions, and the same epoch must be proven before any external rotation comparison. No scientific contrast calculation in this acquisition/schema phase. If HTTP access blocks full data, use the public project transfer route or preprocessed products with explicit provenance; never bypass account requirements.

## Source register

- Grand et al. (2018), https://doi.org/10.1093/mnras/sty2403 ; official mock and force grid page https://wwwmpa.mpa-garching.mpg.de/auriga/gaiamock.html ; raw release https://wwwmpa.mpa-garching.mpg.de/auriga/data_new.html .
- Wetzel et al. (2023), https://ui.adsabs.harvard.edu/abs/2023ApJS..265...44W/abstract ; Wetzel et al. (2025), https://arxiv.org/abs/2508.06608 ; FIRE official release https://flathub.flatironinstitute.org/fire ; HTTP listing https://users.flatironinstitute.org/~mgrudic/fire2_public_release/ . FIRE-2 data CC BY 4.0, cite the release, GIZMO, FIRE-2 model and individual simulations as specified.
- FIRE compact potential products: https://web.sas.upenn.edu/dynamics/data/pot_models/ . Ananke mock release: https://fire.northwestern.edu/latte/ .
- Koop et al. (2024), https://doi.org/10.1051/0004-6361/202450911 ; prior independent research, not a replacement for our own calculation.

No public model change or merge.
