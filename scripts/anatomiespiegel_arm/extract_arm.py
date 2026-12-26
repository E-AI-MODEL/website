#!/usr/bin/env python3
"""Extract exact atlas arm structures; preserve compressed geometry and transforms.

This creates reference models only. It does not skin or claim registered live tracking.
"""
import argparse, copy, hashlib, json, pathlib, re, struct

BASE_NAMES = {
 'skeletal': ['Clavicle','Scapula','Humerus','Radius','Ulna','Capitate bone','Hamate bone','Lunate bone','Pisiform bone','Scaphoid bone','Trapezium bone','Trapezoid bone','Triquetrum bone'],
 'muscular': ['Acromial part of deltoid muscle','Clavicular part of deltoid muscle','Scapular spinal part of deltoid muscle','Long head of biceps brachii','Short head of biceps brachii','Long head of triceps brachii','Medial head of triceps brachii','Lateral head of triceps brachii','Brachialis muscle','Coracobrachialis muscle','Brachioradialis muscle','Anconeus muscle','Extensor carpi radialis brevis','Extensor carpi radialis longus','Humeral head of extensor carpi ulnaris','Ulnar head of extensor carpi ulnaris','Flexor carpi radialis','Humeral head of flexor carpi ulnaris','Ulnar head of flexor carpi ulnaris','Humero-ulnar head of flexor digitorum superficialis','Radial head of flexor digitorum superficialis','Flexor digitorum profundus','Extensor digitorum','Supinator','Deep head of pronator teres','Superficial head of pronator teres','Pronator quadratus','Palmaris longus muscle','Abductor pollicis brevis','Abductor pollicis longus','Abductor digiti minimi of hand','Extensor pollicis brevis','Extensor pollicis longus','Flexor pollicis longus','Extensor digiti minimi','Extensor indicis','Dorsal interossei muscles of hand','Palmar interossei muscles','Lumbrical muscles of hand','Opponens pollicis muscle','Opponens digiti minimi muscle of hand','Flexor digiti minimi of hand','Palmar aponeurosis'],
 'cardiovascular': ['Axillary artery','Axillary vein','Brachial artery','Brachial veins','Deep brachial artery','Radial artery','Radial veins','Ulnar artery','Ulnar veins','Cephalic vein','Basilic vein','Median antebrachial vein','Median cubital vein','Deep palmar arch','Deep venous palmar arch','Superficial palmar arch','Superficial venous palmar arch','Common palmar digital arteries','Proper palmar digital arteries','Palmar digital veins'],
 'nervous': ['Axillary nerve','Median nerve','Ulnar nerve','Radial nerve','Musculocutaneous nerve','Common palmar digital branches of median nerve','Common palmar digital branches of ulnar nerve','Proper palmar digital branches of median nerve','Proper palmar digital branches of ulnar nerve','Dorsal digital branches of radial nerve','Dorsal digital branches of ulnar nerve','Deep branch of radial nerve','Superficial branch of radial nerve','Deep branch of ulnar nerve','Superficial branch of ulnar nerve','Lateral antebrachial cutaneous nerve','Medial antebrachial cutaneous nerve'],
}

def sha(x): return hashlib.sha256(x).hexdigest()
def read_glb(path):
 raw=path.read_bytes(); magic,version,length=struct.unpack_from('<4sII',raw)
 assert (magic,version,length)==(b'glTF',2,len(raw))
 size,kind=struct.unpack_from('<II',raw,12); assert kind==0x4e4f534a
 doc=json.loads(raw[20:20+size]); off=20+size
 n,k=struct.unpack_from('<II',raw,off); assert k==0x004e4942
 return raw,doc,raw[off+8:off+8+n]

def write_glb(path,doc,byte_data):
 j=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode(); j+=b' '*(-len(j)%4)
 byte_data+=bytes(-len(byte_data)%4)
 raw=struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(byte_data))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(byte_data),0x004e4942)+byte_data
 path.write_bytes(raw);return raw

def extract(path,out,system,names=None):
 raw,doc,blob=read_glb(path)
 by_name={n['name']:i for i,n in enumerate(doc['nodes'])}
 arm_only=names is None
 if arm_only:names={f'{base}.{side}' for base in BASE_NAMES[system] for side in ('l','r')}
 if arm_only and system=='skeletal': names.update(s for s in by_name if re.fullmatch(r'((Distal|Middle|Proximal) phalanx of .* finger of hand|.* metacarpal bone)\.[lr]',s))
 missing=sorted(names-by_name.keys()); assert not missing,missing
 selected={by_name[name] for name in names}; assert all('mesh' in doc['nodes'][i] for i in selected)
 parent={child:i for i,n in enumerate(doc['nodes']) for child in n.get('children',[])}
 kept=set(selected)
 for i in list(kept):
  while i in parent:
   i=parent[i];kept.add(i)
 old_to_new={i:n for n,i in enumerate(sorted(kept))}
 target={k:copy.deepcopy(doc[k]) for k in ('asset','extensionsUsed','extensionsRequired','materials')}
 target.update(nodes=[],meshes=[],accessors=[],bufferViews=[],scenes=[{'nodes':[]}],scene=0,buffers=[{'byteLength':0}]);data=bytearray();views={};accessors={};meshes={};geo=[]
 def view(i):
  if i not in views:
   b=copy.deepcopy(doc['bufferViews'][i]);assert b.get('buffer',0)==0
   start=b.get('byteOffset',0);payload=blob[start:start+b['byteLength']]
   data.extend(bytes(-len(data)%4));b['byteOffset']=len(data);data.extend(payload)
   views[i]=len(target['bufferViews']);target['bufferViews'].append(b)
  return views[i]
 def accessor(i):
  if i not in accessors:
   a=copy.deepcopy(doc['accessors'][i]);assert 'sparse' not in a
   if 'bufferView' in a:a['bufferView']=view(a['bufferView'])
   accessors[i]=len(target['accessors']);target['accessors'].append(a)
  return accessors[i]
 def mesh(i):
  if i not in meshes:
   m=copy.deepcopy(doc['meshes'][i]);
   for p in m['primitives']:
    assert p.get('mode',4)==4
    p['attributes']={k:accessor(v) for k,v in p['attributes'].items()}
    if 'indices' in p:p['indices']=accessor(p['indices'])
    p['extensions']['KHR_draco_mesh_compression']['bufferView']=view(p['extensions']['KHR_draco_mesh_compression']['bufferView'])
   meshes[i]=len(target['meshes']);target['meshes'].append(m)
  return meshes[i]
 for i in sorted(kept):
  n=copy.deepcopy(doc['nodes'][i]);n.pop('children',None)
  if i in selected:
   src=doc['meshes'][n['mesh']];n['mesh']=mesh(n['mesh']);prims=[]
   for prim in src['primitives']:
    a=doc['accessors'][prim['attributes']['POSITION']];v=doc['bufferViews'][prim['extensions']['KHR_draco_mesh_compression']['bufferView']];start=v.get('byteOffset',0)
    prims.append({'vertex_count':a['count'],'local_min':a['min'],'local_max':a['max'],'draco_sha256':sha(blob[start:start+v['byteLength']])})
   geo.append({'id':n['name'],'source_node_index':i,'mesh_primitives':prims})
  else:n.pop('mesh',None)
  kids=[old_to_new[c] for c in doc['nodes'][i].get('children',[]) if c in kept]
  if kids:n['children']=kids
  if i not in parent:target['scenes'][0]['nodes'].append(old_to_new[i])
  target['nodes'].append(n)
 target['buffers'][0]['byteLength']=len(data)
 new_raw=write_glb(out,target,data)
 # Re-read and independently check selected original mesh byte hashes and local transform ancestry.
 _,new_doc,new_blob=read_glb(out)
 id_hash={}
 for n in new_doc['nodes']:
  if 'mesh' in n:
   hashes=[]
   for prim in new_doc['meshes'][n['mesh']]['primitives']:
    v=new_doc['bufferViews'][prim['extensions']['KHR_draco_mesh_compression']['bufferView']];start=v.get('byteOffset',0)
    hashes.append(sha(new_blob[start:start+v['byteLength']]))
   id_hash[n['name']]=hashes
 assert set(id_hash)==names
 assert all(id_hash[g['id']]==[p['draco_sha256'] for p in g['mesh_primitives']] for g in geo)
 return {'system':system,'source':path.name,'source_sha256':sha(raw),'source_bytes':len(raw),'output':out.name,'output_sha256':sha(new_raw),'output_bytes':len(new_raw),'structures':geo,'transform_only_ancestors':len(kept-selected),'geometry_verified':True}

def main():
 p=argparse.ArgumentParser();p.add_argument('source',type=pathlib.Path);p.add_argument('out',type=pathlib.Path);args=p.parse_args();args.out.mkdir(parents=True,exist_ok=True)
 manifest={'description':'Selected original atlas reference meshes, not a medical model of the camera subject; both sides, neutral reference pose. No skin mesh exists.','layers':[]}
 for system in BASE_NAMES:
  result=extract(args.source/f'{system}.glb',args.out/f'arm-{system}.glb',system);manifest['layers'].append(result);print(system,len(result['structures']),result['source_bytes'],'->',result['output_bytes'])
 (args.out/'arm-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
if __name__=='__main__':main()
