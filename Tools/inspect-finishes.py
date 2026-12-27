"""Only the Industry material instances referenced by our moving components."""
from pathlib import Path
import json
from base64 import b64encode
import unreal as u

module = Path(__file__).resolve().parents[1]
project = Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir())).resolve()
assert project == (module / ".qa/Author").resolve()
out = module / ".qa/early/finishes"
out.mkdir(parents=True, exist_ok=True)
mapping = {}
for line in (project / 'Saved/IndustryInspection/Components.txt').read_text(encoding='utf-8-sig').splitlines():
    name = line.split('|')[2]
    if name in mapping or not name.startswith(('SM_Drive_', 'SM_Goods', 'SM_Feed')):
        continue
    mesh = u.load_asset('/FactoryIndustry/Works/' + name)
    if not mesh:
        continue
    mat = mesh.get_material(0).get_name()
    key = 'T_DPfinish' if mat == 'M_DPStock' else 'T_' + mat[3:] + 'Finish' if mat.startswith('MI_HWDrive') else ''
    mapping[name] = key
for key in sorted(set(mapping.values()) - {''}):
    file = out / (key + '.png')
    if file.exists():
        continue
    task = u.AssetExportTask()
    task.object = u.load_asset('/FactoryIndustry/Works/' + key)
    task.filename = str(file)
    task.automated = True
    task.prompt = False
    task.replace_identical = True
    if not task.object or not u.Exporter.run_asset_export_task(task):
        raise RuntimeError('Cannot inspect ' + key)
for key in sorted(set(mapping.values()) - {''}):
    data = b64encode((out / (key + '.png')).read_bytes()).decode('ascii')
    (out / (key + '.js')).write_text('window.industryInspectionPNG="data:image/png;base64,' + data + '";')
(out / "mapping.json").write_text(json.dumps(mapping))

