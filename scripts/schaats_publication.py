"""Copy only the pinned Schaatsradius browser bundle, without rewriting HTML."""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
from pathlib import Path

FILES = ("index.html", "style.css", "icon.svg", "manifest.webmanifest", ".htaccess", "src/app.mjs", "src/geometry.mjs", "src/vision.mjs")


def publish_schaats(repo_root: Path, out: Path) -> None:
    source = repo_root / "schaats"
    record = json.loads((source / "publication.json").read_text())
    if record.get("schema") != "schaats-publication/1" or record.get("status") != "experimental":
        raise ValueError("Schaatsradius: publicatierecord ongeldig")
    commit = record.get("commit", "")
    if len(commit) != 40 or any(c not in "0123456789abcdef" for c in commit):
        raise ValueError("Schaatsradius: vaste broncommit ontbreekt")
    if set(record.get("files", {})) != set(FILES):
        raise ValueError("Schaatsradius: bestandslijst wijkt af")
    # Validate everything before copying, so a failed bundle cannot partly publish.
    for relative in FILES:
        content = (source / relative).read_bytes()
        if hashlib.sha256(content).hexdigest() != record["files"][relative]:
            raise ValueError(f"Schaatsradius: bronhash verschilt: {relative}")
    for relative in (*FILES, "publication.json"):
        target = out / "schaats" / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source / relative, target)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    publish_schaats(Path(__file__).resolve().parents[1], args.out)
