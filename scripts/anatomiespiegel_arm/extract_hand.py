"""Reuse the pinned, pre-normalized X-Ray Mirror hand meshes (existing attribution).
Called only after build_mirror validated the source mesh payload hashes.
"""
import base64, json, re
from pathlib import Path

def extract_hand(source: Path, output: Path):
    html=source.read_text()
    def field(name):
        return re.search(rf'<script id="{name}" type="[^"]+">(.*?)</script>',html,re.S)[1]
    meta=json.loads(field('meshmeta'))
    data=base64.b64decode(field('meshdata'),validate=True)
    names={'hand_palm'}|{f'hand_b_{a}_{a+1}' for start in (1,5,9,13,17) for a in range(start,start+3)}
    subset=[];blob=bytearray()
    for mesh in meta['meshes']:
        if mesh['name'] not in names:continue
        row=dict(mesh)
        for offset,size in [('offV',mesh['nv']*6),('offI',mesh['ni']*2)]:
            payload=data[mesh[offset]:mesh[offset]+size]
            assert len(payload)==size
            row[offset]=len(blob);blob+=payload
        subset.append(row)
    assert len(subset)==len(names) and {m['name'] for m in subset}==names
    output.write_text(json.dumps({'meshes':subset,'data':base64.b64encode(blob).decode(),'demoHand':meta['demoHand']},separators=(',',':'))+'\n')
