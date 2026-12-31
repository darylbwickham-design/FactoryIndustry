"""Industry-only, private Steam handoff. No launcher, game, live mods or network."""
from pathlib import Path
import csv
import hashlib
import json
import os
import re
import subprocess
import sys
import zipfile

name = 'FactoryIndustry'
module = Path(__file__).resolve().parents[1]
qa = module / '.qa'
sdk = qa / 'Author'
owner = sdk / 'Mods' / name
project = sdk / 'FactoryGame.uproject'
descriptor = module / (name + '.uplugin')
bin_dir = Path('D:/UECSS87/Engine/Binaries/Win64')
shipping = owner / 'Binaries/Win64/FactoryGameSteam-FactoryIndustry-Win64-Shipping.dll'
editor = owner / 'Binaries/Win64/UnrealEditor-FactoryIndustry.dll'
stage = qa / 'handoff'
sandbox = owner / 'Saved/Cooked/Windows'
formats = {'PCD3D_SM5', 'PCD3D_SM6', 'VULKAN_SM5', 'VULKAN_SM6'}
archive_only = {'SM_FI_GeneratorBiomass_Automated', 'SM_FI_GeneratorBiomass_Automated_Drive'}
def check(test, msg):
    if not test:
        raise RuntimeError(msg)

def digest(data):
    if isinstance(data, Path):
        with data.open('rb') as stream:
            h = hashlib.sha256()
            for block in iter(lambda: stream.read(1024 * 1024), b''):
                h.update(block)
            return h.hexdigest()
    return hashlib.sha256(data).hexdigest()

def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

def report(file, data):
    (stage / file).write_text(json.dumps(data, indent=2), encoding='utf-8')

def files(folder):
    return {p.relative_to(folder).as_posix(): p for p in sorted(folder.rglob('*')) if p.is_file()}

def batch(items):
    return {k: digest(v) for k, v in items.items()}

def run(args, log):
    options = subprocess.STARTUPINFO()
    options.dwFlags |= subprocess.STARTF_USESHOWWINDOW
    options.wShowWindow = subprocess.SW_HIDE
    with (stage / log).open('wb') as stream:
        subprocess.run(list(map(str, args)), cwd=sdk, stdout=stream, stderr=subprocess.STDOUT,
                       check=True, startupinfo=options, creationflags=subprocess.CREATE_NO_WINDOW)

def stamp():
    check("IndustryPrivateReview".encode("utf-16le") not in shipping.read_bytes(), "Refusing to package test code")
    check(batch(files(module / 'Source')) == batch(files(owner / 'Source')), 'Private source differs')
    check(digest(descriptor) == digest(owner / descriptor.name), 'Plugin descriptor differs')
    newest = max(p.stat().st_mtime_ns for p in [*files(owner / 'Source').values(), owner / descriptor.name])
    check(min(editor.stat().st_mtime_ns, shipping.stat().st_mtime_ns) >= newest, 'Rebuild after source sync')
    for f in ('check.log', 'ShippingCheck.log'):
        check('Result: Succeeded' in (sdk / f).read_text(errors='replace')[-1500:], 'Failed ' + f)
    return {'sources': batch(files(module / 'Source')), 'descriptor': digest(descriptor),
            'shipping': digest(shipping), 'editor': digest(editor)}

def check_dependencies(desc):
    # AbstractInstance ships with the game. It is not a third mod download.
    expected = {'SML': {'SemVersion': '^3.12.1'}, 'FactoryParts': {'SemVersion': '^0.4.1'},
                'AbstractInstance': {'BasePlugin': True}}
    plugins = desc['Plugins']
    check(len(plugins) == len(expected) and {p['Name'] for p in plugins} == set(expected) and
          all(p == dict(expected[p['Name']], Name=p['Name'], Enabled=True) for p in plugins),
          'Unexpected dependency')

def validate():
    check((stage / 'build.json').is_file(), 'No build receipt for this project')
    check(read(stage / 'build.json') == stamp(), 'Rebuild and record both targets before packaging')
    desc = read(descriptor)
    check(desc['GameVersion'] == '>=588266 <588267', 'Unexpected game version')
    check_dependencies(desc)
    check(desc['VersionName'].removesuffix('-dev') == desc['SemVersion'], 'Version mismatch')
    return desc['VersionName']

# These are chronological authoring layers, not independent copies of each mesh.
layers = (('asset-manifest', 183), ('Verification/uv-precision', 54),
          ('process-assets', 333), ('frame-assets', 75), ('walk-assets', 73), ('distance-assets', 434))

def approved():
    latest = {}
    for layer, count in layers:
        rows = read(module / 'Developer' / (layer + '.json'))
        check(len(rows) == len({r['name'] for r in rows}) == count, 'Incomplete or duplicate layer ' + layer)
        for row in rows:
            check(re.fullmatch(r'\w+', row['name']) and re.fullmatch('[0-9a-f]{64}', row['asset']),
                  'Malformed asset in ' + layer)
            key = 'Works/' + row['name'] + '.uasset'
            if layer == 'distance-assets' and key in latest:
                check(row.get('original') == latest[key], 'Wrong reduction predecessor ' + key)
            latest[key] = row['asset']
    check(len(latest) == 802, 'Unexpected combined asset count')
    return latest

def fingerprint(values):
    return digest(json.dumps(values, sort_keys=True, separators=(',', ':')).encode())

def inputs():
    check_dependencies(read(descriptor))
    content = files(module / 'Content')
    check(not any(p.stem in archive_only for p in content.values()), 'Retired biomass package present')
    hashes = batch(content)
    for key, expected in approved().items():
        check(hashes.get(key) == expected, 'Missing or stale asset ' + key)
    inventory = read(module / 'Developer/Verification/content.json')
    check(len(hashes) == inventory['packages'] and fingerprint(hashes) == inventory['sha256'],
          'Content inventory differs from the reviewed checkpoint')
    return content

def verify():
    import gzip
    from collections import Counter
    content = inputs()
    dev = module / 'Developer'
    art = dev / 'Authoring'
    src = module / 'Source/FactoryIndustry/Private'
    cad = read(art / 'GridSources.json')
    check(len(cad) == 78, 'Incomplete authoring index')
    for key, expected in cad.items():
        check(re.fullmatch(r'SM_\w+\.json', key), 'Invalid CAD name')
        with gzip.open(art / 'Grid' / (key + '.gz'), 'rb') as stream:
            checksum = hashlib.sha256()
            for block in iter(lambda: stream.read(1024 * 1024), b''):
                checksum.update(block)
            check(checksum.hexdigest() == expected, 'Bad CAD input ' + key)
    plans = read(module / 'Tools/grid_layout.json')['plans']
    expected = {}
    for plan in plans:
        check('Works/' + plan['name'] + '.uasset' in content, plan['name'])
        for slot in plan['slots']:
            expected[plan['id'], int(slot['s'] > 0), slot['j']] = (*slot['pin'], slot['yaw'])
    check(len(expected) == sum(len(p['slots']) for p in plans), 'Duplicate grid slot')
    check(sum(not slot['fluid'] for p in plans for slot in p['slots']) == 229, 'Belt count')
    sockets = {}
    for line in (src / 'WorksSockets.inl').read_text().splitlines():
        if 'Strcmp' in line:
            plant = line.split('"')[1]
        if 'Idx==' in line:
            end, index, x, y, z, yaw = map(float, re.findall(r'-?\d+(?:\.\d+)?', line))
            key = (plant, end, index)
            check(key not in sockets, 'Duplicate socket ' + str(key))
            sockets[key] = (x, y, z, yaw)
    check(sockets == expected and len(sockets) == 369, 'Socket transform mismatch')
    routes = read(dev / 'catwalk-routes.json')
    docks = Counter(re.findall(r'Strcmp\(Key,TEXT\("(\w+)"', (src / 'WorksAccess.inl').read_text()))
    docks.update(re.findall(r'TEXT\("(\w+)"\)[^\n]+false\}', (src / 'IndustryCatwalks.inl').read_text()))
    check(len(routes) == len(plans) == len({r['id'] for r in routes}) == 80 and
          {r['id'] for r in routes} == {p['id'] for p in plans}, 'Route roster mismatch')
    for row in routes:
        check(docks[row['id']] == row['docks'], 'Dock count ' + row['id'])
        if row['type'] in ('joined', 'split'):
            check('Works/SM_FI_Walk_' + row['id'] + '.uasset' in content, 'Missing deck ' + row['id'])
    check(sum(docks.values()) == 273, 'Attachment count')
    distance = read(dev / 'Verification/distance.json')
    models = {r['id']: r for r in distance['assemblies']}
    check(len(models) == len(distance['assemblies']) == 80 and set(models) == {r['id'] for r in routes},
          'Distance model roster mismatch')
    check(distance['views'] == 128 and distance['cardTriangles'] == 2, 'Distance layout mismatch')
    lookup = (src / 'IndustryDistanceModels.inl').read_text()
    check(lookup.count('FVector(') == 80, 'Distance model count')
    for key, spec in models.items():
        for prefix in ('T_FI_Distance_', 'MI_FI_Distance_'):
            check('Works/' + prefix + key + '.uasset' in content, 'Missing distance package ' + key)
        check(spec['minimumViewCoverage'] > 3 and 0 < spec['lastLOD'] < spec['componentTriangles'],
              'Invalid distance evidence ' + key)
        entry = re.search(r'TEXT\("' + re.escape(key) + r'"\),FVector\(([^)]+)\),([\d.]+)', lookup)
        check(entry and list(map(float,entry.group(1).split(','))) == spec['center']
              and float(entry.group(2)) == spec['span'], 'Distance transform mismatch ' + key)
    reduced = [r for r in read(dev/'distance-assets.json') if 'original' in r]
    check(len(reduced) == 272, 'Incomplete reduction pass')
    for row in reduced:
        for prop in ('triangles', 'screens'):
            values = row[prop]
            check(len(values) == len(row['screens']) >= 2 and values[-1] > 0 and
                  all(a > b for a, b in zip(values, values[1:])), 'Invalid LOD chain ' + row['name'])
    roles = dict(re.findall(r'\{TEXT\("([^"]+)"\),TEXT\("([^"]+)"\)', (src / 'IndustryNativeRoles.inl').read_text()))
    mapped = {t['vanilla_id']: t['machine_id'] for t in read(art / 'factory-building-mappings-corrected.json')
              if t['status'] == 'mapped'}
    check(len(mapped) == 11 and len(roles) == 20 and mapped.items() <= roles.items(), 'Native mappings')
    utilities = {k for k in roles.values() if k.startswith('Native.')}
    check(len(utilities) == 9 and not any('Biomass' in key for key in roles), 'Utility roster mismatch')
    drives = dict(re.findall(r'TEXT\("(Native\.\w+)"\),TEXT\("(\w+)"\)', (src / 'IndustryNativeDrives.inl').read_text()))
    check(drives.keys() == utilities, 'Missing utility drive binding')
    for mesh in drives.values():
        for suffix in ('', '_Drive'):
            check('Works/' + mesh + suffix + '.uasset' in content, 'Missing utility asset ' + mesh + suffix)
    check(not (src / 'IndustryRecipeValues.inl').exists(), 'Global campaign table reintroduced')
    motion = subprocess.check_output(['node', str(module / 'Tools/audit-motion.cjs'), '--check-only'], text=True)
    sources = {k: digest(p.read_bytes().replace(b'\r\n', b'\n')) for k,p in files(module / 'Source').items()}
    return {'version': read(descriptor)['VersionName'], 'sourceLF': fingerprint(sources),
            'descriptorLF': digest(descriptor.read_bytes().replace(b'\r\n', b'\n')),
            'content': read(dev / 'Verification/content.json'), 'layeredAssets': len(approved()),
            'authoringInputs': len(cad), 'nativeRoles': len(roles), 'sockets': len(sockets),
            'docks': sum(docks.values()), 'routes': dict(Counter(r['type'] for r in routes)),
            'distanceModels': len(models), 'distanceViews': distance['views']*len(models), 'reducedMeshes': len(reduced),
            'motion': motion.strip(), 'scope': 'Offline input checks only. No runtime or performance measurements.'}

def audit_rows(data):
    rows = data.decode('utf-16' if data.startswith(b'\xff\xfe') else 'utf-8-sig').splitlines()
    # The previous Steam build already passed the distance checks. Require
    # fresh evidence for each fitted stock role, even if other tests grow.
    catalog = module / 'Source/FactoryIndustry/Private/IndustryNativeRoles.inl'
    roles = set(re.findall(r'\{TEXT\("[^"]+"\),TEXT\("([^"]+)"\)', catalog.read_text()))
    checks = ('trim and terminal alignment at five rotations',
              'single transform placement guides at five rotations',
              'isolated construction geometry')
    required = {f'PASS {key} {test}' for key in roles for test in checks}
    required.add('PASS 53 transport and 19 power guides')
    check(len(rows) >= 1015 and len(roles) == 20 and required.issubset(rows) and
          'PASS 80 distance assemblies' in rows and all(line.startswith('PASS ') for line in rows) and
          'PASS no global production recipe catalogue' in rows, 'Fresh Industry editor audit required')
    return rows

def editor_receipt():
    # A historical report or a rebuilt DLL with old audit text is not proof.
    validate()
    report_path = sdk / 'Saved/IndustryAudit.txt'
    check(report_path.stat().st_mtime_ns >= editor.stat().st_mtime_ns, 'Editor audit predates DLL')
    log = (sdk / 'audit.log').read_text(encoding='utf-8-sig', errors='replace')
    check(not re.search(r'CDO Constructor \(Industry.*Failed to find|LogIndustryEquipment: Error:', log),
          'Editor reported missing assets')
    data = report_path.read_bytes()
    rows = audit_rows(data)
    check(batch(files(owner / 'Content')) == batch(inputs()), 'Editor content differs from working packages')
    check(report_path.stat().st_mtime_ns >= max(f.stat().st_mtime_ns for f in files(owner / 'Content').values()),
          'Editor audit predates content')
    return {'assertions': len(rows), 'sha256': digest(data), 'editor': digest(editor)}

def cook():
    validate()
    expected = inputs()
    output = owner / 'Content'
    check(batch(files(output)) == batch(expected), 'Staged content differs. Sync Industry content and repeat the editor audit.')
    check(not sandbox.exists(), 'Existing cooked output retained. Archive or clear it explicitly before another cook.')
    report('editor.json', editor_receipt())
    report('inputs.json', batch(expected))
    run([bin_dir / 'UnrealEditor-Cmd.exe', project, '-run=cook', '-targetplatform=Windows',
         '-DLCName=' + name, '-BasedOnReleaseVersion=SMLNonExistentBasedOnReleaseVersion',
         '-AllowUncookedAssetReferences', '-errorOnEngineContentUse', '-CookDir=' + str(output),
         '-Unattended', '-NullRHI', '-NoSplash', '-NoSound', '-NoAudio', '-NoCrashDialog',
         '-NoLiveCoding', '-NoAnalytics', '-NoP4', '-NoZenAutoLaunch', '-ddc=InstalledNoZenLocalFallback',
         '-NoAssetRegistryCache', '-NoLoadingScreen', '-stdout', '-FullStdOutLogOutput',
         '-abslog=' + str(stage / 'cook-editor.log')], 'cook.log')
    inspect_cook()

def inspect_cook():
    log = (stage / 'cook-editor.log').read_text(encoding='utf-8', errors='replace')
    check('Success - 0 error(s)' in log and not re.search(
        r'Failed to compile Material|CDO Constructor .*Failed to find', log, re.I), 'Inspect cook-editor.log')
    cooked, = sandbox.glob('**/' + name + '/Content')
    manifest, = sandbox.rglob('packagestore.manifest')
    check(read(stage / 'inputs.json') == batch(inputs()), 'Cook inputs changed')
    check(read(stage / 'editor.json') == editor_receipt(), 'Editor verification changed after cook')
    expected = {k for k in read(stage / 'inputs.json') if k.endswith('.uasset')}
    actual = {k for k in files(cooked) if k.endswith('.uasset')}
    check(actual and actual == expected, 'Cook delta ' + repr(sorted(actual ^ expected)[:30]))
    shaders = {}
    for item in cooked.rglob('M_*.uasset'):
        found = set()
        for payload in item.parent.glob(item.stem + '.*'):
            data = payload.read_bytes()
            found.update(s for s in formats if s.encode() in data)
        shaders[item.stem] = sorted(found)
    report('cook.json', {'packages': sorted(actual), 'shaders': shaders})
    check({'M_FI_Distance', 'M_FI_Beam', 'M_FI_Pour', 'M_Billet9', 'M_FI_Bath', 'M_FI_TapStream', 'M_FI_AlloyPool'} <= shaders.keys() and
          all(set(s) == formats for s in shaders.values()), 'Missing shader formats, inspect cook.json')
    print(len(actual), 'cooked packages,', len(shaders), 'base materials in all four shader formats')
    return cooked, manifest

def pack():
    version = validate()
    cooked, manifest = inspect_cook()
    base = name + 'FactoryGame-Windows'
    mount = '../../../FactoryGame/Mods/' + name + '/Content/'
    entries = {k: v for k, v in files(cooked).items() if v.suffix in ('.uasset', '.ubulk', '.uptnl')}
    rsp, commands = stage / 'io.rsp', stage / 'io.commands'
    toc, pak = stage / (base + '.utoc'), stage / (base + '.pak')
    rsp.write_text(''.join(f'"{p}" "{mount}{k}" -compress\n' for k, p in entries.items()), encoding='utf-8')
    commands.write_text(f'-Output="{toc}" -ContainerName={base} -ResponseFile="{rsp}"\n', encoding='utf-8')
    compression = ['-compressionformats=Oodle', '-compressmethod=Kraken', '-compresslevel=4']
    exe = bin_dir / 'UnrealPak.exe'
    run([exe, project, '-CreateDLCContainer=' + str(owner / descriptor.name),
         '-PackageStoreManifest=' + str(manifest), '-CookedDirectory=' + str(sandbox),
         '-ScriptObjects=' + str(manifest.parent / 'scriptobjects.bin'), '-Commands=' + str(commands),
         *compression, '-WriteBackMetadataToAssetRegistry=Disabled'], 'iostore.log')
    loose = stage / 'pak.rsp'
    content = {k: p for k, p in files(cooked).items() if p.suffix == '.bin' and 'Development' not in k and 'Metadata' not in k}
    reg = cooked.parent / 'AssetRegistry.bin'
    if reg.is_file():
        content['AssetRegistry.bin'] = reg
    loose.write_text(''.join(f'"{p}" "{mount.removesuffix("Content/") if p == reg else mount}{k}"\n' for k, p in content.items()), encoding='utf-8')
    run([exe, pak, '-create=' + str(loose), '-compress', *compression], 'pak.log')
    inventory = stage / 'container-list.csv'
    run([exe, project, '-ListContainer=' + str(toc), '-CSV=' + str(inventory)], 'container-list.log')
    with inventory.open(encoding='utf-8-sig', newline='') as stream:
        exports = [row['Filename'] for row in csv.DictReader(stream, skipinitialspace=True)
                   if row['ChunkType'] == 'ExportBundleData']
    check(sorted(exports) == [mount + k for k in read(stage / 'cook.json')['packages']], 'IoStore export delta')
    payload = {descriptor.name: descriptor, 'Binaries/Win64/' + shipping.name: shipping,
               'Binaries/Win64/FactoryGameSteam-Win64-Shipping.modules':
               json.dumps({'BuildId': '588266', 'Modules': {name: shipping.name}}, indent=2).encode()}
    for f in (pak, toc, toc.with_suffix('.ucas')):
        check(f.stat().st_size, 'Empty ' + f.name)
        payload['Content/Paks/Windows/' + f.name] = f
    archive(name + '-' + version + '-Steam', {name + '/' + k: v for k, v in payload.items()})
def archive(stem, payload):
    target = stage / (stem + '.zip')
    check(not target.exists(), 'Archive already exists. Refusing to create a second copy.')
    tmp = target.with_suffix('.partial')
    hashes = batch(payload)
    with zipfile.ZipFile(tmp, 'x', zipfile.ZIP_DEFLATED, compresslevel=2) as bundle:
        for key, source in payload.items():
            check(not key.startswith('/') and '..' not in Path(key).parts, key)
            if isinstance(source, Path):
                bundle.write(source, key)
            else:
                bundle.writestr(key, source)
    with zipfile.ZipFile(tmp) as bundle:
        check(sorted(bundle.namelist()) == sorted(hashes), 'Archive inventory mismatch')
        for key, h in hashes.items():
            check(digest(bundle.read(key)) == h, 'Payload mismatch ' + key)
    tmp.rename(target)
    report(target.stem + '.json', {'sha256': digest(target), 'files': hashes})
    print(target.name, len(hashes), digest(target))

def source_payload():
    # Only reproducible inputs. No private import map, diagnostics, old workspaces or raw CAD duplicates.
    verify()
    payload = {}
    for stem in ('Tools', 'Source', 'Content', 'Developer/Authoring'):
        for key, f in files(module / stem).items():
            if '__pycache__' not in key and f.suffix != '.pyc':
                payload[f.relative_to(module).as_posix()] = f
    for key in ('art-import.json', 'editor-references.json', 'asset-manifest.json', 'process-assets.json', 'walk-assets.json', 'frame-assets.json',
                'catwalk-routes.json', 'native-ports.json', 'motion-presets.json', 'industry-settings.schema.json',
                'Example.Profile.Mill.json', 'AUTHORING.md', 'PROVIDERS.md', 'Verification/content.json',
                'distance-assets.json', 'Verification/distance.json', 'DISTANCE.md',
                'Verification/uv-targets.json', 'Verification/uv-precision.json', 'Verification/surfaces.json',
                'VERIFYING.md', 'Verification/offline.json'):
        payload['Developer/' + key] = module / 'Developer' / key
    payload[descriptor.name] = descriptor
    payload['README.md'] = module / 'README.md'
    check(all(f.is_file() for f in payload.values()), 'Missing source package input')
    return payload

def source():
    archive(name + '-' + read(descriptor)['VersionName'] + '-Source', source_payload())

def review():
    # Keep just modular meshes and their local viewer. No game install,
    # cooked SDK, player profiles or private runtime logs in the package.
    check_file = module / 'Developer/Verification/evidence.json'
    verification = read(check_file)
    check(verification.get('offline') == verify(), 'Historical review images require fresh verification')
    viewer = qa / 'inspection/index.html'
    data = {'review.html': qa / 'review.html', 'inspection/index.html': viewer}
    for row in verification['frames']:
        key = row['key']
        check(re.fullmatch(r'(before-ultra/)?inspection/[A-Za-z0-9_.]+-(front|rear)\.png', key), key)
        image = qa / key
        check(digest(image) == row['sha256'], key)
        data[key] = image
        script = key.rsplit('-', 1)[0] + '.js'
        data[script] = qa / script
    check(len(data) == 650, 'Review frames or models missing')
    archive(name + '-' + read(descriptor)['VersionName'] + '-Review', data)

def main():
    mode, = sys.argv[1:]
    if mode == 'verify-handoff':
        validate()
        summary = verify()
        summary['editor'] = editor_receipt()
        check(read(stage / 'editor.json') == summary['editor'], 'Editor receipt changed')
        check(read(stage / 'inputs.json') == batch(inputs()), 'Stale cook inputs')
        check(sorted(read(stage / 'cook.json')['packages']) == sorted(inputs()), 'Stale cook inventory')
        delivery = stage / (name + '-' + summary['version'] + '-Steam.zip')
        receipt = read(delivery.with_suffix('.json'))
        check(digest(delivery) == receipt['sha256'], 'Stale Steam archive')
        check(receipt['files'][name + '/Binaries/Win64/' + shipping.name] == digest(shipping),
              'Archived DLL differs from the verified build')
        check(delivery.stat().st_mtime_ns >= (stage / 'cook.json').stat().st_mtime_ns, 'Archive predates cook')
        print(json.dumps(summary))
        return
    if mode == 'verify':
        print(json.dumps(verify(), indent=2))
        return
    check(mode in ('record', 'cook', 'pack', 'source', 'review'), 'Unknown package command')
    check(qa.resolve() == qa and stage.resolve() == stage, 'Redirected handoff')
    if mode not in ('source', 'review'):
        check(module.name == name and os.name == 'nt' and owner.resolve() == owner, 'Wrong private stage')
        check((sdk / 'FactoryGame.uproject').is_file(), 'Existing isolated authoring project required')
        check({d.name for d in (sdk / 'Mods').iterdir()} == {name, 'FactoryParts', 'SML'}, 'Unexpected SDK mods')
    stage.mkdir(parents=True, exist_ok=True)
    if mode == 'record':
        inputs()
        report('build.json', stamp())
        print(validate(), digest(shipping))
    elif mode == 'cook':
        cook()
    elif mode == 'pack':
        pack()
    elif mode == 'review':
        review()
    elif mode == 'source':
        source()
    else:
        raise ValueError('Expected record, cook, pack, review or source')

if __name__ == '__main__':
    main()
