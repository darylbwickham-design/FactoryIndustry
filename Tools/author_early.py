"""Persist the process pass only in Factory Industry's isolated editor copy."""
from pathlib import Path
import hashlib
import json
import re
import unreal as u

module = Path(__file__).resolve().parents[1]
project = Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir())).resolve()
if project != (module / ".qa/Author").resolve():
    raise RuntimeError("Incorrect project")
work = module / ".qa/early"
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
for f in (module / "Developer/process-assets.json", cache):
    if f.is_file():
        previous.update({r["name"]: r for r in json.loads(f.read_text())})
rows = json.loads((work / "index.json").read_text())
def digest(f):
    return hashlib.sha256(f.read_bytes()).hexdigest() if f.is_file() else None

metals = [(0.29, 0.32, 0.34), (0.64, 0.65, 0.61), (0.72, 0.31, 0.15), (0.19, 0.21, 0.24)]
labels = {6: "M_FI_TapStream", 8: "M_FI_Bath", **{i: "M_FI_Chill" + str(i) for i in range(9, 13)}}
before = {}
for name in list(labels.values()) + ["M_FI_AlloyPool"] + [r["name"] for r in rows]:
    if not re.fullmatch(r"(SM|M_FI)_\w+", name) or name in before:
        raise ValueError(name)
    f = folder / (name + ".uasset")
    old = previous.get(name, {})
    base = digest(origin / f.name)
    if f.resolve() != f or (f.exists() and f.stat().st_nlink != 1) or digest(f) not in (base, old.get("asset")):
        raise RuntimeError("Unexpected stage content " + name)
    if name.startswith("SM_") and (base is None or not f.is_file()):
        raise RuntimeError("Missing part " + name)
    before[name] = base

def record(name, source, mat, **info):
    entry = dict(name=name, asset=digest(folder / (name + ".uasset")), material=mat.get_path_name(),
                 original=previous.get(name, {}).get("original", before[name]), source=source, **info)
    if not entry["asset"]:
        raise RuntimeError("Missing write " + name)
    report.append(entry)
    previous[name] = entry
    cache.write_text(json.dumps(list(previous.values()), indent=2))

def effect(i, name):
    # CPD 14 is normalised time only on the liquid buffers. On the rigid
    # blank it is a cooling fraction. No world clock, per-frame MID or light.
    if i == 6:
        code = """float radius = max(0.1,length(Model.xy));
float travel = Model.z*0.046 + Front*37.0;
float2 side = Model.xy/radius;
float ripple = 0.35*sin(1.23*travel+side.y*6.0)+0.15*sin(2.47*travel+side.x*4.1);
float f = 0.5+0.28*sin(7.0*side.x+3.0*side.y+ripple)+0.22*sin(4.2*side.y+travel*0.54);
float shell = saturate((radius-4.5)*0.19);
return float3(3.75+0.61*f,0.71+0.46*f,0.043+0.1*f)*(1.0-0.15*shell);"""
    elif i == 8:
        code = """float r = length(Model.xy - float2(6.0,0.0));
float pulse = (1.0-smoothstep(0.37,0.43,Front))*exp(-0.033*r);
float wave = 0.22*sin(0.52*r-198.0*Front)+0.18;
return float3(3.9,0.87,0.08)+pulse*wave*float3(0.54,0.84,0.33);"""
    else:
        code = """float2 u = abs((Model.xy-float2(60.0,0.0))/float2(60.0,32.0));
float skin = max(max(u.x,u.y),1.0-Model.z/35.0);
float fleck = sin(Model.x*0.44+sin(Model.y*0.31))*sin(Model.y*0.18+Model.x*0.095);
float core = 1.0-smoothstep(0.02,0.68,1.05*Front-0.43*(1.0-skin)+0.043*fleck);
return float3(3.9,0.87,0.08)*core*core + float3(1.8,0.09,0.005)*core*(1.0-core);"""
    if i == 24:
        code = code.replace("float2(60.0,0.0)", "float2(0.0,0.0)").replace("float2(60.0,32.0)", "float2(74.0,41.0)").replace("Model.z/35.0", "Model.z/38.0")
    albedo = metals[i - 9] if 9 <= i <= 12 else metals[0]
    signature = hashlib.sha256((code + str(albedo)).encode()).hexdigest()
    f = folder / (name + ".uasset")
    if f.is_file():
        known = previous.get(name, {})
        if known.get("asset") != digest(f) or known.get("source") != signature:
            raise RuntimeError("Material changed, check graph " + name)
        mat = u.load_asset(directory + name)
    else:
        mat = tools.create_asset(name, directory[:-1], u.Material, u.MaterialFactoryNew())
        def expr(cls, **kw):
            x = g.create_material_expression(mat, cls, -600, 0)
            for k, v in kw.items():
                x.set_editor_property(k, v)
            return x
        pos = expr(u.MaterialExpressionLocalPosition)
        amount = expr(u.MaterialExpressionScalarParameter, parameter_name="ProcessFraction",
                      use_custom_primitive_data=True, primitive_data_index=14)
        pins = []
        for key in ("Model", "Front"):
            pin = u.CustomInput()
            pin.set_editor_property("input_name", key)
            pins.append(pin)
        glow = expr(u.MaterialExpressionCustom, code=code, output_type=u.CustomMaterialOutputType.CMOT_FLOAT3, inputs=pins)
        assert g.connect_material_expressions(pos, "", glow, "Model")
        assert g.connect_material_expressions(amount, "", glow, "Front")
        assert g.connect_material_property(glow, "", u.MaterialProperty.MP_EMISSIVE_COLOR)
        color = expr(u.MaterialExpressionConstant3Vector, constant=u.LinearColor(*albedo, 1))
        assert g.connect_material_property(color, "", u.MaterialProperty.MP_BASE_COLOR)
        for prop, value in [(u.MaterialProperty.MP_ROUGHNESS, .43 if i >= 9 else .24), (u.MaterialProperty.MP_METALLIC, .84)]:
            assert g.connect_material_property(expr(u.MaterialExpressionConstant, r=value), "", prop)
        g.layout_material_expressions(mat)
        g.recompile_material(mat)
        assert library.save_loaded_asset(mat, False)
    record(name, signature, mat)
    return mat

special = {"SM_Drive_Hearth_" + str(i): effect(i, label) for i, label in labels.items()}
special["SM_Drive_Alloypot_24"] = effect(24, "M_FI_AlloyPool")
for i in [8, 9, 10, 11, 12, 19, 20, 21, 22, 23]:
    special["SM_Drive_Alloypot_" + str(i)] = u.load_asset(directory + "M_FI_Pour")
if not all(special.values()):
    raise RuntimeError("Missing process material")
beam = u.load_asset(directory + "M_FI_Beam")
if not beam:
    raise RuntimeError("Missing beam material")
for i in range(7, 11):
    special["SM_Drive_Accelerator_" + str(i)] = beam
for row in rows:
    name = row["name"]
    target = folder / (name + ".uasset")
    asset = u.load_asset(directory + name)
    f = work / "Raw" / (name + ".json")
    if not asset or digest(f) != row["sha256"]:
        raise RuntimeError("Invalid source " + name)
    finish = special.get(name, paint)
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
    if name == "SM_DPRefitToolbench":
        # Half floats merged U on 12 small curved bevel triangles. Preserve
        # authored UVs on this body only. Leave the tangent basis intact.
        cfg = editor.get_lod_build_settings(asset, 0)
        key = next((k for k in dir(cfg) if "full_precision" in k), "bUseFullPrecisionUVs")
        if not cfg.get_editor_property(key):
            cfg.set_editor_property(key, True)
            editor.set_lod_build_settings(asset, 0, cfg)
            if not library.save_loaded_asset(asset, False):
                raise RuntimeError("Cannot save precision " + name)
        if not editor.get_lod_build_settings(asset, 0).get_editor_property(key):
            raise RuntimeError("Precision failed " + name)
        if editor.get_lod_count(asset) != lods or collision != asset.get_editor_property("body_setup").get_editor_property("collision_trace_flag"):
            raise RuntimeError("Precision changed collision or LOD count " + name)
    record(name, row["sha256"], asset.get_material(0), triangles=row["triangles"], lods=lods)
    if last.get("source") != row["sha256"]:
        u.SystemLibrary.collect_garbage()
(work / "import.json").write_text(json.dumps(report, indent=2))
u.log("Industry process pass complete")
