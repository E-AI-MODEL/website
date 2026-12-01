"""Regression for the singular case kind / plural configuration count."""
from copy import deepcopy
import extension as E
original=deepcopy(E.PLAN)
assert E.gate()=={"block":48,"sensitivity":72,"synthetic":34}
for key in ("blocks","sensitivity","synthetic","total"):
    try:
        E.PLAN["counts"][key]+=1
        try:
            E.gate()
        except ValueError as exc:
            assert str(exc)=="case counts",str(exc)
        else:
            raise AssertionError("wrong count accepted: "+key)
    finally:
        E.PLAN=deepcopy(original)
print("Correct plan accepted; 4 incorrect count controls rejected.")
