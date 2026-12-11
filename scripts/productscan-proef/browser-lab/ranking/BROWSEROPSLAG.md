# Herstel als de browser het model niet kan opslaan

Bij een eerdere modelproef gaf Chromium zowel een quotafout als een algemene CacheStorage-fout. De toestemmingslaag maakt die nu apart herkenbaar: `opslag-vol` bij een quotafout en `opslag-niet-beschikbaar` bij andere opslagfouten. Een verkeerd bestand of een model dat niet kan starten blijft `mislukt`. Dit verschil helpt de website later de juiste uitleg te tonen, zonder een netwerkmodel als alternatief te gebruiken.

Zonder werkend model worden er geen modelvragen gekozen. Alleen de aparte downloadknop mag het opnieuw proberen; opnieuw op ‘gebruik model’ drukken haalt niets op. De adapter laat eerder geverifieerde bestanden en caches van andere onderdelen staan. Herstel vraagt alleen het ontbrekende bestand opnieuw op. Dit zet geen zware kandidaat terug op de shortlist.

**Getest:** drie Node-tests en een Chromium-proef met een echte modelruntime, echte browsercache en één nagebootste quotafout bij het opslaan van de gewichten. Na de fout kwamen geen extra verzoeken zonder een tweede klik. De tokenizer en de onafhankelijke cache bleven behouden. Na herstel werkte de rangschikking opnieuw. De bestaande tests voor cachehergebruik, cacheverlies en een beschadigd bestand draaien met dezelfde proef mee.

Dit model blijft een labproef. Nog geen gemeten limiet op iPhone of Android en geen gebruikersscherm gepubliceerd. Voorgestelde korte melding bij echte uitrol: ‘Je browser heeft niet genoeg ruimte voor het model. Maak ruimte vrij en probeer opnieuw.’ Als de oorzaak onbekend is, niet als schijfruimtetekort presenteren.

Reproductie: `node --test cache-status.test.mjs` en `node mmarco-consent-browser-probe.mjs MODEL_DIR`.
