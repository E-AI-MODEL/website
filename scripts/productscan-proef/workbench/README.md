# Productscan-ketenproef

Eén run controleert de proefcatalogus, verwerkt de metingen van beide browserroutes, vergelijkt hun meetopzet en laat de bestaande EAIwork-regels een voorgenomen vrijgave toetsen. De overdracht zit in één rapport: iedere stap vermeldt de hashes van de invoerstappen, het resultaat en waarom de stap stopt. De GitHub-proef is alleen voor concept-PR #450 en heeft geen schrijfrechten naar de repo.

De bronstap draait de echte bestaande tests maar keurt geen bron goed. De vergelijking ontvangt beperkte gegevens van synthetische desktopmetingen, geen foto, transcriptie of modelantwoord. De ruwe bestandshashes zijn verwijzingen voor een latere controle, geen verificatie van teruggelezen ruwe bestanden. Het zijn verschillende meetopzetten, dus ze wijzen geen winnaar aan. De bestaande EAIwork-packregels moeten vrijgave weigeren. Een geslaagde ketenproef betekent dat die blokkade aantoonbaar werkt, niet dat Productscan goedgekeurd is.

Dit draait de EAIwork-regels op een GitHub-runner; het start geen EAIwork-productieworker. Een gelijkwaardige beeldmeting, onafhankelijke broncontrole en verificatie op echte telefoons blijven nodig. Geen productie- of publicatieactie zit in deze proef.

De hosted OCR-route meet veertig synthetische etiketbeelden opnieuw met Nederlandse Tesseract en mMARCO in desktop-Chromium. Alleen aantallen, versies en een uitvoerhash volgen naar het ketenrapport. Als de nieuwe meting faalt, houdt de keten dat zichtbaar en wijkt ze niet uit naar oud OCR-bewijs. De beeldroute blijft een eerdere proef; de verschillende meetopzetten blokkeren nog steeds de vergelijking voor vrijgave.
