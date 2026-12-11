#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
model="${1:-}"
case "$model" in qwen|qwen35|euro|e5|vision|ocr-only) ;; *) echo "Gebruik: bash prepare.sh qwen|qwen35|euro|e5|vision|ocr-only" >&2; exit 2;; esac
export npm_config_cache="${npm_config_cache:-${TMPDIR:-/tmp}/productscan-npm}"
if [[ "$model" == "ocr-only" ]]; then
  npm install --prefix "$PWD" --ignore-scripts --no-save tesseract.js@6.0.1 tesseract.js-core@6.0.0 @zxing/library@0.21.3 esbuild@0.25.0
else
  npm install --prefix "$PWD" --ignore-scripts --no-save @huggingface/transformers@3.8.1 @wllama/wllama@4.0.0 tesseract.js@6.0.1 tesseract.js-core@6.0.0 @zxing/library@0.21.3 esbuild@0.25.0
  node_modules/.bin/esbuild node_modules/@huggingface/transformers/dist/transformers.web.js --bundle --platform=browser --format=esm --outfile=transformers-local.mjs
fi
node_modules/.bin/esbuild barcode-scan.mjs --bundle --platform=browser --format=esm --outfile=barcode-local.mjs
python3 - "$model" <<'PY'
import concurrent.futures, hashlib, json, os, pathlib, subprocess, sys
wanted={"qwen":["ocr","qwen"],"qwen35":["ocr","qwen35"],"euro":["ocr","euro"],"e5":["ocr","e5"],"vision":["vision"],"ocr-only":["ocr"]}[sys.argv[1]]
def digest(p):
    with p.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
def get(a):
    p=pathlib.Path(a['path']); p.parent.mkdir(parents=True,exist_ok=True)
    if p.is_file() and p.stat().st_size==a['bytes'] and digest(p)==a['sha256']: return
    temp=p.with_name(p.name+'.part')
    try:
        subprocess.run(["curl","-fLsS","--retry","2","--max-time","240","-o",str(temp),a['url']], check=True)
        if temp.stat().st_size!=a['bytes'] or digest(temp)!=a['sha256']:
            raise ValueError(f"Hash of lengte verschilt: {p}")
        os.replace(temp,p)
    finally:
        temp.unlink(missing_ok=True)
manifest=json.loads(pathlib.Path("asset-manifest.json").read_text())
with concurrent.futures.ThreadPoolExecutor(4) as ex: list(ex.map(get,[a for a in manifest if a['group'] in wanted]))
print("Proefbestanden geverifieerd; geen productfoto's opgehaald.")
PY
