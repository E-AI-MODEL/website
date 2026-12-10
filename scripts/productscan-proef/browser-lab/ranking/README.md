# Vraagselectie bij een productfoto

Deze proef meet welke vraag Productscan bovenaan kan zetten op basis van gelezen producttekst. Het model geeft een vraag-ID terug, geen antwoord. Het antwoord zelf moet later nog uit een goedgekeurde bron voor de juiste productvariant komen.

Het panel bevat twaalf fictieve Nederlandse etiketten uit zes productfamilies, met per etiket drie toegelaten vragen en de mogelijkheid `GEEN` te kiezen. Drie gevallen hebben geen bruikbare aanwijzing. Elk geval krijgt twee volgordes met dezelfde ID’s. De verwachte keuze staat alleen in het meetbestand, niet in de modelprompt. Gebruik dit panel niet om prompts, regels of modellen bij te stellen en daarna als onafhankelijke test te presenteren.

`node --test ranking.test.mjs` controleert het panel en de scorer. `PRINT_BASELINE=1 node --test ranking.test.mjs` toont de nulmeting met eenvoudige trefwoordregels: 16/24 losse keuzes, 8/12 gevallen goed in beide volgordes, geen onterechte selectie in de zes onthoudingsmetingen. Dit is een lexicale controle, geen bovengrens voor wat regels kunnen.

Voer MiniCPM5 en een lichter model uit met dezelfde bevroren tekst, ID’s, volgordes en semantisch identieke instructie; houd modeltemplate, revisie, outputlimiet en lokale runtime per kandidaat vast. Rapporteer ruwe uitvoer, ongeldige uitvoer, stabiliteit, onterechte keuzes, download en warme tijd apart. Een ongeldige uitvoer kan de app stil opvangen, maar telt niet als correcte onthouding. De eerste indicatie van meerwaarde vereist meer dan 8/12 gevallen goed in beide volgordes, zonder onterechte selectie of ongeldige uitvoer. Ook dan is een afzonderlijke, niet eerder bekeken praktijkproef met echte verpakkingen en telefoons nodig.

De oorspronkelijke vastlegging bevatte geen modelmeting. De proeven hieronder zijn geen mobiele test of vrijgave.

## Lokale browserproef

Installeer de ontwikkelafhankelijkheden met `npm ci`. Zet de exact gepinde GGUF-bestanden uit [MODELLEN-VERVOLG.md](../../MODELLEN-VERVOLG.md) en [MODELLEN-NL.md](../../MODELLEN-NL.md) in `models/minicpm5.gguf` en `models/granite-NL.gguf`. Controleer hun SHA-256 vóór de proef. Draai `node local-run.mjs granite-NL` en daarna `node local-run.mjs minicpm5` op de ondersteunde Linux-desktop. De proefserver bindt alleen aan loopback. De browser gebruikt een aparte lokale worker; de runner blokkeert externe browserverzoeken en verzoeken met een body. Dit is een meetopstelling, geen gebruikersdownload of iPhone-proef. Zet modelbestanden en browserprofielen niet in Git.

| Model | Revisie | SHA-256 |
| --- | --- | --- |
| MiniCPM5 2B Q4_K_M | `8ad02b786ab81e33d465e1c80562640c55ab2877` | `ec2d5801640099e97d8d7e8003ad4d81f336e757811f03a26173dddf386602fd` |
| Granite 4.0 h-350M Q5-NL | `16364ec055d52b8023834ce05d36fda5bee6e068` | `a3e4374aae41ab6a827b1360f14b0578b94c6cf71ea9b5de85e7187a46d9b293` |

## Gemeten: eerste browserresultaat

Granite Q5-NL koos in Chromium 158.0.8127.0 (desktop, wllama 4.0, CPU/WASM, één thread, 24 outputtokens) 1/24 keer exact de juiste ID; geen van de 12 gevallen was in beide volgordes goed. Van de 24 antwoorden waren er 14 ongeldig. Op de zes gevallen zonder bewijs koos het geen verkeerde geldige ID, maar het zei ook niet betrouwbaar `GEEN`: een ongeldige uitkomst telt niet als succes. De browserproef zag nul geblokkeerde externe verzoeken en nul geblokkeerde verzoeken met body of muterende methode. Dit is afwijzing voor deze inrichting, niet voor het model in het algemeen.

## Gemeten: MiniCPM5 met vrije uitvoer

Zelfde panel, Chromium 158.0.8127.0 op desktop, wllama 4.0, CPU/WASM, één thread, 24 outputtokens. MiniCPM5 haalt 6/24 exacte keuzes, 1/12 gevallen goed in beide volgordes, 8/24 ongeldige uitkomsten en 2/6 onterechte geldige keuzes als informatie ontbreekt. Mediaan na laden: 17,529 seconden. De browserrunner blokkeerde nul externe en nul muterende verzoeken. De trefwoordcontrole blijft voorop met 16/24, 8/12 beide volgordes en 0/6 onterechte keuzes. Beide gemeten modellen vallen in deze inrichting af. Dit is geen mobiele meting of algemeen modeloordeel.

## Diagnose: alleen toegestane ID's laten genereren

`node local-run.mjs granite-NL bounded --resume` (of `minicpm5`) laat de runtime alleen de drie ID’s en `GEEN` produceren. Beide volgordes krijgen dezelfde grammatica. De runner legt antwoorden tussentijds vast en combineert geen verschillende proefbestanden of gewichten. Herinitialisatie blijft apart zichtbaar in de meetgegevens.

| Route op hetzelfde panel | Correct | Goed in beide volgordes | Ongeldig | Onterechte selectie zonder bewijs | Warme mediaan |
| --- | ---: | ---: | ---: | ---: | ---: |
| Vaste trefwoordregels | 16/24 | 8/12 | 0/24 | 0/6 | Niet gemeten |
| MiniCPM5 met begrenzing | 9/24 | 2/12 | 0/24 | 3/6 | 14,113 s |
| Granite Q5-NL met begrenzing | 3/24 | 1/12 | 0/24 | 3/6 | 3,239 s |

De grammatica elimineert ongeldige uitvoer, maar zorgt niet dat het model een relevante vraag kiest of betrouwbaar afziet van een keuze. Beide modellen vallen in deze inrichting ook met begrenzing af. Desktop Chromium 158, wllama 4.0, CPU/WASM, één thread, maximaal 12 tokens. Nul externe of muterende browserverzoeken geblokkeerd. Zelfde fictieve panel als de vrije proef en dus geen nieuwe onafhankelijke toets. Niets gepubliceerd.
