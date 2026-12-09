// Layout check: finds text that overflows its box, is clipped, or overlaps other text / controls,
// in both plugin pages (wide + rack), every device, in every view (and every VISUAL / INSTRUMENT tab).
// Run after tools/build_ui.py:   node tools/check_layout.js [--shots DIR]
// Needs Playwright with Chromium (not a build dependency). Exit code 1 when anything is found.
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const shotsDir = (() => { const i = process.argv.indexOf('--shots'); return i > 0 ? process.argv[i + 1] : null; })();

// runs in the page: returns a list of problems for what is on screen now
function scan() {
  const out = [], els = [];
  const walk = (n) => { for (const c of n.children) { els.push(c); if (c.shadowRoot) walk(c.shadowRoot); walk(c); } };
  walk(document);
  const vis = (e) => { for (let x = e; x && x.nodeType === 1; x = x.parentElement || (x.getRootNode() && x.getRootNode().host)) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; } return true; };
  const up = (x) => x.parentElement || (x.getRootNode() instanceof ShadowRoot ? x.getRootNode().host : null);
  const label = (e) => { const t = (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40); let d = '', x = e; for (let i = 0; i < 12 && x; i++, x = up(x)) if (x.dataset && x.dataset.rk) { d = x.dataset.rk; break; } return (d ? d + ' › ' : '') + '"' + t + '"'; };
  const texts = [];
  for (const e of els) {
    if (e.closest('svg') || ['SCRIPT', 'STYLE', 'TEMPLATE', 'OPTION', 'SELECT', 'TEXTAREA', 'INPUT'].includes(e.tagName)) continue;
    const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()); if (!own.length) continue;
    const r = document.createRange(); let L = 1e9, T = 1e9, R = -1e9, B = -1e9;
    for (const n of own) { r.selectNodeContents(n); for (const q of r.getClientRects()) { if (q.width < 1) continue; L = Math.min(L, q.left); T = Math.min(T, q.top); R = Math.max(R, q.right); B = Math.max(B, q.bottom); } }
    if (R < L || !vis(e)) continue;
    texts.push({ e, L, T, R, B });
    // text wider than its own box (nearest non-inline box)
    let box = e; while (box && getComputedStyle(box).display === 'inline') box = up(box);
    if (box) { const b = box.getBoundingClientRect(); if (R > b.right + 1.5 || L < b.left - 1.5) out.push('OVERFLOWS ITS BOX ' + label(e) + ' text ' + Math.round(R - L) + 'px, box ' + Math.round(b.width) + 'px'); }
    // clipped by an ancestor that hides overflow (ellipsis counts as clipped)
    for (let x = e; x; x = up(x)) { const cs = getComputedStyle(x); if (!/(hidden|clip)/.test(cs.overflowX + cs.overflowY)) continue; const b = x.getBoundingClientRect();
      if (R > b.right + 1.5 || L < b.left - 1.5 || (/(hidden|clip)/.test(cs.overflowY) && (B > b.bottom + 2 || T < b.top - 2))) { out.push('CLIPPED ' + label(e)); break; } }
  }
  // text on top of other text, or running under a control it doesn't belong to
  const ctl = els.filter((e) => ['BUTTON', 'SELECT', 'INPUT'].includes(e.tagName) && vis(e)).map((e) => { const b = e.getBoundingClientRect(); return { e, L: b.left, T: b.top, R: b.right, B: b.bottom }; }).filter((b) => b.R > b.L);
  const hit = (a, b, m) => Math.min(a.R, b.R) - Math.max(a.L, b.L) > m && Math.min(a.B, b.B) - Math.max(a.T, b.T) > m;
  const inside = (a, b) => { for (let x = a; x; x = up(x)) if (x === b) return true; return false; };
  const fixed = (e) => { for (let x = e; x; x = up(x)) { const p = getComputedStyle(x).position; if (p === 'absolute' || p === 'fixed') return x; } return null; };
  const layer = (e) => { const f = fixed(e); return f ? up(f) : null; };   // overlays are compared with what shares their container
  for (let i = 0; i < texts.length; i++) {
    const a = texts[i];
    for (let j = i + 1; j < texts.length; j++) { const b = texts[j]; if (hit(a, b, 2) && !inside(a.e, b.e) && !inside(b.e, a.e) && fixed(a.e) === fixed(b.e)) out.push('TEXT OVERLAPS TEXT ' + label(a.e) + ' / ' + label(b.e)); }
    for (const c of ctl) if (hit(a, c, 2) && !inside(a.e, c.e) && layer(a.e) === layer(c.e)) out.push('TEXT UNDER CONTROL ' + label(a.e) + ' / ' + label(c.e));
  }
  // boxes (frames, displays, canvases, buttons) must sit inside the frame they are drawn on
  const paint = (e) => { if (e.tagName === 'CANVAS' || e.tagName === 'IMG' || (e.tagName === 'svg' && !(e.parentElement && e.parentElement.closest('svg')))) return true;
    if (e.closest && e.closest('svg') && e.tagName !== 'svg') return false; const cs = getComputedStyle(e);
    return (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || cs.backgroundImage !== 'none' || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0; };
  const where = (e) => { let d = ''; for (let x = e, i = 0; x && i < 14; x = up(x), i++) if (x.dataset && x.dataset.rk) { d = x.dataset.rk; break; } return (d ? d + ' › ' : '') + e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '') + ((e.textContent || '').trim() ? ' "' + e.textContent.trim().replace(/\s+/g, ' ').slice(0, 24) + '"' : ''); };
  const seen = new Set();
  for (const e of els) {
    if (!paint(e) || !vis(e)) continue; const r = e.getBoundingClientRect(); if (r.width < 3 || r.height < 3) continue;
    if (fixed(e)) continue;                                                       // pop-ups / overlays float on purpose
    let f = up(e), scroll = false; while (f && f.nodeType === 1 && !paint(f)) { const cs = getComputedStyle(f); if (/(auto|scroll)/.test(cs.overflowX + cs.overflowY)) scroll = true; f = up(f); }
    if (!f || f.nodeType !== 1 || scroll || f === document.documentElement || f === document.body) continue;
    const b = f.getBoundingClientRect(), m = 2;
    if (r.left < b.left - m || r.right > b.right + m || r.top < b.top - m || r.bottom > b.bottom + m) {
      const k = where(e); if (seen.has(k)) continue; seen.add(k);
      out.push('STICKS OUT OF ITS FRAME ' + k + ' by ' + Math.round(Math.max(b.left - r.left, r.right - b.right, b.top - r.top, r.bottom - b.bottom)) + 'px (frame ' + where(f) + ')'); }
  }
  return [...new Set(out)];
}

(async () => {
  const b = await chromium.launch(); let total = 0;
  const run = async (page, name, setup, arg) => { await page.evaluate(setup, arg); await page.waitForTimeout(500);
    const probs = await page.evaluate(scan); total += probs.length;
    console.log((probs.length ? '✗ ' : '✓ ') + name + (probs.length ? ' (' + probs.length + ')' : '')); for (const p of probs) console.log('    ' + p);
    if (shotsDir && probs.length) await page.screenshot({ path: path.join(shotsDir, name.replace(/[^a-z0-9]+/gi, '_') + '.png'), fullPage: true }); };
  // window widths / interface sizes as used in the DAW (wide plugin fills a 1366 or 1920 screen; rack at 70 % and 100 %)
  for (let [pg, w, z] of [['ui', 1366, 0.44], ['ui', 1920, 0.62], ['ui-rack', 1366, 0.7], ['ui-rack', 1950, 1]]) {   // rack width follows its panels (window.__tfBW)
    if (process.env.ONLY && !pg.endsWith(process.env.ONLY)) continue;
    const page = await b.newPage({ viewport: { width: w, height: 1000 } });
    page.on('pageerror', (e) => { total++; console.log('✗ page error ' + e.message); });
    await page.goto('file://' + path.join(ROOT, 'Resources', pg, 'index.html')); await page.waitForTimeout(1200);
    if (pg === 'ui') z = w / await page.evaluate(() => document.querySelector('#dc-root').firstElementChild.offsetWidth);   // wide: fills the screen width
    await page.evaluate((z) => __dc.setState({ uiSize: z }), z); const tag = ' @' + w + 'px ' + Math.round(z * 100) + '%';
    await run(page, (pg === 'ui' ? 'wide' : 'rack') + ' · settings open' + tag, () => __dc.setState({ setOpen: true, menuOpen: false }));
    await run(page, (pg === 'ui' ? 'wide' : 'rack') + ' · preset menu open' + tag, () => __dc.setState({ setOpen: false, menuOpen: true }));
    await page.evaluate(() => __dc.setState({ setOpen: false, menuOpen: false }));
    if (pg === 'ui') {
      const keys = ['arpFull', 'driveFull', 'envFull', 'filtFull', 'fxFull', 'geqFull', 'keyFull', 'lfoFull', 'lvlFull', 'mixFull', 'nzFull', 'oaFull', 'obFull', 'outFull', 'pitchFull', 'scFull', 'subFull', 'xyFull'];
      await run(page, 'wide · basic views' + tag, (ks) => __dc.setState(Object.fromEntries(ks.map((k) => [k, false]))), keys);
      await run(page, 'wide · full views' + tag, (ks) => __dc.setState(Object.fromEntries(ks.map((k) => [k, true]))), keys);
    } else {
      for (const v of ['compact', 'full', 'graph']) await run(page, 'rack · all ' + v + tag, (v) => { __dc.setState({ rackMon: true, rackIO: true }); __dc.setAllViews(v); }, v);
      for (const v of ['compact', 'full', 'graph']) await run(page, 'rack · side panels closed · ' + v + tag, (v) => { __dc.setState({ rackMon: false, rackIO: false }); __dc.setAllViews(v); }, v);
      await page.evaluate(() => __dc.setState({ rackMon: true, rackIO: true }));
      for (const t of ['AUDIO', 'VISUALS', 'MODULATION', 'EQUATIONS', 'TIMELINE', 'PRESETS', 'ROUTING'])
        await run(page, 'rack · VISUAL full · ' + t + tag, (t) => { window.TofalosVisual.S.tab = t; __dc.setAllViews('graph'); __dc.setRackView({ title: 'VISUAL' }, 'full'); }, t);
    }
    await page.close();
  }
  await b.close(); console.log(total ? total + ' problem(s)' : 'no problems'); process.exit(total ? 1 : 0);
})();
