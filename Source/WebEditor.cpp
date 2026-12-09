#include "WebEditor.h"
#include "TofalosUIData.h"
#include <optional>
#include <string>
#if JUCE_WINDOWS
 #ifndef NOMINMAX
  #define NOMINMAX
 #endif
 #ifndef WIN32_LEAN_AND_MEAN
  #define WIN32_LEAN_AND_MEAN
 #endif
 #include <windows.h>
#endif

namespace {
#if JUCE_WINDOWS
// VISUAL camera: WebView2 shows no camera prompt inside a plugin window, so getUserMedia fails.
// This browser switch grants camera/microphone requests from our own page. It is set only while our
// WebView2s start (counted, so two open windows get the same switches) and put back when none is starting,
// so other plugins in the DAW are not affected.
constexpr const wchar_t* kWv2Args = L"WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS";
std::optional<std::wstring> savedWv2Args; int wv2Pending = 0;
void setWebViewArgs() {
    if (wv2Pending++ > 0) return;
    wchar_t buf[2048]; const DWORD n = GetEnvironmentVariableW(kWv2Args, buf, 2048);
    savedWv2Args = (n > 0 && n < 2048) ? std::optional<std::wstring>(std::wstring(buf, n)) : std::nullopt;
    std::wstring v = savedWv2Args ? *savedWv2Args + L" " : std::wstring();
    v += L"--use-fake-ui-for-media-stream";
    SetEnvironmentVariableW(kWv2Args, v.c_str());
}
void restoreWebViewArgs() {
    if (wv2Pending <= 0 || --wv2Pending > 0) return;
    SetEnvironmentVariableW(kWv2Args, savedWv2Args ? savedWv2Args->c_str() : nullptr);
}
#else
void setWebViewArgs() {}
void restoreWebViewArgs() {}
#endif
std::optional<juce::WebBrowserComponent::Resource> uiResource(const juce::String& url) {
    const auto path = url.fromFirstOccurrenceOf("/", false, false);
    if (path.isEmpty() || path == "index.html" || path.startsWith("out.html")) {   // out.html = VISUAL output window
        const auto* p = reinterpret_cast<const std::byte*>(TofalosUI::index_html);
        return juce::WebBrowserComponent::Resource { std::vector<std::byte>(p, p + TofalosUI::index_htmlSize), "text/html" };
    }
    return std::nullopt;
}
}

TofalosWebEditor::TofalosWebEditor(TofalosProcessor& p) : AudioProcessorEditor(p), proc(p) {
    using Opt = juce::WebBrowserComponent::Options;
    auto options = Opt {}
        .withBackend(Opt::Backend::webview2)
        .withWinWebView2Options(Opt::WinWebView2 {}
            .withUserDataFolder(juce::File::getSpecialLocation(juce::File::tempDirectory).getChildFile("TofalosWebView"))
            .withStatusBarDisabled())
        .withKeepPageLoadedWhenBrowserIsHidden()
        .withNativeIntegrationEnabled()
        .withResourceProvider([](const juce::String& url) { return uiResource(url); })
        .withNativeFunction("ready", [this](const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion done) {
            juce::DynamicObject::Ptr o = new juce::DynamicObject();
            o->setProperty("params", allParams());
            o->setProperty("scale", (double)proc.uiScale.load());
            { juce::Array<juce::var> ord; for (const auto& k : proc.getFxOrder()) ord.add(k); o->setProperty("fxOrder", ord); }
            o->setProperty("arpPat", proc.getArpPattern(false)); o->setProperty("arpAcc", proc.getArpPattern(true));
            pageReady = true; if (argsHeld) { argsHeld = false; restoreWebViewArgs(); }
            done(juce::var(o.get()));
        })
        .withNativeFunction("setParams", [this](const juce::Array<juce::var>& args, juce::WebBrowserComponent::NativeFunctionCompletion done) {
            if (!args.isEmpty()) setParams(args[0]);
            done({});
        })
        .withNativeFunction("setSize", [this](const juce::Array<juce::var>& args, juce::WebBrowserComponent::NativeFunctionCompletion done) {
            if (args.size() >= 2) {
                // the page reports its real size: the window follows the content's height (BASIC/FULL views change it)
                // never bigger than the screen's work area (so the window does not run under the Windows taskbar);
                // when the content is taller, the page scrolls inside the window
                const auto wa = workArea();
                const int w = juce::jlimit(600, juce::jmax(600, wa.getWidth()), (int)args[0]);
                const int mh = juce::jmax(200, juce::jmin(TOFALOS_MAX_H, maxHeightHere()));
                const int h = juce::jlimit(200, mh, (int)args[1]);
                setResizeLimits(600, 200, juce::jmax(600, wa.getWidth()), mh);
                // the page sends its zoom too (the rack can be wider than its design width at the same zoom)
                proc.uiScale = args.size() >= 3 ? juce::jlimit(0.2f, 1.5f, (float)(double)args[2]) : (float)w / designW;
                aspect = (double)w / h;
                sizingFromPage = true;
                setSize(w, h);
                sizingFromPage = false;
            }
            done({});
        })
        .withNativeFunction("setFxOrder", [this](const juce::Array<juce::var>& args, juce::WebBrowserComponent::NativeFunctionCompletion done) {
            if (!args.isEmpty() && args[0].isArray()) { juce::StringArray k; for (const auto& v : *args[0].getArray()) k.add(v.toString()); proc.setFxOrder(k); }
            done({});
        })
        .withNativeFunction("setArp", [this](const juce::Array<juce::var>& args, juce::WebBrowserComponent::NativeFunctionCompletion done) {
            if (args.size() >= 2) proc.setArpPattern(args[0], args[1]);
            done({});
        })
        .withNativeFunction("visOut", [this](const juce::Array<juce::var>& args, juce::WebBrowserComponent::NativeFunctionCompletion done) {
            // open (or bring to front) the VISUAL output window
            const auto what = args.isEmpty() ? juce::String("open") : args[0].toString();
            if (what == "close") visOut.reset();
            else {
                if (visOut == nullptr) { juce::Component::SafePointer<TofalosWebEditor> sp(this); visOut = std::make_unique<VisualOutWindow>([sp] { if (sp != nullptr) sp->visOut.reset(); }); }
                visOut->toFront(true);
            }
            done({});
        })
        .withNativeFunction("note", [this](const juce::Array<juce::var>& args, juce::WebBrowserComponent::NativeFunctionCompletion done) {
            if (args.size() >= 3) {
                const int key = juce::jlimit(0, 127, (int)args[1]);
                auto m = (int)args[0] != 0 ? juce::MidiMessage::noteOn(1, key, juce::jlimit(0.01f, 1.f, (float)(double)args[2]))
                                           : juce::MidiMessage::noteOff(1, key);
                m.setTimeStamp(juce::Time::getMillisecondCounterHiRes() * 0.001);
                proc.previewMidi.addMessageToQueue(m);
            }
            done({});
        });

    setWebViewArgs(); argsHeld = true;
    web = std::make_unique<juce::WebBrowserComponent>(options);
    addAndMakeVisible(*web);
    web->goToURL(juce::WebBrowserComponent::getResourceProviderRoot());

    setResizable(true, true);
    const auto wa = workArea();
    const int maxW = juce::jmax(600, wa.getWidth()), maxH = juce::jmax(200, juce::jmin(TOFALOS_MAX_H, wa.getHeight()));
    setResizeLimits(600, 200, maxW, maxH);   // free resize (no fixed aspect ratio): the edges can be dragged (Geo)
    const int w = juce::jmin(maxW, juce::roundToInt(designW * juce::jlimit(0.2f, 1.5f, proc.uiScale.load())));
    setSize(w, juce::jmin(maxH, juce::roundToInt(w / aspect)));
    startTimerHz(30);
}

TofalosWebEditor::~TofalosWebEditor() { stopTimer(); visOut.reset(); if (argsHeld) { argsHeld = false; restoreWebViewArgs(); } }

VisualOutWindow::VisualOutWindow(std::function<void()> onClose)
    : juce::DocumentWindow("Fat Basstard Rack · VISUAL", juce::Colours::black, juce::DocumentWindow::allButtons), closeFn(std::move(onClose)) {
    using Opt = juce::WebBrowserComponent::Options;
    auto options = Opt {}
        .withBackend(Opt::Backend::webview2)
        .withWinWebView2Options(Opt::WinWebView2 {}   // same folder as the plugin page: same stored VISUAL settings
            .withUserDataFolder(juce::File::getSpecialLocation(juce::File::tempDirectory).getChildFile("TofalosWebView"))
            .withStatusBarDisabled())
        .withNativeIntegrationEnabled()
        .withResourceProvider([](const juce::String& url) { return uiResource(url); })
        .withNativeFunction("ready", [this](const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion done) {
            if (argsHeld) { argsHeld = false; restoreWebViewArgs(); }
            done({});
        })
        .withNativeFunction("visOut", [this](const juce::Array<juce::var>& args, juce::WebBrowserComponent::NativeFunctionCompletion done) {
            const auto what = args.isEmpty() ? juce::String("full") : args[0].toString();
            if (what == "full") setFull(!full); else if (what == "window") setFull(false);
            done({});
        });
    setWebViewArgs(); argsHeld = true;   // the same browser switches as the plugin page (WebView2 needs them equal)
    web = std::make_unique<juce::WebBrowserComponent>(options);
    setUsingNativeTitleBar(true);
    setContentNonOwned(web.get(), false);
    setResizable(true, false);
    centreWithSize(960, 540);
    setVisible(true);
    web->goToURL(juce::WebBrowserComponent::getResourceProviderRoot() + "out.html");
}

VisualOutWindow::~VisualOutWindow() {
    if (full) juce::Desktop::getInstance().setKioskModeComponent(nullptr, false);
    clearContentComponent(); web.reset();
    if (argsHeld) { argsHeld = false; restoreWebViewArgs(); }
}

// full screen = kiosk mode on the monitor the window is on; off = back to the window
void VisualOutWindow::setFull(bool on) {
    if (on == full) return;
    full = on;
    juce::Desktop::getInstance().setKioskModeComponent(on ? this : nullptr, false);
}

// usable screen area (without the taskbar) of the display the plugin is on, less room for the host's title bar
juce::Rectangle<int> TofalosWebEditor::workArea() const {
    const auto& displays = juce::Desktop::getInstance().getDisplays();
    const auto* d = isShowing() ? displays.getDisplayForRect(getScreenBounds()) : displays.getPrimaryDisplay();
    if (d == nullptr) d = displays.getPrimaryDisplay();
    if (d == nullptr) return { 0, 0, 4650, TOFALOS_MAX_H };
    return d->userArea.withTrimmedTop(48);
}

// the window's bottom edge must stay above the taskbar: measured from where the editor actually is on screen
// (the host puts its own title bar above it), not just the work area's height
int TofalosWebEditor::maxHeightHere() const {
    const auto& displays = juce::Desktop::getInstance().getDisplays();
    if (isShowing()) if (const auto* d = displays.getDisplayForRect(getScreenBounds()))
        return juce::jmax(200, d->userArea.getBottom() - getScreenY() - 4);
    return workArea().getHeight();
}

// if the host opened (or the user moved) the window so it runs under the taskbar, shrink it; the page scrolls
void TofalosWebEditor::keepAboveTaskbar() {
    if (!isShowing()) return;
    const int mh = juce::jmin(TOFALOS_MAX_H, maxHeightHere());
    if (getHeight() <= mh) return;
    const int w = getWidth(), h = juce::jmax(200, mh);
    aspect = (double)w / h;
    sizingFromPage = true;
    setResizeLimits(600, 200, juce::jmax(600, workArea().getWidth()), h);
    setSize(w, h);
    sizingFromPage = false;
}

void TofalosWebEditor::resized() {
    if (web) web->setBounds(getLocalBounds());
    if (!sizingFromPage && web && pageReady) {
        proc.uiScale = (float)getWidth() / designW;
        juce::DynamicObject::Ptr o = new juce::DynamicObject();
        o->setProperty("w", getWidth()); o->setProperty("h", getHeight());
        web->emitEventIfBrowserIsVisible("hostSize", juce::var(o.get()));
    }
}

juce::var TofalosWebEditor::allParams() {
    juce::DynamicObject::Ptr o = new juce::DynamicObject();
    for (const auto& d : tofalos::paramTable()) {
        if (auto* prm = dynamic_cast<juce::RangedAudioParameter*>(proc.apvts.getParameter(d.id))) {
            const float v = prm->convertFrom0to1(prm->getValue());
            o->setProperty(d.id, v); sent[d.id] = v;
        }
    }
    return juce::var(o.get());
}

void TofalosWebEditor::setParams(const juce::var& list) {
    if (!list.isArray()) return;
    for (const auto& item : *list.getArray()) {
        const juce::String id = item["id"].toString();
        if (auto* prm = dynamic_cast<juce::RangedAudioParameter*>(proc.apvts.getParameter(id))) {
            const auto& r = prm->getNormalisableRange();
            const float v = juce::jlimit(r.start, r.end, (float)(double)item["v"]);
            const float n = prm->convertTo0to1(v);
            prm->beginChangeGesture(); prm->setValueNotifyingHost(n); prm->endChangeGesture();
            sent[id] = prm->convertFrom0to1(prm->getValue());
        }
    }
}

// Automation, presets and host changes reach the page here.
void TofalosWebEditor::timerCallback() {
    if (++clampTick >= 15) { clampTick = 0; keepAboveTaskbar(); }   // twice a second
    if (!pageReady || !web) return;
    juce::DynamicObject::Ptr o = new juce::DynamicObject(); bool any = false;
    for (const auto& d : tofalos::paramTable()) {
        if (auto* prm = dynamic_cast<juce::RangedAudioParameter*>(proc.apvts.getParameter(d.id))) {
            const float v = prm->convertFrom0to1(prm->getValue());
            auto it = sent.find(d.id);
            if (it == sent.end() || std::abs(it->second - v) > 1e-5f * std::max(1.f, std::abs(v))) { o->setProperty(d.id, v); sent[d.id] = v; any = true; }
        }
    }
    if (any) web->emitEventIfBrowserIsVisible("params", juce::var(o.get()));
    // live output analysis for the VISUAL device: 7 bands, RMS L/R, peak, width, correlation, zero crossings, host tempo
    juce::Array<juce::var> a;
    for (const auto& x : proc.analyser.out) a.add(x.load(std::memory_order_relaxed));
    a.add(proc.hostBpm.load()); a.add(proc.hostPpq.load()); a.add(proc.hostPlaying.load() ? 1 : 0);   // 13 tempo, 14 beat position, 15 playing
    web->emitEventIfBrowserIsVisible("audio", juce::var(a));
    if (visOut && visOut->web) visOut->web->emitEventIfBrowserIsVisible("audio", juce::var(a));
}
