# WP5a third acquisition results and focused repair

Run [46388831648](https://github.com/E-AI-MODEL/website/actions/runs/46388831648) completed; its scientific status remained source_access_blocked. Original result tree 265fda24e0a447d6cbf372103f9a15fc20bf3d54 preserved unchanged in async-results/.

The publisher MRT returned HTTP 200, 759250 bytes, SHA-256 fd5c9e3b4b5acabe88e6b89ddb652ac9eac4c9b8c414299f1eebaeeffeb03c92. Inspection of the publisher's text via Firecrawl found all 3424 rows and four Q fields containing "9999.   ". The byte-description explicitly defines 9999 as missing quality. The previous parser incorrectly rejected decimals with a trailing decimal point. Accept the documented numeric representation, count the sentinel and retain all rows and the fixed matching policy. Add a synthetic regression fixture. No selection on Q.

ESA submission failed before the UWS job URL was recorded because the response exceeded 1 MB; the exact server-side cause is not established. The new acquisition code captures the standard UWS creation redirect rather than automatically following it, validates origin and job path, and adds the AIP async endpoint. ARI remained QUEUED and the job was aborted; the NOIRLab probe returned HTTP 502. AIP's 15021-row parent was retrieved again. Do not infer a complete Gaia join from the green technical run.

Frozen source reconstruction and 20 scenarios unchanged. No raw data archived, no model fit, no merge. The new code must pass the next isolated run.
