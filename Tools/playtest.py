"""Offline review of an existing private runtime log. Never start a game.

The CL 588266 Steam process can ask an already-running client to start the
installed copy even with offline flags, hidden startup, a separate desktop
and no audio. That client isn't bound to the private desktop or flags.
"""
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1] / '.qa/Runtime'

def inspect(run):
    if not re.fullmatch(r'(inspect|sweep|dense)-[0-9]+', run):
        raise ValueError('Provide an existing private test directory name. Game launches are disabled.')
    folder = root / run
    if folder.resolve() != folder:
        raise ValueError('Expected local test folder')
    log = (folder / 'game.log').read_text(encoding='utf-8-sig', errors='replace')
    if 'Game restarting within Steam client' in log:
        raise RuntimeError('Steam restart requested. Reject the session regardless of process exit status.')
    if 'all audio being disabled' not in log or '-RenderOffscreen' not in log:
        raise RuntimeError('Missing silent offscreen evidence')
    result = (folder / 'results.txt').read_text(encoding='utf-8-sig')
    if 'Private world started' not in result or 'FAIL ' in result:
        raise RuntimeError('Missing world evidence or actor failures')
    if run.startswith('dense-'):
        if '240 frames ms' not in result or 'END idle frame sample' not in result:
            raise RuntimeError('Incomplete frame sample')
    else:
        if 'END complete fitted=20 inspected=20' not in result:
            raise RuntimeError('Incomplete actor results')
        if run.startswith('inspect-') and len(list(folder.glob('*.png'))) != 40:
            raise RuntimeError('Missing pairs')
    print(result)

if __name__ == '__main__':
    directory, = sys.argv[1:]
    inspect(directory)
