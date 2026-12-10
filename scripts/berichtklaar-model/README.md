# Berichtklaar: Nederlandstalig model in de browser

De proef draait in Chromium met WebAssembly en één CPU-thread, zonder externe inferentiedienst. Alleen fictieve berichten worden gebruikt. De modelgewichten blijven buiten Git; dit is geen onderdeel van de publieke site.

```sh
npm install --no-save --ignore-scripts @wllama/wllama@4.0.0
curl -fL 'https://huggingface.co/gguf-org/gemma-3-270m-it-gguf/resolve/0845b7e54ef2673cc691ab508e3ac6da7e392ad9/gemma-3-270m-it-q4_k_m.gguf' -o gemma.gguf
curl -fL 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf' -o qwen.gguf
python3 -m http.server 8248 --bind 127.0.0.1
```

Open `benchmark.html?model=gemma` of `benchmark.html?model=qwen` op de proefserver. De browser leest een modelbestand vanaf dezelfde proefserver en voert de tekstproeven zelf uit. `localReadMs` is de tijd voor een lokaal aangeboden bestand en **geen** meting van de eerste download op internet. `ms` meet de tijd per vraag nadat het model al is geladen.

- Afspraken: lege antwoorden tellen fout. Een afzegging of voorbehoud mag niet als bevestiging worden geïnterpreteerd.
- Antwoorden: dagen, tijden, plaatsen, ontkenningen en onzekerheid moeten behouden blijven. Lege antwoorden tellen fout.
- Snelheid is geen vrijgavecriterium op zichzelf. Deze kleine proef is een uitsluittest. Voor publicatie zijn extra Nederlandse voorbeelden, vergelijking met de browserlogica, metingen van eerste download en warm gebruik, en een echte iPhone- en desktopproef nodig.

## Gemeten op 10 december 2026

Chromium headless op de cloudcomputer, één WASM-thread. Geen externe browserverzoeken gezien. Geen iPhone-test. De ruwe metingen en uitkomsten staan in de twee JSON-bestanden.

| Model | Gewichten | Juiste afspraaklabels | Antwoordhulp | Besluit |
|---|---:|---:|---|---|
| Gemma 3 270M IT Q4_K_M | 253.114.880 B | 2 van 6 | Twee lege uitkomsten; één liet een ontkenning weg. | Niet aansluiten. |
| Qwen2.5 0.5B Instruct Q4_K_M | 491.400.032 B | 2 van 6 | Behoudt de drie berichten letterlijk; geen extra nut aangetoond. | Niet aansluiten op basis van deze proef. |

De ruwe laptop- of telefoonsnelheid volgt niet uit deze meting. Test een volgende kandidaat tegen dezelfde zinnen én tegen meldingen die gewone browserlogica nu mist. Een lege uitkomst mag nooit als akkoord, afspraak of antwoord getoond worden.
