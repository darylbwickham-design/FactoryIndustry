from pathlib import Path
import re,json
W=Path('Developer/Wiki')
def rd(f):return f.read_text(encoding='utf-8-sig')
base='https://github.com/darylbwickham-design/FactoryIndustry/wiki/'
def change(name,x,y):
 p=W/(name+'.md')
 s=rd(p)
 if y in s:return
 assert x in s,x
 p.write_text(s.replace(x,y),encoding='utf8')
change('Symbols','## Public declaration index','''## Rope routes, extraction and storage

RegisterPair on the UIndustryRopeRoutes world subsystem accepts two different non-null recipe classes. It records a symmetric pair, accepts the same pair again and rejects conflicting partners. ArePaired checks both directions. Call this once per world after resolving your own classes. This pairing neither unlocks a recipe nor connects terminals.

~~~cpp
#include "IndustryResourceMachines.h"
#include "Engine/World.h"

static bool PairLoads(UWorld* World, TSubclassOf<UFGRecipe> Send,
                      TSubclassOf<UFGRecipe> Receive)
{
    auto* Routes = World ? World->GetSubsystem<UIndustryRopeRoutes>() : nullptr;
    return Routes && Routes->RegisterPair(Send, Receive)
        && Routes->ArePaired(Send.Get(), Receive.Get());
}
~~~

Link requires two free terminals in one standalone authority world, at least 36 m horizontal separation, at most 600 m span and no more than 80% slope. Read Message on failure. Connected, RopeStatus, Held, Homebound and progress are observations. DisconnectSpan affects the actual connection.

InCompactReach uses 750 cm horizontal and 350 cm vertical limits for portable mode, 450 and 240 cm otherwise. LocalOreRecipes and FindPoweredNode depend on available ore recipes and node state. BoundOreNode, ReservedOre, MineStatus and NodeFactor describe the live actor. Its RatedSpeed multiplies the request by NodeFactor. These functions do not change vanilla miners.

The personal stockyard is standalone only. Find returns an existing local ledger, or creates one only with bCreate. Start and BeginPolling manage local input. StopPolling ends it. Toggle changes eligible same-world container membership outside transfers. IsMarked queries membership and GetLimit returns zero for an unmarked bin. CycleLots rotates 1, 2, 4 and 8. GetLots reads it. Request requires an eligible authoritative player and usable backpack. Use SurveyOnly for inspection and read Out for the result. A transfer request can move real inventory. Items stay in native inventories. The saved ledger tracks container identities. Show displays feedback.

## Public declaration index'''.replace('~',chr(96)))
change('Operations','## Saves and multiplayer','''## Startup controls

In Game.ini under [FactoryIndustry.Startup], RequiredProfile is optional and empty by default. See [the pin example](Profiles). VanillaGrants defaults true. It only supports restoring legacy chains on a loaded ordinary vanilla-policy world with a recognized prior workshop, district or wind purchase. It cannot disable stock production or add those milestones to a fresh world. The settings validator protects existing purchases. Stockyard defaults false. Its personal supply feature requires standalone play, an applied vanilla policy and no campaign. See [stockyard operations](Symbols). Do not use these settings to select an extension.

## Saves and multiplayer''')
change('Home','Use **Find a page or section**','''## Versioned example files

Clone the wiki to get the JSON, schema and C++ excerpts together. Use the file contents with their page instructions. The numbered excerpts are fragments intended for the indicated headers or source files.

~~~sh
git clone https://github.com/darylbwickham-design/FactoryIndustry.wiki.git
cd FactoryIndustry.wiki
git log -1 -- examples/api-1.1
~~~

Use **Find a page or section**'''.replace('~',chr(96)))
change('Settings','a matching profile (case-insensitive)','a nonempty target shorter than NAME_SIZE, a matching profile (case-insensitive)')
change('Catalogue','Example: the stock Assembler','For example, the stock Assembler')
change('Setup','~'.replace('~',chr(96))+'ApiMinor' if False else 'A Blueprint class by itself is insufficient.', 'A Blueprint class by itself is insufficient. For a content-only integration, retain a cooked object reference in your world module and verify the packaged asset registry before relying on discovery.')
X=W/'examples/api-1.1'
X.mkdir(exist_ok=True,parents=True)
for f in ['Example.Profile.Mill.json','industry-settings.schema.json']:
 (X/f).write_text(rd(W.parent/f),encoding='utf8')
for name in ['Cpp','Compatibility','Symbols']:
 snippets=re.findall(r'~~~cpp\n(.*?)\n~~~'.replace('~',chr(96)),rd(W/(name+'.md')),re.S)
 for i,s in enumerate(snippets[:2 if name=='Symbols' else 3]):
  (X/(name+'-'+str(i+1)+'.cpp.txt')).write_text(s+'\n',encoding='utf8')
for f in W.glob('*.md'):
 s=rd(f)
 s=re.sub(r'\]\(([A-Za-z]+)\)',lambda m:']('+base+m[1]+')',s)
 f.write_text(s,encoding='utf8')
 for t in re.findall(re.escape(base)+r'(\w+)',s):assert (W/(t+'.md')).is_file(),t
 assert s.count(chr(96)*3)%2==0 and '@DESCRIPTORS@' not in s
 assert not re.search(r'[A-Z]:[\\/]|\\Users\\|ghp_|github_pat_|\.qa/|BEGIN PRIVATE',s),f
alltext='\n'.join(rd(f) for f in W.glob('*.md'))
P=Path('Source/FactoryIndustry/Public')
for f in ['IndustryProviderTypes','IndustryProviderRegistry','IndustryProducerCompatibility']:
 src=rd(P/(f+'.h')).split('\nprivate:')[0]
 for k in re.findall(r'UPROPERTY\([^\n]*\)\s+[\w<>:]+\s+(\w+)',src)+re.findall(r'(?:bool|void|FName|FIndustryProfileState|TArray<\w+>) (\w+)\(',src):
  assert k in alltext,k
for f in X.glob('*.json'):
 assert json.loads(rd(f)) in [json.loads(v) for v in re.findall(r'~~~json\n(.*?)\n~~~'.replace('~',chr(96)),rd(W/'Settings.md'),re.S)]
print('OK',len(list(W.glob('*.md'))),'wiki documents',len(list(X.iterdir())),'examples and schema')

