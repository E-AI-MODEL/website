#!/usr/bin/env bash
set -euo pipefail
probe=$(cd "$(dirname "$0")" && pwd)
scratch="${1:?Geef een lege tijdelijke werkmap op}"
mkdir -p "$scratch"
cp "$probe"/package*.json "$scratch/"
for file in ocr-vraagproef.mjs beeld-vraagproef.mjs label-frames.mjs front-question-probe.mjs question-menu.mjs mmarco-consent-adapter.mjs model-consent.mjs; do
  cp "$probe/../../browser-lab/ranking/$file" "$scratch/"
done
cd "$scratch"
npm ci --ignore-scripts --no-audit --no-fund
test -f node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm
mkdir -p ocr/browser-lab/models model/onnx
ln -s "$PWD/node_modules" ocr/browser-lab/node_modules
download() {
  local url="$1" path="$2" sha="$3" cap="$4"
  printf 'Haal gecontroleerd proefbestand op: %s\n' "$path"
  # Redirect response bodies for tiny model configs can exceed the final file.
  # Keep a bounded transfer and enforce the exact final byte count and hash.
  local limit=$((cap+16384))
  curl -fsSL --proto '=https' --proto-redir '=https' --max-time 120 --max-filesize "$limit" "$url" -o "$path"
  test "$(wc -c < "$path")" -eq "$cap"
  printf '%s  %s\n' "$sha" "$path" | sha256sum --check --status
}
lang=https://cdn.jsdelivr.net/npm/@tesseract.js-data/nld@1.0.0/4.0.0_best_int/nld.traineddata.gz
download "$lang" ocr/browser-lab/models/nld.traineddata.gz a2d904b6ddc4feb0d31ecfcd7361a554102e7aa2e278c54f4fc029e0d0815571 3005696
hf=https://huggingface.co/cross-encoder/mmarco-mMiniLMv2-L12-H384-v1/resolve/1427fd652930e4ba29e8149678df786c240d8825
download "$hf/tokenizer_config.json" model/tokenizer_config.json e7fbfbfa6347b4e414c1cee50d142e2c2f9a895dad68b068ae83a8b564c3837e 435
download "$hf/tokenizer.json" model/tokenizer.json 62c24cdc13d4c9952d63718d6c9fa4c287974249e16b7ade6d5a85e7bbb75626 17082660
download "$hf/onnx/model_qint8_arm64.onnx" model/onnx/model_int8.onnx 1825907d6c1a9001ff78124780bbde20a614a8c3df3b63409cf3c72c6fe5c8b4 118620017

# Tweede route: hetzelfde synthetische etiket gaat rechtstreeks in het beeldmodel.
mkdir -p vision/onnx
vhf=https://huggingface.co/HuggingFaceTB/SmolVLM-256M-Instruct/resolve/d039ab0d4b9311b617e8ffec1d06c8464364aeb3
download "$vhf/config.json" vision/config.json b70fb4bfde88df9eeebc9d8ff523733b8bf70d6c9b06c610325960e06ae9db52 7353
download "$vhf/generation_config.json" vision/generation_config.json 067a2a54e5f87162ecac6e0e911cc4665fc8f7f3324794ecbac0f76badb56636 136
download "$vhf/onnx/decoder_model_merged_q4.onnx" vision/onnx/decoder_model_merged_q4.onnx e3fd81130e30715580cf148398e48e2925b6219bff75e17d2a77add35a363f65 86562901
download "$vhf/onnx/embed_tokens_q4.onnx" vision/onnx/embed_tokens_q4.onnx 47ed7029703cff586fd719d70251324766a6591c8a58d315076b1781a65fc900 113541438
download "$vhf/onnx/vision_encoder_int8.onnx" vision/onnx/vision_encoder_int8.onnx d534ab668d3563e6d1d809bbbf1ff18308ded48651178614dbcc4a1de13d16f7 94247927
download "$vhf/preprocessor_config.json" vision/preprocessor_config.json 6cb6e36d6fcb88ca1502c4a26750715dc3e7dedddc9a8f17b27d8d167d1457e7 486
download "$vhf/processor_config.json" vision/processor_config.json e7bff42da73ae9eec9042ef20e066e11f1ee20f025358ff79131e3c0fb549b46 68
download "$vhf/tokenizer.json" vision/tokenizer.json 5ece781dc8d2b2f3e2f289ca0ae50b17cfc27dd27bfe7971bb8241e0b964331a 3548256
download "$vhf/tokenizer_config.json" vision/tokenizer_config.json 8a68fb58021bc3df79d70f3d5fa79d2e709083872be1f6965cc9bcd12f3ba66a 28336
