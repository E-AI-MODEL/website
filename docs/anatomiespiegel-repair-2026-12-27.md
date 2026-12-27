# Anatomiespiegel: reparaties en controle

Opdracht: beeldvulling, halve weergave, handdetectie en orgaankeuze herstellen, met de overige fouten uit de review. Uitvoering op een aparte branch en PR. Merge en productiepublicatie vallen buiten deze opdracht.

## Gedrag na deze wijziging

- Video wordt als bron gebruikt voor een schermvullend cameracanvas. Camera en herkenningspunten gebruiken dezelfde cover-berekening. De native videolaag bepaalt de zichtbare rechthoek niet meer.
- Links/rechts en boven/onder gelden voor de complete overlay en de namen. Zelfiecamera en achtercamera behouden dezelfde betekenis van links en rechts op het scherm.
- Organen heeft afzonderlijke keuzes voor hart, longen, spijsvertering en nieren/blaas. Alle toont het overzicht met een eigen longendoorzichtigheid. De algemene knop Alles toont alle orgaangroepen.
- Handen moeten geldige verhoudingen en meerdere opeenvolgende waarnemingen hebben. Een betrouwbare arm geeft aanvullende plaatsinformatie. Een losse hand vereist geen zichtbare schouder. Ook een langzame herkenner moet bevestigingen kunnen verzamelen.
- Twee polsen kunnen niet meer dezelfde hand krijgen. Een onduidelijke koppeling wordt afgewezen.
- Romp, ledematen, hoofd en handen delen een relatieve dieptebuffer. De code wist die niet meer tussen de verschillende scènes. Doorzichtige longen schrijven hun diepte niet weg.
- Camerazichtbaarheid werkt over het hele beeld. Stop en Pauze wissen het cameracanvas. Pauze wist ook de eerdere beeld- en wereldpunten van het lichaamsfilter.
- Ontbrekende modellen krijgen een laadfout en een herhaalactie. Een blijvende downloadfout veroorzaakt geen oneindige automatische herhaalcyclus.
- De publicatiechecker accepteert alleen de vier exact bekende zoekmetadata-tags naast de bestaande beperkte beaconcontrole. Andere wijzigingen blijven fouten.

## Geautomatiseerde controle

De bestaande tests voor registratie, 3.600 synthetische bewegingsframes, referentiegeometrie, menubediening, atlasoverdracht en cameracyclus blijven staan.

Toegevoegd:

- `test-mirror-regressions.mjs`: beide camera-oriëntaties, hele-beeldmaskers, orgaangroepen, ongeldige handvormen, bevestiging bij snelle én langzame verwerking en eenduidige handtoewijzing.
- `test-body-state.mjs`: werkelijke lichaamsmodule en Three.js-rekenwerk met een kleine vervangende meshloader. Controleert zichtbaarheid en doorzichtigheid van organen, behoud van de modelpose, laadfout en expliciet herhalen. Geen proef met echte anatomie of Draco-decodering.
- `test_anatomiespiegel_live_receipt.py`: bekende metadata wordt geaccepteerd; gewijzigde waarden, dubbele of extra tags en scripts worden afgewezen.
- `test_anatomiespiegel_regressions_browser.mjs`: de werkelijke shaders en dieptebuffer met pixelmetingen; bediening van halve weergave en orgaankeuze; zichtbare camerapixels in alle vier hoeken op drie schermmaten; algemene camera-opacity; wisselen naar achtercamera; wissen van pixels bij Stop; echte modelinferentie op twee beperkte negatieve foto-uitsneden zonder handen.

De standalone previewworkflow draait de nieuwe controles in Chromium en WebKit. De publicatietest neemt de nieuwe modulebestanden en toestandstests mee.

## Nog op echte toestellen controleren

Een browserproef met een opgenomen foto of gegenereerde videostream is geen fysieke cameraproef. Controleer vóór productie de oorspronkelijke fout op een iPhone: draaien, Safari-balken in- en uitklappen, beide camera's, dichtbij en verder weg. Controleer ook een iPad en een Android-toestel.

Probeer handdetectie op gezicht, knie, voet en kleding, naast echte handen met gebogen of deels bedekte vingers. De negatieve tests vormen een klein voorbeeldbestand en sluiten andere foutdetecties niet uit.

Controleer de onderlinge diepte bij een hand voor het gezicht, gekruiste armen en een arm achter de romp. De schatting blijft afhankelijk van herkenningspunten; zij is geen gemeten fysieke diepte of individuele anatomie.
