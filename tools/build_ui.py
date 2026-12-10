#!/usr/bin/env python3
"""Turn the design board (ui/Tofalos.dc.html) into the plugin's web UI: one self-contained page,
Resources/ui/index.html, with the dcmini renderer, the parameter bridge and the fonts inlined."""
import base64, pathlib, re, sys

# python tools/build_ui.py         -> Resources/ui/index.html       (Tofalos, the wide VST window)
# python tools/build_ui.py rack    -> Resources/ui-rack/index.html  (Tofalos Rack: folding rack devices, monitor panel)
RACK = len(sys.argv) > 1 and sys.argv[1] == 'rack'
W = 1950 if RACK else int(__import__('os').environ.get('WIDE_W', 3100))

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

if not RACK and W != 3100:
    xdc = sub1(xdc, 'width: 3100px;', 'width: %dpx;' % W)
    # narrower wide window (Geo): a row of windows that doesn't fit wraps onto the next line
    xdc = sub1(xdc, '<sc-for list="{{units}}" as="u" hint-placeholder-count="3">\n<div style="display: flex; align-items: stretch">', '<sc-for list="{{units}}" as="u" hint-placeholder-count="3">\n<div style="display: flex; flex-wrap: wrap; row-gap: 14px; align-items: stretch">')
if RACK:
    xdc = sub1(xdc, 'width: 3100px;', 'width: {{rackW}}px;' if RACK else 'width: %dpx;' % W)
    # narrower window: keep the header on one line
    xdc = sub1(xdc, 'letter-spacing: .18em; color: {{th.text}}">BASS SYNTH · HEAVY DUTY', 'letter-spacing: .18em; white-space: nowrap; color: {{th.text}}">RACK · BASS SYNTH')
    xdc = sub1(xdc, 'min-width: 260px; font-size: 13px;', 'min-width: 100px; font-size: 13px;')
    # narrow rack (PANELS closed): the header button group wraps instead of running out of the window
    xdc = sub1(xdc, '<div style="position: relative; display: flex; align-items: center; gap: 6px; margin-left: auto">', '<div style="position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-left: auto">')
    xdc = sub1(xdc, '<div style="display: flex; align-items: center; justify-content: space-between; padding: 12px 24px; gap: 24px">',
        '<div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; padding: 12px 24px; gap: 10px 24px">')
    BAR = ('<div style="display: flex; align-items: center; gap: 8px; padding: 0 20px 10px; flex-wrap: wrap">'
        '<span style="font-size: 16px; font-weight: 800; letter-spacing: .16em; color: #F2B200; margin: 0 8px 0 0">RACK VIEW</span>'
        '<span style="font-size: 13px; font-weight: 800; letter-spacing: .14em; color: #9A937F">ALL</span>'
        '<button class="tf-btn" onClick="{{rackAllFull}}" style="{{rackAllStyle}}">FULL</button>'
        '<button class="tf-btn" onClick="{{rackAllComp}}" style="{{rackAllStyle}}">COMPACT</button>'
        '<button class="tf-btn" onClick="{{rackAllGraph}}" style="{{rackAllStyle}}">GRAPH</button>'
        '<button class="tf-btn" onClick="{{rackManyFlip}}" aria-pressed="{{rackManyOn}}" style="{{rackManyStyle}}">KEEP MANY OPEN</button>'
        '<span style="flex: 1"></span>'
        '<sc-for list="{{rackShows}}" as="rs"><button class="tf-btn" onClick="{{rs.pick}}" aria-pressed="{{rs.on}}" style="{{rs.style}}">{{rs.lbl}}</button></sc-for>'
        '<span style="font-size: 16px; font-weight: 800; letter-spacing: .16em; color: #F2B200; margin: 0 8px 0 40px">I / O</span>'
        '<button class="tf-btn" onClick="{{ioBasic}}" style="{{ioBasicStyle}}">BASIC</button>'
        '<button class="tf-btn" onClick="{{ioFullPick}}" style="{{ioFullStyle}}">FULL</button></div>\n')
    # master STOP (rack): halts all animations / displays to save processing power; sound is not affected
    xdc = sub1(xdc, '<button class="tf-btn" onClick="{{rollAll}}"', '<button class="tf-btn" onClick="{{animStopFlip}}" aria-pressed="{{animStopOn}}" aria-label="{{animStopName}}" title="{{animStopName}}" style="{{animStopStyle}}; height: 40px; margin-right: 10px">{{animStopTxt}}</button>\n<button class="tf-btn" onClick="{{rollAll}}"')
    xdc = sub1(xdc, '<div style="display: flex; flex-direction: column; gap: 14px; padding: 0 20px">\n<sc-for list="{{units}}"',
        BAR + '<div style="display: flex; flex-direction: column; gap: 14px; padding: 0 20px">\n<sc-for list="{{units}}"')
    FOLD = ('<sc-if value="{{%s.hasRv}}" hint-placeholder-val="{{ false }}"><div role="group" aria-label="Device view" style="{{%s.rvBox}}">'
        '<button class="tf-btn" onClick="{{%s.rvFull}}" aria-pressed="{{%s.rvFullOn}}" style="{{%s.rvFullStyle}}">FULL</button>'
        '<button class="tf-btn" onClick="{{%s.rvComp}}" aria-pressed="{{%s.rvCompOn}}" style="{{%s.rvCompStyle}}">COMPACT</button>'
        '<button class="tf-btn" onClick="{{%s.rvGraph}}" aria-pressed="{{%s.rvGraphOn}}" style="{{%s.rvGraphStyle}}">GRAPH</button></div></sc-if>')
    for m in ('m', 'm2'):
        xdc = sub1(xdc, '<span style="{{%s.viewLens}}">FULL</span></button>\n</sc-if>' % m,
            '<span style="{{%s.viewLens}}">DETAIL</span></button>\n</sc-if>\n' % m + FOLD % ((m,) * 11))
    # green faceplate / monitor displays: rects + polylines in one svg
    xdc = sub1(xdc, '<sc-if value="{{b.hasScreen}}" hint-placeholder-val="{{ false }}">',
        '<sc-if value="{{b.hasDisp}}" hint-placeholder-val="{{ false }}"><svg viewBox="{{b.vb}}" width="100%" height="{{b.dh}}" preserveAspectRatio="none" '
        'style="display: block; border-radius: 4px; background: #0B140B; border: 2px solid #000; box-shadow: inset 0 0 0 1px #2A4A2A" role="img">'
        '<sc-for list="{{b.rects}}" as="r"><rect x="{{r.x}}" y="{{r.y}}" width="{{r.w}}" height="{{r.h}}" fill="{{r.fill}}" onClick="{{r.pick}}"></rect></sc-for>'
        '<sc-for list="{{b.lines}}" as="ln"><polyline points="{{ln.pts}}" fill="none" stroke="{{ln.col}}" stroke-width="2.2" vector-effect="non-scaling-stroke"></polyline></sc-for></svg></sc-if>\n'
        '<sc-if value="{{b.hasScreen}}" hint-placeholder-val="{{ false }}">')
    # envelope / output faders as faceplate controls
    xdc = sub1(xdc, '<sc-if value="{{c.isKnob}}" hint-placeholder-val="{{ true }}">',
        '<sc-if value="{{c.isFader}}" hint-placeholder-val="{{ false }}"><div style="display: flex; flex-direction: column; align-items: center; gap: 2px; width: 52px">'
        '<svg class="tf-f" viewBox="0 0 80 170" width="40" height="92" tabIndex="0" role="slider" aria-label="{{c.name}}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="{{c.pct}}" style="touch-action: none; cursor: ns-resize" onPointerDown="{{c.down}}" onPointerMove="{{c.move}}" onPointerUp="{{endDrag}}" onKeyDown="{{c.key}}">'
        '<path d="M54 12 h-6 M54 43 h-6 M54 74 h-6 M54 105 h-6 M54 136 h-6 M54 164 h-6" stroke="#1C1B19" stroke-width="2"></path><rect x="33" y="8" width="6" height="160" rx="3" fill="#000"></rect>'
        '<g transform="{{c.capT}}"><path d="M12 -11 h26 l12 11 l-12 11 h-26 z" fill="#1C1B19"></path><line x1="16" y1="0" x2="36" y2="0" stroke="#F2B200" stroke-width="3"></line></g></svg>'
        '<span style="font-size: 12px; font-weight: 800">{{c.label}}</span>'
        '<span style="background: #1C1B19; color: #F2B200; font-weight: 700; font-size: 11px; padding: 0 3px; border-radius: 2px; min-width: 44px; text-align: center">{{c.text}}</span></div></sc-if>\n'
        '<sc-if value="{{c.isKnob}}" hint-placeholder-val="{{ true }}">')
    # right panel: I/O rows (jacks) are drawn inside the stacked-window copy
    xdc = sub1(xdc, '<div style="{{m2.style}}">', '<div data-rk="{{m2.rk}}" data-rv="{{m2.rv}}" style="{{m2.style}}">')
    xdc = sub1(xdc, '<div style="{{m2.body}}">',
        '<sc-if value="{{m2.isIO}}" hint-placeholder-val="{{ false }}"><div style="display: flex; gap: 4px 4px">'
        '<sc-for list="{{m2.jacks}}" as="j"><div style="{{j.plate}}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">'
        '<circle cx="12" cy="12" r="10" fill="#3A3833" stroke="{{j.ring}}" stroke-width="2.5"></circle><circle cx="12" cy="12" r="4.5" fill="#000"></circle></svg>'
        '<span style="font-size: 10px; font-weight: 800; letter-spacing: .08em; color: #C9C2AE">{{j.lbl}}</span></div></sc-for></div></sc-if>\n<div style="{{m2.body}}">'
        '<sc-if value="{{m2.isVis}}" hint-placeholder-val="{{ false }}"><tf-vis data-mode="{{m2.visMode}}"></tf-vis></sc-if>'
        '<sc-if value="{{m2.isIns}}" hint-placeholder-val="{{ false }}"><tf-ins data-mode="{{m2.insMode}}"></tf-ins></sc-if>')
    xy = re.search(r'(<sc-if value="\{\{m2\.full\}\}" hint-placeholder-val="\{\{ true \}\}">\n)(<button class="tf-btn" onClick="\{\{p\.cycX\}\}".*?</button>\n<button class="tf-btn" onClick="\{\{p\.cycY\}\}".*?</button>\n)', xdc)
    assert xy, 'rack patch target missing: X/Y assign buttons'
    xdc = xdc[:xy.start()] + xy.group(2) + xy.group(1) + xdc[xy.end():]
    xdc = sub1(xdc, 'flex-direction: column; gap: 14px; flex: 0 0 auto">\n<sc-for list="{{m.mods}}"', 'flex-direction: column; gap: 14px; flex: {{m.sf}}">\n'
        # collapse arrows in the main rack holder's top corners: close / open the side panels
        '<sc-if value="{{m.arrows}}" hint-placeholder-val="{{ false }}"><div style="display: flex; justify-content: space-between; align-items: center; height: 26px; margin: -2px 0 -6px">'
        '<button class="tf-btn" onClick="{{m.arrL.flip}}" aria-label="{{m.arrL.name}}" title="{{m.arrL.name}}" style="{{m.arrStyle}}">{{m.arrL.txt}}</button>'
        '<span style="font-size: 12px; font-weight: 800; letter-spacing: .3em; color: #5A564C">RACK</span>'
        '<button class="tf-btn" onClick="{{m.arrR.flip}}" aria-label="{{m.arrR.name}}" title="{{m.arrR.name}}" style="{{m.arrStyle}}">{{m.arrR.txt}}</button></div></sc-if>\n'
        '<sc-for list="{{m.mods}}"')
script = re.search(r'<script type="text/x-dc" data-dc-script[^>]*>(.*?)</script>', src, re.S).group(1)
# windows share each row's spare width, so every row reaches the right edge (no dark gap at the end of a row)
script = script.replace("'0 0 auto'", "'1 0 auto'").replace("'1 1 0'", "'1 0 auto'")
if RACK:
    script = sub1(script, 'nPads = st.xyExp ? 6 : 2,', 'nPads = st.xyExp ? 6 : 4,')   # 4 X/Y pads in the rack
    script = sub1(script, 'sz: st.xyExp ? 128 : 190, boxW: (st.xyExp ? 128 : 190)', 'sz: st.xyExp ? 128 : 180, boxW: (st.xyExp ? 128 : 180)')   # bigger pads
    script = sub1(script, "this.state.xyExp ? '6 PADS' : '2 PADS'", "this.state.xyExp ? '6 PADS' : '4 PADS'")
    script = sub1(script, 'const BW = 3100, BH = 2240,', 'const BW = %d, BH = 2240,' % W)
    script = sub1(script, 'units: this.units(ctl, lfoPts),', 'units: this.rackUnits(this.units(ctl, lfoPts), { ctl, faders, outFaders, trace, kb, arpSteps, curStep, envPts: pts, scopeCtls, harmAmps: [subA, ...amps.map((a) => a * midA)].map((a) => Math.min(1, a / maxA)), levels: { sub: subM, mid: midM, fx: outLvl, L: oL, R: oR } }), ...this.rackBar(),')
    # master RANDOM also rolls VISUAL when its dice is on and it is not locked
    script = sub1(script, "for (const t of on) p = { ...p, ...this.rollPatch(t, p.v) };", "for (const t of on) p = { ...p, ...this.rollPatch(t, p.v) }; if (window.TofalosVisual && !(this.state.locks || {}).VISUAL) { if ((this.state.dice || {}).VISUAL) { window.TofalosVisual.randomNow(); on.push('VISUAL'); } else { if (window.TofalosVisual.rollAnalysis()) on.push('AUDIO ANALYSIS'); if (window.TofalosVisual.rollRhythm()) on.push('RHYTHM'); } }")
    # master STOP: the frame loop stops redrawing (only X/Y pad playback, which moves the sound, still runs)
    script = sub1(script, "      const mv = this.xyPlay(now);\n", "      const mv = this.xyPlay(now);\n      if (this.state.animStop) { if (mv) { this.noHist = true; this.setState({ v: { ...this.state.v, ...mv } }); this.noHist = false; } last = now; this.raf = requestAnimationFrame(tick); return; }\n")
    script = sub1(script, '\n  renderVals() {', '\n' + (ui / 'rack.js').read_text(encoding='utf-8') + '  renderVals() {')
bridge = (ui / 'bridge.js').read_text(encoding='utf-8')
if not RACK and W != 3100:
    bridge = sub1(bridge, 'const BW = 3100;', 'const BW = %d;' % W)
    script = sub1(script, 'const BW = 3100, BH = 2240,', 'const BW = %d, BH = 2240,' % W)
visual = ('<script>' + (ui / 'visual.js').read_text(encoding='utf-8') + '</script>\n<script>' + (ui / 'instrument.js').read_text(encoding='utf-8') + '</script>\n') if RACK else ''   # VISUAL device (rack only)
visual += '<script>' + (ui / 'fxrack.js').read_text(encoding='utf-8') + '</script>\n'   # FX RACK save/load menu (both plugins)
if RACK:
    bridge = sub1(bridge, 'const BW = 3100;', 'const BW0 = %d;' % W)
    # rack width follows the PANELS switch (window.__tfBW, set by rackBar)
    bridge = bridge.replace('BW', '(window.__tfBW || BW0)').replace('const (window.__tfBW || BW0)0 =', 'const BW0 =')

faces = ''.join(
    "@font-face{font-family:'Barlow Condensed';font-weight:%s;font-style:normal;src:url(data:font/woff2;base64,%s) format('woff2')}\n"
    % (w, base64.b64encode((ui / 'fonts' / f'BarlowCondensed-{w}.woff2').read_bytes()).decode())
    for w in (500, 600, 700, 800))

RACK_CSS = '''
/* LEVELS & SCOPE (rack, SCOPE FULL): wave | vector | knobs on top, SUB/MID/OUT under the wave, L/R under the vector, meter switches right of the L/R meter */
[style*="--ls: 1"]{grid-template-columns:auto auto auto;align-items:start}
[style*="--ls: 1"]>div,[style*="--ls: 1"]>div:first-child>div:first-child{display:contents!important}
[style*="--ls: 1"]>div:first-child>div:nth-child(2){grid-column:3;grid-row:1;width:210px!important}
[style*="--ls: 1"]>div:last-child>div:nth-child(1){grid-column:1;grid-row:2;width:0;min-width:100%;box-sizing:border-box}
[style*="--ls: 1"]>div:last-child>div:nth-child(2){grid-column:2;grid-row:2;align-self:stretch;width:0;min-width:100%;box-sizing:border-box}
[style*="--ls: 1"]>div:last-child>div:nth-child(2){flex-direction:column!important;align-items:stretch!important;justify-content:center}
[style*="--ls: 1"]>div:last-child>div:nth-child(2)>div{flex-direction:row!important;width:auto!important;gap:24px!important;justify-content:center}
[style*="--ls: 1"]>div:last-child>div:nth-child(3){grid-column:3;grid-row:2;align-self:center}

[data-rk="KEY · SCALE"]:not([data-rv="graph"]) > div:nth-child(2) > div:first-child{zoom:1.72}
[data-rk="ARPEGGIATOR"]:not([data-rv="graph"]) > div:nth-child(2) > div[style*="background:"]{zoom:1.12;order:1}
[data-rk="GRAPHIC EQ"]:not([data-rv="graph"]) > div:nth-child(2) > div:has(svg){zoom:1.3}
[data-rk="FX X/Y PADS"]:not([data-rv="graph"]) > div:nth-child(2) > div:first-child{max-width:none !important;flex-wrap:nowrap !important}
[data-rk="ENVELOPES"]:not([data-rv="graph"]) svg[aria-label="Envelope curve"]{width:480px;height:144px;align-self:center}
/* ENVELOPES header: AMP ENV / FILTER ENV in the middle, FULL · COMPACT · GRAPH on the right like every device */
[data-rk="ENVELOPES"]:not([data-rv="graph"]) > div:first-child{position:relative;min-height:38px}
[data-rk="ENVELOPES"]:not([data-rv="graph"]) > div:first-child > div:last-child:not([style*="height: 22px"]){position:absolute;left:50%;top:50%;transform:translate(-50%,calc(-50% - 2px))}
/* ENVELOPES (COMPACT): the BASIC line under the display, as wide as the display */
[data-rk="ENVELOPES"][data-rv="compact"] svg[aria-label="Envelope curve"]{margin-bottom:24px}
[data-rk="ENVELOPES"][data-rv="compact"] div:has(> svg[aria-label="Envelope curve"]){position:relative}
[data-rk="FX X/Y PADS"][data-rv="compact"] > div:nth-child(2){flex-wrap:wrap !important;row-gap:4px !important}
[data-rk="FX X/Y PADS"][data-rv="compact"] > div:nth-child(2)::before{content:"BASIC";flex:0 0 480px;margin:0 calc(50% - 240px);font-size:12px;font-weight:800;letter-spacing:.12em;border-bottom:2px solid #1C1B19;padding-bottom:2px}
[data-rk="ENVELOPES"][data-rv="compact"] div:has(> svg[aria-label="Envelope curve"])::after{content:"BASIC";position:absolute;left:50%;transform:translateX(-50%);top:150px;width:480px;font-size:12px;font-weight:800;letter-spacing:.12em;border-bottom:2px solid #1C1B19;padding-bottom:2px}
/* A / B MIX: the CROSSFADE label centred over the fader */
[data-rk="A / B MIX"] div[style*="width: 220px"] > span:first-child{text-align:center}
/* the 6 faders centred under the envelope display, VELOCITY on the right */
[data-rk="ENVELOPES"]:not([data-rv="graph"]) div[style*="justify-content: space-between; align-items: flex-end"]{display:grid !important;grid-template-columns:92px repeat(6, minmax(0, 1fr)) 92px;justify-items:center;align-items:end}
[data-rk="ENVELOPES"]:not([data-rv="graph"]) div[style*="justify-content: space-between; align-items: flex-end"] > div:first-child{grid-column:2}
[data-rk]:not([data-rk^="io:"]) > div:first-child{cursor:grab;user-select:none}
[data-rk] > div:first-child button{cursor:pointer}
[data-rv="graph"] > div:first-child{grid-column:1 / -1;grid-row:1;flex-wrap:nowrap !important;border-bottom:0 !important;padding-bottom:0 !important}
[data-rv="graph"] > div:nth-child(2) > *{grid-column:2;grid-row:1;position:relative;z-index:1}
''' if RACK else '''
/* wide window: the scope pictures a bit smaller so the bottom row fits 3100 px with every window in FULL */
svg[aria-label="Wave and harmonics"]{width:300px;height:240px}
svg[aria-label="Vectorscope"]{width:240px;height:240px}
'''
page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{'Fat Basstard Rack' if RACK else 'Fat Basstard'}</title>
<style>
{faces}html,body{{margin:0;background:#23221F;overflow-x:hidden;overflow-y:auto}}
#dc-root{{transform-origin:0 0}}{RACK_CSS}
</style>
</head>
<body>
<div id="dc-root"></div>
<template id="dc-tpl">{xdc}</template>
<script>{(ui / 'dcmini.js').read_text(encoding='utf-8')}</script>
<script>{script}</script>
<script>{bridge}</script>
{visual}</body>
</html>
'''
out = root / 'Resources' / ('ui-rack' if RACK else 'ui') / 'index.html'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(page, encoding='utf-8')
print(out, len(page))
