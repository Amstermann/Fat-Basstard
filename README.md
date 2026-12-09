# Fat Basstard (repo: DARK---TOFALOS)

The plugins are named **Fat Basstard** and **Fat Basstard Rack**. Build targets, file names in this repo and the plugin IDs (Tfls / Tflr) keep the old Tofalos names, so DAW projects saved with Tofalos still load.

Amstermann dark series, first audio plugin: a mono EDM bass synth (VST3, JUCE 8.0.4).

- Sine sub layer + high-passed mid layer (2 polyBLEP oscillators with sync/FM, ladder filter, drive), DAHDSR envelopes, LFO, glide.
- 67 parameters, 25 selectable layouts (layout menu, top right).
- Theme and footer from Dark Hat.

## Build

    cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
    cmake --build build --config Release --target Tofalos_VST3 EngineTest

JUCE is used from `./JUCE` if present, otherwise downloaded. GitHub Actions builds Windows and macOS VST3s on every push (Actions tab → artifacts).

## Plugin window (web UI)

The plugin window is the yellow "VST edition" design. `ui/Tofalos.dc.html` is the design board, exported from
the design canvas; `tools/build_ui.py` turns it into one page, `Resources/ui/index.html`, with `ui/dcmini.js`
(a small renderer for the board's template), `ui/bridge.js` (parameters, window size and the TRIGGER NOTE
button) and the Barlow Condensed fonts (SIL Open Font License) inlined. JUCE's web view shows that page:
WebView2 on Windows (linked statically; the WebView2 runtime ships with Windows 10 and 11) and WKWebView on macOS.

Rebuild the page after changing the design: `python3 tools/build_ui.py`. Controls the design has that the
engine does not yet have (extra waves, filter modes, effects, arp, X/Y pads...) are shown but make no sound yet.
