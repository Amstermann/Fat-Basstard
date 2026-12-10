// ---- TOFALOS RACK · INSTRUMENT device (20): sound categories that steer RANDOM.
// Pick one or more of the 22 main categories (COMPACT grid, or the FULL column with subcategories on the right) and
// RANDOM builds a new sound of that kind on the Tofalos engine. Each category is a profile made from Geo's three
// traits: 1 tone (waves, filter, drive, layers), 2 time (amp + filter envelopes), 3 playing (glide, vibrato,
// velocity, movement). Subcategory names add their own flavour by keyword (Reese, Acid, Sub, Pluck, Vocal ...), and the
// tag filters (Character, Synthesis, Polyphony, Movement, Complexity, Articulation, Era, Genre, Timbre, Performance) are a
// separate taxonomy that bends any category. UI in a shadow root under <tf-ins>, like the VISUAL device.
(function () {
  'use strict';
  const R = Math.random, rr = (a, b) => a + (b - a) * R(), ri = (a, b) => Math.round(rr(a, b)), pick = (a) => a[Math.floor(R() * a.length)], chance = (p) => R() < p;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const L = (s) => s.split('|');
  // ---- the 22 main categories, their subcategories and the three defining traits (from Geo's table)
  const CATS = [
    ['BASS', L('Analog Bass|Digital Bass|Sub Bass|Deep Bass|Low Bass|Mid Bass|Reese Bass|Wobble Bass|Growl Bass|Neuro Bass|Distorted Bass|FM Bass|Acid Bass|303-Style Bass|Synth Bass|Ladder Bass|Vintage Bass|Electric Bass|Acoustic Bass|Fingered Bass|Picked Bass|Slap Bass|Fretless Bass|Upright Bass|Fuzz Bass|Muted Bass|Plucked Bass|Resonant Bass|Percussive Bass|Sequence Bass|Arpeggiated Bass|Moving Bass|Talking Bass|Formant Bass|Metallic Bass|Industrial Bass|Techno Bass|Psy Bass|Hardstyle Bass|Dubstep Bass|Drum & Bass Bass|Cinematic Bass|Experimental Bass'),
      ['Strong fundamental, harmonic density, low-frequency energy', 'Fast attack, controlled decay, tight sustain, short release', 'Mono / poly, glide, velocity response, note priority']],
    ['LEADS', L('Analog Lead|Digital Lead|Mono Lead|Poly Lead|Soft Lead|Bright Lead|Warm Lead|Vintage Lead|Modern Lead|Fat Lead|Detuned Lead|Unison Lead|Supersaw Lead|Trance Lead|Techno Lead|Acid Lead|EDM Lead|Electro Lead|Synthwave Lead|Retro Lead|FM Lead|PWM Lead|Sync Lead|Wavetable Lead|Distorted Lead|Screaming Lead|Plucked Lead|Portamento Lead|Glide Lead|Expressive Lead|MPE Lead|Solo Lead|Sequence Lead|Experimental Lead'),
      ['Prominent harmonics, bright presence, focused midrange', 'Fast attack, sustained body, expressive release', 'Portamento, vibrato, pitch bend, aftertouch']],
    ['PADS', L('Analog Pad|Digital Pad|Warm Pad|Dark Pad|Soft Pad|Bright Pad|Atmospheric Pad|Ambient Pad|Cinematic Pad|Evolving Pad|Moving Pad|Textural Pad|Ethereal Pad|Dream Pad|Choir Pad|Vocal Pad|String Pad|Brass Pad|Orchestral Pad|Synth Pad|Vintage Pad|Analog String Pad|Detuned Pad|Unison Pad|Granular Pad|Wavetable Pad|FM Pad|Drone Pad|Rhythmic Pad|Pulsating Pad|Shimmer Pad|Frozen Pad|Dark Ambient Pad|Noise Pad|Experimental Pad'),
      ['Wide spectrum, soft harmonics, layered detuning', 'Slow attack, evolving modulation, long release', 'Polyphony, velocity expression, modulation control']],
    ['KEYS', L('Acoustic Piano|Grand Piano|Upright Piano|Electric Piano|Tine Piano|Reed Piano|Clavinet|Harpsichord|Celesta|Toy Piano|Prepared Piano|FM Piano|Digital Piano|Synth Piano|Analog Keys|Digital Keys|Vintage Keys|Soft Keys|Bright Keys|Dark Keys|Bell Keys|Mallet Keys|Organ Keys|Plucked Keys|Electric Keys|Hybrid Keys|Layered Keys|Atmospheric Keys|Experimental Keys'),
      ['Defined transient, harmonic body, recognisable tonal character', 'Sharp attack, natural decay, variable sustain', 'Velocity layers, key tracking, release response']],
    ['PLUCKS', L('Analog Pluck|Digital Pluck|Synth Pluck|Acoustic Pluck|String Pluck|Bell Pluck|Mallet Pluck|Short Pluck|Soft Pluck|Bright Pluck|Dark Pluck|Muted Pluck|Metallic Pluck|FM Pluck|Trance Pluck|House Pluck|Techno Pluck|EDM Pluck|Tropical Pluck|Organic Pluck|Ethnic Pluck|Hybrid Pluck|Arpeggiated Pluck|Sequence Pluck|Percussive Pluck|Resonant Pluck|Cinematic Pluck'),
      ['Sharp transient, bright harmonics, resonant body', 'Instant attack, rapid decay, minimal sustain', 'Velocity sensitivity, damping, note articulation']],
    ['ARPEGGIOS', L('Up|Down|Up & Down|Random|As Played|Octave Arpeggio|Chord Arpeggio|Rhythmic Arpeggio|Gated Arpeggio|Pulsating Arpeggio|Melodic Arpeggio|Bass Arpeggio|Lead Arpeggio|Pluck Arpeggio|Trance Arpeggio|Techno Arpeggio|Acid Arpeggio|Sequence Arpeggio|Polyphonic Arpeggio|Polyrhythmic Arpeggio|Euclidean Arpeggio|Generative Arpeggio|Experimental Arpeggio'),
      ['Repeating pitched notes, defined tonal pattern, harmonic movement', 'Rhythmic repetition, gate length, note density', 'Direction, rate, octave range, synchronisation']],
    ['SEQUENCES', L('Bass Sequence|Lead Sequence|Synth Sequence|Arpeggiated Sequence|Rhythmic Sequence|Melodic Sequence|Harmonic Sequence|Percussive Sequence|Gated Sequence|Pulsating Sequence|Analog Sequence|Digital Sequence|Modular Sequence|Step Sequence|Random Sequence|Generative Sequence|Euclidean Sequence|Polyrhythmic Sequence|Minimal Sequence|Berlin Sequence|Techno Sequence|Trance Sequence|Acid Sequence|Cinematic Sequence|Evolving Sequence'),
      ['Repeating tonal patterns, evolving timbre, rhythmic modulation', 'Step progression, pattern length, modulation cycles', 'Step control, probability, ratcheting, synchronisation']],
    ['STRINGS', L('Violin|Viola|Cello|Double Bass|String Ensemble|Solo Strings|Chamber Strings|Orchestral Strings|Symphonic Strings|Pizzicato Strings|Spiccato Strings|Staccato Strings|Legato Strings|Tremolo Strings|Trill Strings|Sustained Strings|Marcato Strings|Muted Strings|Synthetic Strings|Analog Strings|Digital Strings|Vintage Strings|Cinematic Strings|String Pad|String Swells|String Textures'),
      ['Harmonic richness, bowed resonance, ensemble character', 'Bow attack, sustained energy, natural release', 'Legato, vibrato, tremolo, bowing articulation']],
    ['BRASS', L('Trumpet|Trombone|French Horn|Tuba|Flugelhorn|Brass Ensemble|Orchestral Brass|Synth Brass|Analog Brass|Digital Brass|Vintage Brass|Fat Brass|Soft Brass|Bright Brass|Muted Brass|Staccato Brass|Sustained Brass|Brass Section|Brass Swells|Brass Hits|Brass Stabs|Cinematic Brass|Hybrid Brass'),
      ['Strong upper harmonics, resonant formants, powerful midrange', 'Breath attack, dynamic sustain, release fall-off', 'Tonguing, velocity, pitch bend, expression']],
    ['WOODWINDS', L('Flute|Piccolo|Alto Flute|Bass Flute|Clarinet|Bass Clarinet|Oboe|English Horn|Bassoon|Contrabassoon|Saxophone|Soprano Sax|Alto Sax|Tenor Sax|Baritone Sax|Pan Flute|Recorder|Whistle|Harmonica|Synth Woodwinds|Ethnic Woodwinds|Cinematic Woodwinds'),
      ['Breath noise, harmonic structure, formant resonance', 'Breath onset, sustained airflow, natural decay', 'Breath pressure, vibrato, legato, articulation']],
    ['CHOIR & VOICE', L("Choir|Male Choir|Female Choir|Mixed Choir|Children's Choir|Gregorian Choir|Sacred Choir|Opera Choir|Vocal Ensemble|Solo Male Voice|Solo Female Voice|Vocal Pad|Vocal Synth|Synthetic Voice|Formant Voice|Talkbox|Vocoder|Robotic Voice|Chants|Spoken Voice|Breaths|Whispers|Vocal Textures|Vocal Effects|Vocal Chops|Vocal Hits|Ethereal Voice|Cinematic Voice"),
      ['Formants, vowel spectrum, vocal harmonics', 'Vocal onset, vowel evolution, breath and release', 'Vowel morphing, expression, legato, phoneme control']],
    ['ORGANS', L('Tonewheel Organ|Drawbar Organ|Transistor Organ|Combo Organ|Pipe Organ|Church Organ|Cathedral Organ|Reed Organ|Harmonium|Electric Organ|Jazz Organ|Rock Organ|Gospel Organ|Rotary Organ|Synth Organ|Vintage Organ|Digital Organ'),
      ['Stable harmonics, additive drawbar structure, minimal transient variation', 'Immediate onset, constant sustain, immediate release', 'Drawbars, percussion, rotary modulation, key tracking']],
    ['BELLS & MALLETS', L('Bell|Tubular Bells|Church Bells|Chimes|Wind Chimes|Glockenspiel|Vibraphone|Marimba|Xylophone|Crotales|Celesta|Music Box|Kalimba|Steel Tongue Drum|Handpan|Gamelan|Gong|Singing Bowl|Crystal Bowl|Metallic Mallets|FM Bells|Digital Bells|Synth Bells|Glass Bells|Ambient Bells|Bell Textures'),
      ['Inharmonic partials, metallic resonance, transient brightness', 'Sharp strike, complex decay, long resonant tail', 'Strike velocity, mallet hardness, damping']],
    ['GUITARS', L('Acoustic Guitar|Classical Guitar|Steel String Guitar|Nylon Guitar|Electric Guitar|Clean Guitar|Crunch Guitar|Distorted Guitar|Overdriven Guitar|Muted Guitar|Palm Muted Guitar|Power Chords|Guitar Harmonics|Guitar Slides|Guitar Plucks|Bass Guitar|Synth Guitar|Electric Sitar|Sitar|Oud|Bouzouki|Mandolin|Banjo|Harp Guitar'),
      ['String harmonics, pick / finger transient, body resonance', 'Pluck or strum attack, natural decay, sympathetic resonance', 'Picking, muting, slides, bends, velocity']],
    ['WORLD & ETHNIC', L('Oud|Saz|Baglama|Bouzouki|Kanun|Qanun|Koto|Shamisen|Guzheng|Erhu|Dizi|Shakuhachi|Sheng|Pipa|Sitar|Sarod|Tanpura|Tabla|Bansuri|Duduk|Zurna|Ney|Santur|Tar|Setar|Balalaika|Berimbau|Mbira|Kalimba|Didgeridoo|Steelpan|Charango|Panpipes|Native Flute|Bagpipes|Accordion|Concertina|Hurdy Gurdy|Ethnic Percussion|World Textures'),
      ['Distinctive instrument resonances, characteristic harmonics, non-Western timbres', 'Instrument-specific attacks, decays and sustains', 'Ornamentation, pitch bends, playing techniques, microtuning']],
    ['DRUMS & PERCUSSION', L('Acoustic Kick|Electronic Kick|Synth Kick|Acoustic Snare|Electronic Snare|Clap|Rimshot|Side Stick|Closed Hi-Hat|Open Hi-Hat|Pedal Hi-Hat|Cymbal|Ride|Crash|China Cymbal|Splash Cymbal|Tom|Timpani|Congas|Bongos|Timbales|Djembe|Tabla|Taiko|Frame Drum|Darbuka|Doumbek|Tambourine|Shaker|Maracas|Cowbell|Woodblock|Claves|Triangle|Guiro|Cabasa|Agogo|Castanets|Finger Cymbals|Hand Percussion|Orchestral Percussion|Industrial Percussion|Metallic Percussion|Electronic Percussion|Percussion Loops'),
      ['Transient spectrum, noise content, resonant body', 'Extremely fast attack, short or complex decay, no sustain', 'Strike velocity, hit variation, round robin, choke groups']],
    ['SOUND EFFECTS', L('Risers|Downlifters|Uplifters|Impacts|Hits|Drops|Sweeps|Whooshes|Transitions|Noise Sweeps|Noise Bursts|Stingers|Braams|Booms|Explosions|Crashes|Glitches|Glitch Hits|Reverses|Reversed Sounds|Scratches|Zaps|Lasers|Sci-Fi Effects|Futuristic Effects|Mechanical Effects|Industrial Effects|Digital Effects|Cinematic Effects|Horror Effects|Tension Effects|Atmospheric Effects|Trailer Effects'),
      ['Spectral movement, noise, harmonic or inharmonic parts', 'Sweeps, impacts, reverses, evolving envelopes', 'Triggering, modulation, direction, randomisation']],
    ['DRONES & TEXTURES', L('Drones|Ambient Drones|Dark Drones|Harmonic Drones|Tonal Drones|Atonal Drones|Evolving Textures|Organic Textures|Metallic Textures|Noise Textures|Granular Textures|Spectral Textures|Atmospheric Textures|Cinematic Textures|Industrial Textures|Frozen Textures|Glitch Textures|Experimental Textures|Microtonal Textures|Field Recording Textures|Soundscape|Sound Mass|Noise Beds|Resonant Textures'),
      ['Sustained spectral content, noise and harmonic relationships', 'Long duration, slow evolution, continuous modulation', 'Crossfading, morphing, modulation depth, random movement']],
    ['AMBIENT & CINEMATIC', L('Ambient|Dark Ambient|Space Ambient|Drone Ambient|Ethereal|Atmospheric|Cinematic|Orchestral|Hybrid Orchestral|Epic|Emotional|Dramatic|Suspense|Tension|Horror|Thriller|Mystery|Sci-Fi|Fantasy|Documentary|Underwater|Space|Nature|Meditation|Meditation Bells|Soundscape|Evolving Atmospheres'),
      ['Layered spectral depth, spatial character, evolving harmonics', 'Long transitions, swells, evolving layers', 'Expression, morphing, velocity, macro automation']],
    ['EXPERIMENTAL', L('Granular|Spectral|Additive|Subtractive|FM|Wavetable|Physical Modeling|Karplus-Strong|Modal Synthesis|Phase Distortion|Ring Modulation|Frequency Shifting|Waveshaping|Bitcrushing|Glitch|Circuit Bent|Chaotic|Generative|Randomized|Microtonal|Inharmonic|Noisy|Unstable|Feedback|Self-Oscillating|Fractal|Resynthesized|Spectral Morphing|Granular Clouds'),
      ['Unconventional spectra, nonlinear harmonics, unpredictable timbre', 'Chaotic evolution, irregular modulation, unstable envelopes', 'Randomisation, feedback, modulation routing, parameter interaction']],
    ['MULTIS & LAYERS', L('Multis|Layers|Splits|Combi Presets|Performance|Macro Presets|Stacked Layers|Octave Layers|Detuned Layers|Bass + Lead|Pad + Pluck|Morphing Presets'),
      ['Multiple timbres, complementary frequency ranges, layered spectra', 'Independent envelope behaviour, synchronised or offset evolution', 'Layer switching, splits, velocity zones, crossfading']],
    ['TEMPLATES & INIT', L('Init Preset|Template|Default|Tutorial|Demo|Showcase|Velocity Sensitive|Generative Presets|Random Presets'),
      ['Neutral oscillator output, unprocessed signal, configurable spectrum', 'Default envelope behaviour, neutral modulation', 'Full parameter access, initialisation, unrestricted routing']],
  ];
  const SHORT = { 'CHOIR & VOICE': 'CHOIR · VOICE', 'BELLS & MALLETS': 'BELLS · MALLETS', 'WORLD & ETHNIC': 'WORLD · ETHNIC', 'DRUMS & PERCUSSION': 'DRUMS · PERC', 'SOUND EFFECTS': 'SOUND FX', 'DRONES & TEXTURES': 'DRONES · TEXTURES', 'AMBIENT & CINEMATIC': 'AMBIENT · CINEMATIC', 'MULTIS & LAYERS': 'MULTIS · LAYERS', 'TEMPLATES & INIT': 'TEMPLATES · INIT' };
  // ---- tag filters: a separate taxonomy, any number can be on, they bend whatever category is chosen
  const TAGS = [['CHARACTER', L('Warm|Dark|Bright|Soft|Aggressive|Fat|Thin')], ['SYNTHESIS', L('Analog|FM|Wavetable|Granular|Additive|Sample')], ['POLYPHONY', L('Mono|Poly|Legato')],
    ['MOVEMENT', L('Static|Animated|Evolving|Rhythmic')], ['COMPLEXITY', L('Simple|Intermediate|Complex')], ['ARTICULATION', L('Plucked|Bowed|Struck|Sustained')], ['ERA', L("70s|80s|90s|Modern")],
    ['GENRE', L('Techno|Trance|House|Industrial|Ambient|Dubstep|Drum & Bass|Synthwave|Hardstyle|Psytrance|Cinematic|Experimental')], ['TIMBRE', L('Harmonic|Inharmonic|Noisy|Metallic|Organic')],
    ['PERFORMANCE', L('Velocity|Aftertouch|MPE|Mod Wheel')]];

  // ---- patch building on real values (P = design id -> real value; env in ms)
  const D = (id) => DEFS.find((d) => d[0] === id);
  const WAVES = D('wave')[9], WI = (n) => WAVES.indexOf(n), FM_ = D('fmode')[9], FI = (n) => FM_.indexOf(n), DT = D('dtype')[9];
  const FX = ['cr', 'ps', 'cb', 'rm', 'rv', 'st', 'gt', 'rf', 'cu', 'rvs', 'dd', 'dl', 'tb', 'fl', 'dc', 'ch', 'ph', 'ott'];
  function base() {   // every sound starts from the defaults, every effect off
    const P = {}; for (const d of DEFS) P[d[0]] = d[3] === 'f' ? d[6] : d[3] === 'k' ? d[6] : d[6];
    for (const f of FX) P[f + 'On'] = 0; P.cpOn = 0;
    P.amp = { dl: 0, at: 5, ho: 0, de: 400, su: 0.7, re: 200, ac: 0, dc: 1, rc: 1, vel: 0.3 }; P.filt = { at: 3, de: 300, su: 0.4, re: 200 };
    return P;
  }
  const env = (P, at, de, su, re) => Object.assign(P.amp, { at, de, su, re });
  const fenv = (P, at, de, su, re) => Object.assign(P.filt, { at, de, su, re: re == null ? P.filt.re : re });
  const fx = (P, k, o) => { P[k + 'On'] = 1; Object.assign(P, o || {}); };
  const reverb = (P, size, mix) => fx(P, 'rv', { rvSize: size, rvDamp: rr(20, 60), rvMix: mix });
  // per category: tone, time and playing, each with some random spread
  const PROFILE = {
    BASS(P) { P.wave = WI(pick(['SAW', 'SQR', 'PULSE', 'SUPER', 'SHARK', 'FM'])); P.unison = ri(1, 3); P.detune = rr(0, 14); P.cutoff = rr(150, 900); P.res = rr(5, 40); P.drive = rr(10, 45); P.dtype = ri(0, 2);
      P.subLevel = rr(70, 100); P.subOct = 0; P.split = rr(90, 160); P.midLevel = rr(50, 70); env(P, rr(1, 8), rr(150, 600), rr(0.6, 0.9), rr(30, 150)); fenv(P, rr(1, 5), rr(80, 400), rr(0.1, 0.4)); P.fenvAmt = rr(1, 3);
      P.porta = chance(0.5) ? 1 : 0; P.glide = rr(30, 120); P.velCut = rr(0, 1.5); P.ottOn = 1; P.ottDepth = rr(20, 50); },
    LEADS(P) { P.wave = WI(pick(['SAW', 'SQR', 'SUPER', 'SYNC', 'PWM'])); P.unison = ri(3, 7); P.detune = rr(10, 30); P.cutoff = rr(1500, 8000); P.res = rr(10, 35); P.drive = rr(5, 30); P.subLevel = rr(10, 40);
      env(P, rr(2, 15), rr(200, 800), rr(0.7, 1), rr(150, 500)); fenv(P, rr(2, 10), rr(200, 600), rr(0.4, 0.7)); P.fenvAmt = rr(0.5, 2); P.porta = chance(0.6) ? 1 : 0; P.glide = rr(60, 200);
      P.vibDepth = rr(5, 25); P.vibRate = rr(4, 6.5); if (chance(0.6)) fx(P, 'dl', { dlDiv: rr(0.3, 0.7), dlFb: rr(20, 45), dlMix: rr(15, 30) }); reverb(P, rr(30, 60), rr(10, 25)); },
    PADS(P) { P.wave = WI(pick(['SUPER', 'SAW', 'PWM', 'WTABLE', 'TRI'])); P.unison = ri(5, 7); P.detune = rr(15, 40); P.width = rr(80, 100); P.cutoff = rr(800, 4000); P.res = rr(0, 20); P.drive = rr(0, 10); P.subLevel = rr(0, 30);
      env(P, rr(600, 2000), rr(800, 3000), rr(0.7, 1), rr(2000, 8000)); fenv(P, rr(500, 2000), rr(1000, 3000), rr(0.5, 0.9)); P.fenvAmt = rr(0.3, 1.5);
      P.lfoSync = 0; P.lfoRate = rr(0.1, 0.6); P.lfoDepth = rr(0.2, 0.8); P.lfoFade = rr(500, 3000); fx(P, 'ch', { chRate: rr(0.2, 0.8), chDepth: rr(30, 60), chMix: rr(25, 45) }); reverb(P, rr(70, 95), rr(30, 50)); P.ottOn = 0; },
    KEYS(P) { P.wave = WI(pick(['TRI', 'SINE', 'SQR', 'FM', 'PULSE'])); P.unison = ri(1, 2); P.detune = rr(0, 8); P.cutoff = rr(2000, 7000); P.res = rr(0, 15); P.drive = rr(0, 15); P.subLevel = rr(10, 40);
      env(P, rr(1, 5), rr(600, 2000), rr(0.2, 0.5), rr(300, 900)); fenv(P, rr(1, 4), rr(300, 900), rr(0.2, 0.4)); P.fenvAmt = rr(1, 2); P.velCut = rr(1, 2); P.amp.vel = rr(0.5, 0.9); reverb(P, rr(30, 55), rr(12, 25)); P.ottOn = 0; },
    PLUCKS(P) { P.wave = WI(pick(['SAW', 'SQR', 'PULSE', 'SUPER'])); P.unison = ri(1, 5); P.detune = rr(5, 20); P.cutoff = rr(400, 1500); P.res = rr(10, 40); P.fenvAmt = rr(2.5, 4); fenv(P, 0, rr(80, 250), 0, 100);
      env(P, rr(0, 2), rr(150, 450), rr(0, 0.1), rr(100, 300)); P.subLevel = rr(10, 50); fx(P, 'dl', { dlDiv: rr(0.3, 0.7), dlFb: rr(25, 50), dlMix: rr(15, 30) }); reverb(P, rr(30, 60), rr(15, 30)); },
    ARPEGGIOS(P) { PROFILE.PLUCKS(P); P.arpOn = 1; P.arpMode = ri(0, 17); P.arpRate = pick([1, 3, 3, 4, 5]); P.arpOct = ri(0, 2); P.arpGate = rr(30, 70); },
    SEQUENCES(P) { (chance(0.5) ? PROFILE.BASS : PROFILE.PLUCKS)(P); P.arpOn = 1; P.arpMode = pick([0, 6, 7, 17]); P.arpRate = pick([3, 4, 5]); P.lfoSync = 1; P.lfoDiv = pick([2, 3, 5]); P.lfoDepth = rr(0.5, 2);
      if (chance(0.6)) fx(P, pick(['gt', 'cu']), { gtRate: rr(0.3, 0.9), gtDepth: rr(60, 100), cuRate: rr(0.4, 1), cuDuty: rr(30, 70) }); },
    STRINGS(P) { P.wave = WI(pick(['SUPER', 'SAW'])); P.unison = ri(5, 7); P.detune = rr(10, 25); P.cutoff = rr(1500, 5000); P.res = rr(0, 15); P.subLevel = rr(0, 25); env(P, rr(200, 900), rr(500, 1200), rr(0.85, 1), rr(600, 2000));
      fenv(P, rr(200, 700), rr(800, 2000), rr(0.6, 0.9)); P.fenvAmt = rr(0.3, 1); P.vibDepth = rr(10, 20); P.vibRate = rr(4.5, 6); fx(P, 'ch', { chMix: rr(20, 35) }); reverb(P, rr(60, 90), rr(30, 45)); P.ottOn = 0; },
    BRASS(P) { P.wave = WI(pick(['SAW', 'SUPER'])); P.unison = ri(2, 5); P.detune = rr(5, 15); P.cutoff = rr(600, 1500); P.res = rr(5, 20); P.drive = rr(10, 30); P.fenvAmt = rr(1.5, 3); fenv(P, rr(30, 150), rr(300, 700), rr(0.4, 0.6));
      env(P, rr(20, 80), rr(300, 800), rr(0.75, 0.95), rr(200, 400)); P.vibDepth = rr(0, 12); P.velCut = rr(1, 2.5); reverb(P, rr(40, 70), rr(15, 30)); },
    WOODWINDS(P) { P.wave = WI(pick(['TRI', 'SINE', 'PULSE'])); P.pw = rr(20, 40); P.unison = 1; P.noise = rr(5, 20); P.cutoff = rr(1500, 4000); P.res = rr(5, 25); P.subLevel = rr(0, 20); env(P, rr(40, 120), rr(300, 800), rr(0.85, 1), rr(150, 300));
      fenv(P, rr(40, 120), rr(300, 600), rr(0.6, 0.9)); P.fenvAmt = rr(0.3, 1); P.vibDepth = rr(10, 25); P.vibRate = rr(4.5, 5.5); P.porta = 1; P.glide = rr(30, 90); reverb(P, rr(40, 70), rr(15, 30)); P.ottOn = 0; },
    'CHOIR & VOICE'(P) { P.wave = WI(pick(['SAW', 'SUPER', 'FORMNT'])); P.unison = ri(3, 7); P.detune = rr(8, 20); P.fmode = FI('VOWEL'); P.cutoff = rr(600, 2500); P.res = rr(20, 50); env(P, rr(300, 900), rr(800, 1500), rr(0.8, 1), rr(800, 2000));
      fx(P, 'tb', { tbVowel: R(), tbShift: rr(-4, 4), tbMix: rr(40, 80) }); P.vibDepth = rr(8, 18); P.lfoSync = 0; P.lfoRate = rr(0.1, 0.4); P.lfoDepth = rr(0.1, 0.4); reverb(P, rr(70, 95), rr(30, 50)); P.ottOn = 0; },
    ORGANS(P) { P.wave = WI(pick(['SQR', 'SINE', 'PULSE', 'TRI'])); P.unison = 1; P.subOsc = rr(40, 80); P.obLevel = rr(20, 60); P.obWave = WI('SINE'); P.obOct = 1; P.cutoff = rr(4000, 12000); P.res = 0; P.fenvAmt = 0;
      env(P, rr(0, 3), 400, 1, rr(10, 40)); if (chance(0.7)) fx(P, 'fl', { flRate: rr(4, 7), flFb: rr(0, 20), flMix: rr(25, 50) }); reverb(P, rr(40, 80), rr(10, 25)); P.ottOn = 0; },
    'BELLS & MALLETS'(P) { P.wave = WI(pick(['SINE', 'TRI', 'FM'])); P.obWave = WI('SINE'); P.obLevel = rr(30, 70); P.obOct = ri(1, 2); P.obSemi = pick([0, 5, 7, 7, 12]); P.obFine = rr(-20, 20); P.obFm = rr(1, 3); P.ring = rr(10, 50);
      P.cutoff = rr(3000, 12000); env(P, rr(0, 2), rr(1000, 4000), rr(0, 0.1), rr(1500, 4000)); P.fenvAmt = rr(0.5, 2); fenv(P, 0, rr(200, 800), 0.2); reverb(P, rr(50, 85), rr(25, 40)); P.ottOn = 0; },
    GUITARS(P) { P.wave = WI(pick(['SAW', 'PULSE', 'SQR'])); P.pw = rr(20, 45); P.unison = ri(1, 3); P.detune = rr(3, 10); P.cutoff = rr(1500, 4000); P.res = rr(5, 25); env(P, rr(0, 3), rr(600, 1800), rr(0.1, 0.4), rr(150, 400));
      fenv(P, 0, rr(150, 500), 0.2); P.fenvAmt = rr(1, 2.5); if (chance(0.5)) fx(P, 'cb', { cbFreq: rr(200, 800), cbFb: rr(40, 80), cbMix: rr(15, 35) }); reverb(P, rr(30, 60), rr(10, 25)); },
    'WORLD & ETHNIC'(P) { (chance(0.5) ? PROFILE.PLUCKS : PROFILE.WOODWINDS)(P); P.wave = WI(pick(['SAW', 'PULSE', 'FORMNT', 'TRI'])); P.fmode = pick([FI('PEAK'), FI('BP12'), FI('LP24')]); P.porta = 1; P.glide = rr(40, 140);
      P.vibDepth = rr(10, 35); if (chance(0.4)) fx(P, 'cb', { cbFreq: rr(300, 1200), cbFb: rr(30, 70), cbMix: rr(15, 30) }); P.scale = pick([13, 17, 19, 21, 23]); },
    'DRUMS & PERCUSSION'(P) { P.wave = WI(pick(['SINE', 'TRI'])); P.unison = 1; P.penv = rr(12, 24); P.penvDec = rr(20, 80); P.noise = rr(0, 60); P.subLevel = rr(40, 100); P.cutoff = rr(2000, 12000); P.res = rr(0, 20);
      env(P, 0, rr(60, 400), 0, rr(30, 100)); fenv(P, 0, rr(30, 150), 0); P.fenvAmt = rr(1, 3); P.drive = rr(10, 50); P.porta = 0; P.ottOn = 1; },
    'SOUND EFFECTS'(P) { P.wave = WI(pick(['SAW', 'SUPER', 'RANDOM', 'DIGI', 'FM'])); P.noise = rr(20, 80); P.penv = rr(-24, 24); P.penvDec = rr(200, 2000); P.fenvAmt = pick([-4, -3, 3, 4]); fenv(P, rr(200, 2000), rr(500, 3000), rr(0, 0.5));
      env(P, rr(0, 1500), rr(500, 3000), rr(0.2, 0.8), rr(800, 4000)); P.lfoSync = 0; P.lfoRate = rr(0.2, 8); P.lfoDepth = rr(0.5, 3); P.lfoShape = ri(0, 6); reverb(P, rr(60, 95), rr(25, 50)); if (chance(0.4)) fx(P, 'rvs', { rvsMix: rr(30, 70) }); },
    'DRONES & TEXTURES'(P) { P.wave = WI(pick(['SUPER', 'WTABLE', 'RANDOM', 'SAW'])); P.unison = ri(4, 7); P.detune = rr(15, 45); P.noise = rr(0, 25); P.cutoff = rr(300, 2500); P.res = rr(10, 40);
      env(P, rr(1500, 4000), 2000, 1, rr(5000, 15000)); P.lfoSync = 0; P.lfoRate = rr(0.05, 0.3); P.lfoDepth = rr(0.3, 1.2); P.lfoFade = rr(1000, 5000); if (chance(0.5)) fx(P, pick(['cb', 'rm']), { cbFreq: rr(60, 400), cbFb: rr(50, 85), cbMix: rr(20, 40), rmFreq: rr(20, 300), rmMix: rr(15, 35) });
      reverb(P, rr(85, 100), rr(40, 60)); P.ottOn = 0; },
    'AMBIENT & CINEMATIC'(P) { PROFILE.PADS(P); env(P, rr(1000, 3000), 2000, rr(0.8, 1), rr(4000, 12000)); reverb(P, rr(85, 100), rr(40, 60)); if (chance(0.5)) fx(P, 'dd', { ddTime: rr(0.4, 1), ddFb: rr(40, 75), ddTone: rr(800, 3000) });
      if (chance(0.4)) fx(P, 'ps', { psSemi: 12, psMix: rr(15, 35) }); },
    EXPERIMENTAL(P) { P.wave = ri(0, 14); P.obWave = ri(0, 14); P.obLevel = rr(0, 80); P.obFm = rr(0, 3); P.ring = rr(0, 80); P.fold = rr(0, 80); P.sync = rr(1, 8); P.ffb = rr(0, 60); P.fmode = ri(0, 14); P.cutoff = rr(100, 10000); P.res = rr(0, 90);
      env(P, rr(0, 1000), rr(50, 3000), R(), rr(30, 5000)); P.lfoShape = pick([5, 6]); P.lfoRate = rr(1, 20); P.lfoDepth = rr(0.5, 3); for (const k of FX) if (chance(0.15)) P[k + 'On'] = 1; },
    'MULTIS & LAYERS'(P) { PROFILE[pick(['BASS', 'LEADS', 'PADS', 'PLUCKS'])](P); P.obWave = ri(0, 14); P.obLevel = rr(50, 100); P.obOct = pick([-1, 1, 2]); P.obFine = rr(-15, 15); P.subLevel = rr(40, 90); },
    'TEMPLATES & INIT'() { /* the neutral starting point: defaults, every effect off */ },
  };
  // subcategory keywords: each word in the name adds its flavour
  const KW = [
    [/sub|deep|low/i, (P) => { P.subLevel = rr(85, 100); P.cutoff *= 0.6; P.wave = chance(0.5) ? WI('SINE') : P.wave; P.unison = 1; }],
    [/reese|detuned|unison|supersaw|fat/i, (P) => { P.wave = WI(chance(0.5) ? 'SUPER' : 'SAW'); P.unison = 7; P.detune = rr(20, 45); }],
    [/wobble|moving|pulsating|rhythmic|gated/i, (P) => { P.lfoSync = 1; P.lfoDiv = pick([2, 3, 4, 5]); P.lfoShape = pick([0, 1, 3]); P.lfoDepth = rr(1, 3); }],
    [/acid|303|resonant/i, (P) => { P.wave = WI(pick(['SAW', 'SQR'])); P.res = rr(60, 95); P.fenvAmt = rr(2.5, 4); fenv(P, 0, rr(100, 300), 0); P.porta = 1; P.glide = rr(50, 120); P.cutoff = rr(250, 800); }],
    [/growl|neuro|distorted|fuzz|industrial|dubstep|screaming|hardstyle|overdriven|crunch|power chords|aggress/i, (P) => { P.drive = rr(50, 90); P.dtype = pick([1, 2, 3, 5]); fx(P, 'dc', { dcDrive: rr(40, 80), dcMix: rr(40, 80) }); }],
    [/fm|metallic|bell|gong|glass|crotales|chimes/i, (P) => { P.obFm = rr(1, 3); P.obOct = ri(1, 2); P.ring = rr(10, 50); }],
    [/talk|formant|vocal|choir|voice|vowel|vocoder|chant/i, (P) => { P.fmode = FI('VOWEL'); fx(P, 'tb', { tbVowel: R(), tbMix: rr(40, 80) }); }],
    [/pluck|plucked|percussive|muted|staccato|pizzicato|spiccato|stab|hit|short|picked|slap|marimba|xylophone|kalimba/i, (P) => { env(P, 0, rr(120, 400), rr(0, 0.15), rr(60, 250)); fenv(P, 0, rr(60, 250), 0); P.fenvAmt = Math.max(P.fenvAmt, rr(2, 3.5)); }],
    [/evolving|textur|drone|frozen|cinematic|atmospher|ambient|swell|ethereal|dream/i, (P) => { P.amp.at = Math.max(P.amp.at, rr(400, 2000)); P.amp.re = Math.max(P.amp.re, rr(2000, 8000)); P.lfoSync = 0; P.lfoRate = rr(0.05, 0.4); P.lfoDepth = rr(0.3, 1); reverb(P, rr(80, 98), rr(35, 55)); }],
    [/soft|warm|mellow/i, (P) => { P.cutoff *= 0.6; P.drive = Math.min(P.drive, 10); P.res = Math.min(P.res, 15); }],
    [/bright|modern|edm|trance/i, (P) => { P.cutoff = Math.min(16000, P.cutoff * 2); P.ottOn = 1; P.ottDepth = rr(30, 60); }],
    [/dark/i, (P) => { P.cutoff *= 0.45; }],
    [/analog|vintage|ladder|retro|synthwave|70s|80s/i, (P) => { P.drift = rr(15, 40); P.fmode = FI('LP24'); }],
    [/digital|glitch|bitcrush|circuit|8-?bit/i, (P) => { P.wave = WI(pick(['DIGI', 'SQR', 'RANDOM'])); fx(P, 'cr', { crBits: rr(4, 10), crRate: rr(6, 24), crMix: rr(30, 70) }); }],
    [/pwm/i, (P) => { P.wave = WI('PWM'); }], [/sync/i, (P) => { P.wave = WI('SYNC'); P.sync = rr(2, 6); }], [/wavetable|spectral|morph/i, (P) => { P.wave = WI('WTABLE'); }],
    [/glide|portamento|fretless|slide|legato/i, (P) => { P.porta = 1; P.glide = rr(80, 250); }],
    [/noise|breath|whisper|shaker|hat|cymbal|snare|clap|crash|ride|whoosh|sweep/i, (P) => { P.noise = rr(40, 90); P.nzType = ri(0, 3); }],
    [/kick|boom|taiko|tom|timpani|drop|impact|braam/i, (P) => { P.penv = rr(12, 30) * (/drop|downlift/i.test('') ? -1 : 1); P.penvDec = rr(30, 150); P.subLevel = 100; }],
    [/riser|uplifter|rise/i, (P) => { P.amp.at = rr(2000, 6000); P.penv = -rr(12, 24); P.penvDec = rr(2000, 4000); P.fenvAmt = 4; fenv(P, rr(2000, 5000), 3000, 1); }],
    [/downlifter|fall/i, (P) => { P.penv = rr(12, 24); P.penvDec = rr(1500, 3000); P.fenvAmt = -3; }],
    [/reverse/i, (P) => { fx(P, 'rvs', { rvsMix: rr(50, 90) }); }], [/shimmer/i, (P) => { fx(P, 'ps', { psSemi: 12, psMix: rr(20, 40) }); reverb(P, 95, 50); }],
    [/tremolo|trill/i, (P) => { P.lfoSync = 1; P.lfoDiv = 5; P.lfoDepth = rr(0.5, 1.5); }], [/vibra/i, (P) => { P.vibDepth = rr(15, 30); }],
    [/rotary|tonewheel|drawbar/i, (P) => { fx(P, 'fl', { flRate: rr(5, 7), flMix: rr(30, 50) }); }], [/church|cathedral|pipe|sacred|gregorian/i, (P) => { reverb(P, rr(90, 100), rr(40, 60)); }],
    [/arp|sequence|step|berlin|euclid|generative|polyrhythm/i, (P) => { P.arpOn = 1; P.arpRate = pick([3, 4, 5]); P.arpMode = /random|generative/i.test('') ? 7 : ri(0, 17); }],
    [/techno|minimal|hypnotic/i, (P) => { fx(P, 'dl', { dlDiv: 0.55, dlFb: rr(30, 55), dlMix: rr(15, 25) }); }],
    [/psy/i, (P) => { P.res = rr(40, 70); P.fenvAmt = rr(2, 4); fenv(P, 0, rr(60, 150), 0); }],
    [/lead|solo|expressive/i, (P) => { P.vibDepth = Math.max(P.vibDepth, rr(8, 18)); }],
    [/cello|double bass|tuba|bassoon|contra|baritone|bass flute|bass clarinet/i, (P) => { P.subLevel = rr(60, 90); P.cutoff *= 0.7; }],
    [/piccolo|whistle|glockenspiel|music box|toy|celesta|soprano/i, (P) => { P.subLevel = rr(0, 10); P.split = 250; }],
  ];
  const TAGFX = {
    Warm: (P) => { P.cutoff *= 0.7; P.drift = Math.max(P.drift, 15); P.dtype = 2; }, Dark: (P) => { P.cutoff *= 0.45; }, Bright: (P) => { P.cutoff = Math.min(16000, P.cutoff * 2); },
    Soft: (P) => { P.amp.at = Math.max(P.amp.at, 40); P.drive = Math.min(P.drive, 8); P.res = Math.min(P.res, 12); }, Aggressive: (P) => { P.drive = rr(55, 90); P.dtype = 1; P.ottOn = 1; P.ottDepth = rr(50, 80); },
    Fat: (P) => { P.unison = Math.max(P.unison, 5); P.detune = Math.max(P.detune, 18); P.subLevel = Math.max(P.subLevel, 70); }, Thin: (P) => { P.unison = 1; P.subLevel = 0; P.split = 250; },
    Analog: (P) => { P.drift = rr(20, 45); P.fmode = FI('LP24'); }, FM: (P) => { P.wave = WI('FM'); P.obFm = rr(1, 3); }, Wavetable: (P) => { P.wave = WI('WTABLE'); }, Granular: (P) => { fx(P, 'st', { stMix: rr(20, 50) }); P.noise = Math.max(P.noise, 10); },
    Additive: (P) => { P.wave = WI(pick(['SINE', 'TRI'])); P.obWave = WI('SINE'); P.obLevel = rr(30, 60); P.obOct = 1; }, Sample: (P) => { P.wave = WI('DIGI'); fx(P, 'cr', { crBits: rr(8, 12), crRate: rr(16, 32), crMix: 40 }); },
    Mono: (P) => { P.porta = 1; }, Poly: (P) => { P.porta = 0; }, Legato: (P) => { P.porta = 1; P.glide = rr(60, 180); P.amp.legato = true; },
    Static: (P) => { P.lfoDepth = 0; P.vibDepth = 0; }, Animated: (P) => { P.lfoSync = 0; P.lfoRate = rr(1, 4); P.lfoDepth = rr(0.3, 1); }, Evolving: (P) => { P.lfoSync = 0; P.lfoRate = rr(0.05, 0.3); P.lfoDepth = rr(0.4, 1.2); P.lfoFade = rr(1000, 4000); P.amp.at = Math.max(P.amp.at, 300); },
    Rhythmic: (P) => { P.lfoSync = 1; P.lfoDiv = pick([3, 4, 5]); P.lfoDepth = rr(0.8, 2); fx(P, pick(['gt', 'cu']), { gtDepth: 90, cuDuty: 50 }); },
    Simple: (P) => { for (const k of FX) P[k + 'On'] = 0; P.unison = 1; P.obLevel = 0; }, Complex: (P) => { P.obLevel = Math.max(P.obLevel, rr(30, 70)); P.obWave = ri(0, 14); for (const k of ['ch', 'dl', 'rv', 'ph']) if (chance(0.5)) P[k + 'On'] = 1; },
    Plucked: (P) => { env(P, 0, rr(150, 400), 0.05, rr(80, 250)); fenv(P, 0, rr(80, 250), 0); }, Bowed: (P) => { P.amp.at = rr(200, 700); P.amp.su = 0.95; P.vibDepth = rr(10, 20); },
    Struck: (P) => { env(P, 0, rr(800, 3000), 0, rr(800, 2500)); }, Sustained: (P) => { P.amp.su = 1; P.amp.re = Math.max(P.amp.re, 600); },
    '70s': (P) => { P.drift = rr(25, 45); fx(P, 'ph', { phMix: rr(25, 45) }); }, '80s': (P) => { P.wave = WI(pick(['PWM', 'SUPER', 'SQR'])); fx(P, 'ch', { chMix: rr(25, 45) }); reverb(P, 70, 30); },
    '90s': (P) => { P.wave = WI(pick(['SUPER', 'SAW', 'DIGI'])); P.res = Math.max(P.res, rr(30, 60)); }, Modern: (P) => { P.ottOn = 1; P.ottDepth = rr(40, 70); P.wave = WI(pick(['WTABLE', 'SUPER', 'SHARK'])); },
    Techno: (P) => { fx(P, 'dl', { dlDiv: 0.55, dlFb: 40, dlMix: 20 }); P.drive = Math.max(P.drive, 30); }, Trance: (P) => { P.wave = WI('SUPER'); P.unison = 7; fx(P, 'dl', { dlDiv: 0.6, dlFb: 45, dlMix: 25 }); reverb(P, 70, 30); },
    House: (P) => { P.wave = WI(pick(['SAW', 'SQR', 'TRI'])); fx(P, 'ch', { chMix: 25 }); }, Industrial: (P) => { P.drive = rr(60, 95); fx(P, 'cr', { crBits: rr(5, 9), crMix: 40 }); P.ring = rr(10, 40); },
    Ambient: (P) => { P.amp.at = Math.max(P.amp.at, 800); P.amp.re = Math.max(P.amp.re, 5000); reverb(P, 95, 55); }, Dubstep: (P) => { P.lfoSync = 1; P.lfoDiv = pick([2, 3, 5]); P.lfoDepth = rr(1.5, 3); P.drive = rr(60, 90); },
    'Drum & Bass': (P) => { P.wave = WI('SAW'); P.unison = 7; P.detune = rr(20, 35); P.drive = rr(30, 60); }, Synthwave: (P) => { P.drift = 30; P.wave = WI(pick(['SAW', 'PWM'])); fx(P, 'ch', { chMix: 35 }); fx(P, 'dl', { dlMix: 25 }); },
    Hardstyle: (P) => { P.drive = rr(70, 95); P.dtype = 1; P.penv = rr(6, 14); P.penvDec = rr(40, 90); }, Psytrance: (P) => { P.res = rr(50, 80); P.fenvAmt = 3.5; fenv(P, 0, rr(60, 140), 0); },
    Cinematic: (P) => { reverb(P, 98, 55); P.amp.re = Math.max(P.amp.re, 3000); }, Experimental: (P) => { P.fold = rr(20, 80); P.ring = rr(10, 60); },
    Harmonic: (P) => { P.ring = 0; P.obFm = 0; }, Inharmonic: (P) => { P.ring = rr(30, 80); P.obFm = rr(1, 3); P.obSemi = rr(-11, 11); }, Noisy: (P) => { P.noise = rr(30, 80); },
    Metallic: (P) => { fx(P, 'cb', { cbFreq: rr(400, 2500), cbFb: rr(60, 90), cbMix: rr(25, 50) }); P.ring = rr(20, 60); }, Organic: (P) => { P.drift = rr(10, 30); P.noise = rr(3, 12); P.fmode = FI('LP12'); },
    Velocity: (P) => { P.amp.vel = rr(0.6, 1); P.velCut = rr(1.5, 3); }, Aftertouch: () => {}, MPE: () => {}, 'Mod Wheel': () => {},
  };
  // name of a sound: subcategory + a short random word pair
  const W1 = L('IRON|STEEL|RUST|DIESEL|HYDRAULIC|GRAVEL|BASALT|COBALT|NEON|HOLLOW|DUST|SIGNAL|PISTON|CHROME|CARBON|GRANITE|VAPOR|AMBER|ONYX|TUNDRA');
  // ---- build, then write into the synth (one undo step)
  function make(cat, sub, tags) {
    const P = base(); PROFILE[cat](P);
    if (cat !== 'TEMPLATES & INIT') { for (const [re, f] of KW) if (re.test(sub)) f(P); for (const t of tags) if (TAGFX[t]) TAGFX[t](P); }
    P.name = (sub || cat) + ' · ' + pick(W1) + ' ' + ri(10, 99); P.cat = cat; P.sub = sub; P.tags = tags.slice(); return P;
  }
  const norm = (id, r) => { const d = D(id); if (!d) return undefined; const k = d[3];
    return k === 'f' ? skewP(d[4], d[5], d[7], clamp(r, d[4], d[5])) : k === 'k' ? clamp(r, 0, 1) : k === 'b' ? !!r : k === 'c' ? clamp(Math.round(r), 0, d[9].length - 1) : k === 'm' ? Math.round(r) : r; };
  function apply(P) {
    const c = window.__dc; if (!c) return;
    const v = { ...c.state.v };
    for (const id in P) { if (id === 'amp' || id === 'filt' || typeof P[id] === 'object' || id === 'name' || id === 'cat' || id === 'sub') continue; const n = norm(id, P[id]); if (n !== undefined) v[id] = n; }
    for (const id of ['master', 'ceiling', 'trim', 'limiter']) v[id] = c.state.v[id];   // never touch output safety
    const A = P.amp, F = P.filt;
    const amp = { ...c.state.amp, dl: eP('dl', A.dl || 0), at: eP('at', clamp(A.at, 0, 2000)), ho: eP('ho', 0), de: eP('de', clamp(A.de, 1, 4000)), su: clamp(A.su, 0, 1), re: eP('re', clamp(A.re, 1, 25000)), ac: A.ac, dc: A.dc, rc: A.rc, vel: clamp(A.vel, 0, 1), legato: A.legato != null ? A.legato : c.state.amp.legato };
    const filt = { ...c.state.filt, at: eP('at', clamp(F.at, 0, 2000)), de: eP('de', clamp(F.de, 1, 4000)), su: clamp(F.su, 0, 1), re: eP('re', clamp(F.re, 1, 25000)) };
    const up = { v, amp, filt, toast: 'INSTRUMENT · ' + P.name };
    if (P.arpOn) { up.arpPat = c.state.arpPat.map(() => (R() < 0.75 ? 1 : 0)); up.arpAcc = c.state.arpAcc.map(() => (R() < 0.25 ? 1 : 0)); }
    if (P.fx === undefined && c.state.winOff && c.state.winOff.EFFECTS && FX.some((k) => P[k + 'On'])) up.winOff = { ...c.state.winOff, EFFECTS: false };
    if (c.glideTo) c.glideTo(up); else c.setState(up); clearTimeout(c.tt); c.tt = setTimeout(() => c.setState({ toast: '' }), 1800);
  }

  // ---- state (UI only; the sound itself lives in the synth's parameters)
  const KEY = 'tofalosIns1';
  const S = (() => { let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    return { cats: [], subs: {}, tags: [], focus: 'BASS', last: null, hist: [], ...(s || {}) }; })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage blocked */ } };
  function random(fixedCat, fixedSub) {
    const cats = fixedCat ? [fixedCat] : S.cats.length ? S.cats : CATS.map((c) => c[0]).filter((c) => c !== 'TEMPLATES & INIT');
    const cat = pick(cats), all = CATS.find((c) => c[0] === cat)[1], chosen = (S.subs[cat] || []).filter((x) => all.includes(x));
    const sub = fixedSub || (chosen.length ? pick(chosen) : pick(all));
    const P = make(cat, sub, S.tags); apply(P);
    S.last = { name: P.name, cat, sub, at: P.amp.at, de: P.amp.de, su: P.amp.su, re: P.amp.re };
    S.hist.unshift({ name: P.name, P }); S.hist = S.hist.slice(0, 8); save(); ui.refresh();
  }

  // ---- UI
  const CSS = `:host{display:block;width:100%;font-family:'Barlow Condensed',sans-serif;color:#1C1B19}*{box-sizing:border-box}
  .row{display:flex;gap:10px;align-items:stretch}.col{display:flex;flex-direction:column;gap:6px}
  button{font-family:inherit;cursor:pointer;background:#1C1B19;border:2px solid #000;border-radius:3px;padding:2px}
  button>span{display:flex;align-items:center;justify-content:center;min-height:24px;padding:0 7px;border-radius:2px;font-weight:800;font-size:12.5px;letter-spacing:.05em;background:#2E2A20;color:#9A937F;box-shadow:inset 0 1px 3px rgba(0,0,0,.7);white-space:nowrap;text-align:center;line-height:1.05}
  button.on>span{background:#FFB43A;color:#1C1B19;box-shadow:0 0 10px 2px rgba(255,170,40,.55),inset 0 0 6px rgba(255,255,255,.5)}
  button.foc{outline:2px solid #FFB43A;outline-offset:1px}
  .lbl{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
  .sec{font-size:12px;font-weight:800;letter-spacing:.12em;border-bottom:2px solid #1C1B19;padding-bottom:2px;margin-bottom:4px}
  .grp{border:2px solid #1C1B19;border-radius:4px;padding:4px 6px 6px;background:rgba(255,236,160,.14)}
  .dk{background:#0B140B;border:2px solid #000;border-radius:5px;padding:6px 8px;color:#7CFF6B;font-weight:800;letter-spacing:.06em}
  .grid{display:grid;gap:4px}.note{font-size:11.5px;font-weight:700;line-height:1.25}
  .big>span{min-height:44px;font-size:17px;letter-spacing:.12em}`;
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const B = (label, on, fn, cls) => { const b = document.createElement('button'); b.className = (on ? 'on ' : '') + (cls || ''); b.innerHTML = '<span>' + label + '</span>'; b.onclick = fn; return b; };
  const toggle = (arr, x) => { const i = arr.indexOf(x); if (i >= 0) arr.splice(i, 1); else arr.push(x); };
  const envSvg = (l, w, h) => { if (!l) return ''; const tot = l.at + l.de + 600 + l.re, X = (ms) => (ms / tot) * w, y = (v) => h - 4 - v * (h - 10);
    const p = [[0, y(0)], [X(l.at), y(1)], [X(l.at + l.de), y(l.su)], [X(l.at + l.de + 600), y(l.su)], [w, y(0)]];
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '"><polyline points="' + p.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ') + '" fill="none" stroke="#7CFF6B" stroke-width="2"/></svg>'; };
  const ui = {};
  const readout = () => { const l = S.last; return '<div class="dk" style="display:flex;align-items:center;gap:12px"><div style="flex:1;min-width:0"><div style="font-size:11px;color:#3F8F3A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + (l ? l.cat + ' · ' + l.sub : 'NO SOUND MADE YET') + '</div><div style="font-size:15px;line-height:1.1;overflow-wrap:anywhere">' + (l ? l.name : 'PICK CATEGORIES · PRESS RANDOM') + '</div></div>' + envSvg(l, 90, 34) + '</div>'; };
  ui.build = function (host, mode) {
    host.__mode = mode; const root = host.shadowRoot || host.attachShadow({ mode: 'open' }); root.innerHTML = '<style>' + CSS + '</style>';
    const box = el('<div class="col"></div>'); root.appendChild(box);
    const sel = (c) => S.cats.includes(c);
    if (mode === 'graph') { const rd = el(readout()); rd.style.width = '300px'; rd.style.alignSelf = 'center'; box.appendChild(rd); return; }
    if (mode === 'compact') {
      // COMPACT (Geo): the 22 category switches sit behind one CATEGORIES ▾ button (a pop-up), the display is narrow
      const r = el('<div class="row" style="align-items:center;justify-content:center;position:relative"></div>'); box.appendChild(r);
      const n = S.cats.length, cb = B('CATEGORIES ' + (ui.pop ? '▴' : '▾') + ' · ' + (n ? n + ' ON' : 'ALL'), !!ui.pop, () => { ui.pop = !ui.pop; ui.build(host, mode); }, 'big');
      cb.title = cb.ariaLabel = 'Choose the categories RANDOM picks from'; r.appendChild(cb);
      r.appendChild(B('⚄ RANDOM', false, () => random(), 'big'));
      const rd = el(readout()); rd.style.width = '300px'; rd.style.flex = 'none'; r.appendChild(rd);
      r.appendChild(el('<span class="note" style="width:120px;flex:none">' + (n ? n + ' categor' + (n > 1 ? 'ies' : 'y') + ' on' : 'no category on: RANDOM picks from all') + (S.tags.length ? ' · tags: ' + S.tags.join(', ') : '') + '</span>'));
      if (ui.pop) {
        const pop = el('<div class="grp" style="position:absolute;left:0;right:0;top:100%;margin-top:6px;z-index:30;background:#F2B200;box-shadow:0 8px 22px rgba(0,0,0,.65)"><div class="sec" style="display:flex;align-items:center;gap:6px"><span style="flex:1">CATEGORIES · click = use for RANDOM (none on = all)</span></div></div>'); r.appendChild(pop);
        pop.firstChild.appendChild(B('ALL / NONE', false, () => { S.cats = S.cats.length ? [] : CATS.map((x) => x[0]).filter((x) => x !== 'TEMPLATES & INIT'); save(); ui.build(host, mode); }));
        pop.firstChild.appendChild(B('✕ CLOSE', false, () => { ui.pop = false; ui.build(host, mode); }));
        const g = el('<div class="grid" style="grid-template-columns:repeat(4,minmax(0,1fr))"></div>'); pop.appendChild(g);
        for (const [c] of CATS) g.appendChild(B(SHORT[c] || c, sel(c), () => { toggle(S.cats, c); save(); ui.build(host, mode); }));
      }
      return; }
    // FULL: category column | subcategories of the focused category | traits, tags, history
    const r = el('<div class="row"></div>'); box.appendChild(r);
    const colC = el('<div class="col" style="width:178px;flex:none;gap:3px"><span class="lbl">CATEGORIES · click = open, ● = use</span></div>'); r.appendChild(colC);
    for (const [c] of CATS) { const line = el('<div style="display:flex;gap:3px"></div>');
      const on = B(sel(c) ? '●' : '○', sel(c), () => { toggle(S.cats, c); save(); ui.build(host, mode); }); line.appendChild(on);
      const nm = B(SHORT[c] || c, false, () => { S.focus = c; save(); ui.build(host, mode); }, S.focus === c ? 'foc' : ''); nm.style.flex = '1'; nm.firstChild.style.justifyContent = 'flex-start'; line.appendChild(nm); colC.appendChild(line); }
    const mid = el('<div class="col" style="flex:1;min-width:0"></div>'); r.appendChild(mid);
    const cat = CATS.find((c) => c[0] === S.focus) || CATS[0], subs = S.subs[cat[0]] || (S.subs[cat[0]] = []);
    const head = el('<div style="display:flex;gap:6px;align-items:center"><span class="sec" style="flex:1;min-width:0;margin:0">' + cat[0] + ' · ' + cat[1].length + ' SUBCATEGORIES<br><span style="font-weight:700;letter-spacing:.04em">click = use for RANDOM · double-click = make it now</span></span></div>'); mid.appendChild(head);
    head.appendChild(B(sel(cat[0]) ? '● CATEGORY ON' : '○ CATEGORY OFF', sel(cat[0]), () => { toggle(S.cats, cat[0]); save(); ui.build(host, mode); }));
    head.appendChild(B('CLEAR', false, () => { S.subs[cat[0]] = []; save(); ui.build(host, mode); }));
    const sg = el('<div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr))"></div>'); mid.appendChild(sg);
    for (const s of cat[1]) { const b = B(s, subs.includes(s), () => { toggle(subs, s); if (subs.length && !sel(cat[0])) S.cats.push(cat[0]); save(); ui.build(host, mode); }); b.ondblclick = () => random(cat[0], s); sg.appendChild(b); }
    const tr = el('<div class="grp" style="margin-top:4px"><div class="sec">THE SOUND OF ' + cat[0] + '</div><div class="note"><b>1 TONE</b> ' + cat[2][0] + '<br><b>2 TIME</b> ' + cat[2][1] + '<br><b>3 PLAYING</b> ' + cat[2][2] + '</div></div>'); mid.appendChild(tr);
    const right = el('<div class="col" style="width:210px;flex:none"></div>'); r.appendChild(right);
    right.appendChild(B('⚄ RANDOM', false, () => random(), 'big')); right.appendChild(el(readout()));
    right.appendChild(el('<span class="note">' + (S.cats.length ? 'From: ' + S.cats.map((c) => SHORT[c] || c).join(', ') : 'No category on: from all') + '</span>'));
    const h = el('<div class="col" style="gap:3px"><span class="lbl">LAST SOUNDS · click = back to it</span></div>'); right.appendChild(h);
    for (const x of S.hist) { const b = B(x.name, S.last && S.last.name === x.name, () => { apply(x.P); S.last = { name: x.name, cat: x.P.cat, sub: x.P.sub, at: x.P.amp.at, de: x.P.amp.de, su: x.P.amp.su, re: x.P.amp.re }; save(); ui.build(host, mode); }); b.firstChild.style.justifyContent = 'flex-start'; b.firstChild.style.fontSize = '11.5px'; h.appendChild(b); }
    const tg = el('<div class="grp"><div style="display:flex;align-items:center;gap:8px" class="sec"><span style="flex:1">TAG FILTERS · bend any category (separate from the categories, any number on)</span></div><div class="col" style="gap:3px"></div></div>'); box.appendChild(tg);
    tg.firstChild.appendChild(B('CLEAR TAGS', false, () => { S.tags = []; save(); ui.build(host, mode); }));
    for (const [g, vals] of TAGS) { const line = el('<div style="display:flex;gap:3px;align-items:center;flex-wrap:wrap"><span class="lbl" style="width:96px">' + g + '</span></div>'); tg.lastChild.appendChild(line);
      for (const t of vals) line.appendChild(B(t.toUpperCase(), S.tags.includes(t), () => { toggle(S.tags, t); save(); ui.build(host, mode); })); }
    box.appendChild(el('<span class="note">Sounds are built on the Fat Basstard engine (one voice, sub + mid layer, effects), so STRINGS, CHOIR or GUITARS are synth versions of that sound, not recordings. Arpeggiator settings are set but the arpeggiator is not in the sound engine yet; AFTERTOUCH, MPE and MOD WHEEL are tags only.</span>'));
  };
  ui.refresh = () => { const h = document.querySelector('tf-ins'); if (h) ui.build(h, h.__mode); };
  function tick() { requestAnimationFrame(tick); const h = document.querySelector('tf-ins'); if (!h) return; const m = h.getAttribute('data-mode'); if (h.__mode !== m) ui.build(h, m); }
  window.TofalosInstrument = { S, CATS, TAGS, make, random, apply };
  requestAnimationFrame(tick);
})();
