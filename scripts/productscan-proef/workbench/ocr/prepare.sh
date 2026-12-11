#!/usr/bin/env bash
set -euo pipefail
probe=$(cd "$(dirname "$0")" && pwd)
scratch="${1:?Geef een lege tijdelijke werkmap op}"
mkdir -p "$scratch"
cp "$probe"/package*.json "$scratch/"
for file in ocr-vraagproef.mjs front-question-probe.mjs question-menu.mjs mmarco-consent-adapter.mjs model-consent.mjs; do
  cp "$probe/../../browser-lab/ranking/$file" "$scratch/"
done
cd "$scratch"
npm ci --ignore-scripts --no-audit --no-fund
test -f node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm
mkdir -p ocr/browser-lab/models model/onnx
ln -s "$PWD/node_modules" ocr/browser-lab/node_modules
download() {
  local url="$1" path="$2" sha="$3" cap="$4"
  curl -fsSL --proto '=https' --proto-redir '=https' --max-time 120 --max-filesize "$cap" "$url" -o "$path"
  printf '%s  %s\n' "$sha" "$path" | sha256sum --check --status
}
lang=https://cdn.jsdelivr.net/npm/@tesseract.js-data/nld@1.0.0/4.0.0_best_int/nld.traineddata.gz
download "$lang" ocr/browser-lab/models/nld.traineddata.gz a2d904b6ddc4feb0d31ecfcd7361a554102e7aa2e278c54f4fc029e0d0815571 3005696
hf=https://huggingface.co/cross-encoder/mmarco-mMiniLMv2-L12-H384-v1/resolve/1427fd652930e4ba29e8149678df786c240d8825
download "$hf/tokenizer_config.json" model/tokenizer_config.json e7fbfbfa6347b4e414c1cee50d142e2c2f9a895dad68b068ae83a8b564c3837e 435
download "$hf/tokenizer.json" model/tokenizer.json 62c24cdc13d4c9952d63718d6c9fa4c287974249e16b7ade6d5a85e7bbb75626 17082660
download "$hf/onnx/model_qint8_arm64.onnx" model/onnx/model_int8.onnx 1825907d6c1a9001ff78124780bbde20a614a8c3df3b63409cf3c72c6fe5c8b4 118620017
