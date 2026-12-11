# Schapcheck: cameraproef

Twee foto's, één vergelijking. Wie één verpakking koopt, krijgt eerst de totaalprijzen zonder klantenkaart. De tikvragen tonen het effect van twee verpakkingen, de klantenkaart (alleen als op een van de kaartjes een passende actie staat) en de vergelijkbare prijs per kg of liter. Bij een onduidelijk bedrag verschijnt geen winnaar. De foto blijft zichtbaar; bij lage leeszekerheid is een nieuwe foto nodig. Opnieuw vergelijken zonder nieuwe foto heft dit niet op. Een afgekapt bedrag zoals €3 telt niet als volledige prijs; €3,00 en €3,- wel. De foto's en tekst worden niet opgeslagen of geüpload. De pagina opent de camera via de bestandskiezer van het apparaat, niet via een doorlopende camerastream.

## Proef draaien

```sh
bash ocr-prepare.sh
python -m http.server 8080
```

Open http://localhost:8080/ vanuit deze map. De OCR-bestanden blijven buiten Git. De voorbereiding haalt versies met vastgelegde hashes op; de browser haalt alleen deze statische assets van dezelfde site op. Geen account, analytics of model-API. Zet deze proef nog niet in publieke navigatie, sitemap of deployment.

```sh
node --test core.test.mjs
python ocr-test.py
python test-browser.py
```

Voor de browserproeven is Python Playwright met Chromium nodig. Stel desgewenst `CHROMIUM` (OCR-proef) of `CHROMIUM_BIN` (interfaceproef) in op het uitvoerbare Chromium-bestand.

## Grenzen van de meting

- De Nederlandse OCR draaide in Chromium 158, met zeven gemaakte kaartjes (geen winkel- of telefoontest). Duidelijke prijs-, voordeel- en multipackregels werden gelezen. Een schuin kaartje verloor de eenheid; glans en een afgeknipt bedrag leverden plausibel ogende fouten op. De huidige algemene OCR-score is geen betrouwbare meting per veld.
- De browser haalde in de OCR-proef 7.134.388 bytes aan OCR-bestanden op via lokale GET-verzoeken zonder vraagparameters of body. De eerste OCR duurde 616 ms en de volgende 27–82 ms op localhost. Dit is geen meting van download of looptijd op een telefoon.
- De lokale Gemma 3 270M IT Q4_K_M-proef gaf op tien Nederlandstalige actievoorwaarden tien lege antwoorden. De prijsregels herkenden bij dezelfde teksten negen situaties correct, inclusief weigeringen en één veilige weigering te veel. Gemma weegt 253 MB en is niet opgenomen in de interface. `model-benchmark.html` verwacht voor reproductie wllama 4.0.0 onder `node_modules/` en `gemma.gguf` uit `gguf-org/gemma-3-270m-it-gguf@0845b7e54ef2673cc691ab508e3ac6da7e392ad9`; de gewichten horen niet in Git.
- Prijsvergelijking en mobiele doelmatigheid zijn aparte zaken. Voor een publiek besluit: echte kaartjes en toestellen testen, startsnelheid vanaf mobiel netwerk meten, bij twijfel gericht het onleesbare veld aanwijzen, geen stellige winnaar op een verkeerde OCR-uitkomst. Geen release zolang browser-LLM geen aantoonbare meerwaarde heeft.
