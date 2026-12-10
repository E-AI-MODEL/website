# EAI Lescheck (archief)

Lescheck is niet meer beschikbaar op eaimodel.nl. De oude URL verwijst door naar de hulpmiddelen. De laatste actieve versie staat in [deze commit](https://github.com/E-AI-MODEL/website/tree/50b52ba650fce2a5d7f2c99b0634f8172d526253/tools/lescheck); onderstaande notities beschrijven die versie.

Een ontwerphulpmiddel voor docenten. Opdracht, leerdoel, fase en beoogde AI-handeling staan naast de bewerkbare uitkomst. Kies een fictief voorbeeld, vul zelf in of vraag expliciet een lokaal voorstel. De taalvoorbeelden gebruiken dezelfde AI-handeling met twee verschillende leerdoelen.

## Invoer, model en structuur

- Geen account, sleutels, opslag van invoer, backend of betaalde API. Handmatig werken, voorbeelden, structuurcontrole en download laden geen browsermodel.
- 'Maak lokaal een voorstel' start één afzonderlijke Web Worker. Die laadt de vastgezette WebLLM-versie 0.2.88 via esm.sh, en het gekozen Qwen 1,5B-model en runtimebestanden via de door WebLLM geregistreerde downloadlocaties. De lesbeschrijving gaat naar de worker, die de gevolgtrekking lokaal met WebGPU uitvoert; er is geen endpoint voor lesinvoer of een automatische cloudroute. De download kan groot zijn. Je kunt het gecontroleerde ontwerp als leesbaar tekstbestand downloaden, naast de afzonderlijke EAI-casusexport. Een geschikte WebGPU-adapter is vereist. Zonder shader-f16 laadt de worker de q4f32-uitvoering; die vraagt meer geheugen. Bij een fout of gebrek aan ondersteuning blijft het formulier bruikbaar.
- Modeltekst wordt als begrensde tekst in het formulier gezet. De worker krijgt geen gereedschappen en beslist niet of de didactiek klopt. Een nieuwe invoer maakt eerdere beoordeling en resultaten ongeldig.
- De pagina controleert de structuur met het volledige gepinde casusschema. Ze doet geen volledige conformiteitsbeoordeling en beoordeelt geen leerlingen. De export gebruikt 'claim_type: none' en legt geplande demonstratie en AI-inzet uitsluitend vast als ontwerpnotities in een expliciete uitbreiding. Geen verzonnen observaties of leerlingbewijs.
- Verdere CP-01-controle: gebruik EAI Standard op commit `c5bdfa7e3700bbb1b72bb458cfc7379a83b6b794`. Installeer `scripts/requirements.txt` uit die repo en draai `python implementations/reference-validator/eai_validator.py PAD-NAAR-CASUS.json --profile CP-01 --summary --require-full-review`. Een eventuele vereiste menselijke review blijft afzonderlijk; groen is geen didactisch oordeel.

## Website en build

De sitegenerator bewaart de HTML op `/tools/lescheck/` en neemt de bijbehorende assets op. Na een eventuele goedgekeurde merge kan de pagina worden geopend vanuit de Nederlandstalige en Engelstalige gereedschappenpagina. Deze wijziging regelt geen publicatietoestemming.

Het browsercasusschema is gegenereerd uit de oorspronkelijke [EAI Standard-schema's (Apache 2.0)](https://github.com/E-AI-MODEL/EAI-standard/tree/c5bdfa7e3700bbb1b72bb458cfc7379a83b6b794/schemas). Licenties en copyrightmeldingen staan bij de browserbestanden. Herbouw vanuit de website-repo:

```sh
npm ci --prefix scripts/lescheck --ignore-scripts
npm --prefix scripts/lescheck run build -- /pad/naar/eai-standard-checkout
node --test tests/test_lescheck.mjs
```

De gegenereerde module heeft geen browsernetwerktoegang nodig. Een nieuwe standaardversie vereist een bewuste wijziging van de pin en nieuwe export- en regressiecontroles.
