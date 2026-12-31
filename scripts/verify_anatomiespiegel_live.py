"""Independent, byte-bound live receipt for the published Anatomiespiegel.

This is an HTTP representation check against the validated release artifact,
not physical camera/WebGL validation or proof the entire website passed.
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
from urllib.request import Request, urlopen

LAB = "/tools/anatomie/labs/anatomiespiegel/"
HOSTS = ("https://eaimodel.nl", "https://www.eaimodel.nl")
STYLE = re.compile(
    r'<link\s+rel="stylesheet"\s+href="(/tools/anatomie/assets/anatomiespiegel-mirror-ui\.([0-9a-f]{16})\.css)">'
)
MODULES = ("mirror-ui.mjs", "body.mjs", "arm-registration.mjs",
           "head-registration.mjs", "arm-deformation.mjs", "mirror-view.mjs", "hand-validation.mjs", "product-overlay.mjs")
MODULE_REF = re.compile(r"(/tools/anatomie/assets/anatomiespiegel-([a-z-]+)\.([0-9a-f]{16})\.mjs)")

# The site's search service inserts this exact metadata block after publication.
# No wildcard removal: scripts, changed values, duplicate tags and other bytes
# must still fail the release comparison.
SEARCH_META = (
    b'<meta name="agent:instructions" content="Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.">'
    b'<meta name="agent:endpoint" content="https://eaimodel.nl/.well-known/search?q={query}">'
    b'<meta name="agent:method" content="GET">'
    b'<meta name="agent:documentation" content="https://developers.cloudflare.com/ai-search/how-to/search-for-agents/">'
)
SEARCH_META_WWW = SEARCH_META.replace(b'https://eaimodel.nl/', b'https://www.eaimodel.nl/')


def mirror_html_matches_release(data, expected_digest):
    def match(candidate):
        if digest(candidate) == expected_digest:
            return True, False
        # Keep the lightweight artifact checker independent of the site's HTML
        # parser unless an actual RUM-beacon candidate needs that validation.
        if b'https://static.cloudflareinsights.com/beacon.min.js/v' not in candidate:
            return False, False
        from verify_ui import html_matches_release
        return html_matches_release(candidate, expected_digest)

    matched, beacon = match(data)
    if matched:
        return matched, beacon
    head_end = data.find(b'</head>')
    # The endpoint in the block names the host that was asked: with or without www.
    known = [block for block in (SEARCH_META, SEARCH_META_WWW) if block in data]
    if len(known) != 1 or data.count(known[0]) != 1 or not data.find(known[0]) < head_end:
        return False, False
    remaining = data.replace(known[0], b'', 1)
    if re.search(rb'<meta\b[^>]*\bname\s*=\s*["\x27]agent:', remaining, re.I):
        return False, False
    return match(remaining)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def expected_checks(root):
    root = Path(root)
    folder = root / LAB.lstrip("/")
    html = (folder / "index.html").read_bytes()
    text = html.decode("utf-8")
    redirect = (folder / "arm.html").read_bytes()
    if 'id="start-screen"' not in text or "body=arm" in text:
        raise ValueError("Artifact lacks the unified Anatomiespiegel entry")
    if b'content="0;url=./"' not in redirect:
        raise ValueError("Artifact lacks the exact legacy arm redirect")
    links = STYLE.findall(text)
    if len(links) != 1:
        raise ValueError("Artifact must include one content-addressed mirror stylesheet")
    css_path, fingerprint = links[0]
    css = (root / css_path.lstrip("/")).read_bytes()
    if digest(css)[:16] != fingerprint or css != (folder / "mirror-ui.css").read_bytes():
        raise ValueError("Stylesheet fingerprint or compatibility copy differs")
    checks = [
        (LAB, html, "html"),
        (LAB + "?body=arm", html, "html"),
        (LAB + "arm.html", redirect, "html"),
        (css_path, css, "css"),
    ]
    # Follow the exact immutable import graph from the published HTML.
    queue = list(MODULE_REF.findall(text))
    found = {}
    while queue:
        path, name, fingerprint = queue.pop()
        if name in found:
            if found[name] != path:
                raise ValueError(f"Conflicting versions of mirror module {name}")
            continue
        if name + ".mjs" not in MODULES:
            raise ValueError(f"Unknown mirror module {name}")
        code = (root/path.lstrip("/")).read_bytes()
        if digest(code)[:16] != fingerprint:
            raise ValueError(f"Module fingerprint differs: {name}")
        found[name] = path
        checks.append((path, code, "javascript"))
        queue.extend(MODULE_REF.findall(code.decode("utf-8")))
    if set(found) != {Path(name).stem for name in MODULES}:
        raise ValueError("Incomplete immutable mirror module graph")
    return checks


def live_fetch(url):
    request = Request(url, headers={
        "User-Agent": "EAI-Anatomiespiegel-release-check/1.0",
        "Cache-Control": "no-cache",
    })
    with urlopen(request, timeout=25) as response:
        return response.status, response.geturl(), response.headers.get("Content-Type", ""), response.read()


def verify_component(root, fetch=live_fetch, html_match=None):
    if html_match is None:
        # Use the site's existing exact-byte classifier, including its tightly
        # validated Cloudflare RUM beacon exception.
        html_match = mirror_html_matches_release
    receipt = {"component": "anatomiespiegel", "scope": "live HTTP representation; not hardware camera test",
               "verified_at": datetime.now(timezone.utc).isoformat(), "checks": []}
    try:
        cases = [(host + path, expected, mime)
                 for host in HOSTS for path, expected, mime in expected_checks(root)]
    except Exception as exc:
        receipt.update(passed=False, build_error=str(exc))
        return receipt

    def check(case):
        url, expected, mime = case
        record = {"url": url, "expected_sha256": digest(expected), "passed": False}
        try:
            status, final_url, content_type, data = fetch(url)
            record.update(status=status, final_url=final_url, content_type=content_type,
                          actual_sha256=digest(data))
            if status != 200 or final_url != url:
                raise ValueError("Unexpected HTTP status or redirect")
            ct = content_type.lower()
            if mime not in ct and not (mime == "javascript" and "ecmascript" in ct):
                raise ValueError("Unexpected Content-Type")
            if mime == "html":
                matched, beacon = html_match(data, record["expected_sha256"])
                record["validated_edge_beacon"] = beacon
                if not matched:
                    raise ValueError("HTML differs from the validated artifact")
            elif record["actual_sha256"] != record["expected_sha256"]:
                raise ValueError("Asset bytes differ from the validated artifact")
            record["passed"] = True
        except Exception as exc:
            record["error"] = str(exc)[:400]
        return record

    with ThreadPoolExecutor(max_workers=4) as pool:
        receipt["checks"] = list(pool.map(check, cases))
    receipt["passed"] = all(row["passed"] for row in receipt["checks"])
    return receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    receipt = verify_component(args.root)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(receipt, indent=2), flush=True)
    return 0 if receipt["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())

