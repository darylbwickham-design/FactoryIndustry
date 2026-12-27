"""Import only the new service steel in Industry's isolated editor project."""
from pathlib import Path
import hashlib
import json
import re
import unreal as u

module = Path(__file__).resolve().parents[1]
project = Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir())).resolve()
if project != (module / ".qa/Author").resolve():
    raise RuntimeError("Private stage required")
work = module / ".qa/walk"
folder = project / "Mods/FactoryIndustry/Content/Works"
library = u.EditorAssetLibrary
u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(["/FactoryIndustry/Works"], True)
editor = u.get_editor_subsystem(u.StaticMeshEditorSubsystem) or u.get_default_object(u.StaticMeshEditorSubsystem)
paint = library.load_asset("/FactoryParts/Works/MI_EarlyPaint")
if not paint:
    raise RuntimeError("Missing shared finish")
report, previous = [], {}
cache = work / "partial.json"
for manifest in (module / "Developer/walk-assets.json", cache):
    if manifest.exists():
        previous.update({r["name"]:r for r in json.loads(manifest.read_text())})
for row in json.loads((work / "index.json").read_text()):
    name = row["name"]
    if not re.fullmatch(r"SM_FI_Walk_[A-Za-z0-9]+",name):
        raise ValueError(name)
    package = "/FactoryIndustry/Works/" + name
    target = folder / (name + ".uasset")
    old = previous.get(name,{})
    if target.resolve() != target or (target.exists() and (target.stat().st_nlink != 1 or
            hashlib.sha256(target.read_bytes()).hexdigest() != old.get("asset"))):
        raise RuntimeError("Unrecognised target " + name)
    data = (work / "Raw" / (name + ".json")).read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    if target.exists() and old.get("source") == digest:
        report.append(old)
        continue
    if not target.exists() and not library.duplicate_asset("/FactoryIndustry/Works/SM_FI_Service_DPLimeSlaker", package):
        raise RuntimeError("Missing LOD template")
    asset = u.load_asset(package)
    spec = json.loads(data)
    mesh = u.DynamicMesh()
    values = u.GeometryScriptSimpleMeshBuffers()
    values.vertices = [u.Vector(*v) for v in spec["v"]]
    values.normals = [u.Vector(*n) for n in spec["n"]]
    values.triangles = [u.IntVector(*t) for t in spec["tri"]]
    values.uv0 = [u.Vector2D(*uv) for uv in spec["uv"]]
    values.uv1 = values.uv0
    u.GeometryScript_MeshEdits.append_buffers_to_mesh(mesh,values)
    if mesh.get_triangle_count() != row["triangles"]:
        raise RuntimeError("Mesh loss " + name)
    options = u.GeometryScriptCopyMeshToAssetOptions()
    options.enable_recompute_tangents = True
    options.replace_materials = False
    _, result = u.GeometryScript_AssetUtils.copy_mesh_to_static_mesh(mesh, asset, options, u.GeometryScriptMeshWriteLOD())
    if result != u.GeometryScriptOutcomePins.SUCCESS:
        raise RuntimeError("Cannot author " + name)
    asset.set_material(0,paint)
    body = asset.get_editor_property("body_setup")
    body.set_editor_property("collision_trace_flag",u.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
    if not library.save_loaded_asset(asset,False):
        raise RuntimeError("Cannot save " + name)
    item = dict(name=name, triangles=row["triangles"], lods=editor.get_lod_count(asset), source=digest,
                asset=hashlib.sha256(target.read_bytes()).hexdigest(),material=asset.get_material(0).get_path_name())
    report.append(item)
    previous[name]=item
    cache.write_text(json.dumps(list(previous.values()),indent=2))
    u.log("Saved walkway " + name)
    if len(report) % 12 == 0:
        u.SystemLibrary.collect_garbage()
(work / "import.json").write_text(json.dumps(report, indent=2))
u.log("Industry catwalk import complete")

