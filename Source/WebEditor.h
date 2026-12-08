// The plugin window: the yellow VST edition design, shown in a web view and wired to the parameters.
#pragma once
#include <juce_gui_extra/juce_gui_extra.h>
#include "PluginProcessor.h"

class TofalosWebEditor : public juce::AudioProcessorEditor, private juce::Timer {
public:
    explicit TofalosWebEditor(TofalosProcessor&);
    ~TofalosWebEditor() override;
    void resized() override;
    void paint(juce::Graphics& g) override { g.fillAll(juce::Colour(0xff23221f)); }

    static constexpr int designW = 3100;

private:
    void timerCallback() override;
    juce::var allParams();
    void setParams(const juce::var& list);

    TofalosProcessor& proc;
    std::unique_ptr<juce::WebBrowserComponent> web;
    std::map<juce::String, float> sent;   // last value the page knows, per parameter id
    bool pageReady = false, sizingFromPage = false;
    double aspect = 3100.0 / 1212.0;   // width / height of the page; the page updates it once it has measured itself
    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(TofalosWebEditor)
};
