# Vraagselectie en onthouding op een nieuw panel

Op 10 december werd mMARCO int8 in Chromium 158 CPU/WASM getoetst op fictieve Nederlandse etiketten. Het bevroren panel bevat acht kalibratiegevallen in vier families en twaalf nieuwe toetsgevallen in vier andere families. Elke tekst wordt in twee volgordes aangeboden. De browser ontvangt tekst en vragen, niet de verwachte antwoorden. De kalibratie kiest de minimumscore en het vereiste verschil tussen de twee hoogste scores uit een vooraf vastgelegde lijst. Eerst mag er geen onterechte selectie zijn; daarna tellen juiste gevallen in beide volgordes, losse juistheid en de strengere grens. De toets wijzigt die grens niet.

| Proef | Route | Juist | Juist in beide volgordes | Onterechte keuze bij onvoldoende tekst |
| --- | --- | ---: | ---: | ---: |
| Kalibratie | mMARCO | 16/16 | 8/8 | 0/6 |
| Nieuw panel | mMARCO | 10/24 | 5/12 | 4/8 |
| Nieuw panel | Vaste trefwoordregels uit de eerdere vergelijking | 10/24 | 5/12 | 2/8 |

De modelgrens bleef −3,5 met een marge van 1. De warme mediaan voor drie vragen was circa 113 ms op deze desktop. De runner zag geen geblokkeerde externe of muterende browserverzoeken. Het model koos bijvoorbeeld “Kan ik dit buiten gebruiken?” bij een beschrijving die alleen zegt dat daarover niets op dit etiket staat. Het model haalt de drempel dus niet als zelfstandige selecteur of broncontrole. Trefwoordregels halen de veiligheidsdrempel evenmin.

Volgende vergelijking: stel eerst per exacte variant en actieve bron vast welke vragen een onderbouwd antwoord hebben. Laat een browsermodel hoogstens die vragen ordenen en vergelijk de bruikbaarheid met een vaste volgorde van dezelfde vragen. Geen antwoordgeneratie en geen hogere prioriteit voor een onbewezen vraag. Test het model op die afgebakende taak; hergebruik deze toets niet als nieuw bewijs. De bronstatus wordt ook na een eventuele langzame lokale rangschikking opnieuw gecontroleerd, zodat een in de tussentijd ingetrokken bron de vragen niet alsnog zichtbaar maakt.

Uitvoeren: bereid de modelbestanden voor zoals beschreven in [MMARCO-PROEF.md](MMARCO-PROEF.md) en gebruik `node mmarco-panel-run.mjs calibration` en daarna `node mmarco-panel-run.mjs holdout` in een tijdelijke proefkopie zonder bestaande resultaatbestanden. Nieuwe resultaatbestanden worden niet over de vastgelegde bestanden heen geschreven. Geen mobiele meting of vrijgave.
