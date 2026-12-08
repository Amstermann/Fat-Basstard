// Tofalos - effects rack (framework independent): 18 units in a user-set order, after the synth.
// Tempo-synced units (stutter, gate, cutter, reverse, dub delay, tempo delay) follow the host's tempo and beat position.
#pragma once
#include <cmath>
#include <cstdint>
#include <algorithm>
#include <array>
#include <vector>

namespace tofalos {

enum FxUnit { kCrush, kPShift, kComb, kRing, kReverb, kStutter, kGate, kResFilter, kCutter, kReverse,
              kDubDelay, kTempoDelay, kTalkbox, kFlanger, kDirtyComp, kChorus, kPhaser, kOtt, kFxCount };

// short ids used by the UI for the chain order
inline const char* fxKey(int u) {
    static const char* k[] = { "cr", "ps", "cb", "rm", "rv", "st", "gt", "rf", "cu", "rvs", "dd", "dl", "tb", "fl", "dc", "ch", "ph", "ott" };
    return k[u];
}

struct FxParams {
    bool on[kFxCount] = {};
    bool enabled = true;   // EFFECTS window power switch
    float crBits = 12, crRateKHz = 48, crMix = 0.5f;
    float psSemi = 12, psFine = 0, psMix = 0.5f;
    float cbFreq = 440, cbFb = 0.6f, cbMix = 0.4f;
    float rmFreq = 220, rmSpread = 0.2f, rmMix = 0.5f;
    float rvSize = 0.5f, rvDamp = 0.4f, rvMix = 0.15f;
    float stRate = 0.5f, stRep = 4, stMix = 1;
    float gtRate = 0.5f, gtDepth = 1, gtSmooth = 0.1f;
    float rfType = 0, rfCut = 2000, rfRes = 0.5f;
    float cuRate = 0.66f, cuDuty = 0.5f, cuMix = 1;
    float rvsLen = 0.5f, rvsFade = 0.2f, rvsMix = 0.5f;
    float ddTime = 0.5f, ddFb = 0.7f, ddTone = 1500;
    float dlDiv = 0.4545f, dlFb = 0.35f, dlMix = 0.2f;
    float tbVowel = 0, tbShift = 0, tbMix = 0.7f;
    float flRate = 0.3f, flFb = 0.4f, flMix = 0.35f;
    float dcDrive = 0.5f, dcSquash = 0.6f, dcMix = 0.6f;
    float chRate = 0.6f, chDepth = 0.35f, chMix = 0.3f;
    float phRate = 0.5f, phDepth = 0.5f, phMix = 0.4f;
    float ottDepth = 0.4f, ottTime = 0.5f;
};

namespace fxd {

// a stepped selector stored as 0..1 -> index
inline int pick(float v, int n) { return std::clamp((int)std::lround(v * (n - 1)), 0, n - 1); }

struct Delay {
    std::vector<float> b; int w = 0;
    void init(int n) { b.assign((size_t)std::max(n, 4), 0.f); w = 0; }
    void push(float x) { b[(size_t)w] = x; if (++w >= (int)b.size()) w = 0; }
    // d samples back from the newest written sample (d >= 1)
    float read(float d) const {
        const int n = (int)b.size(); d = std::clamp(d, 1.f, (float)(n - 2));
        float r = (float)w - d; while (r < 0) r += (float)n;
        const int i0 = (int)r; const float fr = r - (float)i0; const int i1 = i0 + 1 >= n ? 0 : i0 + 1;
        return b[(size_t)i0] + (b[(size_t)i1] - b[(size_t)i0]) * fr;
    }
    void clear() { std::fill(b.begin(), b.end(), 0.f); }
};

// Cytomic TPT state variable filter
struct Svf {
    float s1 = 0, s2 = 0;
    void reset() { s1 = s2 = 0; }
    // mode 0 LP, 1 BP, 2 HP
    float process(float x, float hz, float k, float sr, int mode) {
        const float g = std::tan(3.14159265f * std::clamp(hz, 10.f, sr * 0.45f) / sr);
        const float a1 = 1.f / (1.f + g * (g + k)), a2 = g * a1, a3 = g * a2;
        const float v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
        s1 = 2.f * v1 - s1; s2 = 2.f * v2 - s2;
        return mode == 0 ? v2 : mode == 1 ? v1 : x - k * v1 - v2;
    }
};

struct OnePole {
    float z = 0;
    float lp(float x, float hz, float sr) { const float a = 1.f - std::exp(-6.2831853f * hz / sr); z += (x - z) * a; return z; }
};

// Freeverb-style reverb, one channel
struct Verb {
    static constexpr int NC = 8, NA = 4;
    Delay comb[NC], ap[NA]; float lpz[NC] = {}; int cl[NC] = {}, al[NA] = {};
    void init(float sr, int spread) {
        static const int cT[NC] = { 1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617 }, aT[NA] = { 556, 441, 341, 225 };
        const float k = sr / 44100.f;
        for (int i = 0; i < NC; ++i) { cl[i] = (int)((cT[i] + spread) * k); comb[i].init(cl[i] + 2); lpz[i] = 0; }
        for (int i = 0; i < NA; ++i) { al[i] = (int)((aT[i] + spread) * k); ap[i].init(al[i] + 2); }
    }
    float process(float x, float room, float damp) {
        float o = 0;
        for (int i = 0; i < NC; ++i) {
            const float y = comb[i].read((float)cl[i]);
            lpz[i] = y * (1.f - damp) + lpz[i] * damp;
            comb[i].push(x + lpz[i] * room); o += y;
        }
        for (int i = 0; i < NA; ++i) { const float bo = ap[i].read((float)al[i]); ap[i].push(o + bo * 0.5f); o = bo - o; }
        return o;
    }
};

} // namespace fxd

class FxRack {
public:
    FxParams p;

    void prepare(float sampleRate) {
        sr = sampleRate;
        const int big = (int)(sr * 8.f);   // 4 beats at 30 BPM
        for (int c = 0; c < 2; ++c) {
            psD[c].init((int)(sr * 0.1f)); cbD[c].init((int)(sr / 20.f) + 4); flD[c].init((int)(sr * 0.02f)); chD[c].init((int)(sr * 0.05f));
            ddD[c].init(big); dlD[c].init(big); stB[c].assign((size_t)big, 0.f); rvsB[c][0].assign((size_t)big, 0.f); rvsB[c][1].assign((size_t)big, 0.f);
            verb[c].init(sr, c ? 23 : 0);
        }
        reset();
    }
    void reset() {
        for (int c = 0; c < 2; ++c) {
            for (auto& f : rf[c]) f.reset();
            for (auto& f : tb[c]) f.reset();
            for (auto& z : phZ[c]) z = 0;
            for (auto& v : ottEnv[c]) v = 0;
            crHeld[c] = 0; ddTone[c] = {}; dcEnv[c] = 0; phFb[c] = 0; ottLo[c] = {}; ottHi[c] = {};
        }
        gtG = cuG = 1; crPh = 0; psPh = 0; rmPh[0] = rmPh[1] = 0; flPh = chPh = phPh = 0; rvsPrev = 0; rvsCur = 0;
    }
    void setOrder(const std::array<int, kFxCount>& o) { order = o; }
    const std::array<int, kFxCount>& getOrder() const { return order; }
    // host tempo; ppq = beat position at the block start when the transport runs, else free running
    void setTransport(double bpm, bool playing, double ppq) { tempo = bpm > 20 ? bpm : 120; if (playing) beat = ppq; }

    void process(float* L, float* R, int n) {
        bool any = false; for (bool b : p.on) any = any || b;
        any = any && p.enabled;
        const double dBeat = tempo / 60.0 / sr;
        if (!any) { beat += dBeat * n; return; }
        const float spb = (float)(60.0 / tempo * sr);   // samples per beat
        for (int i = 0; i < n; ++i) {
            float x[2] = { L[i], R[i] };
            for (int u : order) if (p.on[u]) unit(u, x, spb);
            L[i] = soft(x[0]); R[i] = soft(x[1]);
            beat += dBeat;
        }
    }

private:
    float sr = 48000.f; double tempo = 120, beat = 0;
    std::array<int, kFxCount> order { kCrush, kPShift, kComb, kRing, kReverb, kStutter, kGate, kResFilter, kCutter, kReverse,
                                      kDubDelay, kTempoDelay, kTalkbox, kFlanger, kDirtyComp, kChorus, kPhaser, kOtt };
    // state
    float crHeld[2] = {}, crPh = 0, psPh = 0, rmPh[2] = {}, gtG = 1, cuG = 1, flPh = 0, chPh = 0, phPh = 0;
    fxd::Delay psD[2], cbD[2], flD[2], chD[2], ddD[2], dlD[2];
    fxd::Verb verb[2];
    std::vector<float> stB[2], rvsB[2][2]; int rvsCur = 0; double rvsPrev = 0;
    fxd::Svf rf[2][2], tb[2][3]; fxd::OnePole ddTone[2], ottLo[2], ottHi[2];
    float dcEnv[2] = {}, phZ[2][6] = {}, phFb[2] = {}, ottEnv[2][3] = {};

    static float soft(float x) { return std::fabs(x) < 0.9f ? x : std::copysign(0.9f + 0.1f * std::tanh((std::fabs(x) - 0.9f) / 0.1f), x); }
    static float mixf(float dry, float wet, float m) { return dry + (wet - dry) * m; }
    static float dbToLin(float d) { return std::pow(10.f, d / 20.f); }

    void unit(int u, float* x, float spb) {
        using namespace fxd;
        switch (u) {
        case kCrush: {
            crPh += p.crRateKHz * 1000.f / sr;
            const bool take = crPh >= 1.f; if (take) crPh -= std::floor(crPh);
            const float lv = std::pow(2.f, std::clamp(p.crBits, 1.f, 16.f) - 1.f);
            for (int c = 0; c < 2; ++c) { if (take) crHeld[c] = std::round(x[c] * lv) / lv; x[c] = mixf(x[c], crHeld[c], p.crMix); }
        } break;
        case kPShift: {   // two crossfaded read heads over a 60 ms window
            const float ratio = std::exp2((p.psSemi + p.psFine * 0.01f) / 12.f), W = sr * 0.06f;
            psPh += (1.f - ratio) / W; psPh -= std::floor(psPh);
            const float p2 = psPh + 0.5f - std::floor(psPh + 0.5f), g1 = std::sin(3.14159265f * psPh), g2 = std::sin(3.14159265f * p2);
            for (int c = 0; c < 2; ++c) { psD[c].push(x[c]); const float w = psD[c].read(1.f + psPh * W) * g1 + psD[c].read(1.f + p2 * W) * g2; x[c] = mixf(x[c], w, p.psMix); }
        } break;
        case kComb: {
            const float d = sr / std::clamp(p.cbFreq, 20.f, 5000.f), g = std::clamp(p.cbFb, -0.95f, 0.95f);
            for (int c = 0; c < 2; ++c) { const float y = x[c] + g * cbD[c].read(d); cbD[c].push(y); x[c] = mixf(x[c], y * (1.f - 0.6f * std::fabs(g)), p.cbMix); }
        } break;
        case kRing: {
            const float f[2] = { p.rmFreq, p.rmFreq * (1.f + p.rmSpread * 0.25f) };
            for (int c = 0; c < 2; ++c) { rmPh[c] += f[c] / sr; rmPh[c] -= std::floor(rmPh[c]); x[c] = mixf(x[c], x[c] * std::sin(6.2831853f * rmPh[c]), p.rmMix); }
        } break;
        case kReverb: {
            const float in = (x[0] + x[1]) * 0.015f, room = 0.7f + p.rvSize * 0.28f, damp = p.rvDamp * 0.4f;
            const float wl = verb[0].process(in, room, damp) * 3.f, wr = verb[1].process(in, room, damp) * 3.f;
            x[0] = x[0] * (1.f - p.rvMix * 0.5f) + wl * p.rvMix; x[1] = x[1] * (1.f - p.rvMix * 0.5f) + wr * p.rvMix;
        } break;
        case kStutter: {   // record the first slice of each group, repeat it for the rest of the group
            static const float div[] = { 1.f, 0.5f, 0.25f, 0.125f, 0.0625f };
            const float sl = div[pick(p.stRate, 5)], rep = std::max(1.f, std::round(p.stRep)), grp = sl * rep;
            const double pos = std::fmod(beat, (double)grp); const float inSl = (float)std::fmod(pos, (double)sl) * spb, slS = sl * spb;
            const int idx = std::clamp((int)inSl, 0, (int)stB[0].size() - 1);
            const float fade = std::min(1.f, std::min(inSl, slS - inSl) / (sr * 0.002f));
            for (int c = 0; c < 2; ++c) {
                if (pos < sl) stB[c][(size_t)idx] = x[c];
                else x[c] = mixf(x[c], stB[c][(size_t)idx] * fade, p.stMix);
            }
        } break;
        case kGate: {
            static const float div[] = { 1.f, 0.5f, 0.25f, 0.125f };
            const float d = div[pick(p.gtRate, 4)], ph = (float)std::fmod(beat, (double)d) / d, tgt = ph < 0.5f ? 1.f : 1.f - p.gtDepth;
            gtG += (tgt - gtG) * (1.f - std::exp(-1.f / (sr * (0.0005f + p.gtSmooth * 0.03f))));
            x[0] *= gtG; x[1] *= gtG;
        } break;
        case kResFilter: {
            const int t = pick(p.rfType, 4), mode = t < 2 ? 0 : 2; const bool four = t == 1 || t == 3;
            const float k = 2.f - 1.9f * std::clamp(p.rfRes, 0.f, 1.f);
            for (int c = 0; c < 2; ++c) { float y = rf[c][0].process(x[c], p.rfCut, k, sr, mode); if (four) y = rf[c][1].process(y, p.rfCut, k, sr, mode); x[c] = y; }
        } break;
        case kCutter: {
            static const float div[] = { 1.f, 0.5f, 0.25f, 0.125f };
            const float d = div[pick(p.cuRate, 4)], ph = (float)std::fmod(beat, (double)d) / d, tgt = ph < p.cuDuty ? 1.f : 0.f;
            cuG += (tgt - cuG) * (1.f - std::exp(-1.f / (sr * 0.001f)));
            x[0] = mixf(x[0], x[0] * cuG, p.cuMix); x[1] = mixf(x[1], x[1] * cuG, p.cuMix);
        } break;
        case kReverse: {   // play the previous period backwards while recording this one
            static const float div[] = { 0.25f, 0.5f, 1.f, 2.f, 4.f };
            const float len = div[pick(p.rvsLen, 5)]; const double ph = std::fmod(beat, (double)len) / len;
            if (ph < rvsPrev) rvsCur ^= 1;
            rvsPrev = ph;
            const int N = std::min((int)(len * spb), (int)rvsB[0][0].size()) - 1; if (N < 4) break;
            const int i = std::clamp((int)(ph * N), 0, N);
            const float fl = std::max(sr * 0.002f, p.rvsFade * 0.5f * (float)N), env = std::min(1.f, std::min((float)i, (float)(N - i)) / fl);
            for (int c = 0; c < 2; ++c) { rvsB[c][rvsCur][(size_t)i] = x[c]; x[c] = mixf(x[c], rvsB[c][rvsCur ^ 1][(size_t)(N - i)] * env, p.rvsMix); }
        } break;
        case kDubDelay: {   // saturated feedback with a tone filter in the loop; above 100 % it builds up
            static const float div[] = { 0.25f, 0.5f, 0.75f, 1.f, 1.5f, 2.f };
            const float d = div[pick(p.ddTime, 6)] * spb;
            for (int c = 0; c < 2; ++c) {
                const float y = ddD[c].read(d), fb = std::tanh(ddTone[c].lp(y, p.ddTone, sr) * p.ddFb * 1.2f) / 1.2f;
                ddD[c].push(x[c] + fb); x[c] = x[c] + y * 0.6f;
            }
        } break;
        case kTempoDelay: {   // ping-pong
            static const float div[] = { 0.125f, 1.f / 6, 0.25f, 0.375f, 1.f / 3, 0.5f, 0.75f, 2.f / 3, 1.f, 1.5f, 2.f, 4.f };
            const float d = div[pick(p.dlDiv, 12)] * spb, yl = dlD[0].read(d), yr = dlD[1].read(d);
            dlD[0].push(x[0] + yr * p.dlFb); dlD[1].push(x[1] + yl * p.dlFb);
            x[0] += yl * p.dlMix; x[1] += yr * p.dlMix;
        } break;
        case kTalkbox: {   // three formant band-passes, vowels A E I O U blended
            static const float F[5][3] = { { 800, 1150, 2900 }, { 350, 2000, 2800 }, { 270, 2140, 2950 }, { 450, 800, 2830 }, { 325, 700, 2700 } };
            const float pos = std::clamp(p.tbVowel, 0.f, 1.f) * 4.f; const int a = std::min(3, (int)pos); const float fr = pos - (float)a, sh = std::exp2(p.tbShift / 12.f);
            static const float gain[3] = { 1.f, 0.6f, 0.35f };
            for (int c = 0; c < 2; ++c) { float y = 0; for (int k = 0; k < 3; ++k) y += tb[c][k].process(x[c], (F[a][k] + (F[a + 1][k] - F[a][k]) * fr) * sh, 0.12f, sr, 1) * gain[k];
                x[c] = mixf(x[c], y * 2.4f, p.tbMix); }
        } break;
        case kFlanger: {
            flPh += p.flRate / sr; flPh -= std::floor(flPh);
            for (int c = 0; c < 2; ++c) { const float m = 0.5f + 0.5f * std::sin(6.2831853f * (flPh + c * 0.25f)), d = sr * (0.001f + 0.004f * m);
                const float y = flD[c].read(d); flD[c].push(x[c] + y * p.flFb); x[c] = mixf(x[c], y, p.flMix); }
        } break;
        case kDirtyComp: {
            const float k = 1.f + p.dcDrive * 10.f, thr = -6.f - p.dcSquash * 24.f, ratio = 1.f + p.dcSquash * 19.f;
            const float aA = 1.f - std::exp(-1.f / (sr * 0.001f)), aR = 1.f - std::exp(-1.f / (sr * 0.06f));
            for (int c = 0; c < 2; ++c) {
                const float d = std::tanh(x[c] * k) / std::tanh(k) * 0.9f, a = std::fabs(d);
                dcEnv[c] += (a - dcEnv[c]) * (a > dcEnv[c] ? aA : aR);
                const float lv = 20.f * std::log10(dcEnv[c] + 1e-6f), gr = lv > thr ? (thr - lv) * (1.f - 1.f / ratio) : 0.f;
                x[c] = mixf(x[c], d * dbToLin(gr - thr * (1.f - 1.f / ratio) * 0.5f), p.dcMix);
            }
        } break;
        case kChorus: {
            chPh += p.chRate / sr; chPh -= std::floor(chPh);
            for (int c = 0; c < 2; ++c) { float w = 0;
                for (int v = 0; v < 2; ++v) { const float m = std::sin(6.2831853f * (chPh + c * 0.25f + v * 0.5f)); w += chD[c].read(sr * (0.007f + p.chDepth * 0.008f * (1.f + m))); }
                chD[c].push(x[c]); x[c] = (x[c] + w * 0.5f * p.chMix) / (1.f + 0.35f * p.chMix); }
        } break;
        case kPhaser: {   // six all-pass stages, swept exponentially
            phPh += p.phRate / sr; phPh -= std::floor(phPh);
            for (int c = 0; c < 2; ++c) {
                const float m = 0.5f + 0.5f * std::sin(6.2831853f * (phPh + c * 0.25f)), hz = 200.f * std::exp2(m * p.phDepth * 4.f);
                const float t = std::tan(3.14159265f * std::min(hz, sr * 0.45f) / sr), a = (t - 1.f) / (t + 1.f);
                float y = x[c] + phFb[c] * 0.5f;
                for (int s = 0; s < 6; ++s) { const float o = a * y + phZ[c][s]; phZ[c][s] = y - a * o; y = o; }
                phFb[c] = y; x[c] = mixf(x[c], (x[c] + y) * 0.5f, p.phMix);
            }
        } break;
        case kOtt: {   // 3 bands, downward above -18 dB and upward below -40 dB
            const float tA = 0.001f + p.ottTime * 0.03f, tR = 0.05f + p.ottTime * 0.35f;
            const float aA = 1.f - std::exp(-1.f / (sr * tA)), aR = 1.f - std::exp(-1.f / (sr * tR));
            static const float make[3] = { 1.f, 1.1f, 1.15f };
            for (int c = 0; c < 2; ++c) {
                const float lo = ottLo[c].lp(x[c], 88.f, sr), hiLp = ottHi[c].lp(x[c], 2500.f, sr), hi = x[c] - hiLp, mid = hiLp - lo;
                const float band[3] = { lo, mid, hi }; float sum = 0;
                for (int b = 0; b < 3; ++b) {
                    const float a = std::fabs(band[b]); ottEnv[c][b] += (a - ottEnv[c][b]) * (a > ottEnv[c][b] ? aA : aR);
                    const float lv = 20.f * std::log10(ottEnv[c][b] + 1e-7f);
                    float g = lv > -18.f ? (-18.f - lv) * 0.75f : (lv < -40.f && lv > -75.f) ? std::min(14.f, (-40.f - lv) * 0.6f) : 0.f;
                    sum += band[b] * dbToLin(g) * make[b];
                }
                x[c] = mixf(x[c], sum, p.ottDepth);
            }
        } break;
        default: break;
        }
    }
};

} // namespace tofalos
