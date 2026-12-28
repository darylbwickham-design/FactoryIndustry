from pathlib import Path
import re,json
S=Path('Source/FactoryIndustry')
D=Path('Developer')
W=D/'Wiki'
def read(p):return p.read_text(encoding='utf-8-sig')
def page(f,s):(W/(f+'.md')).write_text(s.strip().replace('~',chr(96))+'\n',encoding='utf8')
def table(headers,rows):
 return '\n'.join('| '+' | '.join(r)+' |' for r in [headers,['---']*len(headers)]+rows)
roles=[]
for t in read(S/'Private/IndustryNativeRoles.inl').splitlines():
 if t.startswith('{'):
  desc,key,path,recipe=re.findall('"([^"]+)"',t)
  roles.append((desc,key,path,recipe,t.split('{')[-1].split('}')[0]))
actors=dict(re.findall(r'class FACTORYINDUSTRY_API AIndustryPlant(\w+) : public (\w+)',read(S/'Public/IndustryEquipment.h')))
spec={}
for t in read(S/'Private/IndustryEquipmentValues.inl').splitlines():
 key,title,desc=re.findall('"([^"]+)"',t)
 a=[x.strip(' f},') for x in t.rsplit('"),',1)[1].split(',') if x.strip()]
 spec[key]=(title,', '.join(a[4:8]),a[3],a[9])
assert len(actors)==83 and actors.keys()==spec.keys() and len(roles)==20
used=set(k for d,k,*_ in roles)
assert len(used&actors.keys())==11
native=['Water Extractor','Oil Extractor','Resource Well Pressurizer','Resource Well Extractor','Coal Generator','Fuel Generator','Geothermal Generator','Nuclear Power Plant','Alien Power Augmenter']
rows=[[d,r,k,spec[k][0] if k in spec else native[i-11],lanes] for i,(d,k,p,r,lanes) in enumerate(roles)]
page('Catalogue','''[Home](Home) / API 1.1 preview / [Placement policy](Profiles)

## Standalone behaviour

In a fresh ordinary world without a replacement, Industry uses the stock building actors and placement recipes for the 20 roles below. It attaches Industry presentation to eligible buildings and holograms. The native progression, producer identity, alternates, inventories, power and connection logic remain with the game. No extra Industry job set or parallel build list is granted by default. The default registry emits synthetic Replace rows with equipment IDs and no custom gates. These rows cannot be submitted verbatim as a replacement profile.

Craft Bench, Equipment Workshop, MAM, HUB burners, biomass burners and vanilla Miners Mk.1 to Mk.3 have no replacement row. Industry drills are separate equipment. The two wind models are unassigned. This catalogue records implemented roles, independent of earlier design proposals.

## Native roles

Prefix every key with ~FactoryIndustry.Equipment.~ for the full ID. Lane order throughout is **belt in, belt out, pipe in, pipe out**. Use these native counts for jobs extending vanilla. The final nine rows use measured native layouts. The first eleven also have separate Industry actor definitions.

'''+table(['Descriptor','Stock build recipe','Key','Presentation or role','Native lanes'],rows)+'''

## Equipment without a vanilla role

Use [AdditionalBuildings](Profiles) and a provider-owned unlock to expose a machine. A catalogue entry does not imply a stock unlock, a functioning custom process or a generic manufacturer. Test the specific actor. Each class name below is also the result of ~FindIndustryEquipment~ on its short key.

'''+table(['Key','Title','C++ class','Base','Industry lanes','Spec MW','Spec rate'],[[k,v[0],'AIndustryPlant'+k,actors[k],*v[1:]] for k,v in sorted(spec.items()) if k not in used])+'''

## Mapped Industry classes

Use this table only when placing the Industry class itself. Example: the stock Assembler accepts two solid inputs and one output. Its counterpart has additional fittings. ~FindEquipment~ returns the Industry ports where an Industry actor exists. Do not size a vanilla job from those fittings. MW and rate here are catalogue inputs, not guaranteed effective rates or generator output.

'''+table(['Key','C++ class','Base','Industry lanes','Spec MW','Spec rate'],[[k,'AIndustryPlant'+k,actors[k],*v[1:]] for k,v in spec.items() if k in used])+'''

## Stock producer classes

Select the matching asset in Produced In for vanilla extensions. These are soft class paths. The public Ports array describes factory connections only. It does not enumerate power, walkway, inventory or conveyor occupancy. Local is component relative. Transform through the actual parent for world coordinates.

'''+table(['Short key','NativeActor'],[[k,'~'+p+'~'] for d,k,p,r,l in roles]))
profiles=read(W/'Profiles.md')
if '@DESCRIPTORS@' in profiles:page('Profiles',profiles.replace('@DESCRIPTORS@','~~~text\n'+'\n'.join(r[0] for r in roles)+'\n~~~'))
motion=json.loads(read(D/'motion-presets.json'))
assert len(motion)==16 and all(t['preset'] in read(S/'Private/IndustryOperations.inl') for t in motion)
page('Motion','''[Home](Home) / API 1.1 preview

Set the optional FName ~FIndustryJob.MotionPreset~ on an enabled job. Example: use ~FactoryIndustry.Motion.Rollstand.Roll~ for a rolling operation on ~FactoryIndustry.Equipment.Rollstand~. Match the machine and exact spelling. The token applies to the recipe across its routes. Use separate recipes when tooling differs.

~GetMotionPreset~ returns the configured name for an applied recipe class. The Industry motion component uses that token instead of the derived job name when selecting operation tracks. None preserves the existing selection logic. Unknown names are not rejected at registration and may leave only shared hardware or unfiltered motion visible. This does not add new tracks, change production math or promise a custom animation on a stock actor. Stock examples below illustrate selection, not an instruction to register vanilla recipes as provider-owned jobs.

'''+table(['Equipment','Preset','Stock examples'],[[t['equipment'],t['preset'],', '.join(t['examples'])] for t in motion]))
patch=read(D/'Example.Profile.Mill.json').strip()
schema=read(D/'industry-settings.schema.json').strip()
page('Settings','''[Home](Home) / API 1.1 preview

## Apply the Example mill tuning

1. Use the Example.Profile.Mill extension from [Setup](Setup) at content revision 1. **Clear Settings** before this example. Enable ReadSettingsPatch on the data asset.
2. Save the following JSON as ~Content/Industry/Profiles/Example.Profile.Mill.json~ inside the Example plugin. Match case on disk. Include the file as UFS in the package. A native plugin can add this line to its Build.cs constructor.

~~~csharp
RuntimeDependencies.Add("$(PluginDir)/Content/Industry/Profiles/Example.Profile.Mill.json", StagedFileType.UFS);
~~~

3. Check the packaged mount and file on all peers. The runtime reads the file during preparation, applies edits to a transient profile copy and fingerprints the resolved values. With the single Speed edit alone the query should report 0.75 and inherited power (-1). With both edits expect 0.75 and 9 MW. Check the actual building too.

~~~json
'''+patch+'''
~~~

Only replacement of one explicit field per edit is supported. Do not repeat a field across assets, extensions or JSON. Zero MW is deliberate. Omit an edit to inherit. To omit all edits disable ReadSettingsPatch. The patch cannot select a profile, author a recipe, add classes, change gates, create machines, disable vanilla or change geometry. There is no standalone JSON loader, wildcard, multiplication or hot reload.

## Schema 1

The authoring schema is stricter than some runtime string checks. It cannot check ownership, machine type, collisions, profile match or revision match. The reader requires exactly four fields per object, a matching profile (case-insensitive), matching revision and finite values, with a maximum of 65,536 decoded string units. Use ASCII IDs. A missing, malformed or oversized opted-in patch rejects preparation.

~~~json
'''+schema+'''
~~~

Only resolved AIndustryMachine types qualify. The machine applies a positive speed through RatedSpeed, which may incorporate node factors. Nonnegative MW targets the power field. Native presentation writes compatible manufacturing and consumption fields when present. Support for native-only pumps, generator output tuning, fuel policy or arbitrary class properties is not provided by these edits.''')
print(len(roles),len(actors.keys()-used),len(motion))

intro="""[Home](Home) / Development API 1.1 / [Provider contract](Reference)

The provider registry, data types and [compatibility helper](Compatibility) are the consumer integration surfaces. This index distinguishes other exported C++ facilities from actor implementation details. An export macro permits linking. It does not establish an independent provider extension point.

## IndustryEquipment.h

~UClass* FindIndustryEquipment(FName Id)~ resolves a short built-in key such as ~Toolbench~ to the Industry class. Use the [catalogue](Catalogue) for all 83 keys, concrete class names and bases. Unknown or native-only keys require the registry lookup instead. The generated plant classes each expose their default constructor. Use Unreal construction through a buildable descriptor. They do not expose a public catalogue insertion method.

## Recipe definition helpers

- ~FIndustryIngredient~ holds Item (FName binding key) and Amount (positive int32). ~FIndustryRecipeDefinition~ contains Id, Title (nonempty TCHAR string pointer with a lifetime covering use), Inputs and Outputs arrays, finite positive Seconds and Producers (FName array). ~FIndustryClassBindings~ maps those symbolic keys to UClass pointers. Initialize all fields.
- ~ResolveIndustryRecipe~ converts both item lists to FItemAmount and producer IDs to classes in ~FIndustryResolvedRecipe~. Missing keys, wrong item class, invalid amount, empty output or producers, empty name/title or invalid time fail with Error. Consume Resolved only on true. It does not check world access, gates or lanes. ~GetIndustryRecipeDefinitions()~ exposes a legacy read-only view. Its presence does not activate those recipes. New campaigns should own their own data.
- ~UIndustryProductionRecipe~ is an abstract, Blueprintable UFGRecipe. BlueprintCallable ~Define~ writes the target definition, sets display name and a manual multiplier of 1 and deduplicates producers. It rejects an empty StableId or name, an existing different DefinitionId, bad input/output rows, invalid duration or missing producers/products. DefinitionId is an editable default and Blueprint-readable. ~BindResolved~ calls Define with resolved data and sets a finite positive manual multiplier (default 1). These helpers do not register a recipe or gate. Prefer cooking your own concrete recipe class and referencing it from Jobs. Avoid mutating shared defaults after activation.

~~~cpp
#include "IndustryRecipeDefinitions.h"
#include "IndustryCatalogue.h"

static bool DefinePins(UIndustryProductionRecipe* Target, UClass* Rod,
                       UClass* Screw, UClass* Mill, FString& Error)
{
    FIndustryClassBindings Map;
    Map.Add(TEXT("Rod"), Rod);
    Map.Add(TEXT("Screw"), Screw);
    Map.Add(TEXT("Mill"), Mill);
    FIndustryRecipeDefinition D{TEXT("Example.Job.Pins"), TEXT("Test pins"),
        {{TEXT("Rod"), 1}}, {{TEXT("Screw"), 2}}, 6.f, {TEXT("Mill")}};
    FIndustryResolvedRecipe R{};
    return Target && ResolveIndustryRecipe(D, Map, R, Error) && Target->BindResolved(R);
}
~~~

Supply an owned concrete recipe object, two descriptor classes and a producer class. Check the boolean separately from resolution Error. In Blueprint on an owned recipe object the corresponding Define pins take the stable ID, display text, arrays of item amounts, duration and class array. This is a low-level initialization example.

## Shared drive service

~UIndustryDriveService~ is a world subsystem with a caller-owned saved Owners ledger and Capacity. No drive cap is imposed by the profile itself. Use on the authority game thread. Available is advisory. Hold returns a five-second reservation token or an invalid GUID. The same requester and class can reuse a current hold. BeginConstruction admits one pending token. HasPendingConstruction checks the pending actor match. Commit requires the constructing token, matching authoritative actor, free slot and unique nonempty PersistentId. It writes Owners and returns a zero-based index or INDEX_NONE. Cancel abandoned or failed holds. Successful commit clears its hold.

BindSavedOwner returns an existing identity as digits or binds a new GUID, with guarded legacy name migration. ClaimSavedOwner reuses the existing index or claims a free slot. ReleaseSavedOwner clears that entry. Deinitialize drops transient holds. Keep ledger persistence and replication with the owner. This is not an API for defining new energy systems.

## Actor support and version boundaries

- ~EIndustryFrame~ distinguishes Powered, Workshop, FieldDrill and GridDrill. ~FIndustryWorkOffer~ carries Recipe, WholeDemand (false), SpareItem and SpareCount (0). ~FIndustryToolStroke~ selects EIndustryToolMode Press (default), Wind or Mix and Strokes (1). ~IndustryArtPath~ returns an empty string outside permitted mounts.
- AIndustryMachine exposes short-key lookup, policy refresh, rate adjustment and output observation. Signal materials, outlet lights, trim arrays, holograms, customization and lifecycle functions are engine implementation hooks. Hand machine planning, batch, pin and drive calls depend on actual inventory and saved reservations. Do not drive them as a client or as a registration mechanism.
- Mining, steam, rope and generator bases have specialized production and save logic. Rope route and stockyard services require their owning world and game state. Workshop actors are separate from the Field catalogue keys. Native callbacks, recipe tables, milestone classes and commands do not provide a supported custom registration path. Do not call engine lifecycle or replication callbacks directly.

## Public declaration index

Search the following header extracts by symbol. Function bodies and nonpublic sections are omitted. These are lookup aids, not replacement headers. See the [published header directory](https://github.com/darylbwickham-design/FactoryIndustry/tree/e1c4efdef7e553e6f89fd206f4b3a7b5d82966a2/Source/FactoryIndustry/Public) for the older development snapshot.
"""
for name in ['IndustryRecipeDefinitions','IndustryCatalogue','IndustryDriveService','IndustryMachinery','IndustryResourceMachines','IndustryStockyard','IndustryWorkshop']:
 src=read(S/('Public/'+name+'.h'))
 lines=[]
 for m in re.finditer(r'^(class|struct) FACTORYINDUSTRY_API (\w+)([^\n{]*)\s*\{(.*?)^\};',src,re.S|re.M):
  kind,key,base,body=m.groups()
  opened=kind=='struct'
  lines.append(kind+' '+key+base.strip()+' {')
  for line in body.splitlines():
   t=line.strip().split('//')[0].strip()
   if t in ('public:','private:','protected:'):opened=t=='public:';continue
   if not opened or not t or t.startswith('GENERATED_BODY'):continue
   t=re.sub(r'\s*\{[^{}]*\}\s*$', ';',t) if ')' in t else t
   lines.append('    '+t)
  lines.append('};')
 if name=='IndustryRecipeDefinitions':lines.extend(src[src.index('using FIndustryClassBindings'):].replace('FACTORYINDUSTRY_API ','').splitlines())
 intro+='\n### '+name+'.h\n\n~~~cpp\n'+'\n'.join(lines)+'\n~~~\n'
page('Symbols',intro)

