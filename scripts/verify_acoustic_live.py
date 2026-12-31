"""Verify the restored Acoustic Lab's actual published pages and renderer assets."""
import argparse
import hashlib
import json
from pathlib import Path
import time
from urllib.request import Request, urlopen
from verify_ui import first_difference, html_matches_release

ROUTE = "tools/science-observatory/labs/akoestiek/"
FILES = (
    "index.html", "publication.json", "app/home.html", "app/atelier.html",
    "app/room.html", "app/spatial.html", "app/index.html", "app/barrier.html", "app/data.html",
    "app/frame.css", "app/frame.mjs", "app/room-renderer.mjs", "app/atelier-render-core.mjs",
    "app/lib/atelier-geometry.mjs", "app/photo-room.mjs", "app/photo-worker.mjs",
    "app/lib/photo-geometry.mjs", "app/vendor-manifest.json",
    "app/product-shell.mjs", "app/product-shell.css", "app/product-component.css",
    "app/room-app-component.mjs", "app/data-app-component.mjs", "app/frame-component.mjs",
    "app/layout-app-component.mjs", "app/photo-room-component.mjs",
)

def verify(root, url):
    base = root / ROUTE
    pin = json.loads((base / "publication.json").read_text())
    for name in FILES:
        path = base / name
        expected = hashlib.sha256(path.read_bytes()).hexdigest()
        if name == "app/atelier.html":
            assert expected == pin["product_sha256"], "Local unified product is not the reviewed release"
        route = ROUTE if name == "index.html" else ROUTE + name
        req = Request(url.rstrip("/") + "/" + route + "?release=" + expected[:16],
                      headers={"Cache-Control": "no-cache", "Accept-Encoding": "identity", "User-Agent": "EAI-Acoustic-release-check/1.0"})
        with urlopen(req, timeout=70) as response:
            assert response.status == 200, (name, response.status)
            body = response.read()
            content_type = response.headers.get("Content-Type", "").lower()
        if name.endswith(".html"):
            assert "text/html" in content_type, (name, content_type)
            matches, _ = html_matches_release(body, expected)
        else:
            if name.endswith(".mjs"):
                assert "javascript" in content_type or "ecmascript" in content_type, (name, content_type)
            matches = hashlib.sha256(body).hexdigest() == expected
        assert matches, f"Live Acoustic Lab content mismatch: {name} ({first_difference(body, path.read_bytes())})"
        print(f"Acoustic Lab live verified: {name} ({len(body)} bytes)", flush=True)

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--root", type=Path, required=True)
    p.add_argument("--url", required=True)
    args = p.parse_args()
    for attempt in range(4):
        try:
            verify(args.root, args.url)
            break
        except Exception as exc:
            print(f"Live Acoustic Lab attempt {attempt+1}/4: {exc}", flush=True)
            if attempt == 3:
                raise
            time.sleep(4)
