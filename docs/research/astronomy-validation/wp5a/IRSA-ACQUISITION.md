# IRSA fallback acquisition

Independent of the previous ESA/AIP/ARI and Data Lab joins. The IRSA Gaia DR3 source catalogue documents all required fields, including source_id (long), RUWE, parallax, proper motions, radial velocity, RV transit count and RV method.

- Schema: https://irsa.ipac.caltech.edu/data/Gaia/dr3/gaia_dr3_source_colDescriptions.html
- TAP and multipart table upload: https://irsa.ipac.caltech.edu/docs/program_interface/TAP.html

Fetch the small Gaia variability parent from the existing verified route and require both frozen membership hashes. Upload exact int64 identifiers from the DCEP subset to IRSA. Eight-ID pilot, then one complete bounded request. Require an exact bijection for all 13,077 identifiers. Never combine incomplete Gaia source results. Preserve transport evidence, hashes, and derived results only; no raw catalogue committed. No changes to reconstruct.py, the 20 fixed scenarios, or the interpretation boundary (candidate reconstruction, not exact Feng reproduction).