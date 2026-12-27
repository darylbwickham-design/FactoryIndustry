"""Make a private offscreen test root. No links, launcher or player profiles."""
import hashlib
import json
from pathlib import Path
import shutil
import sys
import zipfile

module = Path(__file__).resolve().parents[1]
qa = module / '.qa'
run = qa / 'Runtime'
game = run / 'game'
mods = game / 'FactoryGame/Mods'
source = Path('D:/Program Files/steam/steamapps/common/Satisfactory')
baseline = module.parents[1] / 'ReleaseBaseline/Overtime-Modular-8.7.13-dev-Industry-0.4.5-dev-Steam.verification.json'

def stage():
    if game.exists() or run.resolve() != run:
        raise FileExistsError('Expected fresh private runtime stage')
    game.mkdir(parents=True)
    def ignore(directory, names):
        return [n for n in names if n.endswith(('.pdb', '.smm')) or n in ['Saved', 'Intermediate', '.git']]
    for name in ['Engine/Binaries', 'Engine/Config', 'Engine/Content', 'Engine/Plugins',
                 'FactoryGame/Content', 'FactoryGame/Plugins', 'FactoryGame/Binaries',
                 'FactoryGame/Mods/GameFeatures', 'FactoryGame/Mods/LivestreamIntegration', 'FactoryGame/Mods/SML']:
        if (source / name).is_dir():
            print(name, flush=True)
            shutil.copytree(source / name, game / name, ignore=ignore)
    receipt = json.loads(baseline.read_bytes())
    archive = baseline.parent / receipt['archive']
    with archive.open('rb') as stream:
        if hashlib.file_digest(stream, 'sha256').hexdigest() != receipt['sha256']:
            raise ValueError('Unexpected baseline')
    with zipfile.ZipFile(archive) as z:
        for key, h in receipt['payload'].items():
            if not key.startswith('FactoryParts/'):
                continue
            dst = mods / key
            if not dst.resolve().is_relative_to(mods / 'FactoryParts'):
                raise ValueError(key)
            data = z.read(key)
            if hashlib.sha256(data).hexdigest() != h:
                raise ValueError('Baseline hash ' + key)
            dst.parent.mkdir(parents=True, exist_ok=True)
            dst.write_bytes(data)
    for mod, release in [('FactoryParts', '0.4.1'), ('SML', '3.12.1')]:
        desc = mods / mod / (mod + '.uplugin')
        if json.loads(desc.read_text(encoding='utf-8-sig'))['SemVersion'] != release:
            raise ValueError(mod)
    print('Isolated runtime staged. Industry package still required.')

def add():
    bundle = qa / 'handoff/FactoryIndustry-0.4.5-dev-Steam.zip'
    receipt = json.loads(bundle.with_suffix('.json').read_bytes())
    if hashlib.sha256(bundle.read_bytes()).hexdigest() != receipt['sha256']:
        raise ValueError('Industry archive changed')
    with zipfile.ZipFile(bundle) as z:
        if sorted(z.namelist()) != sorted(receipt['files']):
            raise ValueError('Unexpected archive contents')
        for key, h in receipt['files'].items():
            dest = mods / key
            if not dest.resolve().is_relative_to(mods / 'FactoryIndustry'):
                raise ValueError(key)
            data = z.read(key)
            if hashlib.sha256(data).hexdigest() != h:
                raise ValueError(key)
            dest.parent.mkdir(exist_ok=True, parents=True)
            if dest.exists() and dest.stat().st_nlink != 1:
                raise ValueError('Refusing to modify linked file')
            dest.write_bytes(data)
            with dest.open('rb') as stream:
                if hashlib.file_digest(stream, 'sha256').hexdigest() != h:
                    raise ValueError('Staged file changed ' + key)
    print('Private Industry test payload matches receipt')

def instrument():
    # Rehydrate only the private stage from the clean release, then substitute
    # a one-run QA binary whose source matches the current diagnostic tool.
    add()
    leaf = 'FactoryGameSteam-FactoryIndustry-Win64-Shipping.dll'
    target = mods / 'FactoryIndustry/Binaries/Win64' / leaf
    tests = sorted((d for d in run.glob('test-*') if (d / leaf).is_file()), reverse=True)
    probe = tests[0]
    if (probe.resolve() != probe or (probe / 'PrivateReview.cpp').read_bytes() !=
            (module / 'Tools/PrivateReview.cpp').read_bytes()):
        raise ValueError('Recompile the private test')
    source = (probe / leaf).read_bytes()
    if 'IndustryPrivateReview'.encode('utf-16le') not in source:
        raise ValueError('Missing test handler')
    if target.resolve() != target or target.stat().st_nlink != 1:
        raise ValueError('Expected isolated test target')
    target.write_bytes(source)
    print('QA binary', probe.name, hashlib.sha256(source).hexdigest())

if __name__ == '__main__':
    if module.name != 'FactoryIndustry' or game.resolve() != game:
        raise ValueError(module)
    mode, = sys.argv[1:]
    {'stage': stage, 'add': add, 'instrument': instrument}[mode]()
