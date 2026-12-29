"""Restore editable Industry inputs in a NEW sandbox without touching a live project."""
import argparse
import gzip
import hashlib
import json
import re
import shutil
from pathlib import Path

module = Path(__file__).resolve().parents[1]
source = module / "Developer/Authoring"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("destination", type=Path, help="New directory for a standalone generator workspace")
args = parser.parse_args()
root = args.destination.resolve()
root.mkdir(parents=True, exist_ok=False)
tools = root / "Reference/PreGrid/mods/OvertimeDev/Tools"
shutil.copytree(source / "Art", tools / "Art")
shutil.copyfile(source / "buildings.json", tools / "buildings.json")
(tools / "catalog.cjs").write_text("module.exports={buildings:require('./buildings.json')};\n", encoding="ascii")
base = root / "IndustryGrid"
shutil.copytree(source / "Baseline", base / "baseline-043/FactoryIndustry/Source/FactoryIndustry/Private")
raw = base / "ModelQA/Raw"
raw.mkdir(parents=True)
shutil.copy(source / "clearance.json", raw.parent)
hashes = json.loads((source / "GridSources.json").read_bytes())
for name, digest in hashes.items():
    if not re.fullmatch(r"SM_\w+\.json", name):
        raise ValueError(name)
    data = gzip.decompress((source / "Grid" / (name + ".gz")).read_bytes())
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("CAD input mismatch " + name)
    (raw / name).write_bytes(data)
(root / "QA").mkdir()
shutil.copy(source / "factory-building-mappings-corrected.json", root / "QA")
target = root / "Modules/FactoryIndustry"
for folder in ("Source", "Tools", "Content"):
    shutil.copytree(module / folder, target / folder,
                    ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
dev = target / "Developer"
(dev / "Verification").mkdir(parents=True)
for item in (module / "Developer").glob("*.json"):
    shutil.copy(item, dev)
for name in ("uv-targets.json", "uv-precision.json", "surfaces.json", "content.json", "offline.json"):
    shutil.copy(module / "Developer/Verification" / name, dev / "Verification")
for doc in ("AUTHORING.md", "PROVIDERS.md", "VERIFYING.md"):
    shutil.copy(module / "Developer" / doc, dev)
shutil.copy(module / "README.md", target)
shutil.copy(module / "FactoryIndustry.uplugin", target)
print(f"Restored {len(hashes)} grid sources. Working module: {target}")
