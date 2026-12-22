# Toestemming voor een lokaal model

De rankingproef scheidt twee handelingen. **Gebruik AI** leest alleen een al aanwezige modelversie op dit toestel. **Download model** start na een tweede, expliciete keuze de eerste download als de cache leeg is. Na verlies van cache of mislukte download doet de proef geen automatische herpoging. Uitzetten breekt een lopende laadactie af en maakt eerdere resultaten ongeldig.

`node --test model-consent.test.mjs`: 6 controles. `node model-consent-browser-probe.mjs`: in desktop-Chromium telde de lokale server nul bestandsoverdrachten voor de downloadkeuze, één daarna, opnieuw nul bij terugkeer met cache en opnieuw nul na cacheverlies zolang de gebruiker niet weer downloadt. Dit gebruikt echte CacheStorage en een onschadelijk synthetisch bestand, geen taalmodel.

De adapter voor een gekozen model moet zelf afdwingen dat de cachecontrole geen netwerk gebruikt, dat alleen vastgelegde modelbestanden worden opgehaald en dat een onvolledige download niet als model geldt. De productpagina is niet aangesloten op deze proef. Werkelijke downloadduur, quotagedrag, netwerk, inferentie en toestemming moeten nog met het echte model en op echte telefoons worden getest.
