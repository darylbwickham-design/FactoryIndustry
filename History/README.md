# Factory Industry historical source and editable models

This archive branch descends from [development snapshot 6ce25f0](https://github.com/darylbwickham-design/FactoryIndustry/tree/6ce25f073aac99a1e51ad7d7cf663bcdbbbc4201). Use the development branch for current work. Files here are historical inputs, including superseded experiments and retired parts. No build, release or gameplay compatibility is implied.

## Find a revision

Search these JSON indexes for the machine or filename. The keys are logical snapshot paths. Identical files share a single location, so **use the file field** even if the logical folder appears incomplete. Locations are relative to this branch's repository root.

- [Sources.json](Sources.json) covers source, tools, package snapshots, motion and import data. PreRefit is the earlier assembly pass. Authoring and ConnectionPass contain only the plugin's own files from authoring workspaces. Handoff and RestoreTrial record old source bundles and restore checks. Revisions includes UV fixes, early tooling, frame and connected deck work. Notes preserves design records, whose temporary preview links may have expired.
- [Models.json](Models.json) covers the editable mesh JSON revisions and the pre-refit binary geometry inputs for the 80-machine roster. Trial folders contain intermediate variations.
- [Additional.json](Additional.json) covers prior viewer tools and documentation plus the walk and links deck inputs.

## Recover files

Use a separate folder. A normal Git checkout of this branch includes every indexed payload. To fetch just one, open the indexed file on this branch and download its raw contents. Decompress files ending in .gz once. The bytes and SHA-256 fields refer to uncompressed data. For a package named with a digest suffix, remove the suffix when restoring its original .uasset name. Do not copy the whole History directory into a game or plugin.

From a checkout root, run the following with Python 3 to extract a single example. Change the index and key to select another version.

```python
import gzip, hashlib, json
from pathlib import Path

records = json.loads(Path("History/Models.json").read_text(encoding="utf-8"))
key = next(k for k in records if k.startswith("Geometry/frame/Raw/"))
entry = records[key]
source = Path(entry["file"])
data = source.read_bytes()
if source.suffix == ".gz":
    data = gzip.decompress(data)
assert len(data) == entry["bytes"]
assert hashlib.sha256(data).hexdigest() == entry["sha256"]
with Path(Path(key).name).open("xb") as out:
    out.write(data)
```

Seven legacy icons and textures have length-preserving placeholders in their import path metadata for privacy. Their original SHA-256 values are recorded separately. The private path map is intentionally offline. Where needed for exact restoration, replace the placeholder bytes with the original path bytes from that map and verify the original digest. One historical wiki checker uses a generic username instead of a personal name.

The archive excludes engine and game files, builds, cooked packages, browser profiles, transient inspection output, personal paths and credentials. Historical tools may depend on files or layouts that no longer exist. Review before use.

