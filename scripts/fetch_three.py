"""Download the pinned Three.js runtime; no build tools required."""
from pathlib import Path
from urllib.request import urlopen

VERSION = '0.180.0'
ROOT = Path(__file__).resolve().parents[1] / 'vendor' / 'three'
for name in ['build/three.module.js', 'build/three.core.js', 'examples/jsm/controls/OrbitControls.js', 'LICENSE']:
    target = ROOT / name
    target.parent.mkdir(parents=True, exist_ok=True)
    with urlopen(f'https://cdn.jsdelivr.net/npm/three@{VERSION}/{name}', timeout=40) as response:
        target.write_bytes(response.read())
    print(f'{name}: {target.stat().st_size} bytes')
