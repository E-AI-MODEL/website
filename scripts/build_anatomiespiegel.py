#!/usr/bin/env python3
"""Reproducibly build the local-only Anatomiespiegel from locked public assets."""
from __future__ import annotations
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import time
import urllib.error
import urllib.request

SOURCE = Path(__file__).resolve().parents[1] / 'content/anatomie/labs/anatomiespiegel'


def locked_bytes(asset, cache=None):
    if cache is not None:
        raw = (cache / asset['path']).read_bytes()
    else:
        # A short outage of a public host must not fail a release; the hash below
        # still decides whether the bytes are the pinned ones.
        for wait in (3, 8, 20, 45, None):
            try:
                with urllib.request.urlopen(asset['url'], timeout=60) as response:
                    raw = response.read(asset['bytes'] + 1)
                break
            except (urllib.error.URLError, TimeoutError) as error:
                if wait is None or getattr(error, 'code', 503) not in (429, 500, 502, 503, 504):
                    raise
                time.sleep(wait)
    if len(raw) != asset['bytes'] or hashlib.sha256(raw).hexdigest() != asset['sha256']:
        raise ValueError(f"Pinned anatomy asset mismatch: {asset['path']}")
    return raw


def build_mirror(destination: Path, cache: Path | None = None):
    lock = json.loads((SOURCE / 'assets.lock.json').read_text())
    template = (SOURCE / 'index.template.html').read_text()
    destination.mkdir(parents=True, exist_ok=True)
    for asset in lock['assets']:
        raw = locked_bytes(asset, cache)
        if asset['path'] == 'upstream.html':
            upstream = raw.decode('utf-8')
            for key, digest in lock['mesh_sha256'].items():
                field = re.search(rf'<script id="{key}" type="[^"]+">(.*?)</script>', upstream, re.S)
                if field is None or hashlib.sha256(field[1].encode()).hexdigest() != digest:
                    raise ValueError(f'Pinned upstream mesh mismatch: {key}')
                marker = f'__EAI_{key.upper()}__'
                if template.count(marker) != 1:
                    raise ValueError(f'Invalid template: {marker}')
                template = template.replace(marker, field[1])
        else:
            path = destination / asset['path']
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(raw)
    for name in ('assets.lock.json', 'NOTICE.md', 'xray-mirror-MIT.txt', 'three-MIT.txt', 'mediapipe-Apache-2.0.txt', 'mirror-ui.css', 'mirror-ui.mjs', 'head-registration.mjs', 'mirror-view.mjs', 'hand-validation.mjs', 'product-overlay.mjs'):
        shutil.copyfile(SOURCE / name, destination / name)
    (destination / 'index.html').write_text(template, encoding='utf-8')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--out', required=True, type=Path)
    p.add_argument('--cache', type=Path, help='Use locally downloaded exact locked assets for offline build')
    a = p.parse_args()
    build_mirror(a.out, a.cache)

