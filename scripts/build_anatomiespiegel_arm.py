#!/usr/bin/env python3
"""Build experimental arm overlay only from the site's verified atlas reference data."""
from pathlib import Path
import argparse, json, re, shutil, subprocess, sys
from build_anatomiespiegel import SOURCE, locked_bytes
from anatomiespiegel_arm.extract_arm import BASE_NAMES, extract
from anatomiespiegel_arm.extract_hand import extract_hand


def integrate_mirror(lab: Path):
    """One public viewer URL, separate model implementations, inert inactive DOM."""
    arm = (SOURCE/'arm.html').read_text()
    style = re.search(r'<style>(.*?)</style>', arm, re.S)[1]
    markup = re.search(r'<body>(.*?)<script type="module" src="./arm.mjs"></script></body>', arm, re.S)[1]
    imports = re.search(r'<script type="importmap">.*?</script>', arm, re.S)[0]
    index = lab/'index.html'
    html = index.read_text()
    if '<template id="arm-mode">' in html:
        raise ValueError("Anatomiespiegel index already integrated")
    html = html.replace('<link rel="stylesheet" href="./mirror-ui.css">', '<style id="arm-style" media="not all">'+style+'</style>'+imports+'<link rel="stylesheet" href="./mirror-ui.css">', 1)
    html = html.replace('<script type="module">', '<template id="arm-mode">'+markup+'</template><script type="module">', 1)
    index.write_text(html)
    # Backward compatibility for already shared bookmarks; no distinct arm UI.
    (lab/'arm.html').write_text('<!doctype html><html lang="nl"><meta charset="utf-8"><title>Anatomiespiegel</title><link rel="canonical" href="./?body=arm"><meta http-equiv="refresh" content="0;url=./?body=arm"><a href="./?body=arm">Open Anatomiespiegel</a></html>')

def build_arm(atlas: Path, cache: Path | None = None):
    lab = atlas / 'labs/anatomiespiegel'
    output = lab / 'arm'
    output.mkdir(parents=True, exist_ok=True)
    models = atlas / 'models'
    extract_hand(lab/'index.html',output/'hand-meshes.json')
    manifest = {'description':'Genuine atlas reference meshes, not a medical model of the camera subject; both sides, neutral reference pose.', 'layers':[]}
    for system in BASE_NAMES:
        report = extract(models/f'{system}.glb', output/f'arm-{system}.glb',system)
        manifest['layers'].append(report)
    (output/'arm-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    subprocess.run([sys.executable,str(Path(__file__).parent/'anatomiespiegel_arm/rig_reference.py'),str(models),str(output/'arm-rig-reference.json')],check=True)
    for asset in json.loads((SOURCE/'arm-assets.lock.json').read_text())['assets']:
        path = lab/asset['path']; path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(locked_bytes(asset,cache))
    integrate_mirror(lab)
    for name in ('arm.mjs','arm-registration.mjs','arm-deformation.mjs','hand-registration.mjs','arm-assets.lock.json'):
        shutil.copyfile(SOURCE/name,lab/name)
    shutil.copyfile(SOURCE.parents[1]/'guide.js', lab/'atlas-guide.mjs')
    for source,name in [(atlas/'NOTICE.txt','atlas-NOTICE.txt'),(atlas/'LICENSE.txt','atlas-LICENSE.txt'),(models/'License.txt','atlas-model-License.txt')]:
        shutil.copyfile(source,output/name)
    print('Arm reference extraction and locked runtime ready; live registration not certified.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--atlas',type=Path,required=True);p.add_argument('--cache',type=Path);a=p.parse_args();build_arm(a.atlas,a.cache)
