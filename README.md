# Tofalos

Amstermann dark series, first audio plugin: a mono EDM bass synth (VST3, JUCE 8.0.4).

- Sine sub layer + high-passed mid layer (2 polyBLEP oscillators with sync/FM, ladder filter, drive), DAHDSR envelopes, LFO, glide.
- 67 parameters, 25 selectable layouts (layout menu, top right).
- Theme and footer from Dark Hat.

## Build

    cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
    cmake --build build --config Release --target Tofalos_VST3 EngineTest

JUCE is used from `./JUCE` if present, otherwise downloaded. GitHub Actions builds Windows and macOS VST3s on every push (Actions tab → artifacts).

## Visualizer

`visualizer/` holds a browser prototype that turns audio into reactive visuals. See [visualizer/README.md](visualizer/README.md).
