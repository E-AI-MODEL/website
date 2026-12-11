# NGBSE afzonderlijk publiceren

Doel: https://eaimodel.nl/ngbse/ op de bestaande Theory7-hosting, zonder extra abonnement, API-sleutel of hostingpakket. De private Python-onderzoeksengine wordt niet naar de webmap gekopieerd. Alleen expliciet voor publicatie bestemde bestanden komen op de publieke distributiebranch `publication/ngbse` van de website-repository. Dit is geen tweede onderzoeksengine.

## Eerste publicatie

De distributiebranch bevat nu één zelfstandige HTML-voorvertoning. De voorbeeldcijfers zijn fictief. De pagina voert geen onderzoek uit, bevat geen toegang tot de private repo, slaat niets op en heeft geen extra runtime nodig. De eerste publicatie dient om de overdracht en de zelfstandige URL te controleren, niet als oplevering van Research Studio.

Na de eenmalige merge van de publicatieroute naar de beschermde hoofdbranch:

- Werk de expliciet openbare bestanden bij op `publication/ngbse`. De hoofdsite wordt daardoor niet opnieuw gebouwd via `validate-main.yml`, want die luistert alleen naar main.
- Start op main de workflow **Publiceer NGBSE afzonderlijk**. Vul de volledige actuele commit-SHA van `publication/ngbse` in. De voorbereiding haalt uitsluitend de toegestane Git-blob op, maakt een SHA-256-manifest en voert de tests uit.
- Beoordeel het artifact en geef als eigenaar toestemming via de bestaande omgeving `theory7-herstel`. De publicatie leest opnieuw de bron, verifieert het pakket en de huidige branchreferenties en controleert het bestaande FTPS-certificaat. Er worden geen workflows of scripts uit de distributiebranch uitgevoerd.
- Alleen `/ngbse/index.html` wordt geüpload. De bestaande productiewachtrij wordt gedeeld met de hoofdsite, zodat de uploads niet concurreren. De hoofdsite sluit `/ngbse/` uit in zowel de generator als de FTPS-mirror. De laatste stap controleert de daadwerkelijke HTML op de openbare URL.

Start een nieuwe run wanneer de main- of distributiebranch in de tussentijd is gewijzigd. Herstel een eerdere pagina door de gewenste openbare inhoud in een nieuwe commit op de distributiebranch vast te leggen en die opnieuw te publiceren. Geen automatische verwijdering van bestanden, geen andere webmappen.

De allowlist bevat voorlopig alleen `ngbse/index.html`. Een uitbreiding met scripts, stijlen of gegevens vereist een aparte wijziging aan de pakketcontrole en tests. Geen journalbestanden, Python-code, credentials, private bronbestanden of algemene database-exports op de distributiebranch. Een bestandshash controleert bytes, geen privacy; de eigenaar beoordeelt de inhoud vóór publicatie.

## Backend

Python op het bestaande Theory7-pakket is nog niet operationeel getoetst. De publieke preview gebruikt geen extra service en doet geen beroep op een GitHub Actions-run uit de private NGBSE-repository. De publieke website gebruikt bestaande standaardrunners. Voor toekomstig onderzoek in de private repository moeten betaalde overquota en externe API-kosten uitgesloten blijven. Voeg geen periodieke of interactieve onderzoeksjob toe voordat de uitvoeromgeving en kostenlimieten zijn vastgesteld.

Deze route biedt geen interactieve backend, automatische private-to-public synchronisatie of garantie dat een workflow de eerste keer door de livecontrole komt. Publicatiestatus volgt pas uit de geslaagde livecontrole. De private repository blijft de bron voor de onderzoeksengine; bij de latere Studio-build leveren we uitsluitend een vooraf beoordeeld openbaar distributiepakket aan.
