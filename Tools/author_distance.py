"""Headless editor actions for Factory Industry. Work on a staged plugin only."""
from pathlib import Path
import hashlib
import json
import re
import unreal as u

root = Path(__file__).resolve().parents[1]
work = root / '.qa/distance'
sdk = Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir())).resolve()
if sdk not in (root / '.qa/Author', root.parent.parent / '.stage/sdk') or not work.is_dir():
    raise RuntimeError('An existing SDK and the Industry staging folder are required')
folder = sdk / 'Mods/FactoryIndustry/Content/Works'
if folder.resolve() != folder or folder == (root / 'Content/Works').resolve():
    raise RuntimeError('Unexpected output location')
base = '/FactoryIndustry/Works/'
lib = u.EditorAssetLibrary
tools = u.AssetToolsHelpers.get_asset_tools()
ed = u.get_editor_subsystem(u.StaticMeshEditorSubsystem) or u.get_default_object(u.StaticMeshEditorSubsystem)
u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous([base.rstrip('/')], True)
mode = re.search(r'-IndustryDistance=(\w+)', u.SystemLibrary.get_command_line()).group(1)

def load(path):
    obj = u.load_asset(path)
    if not obj:
        raise RuntimeError('Missing ' + path)
    return obj

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def write(name, data):
    (work / name).write_text(json.dumps(data, indent=2), encoding='utf8')

def inspect(mesh):
    lods = ed.get_lod_count(mesh)
    return dict(vertices=[mesh.get_num_vertices(i) for i in range(lods)],
                screens=[round(float(x), 7) for x in ed.get_lod_screen_sizes(mesh)][:lods],
                material=mesh.get_material(0).get_path_name(),
                collision=str(mesh.get_editor_property('body_setup').get_editor_property('collision_trace_flag')))

def survey():
    roster = {row['id'] for row in json.loads((root/'Developer/catwalk-routes.json').read_text())}
    rows = [s.split('|') for s in (work/'geometry/Components.txt').read_text(encoding='utf-8-sig').splitlines()]
    names = sorted({r[2] for r in rows if r[0] in roster and (folder/(r[2]+'.uasset')).is_file()})
    info = {n: inspect(load(base+n)) for n in names}
    write('survey.json', info)
    tex = load('/FactoryParts/Works/T_Earlyfinish')
    task = u.AssetExportTask()
    task.object, task.filename = tex, str(work/'Early.tga')
    task.automated = task.replace_identical = True
    task.prompt = False
    assert u.Exporter.run_asset_export_task(task)
    u.log('Industry survey completed ' + str(len(info)))

if mode == 'survey':
    survey()


def reduce_meshes():
    plan = json.loads((work/'reductions.json').read_text())
    initial = json.loads((work/'survey.json').read_text())
    results = {}
    for name, levels in sorted(plan.items()):
        assert re.fullmatch(r'SM_\w+', name) and len(levels) in (2,3,4)
        path = folder/(name+'.uasset')
        original = work/'original'/path.name
        assert path.resolve()==path and path.stat().st_nlink==1 and original.is_file()
        assert sha(original)==sha(root/'Content/Works'/path.name)
        asset = load(base+name)
        before = initial[name]
        if sha(path)==sha(original):
            entries = []
            for ratio,screen in levels:
                entry = u.StaticMeshReductionSettings()
                entry.set_editor_property('percent_triangles',ratio)
                entry.set_editor_property('screen_size',screen)
                entries.append(entry)
            opt = u.StaticMeshReductionOptions()
            opt.set_editor_property('auto_compute_lod_screen_size',False)
            opt.set_editor_property('reduction_settings',entries)
            assert ed.set_lods(asset,opt)>=0,name
            assert lib.save_loaded_asset(asset,False),name
        data=inspect(asset)
        assert all(data[k]==before[k] for k in ('material','collision')),name
        assert data['vertices'][0]==before['vertices'][0],(name,before,data)
        assert len(data['vertices'])==len(levels) and min(data['vertices'])>0,(name,data)
        assert data['vertices'][-1]<data['vertices'][0],(name,data)
        assert all(abs(a[1]-b)<.0001 for a,b in zip(levels,data['screens'])),(name,data)
        results[name]=dict(data,asset=sha(path),original=sha(original))
        if len(results)%25==0:
            u.log('Industry reduced '+str(len(results)))
    write('reduced.json',results)

if mode == 'reduce':
    reduce_meshes()


# A single BC7 atlas. Upper half holds finish and coverage. Lower half
# holds tangent normal XY, signed paint weight and front depth.
def create_material(texture):
    name='M_FI_Distance'
    g=u.MaterialEditingLibrary
    if lib.does_asset_exist(base+name):
        m=load(base+name)
        g.delete_all_material_expressions(m)
    else:
        m=tools.create_asset(name,base[:-1],u.Material,u.MaterialFactoryNew())
    m.set_editor_property('blend_mode',u.BlendMode.BLEND_MASKED)
    m.set_editor_property('opacity_mask_clip_value',.31)
    m.set_editor_property('two_sided',True)
    def node(cls,**kw):
        obj=g.create_material_expression(m,cls,-600,0)
        for k,v in kw.items():
            obj.set_editor_property(k,v)
        return obj
    def link(a,b,pin,output=''):
        assert g.connect_material_expressions(a,output,b,pin),pin
    def custom(code,kind,**args):
        pins=[]
        for n in args:
            pin=u.CustomInput()
            pin.set_editor_property('input_name',n)
            pins.append(pin)
        obj=node(u.MaterialExpressionCustom,code=code,output_type=kind,inputs=pins)
        for n,v in args.items():
            link(v,obj,n)
        return obj
    vec2=u.CustomMaterialOutputType.CMOT_FLOAT2
    vec3=u.CustomMaterialOutputType.CMOT_FLOAT3
    vec4=u.CustomMaterialOutputType.CMOT_FLOAT4
    atlas=node(u.MaterialExpressionTextureObjectParameter,parameter_name='Atlas',texture=texture,
               sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
    uv=node(u.MaterialExpressionTextureCoordinate)
    direction=node(u.MaterialExpressionTransform,
        transform_source_type=u.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_WORLD,
        transform_type=u.MaterialVectorCoordTransform.TRANSFORM_TANGENT)
    link(node(u.MaterialExpressionCameraVectorWS),direction,'')
    def cpd(name,index):
        return node(u.MaterialExpressionScalarParameter,parameter_name=name,
                    use_custom_primitive_data=True,primitive_data_index=index)
    view=cpd('Capture',0)
    # Calc parallax only inside this tile. A slightly off-axis ray must
    # never leak color or opacity from the next elevation.
    coords=custom("""
float2 cell=float2(fmod(round(Sector),16.0),floor(round(Sector)/16.0));
float2 p=clamp(Tex,0.008,0.992);
float4 aux=Texture2DSampleLevel(Sheet,SheetSampler,(cell+p)/16.0+float2(0,.5),0);
float2 delta=Ray.xy/max(.80,Ray.z);
// A clear texel has zero stored depth. It is not a back surface.
// Suppress large shifts at silhouette discontinuities to avoid ghost edges.
float2 shift=delta*(aux.a-.5)*smoothstep(.025,.16,aux.a);
float4 testDepth=Texture2DSampleLevel(Sheet,SheetSampler,(cell+clamp(p+shift,.008,.992))/16.0+float2(0,.5),0);
shift*=1.0-smoothstep(.07,.17,abs(testDepth.a-aux.a));
return (cell+clamp(p+shift,0.008,0.992))/16.0;
""",vec2,Sheet=atlas,Tex=uv,Sector=view,Ray=direction)
    rgb=custom("return Texture2DSampleLevel(Sheet,SheetSampler,Coord,0);",vec4,Sheet=atlas,Coord=coords)
    data=custom("return Texture2DSampleLevel(Sheet,SheetSampler,Coord+float2(0,.5),0);",
                vec4,Sheet=atlas,Coord=coords)
    color=custom("""
float3 raw=pow(max(Pigment.rgb,float3(0,0,0)),2.2);
float mask=Aux.b*2-1;
float3 paint=mask>0?float3(P0,P1,P2):float3(S0,S1,S2);
float3 reference=mask>0?float3(.85,.29,.048):float3(.001,.106,.128);
float variation=clamp(dot(raw,float3(.25,.65,.1))/dot(reference,float3(.25,.65,.1)),.45,1.6);
return lerp(raw,paint*variation,Enabled*saturate((abs(mask)-.035)*1.04));
""",vec3,Pigment=rgb,Aux=data,Enabled=cpd('Tinted',1),
        P0=cpd('PrimaryR',2),P1=cpd('PrimaryG',3),P2=cpd('PrimaryB',4),
        S0=cpd('SecondaryR',5),S1=cpd('SecondaryG',6),S2=cpd('SecondaryB',7))
    normal=custom('float2 n=Aux.xy*2-1;return normalize(float3(n,sqrt(max(.02,1-dot(n,n)))));',
                  vec3,Aux=data)
    alpha=custom('return Pigment.a;',u.CustomMaterialOutputType.CMOT_FLOAT1,Pigment=rgb)
    for output,prop in [(color,u.MaterialProperty.MP_BASE_COLOR),(alpha,u.MaterialProperty.MP_OPACITY_MASK),
                        (normal,u.MaterialProperty.MP_NORMAL),(node(u.MaterialExpressionConstant,r=.61),u.MaterialProperty.MP_ROUGHNESS)]:
        assert g.connect_material_property(output,'',prop)
    g.layout_material_expressions(m)
    g.recompile_material(m)
    assert lib.save_loaded_asset(m,False)
    return m

def make_card(mat):
    name='SM_FI_DistanceCard'
    if lib.does_asset_exist(base+name):
        return load(base+name)
    # Winding faces +X, texture U points along +Y and V points down.
    asset=lib.duplicate_asset(base+'SM_Drive_Breaker_1',base+name)
    mesh=u.DynamicMesh()
    buf=u.GeometryScriptSimpleMeshBuffers()
    buf.vertices=[u.Vector(0,y,z) for y,z in [(-50,50),(50,50),(50,-50),(-50,-50)]]
    buf.normals=[u.Vector(1,0,0) for i in range(4)]
    buf.triangles=[u.IntVector(0,1,2),u.IntVector(0,2,3)]
    buf.uv0=[u.Vector2D(x,y) for x,y in [(0,0),(1,0),(1,1),(0,1)]]
    buf.uv1=buf.uv0
    u.GeometryScript_MeshEdits.append_buffers_to_mesh(mesh,buf)
    options=u.GeometryScriptCopyMeshToAssetOptions()
    options.enable_recompute_tangents=True
    options.replace_materials=False
    _,result=u.GeometryScript_AssetUtils.copy_mesh_to_static_mesh(mesh,asset,options,u.GeometryScriptMeshWriteLOD())
    assert result==u.GeometryScriptOutcomePins.SUCCESS
    asset.set_material(0,mat)
    ed.remove_collisions(asset)
    assert lib.save_loaded_asset(asset,False)
    return asset

def make_sheet(key):
    name='T_FI_Distance_'+key
    path=work/(name+'.tga')
    if lib.does_asset_exist(base+name):
        tex=load(base+name)
    else:
        task=u.AssetImportTask()
        task.filename=str(path)
        task.destination_path=base[:-1]
        task.automated=True
        task.replace_existing=False
        task.save=False
        task.factory=u.TextureFactory()
        tools.import_asset_tasks([task])
        tex=load(base+name)
    tex.set_editor_property('srgb',False)
    tex.set_editor_property('compression_settings',u.TextureCompressionSettings.TC_BC7)
    tex.set_editor_property('mip_gen_settings',u.TextureMipGenSettings.TMGS_NO_MIPMAPS)
    tex.set_editor_property('filter',u.TextureFilter.TF_BILINEAR)
    tex.set_editor_property('never_stream',True)
    tex.set_editor_property('virtual_texture_streaming',False)
    tex.get_editor_property('asset_import_data').scripted_add_filename(name+'.tga',0,'FactoryIndustry')
    assert tex.blueprint_get_size_x()==1024 and tex.blueprint_get_size_y()==1024
    assert lib.save_loaded_asset(tex,False)
    return tex

def author_sheets():
    roster=[s.split()[0] for s in (work/'baked.txt').read_text().splitlines()]
    assert len(roster)==len(set(roster))==80
    built=[]
    parent=None
    for key in roster:
        assert re.fullmatch(r'\w+',key)
        tex=make_sheet(key)
        if not parent:
            task=u.AssetExportTask()
            task.object,task.filename=tex,str(work/'roundtrip.tga')
            task.automated=task.replace_identical=True
            task.prompt=False
            assert u.Exporter.run_asset_export_task(task)
            parent=create_material(tex)
            card=make_card(parent)
            assert ed.get_lod_count(card)==1 and card.get_num_vertices(0)==4
        name='MI_FI_Distance_'+key
        inst=(load(base+name) if lib.does_asset_exist(base+name) else
              tools.create_asset(name,base[:-1],u.MaterialInstanceConstant,u.MaterialInstanceConstantFactoryNew()))
        u.MaterialEditingLibrary.set_material_instance_parent(inst,parent)
        # The installed editor sets the texture but returns false unconditionally.
        # Check the actual value and check the persisted reference on the next load.
        u.MaterialEditingLibrary.set_material_instance_texture_parameter_value(inst,'Atlas',tex)
        u.MaterialEditingLibrary.update_material_instance(inst)
        assert u.MaterialEditingLibrary.get_material_instance_texture_parameter_value(inst,'Atlas')==tex,key
        assert lib.save_loaded_asset(inst,False)
        built.append(key)
        if len(built)%10==0:
            u.log('Industry impostors '+str(len(built)))
    write('imported.json',built)

if mode == 'sheets':
    author_sheets()
