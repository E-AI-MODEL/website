# Astronomy Scientific Validation

Onderzoeksdossier, gestart 29 november 2026. Doel: onafhankelijke en reproduceerbare toetsing van de Melkweg-berekeningen en hun natuurkundige aannames. Dit onderzoek is niet opgezet om Feng te weerleggen of het eigen model te laten winnen.

Dit dossier staat buiten de publicatiebron van de website. De oorspronkelijke benchmark, het publieksmodel en de bestaande CI blijven ongewijzigd. De branch is een onderzoeksbranch; geen toestemming voor merge of publicatie.

## Begin hier

- [Plan van aanpak WP0–WP7](PLAN.md)
- [Bewijsregister, resultaten en beperkingen](EVIDENCE.md)
- [WP1 rekenproef](wp1/README.md)
- [WP1 uitvoerlog](wp1/run.log)
- [Originele controlehashes](wp1/SHA256SUMS)
- [WP2 fysische audit](wp2/README.md)
- [WP2 parameterregister](wp2/PARAMETERS.md)
- [WP3 brondata en indeling](wp3/README.md)
- [WP3 aanvullende bronaudit](wp3/audit/README.md)
- [WP4a bevroren statistisch toetsprotocol](wp4a/README.md)
- [WP4b 3D-rekenproef en modelvergelijking](wp4b/README.md)
- [WP4c primaire posterior en onzekerheden](wp4c/README.md)

## Status

WP0: oorspronkelijke referentie geïdentificeerd; archivering deels voltooid. WP1: aanvullende brongebonden proef uitgevoerd; externe review ontbreekt. WP2: eerste fysische audit uitgevoerd, inclusief 21 scenario's, dichtheidsvergelijkingen en analytische tegenproeven. Exacte historische parameterherkomst en externe review deels open. WP3: datasetrelease, rolverdeling, uitgevoerde Python-controles en pulsartelling geverifieerd; exacte Gaia-overlap en covariantie open; oorspronkelijke pulsarbestanden worden niet herpubliceerd. WP4a: protocol vastgelegd en gecontroleerd (243 synthetische matrices, negen tegenproeven); geen fit; WP4b: 19 scenario's, 21.888 optimalisatiepogingen; geen consistent beter model op beide ontwikkelfamilies. WP4c: primaire posterior uitgevoerd; bloktoets, gevoeligheid en bredere synthetische proef open. WP4d–WP7: niet uitgevoerd.

Alle 18 bestanden uit de oorspronkelijke WP1-ZIP staan onder `wp1/`, inclusief de volledige ruwe resultaten en de eerste poging. De oorspronkelijke paden en inhoud zijn behouden. Zie [archiefverantwoording](wp1/ARCHIVE.md) en [volledige controlelijst](wp1/ARCHIVE-SHA256SUMS). De ZIP-container zelf staat niet in GitHub. De eerdere afzonderlijke tegenproef is nog niet volledig overgezet.

## Actuele voortgang

[WP4c vervolgresultaten](wp4c/EXTENSION-RESULTS.md): 154 aanvullende NUTS-afstellingen uitgevoerd. WP4c afgerond binnen de afgesproken scope. WP4d begint met bron-specifiek protocol, geen gereserveerde scores.


WP4d afgerond binnen afgesproken scope: [resultaten en beperkingen](wp4d/RESULTS.md). Alle 35 externe scenario's voldoen aan de numerieke integratietolerantie. M2 heeft in de eindresolutie 35/35 positieve scores op beide families, maar in dev_w_1 wisselt de kleine pulsardelta tussen resoluties van teken; geen robuuste tekenclaim, modelkeuze of publicatiewijziging. WP4e blijft open.


WP4e uitgevoerd: 59 scenario's en 295 modelvergelijkingen. [Resultaten en beperkingen](wp4e/RESULTS.md). Geen van de vijf bevroren modellen reproduceert de positieve Feng-contrastmaat bij primaire aannames; oorzaak niet vastgesteld. WP4a–e uitgevoerd binnen vastgelegde scope. WP5–7 open. Geen publiekswijziging.
