#!/usr/bin/env bash
# Populate adjacent ocr-assets/ from pinned, integrity-checked distributions.
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
dest="$here/ocr-assets"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
curl -fLSs --retry 2 -o "$work/tesseract.js.tgz" https://registry.npmjs.org/tesseract.js/-/tesseract.js-6.0.1.tgz
curl -fLSs --retry 2 -o "$work/core.tgz" https://registry.npmjs.org/tesseract.js-core/-/tesseract.js-core-6.0.0.tgz
curl -fLSs --retry 2 -o "$work/nld.traineddata.gz" https://cdn.jsdelivr.net/npm/@tesseract.js-data/nld@1.0.0/4.0.0_best_int/nld.traineddata.gz
(
  cd "$work"
  sha256sum -c <<'HASHES'
4a208f2560a527ea9fc339ba2fdf125c13bca6638c194a149379601a1418d0ed  tesseract.js.tgz
197b53b6bc42b7270c99b079e438992096d71a2b9b8237c6349491bd22fbd5a0  core.tgz
a2d904b6ddc4feb0d31ecfcd7361a554102e7aa2e278c54f4fc029e0d0815571  nld.traineddata.gz
HASHES
)
mkdir -p "$dest"
for asset in tesseract.min.js worker.min.js tesseract.min.js.LICENSE.txt worker.min.js.LICENSE.txt; do
  tar -xOzf "$work/tesseract.js.tgz" "package/dist/$asset" > "$dest/$asset"
done
tar -xOzf "$work/tesseract.js.tgz" package/LICENSE.md > "$dest/TESSERACT-JS-LICENSE.md"
for asset in tesseract-core-lstm.wasm.js tesseract-core-simd-lstm.wasm.js; do
  tar -xOzf "$work/core.tgz" "package/$asset" > "$dest/$asset"
done
tar -xOzf "$work/core.tgz" package/LICENSE > "$dest/TESSERACT-CORE-LICENSE"
cp "$work/nld.traineddata.gz" "$dest/"
