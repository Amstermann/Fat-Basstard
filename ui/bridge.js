// Bridge between the design page and the plugin (JUCE 8 web view with native integration).
// Page -> plugin: setParams([{id, v}]) with real values, setSize(w, h), note(on, key, velocity), ready().
// Plugin -> page: events "params" ({id: realValue}) and "hostSize" ({w, h}).
(function () {
  'use strict';
  const J = window.__JUCE__;
  // native function calls, as JUCE's own javascript module does it
  let nextId = 0; const waiting = new Map();
  if (J) J.backend.addEventListener('__juce__complete', ({ promiseId, result }) => { const r = waiting.get(promiseId); if (r) { waiting.delete(promiseId); r(result); } });
  const call = (name, ...params) => new Promise((res) => { if (!J) return res(null); const id = nextId++; waiting.set(id, res); J.backend.emitEvent('__juce__invoke', { name, params, resultId: id }); });

  window.__tfCall = call;
  // VISUAL output window (rack, opened by double-clicking the video): only the video, no plugin page
  if (/out\.html/.test(location.pathname)) {
    const comp = { state: {}, visAudio: null, visAudioT: 0 }; window.__dc = comp; window.__tfOut = true;
    if (J) J.backend.addEventListener('audio', (a) => { comp.visAudio = a; comp.visAudioT = performance.now(); });
    const go = () => { const r = document.getElementById('dc-root'); if (r) r.style.display = 'none';
      document.documentElement.style.background = document.body.style.background = '#000'; document.body.style.overflow = 'hidden';
      const h = document.createElement('tf-vis'); h.setAttribute('data-mode', 'out'); document.body.appendChild(h);
      document.addEventListener('dblclick', () => call('visOut', 'full'));
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') call('visOut', 'window'); });
      call('ready'); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    return;
  }
  const BW = 3100;
  // design ids that exist in the plugin today (the rest of the design's controls are not wired to sound yet)
  const PLUGIN = ['wave', 'unison', 'detune', 'width', 'pw', 'sync', 'drift', 'fold', 'obLevel', 'obWave', 'obOct', 'obSemi', 'obFine', 'obFm', 'ring', 'subOsc', 'subOscOct', 'noise',
    'subLevel', 'subOct', 'split', 'cutoff', 'res', 'fmode', 'ffb', 'bassComp', 'keyTrack', 'fenvAmt', 'velCut', 'obCut', 'preDrive', 'dtype', 'drive', 'penv', 'penvDec', 'glide', 'glideCurve',
    'porta', 'vibRate', 'vibDepth', 'bend', 'lfoShape', 'lfoSync', 'lfoDiv', 'lfoRate', 'lfoDepth', 'lfoPhase', 'lfoFade', 'midLevel', 'master',
    // effects rack
    'crOn', 'crBits', 'crRate', 'crMix', 'psOn', 'psSemi', 'psFine', 'psMix', 'cbOn', 'cbFreq', 'cbFb', 'cbMix', 'rmOn', 'rmFreq', 'rmSpread', 'rmMix', 'rvOn', 'rvSize', 'rvDamp', 'rvMix', 'stOn', 'stRate', 'stRep', 'stMix', 'gtOn', 'gtRate', 'gtDepth', 'gtAtk', 'rfOn', 'rfType', 'rfCut', 'rfRes', 'cuOn', 'cuRate', 'cuDuty', 'cuMix', 'rvsOn', 'rvsLen', 'rvsFade', 'rvsMix', 'ddOn', 'ddTime', 'ddFb', 'ddTone', 'dlOn', 'dlDiv', 'dlFb', 'dlMix', 'tbOn', 'tbVowel', 'tbShift', 'tbMix', 'flOn', 'flRate', 'flFb', 'flMix', 'dcOn', 'dcDrive', 'dcSquash', 'dcMix', 'chOn', 'chRate', 'chDepth', 'chMix', 'phOn', 'phRate', 'phDepth', 'phMix', 'ottOn', 'ottDepth', 'ottTime'];
  // noise colour, graphic EQ and arpeggiator (real DSP since the fix round of 2026-12-09)
  PLUGIN.push('abMix', 'mixCurve', 'mixLevel', 'nzType', 'nzColor', 'nzHp', 'nzLp', 'nzWidth', 'nzDecay', 'nzSH', 'nzEnv', 'nzRetrig', 'nzKey', 'geqOn',
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap((i) => ['geq' + i, 'geqF' + i, 'geqQ' + i]),
    'arpOn', 'arpLatch', 'arpSync', 'arpMode', 'arpRate', 'arpOct', 'arpGate', 'arpSwing', 'arpVel', 'arpRatchet', 'arpProb', 'arpSteps');
  const D = {}; for (const d of DEFS) D[d[0]] = d;
  const real = (id, n) => { const d = D[id]; return d[3] === 'f' || d[3] === 'k' ? skewV(d[4], d[5], d[7], n) : d[3] === 'b' ? (n ? 1 : 0) : n; };
  const norm = (id, r) => { const d = D[id]; return d[3] === 'f' || d[3] === 'k' ? skewP(d[4], d[5], d[7], Math.max(d[4], Math.min(d[5], r))) : d[3] === 'b' ? r > 0.5 : Math.round(r); };

  // window power switches (number badges) -> plugin bypass/mute parameters
  const WIN = [['OSC A', 'winOscA'], ['A / B MIX', 'winMix'], ['OSC B', 'winOscB'], ['NOISE', 'winNoise'], ['SUB', 'winSub'], ['PITCH · GLIDE', 'winPitch'],
    ['DRIVE', 'winDrive'], ['FILTER', 'winFilter'], ['ENVELOPES', 'winEnv'], ['LFO', 'winLfo'], ['EFFECTS', 'winFx'], ['OUTPUT', 'winOut']];
  function current(c) {
    const out = {}, V = c.state.v;
    for (const id of PLUGIN) if (D[id]) out[id] = real(id, V[id]);
    const a = c.ms('amp'), f = c.ms('filt'), A = c.state.amp, F = c.state.filt;
    Object.assign(out, { aDelay: a.dl, aAttack: a.at, aHold: a.ho, aDecay: a.de, aSustain: a.su * 100, aRelease: a.re, aAtkCurve: A.ac, aDecCurve: A.dc, aRelCurve: A.rc,
      velSens: A.vel * 100, retrig: A.retrig ? 1 : 0, legato: A.legato ? 1 : 0, fAttack: f.at, fDecay: f.de, fSustain: f.su * 100, fRelease: f.re, fLoop: F.loop ? 1 : 0 });
    const W = c.state.winOff || {};
    for (const [t, id] of WIN) out[id] = W[t] ? 0 : 1;
    return out;
  }
  // the plugin window is as tall as the content (it changes when windows switch between BASIC and FULL)
  let lastSize = '', autoZ = null, wantZ = 1;
  function fitWindow(c) {
    const root = document.querySelector('#dc-root > div'); if (!root) return;
    let z = c.state.uiSize || 1;
    // Geo (option C): the window is never wider than the screen. It shrinks to the screen width (never below 70 %),
    // (the wide 3100 px window may go down to 40 %, or it would not fit at all), and when it is still taller than the space above the taskbar the plugin caps its height and the page scrolls.
    if (J) {
      if (autoZ === null || Math.abs(z - autoZ) > 0.004) wantZ = z;   // a size the person (or the host) chose
      const sw = (window.screen && window.screen.availWidth) || 0;
      if (sw > 300) { const fw = window.__tfBase || BW, nz = Math.min(wantZ, Math.max(fw > 2500 ? 0.4 : 0.7, Math.floor((sw - 24) / fw * 100) / 100));
        autoZ = nz; if (Math.abs(nz - z) > 0.004) { c.setState({ uiSize: nz }); return; } }
    }
    const h = Math.ceil(root.getBoundingClientRect().height / (parseFloat(root.style.zoom) || 1));
    const w = Math.round(BW * z), hz = Math.round(h * z), key = w + 'x' + hz;
    if (h > 0 && key !== lastSize) { lastSize = key; lastZoom = z; call('setSize', w, hz, z); }
  }
  let sentOrder = '', sentArp = '';
  const sent = {}; let fromHost = false, lastZoom = null, lastT = -1, ready = false;
  const near = (a, b) => Math.abs(a - b) <= 1e-4 * Math.max(1, Math.abs(a), Math.abs(b));

  window.__dcAfterRender = (c) => {
    if (!ready) return;
    const cur = current(c), diff = [];
    for (const k in cur) if (sent[k] === undefined || !near(sent[k], cur[k])) { sent[k] = cur[k]; diff.push({ id: k, v: cur[k] }); }
    if (diff.length) call('setParams', diff);
    fitWindow(c);
    const ord = (c.state.fxOrder || []).join(',');
    if (ord && ord !== sentOrder) { sentOrder = ord; call('setFxOrder', c.state.fxOrder); }
    // arpeggiator step grid (on/off + accents) -> the plugin's arp
    const ap = (c.state.arpPat || []).map((x) => (x ? 1 : 0)), aa = (c.state.arpAcc || []).map((x) => (x ? 1 : 0)), ak = ap.join('') + '|' + aa.join('');
    if (ap.length && ak !== sentArp) { sentArp = ak; call('setArp', ap, aa); }
    // TRIGGER NOTE in the design plays a real note at the scale's root (C2 + key)
    const t = c.state.t;
    if (t >= 0 && lastT < 0) { const key = 36 + (c.state.v.key || 0); call('note', 1, key, 0.8); setTimeout(() => call('note', 0, key, 0), c.gate()); }
    lastT = t;
  };

  function applyFromPlugin(c, m) {
    const v = { ...c.state.v }, amp = { ...c.state.amp }, filt = { ...c.state.filt }; let winOff = null;
    for (const k in m) {
      const r = +m[k]; sent[k] = r;
      const wt = WIN.find((x) => x[1] === k);
      if (wt) { winOff = winOff || { ...(c.state.winOff || {}) }; winOff[wt[0]] = r < 0.5; continue; }
      if (D[k]) v[k] = norm(k, r);
      else switch (k) {
        case 'aDelay': amp.dl = eP('dl', r); break; case 'aAttack': amp.at = eP('at', r); break; case 'aHold': amp.ho = eP('ho', r); break;
        case 'aDecay': amp.de = eP('de', r); break; case 'aSustain': amp.su = r / 100; break; case 'aRelease': amp.re = eP('re', r); break;
        case 'aAtkCurve': amp.ac = Math.round(r); break; case 'aDecCurve': amp.dc = Math.round(r); break; case 'aRelCurve': amp.rc = Math.round(r); break;
        case 'velSens': amp.vel = r / 100; break; case 'retrig': amp.retrig = r > 0.5; break; case 'legato': amp.legato = r > 0.5; break;
        case 'fAttack': filt.at = eP('at', r); break; case 'fDecay': filt.de = eP('de', r); break; case 'fSustain': filt.su = r / 100; break;
        case 'fRelease': filt.re = eP('re', r); break; case 'fLoop': filt.loop = r > 0.5; break;
      }
    }
    c.noHist = true; c.setState(winOff ? { v, amp, filt, winOff } : { v, amp, filt }); c.noHist = false;
    // values the design keeps finer than the plugin (e.g. 15 waves vs 6) are re-read, not echoed back
    queueMicrotask(() => { const cur = current(c); for (const k in m) sent[k] = cur[k] !== undefined && !near(cur[k], +m[k]) ? cur[k] : +m[k]; });
  }

  const c = window.dcMount(Component, {});
  c.noHist = true; c.setState({ uiSize: 0.5 }); c.noHist = false;
  if (J) {
    J.backend.addEventListener('params', (m) => applyFromPlugin(c, m));
    J.backend.addEventListener('audio', (a) => { c.visAudio = a; c.visAudioT = performance.now(); });   // VISUAL device analysis
    J.backend.addEventListener('hostSize', ({ w }) => {
      // dragging the window edge zooms the whole page (racks, displays, knobs, text, faders) to the new width (Geo)
      const fw = window.__tfBase || BW, z = Math.max(0.3, Math.min(1.5, w / fw));
      fromHost = true; lastZoom = z; wantZ = z; c.setState({ uiSize: z }); queueMicrotask(() => { fromHost = false; }); });
    call('ready').then((r) => { if (r && r.params) applyFromPlugin(c, r.params); if (r && Array.isArray(r.arpPat) && r.arpPat.length === 16 && Array.isArray(r.arpAcc)) { sentArp = r.arpPat.join('') + '|' + r.arpAcc.join(''); c.noHist = true; c.setState({ arpPat: r.arpPat.map(Number), arpAcc: r.arpAcc.map(Number) }); c.noHist = false; } if (r && Array.isArray(r.fxOrder) && r.fxOrder.length === (c.state.fxOrder || []).length) { sentOrder = r.fxOrder.join(','); c.noHist = true; c.setState({ fxOrder: r.fxOrder }); c.noHist = false; } if (r && r.scale) { lastZoom = r.scale; c.setState({ uiSize: r.scale }); } ready = true; fitWindow(c); });
    if (document.fonts) document.fonts.ready.then(() => { if (ready) { lastSize = ''; fitWindow(c); } });
  } else ready = true;
})();
