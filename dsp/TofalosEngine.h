// Tofalos - mono bass synth engine (framework independent).
// Signal flow (per the research):
//   sub layer:  sine at note (0/-1 oct) -> amp env -> sub level ------------------------------+
//   mid layer:  unison osc A (+hard sync, morph) + Osc B + sub osc + ring + noise               |
//               -> wavefolder -> pre-filter drive -> split high-pass -> ladder filter            |
//               (with feedback, resonance bass comp) -> drive -> amp env -> mid level ------------+-> master -> soft limit
#pragma once
#include <cmath>
#include <cstdint>
#include <algorithm>
#include <array>
#include "TofalosFx.h"
#include "TofalosExtras.h"

namespace tofalos {

constexpr float kPi = 3.14159265358979f;
constexpr float kTwoPi = 6.28318530717959f;

enum class Wave { Sine, Triangle, Saw, Square, Pulse, HardSync };
enum class FilterMode { LP24, LP12, BP, HP };
enum class DriveType { Soft, Hard, Tube, Fold, Rect, Fuzz };
enum class Curve { Lin, Exp, Log };
enum class LfoShape { Sine, Triangle, Square, SawDown, SawUp, SampleHold, SmoothRandom };
enum class GlideCurve { Exp, Lin };

struct Params {
    FxParams fx;   // effects rack, applied after the engine by the processor
    GeqParams geq; ArpParams arp;   // graphic EQ (after the effects) and arpeggiator (before the engine), run by the processor
    NoiseParams noise;              // noise colour / filters / own decay
    // sub layer
    float subLevel = 0.85f; int subOct = 0;
    // mid oscillators
    Wave wave = Wave::Saw; int unison = 7; float detuneCents = 12.f; float stereoWidth = 0.8f;
    float pulseWidth = 0.5f; float syncRatio = 2.5f;
    float oscBLevel = 0.f; int oscBOct = 0; int oscBSemi = 0; float oscBFine = 7.f; Wave oscBWave = Wave::Saw;
    float abMix = 0.35f; bool mixEqPower = true; float mixLevel = 0.8f;   // A / B MIX device
    float oscBtoAFm = 0.f;      // linear FM index
    float ringLevel = 0.f;
    float subOscLevel = 0.f; int subOscOct = -1;   // square sub inside the filtered path
    float noiseLevel = 0.f;
    float fold = 0.f;           // 0..1
    float preDrive = 0.f;       // 0..1
    float drift = 0.f;          // 0..1 -> up to +-15 cents per note
    float midLevel = 0.6f;
    // filter
    float split = 110.f;        // Hz, high-pass on the mid layer
    float cutoff = 650.f; float resonance = 0.15f; // 0..1 (self-oscillates near 1)
    FilterMode filterMode = FilterMode::LP24;
    float filterFeedback = 0.f; // 0..1 output -> input (Brute-factor style)
    bool resBassComp = false;
    float keyTrack = 0.f;       // 0..2 (200%)
    float filterEnvAmt = 0.f;   // octaves, bipolar
    float velToCutoff = 0.f;    // octaves
    float oscBtoCutoff = 0.f;   // octaves of audio-rate filter FM
    // drive after the filter
    DriveType driveType = DriveType::Soft; float drive = 0.08f;
    // amp envelope (DAHDSR, ms)
    float aDelay = 0, aAttack = 3, aHold = 0, aDecay = 300, aSustain = 1.f, aRelease = 40;
    Curve aAttackCurve = Curve::Lin, aDecayCurve = Curve::Exp, aReleaseCurve = Curve::Exp;
    float velSens = 0.f; bool retrigger = true; bool legato = true;
    // filter envelope (ADSR, ms)
    float fAttack = 3, fDecay = 300, fSustain = 0.6f, fRelease = 150; bool fLoop = false;
    // pitch envelope
    float pitchEnvSemis = 0.f, pitchEnvDecay = 80.f;
    // LFO 1 -> cutoff
    LfoShape lfoShape = LfoShape::Sine; float lfoRateHz = 2.f; bool lfoSync = true; float lfoBeats = 0.5f; // 1/8 = 0.5 beat
    float lfoDepth = 0.f;       // octaves
    float lfoPhase = 0.f;       // 0..1 start phase on retrigger
    float lfoFadeMs = 0.f;
    // vibrato / glide / bend
    float vibRate = 5.f, vibCents = 0.f;
    float glideMs = 80.f; bool portamento = false; GlideCurve glideCurve = GlideCurve::Exp;
    float bendRange = 2.f;
    float master = 0.7f;
    // window power switches (the number badge in the UI): off = that section is muted or bypassed
    bool oscAOn = true, mixOn = true, oscBOn = true, noiseOn = true, subOn = true, pitchOn = true,
         driveOn = true, filterOn = true, envOn = true, lfoOn = true, outOn = true;
};

// ---------- building blocks ----------
inline float polyBlep(float t, float dt) {
    if (t < dt) { t /= dt; return t + t - t * t - 1.f; }
    if (t > 1.f - dt) { t = (t - 1.f) / dt; return t * t + t + t + 1.f; }
    return 0.f;
}

struct Rng {
    uint32_t s = 0x12345678u;
    float next() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (s >> 8) * (1.f / 8388608.f) - 1.f; } // -1..1
};

// Band-limited oscillator with optional hard sync (slave reset by an internal master).
struct Osc {
    float phase = 0, master = 0, triState = 0;
    float process(Wave w, float freq, float sr, float pw, float syncRatio) {
        const float dt = std::min(freq / sr, 0.49f);
        float out = 0.f;
        switch (w) {
        case Wave::Sine: out = std::sin(kTwoPi * phase); break;
        case Wave::Triangle: { // integrated band-limited square
            float sq = (phase < 0.5f ? 1.f : -1.f) + polyBlep(phase, dt) - polyBlep(std::fmod(phase + 0.5f, 1.f), dt);
            triState = triState + 4.f * dt * sq; triState *= 0.9995f; out = triState; break; }
        case Wave::Saw: out = 2.f * phase - 1.f - polyBlep(phase, dt); break;
        case Wave::Square: pw = 0.5f; [[fallthrough]];
        case Wave::Pulse: {
            out = (phase < pw ? 1.f : -1.f) + polyBlep(phase, dt) - polyBlep(std::fmod(phase + 1.f - pw, 1.f), dt);
            out += 2.f * pw - 1.f; break; }   // remove DC so PWM does not thump
        case Wave::HardSync: { // master at freq, slave saw at freq*ratio, reset on master wrap
            const float sdt = std::min(dt * syncRatio, 0.49f);
            out = 2.f * phase - 1.f - polyBlep(phase, sdt);
            master += dt;
            if (master >= 1.f) {
                master -= 1.f;
                const float frac = master / dt;          // how far past the reset we are
                const float before = 2.f * phase - 1.f;  // value that is cut
                phase = frac * sdt;
                const float jump = before - (2.f * phase - 1.f);
                // band-limit the reset with a polyBLEP-sized correction
                float t = frac; out -= jump * 0.5f * (t * t - 2.f * t + 1.f);
            } else {
                phase += sdt; if (phase >= 1.f) phase -= 1.f;
            }
            return out; }
        }
        phase += dt; if (phase >= 1.f) phase -= 1.f;
        return out;
    }
};

// 2-pole state-variable (TPT) high-pass, used for the split.
struct SvfHp {
    float ic1 = 0, ic2 = 0;
    float process(float x, float fc, float sr) {
        const float g = std::tan(kPi * std::min(fc, sr * 0.45f) / sr), k = 1.414f;
        const float a1 = 1.f / (1.f + g * (g + k)), a2 = g * a1, a3 = g * a2;
        const float v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2.f * v1 - ic1; ic2 = 2.f * v2 - ic2;
        return x - k * v1 - v2;
    }
};

// Zero-delay-feedback 4-pole ladder (Zavalishin), tanh at the input stage, multimode taps.
struct Ladder {
    float s[4] = {0, 0, 0, 0}; float lastOut = 0;
    float process(float x, float fc, float res, FilterMode mode, float sr, float fb, bool bassComp) {
        fc = std::clamp(fc, 10.f, sr * 0.45f);
        const float g = std::tan(kPi * fc / sr), G = g / (1.f + g);
        const float k = res * 4.f;                           // 4 = self-oscillation
        x += fb * std::tanh(lastOut * 1.5f);                 // external feedback (one-sample delay is fine here)
        if (bassComp) x *= 1.f + 0.5f * k;                   // restore the low end lost to resonance
        // ZDF ladder: u = (x - k*S) / (1 + k*G^4), S = the stage states seen at the output
        const float G4 = G * G * G * G;
        const float Sp = (G * G * G * s[0] + G * G * s[1] + G * s[2] + s[3]) / (1.f + g);
        float in = (x - k * Sp) / (1.f + k * G4);
        in = std::tanh(in);
        float y[4]; float v = in;
        for (int i = 0; i < 4; ++i) {
            const float vv = (v - s[i]) * G;
            y[i] = vv + s[i];
            s[i] = y[i] + vv;
            v = y[i];
        }
        float out;
        switch (mode) {
        case FilterMode::LP24: out = y[3]; break;
        case FilterMode::LP12: out = y[1]; break;
        case FilterMode::BP:   out = 2.f * (y[1] - y[3]); break;   // 12 dB band-pass mix
        case FilterMode::HP:   out = in - 4.f * y[0] + 6.f * y[1] - 4.f * y[2] + y[3]; break;
        default: out = y[3];
        }
        lastOut = out;
        return out;
    }
};

inline float shapeCurve(Curve c, float t, bool rising) {
    // t 0..1 -> 0..1; Exp: slow start rising / fast start falling (analog-like), Log: the opposite
    auto slow = [](float u) { return (std::exp(4.f * u) - 1.f) / (std::exp(4.f) - 1.f); };
    auto fast = [](float u) { return (1.f - std::exp(-4.f * u)) / (1.f - std::exp(-4.f)); };
    if (c == Curve::Lin) return t;
    return ((c == Curve::Exp) == rising) ? slow(t) : fast(t);
}

// DAHDSR with per-segment curves, optional AD loop.
struct Env {
    enum Stage { Idle, Delay, Attack, Hold, Decay, Sustain, Release } stage = Idle;
    float value = 0, start = 0, t = 0, peak = 1;
    void trigger(bool fromZero, float pk) { start = fromZero ? 0.f : value; peak = pk; stage = Delay; t = 0; }
    void release() { if (stage != Idle) { start = value; stage = Release; t = 0; } }
    float process(float sr, float dl, float at, float ho, float de, float su, float re,
                  Curve ac, Curve dc, Curve rc, bool loop) {
        const float inc = 1000.f / sr;   // ms per sample
        auto seg = [&](float len) { t += inc; return len <= 0.f ? 1.f : std::min(1.f, t / len); };
        switch (stage) {
        case Idle: value = 0; break;
        case Delay: { float u = seg(dl); value = start * (1.f - u); if (u >= 1) { stage = Attack; t = 0; start = value; } break; }
        case Attack: { float u = seg(std::max(at, 0.5f)); value = start + (peak - start) * shapeCurve(ac, u, true); if (u >= 1) { stage = Hold; t = 0; } break; }
        case Hold: { float u = seg(ho); value = peak; if (u >= 1) { stage = Decay; t = 0; } break; }
        case Decay: { const float target = loop ? 0.f : peak * su; float u = seg(std::max(de, 0.5f));
            value = peak + (target - peak) * shapeCurve(dc, u, false);
            if (u >= 1) { if (loop) { stage = Attack; start = value; } else stage = Sustain; t = 0; } break; }
        case Sustain: value = peak * su; break;
        case Release: { float u = seg(std::max(re, 0.5f)); value = start * (1.f - shapeCurve(rc, u, false));
            if (u >= 1) { stage = Idle; value = 0; } break; }
        }
        return value;
    }
};

struct Lfo {
    float phase = 0, sh = 0, shPrev = 0; Rng rng;
    float process(LfoShape s, float hz, float sr) {
        const float p = phase; phase += hz / sr;
        if (phase >= 1.f) { phase -= std::floor(phase); shPrev = sh; sh = rng.next(); }
        switch (s) {
        case LfoShape::Sine: return std::sin(kTwoPi * p);
        case LfoShape::Triangle: return 1.f - 4.f * std::fabs(std::fmod(p + 0.25f, 1.f) - 0.5f);
        case LfoShape::Square: return p < 0.5f ? 1.f : -1.f;
        case LfoShape::SawDown: return 1.f - 2.f * p;
        case LfoShape::SawUp: return 2.f * p - 1.f;
        case LfoShape::SampleHold: return sh;
        case LfoShape::SmoothRandom: { float u = (1.f - std::cos(kPi * p)) * 0.5f; return shPrev + (sh - shPrev) * u; }
        }
        return 0.f;
    }
};

inline float driveShape(DriveType t, float x, float amt) {
    if (amt <= 0.f) return x;
    const float k = 1.f + amt * 8.f;
    switch (t) {
    case DriveType::Soft: return std::tanh(k * x) / std::tanh(k);
    case DriveType::Hard: return std::clamp(k * x, -1.f, 1.f) / std::min(1.f, k);
    case DriveType::Tube: return x >= 0 ? std::tanh(k * x) / std::tanh(k) : 0.9f * std::tanh(0.6f * k * x) / std::tanh(0.6f * k);
    case DriveType::Fold: return std::sin(x * (1.f + amt * 4.f) * kPi * 0.5f);
    case DriveType::Rect: { float u = std::tanh(k * x) / std::tanh(k); return 0.55f * u + 0.45f * std::fabs(u); }
    // fuzz: very high gain into an exponential knee, close to a square wave as the drive goes up
    case DriveType::Fuzz: { const float g = 4.f * k; return (x >= 0.f ? 1.f : -1.f) * (1.f - std::exp(-std::fabs(g * x))) / (1.f - std::exp(-g)); }
    }
    return x;
}

// ---------- the engine ----------
class Engine {
public:
    Params p;
    void prepare(double sampleRate) { sr = (float)sampleRate; reset(); }
    void reset() {
        for (auto& o : uni) o = Osc{};
        for (int i = 0; i < 7; ++i) uni[i].phase = 0.5f * (rng.next() + 1.f);
        ladder[0] = ladder[1] = Ladder{}; hp[0] = hp[1] = SvfHp{}; ampEnv = Env{}; filtEnv = Env{}; held = 0; dcL = dcR = dcxL = dcxR = 0;
    }
    void setTempo(double bpm) { tempo = (float)bpm; }
    void setPitchBend(float v) { bend = std::clamp(v, -1.f, 1.f); }   // -1..1
    void setModWheel(float v) { modWheel = std::clamp(v, 0.f, 1.f); }

    void noteOn(int note, float velocity) {
        const bool leg = held > 0;
        pushNote(note);
        targetSemi = (float)note;
        const bool glide = (leg || p.portamento) && p.glideMs > 0.f && played;
        if (!glide) curSemi = targetSemi;
        glideFrom = curSemi; glideT = 0.f; played = true;
        vel = velocity;
        for (auto& d : driftC) d = rng.next() * p.drift * 15.f;
        noiseGen.trigger(!leg, p.noise);
        if (!(leg && p.legato)) {
            const float vf = 1.f - p.velSens * (1.f - velocity);
            ampEnv.trigger(p.retrigger, vf); filtEnv.trigger(p.retrigger, vf);
            pitchEnv = 1.f; lfo.phase = p.lfoPhase; lfoFade = p.lfoFadeMs > 0 ? 0.f : 1.f;
        }
    }
    void noteOff(int note) {
        removeNote(note);
        if (held > 0) { // fall back to the last held note, legato
            targetSemi = (float)stack[held - 1]; glideFrom = curSemi; glideT = 0.f;
            if (p.glideMs <= 0.f) curSemi = targetSemi;
        } else { ampEnv.release(); filtEnv.release(); }
    }
    float currentSemitone() const { return curSemi; }
    void allNotesOff() { held = 0; ampEnv.release(); filtEnv.release(); }

    void process(float* L, float* R, int n) {
        const float invSr = 1.f / sr;
        const float lfoHz = p.lfoSync ? tempo / 60.f / std::max(p.lfoBeats, 0.0625f) : p.lfoRateHz;
        const int U = std::clamp(p.unison, 1, 7);
        const float uniGain = 0.8f / std::sqrt((float)U);
        for (int i = 0; i < n; ++i) {
            // pitch: glide, bend, vibrato, pitch env
            if (!p.pitchOn) curSemi = targetSemi;
            if (curSemi != targetSemi) {
                if (p.glideCurve == GlideCurve::Exp) {
                    const float c = 1.f - std::exp(-invSr * 1000.f / std::max(p.glideMs / 3.f, 0.1f));
                    curSemi += (targetSemi - curSemi) * c; if (std::fabs(targetSemi - curSemi) < 1e-3f) curSemi = targetSemi;
                } else {
                    glideT += invSr * 1000.f / std::max(p.glideMs, 0.1f);
                    curSemi = glideT >= 1.f ? targetSemi : glideFrom + (targetSemi - glideFrom) * glideT;
                }
            }
            pitchEnv *= std::exp(-invSr * 1000.f / std::max(p.pitchEnvDecay, 1.f) * 3.f);
            vibPhase += p.vibRate * invSr; if (vibPhase >= 1.f) vibPhase -= 1.f;
            const float semi = curSemi + bend * p.bendRange + (p.pitchOn ? p.pitchEnvSemis * pitchEnv
                             + p.vibCents * 0.01f * std::sin(kTwoPi * vibPhase) : 0.f);
            const float f = 440.f * std::exp2((semi - 69.f) / 12.f);

            // osc B
            const float fB = f * std::exp2(p.oscBOct + p.oscBSemi / 12.f + p.oscBFine / 1200.f);
            const float b = p.oscBOn ? oscB.process(p.oscBWave, fB, sr, p.pulseWidth, 1.f) : 0.f;

            // unison osc A with linear FM from osc B
            float mL = 0, mR = 0, monoA = 0;
            const float fA = std::max(1.f, f * (1.f + p.oscBtoAFm * b));
            for (int v = 0; p.oscAOn && v < U; ++v) {
                const float x = U < 2 ? 0.f : (float)v / (U - 1) * 2.f - 1.f;
                const float cents = x * p.detuneCents + driftC[v];
                const float s = uni[v].process(p.wave, fA * std::exp2(cents / 1200.f), sr, p.pulseWidth, p.syncRatio);
                const float pan = x * p.stereoWidth;
                mL += s * std::sqrt(0.5f * (1.f - pan)); mR += s * std::sqrt(0.5f * (1.f + pan)); monoA += s;
            }
            mL *= uniGain * 1.414f; mR *= uniGain * 1.414f; monoA *= uniGain;

            // A / B MIX: crossfade A against B (B at its OSC B level); normalised so the default mix (35 %, EQ power, 80 %) keeps the old level
            float gA = 1.f, gB = 1.f;
            if (p.mixOn) {
                const float xm = std::clamp(p.abMix, 0.f, 1.f), lv = p.mixLevel / (0.8f * 0.8526f);
                gA = (p.mixEqPower ? std::cos(xm * kPi * 0.5f) : 1.f - xm) * lv;
                gB = (p.mixEqPower ? std::sin(xm * kPi * 0.5f) : xm) * p.mixLevel / (0.8f * 0.5225f);
                mL *= gA; mR *= gA;
            }

            // extra sources, mono
            const float subSq = subOsc.process(Wave::Square, f * std::exp2((float)p.subOscOct), sr, 0.5f, 1.f);
            float extra = b * p.oscBLevel * 0.5f * gB + monoA * b * p.ringLevel * 0.8f + subSq * p.subOscLevel * 0.5f
                        ;
            float nL = 0.f, nR = 0.f;
            if (p.noiseOn && p.noiseLevel > 0.f) { noiseGen.process(p.noise, sr, f, nL, nR); nL *= p.noiseLevel * 0.5f; nR *= p.noiseLevel * 0.5f; }
            float xs[2] = { mL + extra + nL, mR + extra + nR };

            // envelopes and modulation
            const float aEnvRaw = ampEnv.process(sr, p.aDelay, p.aAttack, p.aHold, p.aDecay, p.aSustain, p.aRelease,
                                              p.aAttackCurve, p.aDecayCurve, p.aReleaseCurve, false);
            const float fEnv = filtEnv.process(sr, p.aDelay, p.fAttack, 0.f, p.fDecay, p.fSustain, p.fRelease,
                                               Curve::Lin, Curve::Exp, Curve::Exp, p.fLoop) * (p.envOn ? 1.f : 0.f);
            // envelopes off: a plain gate with a 3 ms ramp instead of the amp envelope
            gateLv += ((held > 0 ? 1.f : 0.f) - gateLv) * (1.f - std::exp(-invSr / 0.003f));
            const float aEnv = p.envOn ? aEnvRaw : gateLv;
            if (lfoFade < 1.f) lfoFade = std::min(1.f, lfoFade + invSr * 1000.f / std::max(p.lfoFadeMs, 1.f));
            const float lfoV = lfo.process(p.lfoShape, lfoHz, sr) * lfoFade * (p.lfoOn ? 1.f : 0.f);
            const float oct = p.filterEnvAmt * fEnv + (p.lfoDepth + modWheel * 2.f) * lfoV
                            - p.velToCutoff * (1.f - vel) + p.oscBtoCutoff * b
                            + p.keyTrack * (semi - 36.f) / 12.f;
            const float fc = p.cutoff * std::exp2(oct);

            // mid chain, stereo: each side through its own filter so the unison spread survives
            const float midOut = p.mixOn ? aEnv * p.midLevel * 0.75f : 0.f;
            float o[2];
            for (int c = 0; c < 2; ++c) {
                float m = xs[c];
                if (p.fold > 0.f) m = std::sin(m * (1.f + p.fold * 5.f) * kPi * 0.5f);
                if (p.driveOn && p.preDrive > 0.f) { const float k = 1.f + p.preDrive * 8.f; m = std::tanh(k * m) / std::tanh(k) / (1.f + p.preDrive * 2.5f); }
                m = hp[c].process(m, p.split, sr);
                if (p.filterOn) m = ladder[c].process(m, fc, p.resonance, p.filterMode, sr, p.filterFeedback * 0.9f, p.resBassComp);
                if (p.driveOn) m = driveShape(p.driveType, m * (p.drive > 0 ? 0.5f + p.drive : 1.f), p.drive);
                o[c] = m * midOut;
            }
            float oL = o[0], oR = o[1];

            // sub layer: pure sine, mono
            subPhase += f * std::exp2((float)p.subOct) * invSr; if (subPhase >= 1.f) subPhase -= 1.f;
            const float sub = p.subOn ? std::sin(kTwoPi * subPhase) * aEnv * p.subLevel * 0.6f : 0.f;
            oL += sub; oR += sub;

            // DC blocker (rectifier, pulse) + master + gentle soft limit
            oL = dcBlock(oL, dcxL, dcL); oR = dcBlock(oR, dcxR, dcR);
            const float mg = p.outOn ? p.master : 0.f;
            L[i] = softLimit(oL * mg); R[i] = softLimit(oR * mg);
        }
    }

private:
    float sr = 48000.f, tempo = 120.f, bend = 0, modWheel = 0, vel = 1;
    std::array<Osc, 7> uni; Osc oscB, subOsc; Ladder ladder[2]; SvfHp hp[2]; Env ampEnv, filtEnv; Lfo lfo; Rng rng; NoiseGen noiseGen;
    float driftC[7] = {0};
    float curSemi = 36, targetSemi = 36, glideFrom = 36, glideT = 1, pitchEnv = 0, vibPhase = 0, subPhase = 0, lfoFade = 1;
    bool played = false;
    int stack[16] = {0}; int held = 0;
    float dcL = 0, dcR = 0, dcxL = 0, dcxR = 0, gateLv = 0;

    void pushNote(int n) { removeNote(n); if (held < 16) stack[held++] = n; }
    void removeNote(int n) { int j = 0; for (int i = 0; i < held; ++i) if (stack[i] != n) stack[j++] = stack[i]; held = j; }
    static float softLimit(float x) { return std::fabs(x) < 0.8f ? x : std::copysign(0.8f + 0.2f * std::tanh((std::fabs(x) - 0.8f) / 0.2f), x); }
    float dcBlock(float x, float& x1, float& y1) { const float y = x - x1 + 0.9995f * y1; x1 = x; y1 = y; return y; }
};

} // namespace tofalos
