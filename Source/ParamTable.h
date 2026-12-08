// Every Tofalos parameter in one table: id, name, section, range, default and how it maps onto the engine.
#pragma once
#include <juce_audio_processors/juce_audio_processors.h>
#include "../dsp/TofalosEngine.h"
#include <functional>
#include <vector>

namespace tofalos {

enum class Section { Osc, OscB, Sub, Filter, Drive, AmpEnv, FiltEnv, Pitch, Lfo, Master, Count };

inline const char* sectionName(Section s) {
    static const char* n[] = { "Oscillator", "Osc B + Extras", "Sub", "Filter", "Drive", "Amp Envelope",
                               "Filter Envelope", "Pitch + Glide", "LFO", "Output" };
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
        { "dtype", "Drive type", S::Drive, K::Choice, 0, 4, 0, 1, -1, { "Soft", "Hard", "Tube", "Fold", "Rectify" }, "", [](Params& p, float v) { p.driveType = (DriveType)(int)v; } },
        { "drive", "Drive", S::Drive, K::Float, 0, 100, 8, 1, -1, {}, " %", [](Params& p, float v) { p.drive = v / 100.f; } },
        // amp envelope
        { "aDelay", "Delay", S::AmpEnv, K::Float, 0, 1000, 0, 1, 150, {}, " ms", [](Params& p, float v) { p.aDelay = v; } },
        { "aAttack", "Attack", S::AmpEnv, K::Float, 0, 2000, 3, 1, 150, {}, " ms", [](Params& p, float v) { p.aAttack = v; } },
        { "aHold", "Hold", S::AmpEnv, K::Float, 0, 1000, 0, 1, 150, {}, " ms", [](Params& p, float v) { p.aHold = v; } },
        { "aDecay", "Decay", S::AmpEnv, K::Float, 1, 4000, 300, 1, 400, {}, " ms", [](Params& p, float v) { p.aDecay = v; } },
        { "aSustain", "Sustain", S::AmpEnv, K::Float, 0, 100, 100, 1, -1, {}, " %", [](Params& p, float v) { p.aSustain = v / 100.f; } },
        { "aRelease", "Release", S::AmpEnv, K::Float, 1, 4000, 40, 1, 400, {}, " ms", [](Params& p, float v) { p.aRelease = v; } },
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
        { "fRelease", "Release", S::FiltEnv, K::Float, 1, 4000, 150, 1, 400, {}, " ms", [](Params& p, float v) { p.fRelease = v; } },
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
    };
    return t;
}

} // namespace tofalos
