# Nederlands en variantcontrole

## Werkelijke afwijking

Het [openbare beeld en de tekst op de fabrikantpagina](https://www.robijndoetdewas.nl/producten/wasmiddel-vloeibaar/color.html) verwijzen niet eenduidig naar dezelfde verpakking: op het beeld staat 22, in de paginatekst staat 24. Voor die foto werd geen barcode gelezen. Tesseract en SmolVLM gaven gedeeltelijke tekst; geen modeluitvoer werd als variantbewijs gebruikt. De afbeelding is niet in Git opgenomen.

`capture-session.mjs` biedt de lokale barcode- en OCR-adapters één gemeenschappelijk weigerpad. Voor een antwoord moeten barcode, exacte varianttekst en een actuele goedgekeurde bron overeenkomen. De hash omvat de antwoordsecties, het bronadres, het product en de afloopdatum. Dit is een integriteitscontrole op de eigen vooraf goedgekeurde bronbundel, geen bewijs dat een externe bron correct of bevoegd is. Oude antwoorden vervallen zodra een gebruiker opnieuw scant of een bron verloopt. Een optioneel model kan na toestemming uitsluitend de bestaande vraag-ID's ordenen. Geneesmiddelen blijven gesloten. De OCR-grens van 65 is een voorlopige proefinstelling, geen gevalideerde productiegrens.

## Nederlandse modellen om te vergelijken

- [EuroLLM 1.7B Instruct](https://huggingface.co/utter-project/EuroLLM-1.7B-Instruct): Nederlands zit expliciet in de training en evaluatie; Apache 2.0. [GGUF Q4 K M](https://huggingface.co/QuantFactory/EuroLLM-1.7B-Instruct-GGUF) bevat 1.045.156.992 modelbytes; lokale browserprestatie apart vastleggen.
- [Qwen3.5 0.8B-nld](https://huggingface.co/alphaedge-ai/Qwen3.5-0.8B-nld-32768): ingekorte Nederlandstalige woordenschat, geen bewijs van een betere taakprestatie. Geen passende browserexport in de gecontroleerde release aangetroffen; eerst een vergelijkbare export en herkomstcontrole.
- [Fietje 2 Instruct](https://huggingface.co/BramVanroy/fietje-2-instruct): gericht op Nederlands, maar de oorspronkelijke bronkaart vermeldt CC BY-NC 4.0 na licentiecorrectie. Afgeleid [4-bit-bestand](https://huggingface.co/BramVanroy/fietje-2-instruct-gguf/blob/main/fietje-2b-instruct-q4_k_m.gguf) weegt circa 1,73 GB; de oude MIT-vermelding bij afgeleide bestanden is geen voldoende productlicentie.
- De algemene Qwen3.5 0.8B-beeldexport is in Transformers.js 4.3.2 met browser-WASM geprobeerd, zowel met q4-beeldencoder als fp32-beeldencoder. De q4-operator `GatherBlockQuantized` ontbrak respectievelijk in de beeldencoder en tokenlaag. Geen beeldantwoord. Dit zegt niets over het gedocumenteerde WebGPU-profiel of prestaties op een fysieke telefoon.

```sh
node --test scripts/productscan-proef/capture-session.test.mjs scripts/productscan-proef/browser-comparison.test.mjs scripts/productscan-proef/product-route.test.mjs
```

De zeven controles van de vangrail zijn los van de werkelijke browsermodelproeven en de fysieke toesteleis. De capture-sessie is nog niet op een publieke camera-interface aangesloten.
