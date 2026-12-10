// Offline tests for the Tofalos engine: renders notes, checks levels, NaNs, pitch, filter behaviour and CPU.
#include "../dsp/TofalosEngine.h"
#include <cstdio>
#include <vector>
#include <chrono>
#include <cstring>
using namespace tofalos;
static int fails = 0;
#define CHECK(c, ...) do { if (!(c)) { ++fails; std::printf("FAIL: " __VA_ARGS__); std::printf("\n"); } } while (0)

struct Out { std::vector<float> L, R; };
static Out render(Engine& e, int n) { Out o; o.L.resize(n); o.R.resize(n); for (int i = 0; i < n; i += 256) e.process(&o.L[i], &o.R[i], std::min(256, n - i)); return o; }
static float peak(const Out& o, int a = 0, int b = -1) { if (b < 0) b = (int)o.L.size(); float m = 0; for (int i = a; i < b; ++i) m = std::max(m, std::max(std::fabs(o.L[i]), std::fabs(o.R[i]))); return m; }
static bool finite(const Out& o) { for (size_t i = 0; i < o.L.size(); ++i) if (!std::isfinite(o.L[i]) || !std::isfinite(o.R[i])) return false; return true; }
// energy of one frequency (Goertzel), normalised
static float tone(const std::vector<float>& x, int a, int b, float f, float sr) { float w = 2 * std::cos(kTwoPi * f / sr), s1 = 0, s2 = 0; for (int i = a; i < b; ++i) { float s = x[i] + w * s1 - s2; s2 = s1; s1 = s; } float p = s1 * s1 + s2 * s2 - w * s1 * s2; return std::sqrt(std::max(p, 0.f)) / (b - a) * 2; }
static float zeroCrossHz(const std::vector<float>& x, int a, int b, float sr) { int z = 0; for (int i = a + 1; i < b; ++i) if (x[i - 1] < 0 && x[i] >= 0) ++z; return z * sr / (b - a); }
static void wav(const char* path, const Out& o, int sr) { FILE* f = std::fopen(path, "wb"); int n = (int)o.L.size(), bytes = n * 4; auto w32 = [&](int v) { std::fwrite(&v, 4, 1, f); }; auto w16 = [&](short v) { std::fwrite(&v, 2, 1, f); };
  std::fwrite("RIFF", 1, 4, f); w32(36 + bytes); std::fwrite("WAVEfmt ", 1, 8, f); w32(16); w16(1); w16(2); w32(sr); w32(sr * 4); w16(4); w16(16); std::fwrite("data", 1, 4, f); w32(bytes);
  for (int i = 0; i < n; ++i) { w16((short)(std::clamp(o.L[i], -1.f, 1.f) * 32767)); w16((short)(std::clamp(o.R[i], -1.f, 1.f) * 32767)); } std::fclose(f); }

int main() {
  const int sr = 48000;
  { // default patch: level, finite, release to silence
    Engine e; e.prepare(sr); e.noteOn(36, 1.f); auto a = render(e, sr); e.noteOff(36); auto r = render(e, sr / 2);
    std::printf("default peak %.2f, after release %.4f\n", peak(a), peak(r, sr / 4));
    CHECK(finite(a) && finite(r), "non-finite"); CHECK(peak(a) > 0.2f && peak(a) <= 0.95f, "default level %.2f", peak(a)); CHECK(peak(r, sr / 4) < 1e-3f, "release not silent");
    wav("default_C2.wav", a, sr);
  }
  { // pitch: sub only, C2 = 65.41 Hz
    Engine e; e.prepare(sr); e.p.midLevel = 0; e.noteOn(36, 1.f); auto a = render(e, sr);
    float hz = zeroCrossHz(a.L, sr / 4, sr, sr); std::printf("sub pitch %.2f Hz (want 65.41)\n", hz); CHECK(std::fabs(hz - 65.41f) < 1.f, "pitch");
  }
  { // every wave, drive type, filter mode, extreme settings: finite and bounded
    const Wave ws[] = {Wave::Sine, Wave::Triangle, Wave::Saw, Wave::Square, Wave::Pulse, Wave::HardSync};
    const DriveType ds[] = {DriveType::Soft, DriveType::Hard, DriveType::Tube, DriveType::Fold, DriveType::Rect};
    const FilterMode fm[] = {FilterMode::LP24, FilterMode::LP12, FilterMode::BP, FilterMode::HP};
    float mx = 0; int combos = 0;
    for (auto w : ws) for (auto d : ds) for (auto m : fm) {
      Engine e; e.prepare(sr); e.p.wave = w; e.p.driveType = d; e.p.drive = 0.8f; e.p.filterMode = m; e.p.resonance = 0.95f; e.p.filterFeedback = 1.f;
      e.p.cutoff = 3000; e.p.preDrive = 1; e.p.fold = 1; e.p.ringLevel = 1; e.p.oscBLevel = 1; e.p.oscBtoAFm = 3; e.p.subOscLevel = 1; e.p.noiseLevel = 1; e.p.oscBtoCutoff = 2; e.p.filterEnvAmt = 4; e.p.lfoDepth = 4; e.p.resBassComp = true;
      e.noteOn(24, 1); auto a = render(e, sr / 4); e.noteOn(84, 1); auto b = render(e, sr / 4);
      CHECK(finite(a) && finite(b), "non-finite w%d d%d m%d", (int)w, (int)d, (int)m); mx = std::max(mx, std::max(peak(a), peak(b))); ++combos;
    }
    std::printf("stress %d combos, max peak %.2f\n", combos, mx); CHECK(mx <= 1.0f, "stress peak");
  }
  { // ladder: cutoff lowers highs; resonance bass comp restores lows; self-oscillation
    auto lvl = [&](float cut, float res, bool comp, float probe) { Engine e; e.prepare(sr); e.p.subLevel = 0; e.p.unison = 1; e.p.drive = 0; e.p.split = 20; e.p.cutoff = cut; e.p.resonance = res; e.p.resBassComp = comp; e.p.master = 0.3f; e.noteOn(36, 1); auto a = render(e, sr); return tone(a.L, sr / 2, sr, probe, sr); };
    float open = lvl(8000, 0, false, 65.41f * 16), shut = lvl(300, 0, false, 65.41f * 16);
    std::printf("16th harmonic open %.4f vs cutoff 300 Hz %.5f\n", open, shut); CHECK(shut < open * 0.05f, "lowpass");
    float r0 = lvl(2000, 0.9f, false, 65.41f * 2), r1 = lvl(2000, 0.9f, true, 65.41f * 2);
    std::printf("res 0.9 low end: no comp %.4f, comp %.4f\n", r0, r1); CHECK(r1 > r0 * 1.5f, "bass comp");
    Engine e; e.prepare(sr); e.p.wave = Wave::Sine; e.p.unison = 1; e.p.subLevel = 0; e.p.oscBLevel = 0; e.p.midLevel = 0.0001f; e.p.resonance = 1.05f; e.p.cutoff = 1000; e.p.split = 20; e.p.drive = 0; e.p.master = 1;
    e.p.midLevel = 1; e.p.noiseLevel = 0.02f; e.noteOn(36, 1); auto so = render(e, sr);
    std::printf("self-oscillation peak %.2f\n", peak(so, sr / 2)); CHECK(peak(so, sr / 2) > 0.05f, "self-osc");
  }
  { // glide curves: linear is halfway in pitch at half time; exponential (RC) is further along
    auto at = [&](GlideCurve c) { Engine e; e.prepare(sr); e.p.glideMs = 200; e.p.glideCurve = c; e.noteOn(36, 1); render(e, sr / 10); e.noteOn(48, 1); render(e, sr / 10); return e.currentSemitone(); };
    float l = at(GlideCurve::Lin), x = at(GlideCurve::Exp); std::printf("glide at 100 of 200 ms: lin %.2f, exp %.2f semis (from 36 to 48)\n", l, x);
    CHECK(std::fabs(l - 42.f) < 0.1f, "linear glide"); CHECK(x > 44.f && x < 48.f, "exp glide");
  }
  { // envelope loop keeps cycling while held: short-window RMS should keep rising and falling
    auto spread = [&](bool loop) { Engine e; e.prepare(sr); e.p.subLevel = 0; e.p.unison = 1; e.p.fLoop = loop; e.p.fAttack = 20; e.p.fDecay = 80; e.p.fSustain = 0.5f; e.p.filterEnvAmt = 4; e.p.cutoff = 150; e.noteOn(36, 1); auto a = render(e, sr * 2);
      float lo = 1e9f, hi = 0; for (int w = sr; w + 1468 < sr * 2; w += 480) { double q = 0; for (int i = w; i < w + 1468; ++i) q += a.L[i] * a.L[i]; float r = std::sqrt(q / 1468); lo = std::min(lo, r); hi = std::max(hi, r); } return hi / std::max(lo, 1e-9f); };
    float on = spread(true), off = spread(false); std::printf("loop env: level swing in the 2nd second %.1fx looped vs %.1fx not looped\n", on, off); CHECK(on > 1.3f * off, "loop");
  }
  { // CPU: 7-voice unison, every feature on
    Engine e; e.prepare(sr); e.p.ringLevel = 0.5f; e.p.subOscLevel = 0.5f; e.p.oscBLevel = 0.5f; e.p.noiseLevel = 0.1f; e.p.preDrive = 0.5f; e.p.fold = 0.3f; e.noteOn(36, 1);
    auto t0 = std::chrono::steady_clock::now(); render(e, sr * 10); double s = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
    std::printf("CPU: 10 s of audio in %.3f s (%.1f%% of one core)\n", s, s * 10);
  }
  std::printf(fails ? "%d FAILED\n" : "all passed\n", fails); return fails ? 1 : 0;
}
