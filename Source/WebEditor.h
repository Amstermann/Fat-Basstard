// The plugin window: the yellow VST edition design, shown in a web view and wired to the parameters.
#pragma once
#include <juce_gui_extra/juce_gui_extra.h>
#include "PluginProcessor.h"

// VISUAL output window (rack): its own window with the video only. Double-click on the rack's display opens it,
// double-click in it = full screen on its monitor (again / Esc = back to a window). Same page in "out" mode.
class VisualOutWindow : public juce::DocumentWindow {
public:
    explicit VisualOutWindow(std::function<void()> onClose);
    ~VisualOutWindow() override;
    void closeButtonPressed() override { if (closeFn) juce::MessageManager::callAsync(closeFn); }
    void setFull(bool on);
    bool isFull() const { return full; }
    std::unique_ptr<juce::WebBrowserComponent> web;
private:
    std::function<void()> closeFn;
    bool full = false, argsHeld = false;
    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(VisualOutWindow)
};

class TofalosWebEditor : public juce::AudioProcessorEditor, private juce::Timer {
public:
    explicit TofalosWebEditor(TofalosProcessor&);
    ~TofalosWebEditor() override;
    void resized() override;
    void paint(juce::Graphics& g) override { g.fillAll(juce::Colour(0xff23221f)); }

#ifndef TOFALOS_DESIGN_W
 #define TOFALOS_DESIGN_W 3100   // page width: 3100 for Tofalos, 2100 for Tofalos Rack
#endif
#ifndef TOFALOS_MAX_H
 #define TOFALOS_MAX_H 3360
#endif
    static constexpr int designW = TOFALOS_DESIGN_W;

private:
    void timerCallback() override;
    juce::Rectangle<int> workArea() const;
    int maxHeightHere() const;   // room from the editor's top edge down to the taskbar
    void keepAboveTaskbar();
    juce::var allParams();
    void setParams(const juce::var& list);

    TofalosProcessor& proc;
    std::unique_ptr<juce::WebBrowserComponent> web;
    std::unique_ptr<VisualOutWindow> visOut;
    std::map<juce::String, float> sent;   // last value the page knows, per parameter id
    bool pageReady = false, sizingFromPage = false, argsHeld = false;
    int clampTick = 0;
    double aspect = TOFALOS_DESIGN_W / 1212.0;   // width / height of the page; the page updates it once it has measured itself
    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(TofalosWebEditor)
};
