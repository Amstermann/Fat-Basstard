#!/usr/bin/env python3
"""Turn the design board (ui/Tofalos.dc.html) into the plugin's web UI: one self-contained page,
Resources/ui/index.html, with the dcmini renderer, the parameter bridge and the fonts inlined."""
import base64, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
ui = root / 'ui'
src = (ui / 'Tofalos.dc.html').read_text(encoding='utf-8')

xdc = re.search(r'<x-dc>.*?</x-dc>', src, re.S).group(0)
xdc = re.sub(r'<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>\s*', '', xdc)   # fonts are embedded below
# in the plugin the window follows the content's height (the board's fixed canvas height left a dark band below)
xdc = xdc.replace('width: 3100px; min-height: 2240px;', 'width: 3100px;', 1)
xdc = xdc.replace(' · TEST EXAMPLE, NO SOUND', '', 1)
script = re.search(r'<script type="text/x-dc" data-dc-script[^>]*>(.*?)</script>', src, re.S).group(1)
# windows share each row's spare width, so every row reaches the right edge (no dark gap at the end of a row)
script = script.replace("'0 0 auto'", "'1 1 auto'").replace("'1 1 0'", "'1 1 auto'")

faces = ''.join(
    "@font-face{font-family:'Barlow Condensed';font-weight:%s;font-style:normal;src:url(data:font/woff2;base64,%s) format('woff2')}\n"
    % (w, base64.b64encode((ui / 'fonts' / f'BarlowCondensed-{w}.woff2').read_bytes()).decode())
    for w in (500, 600, 700, 800))

page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Tofalos</title>
<style>
{faces}html,body{{margin:0;background:#23221F;overflow:hidden}}
#dc-root{{transform-origin:0 0}}
</style>
</head>
<body>
<div id="dc-root"></div>
<template id="dc-tpl">{xdc}</template>
<script>{(ui / 'dcmini.js').read_text(encoding='utf-8')}</script>
<script>{script}</script>
<script>{(ui / 'bridge.js').read_text(encoding='utf-8')}</script>
</body>
</html>
'''
out = root / 'Resources' / 'ui' / 'index.html'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(page, encoding='utf-8')
print(out, len(page))
