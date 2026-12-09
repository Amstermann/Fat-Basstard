#include "WebEditor.h"
#include "TofalosUIData.h"

namespace {
std::optional<juce::WebBrowserComponent::Resource> uiResource(const juce::String& url) {
    const auto path = url.fromFirstOccurrenceOf("/", false, false);
    if (path.isEmpty() || path == "index.html") {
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
            pageReady = true;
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
                const int h = juce::jlimit(200, juce::jmax(200, juce::jmin(TOFALOS_MAX_H, wa.getHeight())), (int)args[1]);
                setResizeLimits(600, 200, juce::jmax(600, wa.getWidth()), juce::jmax(200, juce::jmin(TOFALOS_MAX_H, wa.getHeight())));
                proc.uiScale = (float)w / designW;
                aspect = (double)w / h;
                sizingFromPage = true;
                if (auto* c = getConstrainer()) c->setFixedAspectRatio(aspect);
                setSize(w, h);
                sizingFromPage = false;
            }
            done({});
        })
        .withNativeFunction("setFxOrder", [this](const juce::Array<juce::var>& args, juce::WebBrowserComponent::NativeFunctionCompletion done) {
            if (!args.isEmpty() && args[0].isArray()) { juce::StringArray k; for (const auto& v : *args[0].getArray()) k.add(v.toString()); proc.setFxOrder(k); }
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

    web = std::make_unique<juce::WebBrowserComponent>(options);
    addAndMakeVisible(*web);
    web->goToURL(juce::WebBrowserComponent::getResourceProviderRoot());

    setResizable(true, true);
    const auto wa = workArea();
    const int maxW = juce::jmax(600, wa.getWidth()), maxH = juce::jmax(200, juce::jmin(TOFALOS_MAX_H, wa.getHeight()));
    setResizeLimits(600, 200, maxW, maxH);
    if (auto* c = getConstrainer()) c->setFixedAspectRatio(aspect);
    const int w = juce::jmin(maxW, juce::roundToInt(designW * juce::jlimit(0.2f, 1.5f, proc.uiScale.load())));
    setSize(w, juce::jmin(maxH, juce::roundToInt(w / aspect)));
    startTimerHz(30);
}

TofalosWebEditor::~TofalosWebEditor() { stopTimer(); }

// usable screen area (without the taskbar) of the display the plugin is on, less room for the host's title bar
juce::Rectangle<int> TofalosWebEditor::workArea() const {
    const auto& displays = juce::Desktop::getInstance().getDisplays();
    const auto* d = isShowing() ? displays.getDisplayForRect(getScreenBounds()) : displays.getPrimaryDisplay();
    if (d == nullptr) d = displays.getPrimaryDisplay();
    if (d == nullptr) return { 0, 0, 4650, TOFALOS_MAX_H };
    return d->userArea.withTrimmedTop(48);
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
}
