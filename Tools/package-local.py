"""Industry-only, private Steam handoff. No launcher, game, live mods or network."""
from pathlib import Path
import csv
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
import zipfile

name = 'FactoryIndustry'
module = Path(__file__).resolve().parents[1]
root = module.parents[1]
qa = module / '.qa'
sdk = qa / 'SDK'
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
    for f in ('check.log', 'ShippingCheck.log'):
        check('Result: Succeeded' in (sdk / f).read_text(errors='replace')[-1500:], 'Failed ' + f)
    return {'sources': batch(files(module / 'Source')), 'descriptor': digest(descriptor),
            'shipping': digest(shipping), 'editor': digest(editor)}

def validate():
    check(read(stage / 'build.json') == stamp(), 'Rebuild and record both targets before packaging')
    desc = read(descriptor)
    check(desc['GameVersion'] == '>=588266 <588267', 'Unexpected game version')
    check({p['Name']: p['SemVersion'] for p in desc['Plugins']} ==
          {'SML': '^3.12.1', 'FactoryParts': '^0.4.1'}, 'Unexpected dependency')
    check(desc['VersionName'].removesuffix('-dev') == desc['SemVersion'], 'Version mismatch')
    return desc['VersionName']

def inputs():
    content = {k: v for k, v in files(module / 'Content').items() if v.stem not in archive_only}
    checked = read(module / 'Developer/asset-manifest.json') + read(module / 'Developer/Verification/uv-precision.json')
    check(len(checked) == len({a['name'] for a in checked}) == 237, 'Unexpected Industry import count')
    for item in checked:
        asset = content['Works/' + item['name'] + '.uasset']
        check(item['asset'] == digest(asset), 'Stale asset ' + str(asset))
    return content

def cook():
    validate()
    expected = inputs()
    output = owner / 'Content'
    for key, source in expected.items():
        target = output / key
        if target.exists() and digest(target) == digest(source):
            continue
        target.parent.mkdir(exist_ok=True, parents=True)
        check(target.resolve() == target and (not target.exists() or target.stat().st_nlink == 1), str(target))
        shutil.copyfile(source, target)
    check(batch(files(output)) == batch(expected), 'Private cook includes unexpected packages')
    if sandbox.exists():
        # Retain prior private outputs for diagnosis. No recursive cleaning.
        check(sandbox.resolve() == sandbox and sandbox.is_relative_to(owner), str(sandbox))
        sandbox.rename(sandbox.with_name('Windows-' + str(time.time_ns())))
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
    check({'M_FI_Beam', 'M_FI_Pour', 'M_Billet9'} <= shaders.keys() and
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
    if target.exists():
        target = stage / (stem + '-' + str(time.time_ns()) + '.zip')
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

def source():
    # Preserve original relative paths for CAD regeneration without shipping the
    # private SDK, game, logs, credentials or any neighbouring module's code.
    payload = {}
    for stem in ('Tools', 'Source', 'Developer', 'Content'):
        for key, f in files(module / stem).items():
            if '__pycache__' not in key and f.stem not in archive_only:
                payload[f.relative_to(root).as_posix()] = f
    for f in list(module.glob('*.md')) + [descriptor, root / 'QA/factory-building-mappings-corrected.json']:
        payload[f.relative_to(root).as_posix()] = f
    art = root / 'Reference/PreGrid/mods/OvertimeDev/Tools/Art'
    for file in ('mesh', 'finish', 'studio', 'unique-faces', 'access', 'district/siting', 'port-layout', 'hardware'):
        p = art / (file + '.cjs')
        payload[p.relative_to(root).as_posix()] = p
    for row in read(qa / 'before-ultra/bodies.json'):
        f = root / 'IndustryGrid/ModelQA/Raw' / (row['name'] + '.json')
        check(row['sha256'] == digest(f), str(f))
        payload[f.relative_to(root).as_posix()] = f
    for row in read(module / 'Developer/Verification/uv-targets.json'):
        item = qa / 'uv-backup' / (row['name'] + '.uasset')
        check(digest(item) == row['base'], str(item))
        payload['Modules/FactoryIndustry/.qa/uv-backup/' + item.name] = item
        geo = item.with_suffix('.bin')
        payload['Modules/FactoryIndustry/.qa/uv-backup/' + geo.name] = geo
    payload['Modules/FactoryIndustry/.qa/foundry/precision.json'] = qa / 'foundry/precision.json'
    archive(name + '-' + read(descriptor)['VersionName'] + '-Source', payload)

def review():
    # Keep just modular meshes and their local viewer. No game install,
    # cooked SDK, player profiles or private runtime logs in the package.
    check_file = module / 'Developer/Verification/evidence.json'
    verification = read(check_file)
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
    check(module.name == name and os.name == 'nt' and owner.resolve() == owner, 'Wrong private stage')
    check({d.name for d in (sdk / 'Mods').iterdir()} == {name, 'FactoryParts', 'SML'}, 'Unexpected SDK mods')
    stage.mkdir(exist_ok=True)
    check(stage.resolve() == stage, 'Redirected handoff')
    mode, = sys.argv[1:]
    if mode == 'record':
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
