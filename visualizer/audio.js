// Audio input + feature extraction (Web Audio API, no dependencies).
// Exposes window.AudioEngine. Classic script so index.html also works from file://.
(function () {
  'use strict';

  const FFT_SIZE = 2048;
  const BANDS = { bass: [20, 250], mid: [250, 2000], treb: [2000, 16000] };
  const FLUX_HISTORY = 43;     // ~0.7 s at 60 fps
  const ONSET_SENSITIVITY = 1.5;
  const ONSET_REFRACTORY_MS = 120;

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.analyser = null;
      this.source = null;      // current source node, disconnected on switch
      this.extra = [];         // extra nodes/streams to stop on switch
      this.mediaEl = null;
      this.sourceName = 'none';

      this.freq = null;        // Uint8Array, 0..255 per bin
      this.prevFreq = null;
      this.wave = null;        // Float32Array, -1..1
      this.flux = [];
      this.lastOnset = 0;

      // Public features, updated by update(). Relative values (bass/mid/treb)
      // hover around 1.0 like MilkDrop's, so presets work at any input level.
      this.features = {
        level: 0, bass: 0, mid: 0, treb: 0,
        bassAtt: 0, midAtt: 0, trebAtt: 0,
        beat: 0, onsets: 0,
      };
      this._longAvg = { bass: 0.05, mid: 0.05, treb: 0.05 };
    }

    _ensureContext() {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) throw new Error('Web Audio API is not supported in this browser.');
        this.ctx = new Ctx();
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = FFT_SIZE;
        this.analyser.smoothingTimeConstant = 0; // smoothing is done per feature
        this.analyser.minDecibels = -90;
        this.analyser.maxDecibels = -10;
        this.freq = new Uint8Array(this.analyser.frequencyBinCount);
        this.prevFreq = new Uint8Array(this.analyser.frequencyBinCount);
        this.wave = new Float32Array(this.analyser.fftSize);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    }

    _stopCurrent() {
      if (this.source) { try { this.source.disconnect(); } catch (e) { /* already gone */ } }
      for (const x of this.extra) {
        try {
          if (x.getTracks) x.getTracks().forEach(t => t.stop());
          else { if (x.stop) x.stop(); x.disconnect(); }
        } catch (e) { /* already stopped */ }
      }
      this.extra = [];
      this.source = null;
      if (this.mediaEl) { this.mediaEl.pause(); }
      try { this.analyser && this.analyser.disconnect(); } catch (e) { /* not connected */ }
      this.sourceName = 'none';
    }

    // Mic / line-in / audio interface. Browser processing is disabled so a
    // Eurorack or VCV Rack signal arrives as unaltered as possible.
    async useMic() {
      const ctx = this._ensureContext();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Audio input needs a secure context (https or localhost).');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      this._stopCurrent();
      this.source = ctx.createMediaStreamSource(stream);
      this.source.connect(this.analyser); // not to destination: avoids feedback
      this.extra.push(stream);
      this.sourceName = 'input';
    }

    // Audio file, played through the speakers. mediaEl is an <audio> element.
    useFile(file, mediaEl) {
      const ctx = this._ensureContext();
      this._stopCurrent();
      if (!this.mediaEl) {
        // createMediaElementSource may be called only once per element.
        this.mediaEl = mediaEl;
        this.mediaElSource = ctx.createMediaElementSource(mediaEl);
      }
      if (this.mediaEl.src) URL.revokeObjectURL(this.mediaEl.src);
      this.mediaEl.src = URL.createObjectURL(file);
      this.source = this.mediaElSource;
      this.source.connect(this.analyser);
      this.analyser.connect(ctx.destination);
      this.sourceName = 'file';
      return this.mediaEl.play();
    }

    // Built-in test patch, like a small Eurorack voice: saw VCO with slow
    // LFO vibrato, a lowpass swept by a second LFO, and a clocked envelope.
    useTestPatch() {
      const ctx = this._ensureContext();
      this._stopCurrent();
      const t = ctx.currentTime;

      const vco = ctx.createOscillator(); vco.type = 'sawtooth'; vco.frequency.value = 55;
      const sub = ctx.createOscillator(); sub.type = 'square'; sub.frequency.value = 110.5;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.2;
      const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 3;
      lfo.connect(lfoAmt); lfoAmt.connect(vco.frequency);

      const vcf = ctx.createBiquadFilter(); vcf.type = 'lowpass'; vcf.Q.value = 8; vcf.frequency.value = 900;
      const sweep = ctx.createOscillator(); sweep.frequency.value = 0.07;
      const sweepAmt = ctx.createGain(); sweepAmt.gain.value = 700;
      sweep.connect(sweepAmt); sweepAmt.connect(vcf.frequency);

      const subAmt = ctx.createGain(); subAmt.gain.value = 0.3;
      const vca = ctx.createGain(); vca.gain.value = 0;
      vco.connect(vcf); sub.connect(subAmt); subAmt.connect(vcf); vcf.connect(vca);

      // Clock: 8th notes at 120 BPM, scheduled ahead for 10 minutes.
      const step = 0.25;
      for (let i = 0; i < 2400; i++) {
        const s = t + 0.05 + i * step;
        const accent = i % 4 === 0 ? 0.5 : 0.22;
        vca.gain.setValueAtTime(0, s);
        vca.gain.linearRampToValueAtTime(accent, s + 0.005);
        vca.gain.exponentialRampToValueAtTime(0.001, s + step * 0.9);
      }

      const out = ctx.createGain(); out.gain.value = 0.6;
      vca.connect(out);
      [vco, sub, lfo, sweep].forEach(o => o.start(t));

      this.source = out;
      this.source.connect(this.analyser);
      this.analyser.connect(ctx.destination);
      this.extra.push(vco, sub, lfo, sweep);
      this.sourceName = 'test patch';
    }

    _bandEnergy(lo, hi) {
      const binHz = this.ctx.sampleRate / this.analyser.fftSize;
      const a = Math.max(1, Math.floor(lo / binHz));
      const b = Math.min(this.freq.length - 1, Math.ceil(hi / binHz));
      let sum = 0;
      for (let i = a; i <= b; i++) sum += this.freq[i];
      return sum / ((b - a + 1) * 255);
    }

    // Call once per animation frame. dt in seconds.
    update(dt) {
      const f = this.features;
      if (!this.analyser || this.sourceName === 'none') {
        f.level *= 0.9; f.beat *= 0.9;
        return f;
      }
      this.prevFreq.set(this.freq);
      this.analyser.getByteFrequencyData(this.freq);
      this.analyser.getFloatTimeDomainData(this.wave);

      // RMS level of the waveform.
      let sq = 0;
      for (let i = 0; i < this.wave.length; i++) sq += this.wave[i] * this.wave[i];
      f.level = Math.sqrt(sq / this.wave.length);

      // Bands, relative to their own slow-moving average (auto-gain).
      const k = 1 - Math.exp(-dt / 4);       // ~4 s average
      const att = 1 - Math.exp(-dt / 0.25);  // ~0.25 s "attenuated" follower
      for (const name of Object.keys(BANDS)) {
        const e = this._bandEnergy(BANDS[name][0], BANDS[name][1]);
        this._longAvg[name] += (e - this._longAvg[name]) * k;
        const rel = Math.min(4, e / Math.max(0.02, this._longAvg[name]));
        f[name] = rel;
        f[name + 'Att'] += (rel - f[name + 'Att']) * att;
      }

      // Onsets: spectral flux against an adaptive threshold.
      let flux = 0;
      for (let i = 0; i < this.freq.length; i++) {
        const d = this.freq[i] - this.prevFreq[i];
        if (d > 0) flux += d;
      }
      this.flux.push(flux);
      if (this.flux.length > FLUX_HISTORY) this.flux.shift();
      const mean = this.flux.reduce((s, v) => s + v, 0) / this.flux.length;
      const now = performance.now();
      if (flux > mean * ONSET_SENSITIVITY + 200 && now - this.lastOnset > ONSET_REFRACTORY_MS) {
        this.lastOnset = now;
        f.beat = 1;
        f.onsets++;
      } else {
        f.beat *= Math.exp(-dt / 0.15);
      }
      return f;
    }
  }

  window.AudioEngine = AudioEngine;
})();
