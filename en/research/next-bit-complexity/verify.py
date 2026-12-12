#!/usr/bin/env python3
"""Replay the published finite checks and compare the entire JSON result."""
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parent
result = subprocess.run(
    [sys.executable, "-E", str(root / "reproduce.py")],
    check=True, capture_output=True, text=True,
)
actual = json.loads(result.stdout)
expected = json.loads((root / "finite-results.json").read_text(encoding="utf-8"))
if actual != expected:
    raise SystemExit("FAIL: finite results differ from the archived result")
print("PASS: complete finite-check JSON matches the archived result.")
