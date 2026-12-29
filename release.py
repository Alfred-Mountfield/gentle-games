#!/usr/bin/env python3
"""Stamp sw.js with a hash of every file the app needs. Run before each commit."""
import base64, hashlib, json, pathlib, re
root = pathlib.Path(__file__).resolve().parent
names = {'./': 'index.html'} | {f: f for f in
    ['levels.js', 'arrows.js', 'garden.js', 'tiles.js', 'solitaire.js', 'words.js', 'shell.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png']}
files = {k: 'sha256-' + base64.b64encode(hashlib.sha256((root / f).read_bytes()).digest()).decode()
         for k, f in names.items()}
version = hashlib.sha256(json.dumps(files).encode()).hexdigest()[:10]
sw = root / 'sw.js'
s = re.sub(r'const FILES = .*; // release', lambda _: f'const FILES = {json.dumps(files)}; // release', sw.read_text())
s = re.sub(r"const CACHE = .*; // release", f"const CACHE = PREFIX + '{version}'; // release", s)
sw.write_text(s)
print(version)
