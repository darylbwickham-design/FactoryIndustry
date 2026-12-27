"""Persist the frame pass only in Factory Industry's isolated editor copy."""
from pathlib import Path
import hashlib
import json
import re
import unreal as u

module = Path(__file__).resolve().parents[1]
project = Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir())).resolve()
if project != (module / ".qa/Author").resolve():
    raise RuntimeError("Incorrect project")
work = module / ".qa/frame"
folder = project / "Mods/FactoryIndustry/Content/Works"
origin = module / "Content/Works"
directory = "/FactoryIndustry/Works/"
library = u.EditorAssetLibrary
u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(["/FactoryIndustry/Works"], True)
editor = u.get_editor_subsystem(u.StaticMeshEditorSubsystem) or u.get_default_object(u.StaticMeshEditorSubsystem)
paint = library.load_asset("/FactoryParts/Works/MI_EarlyPaint")
if not paint:
    raise RuntimeError("Missing paint")
g = u.MaterialEditingLibrary
tools = u.AssetToolsHelpers.get_asset_tools()
cache = work / "partial.json"
report = []
previous = {}
for f in (module / "Developer/frame-assets.json", cache):
    if f.is_file():
        previous.update({r["name"]: r for r in json.loads(f.read_text())})
rows = json.loads((work / "index.json").read_text())
def digest(f):
    return hashlib.sha256(f.read_bytes()).hexdigest() if f.is_file() else None

before = {}
for row in rows:
    name = row["name"]
    if not re.fullmatch(r"SM_[A-Za-z0-9_]+", name) or name in before:
        raise RuntimeError(name)
    f = folder / (name + ".uasset")
    old = previous.get(name, {})
    stage = digest(f)
    base = digest(origin / f.name)
    if f.resolve() != f or not base or not stage or f.stat().st_nlink != 1 or stage not in (base,old.get("asset")):
        raise RuntimeError("Unexpected body in stage " + name)
    before[name] = base
def record(name, source, mat, **info):
    entry = dict(name=name, asset=digest(folder / (name + ".uasset")), material=mat.get_path_name(),
                 original=previous.get(name, {}).get("original", before[name]), source=source, **info)
    if not entry["asset"]:
        raise RuntimeError("Missing write " + name)
    report.append(entry)
    previous[name] = entry
    cache.write_text(json.dumps(list(previous.values()), indent=2))
for row in rows:
    name = row["name"]
    target = folder / (name + ".uasset")
    asset = u.load_asset(directory + name)
    f = work / "Raw" / (name + ".json")
    if not asset or digest(f) != row["sha256"]:
        raise RuntimeError("Invalid source " + name)
    finish = asset.get_material(0)
    last = previous.get(name, {})
    lods = editor.get_lod_count(asset)
    collision = asset.get_editor_property("body_setup").get_editor_property("collision_trace_flag")
    if not (last.get("source") == row["sha256"] and last["asset"] == digest(target)
            and asset.get_material(0) == finish and last["lods"] == lods):
        spec = json.loads(f.read_bytes())
        mesh = u.DynamicMesh()
        values = u.GeometryScriptSimpleMeshBuffers()
        values.vertices = [u.Vector(*v) for v in spec["v"]]
        values.normals = [u.Vector(*n) for n in spec["n"]]
        values.triangles = [u.IntVector(*t) for t in spec["tri"]]
        values.uv0 = [u.Vector2D(*uv) for uv in spec["uv"]]
        values.uv1 = [u.Vector2D(*uv) for uv in spec["uv1"]]
        u.GeometryScript_MeshEdits.append_buffers_to_mesh(mesh, values)
        if mesh.get_triangle_count() != row["triangles"]:
            raise RuntimeError("Triangle loss on " + name)
        options = u.GeometryScriptCopyMeshToAssetOptions()
        options.enable_recompute_tangents = True
        options.replace_materials = False
        _, status = u.GeometryScript_AssetUtils.copy_mesh_to_static_mesh(mesh, asset, options, u.GeometryScriptMeshWriteLOD())
        if status != u.GeometryScriptOutcomePins.SUCCESS:
            raise RuntimeError("Cannot import " + name)
        if asset.get_material(0) != finish:
            asset.set_material(0, finish)
        if editor.get_lod_count(asset) != lods or collision != asset.get_editor_property("body_setup").get_editor_property("collision_trace_flag"):
            raise RuntimeError("Collision/LOD changed " + name)
        if not asset.get_material(0) or asset.get_material(0) != finish:
            raise RuntimeError("Material assignment failed on " + name)
        if not library.save_loaded_asset(asset, False):
            raise RuntimeError("Cannot save " + name)
        u.log("Industry saved " + name)
    record(name, row["sha256"], asset.get_material(0), triangles=row["triangles"], lods=lods)
    if last.get("source") != row["sha256"]:
        u.SystemLibrary.collect_garbage()
(work / "import.json").write_text(json.dumps(report, indent=2))
u.log("Industry frame pass complete")
