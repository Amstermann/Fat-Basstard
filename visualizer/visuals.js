// MilkDrop-style feedback renderer (WebGL 1, no dependencies).
// Each frame: warp the previous frame (zoom/rotate/wobble, driven by audio),
// draw the waveform on top, then show it. Exposes window.Visuals.
(function () {
  'use strict';

  const WAVE_POINTS = 512;

  const QUAD_VS = `
    attribute vec2 p;
    varying vec2 uv;
    void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

  // Feedback pass: reads last frame, writes a warped, faded copy.
  const WARP_FS = `
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D prev;
    uniform vec2 res;
    uniform float time, bass, mid, treb, beat, zoom, rot, spin, warp, decay, hueShift;
    vec3 hue(vec3 c, float a) {           // rotate colour around the grey axis
      const vec3 k = vec3(0.57735);
      float ca = cos(a);
      return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
    }
    void main() {
      vec2 p = (uv - 0.5) * vec2(res.x / res.y, 1.0);
      float r = length(p);
      float z = 1.0 - zoom * (0.6 + 0.4 * bass) - 0.03 * beat;   // <1 = zoom in
      float a = rot * (mid - 0.8) + spin + 0.004 * sin(time * 0.3);
      p *= z;
      p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
      p += warp * treb * vec2(sin(p.y * 9.0 + time * 1.7), cos(p.x * 7.0 - time * 1.3)) * (0.3 + r);
      vec2 q = p / vec2(res.x / res.y, 1.0) + 0.5;
      vec3 c = texture2D(prev, q).rgb;
      c = hue(c, hueShift);
      // Subtracting a constant stops 8-bit trails from getting stuck at low values.
      gl_FragColor = vec4(max(c * decay - 0.004, 0.0), 1.0);
    }`;

  // Output pass: to screen, with a beat flash and soft vignette.
  const SHOW_FS = `
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D img;
    uniform float beat;
    void main() {
      vec3 c = texture2D(img, uv).rgb;
      float v = 1.0 - 0.6 * dot(uv - 0.5, uv - 0.5);
      c = c * v + 0.08 * beat;
      gl_FragColor = vec4(pow(c, vec3(0.9)), 1.0);
    }`;

  // Waveform: each vertex is (index 0..1, sample), shaped per preset.
  const WAVE_VS = `
    attribute vec2 s;
    uniform float mode, aspect, radius, gain, time;
    void main() {
      float x = s.x, y = s.y * gain;
      vec2 pos;
      if (mode < 0.5) {                      // horizontal scope line
        pos = vec2(x * 2.0 - 1.0, y * 0.5);
      } else {                               // ring
        float a = x * 6.2831853 + time * 0.2;
        float r = radius + y * 0.25;
        pos = vec2(cos(a) * r / aspect, sin(a) * r);
      }
      gl_Position = vec4(pos, 0.0, 1.0);
    }`;

  const WAVE_FS = `
    precision mediump float;
    uniform vec3 color;
    void main() { gl_FragColor = vec4(color, 1.0); }`;

  // Presets: a handful of numbers, like a tiny .milk file.
  const PRESETS = [
    { name: 'Tunnel',   mode: 1, zoom: 0.025, rot: 0.03, warp: 0.004, decay: 0.965, hueSpeed: 0.004, gain: 1.0 },
    { name: 'Scope',    mode: 0, zoom: 0.012, rot: 0.00, warp: 0.010, decay: 0.95,  hueSpeed: 0.010, gain: 1.4 },
    { name: 'Vortex',   mode: 1, zoom: 0.010, rot: 0.12, warp: 0.002, decay: 0.975, hueSpeed: 0.002, gain: 0.8 },
    { name: 'Outburst', mode: 1, zoom: -0.02, rot: 0.02, warp: 0.006, decay: 0.955, hueSpeed: 0.006, gain: 1.2 },
  ];

  // Neutral CV values, used when no MIDI input is enabled.
  const NO_CV = { zoom: 0, rot: 0, warp: 0, hue: 0, trails: 0, kick: 0, note: -1 };

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function program(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  function hsv(h, s, v) {
    const f = n => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return [f(5), f(3), f(1)];
  }

  class Visuals {
    constructor(canvas) {
      const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: false });
      if (!gl) throw new Error('WebGL is not available in this browser.');
      this.gl = gl;
      this.canvas = canvas;
      this.presets = PRESETS;
      this.presetIndex = 0;
      this.time = 0;
      this.hue = 0;

      this.warp = program(gl, QUAD_VS, WARP_FS);
      this.show = program(gl, QUAD_VS, SHOW_FS);
      this.wave = program(gl, WAVE_VS, WAVE_FS);

      this.quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

      this.waveData = new Float32Array(WAVE_POINTS * 2);
      this.waveBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.waveBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.waveData.byteLength, gl.DYNAMIC_DRAW);

      this.targets = [null, null];
      this.resize();
    }

    get preset() { return this.presets[this.presetIndex]; }
    nextPreset(step = 1) {
      this.presetIndex = (this.presetIndex + step + this.presets.length) % this.presets.length;
      return this.preset;
    }

    _makeTarget(w, h) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return { tex, fb };
    }

    resize() {
      const gl = this.gl;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
      if (w === this.width && h === this.height) return;
      this.width = w; this.height = h;
      this.canvas.width = w; this.canvas.height = h;
      for (const t of this.targets) if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
      this.targets = [this._makeTarget(w, h), this._makeTarget(w, h)];
    }

    _quad(prog) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      const loc = gl.getAttribLocation(prog.p, 'p');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // f: features from AudioEngine; wave: Float32Array time-domain samples (or null);
    // cv: optional values from MidiCV (0..1 each), added on top of the audio drive.
    render(dt, f, wave, cv = NO_CV) {
      const gl = this.gl, P = this.preset;
      this.resize();
      this.time += dt;
      this.hue = (this.hue + P.hueSpeed * (1 + f.trebAtt) * dt * 60) % 1;
      const beat = Math.max(f.beat, cv.kick);
      // Pitch class of a held note picks the colour, like a chromatic colour wheel.
      const hue = (this.hue + cv.hue + (cv.note >= 0 ? (cv.note % 12) / 12 : 0)) % 1;
      const [src, dst] = this.targets;
      const frame = dt * 60; // presets are tuned per 60 fps frame
      gl.viewport(0, 0, this.width, this.height);

      // 1. Warp previous frame into dst.
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.disable(gl.BLEND);
      gl.useProgram(this.warp.p);
      const u = this.warp.u;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(u.prev, 0);
      gl.uniform2f(u.res, this.width, this.height);
      gl.uniform1f(u.time, this.time);
      gl.uniform1f(u.bass, f.bassAtt);
      gl.uniform1f(u.mid, f.midAtt);
      gl.uniform1f(u.treb, f.trebAtt);
      gl.uniform1f(u.beat, beat);
      gl.uniform1f(u.zoom, (P.zoom + 0.03 * cv.zoom) * frame);
      gl.uniform1f(u.rot, P.rot * frame);
      gl.uniform1f(u.spin, 0.03 * cv.rot * frame);
      gl.uniform1f(u.warp, P.warp + 0.02 * cv.warp);
      gl.uniform1f(u.decay, Math.pow(P.decay + (0.995 - P.decay) * cv.trails, frame));
      gl.uniform1f(u.hueShift, 0.01 * frame * (0.5 + f.midAtt));
      this._quad(this.warp);

      // 2. Waveform on top, additive.
      if (wave && wave.length) {
        const n = WAVE_POINTS, step = Math.floor(wave.length / n) || 1;
        for (let i = 0; i < n; i++) {
          this.waveData[i * 2] = i / (n - 1);
          this.waveData[i * 2 + 1] = wave[Math.min(wave.length - 1, i * step)];
        }
        if (P.mode === 1) this.waveData[(n - 1) * 2 + 1] = this.waveData[1]; // close the ring
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(this.wave.p);
        const w = this.wave.u;
        gl.uniform1f(w.mode, P.mode);
        gl.uniform1f(w.aspect, this.width / this.height);
        gl.uniform1f(w.radius, 0.25 + 0.1 * f.bassAtt + 0.08 * beat);
        gl.uniform1f(w.gain, P.gain * (1 + beat));
        gl.uniform1f(w.time, this.time);
        const bright = Math.min(1, 0.35 + f.level * 3 + beat * 0.5);
        gl.uniform3fv(w.color, hsv(hue, 0.8, bright));
        gl.bindBuffer(gl.ARRAY_BUFFER, this.waveBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.waveData);
        const loc = gl.getAttribLocation(this.wave.p, 's');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.LINE_STRIP, 0, n);
      }

      // 3. Show dst on screen.
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.BLEND);
      gl.useProgram(this.show.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, dst.tex);
      gl.uniform1i(this.show.u.img, 0);
      gl.uniform1f(this.show.u.beat, beat);
      this._quad(this.show);

      this.targets = [dst, src];
    }
  }

  window.Visuals = Visuals;
})();
