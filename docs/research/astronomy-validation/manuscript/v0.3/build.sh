#!/bin/sh
set -eu
cd "$(dirname "$0")"
export SOURCE_DATE_EPOCH=1796083200
export FORCE_SOURCE_DATE=1
python figures.py
python qa_checks.py
for name in manuscript supplement; do
  for pass in 1 2 3; do
    pdflatex -interaction=nonstopmode -halt-on-error "$name.tex" > "$name-build-$pass.log"
  done
  if grep -E 'Overfull \(hbox|vbox\)|Citation.*undefined|Reference.*undefined|undefined references' "$name.log"; then
    exit 1
  fi
done
