# Kan Gemma een letterlijke aanwijzing uit een etiket halen?

In plaats van vragen te rangschikken vraagt deze proef aan Gemma om één categorie en de exacte etiketregel terug te geven. Bij nul of meerdere aanwijzingen is de gevraagde uitvoer `GEEN`. De parser accepteert alleen vier vaste categorieën met een letterlijk en uniek terug te vinden regel. Hij controleert geen betekenis. De twaalf fictieve teksten waren vóór de run vastgelegd; vier bevatten een parafrase of opzettelijk vervormd drukwerk. Er zijn geen foto's of antwoorden gebruikt.

| Uitkomst | Aantal |
|---|---:|
| Regels kiezen precies de verwachte categorie en regel, of onthouden zich terecht | 8/12 |
| Gemma geeft exact de verwachte uitvoer | 1/12 |
| Door de parser geaccepteerd maar inhoudelijk onjuist | 2 |
| Uitvoer door de parser geweigerd | 9 |
| Juiste aanvulling bij parafrase of vervormde tekst | 0/4 |

Bij een spaarregel met 12 punten koos Gemma ten onrechte de inhoudsvraag. Een letterlijke bronregel alleen voorkomt die fout niet. Bij een etiket met twee aanwijzingen koos het toch één vraag. In een ander geval verzon het een inhoudsmaat; die uitvoer werd wel door de parser geweigerd. Geen van de vijf neutrale gevallen leverde daadwerkelijk `GEEN` op.

**Browser:** Chromium 158, wllama 4.0.0, WASM op één thread, 512 context, maximaal 40 uitvoertokens. De [gepinde Q4_K_M-export](https://huggingface.co/bartowski/google_gemma-3-1b-it-GGUF/tree/116f76234503685a98f572982177b11d44ec8ff1) is 806.058.496 bytes en valt onder de [Gemma-voorwaarden](https://ai.google.dev/gemma/terms). De eerste proef met het tijdelijke browserprofiel strandde in OPFS op onvoldoende ruimte. De tweede met een testprofiel op een grotere schijf startte na één bewuste download, in 3,5 s op loopback; genereren duurde 11–19 s per geval. Vóór de knop nul modelbestanden, daarna één GET en één HEAD, geen onverwachte verzoeken. Geen warme heropening, geen toestelmeting en geen hostingtoelating.

**Besluit:** deze kandidaat niet inzetten. Strakke uitvoervorm verkleint het risico op verzonnen tekst, maar vangt een verkeerde vraag bij een geldig citaat niet af. Geen productwijziging of publicatie.

Reproductie: `node --test evidence-case.test.mjs`, daarna `node evidence-browser-probe.mjs MODEL_GGUF RUIME_TESTMAP` met wllama 4.0.0, Playwright 1.58.2 en Chromium 158. De test maakt een eigen browserprofiel aan en verwijdert dat na afloop; zet het alleen op een daarvoor bestemde schijf. Etiketgevallen en prompt waren vóór uitvoering vastgelegd onder SHA-256 `868885922f668427280b3b3f6ffb1bda3b4721c02304048a06728e84ac75dc83`.
