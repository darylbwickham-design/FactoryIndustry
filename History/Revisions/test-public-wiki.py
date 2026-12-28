from pathlib import Path
import re, json, ast
W=Path('Developer/Wiki')
file=lambda f:f.read_text(encoding='utf-8-sig')
s='\n'.join(file(f) for f in W.glob('*.md'))
assert not re.search(r'([a-z]:[\\/]users|/users/|[A-Z]:\\|\.qa/|ghp_|github_pat_|private key|local_username|@DESCRIPTORS@|BLOB/Developer|SRC/Public|WIKI/Setup\))',s)
urls=set(re.findall(r'\]\((https?://[^)]+)\)',s))
for t in urls:
 if '/wiki/' in t: assert (W/(t.split('/wiki/')[1]+'.md')).is_file(),t
 elif '/blob/' in t:
  sha,path=t.split('/blob/')[1].split('/',1)
  assert sha=='6ce25f073aac99a1e51ad7d7cf663bcdbbbc4201' and Path(path).is_file(),t
 elif '/tree/' in t:assert t.endswith('/development-0.4.5') or t.endswith('6ce25f073aac99a1e51ad7d7cf663bcdbbbc4201/Source/FactoryIndustry/Public'),t
 else:print(t)
for t in (W/'examples/api-1.1').iterdir():
 assert file(t).strip() in s,t
 if t.suffix=='.json':assert json.loads(file(t))==json.loads(file(W.parent/t.name))
for f in W.glob('*.md'):assert file(f).count(chr(96)*3)%2==0
h=Path('Source/FactoryIndustry/Public')
for f in ['IndustryProviderRegistry','IndustryProviderTypes','IndustryProducerCompatibility']:
 header=file(h/(f+'.h')).split('\nprivate:')[0]
 for k in re.findall(r'UPROPERTY\([^\n]*\)\s+[\w<>:]+\s+(\w+)',header)+re.findall(r'(?:bool|void|FName|FIndustryProfileState|TArray<\w+>) (\w+)\(',header):
  assert k in s,k
for t in json.loads(file(W.parent/'motion-presets.json')):assert t['preset'] in s
keys=re.findall(r'TEXT\("(Desc_\w+)"\)',file(h.parent/'Private/IndustryNativeRoles.inl'))
assert len(keys)==20 and all(file(W/'Profiles.md').count(k)>=1 and k in file(W/'Catalogue.md') for k in keys)
for t in json.loads(file(W.parent/'Authoring/buildings.json')):
 assert 'AIndustryPlant'+t['id'] in file(W/'Catalogue.md')
print('OK',len(urls),'distinct links',len(list(W.glob('*.md'))),'documents')

