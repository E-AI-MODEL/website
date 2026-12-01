"""Verify the multi-target adapter differs only by its recorded source substitutions."""
import ast, hashlib, json
from pathlib import Path
p=Path(__file__).resolve().parent
raw=(p/"fire_particle_pilot.py").read_bytes()
blob=hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()
assert blob=="28fc8443816600f8bb0b2551bdf6fff236aff72f",blob
source=raw.decode()
patch=json.loads((p/"MULTI-SOURCE-PATCH.json").read_text())
modified=source
for change in patch["substitutions"]:
    assert modified.count(change["before"])==1
    modified=modified.replace(change["before"],change["after"],1)
actual=(p/"fire_multi_pilot.py").read_text()
assert modified==actual,"adapter not reproduced"
a={x.name:ast.dump(x,include_attributes=False) for x in ast.parse(source).body if isinstance(x,ast.FunctionDef)}
b={x.name:ast.dump(x,include_attributes=False) for x in ast.parse(actual).body if isinstance(x,ast.FunctionDef)}
assert set(a)==set(b)
changed=sorted(k for k in a if a[k]!=b[k])
assert changed==["main","shard_preflight"],changed
print("FROZEN_ADAPTER_VERIFIED",json.dumps({"source_blob":blob,"changed_functions":changed,"unchanged_functions":len(a)-len(changed),"substitutions":len(patch["substitutions"])}))
