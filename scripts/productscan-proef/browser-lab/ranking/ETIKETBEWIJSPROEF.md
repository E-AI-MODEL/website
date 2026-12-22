# Eerst toetsen of een etiket een aanwijzing bevat

De rangschikkers kozen soms een vraag zonder passende aanwijzing. In deze proef doet mDeBERTa iets anders: per vraag beoordeelt het of de etikettekst de bijbehorende informatie ondersteunt. Er wordt geen antwoord gegenereerd. Het model krijgt dezelfde fictieve teksten als in de tweede-lezerproef; expliciete aanwijzingen en uitgesloten etiketten blijven buiten het model.

De grens stond vooraf vast: een score van minstens 0,80 en een verschil van minstens 0,15 met nummer twee. De softmaxscore is geen gekalibreerde kans. De twee technische controles bieden letterlijk de getoetste zin aan.

| Uitkomst | Aantal |
|---|---:|
| Impliciete aanwijzing geselecteerd | 0 van 8 |
| Neutraal etiket ongemoeid | 7 van 7 |
| Technische controles met juiste hoogste score | 2 van 2 |
| Technische controles boven de grens | 0 van 2 |

De controles scoorden 0,71 en 0,70. Op de vier nieuwe teksten met impliciete aanwijzingen stond slechts één beoogde vraag bovenaan; alleen de grens verlagen lost dat niet op. Dit zegt iets over deze combinatie van Nederlandse tekst, stellingen en export, niet over alle NLI-modellen.

**Opslag was een afzonderlijke blokkade.** De [browserexport](https://huggingface.co/Xenova/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7/tree/ef4006e4379d06c1d1d78e95315d32cd06785e63/onnx) van het [MIT-basismodel](https://huggingface.co/MoritzLaurer/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7) was in Q4 inclusief tokenizer 881,7 MB en liep in de desktopbrowser tegen de opslagquota aan. De int8-export (333,6 MB totaal) gaf een interne CacheStorage-fout. De int8-inferentie hierboven draaide daarna uitsluitend in een aparte, expliciete labmodus die de gewichten niet opslaat. Die modus is geen oplossing voor de website: na sluiten is een nieuwe toestemming en download nodig. In deze lokale Chromium 158-proef ging geen invoer naar een server; alleen de vooraf bekende bestanden zijn opgehaald. Voorbereiding 5,1 s; zeventien beoordelingen samen 8,4 s. Geen telefoonmeting.

**Besluit:** deze opzet niet verder integreren. Geen geïnstalleerd model of gepubliceerde productroute. Als later een beter model tegen een opslaggrens aanloopt, moeten cacheverlies, onvoldoende ruimte en éénmalige download apart op echte telefoons worden beproefd.

Reproductie met het gepinde int8-model: `node nli-question-browser-probe.mjs MODEL_DIR ephemeral-fixture`. Laat de laatste optie weg om de normale, in deze omgeving falende cacheroute te toetsen.
