# Vraagselectie zonder vrije tekst

De [meertalige mMARCO MiniLM](https://huggingface.co/cross-encoder/mmarco-mMiniLMv2-L12-H384-v1/tree/1427fd652930e4ba29e8149678df786c240d8825) vergelijkt vraag en producttekst als paar. Het model geeft een score, geen antwoord. Nederlands staat in de modelkaart. Een hoge score betekent niet automatisch dat de informatie op het etiket staat.

Lokale uitvoerproef: Chromium 158.0.8127.0 op desktop, Transformers.js 4.3.2, ONNX Runtime Web 1.30.0, WASM met één thread. Voor één fictieve producttekst met twee vragen waren de scores 4,729 voor de materiaalvraag en −7,397 voor een niet genoemde kabellengte. Cold load 4,307 s; één uitvoer voor beide vragen 0,150 s. Geen externe of muterende browserverzoeken en geen ontbrekende bestanden. Dit toont dat het model draait, niet dat het op echte etiketten beter of betrouwbaar is.

Voor de meetopstelling: installeer eerst de vaste proefafhankelijkheden met `npm ci`, daarna voor deze afzonderlijke proef `npm install --no-save --package-lock=false @huggingface/transformers@4.3.2`. Plaats `config.json`, `tokenizer.json`, `tokenizer_config.json` en `special_tokens_map.json` uit de gepinde revisie in `models/mmarco/`. Plaats `onnx/model_qint8_arm64.onnx` als `models/mmarco/onnx/model_int8.onnx`. Bestand: 118.620.017 bytes, SHA-256 `1825907d6c1a9001ff78124780bbde20a614a8c3df3b63409cf3c72c6fe5c8b4`; met tokenizer en configuratie circa 130 MiB lokaal. Voer `node mmarco-smoke.mjs` uit. Modelbestanden horen niet in Git.

Volgende toets: gebruik aparte kalibratie om te bepalen wanneer het model geen vraag moet kiezen. Toets daarna diezelfde keuzegrens op een nieuw, verzegeld panel. Daarna pas echte foto’s, broncontrole en echte telefoons. 
