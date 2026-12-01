"""Regression for the frozen diagnostic protocol; no astronomical scores."""
import diagnostic as D
D.lock()
for field in ("no_selection","no_bayes_factor_between_datasets"):
    D.P["metrics"][field]=False
    try:
        D.lock()
    except ValueError as e:
        assert str(e)=="diagnostic scope", str(e)
    else:
        raise AssertionError("disabled diagnostic safeguard accepted: "+field)
    finally:
        D.P["metrics"][field]=True
D.P["covariance"]["no_pooled_families"]=False
try:
    D.lock()
except ValueError as e:
    assert str(e)=="diagnostic scope", str(e)
else:
    raise AssertionError("pooled likelihood accepted")
finally:
    D.P["covariance"]["no_pooled_families"]=True
D.lock()
print("WP4e original plan accepted; all three disabled safeguards rejected.")
