# Werkcontract Productscan · 1.0

## Opdracht
Een telefoonfoto van één product leidt tot passende tikvragen en antwoorden uit een controleerbare bron. Schapcheck #450 is uitsluitend bewijs voor de OCR-proef. Geen gebruikersaccount, betaalde API, uploads of kliktellingen in versie één. Foto, OCR en eventuele modelinvoer blijven in de browser.

## Bevoegdheid
- **Hans:** bepaalt scope, bronbeleid, eventueel meten van gebruik en geeft Dot beslisbevoegdheid voor livegang binnen Productscan.
- **Dot:** is regievoerder en enige uitvoerder van merge en publicatie binnen de afgesproken productscope, na groene inhoudelijke, mobiele en privacycontroles. Verdeelt werk, bewaakt toegang en kosten, controleert bewijs en draait zelf de vrijgavecontroles. Bij een betwiste veiligheidsfout blijft de vrijgave dicht tot Hans het geschil heeft beoordeeld en de aanvaarde controles slagen.
- **Claude, Codex Work of ChatGPT:** worden per klus gekozen voor advies, uitvoering of onafhankelijke review. Deze eerste Claude-ronde was uitsluitend advies. Uitvoering geeft alleen toegang tot de toegewezen branch en bestanden, voor de duur van de opdracht. Geen rechten op main, merge, deploy, geheimen, budget, verdere delegatie of wijziging van workerrechten. Branchbegrenzing is een vereiste; als de omgeving dat niet kan afdwingen, levert de uitvoerder alleen een patch terug.
- **Workers:** voeren één opdracht uit met vastgelegde invoer, bronbereik en uitvoer. Een bronworker haalt toegestane openbare bronnen op en levert een kandidaatbundel; geen verwerking van foto's of OCR van gebruikers, geen eigen publicatierecht. Connectors en budget worden niet stilzwijgend uitgebreid.

## Opdracht en retour
Dot legt per taak doel, basiscommit, branch, bestanden, rechten, kostenlimiet, tests en stopvoorwaarde vast. Uitvoerder levert branch/commit of patch, gewijzigde bestanden, uitgevoerde tests met uitslagen, niet-geteste delen en risico's terug. Dot vergelijkt waar nuttig met een tweede aanpak. Een reproduceerbaar veiligheidsgeval bevat verwachte en werkelijke uitkomst en wordt een vaste test vóór vrijgave. Geen automatische merge of publicatie.

## Technische grens
- Browserrouter bepaalt route op geverifieerde identificatie; het kleine taalmodel mag alleen toegestane vraag-ID's rangschikken. Vaste veiligheidsvragen blijven staan en geen model schrijft antwoordtekst.
- Gewone producten: informatie van etiket of fabrikant. Wastabletten krijgen o.a. vragen over bont, temperatuur en hoeveelheid. Veiligheidsvragen blijven zichtbaar waar relevant.
- Geneesmiddelen: geïsoleerde route, geen kliktellingen, geen persoonlijk advies. De officiële bijsluiter moet overeenkomen met exact product, sterkte en vorm. OCR alleen is onvoldoende; bij twijfel stopt de productinhoudelijke route. Een bronantwoord is herkenbaar als opgehaalde informatie.
- Bronbundel bevat product/variant, toegestane vraag-ID's met sectieverwijzingen, herkomst, datum, versie/hash en beoordelingsstatus. Alleen gecontroleerde bundels kunnen vrijkomen. Firecrawl is een mogelijke bronophaler, geen ongetoetste antwoordbron.
- Vrijgave vereist minimaal: afgedekte sterkte levert geen medicijnantwoord; netwerkcontrole toont geen beeld/OCR/klikdata; ongeldige modeluitvoer verandert route noch veiligheidsvragen. Werkbaarheid op echte telefoons en aantoonbare lokale modelmeerwaarde zijn nog niet getest.
