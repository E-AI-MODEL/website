#!/usr/bin/env python3
"""Add the arms to the Anatomiespiegel from the site's verified atlas reference data."""
from pathlib import Path
import argparse, hashlib, json, re, shutil, subprocess, sys
from build_anatomiespiegel import SOURCE, locked_bytes
from anatomiespiegel_arm.extract_arm import BASE_NAMES, extract
from anatomiespiegel_arm.extract_body import extract_body


MIRROR_MODULES = (
    "mirror-ui.mjs", "head-registration.mjs", "body.mjs", "arm-registration.mjs", "arm-deformation.mjs",
    "mirror-view.mjs", "hand-validation.mjs", "product-overlay.mjs",
)
MIRROR_ASSETS = "/tools/anatomie/assets/"
MIRROR_VENDOR = "/tools/anatomie/labs/anatomiespiegel/vendor/"


def publish_mirror_modules(lab: Path, assets: Path):
    """Fingerprint the entire first-party import graph, dependencies first."""
    urls = {}
    pending = set()
    def emit(name):
        if name in urls:
            return urls[name]
        if name in pending:
            raise ValueError(f"Cyclic mirror module dependency: {name}")
        pending.add(name)
        code = (lab/name).read_text()
        # Rewrite only relative module URLs; document-relative fetch paths stay
        # unchanged, and the locked vendor imports keep their original roots.
        def replace(match):
            target = match[1]
            if target in MIRROR_MODULES:
                return emit(target)
            if target.startswith("vendor/"):
                return MIRROR_VENDOR + target.removeprefix("vendor/")
            raise ValueError(f"Unregistered mirror module dependency: {target}")
        code = re.sub(r"(?<=['\"])\./([a-zA-Z0-9_./-]+\.(?:mjs|js))(?=['\"])", replace, code)
        data = code.encode("utf-8")
        fingerprint = hashlib.sha256(data).hexdigest()[:16]
        filename = f"anatomiespiegel-{Path(name).stem}.{fingerprint}.mjs"
        (assets/filename).write_bytes(data)
        urls[name] = MIRROR_ASSETS + filename
        pending.remove(name)
        return urls[name]
    for name in MIRROR_MODULES:
        emit(name)
    return urls


def integrate_mirror(lab: Path):
    """One page, one program: publish its stylesheet and modules under immutable names."""
    index = lab/'index.html'
    html = index.read_text()
    # The atlas assets directory is uploaded before HTML by Theory7. A
    # content-addressed pathname avoids 30-day browser/CDN caches attaching
    # previous layout bytes to the new viewer. Keep the unversioned fallback
    # for already cached HTML, and never delete older versioned assets.
    css = (lab/'mirror-ui.css').read_bytes()
    fingerprint = hashlib.sha256(css).hexdigest()[:16]
    assets = lab.parent.parent/'assets'
    assets.mkdir(parents=True, exist_ok=True)
    name = f"anatomiespiegel-mirror-ui.{fingerprint}.css"
    (assets/name).write_bytes(css)
    previous = '<link rel="stylesheet" href="./mirror-ui.css">'
    if html.count(previous) != 1:
        raise ValueError("Missing or duplicate Anatomiespiegel stylesheet link")
    html = html.replace(previous, f'<link rel="stylesheet" href="/tools/anatomie/assets/{name}">', 1)
    # Controls stay hidden until the menu has been bound, even without CSS.
    html = html.replace('</head>', '<style>.lab-layout:not(.menu-ready) .tool-rail,.lab-layout:not(.menu-ready) .start-screen{visibility:hidden}</style></head>', 1)
    for module, url in publish_mirror_modules(lab, assets).items():
        html = html.replace('"./'+module+'"', '"'+url+'"')
    index.write_text(html)
    # Shared bookmarks of the former separate arm page open the same app.
    shutil.copyfile(SOURCE/'arm.html', lab/'arm.html')

def build_arm(atlas: Path, cache: Path | None = None):
    lab = atlas / 'labs/anatomiespiegel'
    output = lab / 'arm'
    output.mkdir(parents=True, exist_ok=True)
    models = atlas / 'models'
    manifest = {'description':'Genuine atlas reference meshes, not a medical model of the camera subject; both sides, neutral reference pose.', 'layers':[]}
    for system in BASE_NAMES:
        report = extract(models/f'{system}.glb', output/f'arm-{system}.glb',system)
        manifest['layers'].append(report)
    extract_body(models, output)
    (output/'arm-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    subprocess.run([sys.executable,str(Path(__file__).parent/'anatomiespiegel_arm/rig_reference.py'),str(models),str(output/'arm-rig-reference.json')],check=True)
    for asset in json.loads((SOURCE/'arm-assets.lock.json').read_text())['assets']:
        path = lab/asset['path']; path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(locked_bytes(asset,cache))
    for name in ('body.mjs','arm-registration.mjs','arm-deformation.mjs','mirror-view.mjs','hand-validation.mjs','product-overlay.mjs','arm-assets.lock.json'):
        shutil.copyfile(SOURCE/name,lab/name)
    integrate_mirror(lab)
    for source,name in [(atlas/'NOTICE.txt','atlas-NOTICE.txt'),(atlas/'LICENSE.txt','atlas-LICENSE.txt'),(models/'License.txt','atlas-model-License.txt')]:
        shutil.copyfile(source,output/name)
    print('Arm reference extraction and locked runtime ready; live registration not certified.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--atlas',type=Path,required=True);p.add_argument('--cache',type=Path);a=p.parse_args();build_arm(a.atlas,a.cache)


