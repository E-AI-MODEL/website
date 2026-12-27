"""Check the exact Schaatsradius app and JavaScript MIME types after deployment."""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen

try:
    from .verify_ui import html_matches_release
except ImportError:
    from verify_ui import html_matches_release


def verify(root: Path, url: str) -> None:
    base = root / "schaats"
    record = json.loads((base / "publication.json").read_text())
    for relative in (*record["files"], "publication.json"):
        # Apache deliberately does not serve its per-directory configuration.
        if relative == ".htaccess":
            continue
        expected = hashlib.sha256((base / relative).read_bytes()).hexdigest()
        route = "/schaats/" if relative == "index.html" else "/schaats/" + relative
        request = Request(url.rstrip("/") + route + "?release=" + expected[:16], headers={"Cache-Control": "no-cache", "Accept-Encoding": "identity", "User-Agent": "EAI-Schaatsradius-release-check/1.0"})
        with urlopen(request, timeout=30) as response:
            body = response.read()
            content_type = response.headers.get("Content-Type", "").lower()
            if response.status != 200:
                raise ValueError(f"Schaatsradius: HTTP {response.status} bij {relative}")
        if relative.endswith(".mjs") and not any(t in content_type for t in ("javascript", "ecmascript")):
            raise ValueError(f"Schaatsradius: onjuist JavaScript-type {content_type}")
        matches = html_matches_release(body, expected)[0] if relative.endswith(".html") else hashlib.sha256(body).hexdigest() == expected
        if not matches:
            raise ValueError(f"Schaatsradius: andere inhoud ontvangen voor {relative}")
        print(f"Schaatsradius live bevestigd: {relative}", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--url", required=True)
    args = parser.parse_args()
    verify(args.root, args.url)
