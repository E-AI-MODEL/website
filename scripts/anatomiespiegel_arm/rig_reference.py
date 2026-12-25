#!/usr/bin/env python3
"""Read exact atlas reference joint origins; not calibrated human pivots."""
import argparse,hashlib,json,math,struct,pathlib
p=argparse.ArgumentParser();p.add_argument('source',type=pathlib.Path);p.add_argument('output',type=pathlib.Path);a=p.parse_args()
def load(name):
 b=(a.source/name).read_bytes();n=struct.unpack_from('<I',b,12)[0];return json.loads(b[20:20+n]),hashlib.sha256(b).hexdigest()
js,jh=load('joints.glb');sk,sh=load('skeletal.glb')
result={'coordinate_system':'source atlas world coordinates, meters/model scale; origins not biomechanically calibrated','sources':{'joints.glb':jh,'skeletal.glb':sh},'sides':{}}
for side in ('r','l'):
 entries={}
 for label,s,root in [('shoulder','Articular capsule of glenohumeral joint',js),('elbow','Articular capsule of elbow joint',js),('wrist','Articular capsule of radiocarpal joint',js),('palm_index_reference','Second metacarpal bone',sk),('palm_pinky_reference','Fifth metacarpal bone',sk)]:
  name=f'{s}.{side}';i,node=next((i,n) for i,n in enumerate(root['nodes']) if n['name']==name);assert not any(i in n.get('children',[]) for n in root['nodes']);entries[label]={'id':name,'xyz':node['translation']}
 entries['upper_length']=math.dist(entries['shoulder']['xyz'],entries['elbow']['xyz']);entries['forearm_length']=math.dist(entries['elbow']['xyz'],entries['wrist']['xyz']);result['sides'][side]=entries
assert abs(result['sides']['r']['upper_length']-result['sides']['l']['upper_length'])<1e-6
assert abs(result['sides']['r']['forearm_length']-result['sides']['l']['forearm_length'])<1e-6
a.output.write_text(json.dumps(result,indent=2)+'\n')
print('Source exact reference joint IDs found for both arms; mirrored lengths consistent')
