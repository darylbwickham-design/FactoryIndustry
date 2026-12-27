"""Rebuild only UV precision on parts found to round adjacent UVs together."""
from pathlib import Path
import hashlib
import math
import json
import re
import unreal as u

module = Path(__file__).resolve().parents[1]
project = Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir())).resolve()
if project != (module / '.qa/Author').resolve():
    raise RuntimeError('Expected private authoring project')
queue = json.loads((module / 'Developer/Verification/uv-targets.json').read_bytes())
library = u.EditorAssetLibrary
editor = u.get_editor_subsystem(u.StaticMeshEditorSubsystem) or u.get_default_object(u.StaticMeshEditorSubsystem)
log = module / '.qa/foundry/precision-repair.json'
previous = {r['name']: r for r in json.loads(log.read_bytes())} if log.exists() else {}
probe = module / '.qa/foundry/precision.json'
stage = {r['name']: r['asset'] for r in json.loads(probe.read_bytes())} if probe.exists() else {}
def repair(mesh):
    dyn = u.DynamicMesh()
    opts = u.GeometryScriptCopyMeshFromAssetOptions()
    _, status = u.GeometryScript_AssetUtils.copy_mesh_from_static_mesh(mesh, dyn, opts, u.GeometryScriptMeshReadLOD())
    if status != u.GeometryScriptOutcomePins.SUCCESS:
        raise ValueError('Read ' + str(mesh))
    query = u.GeometryScript_MeshQueries
    uv_query = getattr(query, next(n for n in dir(query) if n.replace('_','')=='gettriangleuvs'))
    set_uv = getattr(u.GeometryScript_UVs, next(n for n in dir(u.GeometryScript_UVs) if n.replace('_','')=='setmeshtriangleuvs'))
    corrected = 0
    for face in range(dyn.get_triangle_count()):
        a, b, c, valid = uv_query(dyn, 0, face)
        if not valid:
            raise ValueError('Missing primary UV')
        if abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)) >= 1e-12:
            continue
        valid, A, B, C = query.get_triangle_positions(dyn, face)
        if not valid:
            raise ValueError('Missing face')
        pts = [(p.x,p.y,p.z) for p in (A,B,C)]
        vals = [(p.x,p.y) for p in (a,b,c)]
        # Use the existing longest texture edge as the grain direction.
        pairs = [(0,1,2),(1,2,0),(2,0,1)]
        i,j,k = max(pairs,key=lambda p:(math.dist(vals[p[0]],vals[p[1]]),math.dist(pts[p[0]],pts[p[1]])))
        length = math.dist(pts[i],pts[j])
        d = math.dist(vals[i],vals[j])
        dx,dy = ((vals[j][m]-vals[i][m])/d for m in (0,1)) if d else (1.,0.)
        base = [pts[j][m]-pts[i][m] for m in range(3)]
        side = [pts[k][m]-pts[i][m] for m in range(3)]
        along = sum(x*y for x,y in zip(base,side)) / length
        perp = math.sqrt(sum((x-along*y/length)**2 for x,y in zip(side,base)))
        # Preserve the atlas cell and the centroid. Use the local physical
        # aspect ratio with a small positive minimum for sub-millimetre faces.
        d = max(d,min(.00032*length,.00065),.00004)
        h = max(.000015,min(.0005,perp*d/length))
        x = max(0,min(d,along*d/length))
        mid = [sum(p[m] for p in vals)/3 for m in (0,1)]
        old = vals[:]
        for new, start in [((0.,0.),i),((d,0.),j),((x,h),k)]:
            t,s = new[0]-(x+d)/3,new[1]-h/3
            vals[start] = (mid[0]+t*dx-s*dy,mid[1]+t*dy+s*dx)
        # Some legacy material islands already straddle a cell boundary.
        # Constrain each corner to its own previous cell, including seams.
        for m in (0,1):
            for n in range(3):
                lo = math.floor(old[n][m]*8)/8.
                v = list(vals[n])
                v[m] = min(lo+.125-1e-6, max(lo+1e-6, v[m]))
                vals[n] = tuple(v)
        tri = u.GeometryScriptUVTriangle(*(u.Vector2D(*v) for v in vals))
        _, ok = set_uv(dyn, 0, face, tri, True)
        if not ok:
            raise ValueError('Failed UV insert')
        corrected += 1
    if corrected:
        write = u.GeometryScriptCopyMeshToAssetOptions()
        write.replace_materials = False
        write.enable_recompute_tangents = True
        _, status = u.GeometryScript_AssetUtils.copy_mesh_to_static_mesh(dyn, mesh, write, u.GeometryScriptMeshWriteLOD())
        if status != u.GeometryScriptOutcomePins.SUCCESS:
            raise ValueError('Failed mesh write')
    return corrected
for row in queue:
    name = row['name']
    if not re.fullmatch(r'SM_(Drive|Feed0|Goods0)_\w+_\d+', name):
        raise ValueError(name)
    target = project / 'Mods/FactoryIndustry/Content/Works' / (name+'.uasset')
    if target.resolve() != target or target.stat().st_nlink != 1:
        raise ValueError(name)
    digest = hashlib.sha256(target.read_bytes()).hexdigest()
    if previous.get(name, {}).get('asset') == digest:
        continue
    if digest not in (row['base'], stage.get(name)):
        raise ValueError('Stale source ' + name)
    mesh = library.load_asset('/FactoryIndustry/Works/'+name)
    corrected = repair(mesh)
    cfg = editor.get_lod_build_settings(mesh, 0)
    key = next((k for k in dir(cfg) if 'full_precision' in k), 'bUseFullPrecisionUVs')
    if not cfg.get_editor_property(key):
        cfg.set_editor_property(key, True)
        editor.set_lod_build_settings(mesh, 0, cfg)
    if not library.save_loaded_asset(mesh, False):
        raise ValueError('Failed save ' + name)
    if not editor.get_lod_build_settings(mesh, 0).get_editor_property(key):
        raise ValueError('Precision failed ' + name)
    previous[name] = dict(name=name,asset=hashlib.sha256(target.read_bytes()).hexdigest(),
                          corrected=corrected,original=row["base"], material=mesh.get_material(0).get_path_name())
    log.write_text(json.dumps(list(previous.values()),indent=2))
    u.log('Industry full precision ' + name)
