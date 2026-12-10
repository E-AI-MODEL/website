# Vraagselectie bij een productfoto

Deze proef meet welke vraag Productscan bovenaan kan zetten op basis van gelezen producttekst. Het model geeft een vraag-ID terug, geen antwoord. Het antwoord zelf moet later nog uit een goedgekeurde bron voor de juiste productvariant komen.

Het panel bevat twaalf fictieve Nederlandse etiketten uit zes productfamilies, met per etiket drie toegelaten vragen en de mogelijkheid `GEEN` te kiezen. Drie gevallen hebben geen bruikbare aanwijzing. Elk geval krijgt twee volgordes met dezelfde ID’s. De verwachte keuze staat alleen in het meetbestand, niet in de modelprompt. Gebruik dit panel niet om prompts, regels of modellen bij te stellen en daarna als onafhankelijke test te presenteren.

`node --test ranking.test.mjs` controleert het panel en de scorer. `PRINT_BASELINE=1 node --test ranking.test.mjs` toont de nulmeting met eenvoudige trefwoordregels: 16/24 losse keuzes, 8/12 gevallen goed in beide volgordes, geen onterechte selectie in de zes onthoudingsmetingen. Dit is een lexicale controle, geen bovengrens voor wat regels kunnen.

Voer MiniCPM5 en een lichter model uit met dezelfde bevroren tekst, ID’s, volgordes en semantisch identieke instructie; houd modeltemplate, revisie, outputlimiet en lokale runtime per kandidaat vast. Rapporteer ruwe uitvoer, ongeldige uitvoer, stabiliteit, onterechte keuzes, download en warme tijd apart. Een ongeldige uitvoer kan de app stil opvangen, maar telt niet als correcte onthouding. De eerste indicatie van meerwaarde vereist meer dan 8/12 gevallen goed in beide volgordes, zonder onterechte selectie of ongeldige uitvoer. Ook dan is een afzonderlijke, niet eerder bekeken praktijkproef met echte verpakkingen en telefoons nodig.

Geen modelmeting, mobiele test of vrijgave in deze commit.
