# Productscan-ketenproef

Eén run controleert de proefcatalogus, leest de twee geregistreerde browsermetingen, vergelijkt hun meetopzet en laat de bestaande EAIwork-regels een voorgenomen vrijgave toetsen. De overdracht zit in één rapport: iedere stap vermeldt de hashes van de invoerstappen, het resultaat en waarom de stap stopt. De GitHub-proef is alleen voor concept-PR #450 en heeft geen schrijfrechten naar de repo.

De bronstap draait de echte bestaande tests maar keurt geen bron goed. De modelstappen lezen beperkte gegevens van eerdere synthetische desktopmetingen, geen foto, transcriptie of modelantwoord. De ruwe bestandshashes zijn verwijzingen voor een latere controle, geen verificatie van teruggelezen ruwe bestanden. Het zijn verschillende meetopzetten, dus ze wijzen geen winnaar aan. De bestaande EAIwork-packregels moeten vrijgave weigeren. Een geslaagde ketenproef betekent dat die blokkade aantoonbaar werkt, niet dat Productscan goedgekeurd is.

Dit draait de EAIwork-regels op een GitHub-runner; het start geen EAIwork-productieworker of nieuw model. Een automatisch gemeten, vergelijkbare modelrun, onafhankelijke broncontrole en verificatie op echte telefoons blijven nodig. Geen productie- of publicatieactie zit in deze proef.
