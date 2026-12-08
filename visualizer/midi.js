// CV input over Web MIDI (no dependencies). Exposes window.MidiCV.
// Meant for VCV Rack's CV-MIDI-CC module (0..10 V -> CC 0..127, CCs 1..16 by
// default, sent at up to 200 Hz) and optionally CV-Gate / CV-MIDI for notes.
// Classic script so index.html also works from file://.
(function () {
  'use strict';

  // CC number -> visual parameter. CV-MIDI-CC's default CCs are 1..16, so its
  // first inputs drive these. Values arrive as 0..1 (0 V .. 10 V).
  const CC_MAP = {
    1: 'zoom',   // extra zoom-in
    2: 'rot',    // extra rotation
    3: 'warp',   // extra wobble
    4: 'hue',    // colour offset
    5: 'trails', // longer trails (slower fade)
    6: 'gate',   // > 0.5 = gate high; rising edge kicks like an onset
  };
  const GATE_DECAY_S = 0.15;   // same feel as the audio onset decay

  class MidiCV {
    constructor() {
      this.access = null;
      this.inputs = [];        // names of connected inputs
      this.lastMsg = 0;        // performance.now() of last message
      this.messages = 0;
      this.cc = {};            // cc number -> 0..1 (any channel)
      this.notes = new Set();  // held note numbers (any channel)
      this.lastNote = -1;
      this._gateHigh = false;
      this._pendingKick = false;

      // Public values, updated by update(). All 0 when nothing is connected.
      this.cv = { zoom: 0, rot: 0, warp: 0, hue: 0, trails: 0, gate: 0, kick: 0, note: -1, active: false };
      this._onMessage = this._onMessage.bind(this);
    }

    async enable() {
      if (!navigator.requestMIDIAccess) {
        throw new Error('Web MIDI is not supported in this browser (use Chrome or Edge).');
      }
      if (!this.access) {
        this.access = await navigator.requestMIDIAccess({ sysex: false });
        this.access.onstatechange = () => this._bindInputs();
      }
      this._bindInputs();
      if (!this.inputs.length) throw new Error('MIDI on, but no MIDI inputs found (see README: virtual MIDI port).');
    }

    _bindInputs() {
      this.inputs = [];
      this.access.inputs.forEach(input => {
        input.onmidimessage = this._onMessage; // also opens the port
        this.inputs.push(input.name);
      });
    }

    disable() {
      if (this.access) {
        this.access.inputs.forEach(input => { input.onmidimessage = null; });
        this.access.onstatechange = null;
        this.access = null;
      }
      this.inputs = [];
      this.cc = {};
      this.notes.clear();
      this._gateHigh = false;
    }

    _onMessage(e) {
      const d = e.data;
      if (!d || d.length < 2) return;
      const type = d[0] & 0xf0;
      this.lastMsg = performance.now();
      this.messages++;
      if (type === 0xb0 && d.length >= 3) {
        this.cc[d[1]] = d[2] / 127;
      } else if (type === 0x90 && d.length >= 3 && d[2] > 0) {
        if (!this.notes.size) this._pendingKick = true;
        this.notes.add(d[1]);
        this.lastNote = d[1];
      } else if (type === 0x80 || (type === 0x90 && d.length >= 3)) {
        this.notes.delete(d[1]);
      }
    }

    // Call once per animation frame. dt in seconds.
    update(dt) {
      const v = this.cv;
      for (const num in CC_MAP) {
        const val = this.cc[num];
        v[CC_MAP[num]] = val === undefined ? 0 : val;
      }
      const gateHigh = v.gate > 0.5;
      if (gateHigh && !this._gateHigh) this._pendingKick = true;
      this._gateHigh = gateHigh;
      v.gate = gateHigh || this.notes.size > 0 ? 1 : 0;
      if (this._pendingKick) { v.kick = 1; this._pendingKick = false; }
      else v.kick *= Math.exp(-dt / GATE_DECAY_S);
      v.note = this.notes.size ? this.lastNote : -1;
      v.active = this.access !== null && performance.now() - this.lastMsg < 1000;
      return v;
    }
  }

  MidiCV.CC_MAP = CC_MAP;
  window.MidiCV = MidiCV;
})();
