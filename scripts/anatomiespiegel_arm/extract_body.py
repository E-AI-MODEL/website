#!/usr/bin/env python3
"""Select torso and leg structures from the existing atlas for the Anatomiespiegel.

Geometry is copied byte for byte by extract_arm.extract. Reproductive organs and
fine skin, lymph and bursa structures are left out: this is a public school tool.
"""
import json, math, pathlib, re, struct
from .extract_arm import extract, read_glb

SIDED = ('l', 'r')
RIBS = [f'{n} rib' for n in ('First','Second','Third','Fourth','Fifth','Sixth','Seventh','Eighth','Ninth','Tenth','Eleventh','Twelfth')]
CARTILAGE = [f'Costal cartilage of {n} rib' for n in ('first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth')]
VERTEBRAE = ['Atlas (C1)','Axis (C2)'] + [f'Vertebra C{i}' for i in range(3,8)] + [f'Vertebra T{i}' for i in range(1,13)] + [f'Vertebra L{i}' for i in range(1,6)]
BODY = {
 'torso': {
  'skeletal': RIBS + CARTILAGE + VERTEBRAE + ['Manubrium of sternum','Body of sternum','Xiphoid process','Clavicle','Scapula','Hip bone','Sacrum','Coccyx'],
  'muscular': ['Clavicular head of pectoralis major muscle','Sternocostal head of pectoralis major muscle','(Abdominal part of pectoralis major muscle)','Serratus anterior muscle','Rectus abdominis muscle','Internal abdominal oblique muscle','Latissimus dorsi muscle','Ascending part of trapezius muscle','Transverse part of trapezius muscle','Descending part of trapezius muscle','Sternocleidomastoid muscle','Longissimus thoracis muscle','Quadratus lumborum muscle','Psoas major','Iliacus muscle','Acromial part of deltoid muscle','Clavicular part of deltoid muscle','Scapular spinal part of deltoid muscle','Gluteus maximus muscle','Gluteus medius muscle','Tensor fasciae latae'],
  'cardiovascular': ['Left ventricle','Right ventricle','Left atrium','Right atrium','Left coronary artery','Right coronary artery','Anterior interventricular artery','Ascending aorta','Aortic arch','Thoracic aorta','Abdominal aorta','Superior vena cava','Inferior vena cava (thoracic part)','Inferior vena cava (abdominal part)','Pulmonary trunk','Bifurcation of pulmonary trunk','Left pulmonary artery','Right pulmonary artery','Left inferior pulmonary vein','Left superior pulmonary vein','Right inferior pulmonary vein','Right superior pulmonary vein','Brachiocephalic trunk','Left common carotid artery','Right common carotid artery','Internal carotid artery','External carotid artery','Internal jugular vein','Left subclavian artery','Right subclavian artery','Left subclavian vein','Right subclavian vein','Left brachiocephalic vein','Right brachiocephalic vein','Coeliac trunk','Superior mesenteric artery','Left renal artery','Right renal artery','Left renal vein','Right renal vein','Hepatic portal vein','Common iliac artery','External iliac artery','Internal iliac artery','Common iliac vein','External iliac vein','Internal iliac vein'],
  'nervous': ['White matter of spinal cord','Intercostal nerves','Vagus nerve (X)','Sympathetic trunk','Roots of brachial plexus','Superior trunk of brachial plexus','Middle trunk of brachial plexus','Inferior trunk of brachial plexus'],
  'visceral': ['Superior lobe of left lung','Inferior lobe of left lung','Superior lobe of right lung','Middle lobe of right lung','Inferior lobe of right lung','Trachea','Left main bronchus','Right main bronchus','Oesophagus','Stomach','Duodenum','Jejunum','Ascending colon','Transverse colon','Descending colon','Sigmoid colon','Liver','Gallbladder','Pancreas','Kidney','Suprarenal gland','Urinary bladder','Thyroid gland'],
  'lymphatic': ['Spleen'],
 },
 'legs': {
  'skeletal': ['Femur','Patella','Tibia','Fibula','Talus','Calcaneus','Navicular bone','Cuboid bone','Medial cuneiform bone','Intermediate cuneiform bone','Lateral cuneiform bone', re.compile(r'.*(metatarsal bone|phalanx of .* (toe|foot)).*\.[lr]$')],
  'muscular': ['Rectus femoris muscle','Vastus lateralis muscle','Vastus medialis muscle','Vastus intermedius muscle','Sartorius muscle','Gracilis muscle','Adductor longus','Adductor magnus','Long head of biceps femoris','Short head of biceps femoris','Semitendinosus muscle','Semimembranosus muscle','Medial head of gastrocnemius','Lateral head of gastrocnemius','Soleus muscle','Calcaneal tendon','Tibialis anterior muscle','Tibialis posterior muscle','Fibularis longus muscle','Fibularis brevis muscle'],
  'cardiovascular': ['Femoral artery','Femoral vein','Deep femoral artery','Popliteal artery','Popliteal vein','Anterior tibial artery','Posterior tibial artery','Anterior tibial veins','Posterior tibial veins','Great saphenous vein','Small saphenous vein'],
  'nervous': ['Femoral nerve','Sciatic nerve','Tibial nerve','Common fibular nerve','Deep fibular nerve','Superficial fibular nerve','Saphenous nerve'],
 },
}

def resolve(nodes, wanted):
    """Exact atlas names, with both sides when the structure is paired."""
    names, known = set(), {n['name'] for n in nodes if 'mesh' in n}
    for item in wanted:
        found = {n for n in known if item.fullmatch(n)} if isinstance(item, re.Pattern) else {n for n in (item, f'{item}.l', f'{item}.r') if n in known}
        if not found:
            raise ValueError(f'Atlas structure not found: {item}')
        names |= found
    return names

def origins(models, output):
    """Joint origins of the same atlas pose that the meshes use."""
    joints = {n['name']: n['translation'] for n in read_glb(models/'joints.glb')[1]['nodes'] if 'translation' in n}
    _, bones, _ = read_glb(models/'skeletal.glb')
    def ankle(side):
        node = next(n for n in bones['nodes'] if n['name'] == f'Talus.{side}')
        box = bones['accessors'][bones['meshes'][node['mesh']]['primitives'][0]['attributes']['POSITION']]
        t, s = node.get('translation', [0, 0, 0]), node.get('scale', [1, 1, 1])
        x, y, z, w = node.get('rotation', [0, 0, 0, 1])
        v = [s[i]*(box['min'][i]+box['max'][i])/2 for i in range(3)]
        c = [2*(y*v[2]-z*v[1]), 2*(z*v[0]-x*v[2]), 2*(x*v[1]-y*v[0])]
        r = [v[0]+w*c[0]+y*c[2]-z*c[1], v[1]+w*c[1]+z*c[0]-x*c[2], v[2]+w*c[2]+x*c[1]-y*c[0]]
        return [t[i]+r[i] for i in range(3)]
    result = {'legs': {}, 'torso': {}}
    for side in SIDED:
        hip, knee = joints[f'Articular capsule of hip joint.{side}'], joints[f'Articular capsule of knee joint.{side}']
        # Same field names as the arm: three joints in a row, two segments.
        result['legs'][side] = {'shoulder': {'xyz': hip}, 'elbow': {'xyz': knee}, 'wrist': {'xyz': ankle(side)}}
        result['torso'][side] = {'shoulder': joints[f'Articular capsule of glenohumeral joint.{side}'], 'hip': hip}
        thigh, shank = math.dist(hip, knee), math.dist(knee, ankle(side))
        assert .35 < thigh < .5 and .3 < shank < .5, (side, thigh, shank)
    (output/'body-reference.json').write_text(json.dumps(result, indent=1)+'\n')

def extract_body(models: pathlib.Path, output: pathlib.Path):
    output.mkdir(parents=True, exist_ok=True)
    manifest = {'description': 'Genuine atlas reference meshes in the neutral reference pose, not a model of the person on camera.', 'layers': []}
    for region, systems in BODY.items():
        for system, wanted in systems.items():
            source = models/f'{system}.glb'
            names = resolve(read_glb(source)[1]['nodes'], wanted)
            report = extract(source, output/f'{region}-{system}.glb', system, names)
            manifest['layers'].append({**{k: report[k] for k in ('system','source','source_sha256','output','output_sha256','output_bytes','geometry_verified')}, 'region': region, 'structures': sorted(names)})
    origins(models, output)
    (output/'body-manifest.json').write_text(json.dumps(manifest, indent=1)+'\n')
    return manifest
