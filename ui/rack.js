  // ---- RACK EDITION (Tofalos Rack), drawn after the R08+ v3 board:
  //  * middle: the rack. Every device is a faceplate: controls left | ONE green display in the centre | controls right.
  //    The display column sits at the same x on every device, so the rack shows one column of green screens.
  //    FOLD gives a 1U strip (name, display, two small knobs); UNFOLD gives the full faceplate. KEEP MANY OPEN.
  //  * left: dark MONITOR panel (scope, LED levels, keyboard, sequencer; SCOPE / KEYS / LEDS / SEQ choose what shows).
  //    Closed, it is a thin strip and its info moves onto faceplates: a SCOPE device, LED bars on OUTPUT, keyboard on
  //    KEY · SCALE, sequencer on ARPEGGIATOR.
  //  * right: I/O panel, one row per device at the device's height (rackAlign), BASIC / FULL jacks (visual only).
  // rack widths (Geo: as narrow as possible for small screens): MONITOR | DEVICES | I/O
  // device order: the person drags a device by its title bar to move it (Geo); visual only, the sound chain does not change;
  // the I/O rows follow (they are built from the same order). Kept in localStorage 'tofalosRackOrder'
  rackOrder(def) {
    if (!this.state.rackOrder) { let o = []; try { o = JSON.parse(localStorage.getItem('tofalosRackOrder') || '[]'); } catch (e) {} this.state.rackOrder = Array.isArray(o) ? o : []; }
    const o = this.state.rackOrder.filter((t) => def.includes(t));
    for (const t of def) if (!o.includes(t)) { const k = def.indexOf(t), prev = def.slice(0, k).reverse().find((x) => o.includes(x)); o.splice(prev ? o.indexOf(prev) + 1 : 0, 0, t); }
    this.state.rackOrder = o; this.rackDragInit(); return o;
  }
  rackDragInit() {
    if (window.__tfRackDrag) return; window.__tfRackDrag = true;
    let drag = null;
    const devs = () => [...document.querySelectorAll('[data-rk]')].filter((d) => !d.getAttribute('data-rk').startsWith('io:') && d.parentElement && d.parentElement.querySelector(':scope > [data-rk="OSC A"], :scope > [data-rk="FILTER"]'));
    const target = (y) => { const list = devs().filter((d) => d !== drag.el); let k = list.findIndex((d) => { const r = d.getBoundingClientRect(); return y < r.top + r.height / 2; }); if (k < 0) k = list.length; return { list, k }; };
    document.addEventListener('pointerdown', (e) => {
      // grab anywhere on the title bar that is not a button (name, sub text or empty space)
      if (!e.target.closest || e.target.closest('button, select, input, a')) return;
      let hd = e.target.closest('[data-rk] > div:first-child'), el = hd && hd.parentElement;
      // the frame around the title bar counts too (GRAPH rows: the whole row outside the display)
      if (!el && e.target.matches('[data-rk]')) { const b = e.target.children[1], r = b && b.getBoundingClientRect(); if (e.target.getAttribute('data-rv') === 'graph' || !r || e.clientY < r.top) el = e.target; }
      if (!el || e.button !== 0 || !devs().includes(el)) return;
      drag = { el, y0: e.clientY, on: false, id: e.pointerId };
    }, true);
    document.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.on) { if (Math.abs(e.clientY - drag.y0) < 6) return; drag.on = true; drag.el.style.opacity = '0.45'; document.body.style.cursor = 'grabbing';
        drag.ln = document.createElement('div'); drag.ln.setAttribute('style', 'position:fixed;height:4px;background:#FFB43A;box-shadow:0 0 10px #FFB43A;border-radius:2px;z-index:999;pointer-events:none'); document.body.appendChild(drag.ln); }
      e.preventDefault();
      const { list, k } = target(e.clientY), ref = list[k] || list[list.length - 1], r = ref.getBoundingClientRect();
      const y = list[k] ? r.top - 3 : r.bottom + 1; Object.assign(drag.ln.style, { left: r.left + 'px', width: r.width + 'px', top: y + 'px' });
    }, true);
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
      if (!d.on) return; d.el.style.opacity = ''; document.body.style.cursor = ''; d.ln.remove();
      const c = window.__dc, { list, k } = (drag = d, target(e.clientY)); drag = null;
      const me = d.el.getAttribute('data-rk'), before = list[k] ? list[k].getAttribute('data-rk') : null;
      const o = (c.state.rackOrder || []).slice(); if (!o.includes(me)) return;
      o.splice(o.indexOf(me), 1); o.splice(before ? o.indexOf(before) : o.length, 0, me);
      try { localStorage.setItem('tofalosRackOrder', JSON.stringify(o)); } catch (er) {} c.setState({ rackOrder: o });
    };
    document.addEventListener('pointerup', end, true); document.addEventListener('pointercancel', end, true);
  }
  rackWidths() { return { mon: 380, dev: 860, io: 270 }; }
  rackUnits(units, X) {
    const RW = this.rackWidths(), st = this.state, monOpen = st.rackMon === true, DW = 300, show = st.rackShow || { scope: true, keys: true, leds: true, seq: true };
    const views = st.rackView || { 'OSC A': 'compact', 'FILTER': 'compact', 'ENVELOPES': 'compact' }, wOff = st.winOff || {};
    const all = []; for (const u of units) for (const m of u.mods) { if (m.isMod) all.push(m); else if (m.isStack) all.push(...m.mods); }
    const byT = Object.fromEntries(all.map((m) => [m.title, m]));
    const ORDER = this.rackOrder(['INSTRUMENT', 'OSC A', 'A / B MIX', 'OSC B', 'NOISE', 'SUB', 'PITCH · GLIDE', 'DRIVE', 'FILTER', 'ENVELOPES', 'LFO', 'ARPEGGIATOR', 'EFFECTS', 'GRAPHIC EQ', 'FX X/Y PADS', 'SCOPE', 'LEVELS', 'OUTPUT', 'KEY · SCALE', 'VISUAL']);
    const SPECIAL = { isEnv: false, isMix: false, isXY: false, isGeq: false, isKeys: false, isOutFaders: false, isMeters: false, isScope: false, isArp: false, hasView: false, hasExp: false };
    const PANELR = 'box-sizing: border-box; background: linear-gradient(160deg, #F7BE12 0%, #EBAA00 60%, #D99A00 100%); border: 2px solid #1C1B19; border-radius: 3px; box-shadow: inset 0 0 0 1px rgba(255,236,160,.35); min-width: 0; ';
    // ---- green displays (svg drawn from rects + polylines)
    const G = '#7CFF6B', dim = '#163016';
    const gridR = (w, h) => [1, 2, 3].map((i) => ({ x: (w * i / 4).toFixed(1), y: 0, w: 0.6, h, fill: '#1F3A1F' })).concat([{ x: 0, y: h / 2, w, h: 0.6, fill: '#1F3A1F' }]);
    const disp = (o, h) => ({ hasDisp: true, vb: o.vb || '0 0 240 60', dh: h, rects: o.rects || [], lines: o.lines || [], ctls: [], grid: 'display: none', hasScreen: false, hasSel: false, hasTitle: false,
      style: 'display: flex; flex-direction: column; width: ' + DW + 'px; flex: none; justify-self: center' });
    const wave = (pts) => ({ rects: gridR(240, 60), lines: [{ pts: pts || '0,30 240,30', col: G }] });
    const ledCol = (i, n) => (i < n * 0.6 ? G : i < n * 0.85 ? '#FFB43A' : '#FF4A2A');
    const leds = (vals, n) => { const r = [], bw = 240 / vals.length; vals.forEach((v, j) => { const lit = Math.round(Math.max(0, Math.min(1, v || 0)) * n);
      for (let i = 0; i < n; i++) r.push({ x: (j * bw + bw * 0.18).toFixed(1), y: (60 - (i + 1) * 60 / n + 0.6).toFixed(1), w: (bw * 0.64).toFixed(1), h: (60 / n - 1.2).toFixed(1), fill: i >= lit ? dim : ledCol(i, n) }); }); return { rects: r }; };
    const hled = (v) => { const r = [], n = 32, lit = Math.round(Math.max(0, Math.min(1, v || 0)) * n); for (let i = 0; i < n; i++) r.push({ x: (i * 7.5 + 0.6).toFixed(1), y: 18, w: 6.3, h: 24, fill: i >= lit ? dim : ledCol(i, n) }); return { rects: r }; };
    const steps = () => ({ rects: (X.arpSteps || []).map((s, i) => ({ x: (i * 15 + 0.8).toFixed(1), y: s.acc ? 6 : 16, w: 13.4, h: s.acc ? 48 : 38, fill: i === X.curStep ? G : s.on ? '#F2B200' : '#2E2A20' })) });
    const keys = () => ({ vb: '0 0 300 70', rects: ((X.kb || {}).keys || []).map((k) => ({ x: k.x, y: 0, w: k.w, h: k.h, fill: k.fill, pick: k.pick })) });
    const scope = () => ({ vb: '0 0 400 260', rects: gridR(400, 260), lines: [{ pts: X.trace || '', col: G }] });
    const envW = () => { const p = (X.envPts || []).map((q) => [+q[0], +q[1]]); if (!p.length) return wave(); const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      return wave(p.map((q) => ((q[0] - x0) / Math.max(1, x1 - x0) * 236 + 2).toFixed(1) + ',' + ((q[1] - y0) / Math.max(1, y1 - y0) * 52 + 4).toFixed(1)).join(' ')); };
    const PADC = ['#22C3F2', '#F2489E', '#9BE62A', '#FF7A1A', '#A77BFF', '#F3EFE4'];
    const xy = () => ({ rects: gridR(240, 60).concat((st.xy || []).slice(0, st.xyExp ? 6 : 2).map((a, i) => ({ x: (30 + i * 36).toFixed(1), y: 26, w: 8, h: 8, fill: PADC[i] }))) });
    const lv = X.levels || {};
    const scr = (m) => { const b = (m.blocks || []).find((q) => q && q.hasScreen); return wOff[m.title] ? '0,30 240,30' : b ? b.pts : ''; };
    const dispFor = (t, m, big) => {
      if (t === 'ENVELOPES') return envW();
      if (t === 'ARPEGGIATOR') return steps();
      if (t === 'KEY · SCALE') return keys();
      if (t === 'OUTPUT') return big ? leds([lv.sub, lv.mid, lv.fx, lv.L, lv.R], 15) : hled(Math.max(lv.L || 0, lv.R || 0));
      if (t === 'LEVELS') return leds([lv.sub, lv.mid, lv.fx, lv.L, lv.R], 15);
      if (t === 'EFFECTS' || t === 'GRAPHIC EQ') return hled(lv.fx);
      if (t === 'SCOPE') return scope();
      if (t === 'FX X/Y PADS') return xy();
      if (t === 'A / B MIX') return wave(wOff[t] ? '0,30 240,30' : m.mixW || '');   // the live A + B mix, as in COMPACT
      return wave(scr(m));
    };
    // ---- controls for a faceplate: knobs / switches / faders of the window, split left and right of the display
    const ctlsOf = (m) => {
      if (m.title === 'ENVELOPES') return (X.faders || []).map((f) => ({ ...f, isFader: true }));
      const c = []; for (const b of m.blocks || []) if (b && b.ctls) c.push(...b.ctls);
      if (m.title === 'OUTPUT') return (X.outFaders || []).map((f) => ({ ...f, isFader: true })).concat(c);
      if (m.title === 'SCOPE') return X.scopeCtls || [];
      return m.title === 'EFFECTS' ? c.filter((q) => q.isKnob) : c;
    };
    const side = (ctls, extra, z) => ({ style: 'display: flex; flex-direction: column; min-width: 0; flex: none' + (extra || ''), grid: 'display: flex; flex-wrap: wrap; gap: 6px 6px; align-items: flex-end; align-content: center' + (z ? '; zoom: ' + z : ''),
      ctls, hasScreen: false, hasSel: false, hasTitle: false });
    // 3 views per device (the views designed on the VST board): FULL = the window's full view, COMPACT = its BASIC view,
    // GRAPH = only its green display, centred (the column of displays)
    const vBtn = (on) => 'background: ' + (on ? '#FFB43A' : '#2E2A20') + '; color: ' + (on ? '#1C1B19' : '#9A937F') + '; border: 0; border-radius: 2px; height: 100%; padding: 0 7px; font-family: inherit; font-size: 12px; font-weight: 800; letter-spacing: .08em; cursor: pointer' + (on ? '; box-shadow: 0 0 6px #FFB43A99' : '');
    const viewSw = (m, v) => ({ hasRv: true, rvBox: 'background: #1C1B19; border: 2px solid #000; border-radius: 3px; height: 22px; padding: 2px; box-sizing: border-box; display: flex; gap: 2px; flex: none; margin: -4px 0 -4px -4px',
      rvFullStyle: vBtn(v === 'full'), rvCompStyle: vBtn(v === 'compact'), rvGraphStyle: vBtn(v === 'graph'), rvFullOn: v === 'full', rvCompOn: v === 'compact', rvGraphOn: v === 'graph',
      rvFull: () => this.setRackView(m, 'full'), rvComp: () => this.setRackView(m, 'compact'), rvGraph: () => this.setRackView(m, 'graph') });
    const FROM = { SCOPE: 'SCOPE FROM MONITOR', OUTPUT: 'LED BARS FROM MONITOR', 'KEY · SCALE': 'KEYBOARD FROM MONITOR', ARPEGGIATOR: 'SEQUENCER FROM MONITOR' };
    const big = (t) => !monOpen && (t === 'OUTPUT' || t === 'SCOPE');
    // VISUAL (19): audio-reactive visuals, drawn by ui/visual.js inside <tf-vis> (its own shadow DOM)
    if (byT.SCOPE) { const offV = !!wOff.VISUAL;
      const lkV = !!(this.state.locks || {}).VISUAL, dV = !lkV && !!(this.state.dice || {}).VISUAL, LB = 'background: #1C1B19; border: 2px solid #000; border-radius: 3px; width: 22px; height: 22px; padding: 0; display: flex; align-items: center; justify-content: center; flex: none; margin: -4px 0 -4px -4px; ';
      // lock (on by default) + dice (off by default), like the other devices
      const diceV = { hasLock: true, locked: lkV, diceOn: dV, lockName: (lkV ? 'Unlock ' : 'Lock ') + 'VISUAL', diceName: lkV ? 'VISUAL is locked: unlock it to use the dice' : dV ? 'Dice on: VISUAL follows RANDOM ALL (click = off)' : 'Dice off: click = randomize VISUAL now and follow RANDOM ALL',
        lockCol: lkV ? '#FFB43A' : '#7A7464', diceCol: lkV ? '#4A453A' : dV ? '#F2B200' : '#6A6352', shackle: lkV ? 'M6.5 9 V6.5 a3.5 3.5 0 0 1 7 0 V9' : 'M6.5 9 V6.5 a3.5 3.5 0 0 1 7 0 V5',
        lockStyle: LB + 'cursor: pointer' + (lkV ? '; box-shadow: 0 0 0 2px #FFB43A66 inset' : ''), diceStyle: LB + (lkV ? 'cursor: not-allowed; opacity: .55' : 'cursor: pointer') + (dV && !lkV ? '; box-shadow: 0 0 0 2px #F2B20077 inset, 0 0 6px #F2B20088' : ''),
        lockFlip: () => this.setState({ locks: { ...(this.state.locks || {}), VISUAL: !lkV } }), roll: () => { if (lkV) return; this.setState({ dice: { ...(this.state.dice || {}), VISUAL: !dV } }); if (!dV && window.TofalosVisual) window.TofalosVisual.randomNow(); } };
      byT.VISUAL = { ...byT.SCOPE, ...SPECIAL, num: '19', title: 'VISUAL', sub: 'AUDIO-REACTIVE · 11 ENGINES · 125 STYLES', blocks: [], full: false, viewFlip: null, ...diceV, hasG: false,
        powOn: !offV, powName: (offV ? 'Turn on ' : 'Turn off ') + 'VISUAL', powFlip: () => this.setState({ winOff: { ...(this.state.winOff || {}), VISUAL: !offV } }),
        numStyle: 'font-size: 12px; font-weight: 800; color: ' + (offV ? '#FFE9E0' : '#1C1B19') + '; background: ' + (offV ? '#D8261C' : 'transparent') + '; border: 2px solid #1C1B19; border-radius: 50%; min-width: 22px; height: 22px; padding: 0 3px; display: flex; align-items: center; justify-content: center; box-sizing: border-box; cursor: pointer; font-family: inherit' + (offV ? '; box-shadow: 0 0 6px #D8261C99' : '') };
      all.push(byT.VISUAL); }
    // INSTRUMENT (20): sound categories + category-aware random sounds, drawn by ui/instrument.js inside <tf-ins>
    if (byT.SCOPE) { const offI = !!wOff.INSTRUMENT;
      byT.INSTRUMENT = { ...byT.SCOPE, ...SPECIAL, num: '20', title: 'INSTRUMENT', sub: '22 CATEGORIES · RANDOM BY TYPE', blocks: [], full: false, viewFlip: null, hasLock: false, hasG: false,
        powOn: !offI, powName: (offI ? 'Turn on ' : 'Turn off ') + 'INSTRUMENT', powFlip: () => this.setState({ winOff: { ...(this.state.winOff || {}), INSTRUMENT: !offI } }),
        numStyle: 'font-size: 12px; font-weight: 800; color: ' + (offI ? '#FFE9E0' : '#1C1B19') + '; background: ' + (offI ? '#D8261C' : 'transparent') + '; border: 2px solid #1C1B19; border-radius: 50%; min-width: 22px; height: 22px; padding: 0 3px; display: flex; align-items: center; justify-content: center; box-sizing: border-box; cursor: pointer; font-family: inherit' + (offI ? '; box-shadow: 0 0 6px #D8261C99' : '') };
      all.push(byT.INSTRUMENT); }
    this.rackMods = all;
    const device = (m) => {
      const t = m.title, moved = !monOpen && !!FROM[t], v = views[t] || (moved ? 'compact' : 'graph'), sw = { ...viewSw(m, v), rv: v };
      // keep the window's own BASIC / FULL view in step with the rack view (one flip, after this render)
      if (v !== 'graph' && m.viewFlip && (v === 'full') !== !!m.full) queueMicrotask(() => m.viewFlip());
      // GRAPH: INSTRUMENT and VISUAL look like every other device (name + switch left, display in the centre column)
      const GR = PANELR + 'padding: 3px 10px; display: grid; grid-template-columns: minmax(0, 1fr) ' + DW + 'px minmax(0, 1fr); align-items: center; column-gap: 14px; min-height: 62px';
      if ((t === 'INSTRUMENT' || t === 'VISUAL') && v === 'graph') return { ...m, ...SPECIAL, ...sw, hasG: false, sub: '', [t === 'VISUAL' ? 'isVis' : 'isIns']: true, [t === 'VISUAL' ? 'visMode' : 'insMode']: v, rk: t, blocks: [], body: 'display: contents', style: GR };
      if (t === 'INSTRUMENT') return { ...m, ...SPECIAL, ...sw, isIns: true, insMode: v, rk: t, blocks: [], body: 'display: block', style: PANELR + 'padding: 8px 12px 12px; display: flex; flex-direction: column; gap: 8px' };
      if (t === 'VISUAL') return { ...m, ...SPECIAL, ...sw, isVis: true, visMode: v, rk: t, blocks: [], body: 'display: block', style: PANELR + 'padding: 8px 12px 12px; display: flex; flex-direction: column; gap: 8px' };
      if (v === 'graph') return { ...m, ...SPECIAL, ...sw, hasG: false, rk: t, sub: '', blocks: [disp(dispFor(t, m, big(t)), 50)], body: 'display: contents',
        style: PANELR + 'padding: 3px 10px; display: grid; grid-template-columns: minmax(0, 1fr) ' + DW + 'px minmax(0, 1fr); align-items: center; column-gap: 14px; height: 62px' };
      // SCOPE in FULL view (monitor panel closed) also holds the whole LEVELS meter: one device "LEVELS & SCOPE" (Geo)
      if (t === 'SCOPE' && v === 'full') return { ...m, ...sw, hasView: false, rk: t, title: 'LEVELS & SCOPE', sub: '', ...this.rackScreenTop(m, this.rackShape(m, X)), isMeters: true,
        body: 'display: flex; flex-direction: column; gap: 10px; align-items: center', style: PANELR + 'padding: 8px 12px 12px; display: flex; flex-direction: column; gap: 8px' };
      // COMPACT / FULL: the window exactly as designed (its BASIC or FULL view), centred on the faceplate
      return { ...m, ...sw, hasView: false, rk: t, sub: moved ? FROM[t] : m.sub, ...this.rackScreenTop(m, this.rackShape(m, X)), style: PANELR + 'padding: 8px 12px 12px; display: flex; flex-direction: column; gap: 8px' };
    };
    const inRack = ORDER.filter((t) => byT[t] && t !== 'LEVELS' && (monOpen ? t !== 'SCOPE' : true));
    const devList = inRack.map((t) => device(byT[t]));
    const rail = 'box-sizing: border-box; border-left: 16px solid #8A8578; border-right: 16px solid #8A8578; background: #151412; padding: 6px 4px; gap: 4px; ';
    const dark = 'box-sizing: border-box; background: #1C1B19; border: 3px solid #000; border-radius: 4px; padding: 8px; gap: 10px; ';
    const mods = [], devOn = true, ioOn = st.rackIO === true;
    // arrows in the main rack's top corners close / open the side panels; the window gets narrower
    if (monOpen) mods.push({ isStack: true, mods: this.monitorPanel(X, disp, scope, leds, keys, steps, lv, show), sf: '0 0 ' + RW.mon + 'px; ' + dark }, { isGap: true });
    else if (false) mods.push({ isStack: true, sf: '0 0 46px; ' + dark + 'padding: 4px', mods: [{ isMod: true, rk: 'MONCLOSED', num: '▸', title: 'MONITOR · CLOSED', sub: '', blocks: [], body: 'display: none', hasLock: false, hasG: false, hasView: false, hasExp: false, hasFold: false,
      powFlip: () => this.setState({ rackMon: true }), powOn: false, powName: 'Open the monitor panel', numStyle: 'font-size: 14px; font-weight: 800; color: #1C1B19; background: #F2B200; border: 2px solid #000; border-radius: 3px; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; cursor: pointer; font-family: inherit',
      style: 'display: flex; flex-direction: column; color: #F2B200' }] }, { isGap: true });
    const AS = 'background: #1C1B19; color: #F2B200; border: 2px solid #000; border-radius: 3px; width: 26px; height: 24px; padding: 0; font-family: inherit; font-size: 14px; font-weight: 800; cursor: pointer; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 0 1px #F2B20066';
    const arrL = { txt: monOpen ? '◂' : '▸', name: monOpen ? 'Close the monitor panel (left)' : 'Open the monitor panel (left)', flip: () => this.setState({ rackMon: !monOpen }) };
    const arrR = { txt: ioOn ? '▸' : '◂', name: ioOn ? 'Close the I/O panel (right)' : 'Open the I/O panel (right)', flip: () => this.setState({ rackIO: !ioOn }) };
    // Geo: the window keeps its width; the rack in the middle grows into the space of a closed side panel
    const devW = RW.dev + (monOpen ? 0 : RW.mon + 14) + (ioOn ? 0 : RW.io + 14);
    if (devOn) mods.push({ isStack: true, mods: devList, arrows: true, arrL, arrR, arrStyle: AS, sf: '0 0 ' + devW + 'px; max-width: ' + devW + 'px; ' + rail });
    if (ioOn) mods.push({ isGap: true }, { isStack: true, mods: devList.map((d) => this.ioRow(d)), sf: '0 0 ' + RW.io + 'px; ' + dark + 'padding: 6px 4px; gap: 4px; ' });
    while (mods.length && mods[0].isGap) mods.shift(); while (mods.length && mods[mods.length - 1].isGap) mods.pop();
    if (!this.rackAlignTimer) this.rackAlignTimer = setInterval(() => { this.rackFit(); this.rackAlign(); }, 150);
    return [{ mods }];
  }
  // rack faceplate layouts (Geo): dials spread horizontally across the faceplate; KEY · SCALE piano x2 with its
  // controls on the left; ARPEGGIATOR bigger with MODE + RATE switches in two columns on the left; GRAPHIC EQ bigger
  // with its switch at the side (the CSS for the zoomed parts is in tools/build_ui.py)
  rackShape(m, X) {
    const t = m.title, ROWB = 'display: flex; flex-direction: row; flex-wrap: wrap; gap: 12px 26px; align-items: center; justify-content: center; align-self: stretch';
    const flat = (b) => (b && b.grid ? { ...b, grid: b.grid.replace(/width: \d+px/, 'width: auto').replace('flex-wrap: wrap', 'flex-wrap: nowrap') } : b);
    const D = (id) => DEFS.find((d) => d[0] === id);
    const SPREAD = ['KEY · SCALE', 'OUTPUT', 'EFFECTS', 'ARPEGGIATOR', 'FILTER', 'DRIVE', 'PITCH · GLIDE', 'SUB', 'NOISE', 'A / B MIX'];
    // a block with a screen on top and dials underneath becomes screen | dials side by side
    const split = (bs) => [].concat(...bs.map((b) => (b && b.hasScreen && (b.ctls || []).length ? [{ ...b, ctls: [], grid: 'display: none', hasTitle: false, style: 'display: flex; flex-direction: column; width: 300px; flex: none' }, flat({ ...b, hasScreen: false })] : [flat(b)])));
    const blk = (ctls, style, grid) => ({ style: 'display: flex; flex-direction: column; gap: 6px; flex: none; ' + (style || ''), grid: grid || 'display: flex; flex-wrap: nowrap; gap: 10px; align-items: flex-end', ctls, hasScreen: false, hasSel: false, hasTitle: false });
    const knobsOf = (bs) => [].concat(...(bs || []).map((b) => (b && b.ctls) || []));
    const screenOf = (bs) => (bs || []).find((b) => b && b.hasScreen);
    const scr = (b, style) => ({ ...b, ctls: [], grid: 'display: none', hasTitle: false, style: 'display: flex; flex-direction: column; ' + style });
    // DRIVE: type switches on the left, then the curve, then the dials
    if (t === 'DRIVE' && X.ctl) {
      const b = screenOf(m.blocks);
      return { blocks: [blk([X.ctl(D('dtype'), 0, 3)]), scr(b, 'width: 300px; flex: none'), blk(b.ctls.slice(1))], body: ROWB };
    }
    // LFO FULL: routing 2 x 4 buttons, the 8 dials 2 x 4
    if (t === 'LFO' && m.full && X.ctl) {
      const [shape, div, dest, kn] = m.blocks;
      return { blocks: [{ ...shape, grid: shape.grid.replace(/width: \d+px/, 'width: 206px') }, div, dest, { ...kn, grid: 'display: grid; grid-template-columns: repeat(4, auto); gap: 8px 10px; align-items: end' }], body: ROWB + '; align-items: flex-start' };
    }
    // ARPEGGIATOR: MODE (18) + RATE on top; step grid + switches + dials in the middle (dials 3 x 2); FULL adds the
    // note triggering / input modes along the bottom
    if (t === 'ARPEGGIATOR' && X.ctl) {
      const top = blk([X.ctl(D('arpMode'), 0, 6, 82), X.ctl(D('arpRate'), 0, 3, 56)], 'order: 0; flex: 0 0 100%; align-items: center', 'display: flex; flex-wrap: nowrap; gap: 18px; align-items: flex-start; justify-content: center');
      const tg = blk([X.ctl(D('arpOn'), 96), X.ctl(D(m.full ? 'arpSync' : 'arpLatch'), 96)], 'order: 2', 'display: flex; flex-direction: column; gap: 6px');
      const kn = m.full ? blk([X.ctl(D('arpOct'), 0, 4, 46)].concat(['arpGate', 'arpSwing', 'arpVel', 'arpRatchet', 'arpProb', 'arpSteps'].map((id) => X.ctl(D(id)))), 'order: 3',
        'display: grid; grid-template-columns: repeat(3, auto); gap: 8px 10px; align-items: end')
        : blk(knobsOf(m.blocks).filter((c) => /^(Octaves|Gate)$/i.test(c.label || '')), 'order: 3');
      const out = [top, tg, kn];
      if (m.full) out.push(blk(['arpMidiIn', 'arpLatch', 'arpSustain', 'arpTrigMode', 'arpRetrig', 'arpRestartNote', 'arpRestartTr', 'arpResetBar', 'arpResetBeat', 'arpPriority', 'arpInQuant', 'arpChordCap', 'arpChordMem', 'arpLiveRec', 'arpLearn'].map((id) => X.ctl(D(id), 176)),
        'order: 4; flex: 0 0 100%; align-items: center; border-top: 2px solid #1C1B19; padding-top: 8px', 'display: grid; grid-template-columns: repeat(4, 176px); gap: 6px 14px'));
      return { blocks: out, body: ROWB + '; gap: 10px 18px' };
    }
    // EFFECTS: a fixed grid, slots 16 / 17 / 18 sit right under 13 / 14 / 15; next to slot 18 the FX MUTE switch,
    // in its own cell (compact: next to slot 18; full: under it) (ALL MUTED = whole effects section off, SELECTED ON = units as switched)
    if (t === 'EFFECTS' && X.ctl) {
      const cols = m.full ? 3 : 6, st = this.state, off = !!(st.winOff || {})['EFFECTS'];
      const bs = (m.blocks || []).map((b, i) => {
        const fb = flat(b); let style = fb.style;
        if (!m.full && i >= 15) style += '; grid-row: 4; grid-column: ' + (i - 14);
        if (i === 17) return { ...fb, style: style + '; grid-row: ' + (m.full ? 6 : 4) + '; grid-column: 3; justify-self: start' + (m.full ? '' : '; align-items: center'), grid: m.full ? fb.grid : fb.grid.replace('flex-wrap: nowrap', 'flex-direction: column; align-items: center') };
        return { ...fb, style };
      });
      const mute = { isToggle: true, label: 'FX MUTE', boxStyle: 'display: flex; flex-direction: column; gap: 3px; width: ' + (m.full ? 104 : 82) + 'px', on: !off, state: off ? 'ALL MUTED' : 'SELECTED ON', lens: lensCss(!off, 13),
        flip: () => this.setState({ winOff: { ...(this.state.winOff || {}), EFFECTS: !off } }) };
      bs.push(blk([mute], m.full ? 'grid-row: 7; grid-column: 3; justify-self: end' : 'grid-row: 4; grid-column: 4; justify-self: start; align-self: center'));
      return { blocks: bs, body: 'display: grid; grid-template-columns: repeat(' + cols + ', minmax(0, 1fr)); gap: 10px 6px; align-self: stretch; align-items: start' };
    }
    // OUTPUT: faders left; FULL = dials 2 x 4 and switches 2 x 4; COMPACT = pan, width, FX mix + limiter
    if (t === 'OUTPUT' && X.ctl) {
      const g4 = 'display: grid; grid-template-columns: repeat(4, auto); gap: 8px 12px; align-items: end';
      if (m.full) return { blocks: [blk(['pan', 'stWidth', 'ceiling', 'trim', 'outFxMix', 'outSubTrim', 'outMidTrim', 'outBassMono'].map((id) => X.ctl(D(id))), '', g4),
        blk(['limiter', 'mono', 'softClip', 'dcFilter', 'outPhase', 'outSubMono', 'outOversample', 'outDither'].map((id) => X.ctl(D(id), 96)), '', g4)], body: ROWB };
      return { blocks: [blk(['pan', 'stWidth', 'outFxMix'].map((id) => X.ctl(D(id)))), blk([X.ctl(D('limiter'), 96)])], body: ROWB };
    }
    // A / B MIX: the mix display above the crossfader
    if (t === 'A / B MIX') {
      const sc = { hasScreen: true, pts: m.mixW, screenLabel: 'A + B mix waveform', ctls: [], grid: 'display: none', hasSel: false, hasTitle: false, style: 'display: flex; flex-direction: column; order: -1; flex: 0 0 100%; box-sizing: border-box; padding: 0 calc(50% - 240px)' };
      return { blocks: [sc].concat((m.blocks || []).map(flat)), body: ROWB };
    }
    // NOISE: the display runs on up to the first dial
    if (t === 'NOISE') {
      const bs = split(m.blocks || []).map((b) => (b.hasScreen ? { ...b, style: 'display: flex; flex-direction: column; flex: 1 1 220px; min-width: 220px' }
        : m.full && (b.ctls || []).length > 6 ? { ...b, grid: 'display: grid; grid-template-columns: repeat(3, auto); gap: 8px 10px; align-items: end' } : b));
      return { blocks: bs, body: ROWB + '; flex-wrap: nowrap; justify-content: flex-start' };
    }
    if (t === 'GRAPHIC EQ' && X.ctl) {
      const sw = { style: 'display: flex; flex-direction: column; gap: 6px; flex: none', grid: 'display: flex; flex-direction: column; gap: 8px', ctls: [X.ctl(D('geqOn'), 96)], hasScreen: false, hasSel: false, hasTitle: false };
      return { blocks: [sw], body: ROWB + '; flex-wrap: nowrap' };
    }
    if (t === 'KEY · SCALE') return { blocks: (m.blocks || []).map(m.full ? (b) => b : flat), body: ROWB + '; flex-direction: row-reverse; flex-wrap: ' + (m.full ? 'wrap' : 'nowrap') };
    // long dial rows (FULL views) become a grid of 6 so they fit the rack width
    if (SPREAD.includes(t)) return { blocks: split(m.blocks || []).map((b) => (!b.hasScreen && (b.ctls || []).length > 8 ? { ...b, grid: 'display: grid; grid-template-columns: repeat(6, auto); gap: 8px 10px; align-items: end' } : b)), body: ROWB };
    return { body: (m.body || '') + '; justify-content: center; align-self: center' };
  }
  // Geo: in COMPACT / FULL every wave display has the same size (480 x 60) and sits centred on top of its faceplate;
  // the controls follow underneath, centred
  rackScreenTop(m, r) {
    const bs = r.blocks || m.blocks || [];
    if (!bs.some((b) => b && b.hasScreen)) {
      if (m.full || !bs.length || ['ENVELOPES', 'SCOPE'].includes(m.title)) return r;
      return { ...r, blocks: [{ hasTitle: true, title: 'BASIC', ctls: [], grid: 'display: none', hasScreen: false, hasSel: false,
        style: 'display: flex; flex-direction: column; order: -1; flex: 0 0 100%; grid-column: 1 / -1; justify-self: stretch; box-sizing: border-box; padding: 0 calc(50% - 240px); margin-bottom: -4px' }].concat(bs.map((b) => (b ? { ...b, hasTitle: false } : b))),
        body: (r.body || '') + '; flex-wrap: wrap' };
    }
    const out = [];
    for (const b of bs) {
      if (!b || !b.hasScreen) { out.push(b); continue; }
      out.push({ ...b, ctls: [], grid: 'display: none', hasTitle: false, hasSel: false, style: 'display: flex; flex-direction: column; order: -1; flex: 0 0 100%; box-sizing: border-box; padding: 0 calc(50% - 240px)' });
      if ((b.ctls || []).length || b.hasSel) out.push({ ...b, hasScreen: false, style: (b.style || '').replace(/(^|; )(width|flex|order|padding)\s*:[^;]*/g, '') + '; flex: none' });
    }
    // drop empty parts (controls hidden in this view); knob rows centred under the display: one group = display width
    // (its section line as wide as the display), several groups = each as wide as its knobs, the row centred
    const vis = out.filter((b) => b && (b.hasScreen || !Array.isArray(b.ctls) || b.ctls.length || (b.hasSel && m.full) || b.hasTitle));
    const parts = vis.filter((b) => !b.hasScreen), one = parts.length === 1, basic = !m.full;
    const fin = vis.map((b) => (b.hasScreen ? b : { ...b, hasTitle: basic ? false : b.hasTitle,
      style: (b.style || '').replace(/(^|; )margin-top\s*:[^;]*/g, '') + (one && !basic ? '; width: 480px' : '') + '; align-self: center',
      grid: (b.grid || '').replace(/width: \d+px/, 'width: auto') + '; justify-content: center' }));
    // COMPACT (Geo): every device has the same BASIC line under its display, as wide as the display
    if (basic) fin.splice(fin.findIndex((b) => b.hasScreen) + 1, 0, { hasTitle: true, title: 'BASIC', ctls: [], grid: 'display: none', hasScreen: false, hasSel: false,
      style: 'display: flex; flex-direction: column; order: -1; flex: 0 0 100%; box-sizing: border-box; padding: 0 calc(50% - 240px); margin-top: -4px; margin-bottom: -4px' });
    return { ...r, blocks: fin, body: 'display: flex; flex-direction: row; flex-wrap: wrap; gap: 12px 26px; align-items: flex-start; justify-content: center; align-self: stretch' };
  }
  // one device's view; FULL / COMPACT also switch the window's own BASIC / FULL view. KEEP MANY OPEN off: the others go to GRAPH
  setRackView(m, v) {
    const cur = this.state.rackView || { 'OSC A': 'compact', 'FILTER': 'compact', 'ENVELOPES': 'compact' }, many = this.state.rackMany !== false;
    const next = many || v === 'graph' ? { ...cur, [m.title]: v } : { [m.title]: v };
    if (!many && v !== 'graph') for (const t in cur) if (t !== m.title) next[t] = 'graph';
    this.setState({ rackView: next });
    if (v !== 'graph' && m.viewFlip && (v === 'full') !== !!m.full) m.viewFlip();
  }
  setAllViews(v) {
    const mods = this.rackMods || [];
    this.setState({ rackView: Object.fromEntries(mods.map((m) => [m.title, v])) });
    if (v !== 'graph') for (const m of mods) if (m.viewFlip && (v === 'full') !== !!m.full) m.viewFlip();
  }
  // dark MONITOR panel: what you see and hear (the controls are on the faceplates)
  monitorPanel(X, disp, scope, leds, keys, steps, lv, show) {
    const sec = (title, sub, blocks) => ({ isMod: true, num: '', title, sub, blocks, body: 'display: flex; flex-direction: column; gap: 6px', hasLock: false, hasG: false, hasView: false, hasExp: false, hasFold: false, powFlip: null,
      numStyle: 'display: none', style: 'display: flex; flex-direction: column; gap: 6px; color: #F2B200; border-bottom: 1px solid #34322C; padding-bottom: 10px' });
    const harm = { rects: (X.harmAmps || []).map((a, i) => ({ x: (i * 15 + 1).toFixed(1), y: (60 - 56 * a).toFixed(1), w: 12, h: (56 * a).toFixed(1), fill: '#7CFF6B' })) };
    const W = (d) => ({ ...d, style: 'display: flex; flex-direction: column; width: 100%' });
    const out = [sec('MONITOR', '', [])];
    if (show.scope) out.push(sec('SCOPE', '', [W(disp(scope(), 200)), W(disp(harm, 56))]));
    if (show.leds) out.push(sec('LEVELS', '', [W(disp(leds([lv.sub, lv.mid, lv.fx, lv.L, lv.R], 20), 200))]));
    if (show.keys) out.push(sec('KEYBOARD', '', [W(disp(keys(), 110))]));
    if (show.seq) out.push(sec('SEQUENCER', '', [W(disp(steps(), 70))]));
    return out;
  }
  // right panel row for one device: its jacks (outputs on dark plates); FULL adds every modulation input
  ioRow(d) {
    const full = !!this.state.ioFull;
    const J = { 'OSC A': ['OUT', '>FM IN'], 'A / B MIX': ['OUT'], 'OSC B': ['OUT', 'FM OUT'], 'NOISE': ['OUT'], 'SUB': ['OUT'], 'PITCH · GLIDE': ['PITCH'],
      'DRIVE': ['>IN', 'OUT'], 'FILTER': ['>IN', 'OUT', '>CUT CV'], 'ENVELOPES': ['AMP', 'FILT'], 'LFO': ['OUT'], 'ARPEGGIATOR': ['GATE'], 'EFFECTS': ['>IN', 'OUT'],
      'GRAPHIC EQ': ['>IN', 'OUT'], 'FX X/Y PADS': ['X', 'Y'], 'SCOPE': ['>IN', 'OUT'], 'OUTPUT': ['MAIN'], 'KEY · SCALE': ['PITCH'], 'VISUAL': ['>AUDIO L', '>AUDIO R', 'VIDEO'], 'INSTRUMENT': ['>MIDI', 'MIDI'] }[d.title] || [];
    const JF = { 'OSC A': ['>PITCH', '>SHAPE', '>SYNC'], 'A / B MIX': ['>A IN', '>B IN', '>XFADE'], 'OSC B': ['>PITCH', '>SHAPE'], 'NOISE': ['>LEVEL'], 'SUB': ['>PITCH'], 'PITCH · GLIDE': ['>GLIDE'],
      'DRIVE': ['>AMT'], 'FILTER': ['>RES CV', 'LP OUT', 'HP OUT'], 'ENVELOPES': ['>GATE', 'INV'], 'LFO': ['>RATE', '>RESET', 'INV'], 'ARPEGGIATOR': ['PITCH', '>CLOCK'], 'EFFECTS': ['>MIX', 'SEND', '>RET'],
      'OUTPUT': ['L', 'R', 'SUB', 'MID', 'FX'], 'KEY · SCALE': ['>IN'], 'VISUAL': ['>SUB', '>MID', '>FX', '>ENV', '>LFO', '>GATE', '>CLOCK', 'SYNC'], 'INSTRUMENT': ['>MIDI', 'MIDI', '>RND TRIG', 'CAT CV'] }[d.title] || [];
    const jacks = J.concat(full ? JF : []).map((j) => { const inp = j[0] === '>'; return { lbl: inp ? j.slice(1) : j, plate: 'display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 1px 3px; border-radius: 3px; min-width: 34px; flex: none; background: ' + (inp ? 'transparent' : '#0B0B0A'),
      ring: inp ? '#C9C2AE' : '#F2B200' }; });
    return { isMod: true, isIO: true, rk: 'io:' + d.title, num: '', title: d.title, sub: '', blocks: [], jacks, body: 'display: none', powFlip: null,
      numStyle: 'display: none', hasLock: false, hasG: false, hasView: false, hasExp: false, hasFold: false,
      style: 'box-sizing: border-box; background: #23221F; border: 1px solid #34322C; border-radius: 3px; display: flex; flex-direction: row; align-items: center; gap: 8px; padding: 0 8px; overflow: hidden; color: #9A937F' };
  }
  // keep every I/O row exactly as tall as its device
  rackAlign() {
    for (const io of document.querySelectorAll('[data-rk^="io:"]')) {
      const dev = document.querySelector('[data-rk="' + io.getAttribute('data-rk').slice(3) + '"]'); if (!dev) continue;
      const h = dev.offsetHeight + 'px'; if (io.style.height !== h) io.style.height = h;
    }
  }
  // a faceplate whose controls are wider than the rack shrinks them to fit (nothing may stick out of its frame).
  // Measured only when the device's layout changes (view, panels, number of parts), at zoom 1, in one pass.
  rackFit() {
    const todo = [];
    for (const dev of document.querySelectorAll('[data-rk]')) {
      const rk = dev.getAttribute('data-rk'); if (rk.startsWith('io:') || rk === 'VISUAL' || rk === 'INSTRUMENT' || dev.getAttribute('data-rv') === 'graph') continue;
      const body = dev.children[1]; if (!body || getComputedStyle(body).display === 'contents') continue;
      const sig = dev.getAttribute('data-rv') + '|' + dev.clientWidth + '|' + body.getElementsByTagName('*').length;
      if (body.__fitSig === sig) continue; body.__fitSig = sig; body.style.zoom = ''; todo.push(body);
    }
    const zs = todo.map((body) => { const dev = body.parentElement, d = dev.getBoundingClientRect(), k = d.width / (dev.offsetWidth || 1), cs = getComputedStyle(dev);
      const room = d.width - k * (parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth));
      const b = body.getBoundingClientRect(); let L = b.left, R = b.right;
      for (const c of body.children) for (const e of [c, ...c.children, ...[...c.children].flatMap((g) => [...g.children])]) { const r = e.getBoundingClientRect(); if (r.width) { L = Math.min(L, r.left); R = Math.max(R, r.right); } }
      return R - L > room + 1 ? Math.max(0.6, Math.floor(room / (R - L) * 1000) / 1000) : 1; });
    todo.forEach((body, i) => { if (zs[i] < 1) body.style.zoom = zs[i]; });
  }
  rackBar() {
    const RW = this.rackWidths(), st = this.state, mon = st.rackMon === true, many = st.rackMany !== false, show = st.rackShow || { scope: true, keys: true, leds: true, seq: true }, ioF = !!st.ioFull;
    const titles = ['OSC A', 'A / B MIX', 'OSC B', 'NOISE', 'SUB', 'DRIVE', 'FILTER', 'ENVELOPES', 'ARPEGGIATOR', 'LFO', 'PITCH · GLIDE', 'EFFECTS', 'GRAPHIC EQ', 'FX X/Y PADS', 'OUTPUT', 'SCOPE', 'KEY · SCALE'];
    const B = (on) => 'background: ' + (on ? '#FFB43A' : '#2E2A20') + '; color: ' + (on ? '#1C1B19' : '#C9C2AE') + '; border: 2px solid #000; border-radius: 3px; height: 28px; padding: 0 10px; font-family: inherit; font-size: 13px; font-weight: 800; letter-spacing: .1em; cursor: pointer' + (on ? '; box-shadow: 0 0 6px #FFB43A99' : '');
    const tg = (k) => ({ lbl: { scope: 'SCOPE', keys: 'KEYS', leds: 'LEDS', seq: 'SEQ' }[k], on: !!show[k], style: B(!!show[k]), pick: () => this.setState({ rackShow: { ...show, [k]: !show[k] } }) });
    const ioOn = st.rackIO === true, n = 1 + (mon ? 1 : 0) + (ioOn ? 1 : 0);
    const base = 40 + RW.mon + RW.dev + RW.io + 2 * 14;   // window width stays the same; closing a panel widens the rack (Geo)
    const rackW = base;   // dragging the window edge zooms the whole rack (bridge hostSize)
    window.__tfBase = base; window.__tfBW = rackW;
    return { rackW, rackMonStyle: B(mon), rackMonTxt: mon ? '◂ MONITOR' : '▸ MONITOR', rackMonOn: mon, rackMonFlip: () => this.setState({ rackMon: !mon }),
      rackAllStyle: B(false), rackAllFull: () => this.setAllViews('full'), rackAllComp: () => this.setAllViews('compact'), rackAllGraph: () => this.setAllViews('graph'),
      rackManyStyle: B(many), rackManyOn: many, rackManyFlip: () => this.setState({ rackMany: !many }),
      animStopOn: !!st.animStop, animStopTxt: st.animStop ? '▶ START ANIMATIONS' : '■ STOP ANIMATIONS',
      animStopName: st.animStop ? 'Animations stopped: press to start them again' : 'Stop all animations and displays (saves processing power; sound keeps playing)',
      animStopStyle: B(false).replace('#2E2A20', st.animStop ? '#D8261C' : '#2E2A20').replace('#C9C2AE', st.animStop ? '#FFE9E0' : '#C9C2AE') + (st.animStop ? '; box-shadow: 0 0 8px #D8261C99' : ''),
      animStopFlip: () => { const on = !this.state.animStop; window.__tfAnimStop = on; this.setState({ animStop: on, toast: on ? 'ANIMATIONS STOPPED' : 'ANIMATIONS RUNNING' }); clearTimeout(this.tt); this.tt = setTimeout(() => this.setState({ toast: '' }), 1500); },
      rackShows: ['scope', 'keys', 'leds', 'seq'].map(tg), ioBasicStyle: B(!ioF), ioFullStyle: B(ioF), ioBasic: () => this.setState({ ioFull: false }), ioFullPick: () => this.setState({ ioFull: true }) };
  }
