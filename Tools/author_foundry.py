"""NullRHI commandlet entry point. May only author inside the private stage."""
from pathlib import Path
import hashlib
import json
import unreal as u

module = Path(__file__).resolve().parents[1]
project = Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir())).resolve()
if project != (module / ".qa/Author").resolve():
    raise RuntimeError("Refusing to author outside Industry's private SDK")
work = module / ".qa/foundry"
library = u.EditorAssetLibrary
editor = u.get_editor_subsystem(u.StaticMeshEditorSubsystem) or u.get_default_object(u.StaticMeshEditorSubsystem)
material = library.load_asset("/FactoryParts/Works/MI_EarlyPaint")
if not material:
    raise RuntimeError("Shared Industry palette missing")
report = []
cache = work / "partial.json"
previous = {}
for path in (module / "Developer/asset-manifest.json", work / "import.json", cache):
    if path.exists():
        previous.update({r["name"]: r for r in json.loads(path.read_text())})
g = u.MaterialEditingLibrary
tools = u.AssetToolsHelpers.get_asset_tools()
directory = "/FactoryIndustry/Works"
folder = project / "Mods/FactoryIndustry/Content/Works"
special = {}
for label, targets, albedo, emission in (
        ("M_FI_Pour", ["SM_Drive_Hearth_" + str(i) for i in (6, 7, 8)],
         (.85, .19, .025), (3.9, .87, .08)),
        ("M_FI_Beam", ["SM_Drive_Accelerator_" + str(i) for i in range(7, 11)],
         (.045, .28, .58), (.14, 2.72, 5.8))):
    # Emission lives only on the moving fronts. No point lights or material
    # instances per frame. Feed timing comes from each machine's production.
    asset_path = folder / (label + ".uasset")
    if asset_path.exists():
        old = previous.get(label)
        if not old or old["asset"] != hashlib.sha256(asset_path.read_bytes()).hexdigest():
            raise RuntimeError("Unrecognized effect material " + label)
        mat = library.load_asset(directory + "/" + label)
    else:
        mat = tools.create_asset(label, directory, u.Material, u.MaterialFactoryNew())
        for index, (prop, rgb) in enumerate(((u.MaterialProperty.MP_BASE_COLOR, albedo),
                                            (u.MaterialProperty.MP_EMISSIVE_COLOR, emission))):
            node = g.create_material_expression(mat, u.MaterialExpressionConstant3Vector, -480, index * 200)
            node.set_editor_property("constant", u.LinearColor(*rgb, 1))
            assert g.connect_material_property(node, "", prop)
        node = g.create_material_expression(mat, u.MaterialExpressionConstant, -480, 400)
        node.set_editor_property("r", 0.23)
        assert g.connect_material_property(node, "", u.MaterialProperty.MP_ROUGHNESS)
        g.layout_material_expressions(mat)
        g.recompile_material(mat)
        assert library.save_loaded_asset(mat, False)
    if not mat:
        raise RuntimeError("Missing effect material " + label)
    for target in targets:
        special[target] = mat
    entry = dict(name=label, asset=hashlib.sha256(asset_path.read_bytes()).hexdigest(), material=mat.get_path_name())
    previous[label] = entry
    report.append(entry)
    cache.write_text(json.dumps(list(previous.values()), indent=2))

for row in json.loads((work / "index.json").read_text()):
    name = "SM_" + row["key"]
    package = "/FactoryIndustry/Works/" + name
    target = project / "Mods/FactoryIndustry/Content/Works" / (name + ".uasset")
    if target.resolve() != target or (target.exists() and target.stat().st_nlink != 1):
        raise RuntimeError("Shared or redirected target " + name)
    moving = bool(row["drive"]) or name.startswith("SM_Drive_")
    if not target.exists():
        template = "/FactoryIndustry/Works/" + ("SM_Drive_Hearth_3" if moving else "SM_DPRefitHearth")
        if not library.duplicate_asset(template, package):
            raise RuntimeError("Missing mesh template " + template)
    asset = u.load_asset(package)
    if not asset:
        raise RuntimeError("Cannot reload " + package)
    data = (work / "Raw" / (name + ".json")).read_bytes()
    finish = special.get(name, material)
    old = previous.get(name)
    if (old and old["source"] == hashlib.sha256(data).hexdigest() and
            old["asset"] == hashlib.sha256(target.read_bytes()).hexdigest() and
            old["material"] == asset.get_material(0).get_path_name() == finish.get_path_name() and
            old["triangles"] == row["triangles"] and old["lods"] == editor.get_lod_count(asset)):
        report.append(old)
        continue
    spec = json.loads(data)
    mesh = u.DynamicMesh()
    values = u.GeometryScriptSimpleMeshBuffers()
    values.vertices = [u.Vector(*v) for v in spec["v"]]
    values.normals = [u.Vector(*n) for n in spec["n"]]
    values.triangles = [u.IntVector(*t) for t in spec["tri"]]
    values.uv0 = [u.Vector2D(*uv) for uv in spec["uv"]]
    values.uv1 = [u.Vector2D(*uv) for uv in spec.get("uv1", spec["uv"])]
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
    if not moving and not name.startswith(("SM_FI_Service_", "SM_FI_Blank", "SM_FI_Mount")):
        body = asset.get_editor_property("body_setup")
        body.set_editor_property("collision_trace_flag", u.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
    if not library.save_loaded_asset(asset, False):
        raise RuntimeError("Cannot save " + name)
    report.append(dict(name=name, triangles=row["triangles"], lods=editor.get_lod_count(asset),
        source=hashlib.sha256(data).hexdigest(), asset=hashlib.sha256(target.read_bytes()).hexdigest(),
        material=asset.get_material(0).get_path_name()))
    previous[name] = report[-1]
    cache.write_text(json.dumps(list(previous.values()), indent=2))
    u.log("Industry saved " + name)
    u.SystemLibrary.collect_garbage()
# Each casting has its own metal colour, with a single moving heat field.
# The primitive's X coordinates run from 0 to 120 cm, upstream to downstream.
g = u.MaterialEditingLibrary
tools = u.AssetToolsHelpers.get_asset_tools()
for number, metal in enumerate([(0.29, 0.32, 0.34), (0.64, 0.65, 0.61),
                                (0.72, 0.31, 0.15), (0.19, 0.21, 0.24)], 9):
    name = "M_Billet" + str(number)
    directory = "/FactoryIndustry/Works"
    package = directory + "/" + name
    part = "SM_Drive_Hearth_" + str(number)
    folder = project / "Mods/FactoryIndustry/Content/Works"
    if (folder / (name + ".uasset")).exists():
        # Do not delete editor-rooted graph nodes from an existing material
        # in a commandlet. Reuse only a verified, matching pair.
        for label in (name, part):
            file = folder / (label + ".uasset")
            row = previous.get(label)
            if not row or row["asset"] != hashlib.sha256(file.read_bytes()).hexdigest():
                raise RuntimeError("Check previously authored material and casting " + label)
            report.append(row)
        if u.load_asset(directory + "/" + part).get_material(0) != u.load_asset(package):
            raise RuntimeError("Casting binding changed " + part)
        continue
    mat = tools.create_asset(name, directory, u.Material, u.MaterialFactoryNew())
    def expr(cls, **props):
        node = g.create_material_expression(mat, cls, -600, 0)
        for key, value in props.items():
            node.set_editor_property(key, value)
        return node
    pos = expr(u.MaterialExpressionLocalPosition)
    front = expr(u.MaterialExpressionScalarParameter, parameter_name="ChillFront",
                 use_custom_primitive_data=True, primitive_data_index=14)
    pins = []
    for key in ("Model", "Front"):
        pin = u.CustomInput()
        pin.set_editor_property("input_name", key)
        pins.append(pin)
    code = """float x = saturate(Model.x / 120.0);
float heat = smoothstep(-0.24, 0.24, x - lerp(-0.25,1.25,Front));
return float3(3.9,0.87,0.08)*heat*heat + float3(1.8,0.09,0.005)*heat*(1.0-heat);"""
    glow = expr(u.MaterialExpressionCustom, code=code, output_type=u.CustomMaterialOutputType.CMOT_FLOAT3, inputs=pins)
    assert g.connect_material_expressions(pos, "", glow, "Model")
    assert g.connect_material_expressions(front, "", glow, "Front")
    assert g.connect_material_property(glow, "", u.MaterialProperty.MP_EMISSIVE_COLOR)
    albedo = expr(u.MaterialExpressionConstant3Vector, constant=u.LinearColor(*metal, 1))
    assert g.connect_material_property(albedo, "", u.MaterialProperty.MP_BASE_COLOR)
    for prop, value in [(u.MaterialProperty.MP_ROUGHNESS, .43), (u.MaterialProperty.MP_METALLIC, .84)]:
        assert g.connect_material_property(expr(u.MaterialExpressionConstant, r=value), "", prop)
    g.layout_material_expressions(mat)
    g.recompile_material(mat)
    assert library.save_loaded_asset(mat, False)
    mesh = library.load_asset(directory + "/" + part)
    mesh.set_material(0, mat)
    assert library.save_loaded_asset(mesh, False)
    for label in (name, part):
        file = project / "Mods/FactoryIndustry/Content/Works" / (label + ".uasset")
        report.append(dict(name=label, asset=hashlib.sha256(file.read_bytes()).hexdigest(), material=mat.get_path_name()))
    cache.write_text(json.dumps(report, indent=2))
(work / "import.json").write_text(json.dumps(report, indent=2))
u.log("Industry foundry import complete")
