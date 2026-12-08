# Visualizer (browser prototype)

Audio-reactive, MilkDrop-style visuals for Eurorack / VCV Rack output. Plain HTML + Web Audio API + WebGL, no dependencies, no build step.

## Run

    cd visualizer
    python3 -m http.server 8000

Open http://localhost:8000. Audio input needs `localhost` or https; the test patch and file playback also work when opening `index.html` directly.

- **Audio input**: mic, line-in or audio interface (browser echo cancellation, noise suppression and auto-gain are turned off). To visualize VCV Rack or a DAW, route its output to a loopback device (e.g. VB-Cable on Windows, BlackHole on macOS) and pick that as the input.
- **Audio file**: plays a local file through the speakers.
- **Test patch**: built-in saw VCO + LFO-swept lowpass + clocked VCA, no input needed.
- Keys: `P` / `Shift+P` preset, `H` hide UI, `F` fullscreen.
- **MIDI CV**: CV from VCV Rack over Web MIDI (Chrome or Edge), added on top of the audio drive. Listens to all MIDI inputs, any channel.

## CV from VCV Rack (Web MIDI)

1. Create a virtual MIDI port: loopMIDI on Windows, the IAC Driver (Audio MIDI Setup) on macOS.
2. In Rack, add **CV-MIDI-CC** (Core), set its driver/device to that port. Its default CCs are 1–16; it sends 0–10 V as 0–127, at most 200 times a second.
3. Patch unipolar CV (0–10 V; offset bipolar LFOs first) into its inputs:

| CC | Input | Drives |
|----|-------|--------|
| 1 | 1 | zoom |
| 2 | 2 | rotation |
| 3 | 3 | warp / wobble |
| 4 | 4 | colour offset |
| 5 | 5 | trail length |
| 6 | 6 | gate: above 5 V is high, a rising edge kicks like an onset |

4. Optional: notes from **CV-Gate** or **CV-MIDI** on the same port also kick on note-on, and the held note's pitch class picks the colour.
5. Click **MIDI CV**. The HUD shows the port, message count and current values. Change `CC_MAP` in `midi.js` to remap.

Resolution is 7-bit (128 steps) and updates are capped at 200 Hz, fine for envelopes, LFOs and gates, too coarse for audio-rate CV.

## How it works

- `audio.js` (`AudioEngine`): `AnalyserNode` (FFT 2048). Per frame it computes RMS level, bass/mid/treble energy (20–250 Hz, 250–2000 Hz, 2–16 kHz) relative to their own 4 s average so ~1.0 is "normal" at any input level (like MilkDrop's `bass`/`bass_att`), and onsets from spectral flux against an adaptive threshold.
- `midi.js` (`MidiCV`): Web MIDI input. Keeps the last CC value per number and held notes; per frame turns them into 0..1 values, a gate-edge kick and the held note.
- `visuals.js` (`Visuals`): each frame warps the previous frame (zoom from bass, rotation from mids, wobble from treble, a kick on onsets), fades and hue-shifts it, then draws the waveform on top. Presets are small parameter sets in `PRESETS`.
