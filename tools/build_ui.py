#!/usr/bin/env python3
"""Turn the design board (ui/Tofalos.dc.html) into the plugin's web UI: one self-contained page,
Resources/ui/index.html, with the dcmini renderer, the parameter bridge and the fonts inlined."""
import base64, pathlib, re, sys

# python tools/build_ui.py         -> Resources/ui/index.html       (Tofalos, the wide VST window)
# python tools/build_ui.py rack    -> Resources/ui-rack/index.html  (Tofalos Rack: folding rack devices, monitor panel)
RACK = len(sys.argv) > 1 and sys.argv[1] == 'rack'
W = 2100 if RACK else 3100

root = pathlib.Path(__file__).resolve().parent.parent
ui = root / 'ui'
src = (ui / 'Tofalos.dc.html').read_text(encoding='utf-8')

xdc = re.search(r'<x-dc>.*?</x-dc>', src, re.S).group(0)
xdc = re.sub(r'<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>\s*', '', xdc)   # fonts are embedded below
# in the plugin the window follows the content's height (the board's fixed canvas height left a dark band below)
xdc = xdc.replace('width: 3100px; min-height: 2240px;', 'width: 3100px;', 1)
xdc = xdc.replace(' · TEST EXAMPLE, NO SOUND', '', 1)

def sub1(text, old, new):
    assert text.count(old) >= 1, 'rack patch target missing: ' + old[:60]
    return text.replace(old, new)

if RACK:
    xdc = sub1(xdc, 'width: 3100px;', 'width: %dpx;' % W)
    # narrower window: keep the header on one line
    xdc = sub1(xdc, 'letter-spacing: .18em; color: {{th.text}}">BASS SYNTH · HEAVY DUTY', 'letter-spacing: .18em; white-space: nowrap; color: {{th.text}}">RACK · BASS SYNTH')
    xdc = sub1(xdc, 'min-width: 260px; font-size: 13px;', 'min-width: 100px; font-size: 13px;')
    xdc = sub1(xdc, '<div style="display: flex; flex-direction: column; gap: 14px; padding: 0 20px">\n<sc-for list="{{units}}"',
        '<div style="display: flex; align-items: center; gap: 10px; padding: 0 20px 10px">'
        '<span style="font-size: 16px; font-weight: 800; letter-spacing: .16em; color: #F2B200; margin-right: 8px">RACK VIEW</span>'
        '<button class="tf-btn" onClick="{{rackMonFlip}}" aria-pressed="{{rackMonOn}}" style="{{rackMonStyle}}">{{rackMonTxt}}</button>'
        '<button class="tf-btn" onClick="{{rackAll}}" style="{{rackAllStyle}}">UNFOLD ALL</button>'
        '<button class="tf-btn" onClick="{{rackNone}}" style="{{rackNoneStyle}}">FOLD ALL</button></div>\n'
        '<div style="display: flex; flex-direction: column; gap: 14px; padding: 0 20px">\n<sc-for list="{{units}}"')
    for m in ('m', 'm2'):
        xdc = sub1(xdc, '<span style="{{%s.viewLens}}">FULL</span></button>\n</sc-if>' % m,
            '<span style="{{%s.viewLens}}">FULL</span></button>\n</sc-if>\n<sc-if value="{{%s.hasFold}}" hint-placeholder-val="{{ false }}">'
            '<button class="tf-btn" onClick="{{%s.foldFlip}}" aria-pressed="{{%s.foldOpen}}" aria-label="{{%s.foldName}}" title="{{%s.foldName}}" style="{{%s.foldStyle}}">{{%s.foldTxt}}</button>\n</sc-if>' % ((m,) * 8))
    xdc = sub1(xdc, 'flex-direction: column; gap: 14px; flex: 0 0 auto">\n<sc-for list="{{m.mods}}"', 'flex-direction: column; gap: 14px; flex: {{m.sf}}">\n<sc-for list="{{m.mods}}"')
script = re.search(r'<script type="text/x-dc" data-dc-script[^>]*>(.*?)</script>', src, re.S).group(1)
# windows share each row's spare width, so every row reaches the right edge (no dark gap at the end of a row)
script = script.replace("'0 0 auto'", "'1 1 auto'").replace("'1 1 0'", "'1 1 auto'")
if RACK:
    script = sub1(script, 'const BW = 3100, BH = 2240,', 'const BW = %d, BH = 2240,' % W)
    script = sub1(script, 'units: this.units(ctl, lfoPts),', 'units: this.rackUnits(this.units(ctl, lfoPts)), ...this.rackBar(),')
    script = sub1(script, '\n  renderVals() {', '\n' + (ui / 'rack.js').read_text(encoding='utf-8') + '  renderVals() {')
bridge = (ui / 'bridge.js').read_text(encoding='utf-8')
if RACK: bridge = sub1(bridge, 'const BW = 3100;', 'const BW = %d;' % W)

faces = ''.join(
    "@font-face{font-family:'Barlow Condensed';font-weight:%s;font-style:normal;src:url(data:font/woff2;base64,%s) format('woff2')}\n"
    % (w, base64.b64encode((ui / 'fonts' / f'BarlowCondensed-{w}.woff2').read_bytes()).decode())
    for w in (500, 600, 700, 800))

page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{'Tofalos Rack' if RACK else 'Tofalos'}</title>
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
<script>{bridge}</script>
</body>
</html>
'''
out = root / 'Resources' / ('ui-rack' if RACK else 'ui') / 'index.html'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(page, encoding='utf-8')
print(out, len(page))
