#pragma once
#include "PluginProcessor.h"
#include "Layouts.h"
#include "Theme.h"

class TofalosLookAndFeel : public juce::LookAndFeel_V4 {
public:
    TofalosLookAndFeel();
    tofalos::Ctl knob = tofalos::Ctl::Knob;
    void drawRotarySlider(juce::Graphics&, int x, int y, int w, int h, float pos, float start, float end, juce::Slider&) override;
    juce::Font getLabelFont(juce::Label& l) override { return l.getFont(); }
    juce::Font getComboBoxFont(juce::ComboBox&) override { return tofalos::Fonts::get(11.f, tofalos::Fonts::Bold); }
    juce::Font getPopupMenuFont() override { return tofalos::Fonts::get(13.f); }
    juce::Font getTabButtonFont(juce::TabBarButton&, float) override { return tofalos::Fonts::get(10.f, tofalos::Fonts::Bold, 0.06f); }
    void drawToggleButton(juce::Graphics&, juce::ToggleButton&, bool highlighted, bool down) override;
    void drawLinearSlider(juce::Graphics&, int x, int y, int w, int h, float pos, float min, float max,
                          juce::Slider::SliderStyle, juce::Slider&) override;
};

// One control (slider, choice or switch) bound to a parameter.
class ParamControl : public juce::Component {
public:
    ParamControl(juce::AudioProcessorValueTreeState&, const tofalos::ParamDef&, tofalos::Ctl style, TofalosLookAndFeel&);
    void resized() override;
    void paint(juce::Graphics&) override;
    float preferredAspect() const;   // width / height of a comfortable cell
    const tofalos::ParamDef& def;
private:
    tofalos::Ctl style;
    juce::Label label;
    std::unique_ptr<juce::Slider> slider; std::unique_ptr<juce::ComboBox> combo; std::unique_ptr<juce::ToggleButton> toggle;
    std::unique_ptr<juce::AudioProcessorValueTreeState::SliderAttachment> sa;
    std::unique_ptr<juce::AudioProcessorValueTreeState::ComboBoxAttachment> ca;
    std::unique_ptr<juce::AudioProcessorValueTreeState::ButtonAttachment> ba;
};

class SectionPanel : public juce::Component {
public:
    SectionPanel(juce::AudioProcessorValueTreeState&, tofalos::Section, tofalos::Ctl, bool cards);
    void paint(juce::Graphics&) override;
    void resized() override;
    int count() const { return (int)controls.size(); }
private:
    tofalos::Section section; tofalos::Ctl style; bool cards;
    TofalosLookAndFeel lnf;
    std::vector<std::unique_ptr<ParamControl>> controls;
};

// Lays children out in one direction, sized by weight.
class Flow : public juce::Component {
public:
    explicit Flow(bool horizontal) : horiz(horizontal) {}
    void add(std::unique_ptr<juce::Component> c, float weight) { addAndMakeVisible(*c); items.push_back({ std::move(c), weight }); }
    void resized() override;
    float totalWeight() const { float t = 0; for (auto& i : items) t += i.weight; return t; }
private:
    bool horiz;
    struct Item { std::unique_ptr<juce::Component> c; float weight; };
    std::vector<Item> items;
};

class TofalosEditor : public juce::AudioProcessorEditor {
public:
    explicit TofalosEditor(TofalosProcessor&);
    ~TofalosEditor() override;
    void paint(juce::Graphics&) override;
    void resized() override;
    void applyLayout(int index);   // public so the gallery renderer can drive it
private:
    TofalosProcessor& proc;
    TofalosLookAndFeel lnf;
    juce::ComboBox layoutBox;
    std::unique_ptr<juce::Component> body;
    int current = -1;
    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(TofalosEditor)
};
