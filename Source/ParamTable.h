// Every Tofalos parameter in one table: id, name, section, range, default and how it maps onto the engine.
#pragma once
#include <juce_audio_processors/juce_audio_processors.h>
#include "../dsp/TofalosEngine.h"
#include <functional>
#include <vector>

namespace tofalos {

enum class Section { Osc, OscB, Sub, Filter, Drive, AmpEnv, FiltEnv, Pitch, Lfo, Master, Fx, Count };

inline const char* sectionName(Section s) {
    static const char* n[] = { "Oscillator", "Osc B + Extras", "Sub", "Filter", "Drive", "Amp Envelope",
                               "Filter Envelope", "Pitch + Glide", "LFO", "Output", "Effects" };
    return n[(int)s];
}

enum class Kind { Float, Choice, Bool };

struct ParamDef {
    const char* id; const char* name; Section section; Kind kind;
    float min = 0, max = 1, def = 0, step = 0, skewCentre = -1;   // skewCentre > 0: value shown at the knob's middle
    juce::StringArray choices;
    const char* unit = "";
    std::function<void(Params&, float)> apply;
};

inline const std::vector<ParamDef>& paramTable() {
    using S = Section; using K = Kind;
    static const juce::StringArray waves { "Sine", "Triangle", "Saw", "Square", "Pulse", "Hard sync" };
    static const std::vector<ParamDef> t = {
        // oscillator
        { "wave", "Wave", S::Osc, K::Choice, 0, 5, 2, 1, -1, waves, "", [](Params& p, float v) { p.wave = (Wave)(int)v; } },
        { "unison", "Unison", S::Osc, K::Float, 1, 7, 7, 1, -1, {}, "", [](Params& p, float v) { p.unison = (int)v; } },
        { "detune", "Detune", S::Osc, K::Float, 0, 50, 12, 0.1f, -1, {}, " ct", [](Params& p, float v) { p.detuneCents = v; } },
        { "width", "Width", S::Osc, K::Float, 0, 100, 80, 1, -1, {}, " %", [](Params& p, float v) { p.stereoWidth = v / 100.f; } },
        { "pw", "PW", S::Osc, K::Float, 5, 95, 50, 1, -1, {}, " %", [](Params& p, float v) { p.pulseWidth = v / 100.f; } },
        { "sync", "Sync", S::Osc, K::Float, 1, 8, 2.5f, 0.01f, -1, {}, "x", [](Params& p, float v) { p.syncRatio = v; } },
        { "drift", "Drift", S::Osc, K::Float, 0, 100, 0, 1, -1, {}, " %", [](Params& p, float v) { p.drift = v / 100.f; } },
        { "fold", "Wavefold", S::Osc, K::Float, 0, 100, 0, 1, -1, {}, " %", [](Params& p, float v) { p.fold = v / 100.f; } },
        // osc B and extras
        { "obLevel", "B level", S::OscB, K::Float, 0, 100, 0, 1, -1, {}, " %", [](Params& p, float v) { p.oscBLevel = v / 100.f; } },
        { "obWave", "B wave", S::OscB, K::Choice, 0, 5, 2, 1, -1, waves, "", [](Params& p, float v) { p.oscBWave = (Wave)(int)v; } },
        { "obOct", "B oct", S::OscB, K::Float, -2, 2, 0, 1, -1, {}, "", [](Params& p, float v) { p.oscBOct = (int)v; } },
        { "obSemi", "B semi", S::OscB, K::Float, -12, 12, 0, 1, -1, {}, " st", [](Params& p, float v) { p.oscBSemi = (int)v; } },
        { "obFine", "B fine", S::OscB, K::Float, -50, 50, 7, 1, -1, {}, " ct", [](Params& p, float v) { p.oscBFine = v; } },
        { "obFm", "B > A FM", S::OscB, K::Float, 0, 3, 0, 0.01f, -1, {}, "", [](Params& p, float v) { p.oscBtoAFm = v; } },
        { "ring", "Ring mod", S::OscB, K::Float, 0, 100, 0, 1, -1, {}, " %", [](Params& p, float v) { p.ringLevel = v / 100.f; } },
        { "subOsc", "Sub osc", S::OscB, K::Float, 0, 100, 0, 1, -1, {}, " %", [](Params& p, float v) { p.subOscLevel = v / 100.f; } },
        { "subOscOct", "Sub oct", S::OscB, K::Choice, 0, 1, 1, 1, -1, { "-2", "-1" }, "", [](Params& p, float v) { p.subOscOct = (int)v - 2; } },
        { "noise", "Noise", S::OscB, K::Float, 0, 100, 0, 1, -1, {}, " %", [](Params& p, float v) { p.noiseLevel = v / 100.f; } },
        // sub layer
        { "subLevel", "Sub level", S::Sub, K::Float, 0, 100, 85, 1, -1, {}, " %", [](Params& p, float v) { p.subLevel = v / 100.f; } },
        { "subOct", "Sub octave", S::Sub, K::Choice, 0, 1, 1, 1, -1, { "-1", "0" }, "", [](Params& p, float v) { p.subOct = (int)v - 1; } },
        { "split", "Split", S::Sub, K::Float, 40, 300, 110, 1, 120, {}, " Hz", [](Params& p, float v) { p.split = v; } },
        // filter
        { "cutoff", "Cutoff", S::Filter, K::Float, 20, 18000, 650, 1, 800, {}, " Hz", [](Params& p, float v) { p.cutoff = v; } },
        { "res", "Resonance", S::Filter, K::Float, 0, 105, 15, 0.1f, -1, {}, " %", [](Params& p, float v) { p.resonance = v / 100.f; } },
        { "fmode", "Mode", S::Filter, K::Choice, 0, 3, 0, 1, -1, { "LP 24", "LP 12", "BP", "HP" }, "", [](Params& p, float v) { p.filterMode = (FilterMode)(int)v; } },
        { "ffb", "Feedback", S::Filter, K::Float, 0, 100, 0, 1, -1, {}, " %", [](Params& p, float v) { p.filterFeedback = v / 100.f; } },
        { "bassComp", "Bass comp", S::Filter, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.resBassComp = v > 0.5f; } },
        { "keyTrack", "Key track", S::Filter, K::Float, 0, 200, 0, 1, -1, {}, " %", [](Params& p, float v) { p.keyTrack = v / 100.f; } },
        { "fenvAmt", "Env amount", S::Filter, K::Float, -4, 4, 0, 0.01f, -1, {}, " oct", [](Params& p, float v) { p.filterEnvAmt = v; } },
        { "velCut", "Vel > cut", S::Filter, K::Float, 0, 4, 0, 0.01f, -1, {}, " oct", [](Params& p, float v) { p.velToCutoff = v; } },
        { "obCut", "B > cut", S::Filter, K::Float, 0, 2, 0, 0.01f, -1, {}, " oct", [](Params& p, float v) { p.oscBtoCutoff = v; } },
        { "preDrive", "Pre drive", S::Filter, K::Float, 0, 100, 0, 1, -1, {}, " %", [](Params& p, float v) { p.preDrive = v / 100.f; } },
        // drive
        { "dtype", "Drive type", S::Drive, K::Choice, 0, 5, 0, 1, -1, { "Soft", "Hard", "Tube", "Fold", "Rectify", "Fuzz" }, "", [](Params& p, float v) { p.driveType = (DriveType)(int)v; } },
        { "drive", "Drive", S::Drive, K::Float, 0, 100, 8, 1, -1, {}, " %", [](Params& p, float v) { p.drive = v / 100.f; } },
        // amp envelope
        { "aDelay", "Delay", S::AmpEnv, K::Float, 0, 1000, 0, 1, 150, {}, " ms", [](Params& p, float v) { p.aDelay = v; } },
        { "aAttack", "Attack", S::AmpEnv, K::Float, 0, 2000, 3, 1, 150, {}, " ms", [](Params& p, float v) { p.aAttack = v; } },
        { "aHold", "Hold", S::AmpEnv, K::Float, 0, 1000, 0, 1, 150, {}, " ms", [](Params& p, float v) { p.aHold = v; } },
        { "aDecay", "Decay", S::AmpEnv, K::Float, 1, 4000, 300, 1, 400, {}, " ms", [](Params& p, float v) { p.aDecay = v; } },
        { "aSustain", "Sustain", S::AmpEnv, K::Float, 0, 100, 100, 1, -1, {}, " %", [](Params& p, float v) { p.aSustain = v / 100.f; } },
        { "aRelease", "Release", S::AmpEnv, K::Float, 1, 25000, 40, 1, 600, {}, " ms", [](Params& p, float v) { p.aRelease = v; } },
        { "aAtkCurve", "A curve", S::AmpEnv, K::Choice, 0, 2, 0, 1, -1, { "Lin", "Exp", "Log" }, "", [](Params& p, float v) { p.aAttackCurve = (Curve)(int)v; } },
        { "aDecCurve", "D curve", S::AmpEnv, K::Choice, 0, 2, 1, 1, -1, { "Lin", "Exp", "Log" }, "", [](Params& p, float v) { p.aDecayCurve = (Curve)(int)v; } },
        { "aRelCurve", "R curve", S::AmpEnv, K::Choice, 0, 2, 1, 1, -1, { "Lin", "Exp", "Log" }, "", [](Params& p, float v) { p.aReleaseCurve = (Curve)(int)v; } },
        { "velSens", "Velocity", S::AmpEnv, K::Float, 0, 100, 0, 1, -1, {}, " %", [](Params& p, float v) { p.velSens = v / 100.f; } },
        { "retrig", "Retrig", S::AmpEnv, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.retrigger = v > 0.5f; } },
        { "legato", "Legato", S::AmpEnv, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.legato = v > 0.5f; } },
        // filter envelope
        { "fAttack", "Attack", S::FiltEnv, K::Float, 0, 2000, 3, 1, 150, {}, " ms", [](Params& p, float v) { p.fAttack = v; } },
        { "fDecay", "Decay", S::FiltEnv, K::Float, 1, 4000, 300, 1, 400, {}, " ms", [](Params& p, float v) { p.fDecay = v; } },
        { "fSustain", "Sustain", S::FiltEnv, K::Float, 0, 100, 60, 1, -1, {}, " %", [](Params& p, float v) { p.fSustain = v / 100.f; } },
        { "fRelease", "Release", S::FiltEnv, K::Float, 1, 25000, 150, 1, 600, {}, " ms", [](Params& p, float v) { p.fRelease = v; } },
        { "fLoop", "Loop", S::FiltEnv, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fLoop = v > 0.5f; } },
        // pitch and glide
        { "penv", "Pitch env", S::Pitch, K::Float, -24, 24, 0, 1, -1, {}, " st", [](Params& p, float v) { p.pitchEnvSemis = v; } },
        { "penvDec", "P decay", S::Pitch, K::Float, 1, 2000, 80, 1, 200, {}, " ms", [](Params& p, float v) { p.pitchEnvDecay = v; } },
        { "glide", "Glide", S::Pitch, K::Float, 0, 1000, 80, 1, 150, {}, " ms", [](Params& p, float v) { p.glideMs = v; } },
        { "glideCurve", "G curve", S::Pitch, K::Choice, 0, 1, 0, 1, -1, { "Exp", "Linear" }, "", [](Params& p, float v) { p.glideCurve = (GlideCurve)(int)v; } },
        { "porta", "Porta", S::Pitch, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.portamento = v > 0.5f; } },
        { "vibRate", "Vib rate", S::Pitch, K::Float, 0.5f, 12, 5, 0.1f, -1, {}, " Hz", [](Params& p, float v) { p.vibRate = v; } },
        { "vibDepth", "Vibrato", S::Pitch, K::Float, 0, 100, 0, 1, -1, {}, " ct", [](Params& p, float v) { p.vibCents = v; } },
        { "bend", "Bend", S::Pitch, K::Float, 1, 24, 2, 1, -1, {}, " st", [](Params& p, float v) { p.bendRange = v; } },
        // LFO
        { "lfoShape", "Shape", S::Lfo, K::Choice, 0, 6, 0, 1, -1, { "Sine", "Triangle", "Square", "Saw down", "Saw up", "S&H", "Smooth rnd" }, "", [](Params& p, float v) { p.lfoShape = (LfoShape)(int)v; } },
        { "lfoSync", "Sync", S::Lfo, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.lfoSync = v > 0.5f; } },
        { "lfoDiv", "Division", S::Lfo, K::Choice, 0, 6, 3, 1, -1, { "1/1", "1/2", "1/4", "1/8", "1/8T", "1/16", "1/32" }, "",
          [](Params& p, float v) { static const float b[] = { 4, 2, 1, 0.5f, 1.f / 3.f, 0.25f, 0.125f }; p.lfoBeats = b[(int)v]; } },
        { "lfoRate", "Rate", S::Lfo, K::Float, 0.05f, 30, 2, 0.01f, 3, {}, " Hz", [](Params& p, float v) { p.lfoRateHz = v; } },
        { "lfoDepth", "Depth", S::Lfo, K::Float, 0, 4, 0, 0.01f, -1, {}, " oct", [](Params& p, float v) { p.lfoDepth = v; } },
        { "lfoPhase", "Phase", S::Lfo, K::Float, 0, 360, 0, 1, -1, {}, " deg", [](Params& p, float v) { p.lfoPhase = v / 360.f; } },
        { "lfoFade", "Fade in", S::Lfo, K::Float, 0, 5000, 0, 1, 500, {}, " ms", [](Params& p, float v) { p.lfoFadeMs = v; } },
        // output
        { "midLevel", "Mid level", S::Master, K::Float, 0, 100, 60, 1, -1, {}, " %", [](Params& p, float v) { p.midLevel = v / 100.f; } },
        { "master", "Master", S::Master, K::Float, 0, 100, 70, 1, -1, {}, " %", [](Params& p, float v) { p.master = v / 100.f; } },
        // A / B MIX device
        { "abMix", "A / B mix", S::OscB, K::Float, 0, 100, 35, 1, -1, {}, " %", [](Params& p, float v) { p.abMix = v / 100.f; } },
        { "mixCurve", "Mix curve", S::OscB, K::Choice, 0, 1, 1, 1, -1, { "Linear", "EQ power" }, "", [](Params& p, float v) { p.mixEqPower = v > 0.5f; } },
        { "mixLevel", "Mix level", S::OscB, K::Float, 0, 100, 80, 1, -1, {}, " %", [](Params& p, float v) { p.mixLevel = v / 100.f; } },
        // noise colour (NOISE device)
        { "nzType", "Noise type", S::OscB, K::Choice, 0, 7, 0, 1, -1, { "White", "Pink", "Brown", "Blue", "Violet", "Grey", "Crackle", "Digital" }, "", [](Params& p, float v) { p.noise.type = (int)v; } },
        { "nzColor", "Noise tilt", S::OscB, K::Float, -100, 100, 0, 1, -1, {}, " %", [](Params& p, float v) { p.noise.tilt = v / 100.f; } },
        { "nzHp", "Noise HP", S::OscB, K::Float, 20, 18000, 20, 1, 800, {}, " Hz", [](Params& p, float v) { p.noise.hp = v; } },
        { "nzLp", "Noise LP", S::OscB, K::Float, 20, 18000, 18000, 1, 800, {}, " Hz", [](Params& p, float v) { p.noise.lp = v; } },
        { "nzWidth", "Noise stereo", S::OscB, K::Float, 0, 100, 50, 1, -1, {}, " %", [](Params& p, float v) { p.noise.width = v / 100.f; } },
        { "nzDecay", "Noise decay", S::OscB, K::Float, 1, 4000, 300, 1, 300, {}, " ms", [](Params& p, float v) { p.noise.decayMs = v; } },
        { "nzSH", "Noise S&H", S::OscB, K::Float, 0.1f, 48, 48, 0.01f, 8, {}, " kHz", [](Params& p, float v) { p.noise.shKHz = v; } },
        { "nzEnv", "Noise env", S::OscB, K::Float, 0, 100, 100, 1, -1, {}, " %", [](Params& p, float v) { p.noise.envAmt = v / 100.f; } },
        { "nzRetrig", "Noise retrig", S::OscB, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.noise.retrig = v > 0.5f; } },
        { "nzKey", "Noise key track", S::OscB, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.noise.keyTrack = v > 0.5f; } },
        // graphic EQ (after the effects)
        { "geqOn", "Graphic EQ", S::Master, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.geq.on = v > 0.5f; } },
        { "geq0", "EQ 63", S::Master, K::Float, -12, 12, 0, 0.01f, -1, {}, " dB", [](Params& p, float v) { p.geq.gainDb[0] = v; } },
        { "geq1", "EQ 160", S::Master, K::Float, -12, 12, 0, 0.01f, -1, {}, " dB", [](Params& p, float v) { p.geq.gainDb[1] = v; } },
        { "geq2", "EQ 400", S::Master, K::Float, -12, 12, 0, 0.01f, -1, {}, " dB", [](Params& p, float v) { p.geq.gainDb[2] = v; } },
        { "geq3", "EQ 1K", S::Master, K::Float, -12, 12, 0, 0.01f, -1, {}, " dB", [](Params& p, float v) { p.geq.gainDb[3] = v; } },
        { "geq4", "EQ 2.5K", S::Master, K::Float, -12, 12, 0, 0.01f, -1, {}, " dB", [](Params& p, float v) { p.geq.gainDb[4] = v; } },
        { "geq5", "EQ 6.3K", S::Master, K::Float, -12, 12, 0, 0.01f, -1, {}, " dB", [](Params& p, float v) { p.geq.gainDb[5] = v; } },
        { "geq6", "EQ 16K", S::Master, K::Float, -12, 12, 0, 0.01f, -1, {}, " dB", [](Params& p, float v) { p.geq.gainDb[6] = v; } },
        { "geq7", "EQ 40", S::Master, K::Float, -12, 12, 0, 0.01f, -1, {}, " dB", [](Params& p, float v) { p.geq.gainDb[7] = v; } },
        { "geq8", "EQ 10K", S::Master, K::Float, -12, 12, 0, 0.01f, -1, {}, " dB", [](Params& p, float v) { p.geq.gainDb[8] = v; } },
        { "geqF0", "EQ band 1 freq", S::Master, K::Float, 20, 20000, 63, 1, 632, {}, " Hz", [](Params& p, float v) { p.geq.freq[0] = v; } },
        { "geqQ0", "EQ band 1 Q", S::Master, K::Float, 0.3f, 8, 1, 0.01f, 1.5f, {}, "", [](Params& p, float v) { p.geq.q[0] = v; } },
        { "geqF1", "EQ band 2 freq", S::Master, K::Float, 20, 20000, 160, 1, 632, {}, " Hz", [](Params& p, float v) { p.geq.freq[1] = v; } },
        { "geqQ1", "EQ band 2 Q", S::Master, K::Float, 0.3f, 8, 1, 0.01f, 1.5f, {}, "", [](Params& p, float v) { p.geq.q[1] = v; } },
        { "geqF2", "EQ band 3 freq", S::Master, K::Float, 20, 20000, 400, 1, 632, {}, " Hz", [](Params& p, float v) { p.geq.freq[2] = v; } },
        { "geqQ2", "EQ band 3 Q", S::Master, K::Float, 0.3f, 8, 1, 0.01f, 1.5f, {}, "", [](Params& p, float v) { p.geq.q[2] = v; } },
        { "geqF3", "EQ band 4 freq", S::Master, K::Float, 20, 20000, 1000, 1, 632, {}, " Hz", [](Params& p, float v) { p.geq.freq[3] = v; } },
        { "geqQ3", "EQ band 4 Q", S::Master, K::Float, 0.3f, 8, 1, 0.01f, 1.5f, {}, "", [](Params& p, float v) { p.geq.q[3] = v; } },
        { "geqF4", "EQ band 5 freq", S::Master, K::Float, 20, 20000, 2500, 1, 632, {}, " Hz", [](Params& p, float v) { p.geq.freq[4] = v; } },
        { "geqQ4", "EQ band 5 Q", S::Master, K::Float, 0.3f, 8, 1, 0.01f, 1.5f, {}, "", [](Params& p, float v) { p.geq.q[4] = v; } },
        { "geqF5", "EQ band 6 freq", S::Master, K::Float, 20, 20000, 6300, 1, 632, {}, " Hz", [](Params& p, float v) { p.geq.freq[5] = v; } },
        { "geqQ5", "EQ band 6 Q", S::Master, K::Float, 0.3f, 8, 1, 0.01f, 1.5f, {}, "", [](Params& p, float v) { p.geq.q[5] = v; } },
        { "geqF6", "EQ band 7 freq", S::Master, K::Float, 20, 20000, 16000, 1, 632, {}, " Hz", [](Params& p, float v) { p.geq.freq[6] = v; } },
        { "geqQ6", "EQ band 7 Q", S::Master, K::Float, 0.3f, 8, 1, 0.01f, 1.5f, {}, "", [](Params& p, float v) { p.geq.q[6] = v; } },
        { "geqF7", "EQ band 8 freq", S::Master, K::Float, 20, 20000, 40, 1, 632, {}, " Hz", [](Params& p, float v) { p.geq.freq[7] = v; } },
        { "geqQ7", "EQ band 8 Q", S::Master, K::Float, 0.3f, 8, 1, 0.01f, 1.5f, {}, "", [](Params& p, float v) { p.geq.q[7] = v; } },
        { "geqF8", "EQ band 9 freq", S::Master, K::Float, 20, 20000, 10000, 1, 632, {}, " Hz", [](Params& p, float v) { p.geq.freq[8] = v; } },
        { "geqQ8", "EQ band 9 Q", S::Master, K::Float, 0.3f, 8, 1, 0.01f, 1.5f, {}, "", [](Params& p, float v) { p.geq.q[8] = v; } },
        // arpeggiator (before the engine; pattern steps come from the UI)
        { "arpOn", "Arp", S::Pitch, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.arp.on = v > 0.5f; } },
        { "arpLatch", "Arp latch", S::Pitch, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.arp.latch = v > 0.5f; } },
        { "arpSync", "Arp key sync", S::Pitch, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.arp.keySync = v > 0.5f; } },
        { "arpMode", "Arp mode", S::Pitch, K::Choice, 0, 17, 0, 1, -1, { "Up", "Down", "Up/Down", "Down/Up", "Up&Dn inc", "Up&Dn exc", "As played", "Random", "Rnd no rep", "Chord", "Order", "Inversion", "Pendulum", "Converge", "Diverge", "Pinky>Thumb", "Thumb>Pinky", "Sequence" }, "", [](Params& p, float v) { p.arp.mode = (int)v; } },
        { "arpRate", "Arp rate", S::Pitch, K::Choice, 0, 5, 3, 1, -1, { "1/4", "1/8", "1/8T", "1/16", "1/16T", "1/32" }, "",
          [](Params& p, float v) { static const float b[] = { 1.f, 0.5f, 1.f / 3.f, 0.25f, 1.f / 6.f, 0.125f }; p.arp.rateBeats = b[juce::jlimit(0, 5, (int)v)]; } },
        { "arpOct", "Arp octaves", S::Pitch, K::Choice, 0, 3, 0, 1, -1, { "1", "2", "3", "4" }, "", [](Params& p, float v) { p.arp.octaves = (int)v + 1; } },
        { "arpGate", "Arp gate", S::Pitch, K::Float, 5, 100, 60, 1, -1, {}, " %", [](Params& p, float v) { p.arp.gate = v / 100.f; } },
        { "arpSwing", "Arp swing", S::Pitch, K::Float, 0, 75, 0, 1, -1, {}, " %", [](Params& p, float v) { p.arp.swing = v / 100.f; } },
        { "arpVel", "Arp velocity", S::Pitch, K::Float, 0, 100, 100, 1, -1, {}, " %", [](Params& p, float v) { p.arp.vel = v / 100.f; } },
        { "arpRatchet", "Arp ratchet", S::Pitch, K::Float, 1, 4, 1, 1, -1, {}, "", [](Params& p, float v) { p.arp.ratchet = (int)std::lround(v); } },
        { "arpProb", "Arp probability", S::Pitch, K::Float, 0, 100, 100, 1, -1, {}, " %", [](Params& p, float v) { p.arp.prob = v / 100.f; } },
        { "arpSteps", "Arp steps", S::Pitch, K::Float, 1, 16, 16, 1, -1, {}, "", [](Params& p, float v) { p.arp.steps = (int)std::lround(v); } },
        // window power switches (number badges)
        { "winOscA", "OSC A on", S::Master, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.oscAOn = v > 0.5f; } },
        { "winMix", "A/B mix on", S::Master, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.mixOn = v > 0.5f; } },
        { "winOscB", "OSC B on", S::Master, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.oscBOn = v > 0.5f; } },
        { "winNoise", "Noise on", S::Master, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.noiseOn = v > 0.5f; } },
        { "winSub", "Sub on", S::Master, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.subOn = v > 0.5f; } },
        { "winPitch", "Pitch on", S::Master, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.pitchOn = v > 0.5f; } },
        { "winDrive", "Drive on", S::Master, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.driveOn = v > 0.5f; } },
        { "winFilter", "Filter on", S::Master, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.filterOn = v > 0.5f; } },
        { "winEnv", "Envelopes on", S::Master, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.envOn = v > 0.5f; } },
        { "winLfo", "LFO on", S::Master, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.lfoOn = v > 0.5f; } },
        { "winOut", "Output on", S::Master, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.outOn = v > 0.5f; } },
        { "winFx", "Effects on", S::Fx, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.fx.enabled = v > 0.5f; } },
        // effects (order set from the UI)
        { "crOn", "Bit-crush", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kCrush] = v > 0.5f; } },
        { "crBits", "Bits", S::Fx, K::Float, 1, 16, 12, 0.01f, -1, {}, "", [](Params& p, float v) { p.fx.crBits = v; } },
        { "crRate", "Sample", S::Fx, K::Float, 1, 48, 48, 0.01f, 12, {}, " kHz", [](Params& p, float v) { p.fx.crRateKHz = v; } },
        { "crMix", "Cr mix", S::Fx, K::Float, 0, 100, 50, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.crMix = v * 0.01f; } },
        { "psOn", "P-shift", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kPShift] = v > 0.5f; } },
        { "psSemi", "Semi", S::Fx, K::Float, -24, 24, 12, 1, -1, {}, " st", [](Params& p, float v) { p.fx.psSemi = v; } },
        { "psFine", "Fine", S::Fx, K::Float, -100, 100, 0, 0.01f, -1, {}, " ct", [](Params& p, float v) { p.fx.psFine = v; } },
        { "psMix", "PS mix", S::Fx, K::Float, 0, 100, 50, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.psMix = v * 0.01f; } },
        { "cbOn", "Comb", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kComb] = v > 0.5f; } },
        { "cbFreq", "Comb freq", S::Fx, K::Float, 20, 5000, 440, 0.01f, 400, {}, " Hz", [](Params& p, float v) { p.fx.cbFreq = v; } },
        { "cbFb", "Cb feedbk", S::Fx, K::Float, -95, 95, 60, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.cbFb = v * 0.01f; } },
        { "cbMix", "Cb mix", S::Fx, K::Float, 0, 100, 40, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.cbMix = v * 0.01f; } },
        { "rmOn", "Ring mod", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kRing] = v > 0.5f; } },
        { "rmFreq", "Rm freq", S::Fx, K::Float, 1, 5000, 220, 0.01f, 200, {}, " Hz", [](Params& p, float v) { p.fx.rmFreq = v; } },
        { "rmSpread", "Spread", S::Fx, K::Float, 0, 100, 20, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.rmSpread = v * 0.01f; } },
        { "rmMix", "Rm mix", S::Fx, K::Float, 0, 100, 50, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.rmMix = v * 0.01f; } },
        { "rvOn", "Reverb", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kReverb] = v > 0.5f; } },
        { "rvSize", "Size", S::Fx, K::Float, 0, 100, 50, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.rvSize = v * 0.01f; } },
        { "rvDamp", "Damp", S::Fx, K::Float, 0, 100, 40, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.rvDamp = v * 0.01f; } },
        { "rvMix", "Rev mix", S::Fx, K::Float, 0, 100, 15, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.rvMix = v * 0.01f; } },
        { "stOn", "Stutter", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kStutter] = v > 0.5f; } },
        { "stRate", "St rate", S::Fx, K::Float, 0, 1, 0.5f, 0.0001f, -1, {}, "", [](Params& p, float v) { p.fx.stRate = v; } },
        { "stRep", "Repeats", S::Fx, K::Float, 1, 16, 4, 1, -1, {}, "", [](Params& p, float v) { p.fx.stRep = v; } },
        { "stMix", "St mix", S::Fx, K::Float, 0, 100, 100, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.stMix = v * 0.01f; } },
        { "gtOn", "Gate", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kGate] = v > 0.5f; } },
        { "gtRate", "Gate rate", S::Fx, K::Float, 0, 1, 0.5f, 0.0001f, -1, {}, "", [](Params& p, float v) { p.fx.gtRate = v; } },
        { "gtDepth", "Gate depth", S::Fx, K::Float, 0, 100, 100, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.gtDepth = v * 0.01f; } },
        { "gtAtk", "Smooth", S::Fx, K::Float, 0, 100, 10, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.gtSmooth = v * 0.01f; } },
        { "rfOn", "Res filter", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kResFilter] = v > 0.5f; } },
        { "rfType", "Filter type", S::Fx, K::Float, 0, 1, 0, 0.0001f, -1, {}, "", [](Params& p, float v) { p.fx.rfType = v; } },
        { "rfCut", "Res cutoff", S::Fx, K::Float, 20, 18000, 2000, 0.01f, 800, {}, " Hz", [](Params& p, float v) { p.fx.rfCut = v; } },
        { "rfRes", "Reso", S::Fx, K::Float, 0, 100, 50, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.rfRes = v * 0.01f; } },
        { "cuOn", "Cutter", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kCutter] = v > 0.5f; } },
        { "cuRate", "Cut rate", S::Fx, K::Float, 0, 1, 0.66f, 0.0001f, -1, {}, "", [](Params& p, float v) { p.fx.cuRate = v; } },
        { "cuDuty", "Length", S::Fx, K::Float, 5, 100, 50, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.cuDuty = v * 0.01f; } },
        { "cuMix", "Cu mix", S::Fx, K::Float, 0, 100, 100, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.cuMix = v * 0.01f; } },
        { "rvsOn", "Reverse", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kReverse] = v > 0.5f; } },
        { "rvsLen", "Rvs length", S::Fx, K::Float, 0, 1, 0.5f, 0.0001f, -1, {}, "", [](Params& p, float v) { p.fx.rvsLen = v; } },
        { "rvsFade", "Fade", S::Fx, K::Float, 0, 100, 20, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.rvsFade = v * 0.01f; } },
        { "rvsMix", "Rvs mix", S::Fx, K::Float, 0, 100, 50, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.rvsMix = v * 0.01f; } },
        { "ddOn", "Dub delay", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kDubDelay] = v > 0.5f; } },
        { "ddTime", "Dub time", S::Fx, K::Float, 0, 1, 0.5f, 0.0001f, -1, {}, "", [](Params& p, float v) { p.fx.ddTime = v; } },
        { "ddFb", "Dub feedbk", S::Fx, K::Float, 0, 110, 70, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.ddFb = v * 0.01f; } },
        { "ddTone", "Tone", S::Fx, K::Float, 200, 8000, 1500, 0.01f, 1500, {}, " Hz", [](Params& p, float v) { p.fx.ddTone = v; } },
        { "dlOn", "Tempo dly", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kTempoDelay] = v > 0.5f; } },
        { "dlDiv", "Dly time", S::Fx, K::Float, 0, 1, 0.4545f, 0.0001f, -1, {}, "", [](Params& p, float v) { p.fx.dlDiv = v; } },
        { "dlFb", "Dly feedbk", S::Fx, K::Float, 0, 95, 35, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.dlFb = v * 0.01f; } },
        { "dlMix", "Dly mix", S::Fx, K::Float, 0, 100, 20, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.dlMix = v * 0.01f; } },
        { "tbOn", "Talkbox", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kTalkbox] = v > 0.5f; } },
        { "tbVowel", "Vowel", S::Fx, K::Float, 0, 1, 0, 0.0001f, -1, {}, "", [](Params& p, float v) { p.fx.tbVowel = v; } },
        { "tbShift", "Formant", S::Fx, K::Float, -12, 12, 0, 0.01f, -1, {}, " st", [](Params& p, float v) { p.fx.tbShift = v; } },
        { "tbMix", "Tb mix", S::Fx, K::Float, 0, 100, 70, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.tbMix = v * 0.01f; } },
        { "flOn", "Vib/Flang", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kFlanger] = v > 0.5f; } },
        { "flRate", "Fl rate", S::Fx, K::Float, 0.05f, 8, 0.3f, 0.01f, 1, {}, " Hz", [](Params& p, float v) { p.fx.flRate = v; } },
        { "flFb", "Fl feedbk", S::Fx, K::Float, 0, 95, 40, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.flFb = v * 0.01f; } },
        { "flMix", "Fl mix", S::Fx, K::Float, 0, 100, 35, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.flMix = v * 0.01f; } },
        { "dcOn", "Dirty comp", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kDirtyComp] = v > 0.5f; } },
        { "dcDrive", "Dc drive", S::Fx, K::Float, 0, 100, 50, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.dcDrive = v * 0.01f; } },
        { "dcSquash", "Squash", S::Fx, K::Float, 0, 100, 60, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.dcSquash = v * 0.01f; } },
        { "dcMix", "Dc mix", S::Fx, K::Float, 0, 100, 60, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.dcMix = v * 0.01f; } },
        { "chOn", "Chorus", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kChorus] = v > 0.5f; } },
        { "chRate", "Ch rate", S::Fx, K::Float, 0.05f, 5, 0.6f, 0.01f, 1, {}, " Hz", [](Params& p, float v) { p.fx.chRate = v; } },
        { "chDepth", "Ch depth", S::Fx, K::Float, 0, 100, 35, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.chDepth = v * 0.01f; } },
        { "chMix", "Ch mix", S::Fx, K::Float, 0, 100, 30, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.chMix = v * 0.01f; } },
        { "phOn", "Phaser", S::Fx, K::Bool, 0, 1, 0, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kPhaser] = v > 0.5f; } },
        { "phRate", "Ph rate", S::Fx, K::Float, 0.05f, 8, 0.5f, 0.01f, 1, {}, " Hz", [](Params& p, float v) { p.fx.phRate = v; } },
        { "phDepth", "Ph depth", S::Fx, K::Float, 0, 100, 50, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.phDepth = v * 0.01f; } },
        { "phMix", "Ph mix", S::Fx, K::Float, 0, 100, 40, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.phMix = v * 0.01f; } },
        { "ottOn", "OTT", S::Fx, K::Bool, 0, 1, 1, 1, -1, {}, "", [](Params& p, float v) { p.fx.on[kOtt] = v > 0.5f; } },
        { "ottDepth", "OTT depth", S::Fx, K::Float, 0, 100, 40, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.ottDepth = v * 0.01f; } },
        { "ottTime", "OTT time", S::Fx, K::Float, 0, 100, 50, 0.01f, -1, {}, " %", [](Params& p, float v) { p.fx.ottTime = v * 0.01f; } },
    };
    return t;
}

} // namespace tofalos
