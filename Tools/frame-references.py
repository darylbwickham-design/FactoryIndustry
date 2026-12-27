"""Private read-only reference measurements. Never export game geometry."""
import unreal as u
from pathlib import Path
import json
root = Path(__file__).resolve().parents[1]
project = Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir())).resolve()
if project != (root / ".qa/Author").resolve():
    raise RuntimeError("Private project required")
base = project / "Content/FactoryGame/Buildable/Factory"
out = []
for group in ("AssemblerMk1","ConstructorMk1","SmelterMk1","ManufacturerMk1","FoundryMk1","Blender","OilRefinery","Packager","GeneratorCoal","GeneratorFuel","GeneratorNuclear","OilPump","WaterPump","HadronCollider","Converter","QuantumEncoder","FrackingSmasher","FrackingExtractor"):
    for f in (base/group/"Mesh").glob("*.uasset"):
        if not f.stem.startswith(("SM_",group+"_")):
            continue
        name = "/Game/" + f.relative_to(project/"Content").with_suffix("").as_posix()
        obj = u.load_asset(name)
        if not isinstance(obj,u.StaticMesh):
            continue
        size = obj.get_bounds().box_extent
        row = dict(folder=group,mesh=f.stem,extent=[2*size.x,2*size.y,2*size.z],
                   verts=obj.get_num_vertices(0),lods=obj.get_num_lods())
        out.append(row)
        u.log("Reference " + str(row))
(root/".qa/frame/sdk.json").write_text(json.dumps(out,indent=2))

