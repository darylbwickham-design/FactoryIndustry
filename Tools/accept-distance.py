"""Accept only reloaded and independently verified Industry distance assets."""
from pathlib import Path
from collections import defaultdict
import hashlib
import json
import re
import shutil
import sys

root=Path(__file__).resolve().parents[1]
work=root/'.qa/distance'
sdk=root.parent.parent/'.stage/sdk' if '--existing-sdk' in sys.argv else root/'.qa/Author'
stage=sdk/'Mods/FactoryIndustry/Content/Works'
target=root/'Content/Works'
audit=work/'verified'
assert stage.resolve()==stage and target.resolve()==target and stage!=target
def digest(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for block in iter(lambda:f.read(1<<20),b''):
            h.update(block)
    return h.hexdigest()
def read(name):
    return json.loads((work/(name+'.json')).read_text(encoding='utf8'))
def lines(path):
    raw=path.read_bytes()
    return raw.decode('utf16' if raw.startswith(b'\xff\xfe') else 'utf-8-sig').splitlines()
def write(p,data):
    p.write_bytes((json.dumps(data,indent=2)+'\n').encode('utf8'))
runs=lines(audit/'IndustryAudit.txt')
assert len(runs)==875 and all(s.startswith('PASS ') for s in runs)
assert 'PASS 80 distance assemblies' in runs
for key in ['IndustryFittings','IndustryWalkways','IndustryNativePorts','IndustryNativeVolumes']:
    assert lines(work/'scan'/(key+'.txt'))==lines(audit/(key+'.txt')),key
assert sorted(lines(work/'geometry/Components.txt'))==sorted(lines(audit/'IndustryInspection/Components.txt'))
survey=read('survey')
changes=read('reduced')
before=read('triangles')
baked=[s.split() for s in lines(work/'baked.txt')]
assert len(baked)==80 and sorted(read('imported'))==sorted(s[0] for s in baked)
assert len(changes)==272 and len(survey)==1251
# Asset-level comparisons include LOD0 positions, normals, UVs, indices and vertex counts.
report=defaultdict(list)
levels={}
for line in lines(audit/'IndustryDistance.txt'):
    key,mesh,*counts=line.split('|')
    chain=list(map(int,counts))
    assert chain[0]==before[mesh] and min(chain)>0 and (len(chain)>1 or chain[0]<192),(mesh,chain)
    assert len(chain)==len(changes.get(mesh,survey[mesh])['vertices']),mesh
    assert all(b<a for a,b in zip(chain,chain[1:])),(mesh,chain)
    assert levels.setdefault(mesh,chain)==chain
    report[key].append(chain)
assert set(levels)==set(survey)
for name in changes:
    f=name+'.bin'
    assert digest(work/'geometry'/f)==digest(audit/'IndustryInspection'/f),'LOD0 changed '+name
# UE exports TGA rows bottom-up. Normalize orientation and compare the four
# channels, including coverage, depth, paint and normals, against the bake.
def pixels(path):
    data=path.read_bytes()
    assert len(data)==4194322 and data[2]==2 and data[16]==32
    raw=data[18:]
    return raw if data[17]&32 else b''.join(raw[i:i+4096] for i in range(len(raw)-4096,-1,-4096))
assert pixels(work/'roundtrip.tga')==pixels(work/('T_FI_Distance_'+baked[0][0]+'.tga'))
machines=[]
todo={'M_FI_Distance','SM_FI_DistanceCard'}|set(changes)
for key,parts,tri,x,y,z,span,minimum in baked:
    assert 'PASS distance mesh and impostor '+key in runs
    todo.update(['MI_FI_Distance_'+key,'T_FI_Distance_'+key])
    counts=report[key]
    full=sum(q[0] for q in counts)
    low=sum(q[-1] for q in counts)
    assert 0<low<full and int(minimum)>3
    machines.append(dict(id=key,sourceTriangles=int(tri),captureParts=int(parts),
                         componentTriangles=full,lastLOD=low,minimumViewCoverage=int(minimum),
                         center=[float(x),float(y),float(z)],span=float(span)))
assert len(todo)==434 and len(report)==80
rows=[]
for name in sorted(todo):
    assert re.fullmatch(r'\w+',name)
    p=stage/(name+'.uasset')
    q=target/p.name
    assert p.resolve()==p and q.resolve()==q and p.is_file() and p.stat().st_nlink==1
    assert not q.exists() or q.stat().st_nlink==1
    asset=digest(p)
    if name in changes:
        r=changes[name]
        assert r['asset']==asset and digest(work/'original'/p.name)==r['original']
        assert q.is_file() and digest(q) in {asset,r['original']}
        extra={'original':r['original'],'triangles':levels[name],'screens':r['screens']}
    else:
        assert not q.exists() or digest(q)==asset,name
        d=p.read_bytes()
        assert all(tag.encode(enc) not in d for tag in ('\\Users\\','/Users/') for enc in ('ascii','utf-16le')),p.name
        extra={}
    rows.append(dict(name=name,asset=asset,**extra))
print('Verified',len(report),'assemblies,',len(levels),'meshes,',len(rows),'packages')
print('All component LOD0 vs coarsest',sum(s['componentTriangles'] for s in machines),sum(s['lastLOD'] for s in machines))
if '--accept' in sys.argv:
    for row in rows:
        filename=row['name']+'.uasset'
        shutil.copyfile(stage/filename,target/filename)
        assert digest(target/filename)==row['asset']
    write(root/'Developer/distance-assets.json',rows)
    write(root/'Developer/Verification/distance.json',dict(
        assemblies=machines,views=128,atlasSize=1024,cardTriangles=2,editorAssertions=len(runs),
        scope='Reopened component geometry and offline atlas checks. Runtime performance and transitions unmeasured.'))
    content={p.relative_to(root/'Content').as_posix():digest(p) for p in sorted((root/'Content').rglob('*')) if p.is_file()}
    assert len(content)==2980
    sha=hashlib.sha256(json.dumps(content,sort_keys=True,separators=(',',':')).encode()).hexdigest()
    write(root/'Developer/Verification/content.json',{'packages':len(content),'sha256':sha})
