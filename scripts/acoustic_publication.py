"""Verify the complete reviewed Acoustic Lab tree before publishing it."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
ROUTE = Path("tools/science-observatory/labs/akoestiek")

def digest_tree(folder):
    folder = Path(folder)
    files = []
    for path in folder.rglob("*"):
        if path.is_symlink():
            raise ValueError(f"Unexpected symlink: {path}")
        if path.is_file():
            files.append(path.relative_to(folder).as_posix())
    manifest = "".join(hashlib.sha256((folder / name).read_bytes()).hexdigest() + "  " + name + "\n"
                       for name in sorted(files))
    return len(files), hashlib.sha256(manifest.encode("utf-8")).hexdigest()

def verify(folder, pin):
    count, digest = digest_tree(folder)
    if count != pin["dist_files"] or digest != pin["dist_manifest_sha256"]:
        raise ValueError(f"Acoustic Lab differs from reviewed artifact: {count} files, {digest}")
    print(f"Acoustic Lab exact tree verified: {count} files, SHA-256 {digest}")

def verify_atelier(path, pin):
    path = Path(path)
    size = path.stat().st_size
    with path.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    if size != pin["atelier_bytes"] or digest != pin["atelier_sha256"]:
        raise ValueError(f"Original atelier differs from the reviewed build: {size} bytes, {digest}")
    print(f"Acoustic Lab original atelier verified: {size} bytes, SHA-256 {digest}")

def verify_product(path, pin):
    path = Path(path)
    size = path.stat().st_size
    with path.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    if size != pin["product_bytes"] or digest != pin["product_sha256"]:
        raise ValueError(f"Unified product differs from the reviewed build: {size} bytes, {digest}")
    print(f"Acoustic Lab unified product verified: {size} bytes, SHA-256 {digest}")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", type=Path, required=True)
    parser.add_argument("--site", type=Path, required=True)
    parser.add_argument("--atelier", type=Path, required=True)
    parser.add_argument("--product", type=Path, required=True)
    args = parser.parse_args()
    pin = json.loads((ROOT / ROUTE / "publication.json").read_text())
    verify(args.dist, pin)
    verify_atelier(args.atelier, pin)
    verify_product(args.product, pin)
    destination = args.site / ROUTE / "app"
    if destination.exists():
        shutil.rmtree(destination)
    shutil.copytree(args.dist, destination)
    verify(destination, pin)
    shutil.copyfile(args.product, destination / "atelier.html")
    verify_product(destination / "atelier.html", pin)
    for name in ("index.html", "home.html", "atelier.html", "room.html", "spatial.html", "data.html", "photo-worker.mjs",
                 "lib/photo-geometry.mjs", "vendor-manifest.json", "room-renderer.mjs", "atelier-render-core.mjs", "lib/atelier-geometry.mjs", "product-shell.mjs", "product-shell.css", "product-component.css",
                 "room-app-component.mjs", "data-app-component.mjs", "frame-component.mjs"):
        if not (destination / name).is_file():
            raise FileNotFoundError(name)
    for name in ("index.html", "third-party.txt", "publication.json"):
        if not (args.site / ROUTE / name).is_file():
            raise FileNotFoundError(name)

if __name__ == "__main__":
    main()
