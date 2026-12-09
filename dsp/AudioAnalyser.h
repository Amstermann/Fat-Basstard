#pragma once
// Live analysis of the plugin's own output for the VISUAL rack device: 7 band levels, RMS L / R, peak,
// stereo width (side / mid), L / R correlation and zero-crossing rate. The audio thread measures a ~33 ms window
// and publishes it; the editor timer reads the latest window. Display only: nothing here touches the sound.
#include <array>
#include <atomic>
#include <cmath>
#include <algorithm>

namespace tofalos {

struct AudioAnalyser {
    static constexpr int kBands = 7;
    // out: 0..6 band RMS (sub bass .. brilliance), 7 RMS L, 8 RMS R, 9 peak, 10 width, 11 correlation, 12 zero crossings / s
    static constexpr int kOut = 13;
    std::array<std::atomic<float>, kOut> out {};

    void prepare(double sampleRate) {
        sr = (float)sampleRate;
        static constexpr float centre[kBands] = { 40.f, 100.f, 250.f, 630.f, 1600.f, 4000.f, 10000.f };
        for (int b = 0; b < kBands; ++b) bp[(size_t)b].bandpass(std::min(centre[b], sr * 0.45f), 1.2f, sr);
        win = std::max(64, (int)(sr / 30.f));
        reset();
    }

    void process(const float* L, const float* R, int n) noexcept {
        for (int i = 0; i < n; ++i) {
            const float l = L[i], r = R[i], m = 0.5f * (l + r), s = 0.5f * (l - r);
            for (int b = 0; b < kBands; ++b) { const float y = bp[(size_t)b].run(m); band[(size_t)b] += y * y; }
            sl += l * l; sr2 += r * r; sm += m * m; ss += s * s; slr += l * r;
            pk = std::max(pk, std::max(std::abs(l), std::abs(r)));
            if ((m >= 0.f) != (lastM >= 0.f)) ++zc;
            lastM = m;
            if (++count >= win) publish();
        }
    }

private:
    struct Biquad {
        float b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
        void bandpass(float f, float q, float fs) {   // RBJ band-pass, 0 dB peak
            const float w = 6.2831853f * f / fs, al = std::sin(w) / (2.f * q), a0 = 1.f + al;
            b0 = al / a0; b1 = 0.f; b2 = -al / a0; a1 = -2.f * std::cos(w) / a0; a2 = (1.f - al) / a0; z1 = z2 = 0.f;
        }
        float run(float x) noexcept { const float y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; }
    };
    std::array<Biquad, kBands> bp;
    std::array<float, kBands> band {};
    float sr = 44100.f, sl = 0, sr2 = 0, sm = 0, ss = 0, slr = 0, pk = 0, lastM = 0;
    int win = 1470, count = 0, zc = 0;

    void reset() { band.fill(0.f); sl = sr2 = sm = ss = slr = pk = 0.f; count = zc = 0; }
    void publish() noexcept {
        const float k = 1.f / (float)count;
        for (int b = 0; b < kBands; ++b) out[(size_t)b].store(std::sqrt(band[(size_t)b] * k), std::memory_order_relaxed);
        out[7].store(std::sqrt(sl * k), std::memory_order_relaxed);
        out[8].store(std::sqrt(sr2 * k), std::memory_order_relaxed);
        out[9].store(pk, std::memory_order_relaxed);
        out[10].store(sm + ss > 1e-12f ? ss / (sm + ss) : 0.f, std::memory_order_relaxed);
        out[11].store(sl * sr2 > 1e-20f ? slr / std::sqrt(sl * sr2) : 1.f, std::memory_order_relaxed);
        out[12].store((float)zc * sr / (float)count, std::memory_order_relaxed);
        reset();
    }
};

} // namespace tofalos
