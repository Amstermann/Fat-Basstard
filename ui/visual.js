// ---- TOFALOS RACK · VISUAL device (19): an audio-reactive visual generator.
// Foundation = audio -> parameter modulation: the plugin's own output is analysed (7 bands, RMS, peak, stereo width,
// L/R phase, zero crossings arrive from C++ about 30 times a second as the 'audio' event, see bridge.js); here they
// become shaped sources (sensitivity, smoothing, threshold, attack, release, gain per band; beat, onset, BPM, centroid,
// flux, loudness derived), and a modulation matrix routes any source to any visual parameter. Six engines (fractal,
// particle, fluid, geometric, waveform, kaleidoscope) draw into up to 4 layers with blend modes, over a feedback
// buffer, then colour / glow / blur post. Per-frame equations, timed transitions and presets (generate, mutate,
// A/B morph) sit on top. The device UI lives in a shadow root under <tf-vis> so the page renderer leaves it alone.
(function () {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2;
  // ---- visual parameters (modulation destinations): id, label, min, max, default, decimals
  const DEST = [['zoom', 'ZOOM', 0.5, 2, 1, 2], ['rot', 'ROTATE', -180, 180, 0, 0], ['spin', 'SPIN', -2, 2, 0.15, 2], ['speed', 'SPEED', 0, 3, 1, 2],
    ['warp', 'WARP', 0, 1, 0.2, 2], ['turb', 'TURBULENCE', 0, 1, 0.25, 2], ['echo', 'ECHO', 0, 0.98, 0.8, 2], ['fzoom', 'FEED ZOOM', 0.9, 1.1, 1.02, 3],
    ['symm', 'SYMMETRY', 1, 12, 6, 0], ['hue', 'HUE', 0, 360, 0, 0], ['sat', 'SATURATION', 0, 2, 1, 2], ['bright', 'BRIGHTNESS', 0.2, 2, 1, 2],
    ['contrast', 'CONTRAST', 0.5, 2, 1, 2], ['glow', 'GLOW', 0, 1, 0.35, 2], ['blur', 'BLUR', 0, 6, 0, 1], ['depth', 'DEPTH', 0, 1, 0.5, 2],
    ['detail', 'DETAIL', 0, 1, 0.5, 2], ['x', 'POS X', -1, 1, 0, 2], ['y', 'POS Y', -1, 1, 0, 2], ['size', 'SIZE', 0.2, 3, 1, 2],
    ['flash', 'FLASH', 0, 1, 0, 2], ['burst', 'BURST', 0, 1, 0, 2], ['spread', 'SPREAD', 0, 1, 0.3, 2]];
  const DI = Object.fromEntries(DEST.map((d) => [d[0], d]));
  const BANDS = ['SUB', 'BASS', 'LO MID', 'MID', 'HI MID', 'PRES', 'BRILL'], BHZ = ['40', '100', '250', '630', '1.6k', '4k', '10k'];
  const SRC = ['SUB', 'BASS', 'LO MID', 'MID', 'HI MID', 'PRES', 'BRILL', 'RMS', 'PEAK', 'BEAT', 'ONSET', 'CENTROID', 'FLUX', 'WIDTH', 'PHASE', 'LOUD', 'ZCR', 'LFO', 'RANDOM'];
  const CURVES = ['LIN', 'EXP', 'LOG', 'S'], RATES = ['CONT', '1/1', '1/2', '1/4', '1/8'];
  const ENG = { FRACTAL: ['PLASMA', 'JULIA', 'TUNNEL'], PARTICLE: ['EMITTER', 'STARFIELD', 'SWARM'], FLUID: ['FLOW', 'SMOKE', 'VORTEX'],
    GEOMETRIC: ['TUNNEL', 'CUBE', 'SPHERE', 'LANDSCAPE'], WAVEFORM: ['RING', 'SPECTRUM', 'BARS', 'LISSAJOUS'], KALEIDO: ['FOLD', 'MIRROR H', 'MIRROR V'],
    CAMERA: ['DIRECT', 'MIRROR', 'PIXELATE', 'RGB SPLIT', 'THRESHOLD', 'POSTERIZE', 'EDGES', 'INVERT'] };
  const ENGS = Object.keys(ENG), BLENDS = { ALPHA: 'source-over', ADD: 'lighter', SCREEN: 'screen', MULTIPLY: 'multiply', OVERLAY: 'overlay', DIFF: 'difference' };
  const base0 = () => Object.fromEntries(DEST.map((d) => [d[0], d[4]]));
  const L = (eng, obj, op, blend, hue, on) => ({ on: on !== false, eng, obj, op, blend, hue: hue || 0 });
  const M = (src, dst, amt, o) => ({ on: true, src, dst, amt, min: 0, max: 1, curve: 'LIN', atk: 5, rel: 200, smooth: 0, thr: 0, inv: false, rand: 0, rate: 'CONT', ...(o || {}) });
  // ---- factory presets (original)
  const P = (name, base, layers, mods, eq) => ({ name, base: { ...base0(), ...base }, layers, mods, eq: eq || '' });
  const FACTORY = [
    P('DEEP TUNNEL', { echo: 0.85, fzoom: 1.03, glow: 0.4 }, [L('FRACTAL', 'TUNNEL', 1, 'ALPHA'), L('PARTICLE', 'EMITTER', 0.8, 'ADD', 40), L('WAVEFORM', 'RING', 0.8, 'ADD', 120)],
      [M('BASS', 'zoom', 0.35, { curve: 'EXP', rel: 180 }), M('BEAT', 'flash', 0.5, { rel: 90 }), M('ONSET', 'burst', 0.8), M('MID', 'spin', 0.3, { rel: 400 }), M('BRILL', 'glow', 0.5)]),
    P('BASS BLOOM', { echo: 0.75, fzoom: 1.01, glow: 0.3, symm: 8, size: 0.7 }, [L('WAVEFORM', 'SPECTRUM', 1, 'ADD', 300), L('KALEIDO', 'FOLD', 0.9, 'ALPHA')],
      [M('BASS', 'size', 0.15, { curve: 'EXP' }), M('RMS', 'glow', 0.2), M('CENTROID', 'hue', 0.4, { rel: 800 }), M('BEAT', 'fzoom', 0.3, { rel: 120 })]),
    P('EMBER SWARM', { echo: 0.92, hue: 20, turb: 0.5, glow: 0.5 }, [L('PARTICLE', 'SWARM', 1, 'ADD'), L('FLUID', 'SMOKE', 0.6, 'SCREEN', 330)],
      [M('ONSET', 'burst', 0.9), M('MID', 'turb', 0.4, { rel: 300 }), M('WIDTH', 'spread', 0.6), M('BASS', 'bright', 0.4)]),
    P('LIQUID GRID', { echo: 0.75, warp: 0.4, hue: 180, spin: 0.05 }, [L('GEOMETRIC', 'LANDSCAPE', 1, 'ALPHA'), L('FLUID', 'FLOW', 0.7, 'ADD', 60)],
      [M('BASS', 'warp', 0.5, { curve: 'S' }), M('LOUD', 'speed', 0.4, { rel: 600 }), M('HI MID', 'glow', 0.5), M('BEAT', 'flash', 0.3)]),
    P('RING PULSE', { echo: 0.88, fzoom: 1.04, glow: 0.5, hue: 90 }, [L('WAVEFORM', 'RING', 1, 'ADD'), L('WAVEFORM', 'LISSAJOUS', 0.7, 'ADD', 180), L('PARTICLE', 'STARFIELD', 0.6, 'ADD', 200)],
      [M('BASS', 'zoom', 0.3), M('BEAT', 'flash', 0.6, { rel: 80 }), M('PRES', 'spin', 0.5, { rel: 300 }), M('RANDOM', 'hue', 0.15, { rate: '1/1' })]),
    P('CRYSTAL FOLD', { echo: 0.7, symm: 6, glow: 0.45, hue: 250 }, [L('FRACTAL', 'JULIA', 1, 'ALPHA'), L('KALEIDO', 'FOLD', 1, 'ALPHA')],
      [M('MID', 'warp', 0.6, { rel: 500 }), M('BEAT', 'symm', 0.3, { rate: '1/2' }), M('BASS', 'zoom', 0.25), M('BRILL', 'bright', 0.3)]),
    P('NIGHT DRIVE', { echo: 0.6, speed: 1.6, hue: 300, glow: 0.5 }, [L('GEOMETRIC', 'TUNNEL', 1, 'ADD'), L('PARTICLE', 'STARFIELD', 0.8, 'ADD', 60)],
      [M('BASS', 'speed', 0.6, { curve: 'EXP' }), M('BEAT', 'flash', 0.4), M('MID', 'rot', 0.2, { rel: 500 }), M('WIDTH', 'x', 0.3)]),
    P('STATIC STORM', { echo: 0.5, turb: 0.8, hue: 160, contrast: 1.4 }, [L('FRACTAL', 'PLASMA', 1, 'ALPHA'), L('FLUID', 'VORTEX', 0.9, 'ADD', 120), L('WAVEFORM', 'BARS', 0.7, 'ADD')],
      [M('ONSET', 'contrast', 0.5), M('ZCR', 'turb', 0.5), M('BASS', 'warp', 0.4), M('BEAT', 'hue', 0.2, { rate: '1/4' })]),
  ];
  const clone = (o) => JSON.parse(JSON.stringify(o));
  // ---- preset library: banks of original looks, each with 5 variations (ALT, INVERSE, FAST, DREAM, MIRROR)
  // a mood sets the base values + audio modulation; a look = name, mood, hue, layers [engine, object, opacity, blend, hue], extra base
  const MOOD = {
    PULSE: [{ echo: 0.85, fzoom: 1.03, glow: 0.45 }, () => [M('BASS', 'zoom', 0.35, { curve: 'EXP', rel: 180 }), M('BEAT', 'flash', 0.5, { rel: 90 }), M('ONSET', 'burst', 0.7), M('MID', 'spin', 0.3, { rel: 400 })]],
    DRIFT: [{ echo: 0.92, speed: 0.6, spin: 0.05, glow: 0.35, blur: 1 }, () => [M('LOUD', 'speed', 0.3, { rel: 800 }), M('CENTROID', 'hue', 0.3, { rel: 1200 }), M('BASS', 'size', 0.15)]],
    STORM: [{ echo: 0.55, turb: 0.8, contrast: 1.4, speed: 1.6 }, () => [M('ONSET', 'contrast', 0.5), M('ZCR', 'turb', 0.5), M('BASS', 'warp', 0.5), M('BEAT', 'flash', 0.4, { rel: 100 })]],
    HYPNO: [{ echo: 0.8, spin: 0.6, symm: 8, glow: 0.4 }, () => [M('BASS', 'fzoom', 0.3, { rel: 200 }), M('MID', 'spin', 0.4, { rel: 500 }), M('BEAT', 'symm', 0.3, { rate: '1/2' })]],
    NEON: [{ echo: 0.7, sat: 1.6, glow: 0.7, contrast: 1.2 }, () => [M('BEAT', 'flash', 0.6, { rel: 80 }), M('BRILL', 'glow', 0.5), M('BASS', 'size', 0.3, { curve: 'EXP' }), M('PRES', 'hue', 0.2, { rel: 600 })]],
    DARK: [{ echo: 0.9, bright: 0.7, contrast: 1.3, blur: 2, glow: 0.2 }, () => [M('SUB', 'warp', 0.4, { rel: 400 }), M('BASS', 'bright', 0.4, { curve: 'EXP' }), M('ONSET', 'burst', 0.5)]],
    GLITCH: [{ echo: 0.4, contrast: 1.6, speed: 2 }, () => [M('ONSET', 'rot', 0.3, { rel: 60 }), M('RANDOM', 'hue', 0.3, { rate: '1/4' }), M('BEAT', 'x', 0.3, { rate: '1/8' }), M('ZCR', 'detail', 0.6)]],
    CALM: [{ echo: 0.94, speed: 0.4, spin: 0.02, glow: 0.3, sat: 0.8 }, () => [M('LOUD', 'glow', 0.2, { rel: 1500 }), M('BASS', 'zoom', 0.1, { rel: 600 })]],
    BOUNCE: [{ echo: 0.75, size: 1.2 }, () => [M('BASS', 'size', 0.5, { curve: 'EXP', rel: 150 }), M('BEAT', 'zoom', 0.3, { rel: 100 }), M('HI MID', 'spread', 0.4)]],
    COSMIC: [{ echo: 0.93, fzoom: 1.05, glow: 0.6, depth: 0.8 }, () => [M('BASS', 'zoom', 0.25, { rel: 300 }), M('BRILL', 'glow', 0.5), M('MID', 'rot', 0.2, { rel: 900 }), M('ONSET', 'burst', 0.6)]],
  };
  const BANK_SPEC = {
    TUNNELS: [['WORMHOLE', 'PULSE', 200, [['GEOMETRIC', 'TUNNEL'], ['PARTICLE', 'STARFIELD', 0.7, 'ADD', 40]]], ['HEX CORRIDOR', 'HYPNO', 280, [['SHAPES', 'POLY TUNNEL 6'], ['WAVEFORM', 'RING', 0.6, 'ADD', 120]]],
      ['TRIANGLE DIVE', 'NEON', 330, [['SHAPES', 'POLY TUNNEL 3'], ['SHAPES', 'LASER FAN', 0.5, 'ADD', 60]]], ['SQUARE DESCENT', 'PULSE', 40, [['SHAPES', 'POLY TUNNEL 4'], ['TILES', 'DOT GRID', 0.4, 'SCREEN', 180]]],
      ['PENTA PORTAL', 'COSMIC', 260, [['SHAPES', 'POLY TUNNEL 5'], ['FIELD', 'NEBULA', 0.6, 'SCREEN', 300]]], ['FRACTAL BORE', 'DRIFT', 120, [['FRACTAL', 'TUNNEL'], ['FLUID', 'VORTEX', 0.5, 'ADD', 200]]],
      ['LOG SPIRAL', 'HYPNO', 0, [['FIELD', 'LOG CHECKER'], ['FIELD', 'SPIRAL ARMS', 0.5, 'DIFF', 90]]], ['LIGHT SPEED', 'STORM', 210, [['PARTICLE', 'STARFIELD'], ['GEOMETRIC', 'TUNNEL', 0.6, 'ADD', 300]]],
      ['NEON SUBWAY', 'NEON', 300, [['GEOMETRIC', 'TUNNEL'], ['SHAPES', 'NEON LINES', 0.7, 'ADD', 180]]], ['ENDLESS RINGS', 'BOUNCE', 160, [['SHAPES', 'CIRCLE WAVES'], ['WAVEFORM', 'RING', 0.7, 'ADD', 60]]]],
    KALEIDOSCOPE: [['GLASS MANDALA', 'HYPNO', 280, [['FRACTAL', 'JULIA'], ['KALEIDO', 'FOLD']]], ['PETAL WHEEL', 'CALM', 330, [['SHAPES', 'PETALS'], ['KALEIDO', 'FOLD', 0.9]]],
      ['MIRROR SEA', 'DRIFT', 190, [['FLUID', 'FLOW'], ['KALEIDO', 'MIRROR H']]], ['TWIN FLAME', 'PULSE', 20, [['PARTICLE', 'SWARM'], ['FLUID', 'SMOKE', 0.5, 'SCREEN', 340], ['KALEIDO', 'MIRROR V']]],
      ['STAR WINDOW', 'NEON', 60, [['SHAPES', 'STAR BURST'], ['KALEIDO', 'FOLD']]], ['LACE', 'CALM', 0, [['SPIRO', 'ROSE 7/4'], ['KALEIDO', 'FOLD', 0.8]]],
      ['PRISM', 'NEON', 180, [['WAVEFORM', 'SPECTRUM'], ['SHAPES', 'LASER FAN', 0.4, 'ADD', 90], ['KALEIDO', 'FOLD']]], ['SNOWFLAKE', 'CALM', 200, [['SPIRO', 'HYPO 9'], ['KALEIDO', 'FOLD']]],
      ['JEWEL BOX', 'COSMIC', 300, [['TILES', 'DIAMONDS'], ['KALEIDO', 'FOLD', 0.9]]], ['ROSE WINDOW', 'HYPNO', 350, [['FIELD', 'FLOWER'], ['KALEIDO', 'FOLD']]]],
    'SPIRO + SHAPES': [['ROSE GARDEN', 'CALM', 330, [['SPIRO', 'ROSE 5'], ['SPIRO', 'ROSE 3', 0.6, 'ADD', 60]]], ['HYPNO STAR', 'HYPNO', 50, [['SPIRO', 'HYPO 5'], ['SHAPES', 'SPIKES', 0.4, 'ADD', 200]]],
      ['EPICYCLE', 'PULSE', 180, [['SPIRO', 'EPI 8'], ['WAVEFORM', 'LISSAJOUS', 0.6, 'ADD', 300]]], ['BUTTERFLY DREAM', 'DRIFT', 300, [['SPIRO', 'BUTTERFLY'], ['PARTICLE', 'SWARM', 0.4, 'ADD', 60]]],
      ['HEART LINE', 'PULSE', 350, [['SPIRO', 'CARDIOID'], ['SHAPES', 'HEARTBEAT', 0.7, 'ADD', 0]]], ['CUBE DANCE', 'BOUNCE', 200, [['GEOMETRIC', 'CUBE'], ['SHAPES', 'ROTATING GRID', 0.5, 'ADD', 120]]],
      ['SPHERE MIND', 'COSMIC', 250, [['GEOMETRIC', 'SPHERE'], ['PARTICLE', 'STARFIELD', 0.5, 'ADD', 0]]], ['LISSAJOUS KNOT', 'NEON', 140, [['WAVEFORM', 'LISSAJOUS'], ['SPIRO', 'ROSE 5/3', 0.6, 'ADD', 260]]],
      ['ORBIT CLOCK', 'CALM', 40, [['SHAPES', 'ORBITS'], ['SPIRO', 'EPI 3', 0.5, 'ADD', 200]]], ['HELIX', 'PULSE', 160, [['SHAPES', 'DNA HELIX'], ['SHAPES', 'SINE STACK', 0.5, 'ADD', 280]]]],
    'FLUID + SMOKE': [['INK DROP', 'DARK', 220, [['FLUID', 'SMOKE'], ['FIELD', 'DOMAIN WARP', 0.5, 'SCREEN', 280]]], ['LAVA FLOW', 'DRIFT', 15, [['FLUID', 'FLOW'], ['FIELD', 'METABALLS', 0.6, 'ADD', 30]]],
      ['WHIRLPOOL', 'HYPNO', 190, [['FLUID', 'VORTEX'], ['FIELD', 'RIPPLES', 0.5, 'SCREEN', 220]]], ['AURORA', 'CALM', 130, [['FIELD', 'NEBULA'], ['FLUID', 'SMOKE', 0.6, 'SCREEN', 200]]],
      ['DEEP CURRENT', 'DARK', 200, [['FLUID', 'FLOW'], ['PARTICLE', 'SWARM', 0.5, 'ADD', 170]]], ['MERCURY', 'BOUNCE', 0, [['FIELD', 'METABALLS'], ['FLUID', 'VORTEX', 0.4, 'SCREEN', 0]], { sat: 0.2 }],
      ['POISON MIST', 'DARK', 100, [['FLUID', 'SMOKE'], ['FRACTAL', 'PLASMA', 0.4, 'SCREEN', 120]]], ['OIL SLICK', 'DRIFT', 270, [['FIELD', 'DOMAIN WARP'], ['FIELD', 'INTERFERENCE 3', 0.4, 'DIFF', 60]]],
      ['TIDE POOL', 'CALM', 175, [['FIELD', 'CAUSTICS'], ['FLUID', 'FLOW', 0.5, 'ADD', 210]]], ['SOLAR WIND', 'STORM', 35, [['FLUID', 'VORTEX'], ['PARTICLE', 'EMITTER', 0.7, 'ADD', 50]]]],
    PARTICLES: [['FIREFLIES', 'CALM', 60, [['PARTICLE', 'SWARM'], ['FIELD', 'NEBULA', 0.3, 'SCREEN', 120]]], ['SUPERNOVA', 'PULSE', 30, [['PARTICLE', 'EMITTER'], ['SHAPES', 'FIREWORK RINGS', 0.7, 'ADD', 300]]],
      ['STARDUST', 'COSMIC', 230, [['PARTICLE', 'STARFIELD'], ['PARTICLE', 'SWARM', 0.5, 'ADD', 300]]], ['SPARK RAIN', 'STORM', 45, [['SHAPES', 'RAIN'], ['PARTICLE', 'EMITTER', 0.6, 'ADD', 20]]],
      ['CONSTELLATIONS', 'CALM', 210, [['SHAPES', 'CONSTELLATION'], ['PARTICLE', 'STARFIELD', 0.5, 'ADD', 0]]], ['BOUNCE HOUSE', 'BOUNCE', 100, [['SHAPES', 'BOUNCE BALLS'], ['TILES', 'DOT GRID', 0.3, 'SCREEN', 200]]],
      ['FIREWORKS', 'PULSE', 0, [['SHAPES', 'FIREWORK RINGS'], ['PARTICLE', 'EMITTER', 0.7, 'ADD', 60]]], ['BEE SWARM', 'STORM', 50, [['PARTICLE', 'SWARM'], ['FIELD', 'CELLS', 0.4, 'SCREEN', 40]]],
      ['GALAXY ARM', 'COSMIC', 280, [['SHAPES', 'SPIRAL GALAXY'], ['PARTICLE', 'STARFIELD', 0.6, 'ADD', 200]]], ['PLANKTON', 'DRIFT', 160, [['PARTICLE', 'SWARM'], ['FIELD', 'CAUSTICS', 0.5, 'SCREEN', 190]]]],
    ATTRACTORS: [['STRANGE BLOOM', 'CALM', 300, [['ATTRACTOR', 'DE JONG 1'], ['FIELD', 'NEBULA', 0.3, 'SCREEN', 60]]], ['CHAOS SILK', 'DRIFT', 200, [['ATTRACTOR', 'DE JONG 3'], ['PARTICLE', 'STARFIELD', 0.4, 'ADD', 0]]],
      ['DUST CLOUD', 'COSMIC', 30, [['ATTRACTOR', 'CLIFFORD 1'], ['FIELD', 'NEBULA', 0.3, 'SCREEN', 200]]], ['PHANTOM WING', 'DARK', 260, [['ATTRACTOR', 'CLIFFORD 2']]],
      ['FEATHER', 'CALM', 50, [['ATTRACTOR', 'CLIFFORD 4'], ['PARTICLE', 'SWARM', 0.3, 'ADD', 180]]], ['MAP OF NOWHERE', 'HYPNO', 160, [['ATTRACTOR', 'SVENSSON 1'], ['KALEIDO', 'FOLD', 0.7]]],
      ['HOP FIELD', 'PULSE', 120, [['ATTRACTOR', 'HOPALONG 1'], ['WAVEFORM', 'RING', 0.5, 'ADD', 240]]], ['HOP STORM', 'STORM', 0, [['ATTRACTOR', 'HOPALONG 3'], ['SHAPES', 'LIGHTNING', 0.4, 'ADD', 200]]],
      ['BED OF CHAOS', 'NEON', 320, [['ATTRACTOR', 'BEDHEAD'], ['FIELD', 'NEBULA', 0.3, 'SCREEN', 260]]], ['TINKER DUST', 'COSMIC', 190, [['ATTRACTOR', 'TINKERBELL'], ['PARTICLE', 'STARFIELD', 0.5, 'ADD', 60]]]],
    PATTERNS: [['HEX HIVE', 'PULSE', 45, [['TILES', 'HEX PULSE']]], ['TRUCHET MAZE', 'HYPNO', 190, [['TILES', 'TRUCHET ARCS'], ['FIELD', 'PLASMA SINE', 0.4, 'DIFF', 90]]],
      ['CHECKMATE', 'GLITCH', 0, [['TILES', 'CHECKER WARP']]], ['WEAVER', 'CALM', 30, [['TILES', 'WEAVE']]], ['OP SPIN', 'HYPNO', 0, [['TILES', 'OP ART']], { sat: 0 }],
      ['BRICK RIVER', 'DRIFT', 15, [['TILES', 'BRICK FLOW']]], ['DRAGON SCALES', 'NEON', 140, [['TILES', 'SCALES']]], ['STAR QUILT', 'PULSE', 300, [['TILES', 'STAR TILE']]],
      ['LABYRINTH', 'DARK', 120, [['TILES', 'MAZE'], ['SHAPES', 'RADAR', 0.5, 'ADD', 120]]], ['ZIGZAG ZONE', 'GLITCH', 60, [['TILES', 'ZIGZAG'], ['TILES', 'PLUS GRID', 0.4, 'DIFF', 200]]]],
    'FIELDS + WAVES': [['INTERFERENCE', 'HYPNO', 200, [['FIELD', 'INTERFERENCE 5']]], ['MOIRE', 'GLITCH', 0, [['FIELD', 'MOIRE']], { sat: 0.3 }], ['ZEBRA DREAM', 'DRIFT', 0, [['FIELD', 'ZEBRA']]],
      ['HALFTONE POP', 'NEON', 330, [['FIELD', 'HALFTONE']]], ['POLAR STRIPES', 'HYPNO', 100, [['FIELD', 'POLAR STRIPES']]], ['KNOTWORK', 'CALM', 40, [['FIELD', 'KNOTS']]],
      ['TERRAIN MAP', 'DRIFT', 110, [['FIELD', 'TERRAIN BANDS']]], ['CELL CULTURE', 'DARK', 90, [['FIELD', 'CELLS'], ['FLUID', 'SMOKE', 0.4, 'SCREEN', 120]]],
      ['RIPPLE TANK', 'PULSE', 190, [['FIELD', 'RIPPLES'], ['WAVEFORM', 'RING', 0.5, 'ADD', 220]]], ['PLASMA CORE', 'STORM', 300, [['FIELD', 'PLASMA RADIAL'], ['FRACTAL', 'PLASMA', 0.4, 'SCREEN', 0]]]],
    'SCOPES + METERS': [['SPECTRUM CITY', 'PULSE', 180, [['WAVEFORM', 'BARS'], ['GEOMETRIC', 'LANDSCAPE', 0.6, 'ADD', 260]]], ['SCOPE RING', 'NEON', 120, [['WAVEFORM', 'RING']]],
      ['BAR CODE', 'GLITCH', 0, [['WAVEFORM', 'BARS'], ['TILES', 'PLUS GRID', 0.3, 'DIFF', 0]]], ['XY SCOPE', 'CALM', 100, [['WAVEFORM', 'LISSAJOUS'], ['SHAPES', 'RADAR', 0.4, 'ADD', 120]]],
      ['HEART MONITOR', 'PULSE', 350, [['SHAPES', 'HEARTBEAT'], ['WAVEFORM', 'RING', 0.4, 'ADD', 0]]], ['SINE STACK', 'DRIFT', 200, [['SHAPES', 'SINE STACK']]],
      ['EQUALIZER WALL', 'BOUNCE', 40, [['WAVEFORM', 'SPECTRUM'], ['WAVEFORM', 'BARS', 0.6, 'ADD', 200]]], ['RADAR SWEEP', 'DARK', 120, [['SHAPES', 'RADAR'], ['WAVEFORM', 'RING', 0.5, 'ADD', 120]]],
      ['LASER SHOW', 'NEON', 280, [['SHAPES', 'LASER FAN'], ['SHAPES', 'NEON LINES', 0.6, 'ADD', 180]]], ['LIGHTNING ROD', 'STORM', 220, [['SHAPES', 'LIGHTNING'], ['WAVEFORM', 'SPECTRUM', 0.4, 'ADD', 260]]]],
    'DARK + MINIMAL': [['BLACK HOLE', 'DARK', 270, [['FRACTAL', 'TUNNEL'], ['FIELD', 'SPIRAL ARMS', 0.4, 'SCREEN', 280]]], ['VOID PULSE', 'DARK', 0, [['WAVEFORM', 'RING']], { sat: 0.3 }],
      ['SHADOW GRID', 'DARK', 200, [['GEOMETRIC', 'LANDSCAPE']]], ['MIDNIGHT RAIN', 'DARK', 220, [['SHAPES', 'RAIN']]], ['LONE ORBIT', 'CALM', 0, [['SHAPES', 'ORBITS']], { sat: 0.2 }],
      ['ASH', 'DARK', 30, [['FLUID', 'SMOKE']], { sat: 0.2 }], ['DEEP SONAR', 'DARK', 160, [['SHAPES', 'RADAR']]], ['CHAIN GANG', 'DARK', 0, [['SHAPES', 'CHAINS']]],
      ['COLD STAR', 'CALM', 200, [['SHAPES', 'STAR BURST']], { sat: 0.4 }], ['MONOLITH', 'DARK', 0, [['GEOMETRIC', 'CUBE']], { sat: 0 }]],
    PSYCHEDELIC: [['ACID BLOOM', 'STORM', 90, [['FRACTAL', 'PLASMA'], ['KALEIDO', 'FOLD']], { sat: 1.8 }], ['MELT', 'DRIFT', 300, [['FIELD', 'DOMAIN WARP'], ['FLUID', 'FLOW', 0.6, 'ADD', 60]], { sat: 1.7 }],
      ['TRIP TILES', 'HYPNO', 0, [['TILES', 'TRUCHET LINES'], ['KALEIDO', 'FOLD']], { sat: 1.8 }], ['RAINBOW ROAD', 'NEON', 0, [['GEOMETRIC', 'LANDSCAPE'], ['FIELD', 'PLASMA SINE', 0.5, 'SCREEN', 120]]],
      ['CANDY SPIRAL', 'HYPNO', 320, [['FIELD', 'SPIRAL ARMS'], ['SPIRO', 'ROSE 7', 0.6, 'ADD', 60]]], ['FLOWER POWER', 'PULSE', 300, [['FIELD', 'FLOWER'], ['SHAPES', 'PETALS', 0.6, 'ADD', 60]]],
      ['THIRD EYE', 'COSMIC', 280, [['FRACTAL', 'JULIA'], ['WAVEFORM', 'RING', 0.6, 'ADD', 60]]], ['DAYGLO', 'NEON', 60, [['TILES', 'CIRCLE PACK'], ['FIELD', 'INTERFERENCE 2', 0.5, 'DIFF', 180]]],
      ['MUSHROOM CLOUD', 'STORM', 20, [['FLUID', 'VORTEX'], ['FIELD', 'METABALLS', 0.6, 'ADD', 300]]], ['KALEIDO STORM', 'STORM', 200, [['PARTICLE', 'EMITTER'], ['SHAPES', 'LIGHTNING', 0.5, 'ADD', 60], ['KALEIDO', 'FOLD']]]],
    'CLUB + STROBE': [['STROBE', 'GLITCH', 0, [['SHAPES', 'PULSE SQUARES']], { sat: 0 }], ['FOUR ON THE FLOOR', 'BOUNCE', 30, [['TILES', 'PLUS GRID'], ['WAVEFORM', 'BARS', 0.5, 'ADD', 180]]],
      ['WAREHOUSE', 'DARK', 210, [['SHAPES', 'NEON LINES'], ['GEOMETRIC', 'TUNNEL', 0.5, 'ADD', 220]]], ['BASS DROP', 'PULSE', 0, [['SHAPES', 'STAR BURST'], ['SHAPES', 'FIREWORK RINGS', 0.6, 'ADD', 30]]],
      ['DROP ZONE', 'STORM', 300, [['SHAPES', 'SPIKES'], ['WAVEFORM', 'SPECTRUM', 0.5, 'ADD', 0]]], ['RAVE GRID', 'NEON', 120, [['SHAPES', 'ROTATING GRID'], ['SHAPES', 'LASER FAN', 0.6, 'ADD', 300]]],
      ['SUB QUAKE', 'PULSE', 260, [['FIELD', 'RIPPLES'], ['SHAPES', 'CIRCLE WAVES', 0.6, 'ADD', 260]]], ['LASER TUNNEL', 'NEON', 180, [['SHAPES', 'POLY TUNNEL 4'], ['SHAPES', 'LASER FAN', 0.6, 'ADD', 300]]],
      ['PEAK TIME', 'STORM', 50, [['SHAPES', 'PULSE SQUARES'], ['PARTICLE', 'EMITTER', 0.6, 'ADD', 300]]], ['AFTER HOURS', 'CALM', 250, [['SHAPES', 'PENDULUMS'], ['FIELD', 'NEBULA', 0.4, 'SCREEN', 300]]]],
  };
  const VARS = ['ALT', 'INVERSE', 'FAST', 'DREAM', 'MIRROR'];
  const fitB = (b) => { for (const d of DEST) b[d[0]] = clamp(b[d[0]], d[2], d[3]); return b; };
  function variation(p, kind) { const q = clone(p), b = q.base; q.name = p.name + ' · ' + kind; q.of = p.name;
    if (kind === 'ALT') { b.hue = (b.hue + 120) % 360; b.sat *= 1.1; b.symm = b.symm >= 8 ? b.symm - 3 : b.symm + 2; for (const l of q.layers) l.hue = (l.hue + 60) % 360; }
    if (kind === 'INVERSE') { b.hue = (b.hue + 180) % 360; b.contrast *= 1.2; b.bright *= 0.9; for (const l of q.layers.slice(1)) if (l.blend === 'ADD') l.blend = 'DIFF'; }
    if (kind === 'FAST') { b.speed *= 1.7; b.spin *= 2; b.echo *= 0.8; for (const m of q.mods) { m.rel = Math.round(m.rel * 0.6); m.amt = +clamp(m.amt * 1.2, -1, 1).toFixed(2); }
      if (!q.mods.some((m) => m.dst === 'flash')) q.mods.push(M('BEAT', 'flash', 0.45, { rel: 80 })); }
    if (kind === 'DREAM') { b.echo = 0.95; b.blur += 2; b.speed *= 0.5; b.spin *= 0.5; b.glow += 0.2; b.fzoom = 1.04; b.contrast *= 0.9; for (const m of q.mods) m.rel = Math.round(m.rel * 2); }
    if (kind === 'MIRROR') { if (q.layers.some((l) => l.eng === 'KALEIDO')) { b.symm = b.symm === 12 ? 4 : Math.min(12, b.symm + 4); q.layers.find((l) => l.eng === 'KALEIDO').obj = 'MIRROR H'; }
      else q.layers.push(L('KALEIDO', 'FOLD', 1, 'ALPHA')); }
    fitB(b); return q; }
  const BANKS = { CLASSIC: FACTORY };
  for (const bk in BANK_SPEC) BANKS[bk] = BANK_SPEC[bk].map(([name, mood, hue, ly, extra]) => { const md = MOOD[mood];
    return P(name, { ...md[0], hue, ...(extra || {}) }, ly.map(([e, o, op, bl, h]) => L(e, o, op === undefined ? 1 : op, bl || 'ALPHA', h || 0)), md[1]()); });
  for (const bk in BANKS) for (const p of BANKS[bk]) p.bank = bk;
  const BANK_ALL = {}; for (const bk in BANKS) BANK_ALL[bk] = BANKS[bk].flatMap((p) => [p, ...VARS.map((k) => ({ ...variation(p, k), bank: bk }))]);
  const LIBRARY = Object.values(BANK_ALL).flat();
  const KEY = 'tofalosVis1';
  const S = (() => { let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    const d = { cur: clone(FACTORY[0]), bands: BANDS.map((_, i) => ({ sens: 0.5, smooth: 0.3, thr: 0.05, atk: 5, rel: i < 2 ? 160 : 220, gain: 0 })),
      tl: { auto: false, every: '4 BARS', mode: 'FADE', fin: 1.5, fout: 2.5, prob: 1, order: 'NEXT' }, cam: { dev: '', mix: 0.7, fx: 'DIRECT', blend: 'SCREEN' }, out: { aspect: '16:9', q: 'MED', fps: 60 }, user: [], fav: [], bank: 'CLASSIC', rh: { fx: {}, tr: null, scale: 'STRAIGHT', dice: false, lock: true }, anLock: true, anDice: false, lk2: true, tab: 'MODULATION', band: 1, eqOn: true, pad: { hx: 0, hy: 1, ax: 0.5, ay: 0.5 } };
    if (!(s && s.cur && s.bands)) return d;
    const o = { ...d, ...s, tl: { ...d.tl, ...(s.tl || {}) }, cam: { ...d.cam, ...(s.cam || {}) }, pad: { ...d.pad, ...(s.pad || {}) }, rh: { ...d.rh, ...(s.rh || {}) } };
    // Geo: every lock engaged and every dice off by default (once for settings saved before that rule)
    if (!o.lk2) { o.lk2 = true; o.anLock = true; o.anDice = false; o.rh.lock = true; o.rh.dice = false; }
    if (typeof o.tl.every === 'number') o.tl.every = { 4: '1 BAR', 8: '2 BARS', 16: '4 BARS', 32: '8 BARS', 64: '16 BARS' }[o.tl.every] || '4 BARS';
    if (o.tl.mode === 'CROSSFADE') o.tl.mode = 'FADE'; return o; })();
  // VISUAL output window (out.html, opened by double-clicking the display): shows the video only and follows the
  // plugin's settings through the shared storage; it never writes them and never changes the look by itself
  const OUT = !!window.__tfOut;
  let saveT = 0; const save = () => { if (OUT) return; clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ } }, 300); };

  // ---- analysis: native frame (13 values) -> shaped sources 0..1
  const A = { band: new Array(7).fill(0), raw: new Array(7).fill(0), rms: 0, peak: 0, beat: 0, onset: 0, bpm: 0, centroid: 0, flux: 0, width: 0, phase: 1, loud: 0, zcr: 0, lfo: 0, rnd: 0, live: false, demo: false };
  let prevRaw = new Array(7).fill(0), lastBeat = 0, beats = [], bassAvg = 0, fluxAvg = 0, beatCount = 0, lastFrameT = 0;
  const dB = (x) => 20 * Math.log10(Math.max(1e-9, x));
  const demoFrame = (t) => { const k = Math.exp(-((t % 0.5) / 0.08)), h = Math.exp(-(((t + 0.25) % 0.5) / 0.03)), w = 0.5 + 0.5 * Math.sin(t * 0.7);
    return [0.25 * k, 0.3 * k + 0.02, 0.05 + 0.03 * w, 0.06 + 0.04 * Math.sin(t * 1.3) ** 2, 0.03 + 0.02 * h, 0.02 + 0.05 * h, 0.01 + 0.04 * h, 0.2 * k + 0.05, 0.2 * k + 0.05, 0.5 * k + 0.1, 0.2 * w, 0.9, 2000 + 3000 * h]; };
  function analyse(t, dt, comp) {
    const native = !!window.__JUCE__, fresh = comp && comp.visAudio && performance.now() - (comp.visAudioT || 0) < 600;
    const a = fresh ? comp.visAudio : native ? new Array(13).fill(0) : demoFrame(t);
    A.live = fresh; A.demo = !native;
    if (fresh && a.length > 15) A.host = { bpm: +a[13], ppq: +a[14], playing: !!a[15], at: comp.visAudioT }; else if (!fresh) A.host = null;
    let fl = 0, cs = 0, ws = 0;
    for (let i = 0; i < 7; i++) { const b = S.bands[i], fl0 = -30 - 50 * b.sens, d = dB(a[i]) + b.gain;
      let n = clamp((d - fl0) / (-6 - fl0), 0, 1); n = n < b.thr ? 0 : (n - b.thr) / Math.max(0.01, 1 - b.thr);
      const k = n > A.raw[i] ? 1 - Math.exp(-dt * 1000 / Math.max(1, b.atk)) : 1 - Math.exp(-dt * 1000 / Math.max(1, b.rel));
      A.raw[i] += (n - A.raw[i]) * k; A.band[i] += (A.raw[i] - A.band[i]) * (1 - b.smooth * 0.95);
      fl += Math.max(0, A.raw[i] - prevRaw[i]); cs += A.band[i] * i; ws += A.band[i]; prevRaw[i] = A.raw[i]; }
    const rms = Math.sqrt((a[7] * a[7] + a[8] * a[8]) / 2);
    A.rms = clamp((dB(rms) + 54) / 48, 0, 1); A.loud += (A.rms - A.loud) * (1 - Math.exp(-dt / 0.4)); A.peak = clamp((dB(a[9]) + 48) / 48, 0, 1);
    A.width = clamp(a[10] * 2, 0, 1); A.phase = clamp((a[11] + 1) / 2, 0, 1); A.zcr = clamp(a[12] / 8000, 0, 1);
    A.centroid = ws > 0.001 ? cs / ws / 6 : A.centroid; A.flux = clamp(fl * 3, 0, 1);
    // onset = sudden rise in band energy; beat = onset of the low end, at least 0.25 s apart; BPM from beat spacing
    fluxAvg += (fl - fluxAvg) * 0.05; const lo = (A.raw[0] + A.raw[1]) / 2; bassAvg += (lo - bassAvg) * 0.04;
    A.onset = Math.max(A.onset * Math.exp(-dt / 0.12), fl > fluxAvg * 2.2 + 0.04 ? 1 : 0);
    A.beat *= Math.exp(-dt / 0.12);
    if (lo > bassAvg * 1.35 + 0.08 && t - lastBeat > 0.25 && lo - (A.lo0 || 0) > 0.02) {
      if (lastBeat) { const iv = t - lastBeat; if (iv > 0.3 && iv < 1.2) { beats.push(iv); if (beats.length > 8) beats.shift(); const s = beats.slice().sort((x, y) => x - y); A.bpm = Math.round(60 / s[s.length >> 1]); } }
      lastBeat = t; A.beat = 1; beatCount++; }
    A.lo0 = lo;
    const bp = A.bpm ? 60 / A.bpm : 0.5; A.lfo = 0.5 + 0.5 * Math.sin(TAU * t / (bp * 4));
    A.beatLen = bp;
  }
  const srcVal = (s) => { const i = BANDS.indexOf(s); if (i >= 0) return A.band[i];
    return { RMS: A.rms, PEAK: A.peak, BEAT: A.beat, ONSET: A.onset, CENTROID: A.centroid, FLUX: A.flux, WIDTH: A.width, PHASE: A.phase, LOUD: A.loud, ZCR: A.zcr, LFO: A.lfo, RANDOM: Math.random() }[s] || 0; };

  // ---- modulation matrix: every slot shapes its source and adds to one destination
  function modulate(base, mods, t, dt, msArr) {
    const v = { ...base };
    mods.forEach((m, i) => { const ms = msArr[i] || (msArr[i] = { env: 0, sm: 0, held: 0, last: -1 }); if (!m.on || !DI[m.dst]) return;
      let s = srcVal(m.src);
      if (m.rate !== 'CONT') { const div = { '1/1': 4, '1/2': 2, '1/4': 1, '1/8': 0.5 }[m.rate] * (A.beatLen || 0.5), slot = Math.floor(t / div); if (slot !== ms.last) { ms.last = slot; ms.held = s; } s = ms.held; }
      s = s < m.thr ? 0 : (s - m.thr) / Math.max(0.01, 1 - m.thr); if (m.inv) s = 1 - s;
      s = m.curve === 'EXP' ? s * s : m.curve === 'LOG' ? Math.sqrt(s) : m.curve === 'S' ? s * s * (3 - 2 * s) : s;
      s = m.min + (m.max - m.min) * s;
      const k = s > ms.env ? 1 - Math.exp(-dt * 1000 / Math.max(1, m.atk)) : 1 - Math.exp(-dt * 1000 / Math.max(1, m.rel)); ms.env += (s - ms.env) * k;
      ms.sm += (ms.env - ms.sm) * (1 - m.smooth * 0.97);
      const out = ms.sm + (m.rand ? (Math.random() - 0.5) * m.rand : 0), d = DI[m.dst];
      v[m.dst] = clamp(v[m.dst] + m.amt * out * (d[3] - d[2]), d[2], d[3]); ms.out = out * m.amt; });
    return v;
  }

  // ---- per-frame equations: "name = expression;" lines, a tiny safe expression language (no eval)
  const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, abs: Math.abs, min: Math.min, max: Math.max, pow: Math.pow, sqrt: (x) => Math.sqrt(Math.max(0, x)), floor: Math.floor,
    ceil: Math.ceil, exp: Math.exp, log: (x) => Math.log(Math.max(1e-9, x)), atan2: Math.atan2, sign: Math.sign, clamp: (x, a, b) => clamp(x, a, b), rand: (n) => Math.random() * (n == null ? 1 : n), if: (c, a, b) => (c ? a : b) };
  function compileEq(src) {
    const s = src.replace(/\/\/[^\n]*/g, ''), toks = [], re = /\s*(?:(\d*\.\d+|\d+\.?\d*)|([A-Za-z_]\w*)|(<=|>=|==|!=|&&|\|\||[-+*/%()?:<>!=;,]))/y;
    re.lastIndex = 0;
    while (re.lastIndex < s.length) { const at = re.lastIndex, m = re.exec(s); if (!m) { if (/^\s*$/.test(s.slice(at))) break; throw new Error('unexpected "' + s.slice(at).trim()[0] + '"'); }
      if (m[1] != null) toks.push({ t: 'n', v: +m[1] }); else if (m[2] != null) toks.push({ t: 'i', v: m[2] }); else toks.push({ t: 'o', v: m[3] }); }
    let p = 0; const peek = (v) => toks[p] && toks[p].t === 'o' && toks[p].v === v, eat = (v) => { if (!peek(v)) throw new Error('expected "' + v + '"'); p++; };
    const bin = (next, ops) => () => { let l = next(); while (toks[p] && toks[p].t === 'o' && ops[toks[p].v]) { const f = ops[toks[p++].v], a = l, b = next(); l = (e) => f(a(e), b(e)); } return l; };
    const prim = () => { const k = toks[p++]; if (!k) throw new Error('unexpected end');
      if (k.t === 'n') return () => k.v;
      if (k.t === 'i') { if (peek('(')) { const f = FN[k.v]; if (!f) throw new Error('unknown function ' + k.v); p++; const args = []; if (!peek(')')) { args.push(tern()); while (peek(',')) { p++; args.push(tern()); } } eat(')'); return (e) => f(...args.map((g) => g(e))); }
        return (e) => (e[k.v] == null ? 0 : e[k.v]); }
      if (k.v === '(') { const x = tern(); eat(')'); return x; }
      if (k.v === '-') { const x = un(); return (e) => -x(e); }
      if (k.v === '!') { const x = un(); return (e) => (x(e) ? 0 : 1); }
      throw new Error('unexpected "' + k.v + '"'); };
    const un = () => prim();
    const mul = bin(un, { '*': (a, b) => a * b, '/': (a, b) => (b ? a / b : 0), '%': (a, b) => (b ? a % b : 0) }), add = bin(mul, { '+': (a, b) => a + b, '-': (a, b) => a - b });
    const rel = bin(add, { '<': (a, b) => +(a < b), '>': (a, b) => +(a > b), '<=': (a, b) => +(a <= b), '>=': (a, b) => +(a >= b) }), eq = bin(rel, { '==': (a, b) => +(a === b), '!=': (a, b) => +(a !== b) });
    const and = bin(eq, { '&&': (a, b) => +(a && b) }), or = bin(and, { '||': (a, b) => +(a || b) });
    function tern() { const c = or(); if (peek('?')) { p++; const a = tern(); eat(':'); const b = tern(); return (e) => (c(e) ? a(e) : b(e)); } return c; }
    const stm = [];
    while (p < toks.length) { if (peek(';')) { p++; continue; } const k = toks[p++]; if (!k || k.t !== 'i') throw new Error('a line must start with a name'); eat('='); const x = tern(); stm.push([k.v, x]); if (stm.length > 64) throw new Error('too many lines'); }
    return stm;
  }
  let eqSrc = null, eqProg = [], eqErr = '', eqVars = {};
  function runEq(v, t, frame) {
    if (eqSrc !== S.cur.eq) { eqSrc = S.cur.eq; try { eqProg = compileEq(eqSrc || ''); eqErr = ''; } catch (e) { eqProg = []; eqErr = e.message; } }
    if (!S.eqOn || !eqProg.length) return v;
    const e = Object.assign(eqVars, v, { time: t, frame, bass: A.band[1], sub: A.band[0], mid: A.band[3], treb: (A.band[5] + A.band[6]) / 2, rms: A.rms, beat: A.beat, onset: A.onset, bpm: A.bpm, width: A.width });
    for (const [n, f] of eqProg) { const r = f(e); e[n] = Number.isFinite(r) ? r : 0; }
    const o = { ...v }; for (const d of DEST) o[d[0]] = clamp(e[d[0]], d[2], d[3]); return o;
  }

  // ---- renderer: every visual is a SCENE with its own feedback buffers and particles, so the old and the new one
  // can both run while the new one fades in and the old one fades out
  const cv = (o) => { const c = document.createElement('canvas'); return [c, c.getContext('2d', o)]; };
  const [lay, cL] = cv(), [fr, cF] = cv(), [cm, cCm] = cv(), [chn, cCh] = cv(), [lo, cLo] = cv({ willReadFrequently: true });
  let W = 640, H = 360, acc = null, parts = [], tracers = [], stars = [];
  const mkScene = () => { const [a, ca] = cv(), [b, cb] = cv(); return { acc: a, cAcc: ca, tmp: b, cTmp: cb, ms: [], parts: [], tracers: [], stars: [] }; };
  const pool = [], recycle = (sc) => { if (sc && pool.length < 3) pool.push(sc); };
  const getScene = () => { const sc = pool.pop() || mkScene(); for (const c of [sc.acc, sc.tmp]) { c.width = W; c.height = H; } sc.cAcc.clearRect(0, 0, W, H); sc.ms = []; sc.parts = []; sc.tracers = []; sc.stars = []; return sc; };
  let scA = mkScene(), modState = scA.ms, tr = null;
  const RES = { LOW: 480, MED: 640, HIGH: 960 }, ASP = { '16:9': 16 / 9, '21:9': 21 / 9, '4:3': 4 / 3 };
  function size() { const w = RES[S.out.q] || 640, h = Math.round(w / (ASP[S.out.aspect] || 16 / 9)); if (w === W && h === H && scA.acc.width === w) return;
    W = w; H = h; for (const sc of [scA, tr && tr.sc]) if (sc) for (const c of [sc.acc, sc.tmp]) { c.width = W; c.height = H; }
    for (const c of [lay, cm, chn]) { c.width = W; c.height = H; } fr.width = 200; fr.height = Math.round(200 * H / W); }
  // X/Y pads. HUE FAMILY: X = family (red .. yellow .. green .. cyan .. blue .. magenta), Y = width (bottom = one family, top = every colour).
  // ATMOSPHERE: X = calm .. intense (speed, spin, turbulence, flashes), Y = dark + misty .. bright + clear. Neutral = HUE top-left, ATMOSPHERE centre.
  let PW = 1;
  const famHue = (h) => ((1 - S.pad.hx) * 360 + h * PW) % 360;
  function atmo(v) { const e = (S.pad.ax - 0.5) * 2, a = (S.pad.ay - 0.5) * 2, f = Math.pow(2, e * 1.2);
    v.speed *= f; v.spin *= f; v.turb = clamp(v.turb + e * 0.35, 0, 1); v.warp = clamp(v.warp + Math.max(0, e) * 0.25, 0, 1);
    v.flash = clamp(v.flash * (1 + Math.max(0, e)), 0, 1); v.burst = clamp(v.burst + Math.max(0, e) * 0.3, 0, 1);
    v.bright = clamp(v.bright * (1 + a * (a < 0 ? 0.7 : 0.45)), 0.2, 2); v.contrast = clamp(v.contrast * (1 + a * 0.3), 0.5, 2); v.glow = clamp(v.glow + a * 0.2, 0, 1);
    if (a < 0) { v.blur = clamp(v.blur - a * 3, 0, 6); v.echo = clamp(v.echo - a * 0.05, 0, 0.98); } return v; }
  const pal = (t0, h) => { const o = h / 360, t = PW > 0.99 ? t0 : (t0 - Math.floor(t0) - 0.5) * PW; return [127.5 + 127.5 * Math.cos(TAU * (t + o)), 127.5 + 127.5 * Math.cos(TAU * (t + o + 0.33)), 127.5 + 127.5 * Math.cos(TAU * (t + o + 0.67))]; };
  const col = (t, h, a) => { const c = pal(t, h); return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')'; };
  const nz = (x, y, t) => Math.sin(x * 1.7 + Math.sin(y * 1.3 + t)) * Math.cos(y * 1.1 + Math.sin(x * 0.7 - t));
  // ---- 105 more styles in 5 engines: SPIRO (curves), ATTRACTOR (chaotic maps), TILES (patterns), FIELD (per-pixel equations), SHAPES (motion graphics)
  const hs = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const SPIRO = ['ROSE 2', 'ROSE 3', 'ROSE 4', 'ROSE 5', 'ROSE 6', 'ROSE 7', 'ROSE 3/2', 'ROSE 5/3', 'ROSE 7/4', 'HYPO 3', 'HYPO 4', 'HYPO 5', 'HYPO 7', 'HYPO 9',
    'EPI 2', 'EPI 3', 'EPI 5', 'EPI 8', 'BUTTERFLY', 'CARDIOID'];
  const ATT = { 'DE JONG 1': [0, 1.4, -2.3, 2.4, -2.1], 'DE JONG 2': [0, 2.01, -2.53, 1.61, -0.33], 'DE JONG 3': [0, -2.7, -0.09, -0.86, -2.2], 'DE JONG 4': [0, -2.24, 0.43, -0.65, -2.43],
    'DE JONG 5': [0, -2, -2, -1.2, 2], 'DE JONG 6': [0, 1.641, 1.902, 0.316, 1.525], 'CLIFFORD 1': [1, -1.4, 1.6, 1, 0.7], 'CLIFFORD 2': [1, 1.1, -1, 1, 1.5], 'CLIFFORD 3': [1, -1.7, 1.8, -1.9, -0.4],
    'CLIFFORD 4': [1, 1.7, 1.7, 0.6, 1.2], 'CLIFFORD 5': [1, -1.7, 1.3, -0.1, -1.2], 'CLIFFORD 6': [1, -1.8, -2, -0.5, -0.9], 'SVENSSON 1': [2, 1.4, 1.56, 1.4, -6.56], 'SVENSSON 2': [2, 1.5, -1.8, 1.6, 0.9],
    'SVENSSON 3': [2, -0.91, -1.29, -1.97, -1.56], 'HOPALONG 1': [3, 1.1, 0.5, 1, 0], 'HOPALONG 2': [3, 2, 0.05, 2, 0], 'HOPALONG 3': [3, -11, 0.05, 0.5, 0], 'BEDHEAD': [4, -0.81, -0.92, 0, 0], 'TINKERBELL': [5, 0.9, -0.6013, 2, 0.5] };
  const TILES = ['HEX PULSE', 'CHECKER WARP', 'TRUCHET ARCS', 'TRUCHET LINES', 'DOT GRID', 'RING GRID', 'DIAMONDS', 'TRIANGLES', 'WAVE GRID', 'CROSS HATCH', 'BRICK FLOW', 'SCALES', 'STAR TILE',
    'MAZE', 'SQUARE SPIRALS', 'CIRCLE PACK', 'ZIGZAG', 'WEAVE', 'PLUS GRID', 'OP ART'];
  const FIELD = ['INTERFERENCE 2', 'INTERFERENCE 3', 'INTERFERENCE 5', 'MOIRE', 'RIPPLES', 'LOG CHECKER', 'POLAR STRIPES', 'SPIRAL ARMS', 'CELLS', 'METABALLS', 'DOMAIN WARP', 'TERRAIN BANDS',
    'CAUSTICS', 'ZEBRA', 'HALFTONE', 'PLASMA SINE', 'PLASMA RADIAL', 'KNOTS', 'FLOWER', 'NEBULA'];
  const SHAPES = ['POLY TUNNEL 3', 'POLY TUNNEL 4', 'POLY TUNNEL 5', 'POLY TUNNEL 6', 'STAR BURST', 'ORBITS', 'PENDULUMS', 'DNA HELIX', 'SPIRAL GALAXY', 'CIRCLE WAVES', 'PULSE SQUARES',
    'ROTATING GRID', 'NEON LINES', 'LIGHTNING', 'RAIN', 'FIREWORK RINGS', 'PETALS', 'SPIKES', 'CHAINS', 'BOUNCE BALLS', 'HEARTBEAT', 'SINE STACK', 'LASER FAN', 'CONSTELLATION', 'RADAR'];
  Object.assign(ENG, { SPIRO, ATTRACTOR: Object.keys(ATT), TILES, FIELD, SHAPES }); ENGS.splice(ENGS.indexOf('CAMERA'), 0, 'SPIRO', 'ATTRACTOR', 'TILES', 'FIELD', 'SHAPES');
  const XENG = {
    SPIRO(c, o) { const { cx, cy, R, sp, v, t, hue, ob } = o, N = 500 + Math.round(v.detail * 700), b = A.band[1], ra = (v.rot * Math.PI) / 180 + sp * 0.3, cr = Math.cos(ra), sr = Math.sin(ra);
      const m = ob.split(' '), kind = m[0], arg = m[1] || '', fr2 = arg.split('/'), p = +fr2[0] || 3, q = +fr2[1] || 1, wob = 0.5 + 0.35 * Math.sin(sp * 0.4) + v.warp * 0.5 + b * 0.4;
      let loops = kind === 'ROSE' ? q * (p * q % 2 ? 1 : 2) : kind === 'BUTTERFLY' ? 12 : kind === 'CARDIOID' ? 1 : p; const pts = [];
      for (let i = 0; i <= N; i++) { const u = (i / N) * TAU * loops; let x, y;
        if (kind === 'ROSE') { const r = Math.cos((p / q) * u) * (0.8 + 0.2 * Math.sin(u * 3 + sp)); x = r * Math.cos(u); y = r * Math.sin(u); }
        else if (kind === 'HYPO') { const r = 1 / p, d = r * wob * 1.6, k = (1 - r) / r; x = ((1 - r) * Math.cos(u) + d * Math.cos(k * u)) / (1 - r + d); y = ((1 - r) * Math.sin(u) - d * Math.sin(k * u)) / (1 - r + d); }
        else if (kind === 'EPI') { const r = 1 / p, d = r * wob * 1.6, k = (1 + r) / r; x = ((1 + r) * Math.cos(u) - d * Math.cos(k * u)) / (1 + r + d); y = ((1 + r) * Math.sin(u) - d * Math.sin(k * u)) / (1 + r + d); }
        else if (kind === 'BUTTERFLY') { const r = (Math.exp(Math.cos(u)) - 2 * Math.cos(4 * u + sp * 0.2) + Math.pow(Math.sin(u / 12), 5)) / 4.2; x = r * Math.sin(u); y = -r * Math.cos(u) + 0.25; }
        else { const r = (0.5 + 0.5 * Math.cos(u)) * (0.9 + 0.1 * Math.sin(u * 8 + sp * 2)); x = r * Math.cos(u) - 0.25; y = r * Math.sin(u); }
        const s = R * 0.75 * v.size * (0.85 + A.rms * 0.3); pts.push([cx + (x * cr - y * sr) * s, cy + (x * sr + y * cr) * s]); }
      c.lineWidth = 1 + v.size * 1.4 + A.band[0] * 3; const seg = 12;
      for (let k = 0; k < seg; k++) { c.strokeStyle = col(k / seg + t * 0.05, hue, 0.9); c.beginPath(); const a0 = Math.floor((k * N) / seg), a1 = Math.floor(((k + 1) * N) / seg);
        for (let i = a0; i <= a1; i++) i === a0 ? c.moveTo(pts[i][0], pts[i][1]) : c.lineTo(pts[i][0], pts[i][1]); c.stroke(); } },
    ATTRACTOR(c, o) { const { cx, cy, R, sp, v, t, hue, ob } = o, P = ATT[ob] || ATT['DE JONG 1'], ty = P[0], N = 3000 + Math.round(v.detail * 6000);
      const dr = 0.12 * Math.sin(sp * 0.15) + v.warp * 0.15 + A.band[1] * 0.15, a = P[1] + (ty < 3 ? dr : 0), b = P[2] - (ty < 3 ? dr * 0.7 : 0), cc = P[3], d = P[4];
      let x = ty === 5 ? -0.72 : 0.1, y = ty === 5 ? -0.64 : 0.1; const xs = new Float32Array(N), ys = new Float32Array(N); let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9, n = 0;
      for (let i = 0; i < N + 20; i++) { let nx, ny;
        if (ty === 0) { nx = Math.sin(a * y) - Math.cos(b * x); ny = Math.sin(cc * x) - Math.cos(d * y); }
        else if (ty === 1) { nx = Math.sin(a * y) + cc * Math.cos(a * x); ny = Math.sin(b * x) + d * Math.cos(b * y); }
        else if (ty === 2) { nx = d * Math.sin(a * x) - Math.sin(b * y); ny = cc * Math.cos(a * x) + Math.cos(b * y); }
        else if (ty === 3) { nx = y - Math.sign(x) * Math.sqrt(Math.abs(b * x - cc)); ny = a - x; }
        else if (ty === 4) { nx = Math.sin((x * y) / b) * y + Math.cos(a * x - y); ny = x + Math.sin(y) / b; }
        else { nx = x * x - y * y + a * x + b * y; ny = 2 * x * y + cc * x + d * y; }
        x = nx; y = ny; if (!isFinite(x) || !isFinite(y) || Math.abs(x) > 1e4) { x = 0.1 + hs(i) * 0.1; y = 0.1; continue; }
        if (i >= 20 && n < N) { xs[n] = x; ys[n] = y; n++; } }
      { let sx = 0, sy = 0, qx = 0, qy = 0; for (let i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; qx += xs[i] * xs[i]; qy += ys[i] * ys[i]; } const mx = sx / Math.max(1, n), my = sy / Math.max(1, n), dx = Math.sqrt(Math.max(1e-12, qx / Math.max(1, n) - mx * mx)) * 2.6, dy = Math.sqrt(Math.max(1e-12, qy / Math.max(1, n) - my * my)) * 2.6; mnx = mx - dx; mxx = mx + dx; mny = my - dy; mxy = my + dy; }
      const sc = (R * 1.7 * v.size) / Math.max(1e-6, Math.max(mxx - mnx, mxy - mny)), ox = (mnx + mxx) / 2, oy = (mny + mxy) / 2, ra = (v.rot * Math.PI) / 180 + sp * 0.1, cr = Math.cos(ra), sr = Math.sin(ra);
      c.globalCompositeOperation = 'lighter'; const g = 8, ps = 1 + A.rms * 1.5, bk = new Uint8Array(n);
      for (let i = 0; i < n; i++) { const px = xs[i] - ox, py = ys[i] - oy; bk[i] = Math.min(g - 1, Math.floor((Math.hypot(px, py) * sc / R) * g * 0.8)); }   // colour by distance from the centre
      for (let k = 0; k < g; k++) { c.fillStyle = col(k / g * 0.6 + t * 0.04, hue, 0.22 + A.rms * 0.25);
        for (let i = 0; i < n; i++) { if (bk[i] !== k) continue; const px = (xs[i] - ox) * sc, py = (ys[i] - oy) * sc; c.fillRect(cx + px * cr - py * sr, cy + px * sr + py * cr, ps, ps); } } },
    TILES(c, o) { const { w, h, sp, v, t, hue, ob } = o, s = Math.max(14, (Math.min(w, h) / (5 + v.detail * 14)) * v.zoom), nx = Math.ceil(w / s) + 2, ny = Math.ceil(h / s) * (ob === 'SCALES' ? 2 : ob === 'HEX PULSE' ? 1.2 : 1) + 2, bt = A.band[1], hi = A.band[5];
      c.lineWidth = 1 + v.size * 1.5; c.lineJoin = 'round';
      for (let j = -1; j < ny; j++) for (let i = -1; i < nx; i++) {
        const x = i * s + (ob === 'BRICK FLOW' && j % 2 ? s / 2 + (sp * 20) % s : 0) + (ob === 'HEX PULSE' || ob === 'SCALES' ? (j % 2 ? s / 2 : 0) : 0), y = j * s * (ob === 'HEX PULSE' ? 0.87 : ob === 'SCALES' ? 0.5 : 1);
        const dx = x - w / 2, dy = y - h / 2, r = Math.hypot(dx, dy) / s, ph = sp * 2 - r * 0.6, wv = 0.5 + 0.5 * Math.sin(ph), q = hs(i * 31 + j * 57);
        c.strokeStyle = c.fillStyle = col(r * 0.06 + q * 0.2 * v.turb + t * 0.04, hue, 0.85); c.beginPath(); const m = s / 2;
        switch (ob) {
          case 'HEX PULSE': { const rr = m * (0.4 + wv * 0.55 + bt * 0.3); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + Math.PI / 6; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.stroke(); break; }
          case 'CHECKER WARP': if ((i + j) % 2) { const ox = Math.sin(sp + j * 0.5) * m * v.warp * 2; c.fillRect(x + ox, y, s * (0.6 + wv * 0.4), s * (0.6 + wv * 0.4)); } break;
          case 'TRUCHET ARCS': { const f = (q + Math.floor(sp * 0.5 + r * 0.1) * 0.37) % 1 > 0.5; if (f) { c.arc(x, y, m, 0, Math.PI / 2); c.moveTo(x + s, y + m); c.arc(x + s, y + s, m, -Math.PI / 2, Math.PI, true); } else { c.arc(x + s, y, m, Math.PI / 2, Math.PI); c.moveTo(x + m, y + s); c.arc(x, y + s, m, -Math.PI / 2, 0); } c.stroke(); break; }
          case 'TRUCHET LINES': case 'MAZE': { const f = (q + (ob === 'MAZE' ? Math.floor(sp * 0.3) * 0.61 : Math.sin(sp + r * 0.3) * 0.3)) % 1 > 0.5; if (f) { c.moveTo(x, y); c.lineTo(x + s, y + s); } else { c.moveTo(x + s, y); c.lineTo(x, y + s); } c.stroke(); break; }
          case 'DOT GRID': c.arc(x, y, m * (0.15 + wv * 0.6 + bt * 0.3), 0, TAU); c.fill(); break;
          case 'RING GRID': c.arc(x, y, m * (0.3 + wv * 0.6), 0, TAU); c.stroke(); c.beginPath(); c.arc(x, y, m * 0.2 * (1 + hi * 3), 0, TAU); c.stroke(); break;
          case 'DIAMONDS': { const k = m * (0.3 + wv * 0.7); c.moveTo(x, y - k); c.lineTo(x + k, y); c.lineTo(x, y + k); c.lineTo(x - k, y); c.closePath(); (i + j) % 2 ? c.fill() : c.stroke(); break; }
          case 'TRIANGLES': { const up = (i + j) % 2, k = s * (0.5 + wv * 0.5); c.moveTo(x, y + (up ? k : 0)); c.lineTo(x + k, y + (up ? k : 0)); c.lineTo(x + k / 2, y + (up ? 0 : k)); c.closePath(); up ? c.fill() : c.stroke(); break; }
          case 'WAVE GRID': c.moveTo(x, y + Math.sin(sp * 2 + i * 0.6) * m * (0.3 + bt)); c.lineTo(x + s, y + Math.sin(sp * 2 + (i + 1) * 0.6) * m * (0.3 + bt)); c.stroke(); break;
          case 'CROSS HATCH': { const k = m * wv; c.moveTo(x - k, y - k); c.lineTo(x + k, y + k); if (q > 0.5 - hi * 0.4) { c.moveTo(x + k, y - k); c.lineTo(x - k, y + k); } c.stroke(); break; }
          case 'BRICK FLOW': c.strokeRect(x + 2, y + 2, s - 4, s * 0.5 - 2 + wv * s * 0.4); break;
          case 'SCALES': c.arc(x, y, m * (0.9 + wv * 0.25), 0, Math.PI); c.stroke(); break;
          case 'STAR TILE': { const k = m * (0.5 + wv * 0.5 + bt * 0.3); for (let n = 0; n < 10; n++) { const a = (n / 10) * TAU + sp * 0.5, rr = n % 2 ? k * 0.4 : k; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.stroke(); break; }
          case 'SQUARE SPIRALS': { let k = m * 0.95; c.moveTo(x - k, y - k); for (let n = 0; n < 8 && k > 1; n++) { const a = n % 4; k *= 0.82 + wv * 0.08; const px = a === 0 || a === 3 ? x + k : x - k, py = a < 2 ? y + (a === 0 ? -k : k) : y + (a === 2 ? k : -k); c.lineTo(px, py); } c.stroke(); break; }
          case 'CIRCLE PACK': c.arc(x + (q - 0.5) * m, y + (hs(q * 9) - 0.5) * m, m * (0.2 + q * 0.6) * (0.6 + wv * 0.6), 0, TAU); q > 0.6 ? c.fill() : c.stroke(); break;
          case 'ZIGZAG': c.moveTo(x, y); c.lineTo(x + m, y + m * (j % 2 ? 1 : -1) * (0.3 + wv)); c.lineTo(x + s, y); c.stroke(); break;
          case 'WEAVE': { const k = m * 0.7; if ((i + j) % 2) c.fillRect(x - k, y - k * 0.35 * (1 + wv), k * 2, k * 0.7 * (1 + wv)); else c.fillRect(x - k * 0.35 * (1 + wv), y - k, k * 0.7 * (1 + wv), k * 2); break; }
          case 'PLUS GRID': { const k = m * (0.3 + wv * 0.6); c.moveTo(x - k, y); c.lineTo(x + k, y); c.moveTo(x, y - k); c.lineTo(x, y + k); c.stroke(); break; }
          default: c.arc(w / 2 + Math.sin(sp * 0.4) * w * 0.1, h / 2, Math.abs((i + 1 + (j + 1) * nx) * s * 0.18 + ((sp * 20) % (s * 0.36))), 0, TAU); if ((i + j) % 3 === 0) c.stroke(); } } },
    FIELD(c, o) { const { w, h, sp, v, t, hue, ob } = o, fw = fr.width, fh = fr.height, img = cF.createImageData(fw, fh), d = img.data, sc = 2.2 / v.zoom, f = 2 + v.detail * 5, sy = Math.round(v.symm), b = A.band[1];
      const src = []; for (let k = 0; k < 8; k++) src.push([Math.sin(sp * (0.3 + k * 0.11) + k * 1.7) * 1.1, Math.cos(sp * (0.27 + k * 0.13) + k * 2.3) * 0.7]);
      const ra = (v.rot * Math.PI) / 180 + sp * v.spin * 0.3, cr = Math.cos(ra), sr = Math.sin(ra), asp = fw / fh;
      for (let j = 0, k = 0; j < fh; j++) for (let i = 0; i < fw; i++, k += 4) {
        const ux = ((i / fw) * 2 - 1) * sc * asp * 0.5 - v.x, uy = ((j / fh) * 2 - 1) * sc * 0.5 + v.y, x = ux * cr - uy * sr, y = ux * sr + uy * cr, r = Math.hypot(x, y) + 1e-4, a = Math.atan2(y, x); let q = 0;
        switch (ob) {
          case 'INTERFERENCE 2': case 'INTERFERENCE 3': case 'INTERFERENCE 5': { const n = +ob.slice(-1); for (let s = 0; s < n; s++) q += Math.sin(Math.hypot(x - src[s][0], y - src[s][1]) * f * 4 - sp * 3); q = 0.5 + q / (2 * n); break; }
          case 'MOIRE': q = 0.5 + 0.5 * Math.sin(Math.hypot(x - src[0][0] * 0.3, y) * f * 9) * Math.sin(Math.hypot(x + src[1][0] * 0.3, y - 0.1) * f * 9); break;
          case 'RIPPLES': q = 0.5 + 0.5 * Math.sin(r * f * 5 - sp * 4 - b * 3) * Math.exp(-r * 0.4); break;
          case 'LOG CHECKER': q = ((Math.floor(Math.log(r) * f - sp) + Math.floor((a / TAU) * sy * 2 + sp * 0.3)) & 1) ? 0.85 : 0.15; break;
          case 'POLAR STRIPES': q = 0.5 + 0.5 * Math.sin(a * sy + r * f * 2 - sp * 2); break;
          case 'SPIRAL ARMS': q = 0.5 + 0.5 * Math.sin(a * sy + Math.log(r) * f * 2 - sp * 2) * Math.min(1, r * 2); break;
          case 'CELLS': { let m1 = 9, m2 = 9; for (const p of src) { const dd = Math.hypot(x - p[0], y - p[1]); if (dd < m1) { m2 = m1; m1 = dd; } else if (dd < m2) m2 = dd; } q = Math.min(1, (m2 - m1) * f * 0.8); break; }
          case 'METABALLS': { let s = 0; for (let n = 0; n < 6; n++) { const dd = (x - src[n][0]) ** 2 + (y - src[n][1]) ** 2; s += (0.05 + b * 0.05) / (dd + 1e-3); } q = Math.min(1, s * 0.35); break; }
          case 'DOMAIN WARP': { const w1 = nz(x * f * 0.5, y * f * 0.5, sp), w2 = nz(y * f * 0.5 + 3, x * f * 0.5, -sp); q = 0.5 + 0.5 * nz(x * f * 0.4 + w1 * (1 + v.warp * 3), y * f * 0.4 + w2 * (1 + v.warp * 3), sp * 0.5); break; }
          case 'TERRAIN BANDS': { const hh = nz(x * f * 0.4, y * f * 0.4, sp * 0.2) + 0.5 * nz(x * f, y * f, sp * 0.3); q = ((hh * 4 + 10) % 1) * 0.7 + 0.3 * (hh * 0.5 + 0.5); break; }
          case 'CAUSTICS': q = Math.pow(Math.abs(Math.sin(x * f * 2 + nz(y * 2, x * 2, sp)) + Math.sin(y * f * 2 + nz(x * 2, y * 2, -sp))) / 2, 3) * 1.5; break;
          case 'ZEBRA': q = 0.5 + 0.5 * Math.sign(Math.sin((x + nz(x * 1.5, y * 1.5, sp * 0.4) * (0.4 + v.warp)) * f * 4)); break;
          case 'HALFTONE': { const g = 0.12 + 0.05 / v.zoom, gx = (((x % g) + g) % g) - g / 2, gy = (((y % g) + g) % g) - g / 2, lv = 0.5 + 0.5 * Math.sin(x * 2 + sp) * Math.cos(y * 2 - sp * 0.7); q = Math.hypot(gx, gy) < (g / 2) * lv * (1 + b * 0.5) ? 1 : 0.05; break; }
          case 'PLASMA SINE': q = 0.5 + 0.25 * (Math.sin(x * f + sp) + Math.sin(y * f * 0.8 - sp * 1.3)) + 0.25 * Math.sin((x * Math.sin(sp * 0.3) + y * Math.cos(sp * 0.4)) * f); break;
          case 'PLASMA RADIAL': q = 0.5 + 0.25 * (Math.sin(r * f * 2 - sp * 2) + Math.sin(Math.hypot(x - src[2][0], y - src[2][1]) * f * 2 + sp)); break;
          case 'KNOTS': q = 0.5 + 0.5 * Math.sin(Math.sin(x * f + sp) * 2 + Math.cos(y * f - sp) * 2 + r * 2); break;
          case 'FLOWER': { const pe = Math.abs(Math.cos(a * sy * 0.5 + sp * 0.3)) * (0.5 + b * 0.5 + 0.2 * Math.sin(sp)); q = Math.max(0, 1 - Math.abs(r - pe) * f * 0.8) + 0.15 * Math.sin(r * f * 6 - sp * 3); break; }
          default: { const n1 = nz(x * f * 0.5, y * f * 0.5, sp * 0.3) + 0.5 * nz(x * f * 1.3, y * f * 1.3, -sp * 0.4); q = Math.max(0, (n1 * 0.5 + 0.4) * Math.exp(-r * 0.4)) + (hs(Math.floor(i * 7.3) + Math.floor(j * 13.1) * 997) > 0.995 ? 1 : 0); } }
        q = clamp(q, 0, 1); const p = pal(q * 1.2 + t * 0.05, hue); d[k] = p[0] * q + 8; d[k + 1] = p[1] * q + 8; d[k + 2] = p[2] * q + 8; d[k + 3] = 255; }
      cF.putImageData(img, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(fr, 0, 0, w, h); },
    SHAPES(c, o) { const { w, h, cx, cy, R, sp, v, t, hue, ob } = o, B = A.band, lw = 1 + v.size * 1.6; c.lineWidth = lw; c.globalCompositeOperation = 'lighter';
      const ring = (r, n, rot) => { c.beginPath(); for (let k = 0; k <= n; k++) { const a = (k / n) * TAU + rot; c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } c.stroke(); };
      if (ob.startsWith('POLY TUNNEL')) { const n = +ob.slice(-1); for (let k = 0; k < 14; k++) { const z = ((k / 14 + sp * 0.12) % 1), r = Math.pow(z, 2.2) * R * 2.2 * (1 + B[0] * 0.3); c.strokeStyle = col(z + t * 0.04, hue, z); ring(r, n, sp * 0.3 * (k % 2 ? 1 : -1) + z * v.warp * 3); } return; }
      switch (ob) {
        case 'STAR BURST': for (let k = 0; k < 64; k++) { const a = (k / 64) * TAU + sp * 0.2, m = B[k % 7] * R * 1.4 + R * 0.1; c.strokeStyle = col(k / 64 + t * 0.05, hue); c.beginPath(); c.moveTo(cx + Math.cos(a) * R * 0.1, cy + Math.sin(a) * R * 0.1); c.lineTo(cx + Math.cos(a) * m, cy + Math.sin(a) * m); c.stroke(); } return;
        case 'ORBITS': for (let k = 1; k <= 7; k++) { const rr = (R * k) / 7.5, a = sp * (1.6 / k) + k; c.strokeStyle = col(k / 7, hue, 0.25); c.beginPath(); c.ellipse(cx, cy, rr, rr * 0.45, 0.3, 0, TAU); c.stroke();
          c.fillStyle = col(k / 7 + t * 0.05, hue); c.beginPath(); const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.45; c.arc(cx + px * Math.cos(0.3) - py * Math.sin(0.3), cy + px * Math.sin(0.3) + py * Math.cos(0.3), 3 + B[k - 1] * 12, 0, TAU); c.fill(); } return;
        case 'PENDULUMS': for (let k = 0; k < 24; k++) { const L = R * (0.6 + k * 0.05), a = Math.sin(sp * (1 + k * 0.05)) * 0.8, x0 = cx, y0 = cy - R; c.strokeStyle = col(k / 24 + t * 0.05, hue, 0.5);
          c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + Math.sin(a) * L, y0 + Math.cos(a) * L); c.stroke(); c.fillStyle = col(k / 24, hue); c.beginPath(); c.arc(x0 + Math.sin(a) * L, y0 + Math.cos(a) * L, 3 + B[k % 7] * 6, 0, TAU); c.fill(); } return;
        case 'DNA HELIX': for (let k = 0; k < 60; k++) { const x = (k / 60) * w, a = k * 0.35 + sp * 2, y1 = cy + Math.sin(a) * R * 0.5, y2 = cy - Math.sin(a) * R * 0.5, z = 0.5 + 0.5 * Math.cos(a);
          c.strokeStyle = col(k / 60 + t * 0.03, hue, 0.35); c.beginPath(); c.moveTo(x, y1); c.lineTo(x, y2); c.stroke(); c.fillStyle = col(k / 60, hue, 0.4 + z * 0.6); c.beginPath(); c.arc(x, y1, 2 + z * 4 + B[1] * 4, 0, TAU); c.arc(x, y2, 2 + (1 - z) * 4, 0, TAU); c.fill(); } return;
        case 'SPIRAL GALAXY': for (let k = 0; k < 900; k++) { const arm = k % Math.max(2, Math.round(v.symm / 2)), d = hs(k) , a = d * 6 + (arm / Math.max(2, Math.round(v.symm / 2))) * TAU + sp * 0.3, rr = d * R * 1.2, j = (hs(k + 9) - 0.5) * R * 0.12;
          c.fillStyle = col(d + t * 0.03, hue, 0.7); c.fillRect(cx + Math.cos(a) * rr + j, cy + Math.sin(a) * rr * 0.7 + j, 1.5 + B[2] * 2, 1.5 + B[2] * 2); } return;
        case 'CIRCLE WAVES': for (let k = 0; k < 12; k++) { const z = (k / 12 + sp * 0.15) % 1; c.strokeStyle = col(z + t * 0.04, hue, 1 - z); c.lineWidth = lw * (1 + B[0] * 3) * (1 - z); c.beginPath(); c.arc(cx, cy, z * R * 1.6, 0, TAU); c.stroke(); } return;
        case 'PULSE SQUARES': { const n = 8, s = Math.min(w, h) / n; for (let i = 0; i < n * 2; i++) for (let j = 0; j < n; j++) { const k = B[(i + j) % 7], z = s * (0.2 + k * 0.8); c.strokeStyle = col((i + j) / 16 + t * 0.04, hue); c.strokeRect(i * s + (s - z) / 2, j * s + (s - z) / 2, z, z); } return; }
        case 'ROTATING GRID': { c.save(); c.translate(cx, cy); c.rotate(sp * 0.2); const s = R * 0.15; for (let k = -12; k <= 12; k++) { c.strokeStyle = col(k / 24 + t * 0.04, hue, 0.6); c.beginPath(); c.moveTo(k * s, -R * 2); c.lineTo(k * s, R * 2); c.moveTo(-R * 2, k * s); c.lineTo(R * 2, k * s); c.stroke(); } c.restore(); return; }
        case 'NEON LINES': for (let k = 0; k < 10; k++) { c.strokeStyle = col(k / 10 + t * 0.05, hue); c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, cy + Math.sin(x * 0.01 * (1 + k * 0.2) + sp * (1 + k * 0.1)) * R * 0.6 * (0.3 + B[k % 7])); c.stroke(); } return;
        case 'LIGHTNING': { const n = 1 + Math.round(A.onset * 3 + B[0] * 2); for (let s = 0; s < n; s++) { let x = w * hs(Math.floor(sp * 4) + s * 7), y = 0; c.strokeStyle = col(s / 3 + t * 0.05, hue); c.beginPath(); c.moveTo(x, y);
          while (y < h) { y += h / 18; x += (hs(y + s * 13 + Math.floor(sp * 4)) - 0.5) * w * 0.08; c.lineTo(x, y); } c.stroke(); } return; }
        case 'RAIN': for (let k = 0; k < 220; k++) { const x = hs(k) * w, y = ((hs(k + 3) + sp * (0.3 + hs(k + 5) * 0.4)) % 1) * h * 1.2 - h * 0.1, L = 8 + B[5] * 30; c.strokeStyle = col(hs(k) * 0.3 + t * 0.03, hue, 0.6); c.beginPath(); c.moveTo(x, y); c.lineTo(x - L * 0.2, y + L); c.stroke(); } return;
        case 'FIREWORK RINGS': for (let s = 0; s < 7; s++) { const z = (sp * 0.25 + s / 7) % 1, x = w * (0.2 + 0.6 * hs(s + Math.floor(sp * 0.25 + s / 7) * 5)), y = h * (0.25 + 0.4 * hs(s * 3 + Math.floor(sp * 0.25 + s / 7)));
          for (let k = 0; k < 48; k++) { const a = (k / 48) * TAU, rr = z * R * (0.6 + hs(k + s) * 0.4); c.fillStyle = col(s / 7 + t * 0.05, hue, 1 - z * 0.8); c.beginPath(); c.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr + z * z * 30, (2.5 + B[1] * 3) * (1 - z * 0.5), 0, TAU); c.fill(); } } return;
        case 'PETALS': { const n = Math.max(3, Math.round(v.symm)); for (let k = 0; k < n * 2; k++) { const a = (k / (n * 2)) * TAU + sp * 0.2, L = R * (0.6 + B[k % 7] * 0.6) * (k % 2 ? 0.6 : 1); c.fillStyle = col(k / (n * 2) + t * 0.04, hue, 0.35); c.beginPath();
          c.ellipse(cx + Math.cos(a) * L * 0.5, cy + Math.sin(a) * L * 0.5, L * 0.5, L * 0.16, a, 0, TAU); c.fill(); } return; }
        case 'SPIKES': { c.beginPath(); for (let k = 0; k <= 96; k++) { const a = (k / 96) * TAU + sp * 0.1, m = R * (0.45 + (k % 2 ? B[k % 7] * 0.7 : 0)); c.lineTo(cx + Math.cos(a) * m, cy + Math.sin(a) * m); } c.strokeStyle = col(t * 0.05, hue); c.stroke(); return; }
        case 'CHAINS': for (let k = 0; k < 40; k++) { const x = ((k / 40 + sp * 0.05) % 1) * w * 1.1 - w * 0.05, y = cy + Math.sin(k * 0.4 + sp * 1.5) * R * 0.5; c.strokeStyle = col(k / 40 + t * 0.04, hue); c.beginPath(); c.ellipse(x, y, 10 + B[1] * 10, 6, k % 2 ? 0 : Math.PI / 2, 0, TAU); c.stroke(); } return;
        case 'BOUNCE BALLS': for (let k = 0; k < 30; k++) { const x = ((hs(k) + sp * 0.05 * (hs(k + 1) - 0.5)) % 1 + 1) % 1 * w, y = h - Math.abs(Math.sin(sp * (1 + hs(k + 2)) + k)) * h * (0.4 + B[0] * 0.5) - 10;
          c.fillStyle = col(hs(k) + t * 0.04, hue); c.beginPath(); c.arc(x, y, 5 + hs(k + 4) * 10 * v.size, 0, TAU); c.fill(); } return;
        case 'HEARTBEAT': { c.strokeStyle = col(t * 0.05, hue); c.lineWidth = lw * 1.5; c.beginPath(); for (let x = 0; x <= w; x += 3) { const u = ((x / w) * 3 - sp * 0.5) % 1, ph = ((u % 1) + 1) % 1; let y = 0;
          if (ph > 0.4 && ph < 0.45) y = -1; else if (ph >= 0.45 && ph < 0.5) y = 0.6; else if (ph > 0.6 && ph < 0.7) y = -0.2 * Math.sin((ph - 0.6) * 31); c.lineTo(x, cy + y * R * (0.6 + B[0] * 0.6)); } c.stroke(); return; }
        case 'SINE STACK': for (let k = 0; k < 24; k++) { const y0 = h * 0.15 + (k / 24) * h * 0.75; c.strokeStyle = col(k / 24 + t * 0.03, hue, 0.8); c.beginPath();
          for (let x = 0; x <= w; x += 6) { const e = Math.exp(-Math.pow((x - w / 2) / (w * 0.15), 2)); c.lineTo(x, y0 - e * (nz(x * 0.02, k, sp) * 0.5 + 0.5) * R * 0.35 * (0.4 + B[k % 7] * 1.2)); } c.stroke(); } return;
        case 'LASER FAN': for (let k = 0; k < 18; k++) { const a = -Math.PI / 2 + Math.sin(sp * 0.8 + k * 0.35) * 1.1; c.strokeStyle = col(k / 18 + t * 0.05, hue, 0.4 + B[k % 7] * 0.6); c.beginPath(); c.moveTo(cx, h); c.lineTo(cx + Math.cos(a) * h * 1.4, h + Math.sin(a) * h * 1.4); c.stroke(); } return;
        case 'CONSTELLATION': { const P = []; for (let k = 0; k < 60; k++) P.push([(hs(k) * w + Math.sin(sp * 0.3 + k) * 20), (hs(k + 50) * h + Math.cos(sp * 0.25 + k) * 20)]); const lim = 90 + B[1] * 80;
          for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const dd = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (dd < lim) { c.strokeStyle = col(i / 60 + t * 0.03, hue, 1 - dd / lim); c.beginPath(); c.moveTo(P[i][0], P[i][1]); c.lineTo(P[j][0], P[j][1]); c.stroke(); } }
          for (const p of P) { c.fillStyle = col(0.2, hue); c.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); } return; }
        default: { const a = sp * 1.2; for (let k = 1; k <= 4; k++) { c.strokeStyle = col(0.3, hue, 0.3); c.beginPath(); c.arc(cx, cy, (R * k) / 4, 0, TAU); c.stroke(); }
          for (let k = 0; k < 24; k++) { c.strokeStyle = col(k / 24 + t * 0.04, hue, 1 - k / 24); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a - k * 0.03) * R, cy + Math.sin(a - k * 0.03) * R); c.stroke(); }
          for (let k = 0; k < 6; k++) { const pa = hs(k) * TAU, pr = hs(k + 7) * R, br = Math.max(0, 1 - (((a - pa) % TAU + TAU) % TAU) / 2); c.fillStyle = col(0.1, hue, br); c.beginPath(); c.arc(cx + Math.cos(pa) * pr, cy + Math.sin(pa) * pr, 3 + B[1] * 6, 0, TAU); c.fill(); } } } } };
  const specAt = (u) => { const x = clamp(u, 0, 1) * 6, i = Math.floor(x), f = x - i; return lerp(A.band[i] || 0, A.band[Math.min(6, i + 1)] || 0, f * f * (3 - 2 * f)); };

  function engine(c, l, v, t, hue) {
    const w = W, h = H, cx = w / 2 + v.x * w * 0.4, cy = h / 2 - v.y * h * 0.4, R = Math.min(w, h) * 0.5 * v.zoom, sp = t * v.speed, ob = l.obj;
    c.lineCap = 'round';
    if (XENG[l.eng]) { XENG[l.eng](c, { w, h, cx, cy, R, sp, v, t, hue, ob }); return; }
    if (l.eng === 'FRACTAL') {
      const fw = fr.width, fh = fr.height, img = cF.createImageData(fw, fh), d = img.data, s = fh / 2 / v.zoom, ra = (v.rot * Math.PI) / 180 + t * v.spin * 0.3, cr = Math.cos(ra), sr = Math.sin(ra);
      const it = 10 + Math.round(v.detail * 40), jr = 0.7885 * Math.cos(sp * 0.25 + v.warp * A.band[1] * 2), ji = 0.7885 * Math.sin(sp * 0.25);
      for (let j = 0, k = 0; j < fh; j++) for (let i = 0; i < fw; i++, k += 4) {
        const ux = (i - fw / 2 - v.x * fw * 0.4) / s, uy = (j - fh / 2 + v.y * fh * 0.4) / s, x0 = ux * cr - uy * sr, y0 = ux * sr + uy * cr; let q;
        if (ob === 'JULIA') { let zx = x0 * 0.8, zy = y0 * 0.8, n = 0; while (n < it && zx * zx + zy * zy < 4) { const xx = zx * zx - zy * zy + jr; zy = 2 * zx * zy + ji; zx = xx; n++; } q = n >= it ? -1 : n / it; }
        else if (ob === 'TUNNEL') { const r = Math.hypot(x0, y0) + 1e-3, a = Math.atan2(y0, x0), u = (0.4 + v.depth) / r + sp * 0.5, vv = (a * Math.round(v.symm)) / Math.PI;
          q = (0.5 + 0.5 * Math.sin(u * 6 + v.warp * Math.sin(vv * 3)) * Math.cos(vv * 3 + u * 2)) * Math.min(1, r * 1.5); }
        else { const f = 2 + v.detail * 4, r = Math.hypot(x0, y0); q = 0.5 + 0.125 * (Math.sin(x0 * f + sp) + Math.sin(y0 * f * 1.3 - sp * 1.1) + Math.sin((x0 + y0) * f * 0.7 + sp * 0.6 + v.turb * nz(x0, y0, sp)) + Math.sin(r * f * 2 - sp * 1.5)); }
        if (q < 0) { d[k] = d[k + 1] = d[k + 2] = 0; d[k + 3] = 255; continue; }
        const p = pal(q * 1.2 + t * 0.05, hue); d[k] = p[0] * q + 10; d[k + 1] = p[1] * q + 10; d[k + 2] = p[2] * q + 10; d[k + 3] = 255; }
      cF.putImageData(img, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(fr, 0, 0, w, h); return; }
    if (l.eng === 'PARTICLE') {
      if (ob === 'STARFIELD') { if (stars.length < 300) for (let i = stars.length; i < 300; i++) stars.push({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() });
        c.globalCompositeOperation = 'lighter';
        for (const s of stars) { const z0 = s.z; s.z -= 0.004 * (0.5 + v.speed * 2); if (s.z <= 0.02) { s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; s.z = 1; continue; }
          const k0 = R / z0 * 0.5, k1 = R / s.z * 0.5; c.strokeStyle = col(0.3 + s.z * 0.5, hue, 1 - s.z); c.lineWidth = (1 - s.z) * 2.5 * v.size + 0.3;
          c.beginPath(); c.moveTo(cx + s.x * k0, cy + s.y * k0); c.lineTo(cx + s.x * k1, cy + s.y * k1); c.stroke(); }
        return; }
      const emit = Math.round(2 + v.spread * 6 + v.burst * 60 + A.onset * 10);
      for (let i = 0; i < emit && parts.length < 900; i++) { const a = Math.random() * TAU, s = (0.5 + Math.random() * (1 + v.spread * 3)) * (1 + A.band[1] * 2) * 2;
        parts.push(ob === 'SWARM' ? { x: Math.random() * w, y: Math.random() * h, vx: 0, vy: 0, life: 1, q: Math.random() } : { x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, q: Math.random() }); }
      c.globalCompositeOperation = 'lighter';
      const tx = cx + Math.sin(sp * 0.9) * w * 0.3, ty = cy + Math.sin(sp * 1.3) * h * 0.3;
      parts = parts.filter((p) => { const f = v.turb * 0.6;
        if (ob === 'SWARM') { p.vx += (tx - p.x) * 0.0015 + nz(p.x * 0.01, p.y * 0.01, sp) * f; p.vy += (ty - p.y) * 0.0015 + nz(p.y * 0.01, p.x * 0.01, -sp) * f; p.vx *= 0.96; p.vy *= 0.96; p.life -= 0.004; }
        else { p.vx += nz(p.x * 0.01, p.y * 0.01, sp) * f; p.vy += nz(p.y * 0.01, p.x * 0.01, sp) * f; p.life -= 0.012; }
        p.x += p.vx * v.speed; p.y += p.vy * v.speed;
        if (p.life <= 0 || p.x < -20 || p.y < -20 || p.x > w + 20 || p.y > h + 20) return false;
        c.fillStyle = col(p.q * 0.5 + t * 0.02, hue, p.life); c.beginPath(); c.arc(p.x, p.y, (1 + p.q * 2.5) * v.size, 0, TAU); c.fill(); return true; });
      return; }
    if (l.eng === 'FLUID') {
      const n = 260 + Math.round(v.detail * 300); while (tracers.length < n) tracers.push({ x: Math.random() * w, y: Math.random() * h, q: Math.random(), a: 0 }); tracers.length = n;
      c.globalCompositeOperation = 'lighter'; c.lineWidth = (ob === 'SMOKE' ? 4 : 1.4) * v.size;
      for (const p of tracers) { let ang;
        if (ob === 'VORTEX') ang = Math.atan2(p.y - cy, p.x - cx) + Math.PI / 2 + 0.4 + v.warp * nz(p.x * 0.008, p.y * 0.008, sp * 0.3) * 2;
        else ang = (nz(p.x * 0.006 * (1 + v.warp * 2), p.y * 0.006 * (1 + v.warp * 2), sp * 0.3) + v.turb * nz(p.y * 0.02, p.x * 0.02, sp)) * Math.PI * 2 - (ob === 'SMOKE' ? Math.PI / 2 : 0);
        const s = (ob === 'SMOKE' ? 1.2 : 2.2) * v.speed * (1 + A.band[2] * 2), x0 = p.x, y0 = p.y; p.x += Math.cos(ang) * s; p.y += Math.sin(ang) * s;
        if (ob === 'SMOKE') p.y -= 0.6;
        if (p.x < 0 || p.y < 0 || p.x > w || p.y > h || Math.random() < 0.004) { p.x = ob === 'SMOKE' ? cx + (Math.random() - 0.5) * w * 0.3 : Math.random() * w; p.y = ob === 'SMOKE' ? h : Math.random() * h; continue; }
        c.strokeStyle = col(p.q * 0.4 + t * 0.03, hue, ob === 'SMOKE' ? 0.08 : 0.5); c.beginPath(); c.moveTo(x0, y0); c.lineTo(p.x, p.y); c.stroke(); }
      return; }
    if (l.eng === 'GEOMETRIC') {
      const ra = (v.rot * Math.PI) / 180, ay = t * v.spin + ra, ax = t * v.spin * 0.7, az = ra * 0.5, pr = (x, y, z) => { // rotate + project
        let X = x * Math.cos(ay) - z * Math.sin(ay), Z = x * Math.sin(ay) + z * Math.cos(ay), Y = y * Math.cos(ax) - Z * Math.sin(ax); Z = y * Math.sin(ax) + Z * Math.cos(ax);
        const X2 = X * Math.cos(az) - Y * Math.sin(az), Y2 = X * Math.sin(az) + Y * Math.cos(az), k = (1.6 + v.depth) / (2.6 + v.depth + Z); return [cx + X2 * R * k, cy + Y2 * R * k]; };
      c.globalCompositeOperation = 'lighter'; c.lineWidth = 1.6 * v.size;
      if (ob === 'TUNNEL') { const sides = 3 + Math.round(v.detail * 5), N = 22;
        for (let i = N; i >= 1; i--) { const z = ((i - (sp * 2) % 1) / N), k = 1 / (z * (2 - v.depth) + 0.05), rr = R * 0.25 * k * (1 + A.band[1] * 0.3), ox = Math.sin(z * 6 + sp) * v.warp * w * 0.15 * z, oy = Math.cos(z * 5 + sp) * v.warp * h * 0.15 * z;
          c.strokeStyle = col(z + t * 0.05, hue, clamp(1.2 - z, 0, 1)); c.beginPath();
          for (let s = 0; s <= sides; s++) { const a = (s / sides) * TAU + ra + t * v.spin * 0.3; c.lineTo(cx + ox + Math.cos(a) * rr, cy + oy + Math.sin(a) * rr); } c.stroke(); }
        return; }
      if (ob === 'CUBE') { const s = 0.55 * (1 + A.band[1] * 0.4), V = []; for (let i = 0; i < 8; i++) V.push(pr(i & 1 ? s : -s, i & 2 ? s : -s, i & 4 ? s : -s));
        c.strokeStyle = col(t * 0.05, hue); c.beginPath(); for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) { c.moveTo(...V[i]); c.lineTo(...V[i | b]); } c.stroke(); return; }
      if (ob === 'SPHERE') { const n = 6 + Math.round(v.detail * 10), r = 0.6 * (1 + A.band[1] * 0.3);
        for (let i = 1; i < n; i++) { const la = (i / n) * Math.PI - Math.PI / 2; c.strokeStyle = col(i / n + t * 0.05, hue, 0.8); c.beginPath(); for (let j = 0; j <= 32; j++) { const lo = (j / 32) * TAU; c.lineTo(...pr(r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), r * Math.cos(la) * Math.sin(lo))); } c.stroke(); }
        for (let j = 0; j < n; j++) { const lo = (j / n) * Math.PI; c.strokeStyle = col(0.5 + j / n, hue, 0.6); c.beginPath(); for (let i = 0; i <= 32; i++) { const la = (i / 32) * TAU; c.lineTo(...pr(r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), r * Math.cos(la) * Math.sin(lo))); } c.stroke(); }
        return; }
      // LANDSCAPE: a wireframe terrain flying towards the viewer, heights from noise and the spectrum
      const gx = 26, gz = 18, off = (sp * 1.5) % 1, ht = (i, j) => (nz(i * 0.35, (j - Math.floor(sp * 1.5)) * 0.35, 0) * 0.5 + specAt(i / gx) * 1.2) * (0.3 + v.warp);
      const P2 = (i, j) => { const z = (j - off) / gz, k = 1 / (z * 2 + 0.25), X = (i / gx - 0.5) * 2.4; return [cx + X * R * k, cy + h * 0.1 * k - ht(i, j) * R * 0.25 * k + h * 0.12]; };
      for (let j = gz; j >= 1; j--) { c.strokeStyle = col(j / gz + t * 0.03, hue, clamp(1.4 - j / gz, 0, 1)); c.beginPath(); for (let i = 0; i <= gx; i++) c.lineTo(...P2(i, j)); c.stroke(); }
      for (let i = 0; i <= gx; i += 2) { c.strokeStyle = col(0.6, hue, 0.35); c.beginPath(); for (let j = 1; j <= gz; j++) c.lineTo(...P2(i, j)); c.stroke(); }
      return; }
    if (l.eng === 'WAVEFORM') {
      c.globalCompositeOperation = 'lighter'; c.lineWidth = 2.2 * v.size; const ra = (v.rot * Math.PI) / 180 + t * v.spin;
      if (ob === 'RING' || ob === 'SPECTRUM') { const N = ob === 'RING' ? 180 : 72, r0 = R * 0.45;
        if (ob === 'RING') { c.strokeStyle = col(t * 0.05 + 0.2, hue); c.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N, a = u * TAU + ra, m = specAt(Math.abs(u * 2 - 1));
          const rr = r0 * (1 + 0.5 * m + 0.06 * v.warp * Math.sin(a * Math.round(v.symm) * 2 + sp * 3)); c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } c.stroke(); }
        else for (let i = 0; i < N; i++) { const u = i / N, a = u * TAU + ra, m = specAt(Math.abs(u * 2 - 1)), r1 = r0 * (1 + m * 0.9);
          c.strokeStyle = col(u + t * 0.05, hue); c.beginPath(); c.moveTo(cx + Math.cos(a) * r0 * 0.9, cy + Math.sin(a) * r0 * 0.9); c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.stroke(); }
        return; }
      if (ob === 'BARS') { const N = 40, bw = w / N; for (let i = 0; i < N; i++) { const m = specAt(Math.abs(i / (N - 1) * 2 - 1) * 0.999), bh = Math.min(h * 0.7, m * h * 0.6 * v.size);
        c.fillStyle = col(i / N + t * 0.03, hue, 0.75); c.fillRect(i * bw + 2, h - bh, bw - 4, bh); } return; }
      const amp = R * (0.3 + A.rms * 0.6), ph = sp * 0.7, ka = 2 + Math.round(v.detail * 4), kb = ka + 1; c.strokeStyle = col(t * 0.04 + 0.5, hue); c.beginPath();
      for (let i = 0; i <= 400; i++) { const u = (i / 400) * TAU; c.lineTo(cx + Math.sin(ka * u + ph) * amp * (1 + A.band[2] * 0.4), cy + Math.sin(kb * u) * amp * (1 + A.band[4] * 0.4)); } c.stroke(); return; }
    if (l.eng === 'CAMERA') { // live camera, fitted to cover the screen, with audio-reactive effects (DETAIL, WARP, BASS)
      const vd = cam.video;
      if (!vd || vd.readyState < 2 || !vd.videoWidth) { c.fillStyle = 'rgba(255,180,58,.55)'; c.font = '800 ' + Math.round(h / 14) + 'px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.fillText(cam.err ? 'CAMERA: ' + cam.err : 'CAMERA OFF · VISUALS ▸ CAMERA ON', w / 2, h / 2); c.textAlign = 'start'; return; }
      const k = Math.max(w / vd.videoWidth, h / vd.videoHeight) * v.zoom * (1 + A.band[1] * 0.08), dw = vd.videoWidth * k, dh = vd.videoHeight * k, ra = (v.rot * Math.PI) / 180;
      cCm.setTransform(1, 0, 0, 1, 0, 0); cCm.globalCompositeOperation = 'source-over'; cCm.globalAlpha = 1; cCm.clearRect(0, 0, w, h);
      cCm.translate(cx, cy); cCm.rotate(ra); if (ob === 'MIRROR') cCm.scale(-1, 1); cCm.drawImage(vd, -dw / 2, -dh / 2, dw, dh); cCm.setTransform(1, 0, 0, 1, 0, 0);
      if (ob === 'DIRECT' || ob === 'MIRROR') { c.drawImage(cm, 0, 0); return; }
      if (ob === 'INVERT') { c.filter = 'invert(1) hue-rotate(' + Math.round(hue) + 'deg)'; c.drawImage(cm, 0, 0); c.filter = 'none'; return; }
      if (ob === 'RGB SPLIT') { const d = (3 + v.warp * 24 + A.band[1] * 30) * (w / 640);
        for (const [cl, dx] of [['#FF0000', -d], ['#00FF00', 0], ['#0000FF', d]]) { cCh.globalCompositeOperation = 'source-over'; cCh.clearRect(0, 0, w, h); cCh.drawImage(cm, dx, 0);
          cCh.globalCompositeOperation = 'multiply'; cCh.fillStyle = cl; cCh.fillRect(0, 0, w, h); cCh.globalCompositeOperation = 'destination-in'; cCh.drawImage(cm, dx, 0);
          c.globalCompositeOperation = 'lighter'; c.drawImage(chn, 0, 0); }
        c.globalCompositeOperation = 'source-over'; return; }
      if (ob === 'PIXELATE') { const n = Math.max(8, Math.round(w / (4 + v.detail * 28 + A.band[1] * 14))), m = Math.max(4, Math.round(n * h / w));
        lo.width = n; lo.height = m; cLo.drawImage(cm, 0, 0, n, m); c.imageSmoothingEnabled = false; c.drawImage(lo, 0, 0, w, h); c.imageSmoothingEnabled = true; return; }
      const lw = 192, lh = Math.round(192 * h / w); lo.width = lw; lo.height = lh; cLo.drawImage(cm, 0, 0, lw, lh);
      const img = cLo.getImageData(0, 0, lw, lh), d = img.data, Lm = new Float32Array(lw * lh);
      for (let i = 0, j = 0; j < Lm.length; i += 4, j++) Lm[j] = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
      const thr = 0.25 + 0.5 * (1 - v.detail) - A.band[1] * 0.15, lv = 2 + Math.round(v.detail * 6);
      for (let y = 0, i = 0, j = 0; y < lh; y++) for (let x = 0; x < lw; x++, i += 4, j++) {
        let q;
        if (ob === 'THRESHOLD') { if (Lm[j] < thr) { d[i + 3] = 0; continue; } q = Lm[j]; }
        else if (ob === 'POSTERIZE') { for (let ch = 0; ch < 3; ch++) d[i + ch] = Math.round((d[i + ch] / 255) * (lv - 1)) / (lv - 1) * 255; const p = pal(Math.round(Lm[j] * lv) / lv, hue); d[i] = (d[i] + p[0]) / 2; d[i + 1] = (d[i + 1] + p[1]) / 2; d[i + 2] = (d[i + 2] + p[2]) / 2; continue; }
        else { const e = x > 0 && y > 0 && x < lw - 1 && y < lh - 1 ? Math.abs(Lm[j + 1] - Lm[j - 1]) + Math.abs(Lm[j + lw] - Lm[j - lw]) : 0; q = clamp(e * (3 + A.band[1] * 6), 0, 1); if (q < 0.08) { d[i + 3] = 0; continue; } }
        const p = pal(q + t * 0.05, hue); d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = 255 * (ob === 'EDGES' ? q : 1); }
      cLo.putImageData(img, 0, 0); c.drawImage(lo, 0, 0, w, h); return; }
    if (l.eng === 'KALEIDO') { // mirrors what has been drawn so far
      c.globalCompositeOperation = 'source-over';
      if (ob === 'MIRROR H') { c.save(); c.translate(w, 0); c.scale(-1, 1); c.drawImage(acc, 0, 0, w / 2, h, 0, 0, w / 2, h); c.restore(); c.drawImage(acc, 0, 0, w / 2, h, 0, 0, w / 2, h); return; }
      if (ob === 'MIRROR V') { c.save(); c.translate(0, h); c.scale(1, -1); c.drawImage(acc, 0, 0, w, h / 2, 0, 0, w, h / 2); c.restore(); c.drawImage(acc, 0, 0, w, h / 2, 0, 0, w, h / 2); return; }
      const n = Math.max(2, Math.round(v.symm)) * 2, wa = TAU / n, ra = (v.rot * Math.PI) / 180 + t * v.spin * 0.2;
      for (let i = 0; i < n; i++) { c.save(); c.translate(cx, cy); c.rotate(i * wa + ra); if (i & 1) c.scale(1, -1); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, Math.hypot(w, h), -wa / 2 - 0.01, wa / 2 + 0.01); c.closePath(); c.clip();
        c.drawImage(acc, -cx, -cy); c.restore(); }
    }
  }
  let frame = 0, last = 0, t0 = performance.now(), fpsN = 0, fpsT = 0, fps = 0;
  function render(v, t, layersList, sc) {
    // feedback: the scene's last frame, zoomed / turned a little, fades by ECHO (a little extra so additive layers can't build up to white)
    const cT = sc.cTmp; cT.setTransform(1, 0, 0, 1, 0, 0); cT.globalCompositeOperation = 'source-over'; cT.globalAlpha = 1; cT.clearRect(0, 0, W, H);
    cT.globalAlpha = v.echo * 0.94; cT.translate(W / 2, H / 2); cT.rotate(v.spin * 0.01); cT.scale(v.fzoom, v.fzoom);
    if (v.warp > 0.01) cT.transform(1, Math.sin(t) * v.warp * 0.01, Math.cos(t) * v.warp * 0.01, 1, 0, 0);
    cT.drawImage(sc.acc, -W / 2, -H / 2); cT.setTransform(1, 0, 0, 1, 0, 0); cT.globalAlpha = 1;
    [sc.acc, sc.tmp] = [sc.tmp, sc.acc]; [sc.cAcc, sc.cTmp] = [sc.cTmp, sc.cAcc];
    acc = sc.acc; parts = sc.parts; tracers = sc.tracers; stars = sc.stars;
    for (const [l, op0] of layersList) { const op = op0; if (!l.on || op <= 0.001) continue;
      cL.setTransform(1, 0, 0, 1, 0, 0); cL.globalCompositeOperation = 'source-over'; cL.globalAlpha = 1; cL.filter = 'none'; cL.clearRect(0, 0, W, H);
      engine(cL, l, v, t, famHue(v.hue + (l.hue || 0)));
      // kaleido replaces what it mirrors; every other layer uses its blend mode
      sc.cAcc.globalAlpha = op; sc.cAcc.globalCompositeOperation = l.eng === 'KALEIDO' ? 'source-over' : BLENDS[l.blend] || 'source-over';
      sc.cAcc.drawImage(lay, 0, 0); sc.cAcc.globalAlpha = 1; sc.cAcc.globalCompositeOperation = 'source-over'; }
    if (cam.video) { const l = { on: true, eng: 'CAMERA', obj: S.cam.fx, blend: S.cam.blend };
      cL.setTransform(1, 0, 0, 1, 0, 0); cL.globalCompositeOperation = 'source-over'; cL.globalAlpha = 1; cL.clearRect(0, 0, W, H); engine(cL, l, v, t, famHue(v.hue));
      sc.cAcc.globalAlpha = S.cam.mix; sc.cAcc.globalCompositeOperation = BLENDS[S.cam.blend] || 'screen'; sc.cAcc.drawImage(lay, 0, 0); sc.cAcc.globalAlpha = 1; sc.cAcc.globalCompositeOperation = 'source-over'; }
    sc.parts = parts;
  }
  // list = [[scene, alpha, values], ...]: scenes are added on top of each other, so alphas that sum to 1 cross-fade
  // transitions from the RHYTHM pad: 'mask' = the new look is revealed through a growing shape, 'xf' = it moves in
  const TRX = { 'WIPE ▸': 'mask', 'WIPE ▾': 'mask', IRIS: 'mask', SLICES: 'mask', GLITCH: 'mask', 'ZOOM IN': 'xf', SPIN: 'xf' };
  const MASK = {
    'WIPE ▸': (p, x, y, w, h, k) => p.rect(x, y, w * k, h), 'WIPE ▾': (p, x, y, w, h, k) => p.rect(x, y, w, h * k),
    IRIS: (p, x, y, w, h, k) => { const r = Math.max(0.5, k * Math.hypot(w, h) / 2); p.moveTo(x + w / 2 + r, y + h / 2); p.arc(x + w / 2, y + h / 2, r, 0, TAU); },
    SLICES: (p, x, y, w, h, k) => { for (let i = 0; i < 8; i++) { const sw = (w / 8) * k; p.rect(x + i * w / 8 + (w / 8 - sw) / 2, y, sw, h); } },
    GLITCH: (p, x, y, w, h, k, seed) => { for (let i = 0; i < 14; i++) if (hsh(seed + i) < k * 1.02) p.rect(x, y + i * h / 14, w, h / 14 + 0.5); } };
  function present(canvas, list, cover, R) {
    if (!canvas) return; const r = canvas.getBoundingClientRect(); if (r.width < 4) return;
    const cw = Math.min(1920, Math.round(r.width * Math.min(2, window.devicePixelRatio || 1))), ch = Math.round(cw * r.height / r.width);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    const c = canvas.getContext('2d'); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.filter = 'none'; c.fillStyle = '#000'; c.fillRect(0, 0, cw, ch);
    const k = (cover ? Math.max : Math.min)(cw / W, ch / H), dw = W * k, dh = H * k, ox = (cw - dw) / 2, oy = (ch - dh) / 2;
    R = R || {}; c.save(); if (R.flip) { c.translate(cw, 0); c.scale(-1, 1); } if (R.shx || R.shy) c.translate((R.shx || 0) * cw, (R.shy || 0) * ch);
    const hue = R.hue ? ' hue-rotate(' + R.hue + 'deg)' : '';
    for (const [sc, a, v, m] of list) { if (a <= 0.002) continue;
      c.save();
      if (m && TRX[m.mode] === 'mask') { const p = new Path2D(); if (m.role === 'old') p.rect(0, 0, cw, ch); MASK[m.mode](p, ox, oy, dw, dh, m.k, m.seed); c.clip(p, 'evenodd'); }
      else if (m && m.role === 'new' && TRX[m.mode] === 'xf') { const s = m.mode === 'SPIN' ? 0.4 + 0.6 * m.k : 0.15 + 0.85 * m.k; c.translate(cw / 2, ch / 2); if (m.mode === 'SPIN') c.rotate((1 - m.k) * Math.PI); c.scale(s, s); c.translate(-cw / 2, -ch / 2); }
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = a;
      c.filter = 'saturate(' + v.sat.toFixed(2) + ') brightness(' + v.bright.toFixed(2) + ') contrast(' + v.contrast.toFixed(2) + ')' + hue + (v.blur > 0.05 ? ' blur(' + (v.blur * k).toFixed(1) + 'px)' : '');
      c.drawImage(sc.acc, ox, oy, dw, dh);
      if (v.glow > 0.02) { c.filter = 'blur(' + (6 * k).toFixed(1) + 'px) brightness(' + (1 + v.glow).toFixed(2) + ')' + hue; c.globalAlpha = a * v.glow; c.drawImage(sc.acc, ox, oy, dw, dh); }
      c.filter = 'none'; if (v.flash > 0.01) { c.globalAlpha = 1; c.fillStyle = 'rgba(255,255,255,' + (v.flash * 0.55 * a).toFixed(3) + ')'; c.fillRect(ox, oy, dw, dh); }
      c.restore(); }
    c.restore(); c.filter = 'none'; c.globalAlpha = 1;
    if (R.rgb > 0.001) { const d = R.rgb * cw; c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.6; c.filter = 'hue-rotate(120deg)'; c.drawImage(canvas, d, 0); c.filter = 'hue-rotate(240deg)'; c.drawImage(canvas, -d, d * 0.3); c.filter = 'none'; c.globalAlpha = 1; }
    if (R.strobe > 0) { c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(255,255,255,' + (0.9 * R.strobe).toFixed(3) + ')'; c.fillRect(0, 0, cw, ch); }
    if (R.inv) { c.globalCompositeOperation = 'difference'; c.fillStyle = '#fff'; c.fillRect(0, 0, cw, ch); }
    if (R.black > 0) { c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(0,0,0,' + R.black + ')'; c.fillRect(0, 0, cw, ch); }
    c.globalCompositeOperation = 'source-over';
  }

  // ---- changing visuals: FADE = the new visual fades in (FADE IN) while the old one keeps running and fades out (FADE OUT);
  // MORPH = one visual whose settings glide to the new ones; ZOOM = fade with a zoom push; CUT = at once
  const numBlend = (a, b, k) => { const o = {}; for (const d of DEST) o[d[0]] = lerp(a[d[0]], b[d[0]], k); return o; };
  const smooth = (k) => k * k * (3 - 2 * k);
  function loadPreset(p, how, auto, dur) {
    let mode = how || 'CUT'; if (mode === 'RANDOM') mode = pick(['FADE', 'MORPH', 'ZOOM']); if (mode === 'CROSSFADE') mode = 'FADE';
    const fin = dur != null ? dur : S.tl.fin, fout = dur != null ? dur : S.tl.fout, now = performance.now() / 1000;
    if (tr) recycle(tr.sc);
    if (mode === 'CUT' || (fin < 0.02 && fout < 0.02)) tr = null;
    else if (mode === 'MORPH') tr = { mode, from: clone(S.cur), t0: now, fin: Math.max(0.05, fin) };
    else { tr = { mode, from: S.cur, sc: scA, t0: now, fin, fout, seed: Math.random() * 1000 }; scA = getScene(); }
    S.cur = clone(p); if (!tr || !tr.sc) scA.ms = []; modState = scA.ms;
    if (auto) { ui.dirty = true; save(); } else { save(); ui.refresh && ui.refresh(); }
  }
  // engine / object switch on a layer: the changed look fades in over CROSSFADE TIME (MORPH can't glide shapes, so it fades)
  function swapLook(i, eng, obj, host, mode) { const p = clone(S.cur); p.layers[i].eng = eng; p.layers[i].obj = obj; p.name = S.cur.name;
    loadPreset(p, S.tl.mode === 'MORPH' || S.tl.mode === 'RANDOM' ? 'FADE' : S.tl.mode); if (host.__mode !== 'full') ui.build(host, mode); }
  const playlist = () => (BANK_ALL[S.bank] || LIBRARY).concat(S.user);
  // tempo-synced changes: locked to the DAW's beat position while it plays, else to its tempo, the detected BPM or 120
  const DIVS = { '1/32T': 1 / 12, '1/32': 1 / 8, '1/16T': 1 / 6, '1/16': 1 / 4, '1/8T': 1 / 3, '1/8': 1 / 2, '1/4T': 2 / 3, '1/4': 1, '1/2': 2, '1 BAR': 4, '2 BARS': 8, '4 BARS': 16, '8 BARS': 32, '16 BARS': 64 };
  const beatPos = (t) => { const h = A.host; if (h && h.playing && h.bpm > 0) return h.ppq + ((performance.now() - h.at) / 1000) * h.bpm / 60;
    return (t * ((h && h.bpm) || A.bpm || 120)) / 60; };
  let lastStep = null;
  function autoStep(t) {
    if (!S.tl.auto || (S.rh.tr && S.rh.tr.rate >= 0)) { lastStep = null; return; }
    const step = Math.floor(beatPos(t) / (DIVS[S.tl.every] || 16) + 1e-6);
    if (lastStep === null || step < lastStep) { lastStep = step; return; } if (step === lastStep) return; lastStep = step;
    if (Math.random() > S.tl.prob) return;
    loadPreset(nextLook(), S.tl.mode, true);
  }
  function nextLook() { const list = playlist(), i = list.findIndex((p) => p.name === S.cur.name);
    return S.tl.order === 'GENERATE' ? generate() : list[S.tl.order === 'RANDOM' ? Math.floor(Math.random() * list.length) : (i + 1) % list.length]; }
  // 7-band analysis: own dice (follow RANDOM) + lock (never randomized)
  const rr = (a, b) => a + Math.random() * (b - a);
  function rollAnalysis(force) { if (S.anLock || !(S.anDice || force)) return false;
    S.bands.forEach((b, i) => { b.sens = +rr(0.3, 0.85).toFixed(2); b.smooth = +rr(0.1, 0.6).toFixed(2); b.thr = +rr(0, 0.2).toFixed(2); b.atk = Math.round(rr(1, 40));
      b.rel = Math.round(i < 2 ? rr(150, 600) : rr(60, 400)); b.gain = +rr(-6, 6).toFixed(1); });
    save(); ui.refresh(); return true; }
  // ---- RHYTHM: effects fired on the beat (rows) at a note value (columns), plus one transition row that changes the
  // look on its beat. Locked to the DAW grid like the AUTO changes; RHYTHM SCALE turns every column into triplets,
  // dotted notes or swung pairs.
  const RH_FX = ['STROBE', 'ZOOM PUMP', 'SHAKE', 'RGB SPLIT', 'MIRROR FLIP', 'HUE JUMP', 'BLACKOUT', 'INVERT'];
  const RH_TR = ['FADE', 'WIPE ▸', 'WIPE ▾', 'IRIS', 'ZOOM IN', 'SPIN', 'SLICES', 'GLITCH'];
  const RH_RATES = ['1/32', '1/16', '1/8', '1/4', '1/2', '1 BAR', '2 BARS', '4 BARS'], RH_BEATS = [1 / 8, 1 / 4, 1 / 2, 1, 2, 4, 8, 16];
  const RH_SCALES = ['STRAIGHT', 'TRIPLET', 'DOTTED', 'SWING'];
  const rhLen = (ri) => RH_BEATS[ri] * (S.rh.scale === 'TRIPLET' ? 2 / 3 : S.rh.scale === 'DOTTED' ? 1.5 : 1);
  // hit number n and the time since that hit in steps (ph); SWING delays every second hit
  function rhPhase(bp, ri) { const L = rhLen(ri);
    if (S.rh.scale === 'SWING') { const P = 2 * L, u = bp / P, n = Math.floor(u), f = u - n, sw = 0.62; return f < sw ? { n: 2 * n, ph: 2 * f } : { n: 2 * n + 1, ph: 2 * (f - sw) }; }
    const u = bp / L, n = Math.floor(u); return { n, ph: u - n }; }
  const hsh = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  let rhLast = null; const rhEnv = {};
  function rhythm(t, v) {
    const R = { strobe: 0, shx: 0, shy: 0, rgb: 0, flip: false, hue: 0, black: 0, inv: false }, bp = beatPos(t);
    for (const fx of RH_FX) { const ri = S.rh.fx[fx]; if (ri == null || ri < 0) { rhEnv[fx] = 0; continue; }
      const { n, ph } = rhPhase(bp, ri), e = Math.exp(-ph * 5); rhEnv[fx] = e;
      if (fx === 'STROBE') R.strobe = e > 0.25 ? e : 0;
      else if (fx === 'ZOOM PUMP') v.zoom = clamp(v.zoom * (1 + 0.3 * e), 0.5, 2);
      else if (fx === 'SHAKE') { R.shx = (hsh(n) - 0.5) * 0.08 * e; R.shy = (hsh(n + 7) - 0.5) * 0.08 * e; }
      else if (fx === 'RGB SPLIT') R.rgb = 0.025 * e;
      else if (fx === 'MIRROR FLIP') R.flip = n % 2 === 1;
      else if (fx === 'HUE JUMP') R.hue = Math.round(hsh(n) * 6) * 60;
      else if (fx === 'BLACKOUT') R.black = ph > 0.5 ? 0.92 : 0;
      else if (fx === 'INVERT') R.inv = n % 2 === 1; }
    const T = S.rh.tr;
    if (T && T.rate >= 0) { const { n } = rhPhase(bp, T.rate); rhEnv.TR = Math.exp(-rhPhase(bp, T.rate).ph * 5);
      if (rhLast === null || n < rhLast) rhLast = n;
      else if (n !== rhLast) { rhLast = n; const bpm = (A.host && A.host.bpm > 0 ? A.host.bpm : A.bpm) || 120, stepSec = rhLen(T.rate) * 60 / bpm;
        if (!OUT) loadPreset(nextLook(), T.kind, true, clamp(Math.max(S.tl.fin, 0.08), 0.08, stepSec * 0.9)); } }
    else { rhLast = null; rhEnv.TR = 0; }
    return R; }
  function rollRhythm(force) { if (S.rh.lock || !(S.rh.dice || force)) return false;
    const fx = {}, pool = RH_FX.slice(); for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) { const f = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      fx[f] = ['STROBE', 'BLACKOUT', 'INVERT', 'MIRROR FLIP'].includes(f) ? pick([3, 4, 5]) : pick([1, 2, 3, 3, 4, 5]); }
    S.rh.fx = fx; S.rh.tr = Math.random() < 0.75 ? { kind: pick(RH_TR), rate: pick([5, 6, 7]) } : null; S.rh.scale = pick(['STRAIGHT', 'STRAIGHT', 'TRIPLET', 'DOTTED', 'SWING']);
    save(); const h = document.querySelector('tf-vis'); if (h && h.__mode) ui.build(h, h.__mode); return true; }
  const randomNow = () => { rollAnalysis(); rollRhythm(); loadPreset(generate(), S.tl.mode === 'CUT' ? 'CUT' : S.tl.mode); };
  // ---- preset generator / mutation / A-B morph
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function generate() {
    const base = base0(); for (const d of DEST) if (!['flash', 'burst', 'x', 'y'].includes(d[0])) base[d[0]] = lerp(d[2], d[3], 0.25 + Math.random() * 0.5);
    base.zoom = 1; base.rot = 0; base.echo = 0.5 + Math.random() * 0.35; base.fzoom = 0.99 + Math.random() * 0.05; base.bright = 1; base.contrast = 1 + Math.random() * 0.3; base.blur = 0;
    const nL = 1 + Math.floor(Math.random() * 3), layers = []; for (let i = 0; i < nL; i++) { const e = i === 0 ? pick(['FRACTAL', 'GEOMETRIC', 'FLUID', 'WAVEFORM', 'FIELD', 'FIELD', 'TILES', 'ATTRACTOR', 'SPIRO', 'SHAPES']) : pick(ENGS.filter((x) => x !== 'CAMERA')); layers.push(L(e, pick(ENG[e]), i === 0 ? 1 : 0.5 + Math.random() * 0.5, i === 0 ? 'ALPHA' : pick(['ADD', 'SCREEN', 'ADD', 'DIFF']), Math.round(Math.random() * 360))); }
    const pairs = [['BASS', 'zoom'], ['BEAT', 'flash'], ['ONSET', 'burst'], ['MID', 'spin'], ['BRILL', 'glow'], ['RMS', 'size'], ['WIDTH', 'spread'], ['CENTROID', 'hue'], ['SUB', 'warp'], ['LOUD', 'speed']];
    const mods = []; for (let i = 0, n = 3 + Math.floor(Math.random() * 3); i < n; i++) { const pr = pick(pairs); mods.push(M(pr[0], pr[1], +(0.2 + Math.random() * 0.6).toFixed(2), { curve: pick(CURVES), rel: 80 + Math.round(Math.random() * 500) })); }
    return { name: 'GEN ' + Math.floor(Math.random() * 9000 + 1000), base, layers, mods, eq: '' };
  }
  function mutate(p, amt) { const q = clone(p); for (const d of DEST) if (!['flash', 'burst'].includes(d[0])) q.base[d[0]] = clamp(q.base[d[0]] + (Math.random() - 0.5) * amt * (d[3] - d[2]) * 0.5, d[2], d[3]);
    for (const m of q.mods) m.amt = +clamp(m.amt + (Math.random() - 0.5) * amt, -1, 1).toFixed(2); for (const l of q.layers) l.hue = Math.round((l.hue + (Math.random() - 0.5) * amt * 180 + 360) % 360);
    q.name = p.name.replace(/ \*+$/, '') + ' *'; return q; }
  let AB = { a: null, b: null, k: 0 };

  // ---- camera input (WebView permission prompt on first use)
  const cam = { video: null, stream: null, err: '', devs: [] };
  const camHint = (e) => /NotAllowed|Permission|Security/i.test(e) ? 'blocked: Windows Settings > Privacy > Camera must allow desktop apps, or the camera permission was set to Block'
    : /NotReadable|TrackStart|in use/i.test(e) ? 'the camera is in use by another app' : /NotFound|Overconstrained|DevicesNotFound/i.test(e) ? 'no camera found' : 'press CAMERA ON to try again';
  function camStop() { if (cam.stream) cam.stream.getTracks().forEach((k) => k.stop()); cam.stream = null; cam.video = null; }
  async function camStart() {
    cam.err = '';
    try { if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('not available in this window');
      camStop(); const id = S.cam.dev, size = { width: { ideal: 1280 }, height: { ideal: 720 } };
      cam.stream = await navigator.mediaDevices.getUserMedia({ video: id ? { deviceId: { exact: id }, ...size } : size, audio: false });
      const vd = document.createElement('video'); vd.muted = true; vd.playsInline = true; vd.srcObject = cam.stream; await vd.play(); cam.video = vd;
      cam.devs = (await navigator.mediaDevices.enumerateDevices()).filter((x) => x.kind === 'videoinput');
    } catch (e) { camStop(); cam.err = ((e && e.name) || 'error') + (e && e.message ? ': ' + e.message : ''); }
    save(); ui.refresh(); }
  // ---- main loop
  let playing = true, fsEl = null, lastRefresh = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const comp = window.__dc; if (!comp) return;
    const host = document.querySelector('tf-vis'), off = !!((comp.state.winOff || {}).VISUAL), mode = host ? host.getAttribute('data-mode') : '';
    if (host && host.__mode !== mode) ui.build(host, mode);
    if (window.__tfAnimStop || comp.state.animStop) return;   // master STOP: no drawing at all
    if (!host && !fsEl) return;
    if (S.out.fps === 30 && now - last < 30) return;
    const dt = clamp((now - (last || now)) / 1000, 0, 0.1); last = now; const t = (now - t0) / 1000;
    fpsN++; if (now - fpsT > 1000) { fps = fpsN; fpsN = 0; fpsT = now; }
    analyse(t, dt, comp);
    if (ui.dirty && !ui.dragging && now - lastRefresh > 1500) { ui.dirty = false; lastRefresh = now; save(); ui.refresh(); }
    if (!off && playing) {
      size(); if (!OUT) autoStep(t);
      const tn = performance.now() / 1000, cur = S.cur, list = [];
      let layersList = cur.layers.map((l) => [l, l.op]), base = cur.base;
      if (AB.a && AB.b && AB.k > 0) { base = numBlend(AB.a.base, AB.b.base, AB.k); layersList = AB.a.layers.map((l) => [l, l.op * (1 - AB.k)]).concat(AB.b.layers.map((l) => [l, l.op * AB.k])); }
      if (tr && tr.mode === 'MORPH') { const k = clamp((tn - tr.t0) / tr.fin, 0, 1), kk = smooth(k);
        if (k >= 1) tr = null; else { base = numBlend(tr.from.base, base, kk); layersList = tr.from.layers.map((l) => [l, l.op * (1 - kk)]).concat(layersList.map(([l, o]) => [l, o * kk])); } }
      PW = 0.06 + 0.94 * S.pad.hy; let v = modulate(base, cur.mods, t, dt, scA.ms); v = atmo(runEq(v, t, frame)); ui.v = v;
      const RX = rhythm(t, v = { ...v }); let aNew = 1, mNew = null;
      if (tr && tr.sc) { const e = tn - tr.t0, ki = tr.fin > 0.02 ? clamp(e / tr.fin, 0, 1) : 1, ko = tr.fout > 0.02 ? clamp(e / tr.fout, 0, 1) : 1;
        if (ki >= 1 && ko >= 1) { recycle(tr.sc); tr = null; }
        else { const vo = atmo(modulate(tr.from.base, tr.from.mods, t, dt, tr.sc.ms)); render(vo, t, tr.from.layers.map((l) => [l, l.op]), tr.sc);
          const mk = TRX[tr.mode], k = smooth(ki); list.push([tr.sc, mk === 'mask' ? 1 : 1 - smooth(ko), vo, mk ? { mode: tr.mode, k, role: 'old', seed: tr.seed } : null]);
          aNew = mk === 'mask' ? 1 : k; mNew = mk ? { mode: tr.mode, k, role: 'new', seed: tr.seed } : null; ui.fade = [ki, ko]; if (tr.mode === 'ZOOM') v = { ...v, zoom: clamp(v.zoom * (1 + (1 - aNew) * 0.8), 0.5, 2) }; } }
      render(v, t, layersList, scA); list.push([scA, aNew, v, mNew]); frame++;
      if (host && host.shadowRoot) present(host.shadowRoot.querySelector('canvas.scr'), list, ui.mode !== 'full', RX);
      if (fsEl) present(fsEl.querySelector('canvas'), list, true, RX);
    }
    if (host && host.shadowRoot) ui.live(host.shadowRoot, off);
  }

  // ---- device UI (shadow DOM)
  const CSS = `:host{display:block;width:100%;font-family:'Barlow Condensed',sans-serif;color:#1C1B19}
  *{box-sizing:border-box}.row{display:flex;gap:10px;align-items:stretch}.col{display:flex;flex-direction:column;gap:6px}
  .scrw{position:relative;background:#000;border:2px solid #000;border-radius:6px;overflow:hidden}.scrw canvas{display:block;width:100%;height:100%}
  .hud{position:absolute;left:8px;top:5px;max-width:calc(100% - 250px);color:#7CFF6B;font-size:12px;font-weight:800;letter-spacing:.08em;pointer-events:none;text-shadow:0 0 3px #000}
  .camerr{position:absolute;left:8px;right:8px;bottom:6px;display:none;color:#fff;background:rgba(216,38,28,.9);font-size:13px;font-weight:800;letter-spacing:.04em;padding:4px 8px;border-radius:3px;pointer-events:none}
  .hudr{position:absolute;right:8px;top:5px;color:#FFB43A;font-size:12px;font-weight:800;letter-spacing:.08em;pointer-events:none;text-shadow:0 0 3px #000}
  button{font-family:inherit;cursor:pointer;background:#1C1B19;border:2px solid #000;border-radius:3px;padding:2px}
  button>span{display:flex;align-items:center;justify-content:center;min-height:22px;padding:0 7px;border-radius:2px;font-weight:800;font-size:12.5px;letter-spacing:.05em;background:#2E2A20;color:#9A937F;box-shadow:inset 0 1px 3px rgba(0,0,0,.7);white-space:nowrap}
  .xfb{display:flex;align-items:center;gap:4px;padding:2px 5px;border:2px solid #1C1B19;border-radius:4px;background:#1C1B19}
  .xfl{font-weight:900;font-size:11.5px;letter-spacing:.08em;line-height:1.05;color:#F2B200;text-align:right;white-space:nowrap;margin-right:2px}
  .xfv{flex:none;min-width:78px;height:24px;display:flex;align-items:center;justify-content:center;padding:0 6px;background:#0B140B;border:1px solid #000;border-radius:2px;font-weight:800;font-size:14px;letter-spacing:.05em;color:#7CFF6B;white-space:nowrap}
  .pnm{flex:1;min-width:0;height:24px;display:flex;align-items:center;justify-content:center;padding:0 4px;background:#0B140B;border:1px solid #000;border-radius:2px;font-weight:800;font-size:12px;color:#7CFF6B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .rhg{padding:4px 6px;flex:1 1 420px}.rhr{display:flex;align-items:center;gap:3px;margin:2px 0}.rhl{width:86px;flex:none;font-size:11.5px;font-weight:800;letter-spacing:.05em;text-align:right;padding-right:5px}
  .rhl.fx{color:#FFB43A}.rhl.tr{color:#7CFF6B}.rhh{width:42px;flex:1 1 42px;font-size:10px;font-weight:800;text-align:center;color:#F2B200;white-space:nowrap}
.rhpw{flex:1 1 380px;max-width:460px;min-width:0}
  .rhp{display:grid;grid-template-columns:82px repeat(8,minmax(0,1fr));grid-template-rows:24px;grid-auto-rows:15px;gap:3px;padding:6px 8px;box-sizing:border-box;background:#1C1B19;border:2px solid #000;border-radius:4px}
  .rph{font-size:9.5px;font-weight:800;color:#F2B200;text-align:center;line-height:1;white-space:nowrap;height:22px;display:flex;align-items:flex-end;justify-content:center}
  .rps{grid-column:2 / -1;font-size:10px;font-weight:800;letter-spacing:.04em;align-self:end}.rps.fx{color:#FFB43A}.rps.tr{color:#7CFF6B}
  .rpl{font-size:10.5px;font-weight:800;line-height:1;align-self:center;text-align:right;padding-right:4px;white-space:nowrap;overflow:hidden}.rpl.fx{color:#FFB43A}.rpl.tr{color:#7CFF6B}
  .rpc{background:#2E2A20;border-radius:2px;box-shadow:inset 0 1px 3px #000;cursor:pointer}.rpc:hover{background:#4A453A}.rpc.on.fx{background:#FFB43A;box-shadow:0 0 7px 1px rgba(255,170,40,.6)}.rpc.on.tr{background:#7CFF6B;box-shadow:0 0 7px 1px rgba(124,255,107,.6)}
  .rhb{display:flex;gap:4px;flex-wrap:wrap}
  .rc{width:42px;height:15px;flex:1 1 42px;background:#2E2A20;border-radius:2px;box-shadow:inset 0 1px 3px #000;cursor:pointer}.rc:hover{background:#4A453A}
  .rc.on.fx{background:#FFB43A;box-shadow:0 0 7px 1px rgba(255,170,40,.6)}.rc.on.tr{background:#7CFF6B;box-shadow:0 0 7px 1px rgba(124,255,107,.6)}
  button.vb>span{min-height:18px;font-size:10.5px;padding:0 5px}
  button.on>span{background:#FFB43A;color:#1C1B19;box-shadow:0 0 10px 2px rgba(255,170,40,.55),inset 0 0 6px rgba(255,255,255,.5)}
  .lbl{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
  .sec{font-size:12px;font-weight:800;letter-spacing:.12em;border-bottom:2px solid #1C1B19;padding-bottom:2px;margin-bottom:4px}
  .grp{border:2px solid #1C1B19;border-radius:4px;padding:4px 6px 6px;background:rgba(255,236,160,.14)}
  .dk{background:#1C1B19;border:2px solid #000;border-radius:4px;padding:5px;color:#C9C2AE}.dk:has(table){overflow-x:auto}table.mm td,table.mm th{padding:1px 2px;font-size:11px}table.mm .num{min-width:30px}table.mm select{font-size:11px;padding:0}
  .k{display:flex;flex-direction:column;align-items:center;gap:1px;width:58px;user-select:none}.k svg{width:40px;height:40px;cursor:ns-resize;touch-action:none}
  .k b{font-size:10.5px;font-weight:800;letter-spacing:.03em;text-align:center;line-height:1}.k i{font-style:normal;background:#1C1B19;color:#F2B200;font-weight:700;font-size:10.5px;padding:0 4px;border-radius:2px;min-width:44px;text-align:center}
  .kr{display:flex;flex-wrap:wrap;gap:6px 2px}
  table{border-collapse:collapse;font-size:12px;font-weight:700;width:100%}td,th{border:1px solid #34322C;padding:1px 3px;text-align:center;white-space:nowrap}th{color:#F2B200;font-weight:800;letter-spacing:.05em;background:#151412}
  select{font-family:inherit;font-weight:800;font-size:12px;background:#2E2A20;color:#F2B200;border:1px solid #000;border-radius:2px;padding:1px 2px}
  .num{display:inline-block;min-width:38px;color:#F2B200;cursor:ns-resize;user-select:none;touch-action:none}
  .chk{cursor:pointer;color:#F2B200;font-weight:800}
  textarea{width:100%;height:150px;background:#0B140B;color:#7CFF6B;border:2px solid #000;border-radius:4px;font:12px Consolas,monospace;padding:6px;resize:vertical}
  .tabs{display:flex;flex-wrap:wrap;gap:4px;align-items:center;background:#1C1B19;border:2px solid #000;border-radius:4px;padding:4px}
  .feat{display:grid;grid-template-columns:repeat(6,1fr);gap:3px}.feat div{background:#1C1B19;border-radius:2px;padding:1px 4px;color:#9A937F;font-size:11px;font-weight:800;display:flex;justify-content:space-between}.feat div b{color:#7CFF6B}
  .note{font-size:11.5px;font-weight:700;line-height:1.25}`;
  const KN = (p, a) => '<svg viewBox="0 0 140 140"><circle cx="70" cy="70" r="52" fill="#1C1B19"/><circle cx="70" cy="70" r="47" fill="none" stroke="#2E2C29" stroke-width="8" stroke-dasharray="2 3"/><g data-rot transform="rotate(' + (-135 + 270 * p) + ' 70 70)"><line x1="70" y1="21" x2="70" y2="32" stroke="#F3EFE4" stroke-width="4" stroke-linecap="round"/><circle cx="70" cy="70" r="31" fill="' + (a || '#F2B200') + '" stroke="#1C1B19" stroke-width="2"/><line x1="70" y1="43" x2="70" y2="64" stroke="#1C1B19" stroke-width="5" stroke-linecap="round"/></g></svg>';
  const fmt = (x, dec) => (Math.abs(x) >= 100 || dec === 0 ? Math.round(x) : x.toFixed(dec == null ? 2 : dec));
  const ui = { v: base0() };
  // generic drag control: el gets value via get(), writes via set(), range lo..hi
  function xyPad(parent, title, sz, bg, xl, yl, kx, ky, neutral) {
    const d = el('<div class="col" style="gap:2px;width:' + sz + 'px"><span class="lbl" style="display:flex;justify-content:space-between"><span>' + title + '</span><span class="pv" style="color:#3A2C00"></span></span>'
      + '<div class="xyp" title="drag to move · double-click = neutral" style="position:relative;width:' + sz + 'px;height:' + sz + 'px;border:2px solid #1C1B19;border-radius:4px;background:' + bg + ';cursor:crosshair;touch-action:none;overflow:hidden">'
      + '<span style="position:absolute;left:4px;bottom:2px;font-size:10px;font-weight:800;color:#fff;text-shadow:0 0 3px #000">' + xl[0] + '</span><span style="position:absolute;right:4px;bottom:2px;font-size:10px;font-weight:800;color:#fff;text-shadow:0 0 3px #000">' + xl[1] + '</span>'
      + '<span style="position:absolute;left:4px;top:2px;font-size:10px;font-weight:800;color:#fff;text-shadow:0 0 3px #000">' + yl + '</span>'
      + '<i style="position:absolute;width:14px;height:14px;margin:-9px 0 0 -9px;border:2px solid #fff;border-radius:50%;background:#1C1B19;box-shadow:0 0 0 2px #000,0 0 8px #fff"></i></div></div>');
    const pad = d.querySelector('.xyp'), dot = pad.querySelector('i'), pv = d.querySelector('.pv');
    const upd = () => { dot.style.left = (S.pad[kx] * 100) + '%'; dot.style.top = ((1 - S.pad[ky]) * 100) + '%'; pv.textContent = Math.round(S.pad[kx] * 100) + ' · ' + Math.round(S.pad[ky] * 100); };
    const at = (e) => { const b = pad.getBoundingClientRect(); S.pad[kx] = clamp((e.clientX - b.left) / b.width, 0, 1); S.pad[ky] = clamp(1 - (e.clientY - b.top) / b.height, 0, 1); upd(); };
    pad.addEventListener('pointerdown', (e) => { if (e.detail > 1) return; e.preventDefault(); pad.setPointerCapture(e.pointerId); ui.dragging = true; at(e);
      const mv = (ev) => at(ev), up = () => { pad.removeEventListener('pointermove', mv); pad.removeEventListener('pointerup', up); ui.dragging = false; save(); };
      pad.addEventListener('pointermove', mv); pad.addEventListener('pointerup', up); });
    pad.addEventListener('dblclick', () => { S.pad[kx] = neutral[0]; S.pad[ky] = neutral[1]; upd(); save(); });
    d.__upd = upd; upd(); parent.appendChild(d); return d; }
  function pads(parent, sz) {
    const HUE = 'linear-gradient(to bottom, rgba(255,255,255,.28), rgba(0,0,0,0) 45%, rgba(20,20,20,.55)), linear-gradient(to right, hsl(0,90%,52%), hsl(50,90%,52%), hsl(110,80%,45%), hsl(180,85%,45%), hsl(230,85%,58%), hsl(290,80%,55%), hsl(360,90%,52%))';
    const ATM = 'linear-gradient(to right, rgba(40,90,160,.55), rgba(255,60,30,.55)), linear-gradient(to top, #0b0f18, #f4eccf)';
    ui.pads = [xyPad(parent, 'HUE FAMILY', sz, HUE, ['RED', 'MAGENTA'], '▲ ALL · ▼ ONE FAMILY', 'hx', 'hy', [0, 1]),
      xyPad(parent, 'ATMOSPHERE', sz, ATM, ['CALM', 'INTENSE'], '▲ BRIGHT · ▼ DARK + MISTY', 'ax', 'ay', [0.5, 0.5])]; }
  // lock + dice buttons for a window header (same look as the rack windows)
  function lockDice(hd, name, lk, dn, onLock, onDice) {
    const lc = lk ? '#FFB43A' : '#7A7464', dc = lk ? '#4A453A' : dn ? '#F2B200' : '#6A6352';
    const IB = 'background:#1C1B19;border:2px solid #000;border-radius:3px;width:22px;min-width:22px;height:22px;padding:0;display:flex;align-items:center;justify-content:center;flex:0 0 22px;min-height:0;box-sizing:border-box;';
    const lb = document.createElement('button'); lb.setAttribute('style', IB + 'cursor:pointer' + (lk ? ';box-shadow:0 0 0 2px #FFB43A66 inset' : '')); lb.title = lb.ariaLabel = (lk ? 'Unlock ' : 'Lock ') + name + ' (locked = never randomized)'; lb.setAttribute('aria-pressed', lk);
    lb.innerHTML = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="' + (lk ? 'M6.5 9 V6.5 a3.5 3.5 0 0 1 7 0 V9' : 'M6.5 9 V6.5 a3.5 3.5 0 0 1 7 0 V5') + '" fill="none" stroke="' + lc + '" stroke-width="2.4" stroke-linecap="round"></path><rect x="3.5" y="9" width="13" height="9.5" rx="1.5" fill="' + lc + '"></rect><circle cx="10" cy="13.5" r="1.6" fill="#1C1B19"></circle></svg>';
    lb.onclick = onLock;
    const db = document.createElement('button'); db.setAttribute('style', IB + (lk ? 'cursor:not-allowed;opacity:.55' : 'cursor:pointer') + (dn && !lk ? ';box-shadow:0 0 0 2px #F2B20077 inset,0 0 6px #F2B20088' : '')); db.setAttribute('aria-pressed', dn);
    db.title = db.ariaLabel = lk ? name + ' is locked: unlock it to use the dice' : dn ? 'Dice on: ' + name + ' follows RANDOM (click = off)' : 'Dice off: click = randomize ' + name + ' now and follow RANDOM';
    db.innerHTML = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><rect x="2" y="2" width="16" height="16" rx="3.5" fill="' + dc + '"></rect><circle cx="6.2" cy="6.2" r="1.6" fill="#1C1B19"></circle><circle cx="13.8" cy="6.2" r="1.6" fill="#1C1B19"></circle><circle cx="10" cy="10" r="1.6" fill="#1C1B19"></circle><circle cx="6.2" cy="13.8" r="1.6" fill="#1C1B19"></circle><circle cx="13.8" cy="13.8" r="1.6" fill="#1C1B19"></circle></svg>';
    db.onclick = () => { if (!lk) onDice(); };
    hd.appendChild(lb); hd.appendChild(db); }
  // RHYTHM pad: rows = effects / transitions, columns = note values; click a cell = that row runs at that value
  function rhythmWin(parent, host, mode) {
    const w = el('<div class="grp rhw"><div class="sec" style="display:flex;align-items:center;gap:6px"><span style="flex:1">RHYTHM · SYNCED EFFECTS + TRANSITIONS (click a cell = on that note value, click again = off)</span></div><div class="row" style="gap:12px;flex-wrap:wrap"></div>'
      + '<div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;margin-top:5px"><span class="lbl" style="margin-right:2px">RHYTHM SCALE</span></div></div>'); parent.appendChild(w);
    const rb = () => ui.build(host, mode);
    lockDice(w.querySelector('.sec'), 'RHYTHM', !!S.rh.lock, !!S.rh.dice, () => { S.rh.lock = !S.rh.lock; save(); rb(); }, () => { S.rh.dice = !S.rh.dice; save(); if (!S.rh.dice || !rollRhythm(true)) rb(); });
    ui.rhCells = [];
    const grid = (title, names, kind) => { const g = el('<div class="dk rhg"><div class="rhr"><span class="rhl ' + kind + '">' + title + '</span>' + RH_RATES.map((r) => '<span class="rhh">' + r + '</span>').join('') + '</div></div>');
      for (const nm of names) { const row = el('<div class="rhr"><span class="rhl ' + kind + '">' + nm + '</span></div>'); g.appendChild(row);
        RH_RATES.forEach((r, j) => { const on = kind === 'fx' ? S.rh.fx[nm] === j : !!(S.rh.tr && S.rh.tr.kind === nm && S.rh.tr.rate === j);
          const c = el('<span class="rc' + (on ? ' on ' + kind : '') + '" role="button" title="' + nm + ' · ' + r + '"></span>'); row.appendChild(c); if (on) ui.rhCells.push([c, kind === 'fx' ? nm : 'TR']);
          c.onclick = () => { if (kind === 'fx') S.rh.fx[nm] = on ? -1 : j; else S.rh.tr = on ? null : { kind: nm, rate: j }; save(); rb(); }; }); }
      return g; };
    const gr = w.children[1]; gr.appendChild(grid('EFFECTS', RH_FX, 'fx')); gr.appendChild(grid('TRANSITIONS', RH_TR, 'tr'));
    const bar = w.children[2];
    for (const sc of RH_SCALES) bar.appendChild(B(sc, S.rh.scale === sc, () => { S.rh.scale = sc; save(); rb(); }));
    bar.appendChild(el('<span style="flex:1"></span>'));
    bar.appendChild(B('ALL OFF', false, () => { S.rh.fx = {}; S.rh.tr = null; save(); rb(); }));
    bar.appendChild(B('⚄ RANDOM RHYTHM', false, () => rollRhythm(true)));
    return w; }
  // RHYTHM next to HUE FAMILY / ATMOSPHERE (Geo, as in the sketch): video effects + transitions on the DAW beat (video only, no sound)
  function rhythmPad(parent, host, mode) {
    const rb = () => ui.build(host, mode);
    const d = el('<div class="col rhpw" style="gap:3px"><span class="lbl" style="display:flex;align-items:center;gap:4px;height:15px;overflow:visible"><span style="flex:1">RHYTHM · SYNCED EFFECTS + TRANSITIONS</span></span>'
      + '<div class="rhp"></div><span class="lbl">RHYTHM SCALE</span><div class="rhb"></div><div class="rhb"></div></div>'); parent.appendChild(d);
    const hd = d.firstChild; lockDice(hd, 'RHYTHM', !!S.rh.lock, !!S.rh.dice, () => { S.rh.lock = !S.rh.lock; save(); rb(); }, () => { S.rh.dice = !S.rh.dice; save(); if (!S.rh.dice || !rollRhythm(true)) rb(); });
    for (const b of hd.querySelectorAll('button')) { b.style.width = b.style.minWidth = b.style.height = '18px'; b.style.flex = '0 0 18px'; }
    const g = d.children[1]; ui.rhCells = [];
    g.appendChild(el('<span></span>')); for (const r of RH_RATES) g.appendChild(el('<span class="rph">' + r.replace(' ', '<br>') + '</span>'));
    for (const [names, kind, head] of [[RH_FX, 'fx', 'EFFECTS · on the beat'], [RH_TR, 'tr', 'TRANSITIONS · next look on the beat']]) {
      g.appendChild(el('<span class="rps ' + kind + '">' + head + '</span>'));
      for (const nm of names) {
        g.appendChild(el('<span class="rpl ' + kind + '">' + nm + '</span>'));
        RH_RATES.forEach((r, j) => { const on = kind === 'fx' ? S.rh.fx[nm] === j : !!(S.rh.tr && S.rh.tr.kind === nm && S.rh.tr.rate === j);
          const c = el('<span class="rpc' + (on ? ' on ' + kind : '') + '" role="button" title="' + nm + ' · ' + r + '"></span>'); g.appendChild(c); if (on) ui.rhCells.push([c, kind === 'fx' ? nm : 'TR']);
          c.onclick = () => { if (kind === 'fx') S.rh.fx[nm] = on ? -1 : j; else S.rh.tr = on ? null : { kind: nm, rate: j }; save(); rb(); }; }); } }
    const b1 = d.children[3], b2 = d.children[4];
    for (const sc of RH_SCALES) b1.appendChild(B(sc, S.rh.scale === sc, () => { S.rh.scale = sc; save(); rb(); }));
    b2.appendChild(B('ALL OFF', false, () => { S.rh.fx = {}; S.rh.tr = null; save(); rb(); }));
    b2.appendChild(B('⚄ RANDOM RHYTHM', false, () => rollRhythm(true)));
    return d; }
  function drag(el, get, set, lo, hi, after) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); ui.dragging = true; const y0 = e.clientY, v0 = get();
      const mv = (ev) => { const k = (ev.shiftKey ? 0.2 : 1) * (y0 - ev.clientY) / 160; set(clamp(v0 + k * (hi - lo), lo, hi)); after && after(); };
      const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); ui.dragging = false; save(); };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); });
    el.addEventListener('dblclick', () => { el.__reset && el.__reset(); after && after(); save(); });
  }
  function knob(parent, label, get, set, lo, hi, show, reset) {
    const d = document.createElement('div'); d.className = 'k'; const p = () => (get() - lo) / (hi - lo);
    d.innerHTML = KN(p()) + '<b>' + label + '</b><i></i>'; const svg = d.querySelector('svg'), g = d.querySelector('[data-rot]'), i = d.querySelector('i');
    const upd = () => { g.setAttribute('transform', 'rotate(' + (-135 + 270 * clamp(p(), 0, 1)).toFixed(1) + ' 70 70)'); i.textContent = show(get()); };
    svg.__reset = reset ? () => set(reset) : null; drag(svg, get, set, lo, hi, upd); upd(); d.__upd = upd; parent.appendChild(d); return d;
  }
  const B = (label, on, fn, cls) => { const b = document.createElement('button'); b.className = (on ? 'on ' : '') + (cls || ''); b.innerHTML = '<span>' + label + '</span>'; b.onclick = fn; return b; };
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const sel = (opts, cur, fn) => { const s = document.createElement('select'); s.innerHTML = opts.map((o) => '<option' + (o === cur ? ' selected' : '') + '>' + o + '</option>').join(''); s.onchange = () => { fn(s.value); save(); }; return s; };

  // CROSSFADE TIME: one control for how long every visual change takes (RANDOM, presets, auto changes, engine / object
  // switches): sets FADE IN and FADE OUT together, instant .. 30 s. Visuals only, nothing to do with the sound.
  const XT = [0, 0.05, 0.1, 0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 8, 12, 15, 20, 30];
  const xtTxt = (x) => (x < 0.02 ? 'INSTANT' : x < 1 ? Math.round(x * 1000) + ' ms' : (Math.round(x * 100) / 100) + ' s');
  const xfBox = (parent) => {
    const w = el('<div class="xfb" title="How long visual changes fade (RANDOM, presets, auto changes, engine / object switches). Visuals only."><span class="xfl">CROSSFADE<br>TIME</span></div>');
    const v = el('<span class="xfv"></span>'), show = () => (v.textContent = Math.abs(S.tl.fin - S.tl.fout) < 0.01 ? xtTxt(S.tl.fin) : xtTxt(S.tl.fin).replace(/ s$/, '') + ' / ' + xtTxt(S.tl.fout)); w.title += ' · IN / OUT when they differ';
    const step = (d) => { const cur = Math.max(S.tl.fin, S.tl.fout), up = XT.filter((x) => x > cur + 1e-6), dn = XT.filter((x) => x < cur - 1e-6);
      S.tl.fin = S.tl.fout = d > 0 ? (up.length ? up[0] : XT[XT.length - 1]) : (dn.length ? dn[dn.length - 1] : 0); save(); show(); const h = document.querySelector('tf-vis'); if (h && h.__mode) ui.build(h, h.__mode); };
    const dn = B('◂', false, () => step(-1)), up = B('▸', false, () => step(1)); dn.setAttribute('aria-label', 'Shorter visual crossfade'); up.setAttribute('aria-label', 'Longer visual crossfade');
    w.appendChild(dn); w.appendChild(v); w.appendChild(up); show(); parent.appendChild(w); return w; };

  ui.build = function (host, mode) {
    host.__mode = mode; const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>' + CSS + '</style>'; const box = el('<div class="col"></div>'); root.appendChild(box); ui.mode = mode; ui.box = box;
    // double-click on the video = open it in its own window (there: double-click = full screen)
    if (!root.__dbl) { root.__dbl = true; root.addEventListener('dblclick', (e) => { const t = e.target; if (mode !== 'out' && t && t.closest && t.closest('.scrw') && window.__tfCall) window.__tfCall('visOut', 'open'); }); }
    if (mode === 'out') { box.appendChild(el('<div class="scrw" style="position:fixed;inset:0;border:0;border-radius:0"><canvas class="scr"></canvas></div>')); return; }
    // GRAPH = only the video output, in the rack's display column (the routing graph is the ROUTING tab in FULL)
    if (mode === 'graph') { box.appendChild(el('<div class="scrw" style="width:300px;height:169px;align-self:center"><canvas class="scr"></canvas></div>')); return; }
    const scrH = mode === 'compact' ? 300 : 310;
    if (mode === 'compact') {
      const r = el('<div class="row" style="align-items:center"></div>'); box.appendChild(r);
      r.appendChild(el('<div class="scrw" style="flex:1;height:' + scrH + 'px"><canvas class="scr"></canvas><span class="hud"></span><span class="hudr"></span><span class="camerr"></span></div>'));
      const pc = el('<div class="col" style="gap:4px"></div>'); r.appendChild(pc); pads(pc, 128);
      const side = el('<div class="col" style="width:236px"></div>'); r.appendChild(side);
      const d1 = el('<div style="display:flex;gap:4px"></div>'); side.appendChild(el('<span class="lbl">DISPLAY</span>')); side.appendChild(d1);
      d1.appendChild(B('▣ WINDOW', !fsEl, () => ui.fs(false))); d1.appendChild(B('⛶ FULL SCREEN', !!fsEl, () => ui.fs(true)));
      side.appendChild(B('⚄ RANDOM', false, randomNow));
      side.appendChild(el('<span class="lbl">PRESET · ' + LIBRARY.length + ' LOOKS</span>'));
      side.appendChild(sel(Object.keys(BANKS), S.bank, (x) => { S.bank = x; loadPreset(BANK_ALL[x][0], S.tl.mode); ui.build(host, mode); }));
      const pr = el('<div style="display:flex;gap:3px;align-items:center"></div>'); side.appendChild(pr);
      const stepP = (d) => { const list = BANK_ALL[S.bank] || LIBRARY, i = list.findIndex((p) => p.name === S.cur.name); loadPreset(list[(i + d + list.length) % list.length], S.tl.mode); ui.build(host, mode); };
      pr.appendChild(B('◂', false, () => stepP(-1))); pr.appendChild(el('<span class="pnm"></span>')).textContent = S.cur.name; pr.appendChild(B('▸', false, () => stepP(1)));
      side.appendChild(el('<span class="lbl">CHANGE ON THE BEAT</span>'));
      const d2 = el('<div style="display:flex;gap:4px;align-items:center"></div>'); side.appendChild(d2);
      d2.appendChild(B(S.tl.auto ? 'AUTO ON' : 'AUTO OFF', S.tl.auto, () => { S.tl.auto = !S.tl.auto; save(); ui.build(host, mode); })); d2.appendChild(sel(Object.keys(DIVS), S.tl.every, (x) => (S.tl.every = x)));
      xfBox(side);
      const kn = el('<div style="display:flex;gap:2px"></div>'); side.appendChild(kn);
      knob(kn, 'FADE IN', () => S.tl.fin, (x) => (S.tl.fin = x), 0, 30, (x) => (x < 0.02 ? 'CUT' : x.toFixed(2) + ' s'), 1.5);
      knob(kn, 'FADE OUT', () => S.tl.fout, (x) => (S.tl.fout = x), 0, 30, (x) => (x < 0.02 ? 'CUT' : x.toFixed(2) + ' s'), 2.5);
      rhythmWin(box, host, mode); return; }
    // FULL
    const top = el('<div class="tabs"></div>'); box.appendChild(top);
    for (const t of ['AUDIO', 'VISUALS', 'MODULATION', 'EQUATIONS', 'TIMELINE', 'PRESETS', 'ROUTING']) top.appendChild(B(t, S.tab === t, () => { S.tab = t; save(); ui.build(host, mode); }));
    top.appendChild(el('<span style="flex:1"></span>')); xfBox(top);
    top.appendChild(B('▶ PLAY', playing, () => { playing = true; ui.build(host, mode); })); top.appendChild(B('■ STOP', !playing, () => { playing = false; ui.build(host, mode); }));
    top.appendChild(B('⚄ RANDOM', false, randomNow));
    const r1 = el('<div class="row" style="flex-wrap:wrap"></div>'); box.appendChild(r1);
    const left = el('<div class="col" style="width:420px;flex:none"></div>'); r1.appendChild(left);
    left.appendChild(el('<div class="scrw" style="height:' + Math.round(416 / (ASP[S.out.aspect] || 16 / 9)) + 'px"><canvas class="scr"></canvas><span class="hud"></span><span class="hudr"></span><span class="camerr"></span></div>'));
    left.appendChild(el('<span class="stat" style="color:#1C1B19;font-weight:800;font-size:12px;letter-spacing:.08em"></span>'));
    const ob = el('<div style="display:flex;gap:4px;flex-wrap:wrap"></div>'); left.appendChild(ob);
    ob.appendChild(B('▣ WINDOW', !fsEl, () => ui.fs(false))); ob.appendChild(B('⛶ FULL SCREEN', !!fsEl, () => ui.fs(true)));
    for (const a of Object.keys(ASP)) ob.appendChild(B(a, S.out.aspect === a, () => { S.out.aspect = a; save(); ui.build(host, mode); }));
    for (const q of Object.keys(RES)) ob.appendChild(B(q, S.out.q === q, () => { S.out.q = q; save(); ui.build(host, mode); }));
    for (const f of [30, 60]) ob.appendChild(B(f + ' FPS', S.out.fps === f, () => { S.out.fps = f; save(); ui.build(host, mode); }));
    // right: live analysis
    const an = el('<div class="grp" style="flex:1 1 330px;min-width:0"><div class="sec" style="display:flex;align-items:center;gap:6px"><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">AUDIO ANALYSIS · 7 BANDS · LIVE</span></div><div class="dk" style="padding:3px"><svg class="bars" viewBox="0 0 434 90" width="100%" height="90"></svg></div><div class="feat" style="margin-top:4px"></div><div class="bk" style="display:flex;flex-wrap:wrap;align-items:flex-end;gap:2px;margin-top:5px"></div></div>'); r1.appendChild(an);
    { const hd = an.querySelector('.sec'), lk = !!S.anLock, dn = !!S.anDice && !S.anLock, lc = lk ? '#FFB43A' : '#7A7464', dc = lk ? '#4A453A' : dn ? '#F2B200' : '#6A6352';
      const IB = 'background:#1C1B19;border:2px solid #000;border-radius:3px;width:22px;min-width:22px;height:22px;padding:0;display:flex;align-items:center;justify-content:center;flex:0 0 22px;min-height:0;box-sizing:border-box;';
      const lb = document.createElement('button'); lb.setAttribute('style', IB + 'cursor:pointer' + (lk ? ';box-shadow:0 0 0 2px #FFB43A66 inset' : '')); lb.title = lb.ariaLabel = (lk ? 'Unlock' : 'Lock') + ' AUDIO ANALYSIS (locked = never randomized)'; lb.setAttribute('aria-pressed', lk);
      lb.innerHTML = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="' + (lk ? 'M6.5 9 V6.5 a3.5 3.5 0 0 1 7 0 V9' : 'M6.5 9 V6.5 a3.5 3.5 0 0 1 7 0 V5') + '" fill="none" stroke="' + lc + '" stroke-width="2.4" stroke-linecap="round"></path><rect x="3.5" y="9" width="13" height="9.5" rx="1.5" fill="' + lc + '"></rect><circle cx="10" cy="13.5" r="1.6" fill="#1C1B19"></circle></svg>';
      lb.onclick = () => { S.anLock = !lk; save(); ui.build(host, mode); };
      const db = document.createElement('button'); db.setAttribute('style', IB + (lk ? 'cursor:not-allowed;opacity:.55' : 'cursor:pointer') + (dn && !lk ? ';box-shadow:0 0 0 2px #F2B20077 inset,0 0 6px #F2B20088' : '')); db.setAttribute('aria-pressed', dn);
      db.title = db.ariaLabel = lk ? 'AUDIO ANALYSIS is locked: unlock it to use the dice' : dn ? 'Dice on: follows RANDOM (click = off)' : 'Dice off: click = randomize now and follow RANDOM';
      db.innerHTML = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><rect x="2" y="2" width="16" height="16" rx="3.5" fill="' + dc + '"></rect><circle cx="6.2" cy="6.2" r="1.6" fill="#1C1B19"></circle><circle cx="13.8" cy="6.2" r="1.6" fill="#1C1B19"></circle><circle cx="10" cy="10" r="1.6" fill="#1C1B19"></circle><circle cx="6.2" cy="13.8" r="1.6" fill="#1C1B19"></circle><circle cx="13.8" cy="13.8" r="1.6" fill="#1C1B19"></circle></svg>';
      db.onclick = () => { if (lk) return; S.anDice = !dn; save(); if (S.anDice) rollAnalysis(true); ui.build(host, mode); };
      hd.appendChild(lb); hd.appendChild(db); }
    const feat = an.querySelector('.feat'); ui.featEls = {}; for (const f of ['RMS', 'PEAK', 'BEAT', 'BPM', 'ONSET', 'CENTROID', 'FLUX', 'WIDTH', 'PHASE', 'LOUD', 'ZCR', 'LFO']) { const d = el('<div>' + f + ' <b>0</b></div>'); feat.appendChild(d); ui.featEls[f] = d.querySelector('b'); }
    an.querySelector('svg.bars').addEventListener('click', (e) => { const r = e.currentTarget.getBoundingClientRect(); S.band = clamp(Math.floor((e.clientX - r.left) / r.width * 7), 0, 6); save(); ui.build(host, mode); });
    const bk = an.querySelector('.bk'); bk.appendChild(el('<span class="lbl" style="width:52px;align-self:center">BAND<br>' + BANDS[S.band] + '</span>'));
    const bb = S.bands[S.band];
    knob(bk, 'SENS', () => bb.sens, (x) => (bb.sens = x), 0, 1, (x) => Math.round(x * 100) + ' %', 0.5);
    knob(bk, 'SMOOTH', () => bb.smooth, (x) => (bb.smooth = x), 0, 1, (x) => Math.round(x * 100) + ' %', 0.3);
    knob(bk, 'THRESH', () => bb.thr, (x) => (bb.thr = x), 0, 0.9, (x) => Math.round(x * 100) + ' %', 0.05);
    knob(bk, 'ATTACK', () => bb.atk, (x) => (bb.atk = x), 0, 200, (x) => Math.round(x) + ' ms', 5);
    knob(bk, 'RELEASE', () => bb.rel, (x) => (bb.rel = x), 10, 1000, (x) => Math.round(x) + ' ms', 200);
    knob(bk, 'GAIN', () => bb.gain, (x) => (bb.gain = x), -18, 18, (x) => (x > 0 ? '+' : '') + x.toFixed(1) + ' dB', 0);
    const tab = el('<div class="grp"></div>'); box.appendChild(tab); ui.tabs[S.tab](tab, host, mode);
  };
  ui.tabs = {
    ROUTING(t) { t.innerHTML = '<div class="sec">ROUTING · I/O IN → ANALYSIS → MOD MATRIX → ENGINES → LAYERS → SCREEN (links light up with activity)</div>';
      t.appendChild(el('<div class="dk" style="padding:0;background:#0B140B"><svg class="route" viewBox="0 0 1000 300" width="100%" height="300"></svg></div>')); },
    AUDIO(t) { t.innerHTML = '<div class="sec">AUDIO · EVERY BAND (click a bar above to edit it with the knobs; drag a number, double-click resets)</div>';
      const tb = el('<div class="dk" style="padding:3px"><table><tr><th>BAND</th><th>CENTRE</th><th>SENS</th><th>SMOOTH</th><th>THRESH</th><th>ATTACK</th><th>RELEASE</th><th>GAIN</th><th>LEVEL</th></tr></table></div>'); t.appendChild(tb);
      const T = tb.querySelector('table');
      S.bands.forEach((b, i) => { const tr = document.createElement('tr'); tr.innerHTML = '<td style="color:#7CFF6B">' + BANDS[i] + '</td><td>' + BHZ[i] + ' Hz</td>'; T.appendChild(tr);
        for (const [k, lo, hi, f] of [['sens', 0, 1, (x) => Math.round(x * 100) + ' %'], ['smooth', 0, 1, (x) => Math.round(x * 100) + ' %'], ['thr', 0, 0.9, (x) => Math.round(x * 100) + ' %'], ['atk', 0, 200, (x) => Math.round(x) + ' ms'], ['rel', 10, 1000, (x) => Math.round(x) + ' ms'], ['gain', -18, 18, (x) => x.toFixed(1) + ' dB']]) {
          const td = document.createElement('td'), s = el('<span class="num"></span>'); td.appendChild(s); tr.appendChild(td); const upd = () => (s.textContent = f(b[k])); drag(s, () => b[k], (x) => (b[k] = x), lo, hi, upd); upd(); }
        const lv = el('<td><span data-lv="' + i + '" style="display:inline-block;height:8px;background:#7CFF6B;width:0"></span></td>'); tr.appendChild(lv); });
      t.appendChild(el('<div class="note" style="margin-top:4px">The analysis listens to this plugin\'s own output (after the effects). Band centres are fixed: 40 · 100 · 250 · 630 Hz · 1.6 · 4 · 10 kHz.</div>')); },
    VISUALS(t, host, mode) { const c = S.cur;
      t.innerHTML = '<div class="sec">COLOUR + ATMOSPHERE + RHYTHM · PADS over every look (double-click a pad = neutral)</div>';
      const pr = el('<div class="row" style="gap:16px;align-items:flex-start;justify-content:center"></div>'); t.appendChild(pr); const pl = el('<div class="col" style="gap:8px;width:356px;flex:none"><div class="row" style="gap:16px;align-items:flex-start"></div></div>'); pr.appendChild(pl); pads(pl.firstChild, 170); rhythmPad(pr, host, mode);
      pl.appendChild(el('<div class="note">HUE FAMILY: left to right picks the colour family (red, yellow, green, cyan, blue, magenta); up = every colour of the look, down = only that family.<br><br>ATMOSPHERE: left = calm and slow, right = intense (speed, spin, turbulence, flashes); up = bright and clear, down = dark and misty (blur, longer trails). Centre = the look as made.<br><br>RHYTHM (video only, no sound): click a cell = that effect or transition runs on the DAW beat at that note value, click again = off.</div>'));
      const layers = () => { t.appendChild(el('<div class="sec" style="margin-top:6px">ENGINES · LAYERS (top to bottom = drawn first to last)</div>'));
      const tb = el('<div class="dk" style="padding:3px"><table><tr><th>LAYER</th><th>ON</th><th>ENGINE</th><th>OBJECT</th><th>OPACITY</th><th>BLEND</th><th>HUE +</th><th></th></tr></table></div>'); t.appendChild(tb); const T = tb.querySelector('table');
      c.layers.forEach((l, i) => { const tr = document.createElement('tr'); T.appendChild(tr); const td = (x) => { const d = document.createElement('td'); if (typeof x === 'string') d.innerHTML = x; else d.appendChild(x); tr.appendChild(d); return d; };
        td('<span style="color:#F2B200">L' + (i + 1) + '</span>'); const on = el('<span class="chk">' + (l.on ? '●' : '○') + '</span>'); on.onclick = () => { l.on = !l.on; save(); ui.build(host, mode); }; td(on);
        td(sel(ENGS, l.eng, (x) => swapLook(i, x, ENG[x][0], host, mode))); td(sel(ENG[l.eng], l.obj, (x) => swapLook(i, l.eng, x, host, mode)));
        const op = el('<span class="num"></span>'), uo = () => (op.textContent = Math.round(l.op * 100) + ' %'); drag(op, () => l.op, (x) => (l.op = x), 0, 1, uo); uo(); td(op);
        td(sel(Object.keys(BLENDS), l.blend, (x) => (l.blend = x)));
        const hu = el('<span class="num"></span>'), uh = () => (hu.textContent = Math.round(l.hue) + '°'); drag(hu, () => l.hue, (x) => (l.hue = x), 0, 360, uh); uh(); td(hu);
        const x = el('<span class="chk">✕</span>'); x.onclick = () => { c.layers.splice(i, 1); save(); ui.build(host, mode); }; td(c.layers.length > 1 ? x : ''); });
      if (c.layers.length < 4) { const tr = el('<tr><td colspan="8" style="text-align:left"><span class="chk">+ add layer</span></td></tr>'); tr.querySelector('.chk').onclick = () => { c.layers.push(L('WAVEFORM', 'RING', 0.8, 'ADD')); save(); ui.build(host, mode); }; T.appendChild(tr); } };
      const cg = el('<div style="margin-top:6px"><div class="sec">CAMERA · mixed over every look (effects react to DETAIL, WARP and the bass; a look can also have its own CAMERA layer)</div><div class="row" style="align-items:flex-end;flex-wrap:wrap"></div></div>'); t.appendChild(cg); const cr = cg.lastChild;
      const cc = el('<div class="col"><span class="lbl">CAMERA</span><div style="display:flex;gap:4px;align-items:center"></div></div>'); cr.appendChild(cc);
      cc.lastChild.appendChild(B(cam.video ? 'CAMERA ON' : 'CAMERA OFF', !!cam.video, () => { if (cam.video) { camStop(); ui.build(host, mode); } else camStart(); }));
      if (cam.devs.length > 1) cc.lastChild.appendChild(sel(cam.devs.map((x, i) => x.label || 'CAMERA ' + (i + 1)), (cam.devs.find((x) => x.deviceId === S.cam.dev) || {}).label || '', (lab) => { const dv = cam.devs.find((x, i) => (x.label || 'CAMERA ' + (i + 1)) === lab); S.cam.dev = dv ? dv.deviceId : ''; camStart(); }));
      cc.appendChild(el('<span class="note"' + (cam.err ? ' style="color:#B00000;font-weight:800;max-width:260px"' : '') + '>' + (cam.err ? '✕ ' + cam.err + ' · ' + camHint(cam.err) : cam.video ? 'live ' + cam.video.videoWidth + '×' + cam.video.videoHeight : 'off') + '</span>'));
      const ck = el('<div style="display:flex"></div>'); cr.appendChild(ck); knob(ck, 'CAMERA MIX', () => S.cam.mix, (x) => (S.cam.mix = x), 0, 1, (x) => Math.round(x * 100) + ' %', 1);
      const ce = el('<div class="col"><span class="lbl">EFFECT</span><div style="display:flex;flex-wrap:wrap;gap:3px"></div></div>'); cr.appendChild(ce);
      for (const o of ENG.CAMERA) ce.lastChild.appendChild(B(o, S.cam.fx === o, () => { S.cam.fx = o; save(); ui.build(host, mode); }));
      const cb = el('<div class="col"><span class="lbl">MIX MODE</span></div>'); cr.appendChild(cb); cb.appendChild(sel(Object.keys(BLENDS), S.cam.blend, (x) => (S.cam.blend = x)));
      t.appendChild(el('<div class="sec" style="margin-top:6px">VISUAL CONTROLS · base values (modulation and equations move them from here)</div>'));
      const kr = el('<div class="kr"></div>'); t.appendChild(kr); ui.knobs = [];
      for (const d of DEST) ui.knobs.push(knob(kr, d[1], () => c.base[d[0]], (x) => (c.base[d[0]] = d[5] === 0 ? Math.round(x) : x), d[2], d[3], (x) => fmt(x, d[5]), d[4]));
      layers(); },
    MODULATION(t, host, mode) { const c = S.cur;
      t.innerHTML = '<div class="sec">MODULATION MATRIX · ANY AUDIO SOURCE → ANY VISUAL PARAMETER (drag numbers, double-click resets)</div>';
      const tb = el('<div class="dk" style="padding:3px"><table class="mm"><tr>' + ['#', 'ON', 'SOURCE', 'DESTINATION', 'AMOUNT', 'MIN', 'MAX', 'CURVE', 'ATTACK', 'RELEASE', 'SMOOTH', 'THRESH', 'INV', 'RAND', 'RATE', 'NOW', ''].map((h) => '<th>' + h + '</th>').join('') + '</tr></table></div>');
      t.appendChild(tb); const T = tb.querySelector('table');
      c.mods.forEach((m, i) => { const tr = document.createElement('tr'); T.appendChild(tr); const td = (x) => { const d = document.createElement('td'); if (typeof x === 'string') d.innerHTML = x; else d.appendChild(x); tr.appendChild(d); };
        const nm = (k, lo, hi, f, rs) => { const s = el('<span class="num"></span>'), u = () => (s.textContent = f(m[k])); drag(s, () => m[k], (x) => (m[k] = x), lo, hi, u); s.__reset = () => (m[k] = rs); u(); td(s); };
        td('<span style="color:#F2B200">' + (i + 1) + '</span>'); const on = el('<span class="chk">' + (m.on ? '●' : '○') + '</span>'); on.onclick = () => { m.on = !m.on; save(); ui.build(host, mode); }; td(on);
        td(sel(SRC, m.src, (x) => (m.src = x))); td(sel(DEST.map((d) => d[1]), DI[m.dst][1], (x) => (m.dst = DEST.find((d) => d[1] === x)[0])));
        nm('amt', -1, 1, (x) => (x > 0 ? '+' : '') + Math.round(x * 100), 0.5); nm('min', 0, 1, (x) => x.toFixed(2), 0); nm('max', 0, 1, (x) => x.toFixed(2), 1);
        td(sel(CURVES, m.curve, (x) => (m.curve = x))); nm('atk', 0, 500, (x) => Math.round(x) + ' ms', 5); nm('rel', 5, 2000, (x) => Math.round(x) + ' ms', 200);
        nm('smooth', 0, 1, (x) => Math.round(x * 100) + ' %', 0); nm('thr', 0, 0.9, (x) => Math.round(x * 100) + ' %', 0);
        const iv = el('<span class="chk">' + (m.inv ? '●' : '○') + '</span>'); iv.onclick = () => { m.inv = !m.inv; save(); ui.build(host, mode); }; td(iv);
        nm('rand', 0, 1, (x) => Math.round(x * 100) + ' %', 0); td(sel(RATES, m.rate, (x) => (m.rate = x)));
        td('<span data-mo="' + i + '" style="display:inline-block;height:8px;background:#FFB43A;width:0"></span>');
        const x = el('<span class="chk">✕</span>'); x.onclick = () => { c.mods.splice(i, 1); modState.splice(i, 1); save(); ui.build(host, mode); }; td(x); });
      const tr = el('<tr><td colspan="17" style="text-align:left"><span class="chk">+ add connection</span> <span style="color:#7A7464">(no limit)</span></td></tr>'); tr.querySelector('.chk').onclick = () => { c.mods.push(M('BASS', 'zoom', 0.3)); save(); ui.build(host, mode); }; T.appendChild(tr); },
    EQUATIONS(t, host, mode) {
      t.innerHTML = '<div class="sec">PER-FRAME EQUATIONS · run every frame after the modulation</div>';
      const r = el('<div class="row"></div>'); t.appendChild(r); const ta = document.createElement('textarea'); ta.value = S.cur.eq || ''; ta.spellcheck = false; ta.placeholder = 'zoom = zoom + 0.2 * bass;\nhue = time * 20 + 90 * treb;\nflash = beat > 0.9 ? 0.5 : flash;';
      const wrap = el('<div class="col" style="flex:1"></div>'); wrap.appendChild(ta); r.appendChild(wrap);
      const st = el('<span class="lbl eqst"></span>'); wrap.appendChild(st); ui.eqSt = st; ta.oninput = () => { S.cur.eq = ta.value; save(); };
      const side = el('<div class="col" style="width:330px"></div>'); r.appendChild(side);
      side.appendChild(B('EQUATIONS ' + (S.eqOn ? 'ON' : 'OFF'), S.eqOn, () => { S.eqOn = !S.eqOn; save(); ui.build(host, mode); }));
      side.appendChild(el('<div class="note">Write <b>name = expression;</b> one per line. Read and write: ' + DEST.map((d) => d[0]).join(', ') + '. Read: time, frame, bass, sub, mid, treb, rms, beat, onset, bpm, width. Own variables (q1, q2 …) keep their value. Functions: sin cos tan abs min max pow sqrt floor ceil exp log atan2 sign clamp rand if(c,a,b). Operators: + - * / % &lt; &gt; == != &amp;&amp; || ! and c ? a : b.</div>')); },
    TIMELINE(t, host, mode) { const tl = S.tl, rb = () => { save(); ui.build(host, mode); };
      t.innerHTML = '<div class="sec">TIMELINE · FADES · CHANGES LOCKED TO THE TEMPO</div>';
      const r = el('<div class="row" style="align-items:flex-end;flex-wrap:wrap"></div>'); t.appendChild(r);
      const c1 = el('<div class="col"><span class="lbl">AUTO CHANGE</span></div>'); r.appendChild(c1); c1.appendChild(B(tl.auto ? 'ON' : 'OFF', tl.auto, () => { tl.auto = !tl.auto; rb(); }));
      const c2 = el('<div class="col"><span class="lbl">EVERY</span><div style="display:grid;grid-template-columns:repeat(7,auto);gap:3px"></div></div>'); r.appendChild(c2);
      for (const n of Object.keys(DIVS)) c2.lastChild.appendChild(B(n, tl.every === n, () => { tl.every = n; rb(); }));
      const c3 = el('<div class="col"><span class="lbl">CHANGE BY</span><div style="display:flex;gap:3px"></div></div>'); r.appendChild(c3); for (const n of ['FADE', 'MORPH', 'ZOOM', 'CUT', 'RANDOM']) c3.lastChild.appendChild(B(n, tl.mode === n, () => { tl.mode = n; rb(); }));
      const c4 = el('<div class="col"><span class="lbl">NEXT LOOK</span><div style="display:flex;gap:3px"></div></div>'); r.appendChild(c4); for (const n of ['NEXT', 'RANDOM', 'GENERATE']) c4.lastChild.appendChild(B(n, tl.order === n, () => { tl.order = n; rb(); }));
      const kn = el('<div style="display:flex;gap:2px"></div>'); r.appendChild(kn);
      knob(kn, 'FADE IN', () => tl.fin, (x) => (tl.fin = x), 0, 30, (x) => (x < 0.02 ? 'CUT' : x.toFixed(2) + ' s'), 1.5);
      knob(kn, 'FADE OUT', () => tl.fout, (x) => (tl.fout = x), 0, 30, (x) => (x < 0.02 ? 'CUT' : x.toFixed(2) + ' s'), 2.5);
      knob(kn, 'PROBABILITY', () => tl.prob, (x) => (tl.prob = x), 0, 1, (x) => Math.round(x * 100) + ' %', 1);
      t.appendChild(el('<div class="note" style="margin-top:4px">FADE: the new look fades in over FADE IN while the old one keeps moving and fades out over FADE OUT (MORPH glides one look into the next over FADE IN). Changes follow the DAW: on its beat grid while it plays, else its tempo, else the detected BPM, else 120. For fast changes (1/16, 1/32, triplets) turn the fades down. NEXT LOOK = next preset, a random preset, or a newly generated look.</div>')); },
    PRESETS(t, host, mode) {
      t.innerHTML = '<div class="sec">PRESETS · GENERATOR · A/B MORPH</div>';
      const r = el('<div class="row" style="flex-wrap:wrap"></div>'); t.appendChild(r);
      const f = el('<div class="col" style="flex:1;min-width:820px"><span class="lbl">LIBRARY · ' + LIBRARY.length + ' LOOKS · BANK → LOOK → VARIATION</span><div class="row" style="gap:6px;align-items:flex-start"><div class="bks col" style="gap:3px;width:150px;flex:none"></div><div class="pl col" style="gap:3px;flex:1;max-height:470px;overflow:auto"></div></div><span class="lbl">YOURS</span><div class="us" style="display:flex;flex-wrap:wrap;gap:3px"></div></div>'); r.appendChild(f);
      for (const bk in BANKS) { const b = B(bk + '&nbsp;<i style="opacity:.6;font-style:normal">' + BANK_ALL[bk].length + '</i>', S.bank === bk, () => { S.bank = bk; save(); ui.build(host, mode); }); b.style.width = '100%'; f.querySelector('.bks').appendChild(b); }
      for (const p of BANKS[S.bank] || BANKS.CLASSIC) { const row = el('<div style="display:flex;gap:3px;align-items:center"></div>'); f.querySelector('.pl').appendChild(row);
        const mb = B(p.name, S.cur.name === p.name, () => loadPreset(p, S.tl.mode)); mb.style.cssText = 'flex:none;width:200px'; row.appendChild(mb);
        for (const k of VARS) { const v = BANK_ALL[p.bank].find((q) => q.name === p.name + ' · ' + k); row.appendChild(B(k, S.cur.name === v.name, () => loadPreset(v, S.tl.mode), 'vb')).style.flex = 'none'; } }
      S.user.forEach((p, i) => { const b = B((S.fav.includes(p.name) ? '★ ' : '') + p.name, S.cur.name === p.name, () => loadPreset(p, S.tl.mode)); b.oncontextmenu = (e) => { e.preventDefault(); S.user.splice(i, 1); save(); ui.build(host, mode); }; f.querySelector('.us').appendChild(b); });
      if (!S.user.length) f.querySelector('.us').appendChild(el('<span class="note">none yet: SAVE stores the current look (right-click a saved one to delete it)</span>'));
      const g = el('<div class="col" style="width:300px"><span class="lbl">GENERATE · MUTATE · SAVE</span><div style="display:flex;flex-wrap:wrap;gap:3px"></div></div>'); r.appendChild(g);
      const gb = g.lastChild; gb.appendChild(B('⚄ GENERATE', false, randomNow)); gb.appendChild(B('MUTATE', false, () => loadPreset(mutate(S.cur, ui.mut || 0.3), 'MORPH')));
      gb.appendChild(B('SAVE', false, () => { const p = clone(S.cur); if (/^GEN |\*$/.test(p.name) || LIBRARY.some((q) => q.name === p.name)) p.name = 'MY LOOK ' + (S.user.length + 1); S.user.push(p); S.cur.name = p.name; save(); ui.build(host, mode); }));
      gb.appendChild(B('★ FAVOURITE', S.fav.includes(S.cur.name), () => { const i = S.fav.indexOf(S.cur.name); if (i >= 0) S.fav.splice(i, 1); else S.fav.push(S.cur.name); save(); ui.build(host, mode); }));
      const gk = el('<div style="display:flex;gap:2px"></div>'); g.appendChild(gk); knob(gk, 'MUTATE AMT', () => ui.mut || 0.3, (x) => (ui.mut = x), 0, 1, (x) => Math.round(x * 100) + ' %', 0.3);
      const ab = el('<div class="col" style="width:230px"><span class="lbl">A / B MORPH</span><div style="display:flex;gap:3px"></div></div>'); r.appendChild(ab);
      ab.lastChild.appendChild(B('SET A' + (AB.a ? ' ✓' : ''), !!AB.a, () => { AB.a = clone(S.cur); ui.build(host, mode); })); ab.lastChild.appendChild(B('SET B' + (AB.b ? ' ✓' : ''), !!AB.b, () => { AB.b = clone(S.cur); ui.build(host, mode); }));
      ab.lastChild.appendChild(B('OFF', false, () => { AB = { a: null, b: null, k: 0 }; ui.build(host, mode); }));
      const ak = el('<div style="display:flex;gap:2px"></div>'); ab.appendChild(ak); knob(ak, 'A ↔ B', () => AB.k, (x) => (AB.k = x), 0, 1, (x) => Math.round(x * 100) + ' %', 0);
      ab.appendChild(el('<span class="note">Set A and B to two looks, then turn A ↔ B to blend them.</span>')); },
  };
  ui.refresh = () => { const host = document.querySelector('tf-vis'); if (host && host.__mode === 'full') ui.build(host, 'full'); };
  if (OUT) { let seen = ''; setInterval(() => { let raw = ''; try { raw = localStorage.getItem(KEY) || ''; } catch (e) { return; } if (!raw || raw === seen) return; seen = raw;
    let n = null; try { n = JSON.parse(raw); } catch (e) { return; } if (!n) return;
    const cur = n.cur; delete n.cur; Object.assign(S, n); if (cur && JSON.stringify(cur) !== JSON.stringify(S.cur)) loadPreset(cur, S.tl.mode, true); }, 250); }
  ui.fs = (on) => {
    if (on && !fsEl) { fsEl = el('<div style="position:fixed;inset:0;z-index:99999;background:#000;cursor:pointer"><canvas style="width:100%;height:100%;display:block"></canvas><span style="position:absolute;right:14px;top:10px;color:#FFB43A;font:800 13px \'Barlow Condensed\',sans-serif;letter-spacing:.1em;opacity:.7">VISUAL · R = RANDOM · ESC / CLICK TO RETURN</span></div>');
      fsEl.onclick = () => ui.fs(false); document.body.appendChild(fsEl); try { fsEl.requestFullscreen && fsEl.requestFullscreen().catch(() => {}); } catch (e) { /* not allowed here: the overlay still fills the window */ } }
    else if (!on && fsEl) { try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* ignore */ } fsEl.remove(); fsEl = null; }
    const host = document.querySelector('tf-vis'); if (host) ui.build(host, host.__mode);
  };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && fsEl) ui.fs(false); else if (fsEl && (e.key === 'r' || e.key === 'R')) randomNow(); });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && fsEl) ui.fs(false); });
  // live parts: meters, readouts, HUD, routing activity
  ui.live = function (root, off) {
    const ce = root.querySelector('.camerr'); if (ce) { const on = !!cam.err; ce.style.display = on ? 'block' : 'none'; if (on) ce.textContent = '✕ CAMERA: ' + cam.err + ' · ' + camHint(cam.err); }
    if (ui.rhCells) for (const [c, k] of ui.rhCells) if (c.isConnected) c.style.filter = 'brightness(' + (0.7 + 0.9 * (rhEnv[k] || 0)).toFixed(2) + ')';
    const hud = root.querySelector('.hud'), hr = root.querySelector('.hudr');
    if (hud) hud.textContent = off ? 'VISUAL · OFF' : S.cur.name + (tr ? ' ▸ ' + tr.mode : '') + (AB.a && AB.b && AB.k > 0 ? ' · A↔B ' + Math.round(AB.k * 100) + ' %' : '') + (playing ? '' : ' · STOPPED');
    if (hr) hr.textContent = (A.host && A.host.bpm > 0 ? 'DAW ' + Math.round(A.host.bpm * 10) / 10 + (A.host.playing ? ' ▶' : '') : A.bpm ? 'BPM ' + A.bpm : 'BPM —') + ' · ' + (A.beat > 0.5 ? 'BEAT ●' : 'BEAT ○') + ' · ' + fps + ' FPS';
    const stat = root.querySelector('.stat'); if (stat) stat.textContent = (A.live ? 'AUDIO SYNC' : A.demo ? 'DEMO SIGNAL' : 'NO AUDIO') + ' · ' + W + '×' + H + ' · ' + fps + ' FPS';
    const bars = root.querySelector('svg.bars'); if (bars) { let s = ''; for (let i = 0; i < 7; i++) { const x = 4 + i * 62, h = A.band[i] * 70, th = S.bands[i].thr; s += '<rect x="' + x + '" y="' + (80 - h).toFixed(1) + '" width="54" height="' + h.toFixed(1) + '" fill="' + (i === S.band ? '#FFB43A' : '#7CFF6B') + '"/><line x1="' + x + '" x2="' + (x + 54) + '" y1="' + (80 - th * 70).toFixed(1) + '" y2="' + (80 - th * 70).toFixed(1) + '" stroke="#FF4FA0" stroke-width="1.5" stroke-dasharray="4 3"/><text x="' + (x + 27) + '" y="89" text-anchor="middle" fill="#9A937F" font-size="9" font-weight="800">' + BANDS[i] + '</text>'; } bars.innerHTML = s; }
    if (ui.featEls && root.querySelector('.feat')) { const F = ui.featEls, p = (x) => Math.round(x * 100); F.RMS.textContent = p(A.rms); F.PEAK.textContent = p(A.peak); F.BEAT.textContent = A.beat > 0.5 ? '●' : '○'; F.BPM.textContent = A.bpm || '—';
      F.ONSET.textContent = A.onset > 0.5 ? '●' : '○'; F.CENTROID.textContent = p(A.centroid); F.FLUX.textContent = p(A.flux); F.WIDTH.textContent = p(A.width); F.PHASE.textContent = p(A.phase); F.LOUD.textContent = p(A.loud); F.ZCR.textContent = p(A.zcr); F.LFO.textContent = p(A.lfo); }
    root.querySelectorAll('[data-lv]').forEach((e) => (e.style.width = Math.round(A.band[+e.getAttribute('data-lv')] * 60) + 'px'));
    root.querySelectorAll('[data-mo]').forEach((e) => { const s = modState[+e.getAttribute('data-mo')]; e.style.width = Math.round(Math.abs((s && s.out) || 0) * 50) + 'px'; });
    if (ui.eqSt) ui.eqSt.textContent = eqErr ? '✕ ' + eqErr : eqProg.length ? '✓ ' + eqProg.length + ' line' + (eqProg.length > 1 ? 's' : '') + ' running' : 'no equations';
    if (ui.knobs && S.tab === 'VISUALS') for (const k of ui.knobs) k.__upd();
    ui.graph(root);
  };
  // routing graph: I/O inputs -> analysis -> matrix -> engines -> layers -> output, links light with activity
  ui.graph = function (root) {
    const g = root.querySelector('svg.route'); if (!g) return; const c = S.cur; let s = '', links = '';
    const colm = (x, title, items, cl, val) => { s += '<text x="' + x + '" y="18" fill="#9A937F" font-family="Barlow Condensed" font-weight="800" font-size="12" letter-spacing="1.5">' + title + '</text>';
      const n = Math.max(items.length, 1), step = Math.min(30, 262 / n); return items.map((tt, i) => { const y = 28 + i * step, h = step - 4, a = val ? clamp(val(i), 0, 1) : 0;
        s += '<rect x="' + x + '" y="' + y + '" width="140" height="' + h + '" rx="3" fill="#13230F" stroke="' + cl + '" stroke-width="1.4"/>' + (a ? '<rect x="' + x + '" y="' + (y + h - 3) + '" width="' + (140 * a).toFixed(1) + '" height="3" fill="' + cl + '"/>' : '') +
          '<text x="' + (x + 7) + '" y="' + (y + h / 2 + 4) + '" fill="' + cl + '" font-family="Barlow Condensed" font-weight="800" font-size="' + (h < 18 ? 10 : 12) + '">' + tt + '</text>'; return [x, y + h / 2]; }); };
    const srcs = SRC.filter((x) => x !== 'RANDOM' && x !== 'LFO');
    const I = colm(8, 'I/O IN', ['AUDIO OUT L / R'].concat(cam.video ? ['CAMERA'] : []), '#C9C2AE');
    const Aa = colm(205, 'ANALYSIS', srcs, '#7CFF6B', (i) => srcVal(srcs[i]));
    const Mm = colm(415, 'MOD MATRIX', c.mods.map((m, i) => (i + 1) + ' ' + m.src + ' → ' + DI[m.dst][1]), '#FFB43A', (i) => Math.abs((modState[i] && modState[i].out) || 0));
    const used = [...new Set(c.layers.map((l) => l.eng))]; const E = colm(625, 'ENGINES', used, '#36C5F0');
    const Ly = colm(835, 'LAYERS → SCREEN', c.layers.map((l, i) => 'L' + (i + 1) + ' ' + l.obj + ' · ' + l.blend), '#FF4FA0', (i) => c.layers[i].op * (c.layers[i].on ? 1 : 0));
    const ln = (a, b, cl, o) => { links += '<path d="M' + (a[0] + 140) + ' ' + a[1] + ' C ' + (a[0] + 175) + ' ' + a[1] + ', ' + (b[0] - 35) + ' ' + b[1] + ', ' + b[0] + ' ' + b[1] + '" fill="none" stroke="' + cl + '" stroke-width="1.6" opacity="' + o + '"/>'; };
    Aa.forEach((p) => ln(I[0], p, '#C9C2AE', 0.3));
    c.mods.forEach((m, i) => { const j = srcs.indexOf(m.src); if (j >= 0 && Mm[i]) ln(Aa[j], Mm[i], '#7CFF6B', m.on ? 0.4 + 0.6 * Math.abs((modState[i] && modState[i].out) || 0) : 0.1); if (Mm[i]) E.forEach((e) => ln(Mm[i], e, '#FFB43A', m.on ? 0.35 : 0.08)); });
    c.layers.forEach((l, i) => { const k = used.indexOf(l.eng); if (k >= 0) ln(E[k], Ly[i], '#36C5F0', l.on ? 0.8 : 0.15); });
    g.innerHTML = links + s;
  };
  window.TofalosVisual = { S, A, ui, ENG, save, rebuild: () => { const h = document.querySelector('tf-vis'); if (h && h.__mode) ui.build(h, h.__mode); }, generate, mutate, randomNow, rollAnalysis, rollRhythm, compileEq, factory: FACTORY, banks: BANK_ALL, library: LIBRARY };
  requestAnimationFrame(tick);
})();
