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

## How it works

- `audio.js` (`AudioEngine`): `AnalyserNode` (FFT 2048). Per frame it computes RMS level, bass/mid/treble energy (20–250 Hz, 250–2000 Hz, 2–16 kHz) relative to their own 4 s average so ~1.0 is "normal" at any input level (like MilkDrop's `bass`/`bass_att`), and onsets from spectral flux against an adaptive threshold.
- `visuals.js` (`Visuals`): each frame warps the previous frame (zoom from bass, rotation from mids, wobble from treble, a kick on onsets), fades and hue-shifts it, then draws the waveform on top. Presets are small parameter sets in `PRESETS`.
