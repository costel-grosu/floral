"""Optimize the generated border PNGs without changing a decoded RGBA pixel."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
import binascii
import hashlib
import html
import json
import shutil
import struct
import subprocess
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'tmp/pad-collection'
DEST = ROOT / 'exports/oneplus-pad-2000x2800-lapis-terracotta'
FFMPEG = shutil.which('ffmpeg')
WIDTH, HEIGHT, BORDER = 2000, 2800, 140


def ffmpeg(*args):
    result = subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', *map(str, args)],
                            capture_output=True, check=False)
    if result.returncode:
        raise RuntimeError(result.stderr.decode(errors='replace')[:1200])
    return result.stdout


def rgba(path):
    return ffmpeg('-i', path, '-frames:v', '1', '-pix_fmt', 'rgba', '-threads', '1', '-f', 'rawvideo', 'pipe:1')


def png_chunk(kind, data):
    return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', binascii.crc32(kind + data) & 0xffffffff)


def optimize(entry):
    source = WORK / entry['raw']
    header = source.read_bytes()[:33]
    assert header[:8] == b'\x89PNG\r\n\x1a\n'
    assert struct.unpack('>II', header[16:24]) == (WIDTH, HEIGHT)
    pixels = rgba(source)
    assert len(pixels) == WIDTH * HEIGHT * 4
    alpha = pixels[3::4]
    clear_count = (WIDTH - 2*BORDER) * (HEIGHT - 2*BORDER)
    assert alpha.count(0) == clear_count, f"Unexpected clear area: {entry['png']}"
    assert alpha.count(255) == WIDTH*HEIGHT-clear_count, 'The colored border must be opaque'
    clear_row = bytes((WIDTH-2*BORDER)*4)
    for y in range(BORDER, HEIGHT-BORDER):
        start = (y*WIDTH+BORDER)*4
        assert pixels[start:start+len(clear_row)] == clear_row, 'A mark entered the transparent center'
    original_hash = hashlib.sha256(pixels).hexdigest()
    # A binary-alpha PNG can use a transparent RGB key with no quantization,
    # provided that key is not also an opaque artwork color. Verify by pixels.
    # This conservative byte search can only reject an extra key candidate;
    # decoded-pixel equality below remains the final acceptance check.
    key_eligible = b'\0\0\0\xff' not in pixels
    del pixels, alpha
    target = DEST / entry['png']
    temporary = WORK / 'compressed' / Path(entry['png']).parent.name
    temporary.mkdir(parents=True, exist_ok=True)
    rgba_file = temporary / (source.stem + '-rgba.png')
    ffmpeg('-y', '-i', source, '-frames:v', '1', '-c:v', 'png', '-pix_fmt', 'rgba',
           '-compression_level', '9', '-pred', 'mixed', '-threads', '1', '-update', '1', rgba_file)
    candidates = [(source, 'RGBA PNG'), (rgba_file, 'RGBA PNG, adaptive filtering + DEFLATE 9')]
    if key_eligible:
        rgb_file = temporary / (source.stem + '-rgb.png')
        ffmpeg('-y', '-i', source, '-frames:v', '1', '-c:v', 'png', '-pix_fmt', 'rgb24',
               '-compression_level', '9', '-pred', 'mixed', '-threads', '1', '-update', '1', rgb_file)
        data = rgb_file.read_bytes()
        assert data[25] == 2, 'The RGB candidate must use truecolor PNG'
        rgb_file.write_bytes(data[:33] + png_chunk(b'tRNS', b'\0'*6) + data[33:])
        candidates.append((rgb_file, 'RGB PNG + exact transparency key, adaptive filtering + DEFLATE 9'))
    for candidate, _ in candidates[1:]:
        assert hashlib.sha256(rgba(candidate)).hexdigest() == original_hash, f'Pixel change in {candidate}'
    best, encoding = min(candidates, key=lambda item: item[0].stat().st_size)
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(best, target)
    geometry = hashlib.sha256()
    for node in ET.parse(WORK/entry['svg']).iter('{http://www.w3.org/2000/svg}path'):
        geometry.update((node.get('d','')+'|'+node.get('stroke-width','')+'\n').encode())
    return {**entry, 'bytes':target.stat().st_size, 'unoptimizedPngBytes':source.stat().st_size,'geometrySha256':geometry.hexdigest(),
            'encoding':encoding, 'decodedRgbaSha256':original_hash, 'fileSha256':hashlib.sha256(target.read_bytes()).hexdigest(),
            'verified':{'width':WIDTH,'height':HEIGHT,'transparentPixels':clear_count,
                        'opaqueBorderPixels':WIDTH*HEIGHT-clear_count,'pixelIdenticalAfterCompression':True}}


def write_index(manifest):
    sections = []
    for family in dict.fromkeys(e['family'] for e in manifest['entries']):
        entries = [e for e in manifest['entries'] if e['family'] == family]
        cards = []
        for entry in entries:
            label = f"Generation {entry['generation']} · {entry['paletteName']}"
            path = html.escape(entry['png'], quote=True)
            cards.append(f'<figure><a href="{path}" download><img src="{path}" width="2000" height="2800" loading="lazy" decoding="async" alt="{html.escape(entry["familyName"]+", "+label)}"></a><figcaption><a href="{path}" download>{label}</a><span>{entry["bytes"]/1024:.0f} KiB</span></figcaption></figure>')
        sections.append(f'<section><h2>{html.escape(entries[0]["familyName"])}</h2><div class="grid">{"".join(cards)}</div></section>')
    total = sum(e['bytes'] for e in manifest['entries'])/1024/1024
    document = '''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>OnePlus Pad border collection</title><style>
*{box-sizing:border-box}body{margin:0;background:#f2efe7;color:#27372e;font:15px system-ui,sans-serif}main{max-width:1320px;margin:auto;padding:28px}h1{font:36px Georgia,serif;margin:0 0 12px}h2{font:26px Georgia,serif;margin:30px 0 12px}p{line-height:1.55}.tools{display:flex;align-items:center;gap:12px;flex-wrap:wrap}select{font:inherit;padding:8px;border:1px solid #aaa;border-radius:6px}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}figure{margin:0}figure>a{display:block;line-height:0;background-color:#f8f8f8;background-image:conic-gradient(#ddd 25%,transparent 0 50%,#ddd 0 75%,transparent 0);background-size:20px 20px;box-shadow:0 3px 14px #0002}body[data-preview="paper"] figure>a{background:#fffaf0}body[data-preview="dark"] figure>a{background:#17242d}img{width:100%;height:auto}figcaption{display:flex;gap:10px;justify-content:space-between;font-size:12px;padding:10px 0}a{color:#31573c}figcaption span{color:#6b756d;white-space:nowrap}footer{margin-top:32px;padding-top:20px;border-top:1px solid #ccc;font-size:13px}@media(max-width:850px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:480px){main{padding:16px}h1{font-size:28px}figcaption{display:block}figcaption span{display:block;margin-top:3px}}
</style></head><body data-preview="checker"><main><h1>OnePlus Pad border collection</h1><p>24 lossless transparent PNGs · 2000 × 2800 pixels · 140 px borders.<br>Two growth variations for each of six motif families, each in Lapis and Terracotta. The colored border stays opaque; the center is fully transparent. No sample text.</p><div class="tools"><label for="preview">Preview behind transparency</label><select id="preview"><option value="checker">Checkerboard</option><option value="paper">Warm paper</option><option value="dark">Charcoal</option></select><span>Click an image to download it.</span></div>'''
    document += ''.join(sections)
    document += f'<footer>{total:.2f} MiB across 24 PNGs. Exact decoded pixels verified after compression. No color quantization.<br><a href="manifest.json">Settings, seeds, file sizes and verification</a> · <a href="README.txt">Collection notes</a></footer></main><script>document.getElementById("preview").addEventListener("change",event=>document.body.dataset.preview=event.target.value);</script></body></html>'
    (DEST/'index.html').write_text(document, encoding='utf-8')


def main():
    if not FFMPEG:
        raise RuntimeError('ffmpeg is required for lossless PNG optimization and pixel verification')
    manifest = json.loads((DEST/'manifest.json').read_text(encoding='utf-8'))
    results = {}
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs = {pool.submit(optimize, entry):entry for entry in manifest['entries']}
        for future in as_completed(jobs):
            result = future.result()
            results[result['png']] = result
            print(json.dumps({'file':result['png'],'bytes':result['bytes'],'verified':True}), flush=True)
    manifest['entries'] = [results[e['png']] for e in manifest['entries']]
    assert len(manifest['entries']) == 24
    assert len({e['decodedRgbaSha256'] for e in manifest['entries']}) == 24, 'All variants must be distinct'
    for family in {e['family'] for e in manifest['entries']}:
        generations=[]
        for generation in [1,2]:
            pair=[e for e in manifest['entries'] if e['family']==family and e['generation']==generation]
            assert len(pair)==2 and len({e['geometrySha256'] for e in pair})==1, 'Palette versions must share identical geometry'
            generations.append(pair[0]['geometrySha256'])
        assert generations[0]!=generations[1], 'The two generations must have different growth'
    original = sum(e['unoptimizedPngBytes'] for e in manifest['entries'])
    optimized = sum(e['bytes'] for e in manifest['entries'])
    manifest['format'] = 'PNG, lossless colors and transparency; no color quantization'
    manifest['compression'] = {'unoptimizedPngBytes':original,'optimizedPngBytes':optimized,'reductionPercent':round((1-optimized/original)*100,2)}
    (DEST/'manifest.json').write_text(json.dumps(manifest, indent=2, ensure_ascii=False),encoding='utf-8')
    (DEST/'README.txt').write_text('OnePlus Pad border collection\n\n24 PNGs: 6 motif families x 2 independent growth seeds x 2 palettes.\nPalettes: Lapis and Terracotta (the editor calls this palette Terracotta, indigo & ochre).\nCanvas: 2000 x 2800 pixels. Border: 140 pixels on all four screen edges.\nCenter: fully transparent, from (140,140), size 1720 x 2520 pixels.\nThe colored border background is opaque. No text or sample page is included.\n\nOpen index.html for a visual catalog, or browse png/lapis and png/terracotta.\nMatched palette versions use the same seed and geometry. Generations 01 and 02 have different growth.\n\nPNG compression is lossless. No palette reduction, quantization or color alteration was applied.\nEvery optimized file was decoded to RGBA and compared exactly with its source raster.\nWhere possible, RGB plus an exact transparency key saves space without changing a single RGBA pixel.\nSettings, seeds, checksums and pixel-validation details are recorded in manifest.json.\n',encoding='utf-8')
    write_index(manifest)
    archive = DEST.with_suffix('.zip')
    files = [DEST/e['png'] for e in manifest['entries']] + [DEST/'index.html',DEST/'manifest.json',DEST/'README.txt']
    with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as bundle:
        for path in files:
            bundle.write(path,path.relative_to(DEST))
    with zipfile.ZipFile(archive) as bundle:
        assert bundle.testzip() is None
        assert len([name for name in bundle.namelist() if name.endswith('.png')]) == 24
    print(json.dumps({'files':24,'pngBytes':optimized,'reductionPercent':manifest['compression']['reductionPercent'],'zip':str(archive),'zipBytes':archive.stat().st_size}),flush=True)


if __name__ == '__main__':
    main()
