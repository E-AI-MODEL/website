# Twee generatieve browsermodellen op Nederlandse etiketten

10 december 2026. De eis is dat het model bij Nederlandse verpakkingen passende vragen kiest en afziet van een suggestie als de tekst daar geen aanleiding toe geeft. Het hoeft niet specifiek op het Nederlands getraind te zijn. Deze proef verandert niets aan de camera of de website.

## Proef

Dezelfde zes eerdere synthetische etiketten (n02, n06, n10, n16, n21, n23) uit `browser-lab/nl-holdout-v1.json`. Gebruik de gecontroleerde tekst, geen foto of OCR-ruis. Ieder etiket werd tweemaal aangeboden, met de antwoordopties in afwisselende volgorde ABC en CAB. De drie vaste onderwerpen zijn waskleur, temperatuur en onvoldoende gegevens. Antwoorden tellen alleen als er precies één geldige letter uitkomt; na omzetting naar een vast onderwerp wordt geteld of beide volgordes kloppen.

Chromium 158.0.8127.0 op desktop, wllama 4.0, CPU/WASM, één thread, 768 tokens context, greedy, maximaal vijf outputtokens, OPFS. LFM3 gebruikte de ingebouwde chattemplate via `createChatCompletion`; de proef valideert niet welke denkstand daarin actief was. MiniCPM5 gebruikte het formaat van de maker met een lege, afgesloten denksectie. Beide browsers gebruikten lokale gewichtsbestanden. Geen verzoek buiten de proefserver en geen verzoek met een body in deze runs.

| Model en versie | Bytes gewichten | Correct per aanroep | Correct in beide volgordes | Mediaan na eerste aanroep |
|---|---:|---:|---:|---:|
| [LiquidAI LFM3-1.7B Q4_K_M](https://huggingface.co/LiquidAI/LFM3-1.7B-GGUF/tree/cd0c74c575b5c416f3011b5b4c298077f26ca8c2) | 1.099.627.808 | 0/12 | 0/6 | 11,85 s |
| [OpenBMB MiniCPM5-2B Q4_K_M](https://huggingface.co/openbmb/MiniCPM5-2B-GGUF/tree/8ad02b786ab81e33d465e1c80562640c55ab2877) | 1.561.318.368 | 4/12 | 2/6 | 11,98 s |
| Qwen3.5 2B, eerdere run in dezelfde opzet | 1.280.835.840 | 4/12 | 0/6 | zie MODELLEN-NL.md |

Gewichtshashes gecontroleerd tegen de makers: LFM3 `3793e1e6e2266919d6e015287221b41100175a98eddaba92e111aed3b05c93c4`; MiniCPM5 `ec2d5801640099e97d8d7e8003ad4d81f336e757811f03a26173dddf386602fd`.

LFM3 leverde twaalf lege eindantwoorden binnen deze instelling. Dat is geen algemene uitspraak over het model of zijn Nederlands. MiniCPM5 koos twaalf keer temperatuur, ook bij beide etiketten die geen bruikbare informatie bevatten. De stabiele uitkomst volgt dus niet uit het etiket. Geen van beide gaat door als productmodel op basis van deze proef. Een vervolgproef toetst concrete productvragen en het kunnen afzien van een antwoord, niet alleen losse letters. Dit is geen fysieke mobiele test en geen bewijs over echte verpakkingen.
