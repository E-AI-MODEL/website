"""Package and verify explicitly public NGBSE files without executing branch code."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

PUBLIC_REF = "refs/heads/publication/ngbse"
MAIN_REF = "refs/heads/main"
MAX_BYTES = 262_144
ALLOWED = {"ngbse/index.html"}


def sha(value):
    return hashlib.sha256(value).hexdigest()


def commit_id(value):
    if not isinstance(value, str) or not re.fullmatch(r"[a-f0-9]{40}", value):
        raise ValueError("Een volledige Git-commit-SHA is vereist")
    return value


def git(root, *args):
    return subprocess.check_output(["git", "-C", str(root), *args], timeout=120)


def read_source(root, commit):
    """Read only ordinary Git blobs from the explicit publication allowlist."""
    commit = commit_id(commit)
    tree = git(root, "ls-tree", "-r", "-z", commit, "--", "ngbse")
    found = {}
    for entry in tree.split(b"\0"):
        if not entry:
            continue
        meta, path = entry.split(b"\t", 1)
        mode, kind, oid = meta.decode("ascii").split(" ")
        name = path.decode("utf-8")
        if (name not in ALLOWED or name in found or mode != "100644" or kind != "blob"):
            raise ValueError("Niet-toegestaan bestand in openbare NGBSE-map")
        oid = commit_id(oid)
        size = int(git(root, "cat-file", "-s", oid))
        if not 0 < size <= MAX_BYTES:
            raise ValueError("Ongeldige grootte van publicatiebestand")
        raw = git(root, "cat-file", "blob", oid)
        if len(raw) != size or b"\0" in raw:
            raise ValueError("Ongeldige publicatiebytes")
        raw.decode("utf-8")
        found[name] = raw
    if set(found) != ALLOWED:
        raise ValueError("Onvolledig openbaar NGBSE-pakket")
    return found


def identity(main_sha, release_sha, run_id, attempt):
    if not all(re.fullmatch(r"[1-9][0-9]*", v or "") for v in (run_id, attempt)):
        raise ValueError("Ongeldige workflowherkomst")
    return {"schema": 1, "website_commit": commit_id(main_sha),
            "publication_commit": commit_id(release_sha), "run": run_id, "attempt": attempt}


def manifest_for(source, provenance):
    return {**provenance, "files": {name: {"sha256": sha(raw), "bytes": len(raw)}
                                    for name, raw in sorted(source.items())}}


def prepare(root, package, provenance):
    source = read_source(root, provenance["publication_commit"])
    package.mkdir()
    for name, raw in source.items():
        dest = package / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(raw)
    (package / "manifest.json").write_text(json.dumps(manifest_for(source, provenance), indent=2) + "\n",
                                          encoding="utf-8")
    return source


def package_files(package):
    if not package.is_dir() or package.is_symlink():
        raise ValueError("Ongeldige publicatiemap")
    entries = list(package.rglob("*"))
    if any(p.is_symlink() or not (p.is_dir() or p.is_file()) for p in entries):
        raise ValueError("Onveilig bestand in publicatiepakket")
    if {p.relative_to(package).as_posix() for p in entries if p.is_file()} != ALLOWED | {"manifest.json"}:
        raise ValueError("Onverwachte publicatiebestanden")
    if {p.relative_to(package).as_posix() for p in entries if p.is_dir()} != {"ngbse"}:
        raise ValueError("Onverwachte publicatiemap")
    result = {}
    for name in ALLOWED | {"manifest.json"}:
        path = package / name
        if not 0 < path.stat().st_size <= MAX_BYTES:
            raise ValueError("Ongeldige pakketgrootte")
        result[name] = path.read_bytes()
    return result


def verify(root, package, provenance):
    source = read_source(root, provenance["publication_commit"])
    actual = package_files(package)
    manifest = json.loads(actual.pop("manifest.json").decode("utf-8"))
    if actual != source or manifest != manifest_for(source, provenance):
        raise ValueError("Pakket, herkomst of bestandshashes wijken af")
    return source


def current_ref(root, ref, expected):
    expected = commit_id(expected)
    if ref not in {MAIN_REF, PUBLIC_REF}:
        raise ValueError("Ongeldige publicatiereferentie")
    result = git(root, "ls-remote", "--exit-code", "origin", ref).decode("ascii").strip()
    if result != expected + "\t" + ref:
        raise ValueError("Een publicatiereferentie is gewijzigd; start een nieuwe run")


def fetch_release(root, provenance):
    current_ref(root, MAIN_REF, provenance["website_commit"])
    current_ref(root, PUBLIC_REF, provenance["publication_commit"])
    git(root, "fetch", "--no-tags", "--depth=1", "origin", PUBLIC_REF)
    if git(root, "rev-parse", "FETCH_HEAD").decode("ascii").strip() != provenance["publication_commit"]:
        raise ValueError("Opgehaalde publicatiecommit wijkt af")


def verify_live(package):
    from verify_ui import html_matches_release
    files = package_files(package)
    expected = sha(files["ngbse/index.html"])
    url = "https://eaimodel.nl/ngbse/"
    for index in range(6):
        try:
            request = Request(url + "?release=" + expected[:16],
                              headers={"Cache-Control": "no-cache", "User-Agent": "NGBSE-release-check/1.0"})
            with urlopen(request, timeout=20) as response:
                target = urlsplit(response.geturl())
                if (response.status != 200 or target.scheme != "https"
                        or target.netloc != "eaimodel.nl" or target.path != "/ngbse/"):
                    raise ValueError("Onverwachte live publicatieroute")
                raw = response.read(MAX_BYTES + 16_385)
            if len(raw) > MAX_BYTES + 16_384 or not html_matches_release(raw, expected)[0]:
                raise ValueError("Live NGBSE-pagina wijkt af van het gecontroleerde pakket")
            print("Live NGBSE-pagina gecontroleerd:", expected)
            return
        except (OSError, ValueError):
            if index == 5:
                raise
            time.sleep(3)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("operation", choices=("prepare", "verify", "live"))
    args = parser.parse_args()
    root = Path.cwd()
    package = root / "package"
    if args.operation == "live":
        verify_live(package)
        return
    provenance = identity(os.environ["GITHUB_SHA"], os.environ["RELEASE_COMMIT"],
                          os.environ["GITHUB_RUN_ID"], os.environ["GITHUB_RUN_ATTEMPT"])
    fetch_release(root, provenance)
    if args.operation == "prepare":
        prepare(root, package, provenance)
    else:
        verify(root, package, provenance)
        current_ref(root, MAIN_REF, provenance["website_commit"])
        current_ref(root, PUBLIC_REF, provenance["publication_commit"])
    print("Gecontroleerd openbaar pakket:", provenance["publication_commit"])


if __name__ == "__main__":
    main()
