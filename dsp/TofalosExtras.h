// Tofalos extras: noise generator (8 colours, tilt, HP/LP, sample & hold, own decay), 9-band graphic EQ, arpeggiator.
#pragma once
#include <array>
#include <cmath>
#include <cstdint>
#include <algorithm>
#include <vector>

namespace tofalos {

struct NoiseParams {
    int type = 0;            // WHITE PINK BROWN BLUE VIOLET GREY CRACKLE DIGITAL
    float tilt = 0.f;        // -1 (dark) .. +1 (bright)
    float hp = 20.f, lp = 18000.f;   // Hz
    float width = 0.5f;      // 0 mono .. 1 independent L/R
    float decayMs = 300.f;   // own envelope
    float shKHz = 48.f;      // sample & hold rate
    float envAmt = 1.f;      // 0 = steady, 1 = fully follows its decay
    bool retrig = true, keyTrack = false;
};

// one channel of coloured noise
struct NoiseColour {
    uint32_t s = 0x9E3779B9u;
    float b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, brown = 0, prev = 0, prev2 = 0, hold = 0, holdT = 1, tiltLp = 0, hpLp = 0, lpS = 0;
    float rnd() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (s >> 8) * (1.f / 8388608.f) - 1.f; }
    float colour(int type) {
        const float w = rnd();
        switch (type) {
        case 1: { // pink (Paul Kellet)
            b0 = 0.99886f * b0 + w * 0.0555179f; b1 = 0.99332f * b1 + w * 0.0750759f; b2 = 0.96900f * b2 + w * 0.1538520f;
            b3 = 0.86650f * b3 + w * 0.3104856f; b4 = 0.55000f * b4 + w * 0.5329522f; b5 = -0.7616f * b5 - w * 0.0168980f;
            const float p = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362f; b6 = w * 0.115926f; return p * 0.11f; }
        case 2: brown = (brown + 0.02f * w) / 1.02f; return brown * 3.5f;
        case 3: { const float o = (w - prev) * 0.5f; prev = w; return o; }
        case 4: { const float d = w - prev; const float o = (d - prev2) * 0.3f; prev2 = d; prev = w; return o; }
        case 5: { brown = (brown + 0.02f * w) / 1.02f; const float d = w - prev; prev = w; return brown * 1.6f + d * 0.25f; }   // grey: low + high, softer middle
        case 6: { const float r = rnd(); return std::fabs(r) > 0.996f ? (rnd() > 0 ? 1.f : -1.f) * (0.5f + 0.5f * std::fabs(rnd())) : 0.f; }   // crackle
        case 7: return std::round(w * 3.f) / 3.f;   // digital: 3-bit steps (sample & hold makes the rest)
        default: return w;
        }
    }
    float process(const NoiseParams& p, float sr, float lpHz) {
        // sample & hold (lower than the sample rate = grainier); DIGITAL defaults to a lower rate
        const float shHz = std::min(p.shKHz * 1000.f, sr) * (p.type == 7 ? 0.25f : 1.f);
        holdT += shHz / sr;
        if (holdT >= 1.f) { holdT -= std::floor(holdT); hold = colour(p.type); }
        float x = hold;
        // tilt around 1 kHz
        const float tc = 1.f - std::exp(-6.2831853f * 1000.f / sr);
        tiltLp += (x - tiltLp) * tc; const float hi = x - tiltLp;
        x = tiltLp * (1.f - p.tilt) + hi * (1.f + p.tilt);
        // high-pass then low-pass (one pole each, 6 dB/oct)
        const float hc = 1.f - std::exp(-6.2831853f * std::clamp(p.hp, 10.f, sr * 0.45f) / sr);
        hpLp += (x - hpLp) * hc; x -= hpLp;
        const float lc = 1.f - std::exp(-6.2831853f * std::clamp(lpHz, 20.f, sr * 0.45f) / sr);
        lpS += (x - lpS) * lc; return lpS;
    }
};

struct NoiseGen {
    NoiseColour c[2]; float env = 0.f;
    NoiseGen() { c[1].s = 0x7F4A7C15u; }
    void trigger(bool first, const NoiseParams& p) { if (p.retrig || first) env = 1.f; }
    // returns L/R noise (before the level), note frequency for key tracking
    void process(const NoiseParams& p, float sr, float noteHz, float& L, float& R) {
        const float lpHz = p.keyTrack ? std::clamp(p.lp * noteHz / 130.81f, 20.f, 20000.f) : p.lp;
        const float a = c[0].process(p, sr, lpHz), b = c[1].process(p, sr, lpHz);
        env *= std::exp(-1000.f / (std::max(p.decayMs, 1.f) * sr) * 3.f);
        const float g = (1.f - p.envAmt) + p.envAmt * env;
        L = (a * (1.f - 0.5f * p.width) + b * 0.5f * p.width) * g;
        R = (a * 0.5f * p.width + b * (1.f - 0.5f * p.width)) * g;
        if (p.width < 0.001f) R = L;
    }
};

// ---------- 9-band graphic EQ (peaking bells, RBJ), stereo ----------
struct GeqParams { bool on = true; std::array<float, 9> gainDb {}, freq { 63, 160, 400, 1000, 2500, 6300, 16000, 40, 10000 }, q { 1, 1, 1, 1, 1, 1, 1, 1, 1 }; };

struct GraphicEq {
    struct Bq { float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1[2] = { 0, 0 }, z2[2] = { 0, 0 }; };
    std::array<Bq, 9> b; GeqParams last; bool init = false; float sr = 48000.f;
    void prepare(float s) { sr = s; init = false; for (auto& q : b) { q.z1[0] = q.z1[1] = q.z2[0] = q.z2[1] = 0; } }
    void update(const GeqParams& p) {
        for (int i = 0; i < 9; ++i) {
            if (init && p.gainDb[i] == last.gainDb[i] && p.freq[i] == last.freq[i] && p.q[i] == last.q[i]) continue;
            const float A = std::pow(10.f, p.gainDb[i] / 40.f), w = 6.2831853f * std::clamp(p.freq[i], 20.f, sr * 0.45f) / sr;
            const float al = std::sin(w) / (2.f * std::max(p.q[i], 0.1f)), cw = std::cos(w), a0 = 1.f + al / A;
            auto& q = b[(size_t)i];
            q.b0 = (1.f + al * A) / a0; q.b1 = -2.f * cw / a0; q.b2 = (1.f - al * A) / a0; q.a1 = -2.f * cw / a0; q.a2 = (1.f - al / A) / a0;
        }
        last = p; init = true;
    }
    void process(const GeqParams& p, float* L, float* R, int n) {
        if (!p.on) return;
        update(p);
        for (auto& q : b) {
            if (std::fabs(q.b0 - 1.f) < 1e-6f && std::fabs(q.b2 - q.a2) < 1e-6f) continue;   // 0 dB band: skip
            for (int c = 0; c < 2; ++c) { float* x = c ? R : L; float z1 = q.z1[c], z2 = q.z2[c];
                for (int i = 0; i < n; ++i) { const float in = x[i], y = q.b0 * in + z1; z1 = q.b1 * in - q.a1 * y + z2; z2 = q.b2 * in - q.a2 * y; x[i] = y; }
                q.z1[c] = z1; q.z2[c] = z2; }
        }
    }
};

// ---------- arpeggiator (mono: one note at a time into the engine) ----------
struct ArpParams {
    bool on = true, latch = false, keySync = true; int mode = 0, octaves = 1, steps = 16; float rateBeats = 0.25f, gate = 0.6f, swing = 0.f, vel = 1.f, prob = 1.f; int ratchet = 1;
    std::array<bool, 16> pat {}, acc {};
};

struct Arp {
    struct Ev { int at; int note; float vel; bool on; };
    std::vector<int> held, order;   // sorted / as played
    int physical = 0; uint32_t s = 0x2545F491u;
    double beat = 0, nextBeat = 0, offBeat = -1; int k = 0, pos = 0, dir = 1, lastIdx = -1, playing = -1, sub = 0, subN = 1; double subLen = 0, stepStart = 0;
    float rnd01() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (s >> 8) * (1.f / 16777216.f); }
    void clear() { held.clear(); order.clear(); physical = 0; }
    void noteOn(int n, bool hostSync, const ArpParams& p) {
        if (p.latch && physical == 0) { held.clear(); order.clear(); }
        ++physical;
        const bool first = held.empty();
        if (std::find(held.begin(), held.end(), n) == held.end()) { held.push_back(n); std::sort(held.begin(), held.end()); order.push_back(n); }
        if (first) { pos = 0; dir = 1; lastIdx = -1; if (!hostSync || p.keySync) { org = beat; k = 0; nextBeat = beat; } }   // the pattern starts at once
    }
    void noteOff(int n, const ArpParams& p) {
        physical = std::max(0, physical - 1);
        if (p.latch) return;
        held.erase(std::remove(held.begin(), held.end(), n), held.end()); order.erase(std::remove(order.begin(), order.end(), n), order.end());
    }
    // the next note of the pattern from the held notes, spread over the octaves
    int pick(const ArpParams& p) {
        std::vector<int> src = (p.mode == 6 || p.mode == 10) ? order : held, seq;
        if (src.empty()) return -1;
        const int O = std::clamp(p.octaves, 1, 4);
        for (int o = 0; o < O; ++o) for (int n : src) seq.push_back(n + 12 * o);
        const int N = (int)seq.size();
        if (N == 1) return seq[0];
        auto up = [&] { const int v = seq[(size_t)(pos % N)]; pos = (pos + 1) % N; return v; };
        switch (p.mode) {
        case 1: { const int v = seq[(size_t)(N - 1 - pos % N)]; pos = (pos + 1) % N; return v; }                 // DOWN
        case 2: case 4: case 12: { // UP/DOWN incl. ends twice (4), pendulum
            const int L = p.mode == 4 ? 2 * N : 2 * N - 2; const int i = pos % L; pos = (pos + 1) % L;
            return p.mode == 4 ? (i < N ? seq[(size_t)i] : seq[(size_t)(2 * N - 1 - i)]) : (i < N ? seq[(size_t)i] : seq[(size_t)(2 * N - 2 - i)]); }
        case 3: { const int L = 2 * N - 2, i = pos % L; pos = (pos + 1) % L; return i < N ? seq[(size_t)(N - 1 - i)] : seq[(size_t)(i - N + 1)]; }   // DOWN/UP
        case 5: { const int L = std::max(2 * N - 2, 1), i = pos % L; pos = (pos + 1) % L; return i < N ? seq[(size_t)i] : seq[(size_t)(2 * N - 2 - i)]; }
        case 7: return seq[(size_t)std::min(N - 1, (int)(rnd01() * N))];                                       // RANDOM
        case 8: { int i; do i = std::min(N - 1, (int)(rnd01() * N)); while (i == lastIdx); lastIdx = i; return seq[(size_t)i]; }
        case 9: return seq[0];                                                                                  // CHORD (mono: root)
        case 11: { const int i = (pos % N + (pos / N)) % N; pos = (pos + 1) % (N * N); return seq[(size_t)i]; }  // INVERSION
        case 13: { const int i = pos % N, h = i / 2; pos = (pos + 1) % N; return (i % 2 == 0) ? seq[(size_t)h] : seq[(size_t)(N - 1 - h)]; }   // CONVERGE
        case 14: { const int i = pos % N, m = N / 2, h = (i + 1) / 2; pos = (pos + 1) % N; return seq[(size_t)std::clamp(i % 2 ? m - h : m + h, 0, N - 1)]; }   // DIVERGE
        case 15: { const int i = pos % (2 * (N - 1)); pos = (pos + 1) % (2 * (N - 1)); return i % 2 ? seq[(size_t)(N - 1)] : seq[(size_t)(i / 2)]; }   // PINKY > THUMB: top note between
        case 16: { const int i = pos % (2 * (N - 1)); pos = (pos + 1) % (2 * (N - 1)); return i % 2 ? seq[0] : seq[(size_t)(N - 1 - i / 2)]; }       // THUMB > PINKY
        default: return up();                                                                                   // UP, AS PLAYED, ORDER, SEQUENCE
        }
    }
    // advance over one block; bps = beats per sample (host tempo). Emits note events through emit(sample, note, vel, on).
    template <typename Emit>
    void run(const ArpParams& p, double beatAtStart, bool hostSync, double bps, int n, Emit&& emit) {
        if (!p.on) { if (playing >= 0) { emit(0, playing, 0.f, false); playing = -1; } return; }
        const double len = std::max((double)p.rateBeats, 1.0 / 64.0);
        auto stepAt = [&](int kk) { return org + kk * len + ((kk % 2) ? p.swing * len * 0.5 : 0.0); };
        if (hostSync && std::fabs(beatAtStart - beat) > 0.05) { beat = beatAtStart; org = 0; k = (int)std::ceil(beat / len - 1e-9); nextBeat = stepAt(k); }
        if (len != lastLen) { lastLen = len; org = hostSync ? 0.0 : beat; k = hostSync ? (int)std::ceil(beat / len - 1e-9) : 0; nextBeat = stepAt(k); }
        for (int i = 0; i < n; ++i, beat += bps) {
            if (playing >= 0 && offBeat >= 0 && beat >= offBeat) { emit(i, playing, 0.f, false); playing = -1; offBeat = -1; }
            if (sub > 0 && sub < subN && lastNote >= 0 && beat >= stepStart + sub * subLen) {   // ratchet repeats inside the step
                if (playing >= 0) emit(i, playing, 0.f, false);
                emit(i, lastNote, lastVel, true); playing = lastNote; offBeat = beat + subLen * p.gate; ++sub; }
            if (beat + 1e-9 < nextBeat) continue;
            const int S = std::clamp(p.steps, 1, 16), st = k % S;
            stepStart = beat; subN = std::clamp(p.ratchet, 1, 4); subLen = len / subN; sub = 0;
            ++k; nextBeat = stepAt(k); if (nextBeat <= beat) nextBeat = beat + len * 0.5;
            if (held.empty() || !p.pat[(size_t)st] || rnd01() > p.prob) { lastNote = -1; continue; }
            const int nt = pick(p); if (nt < 0) continue;
            lastNote = std::clamp(nt, 0, 127); lastVel = std::clamp(p.vel * (p.acc[(size_t)st] ? 1.f : 0.78f), 0.05f, 1.f);
            if (playing >= 0) emit(i, playing, 0.f, false);
            emit(i, lastNote, lastVel, true); playing = lastNote; offBeat = beat + subLen * p.gate; sub = 1;
        }
    }
    double org = 0, lastLen = -1;
    int lastNote = -1; float lastVel = 1.f;
};

} // namespace tofalos
