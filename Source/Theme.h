// Dark series theme, taken from Dark Hat (Source/UI/Theme.h, Palette.h): the same chassis colours,
// JetBrains Mono fonts, brand orange and the shared surface finishes (UI/Surface.h).
#pragma once
#include <juce_gui_basics/juce_gui_basics.h>
#include "BinaryData.h"
#include "UI/Surface.h"

namespace tofalos {

struct Theme {
    bool bright = false;
    juce::Colour background, panel, panelEdge, text, textDim, faint, button, buttonBorder, track;
    juce::Colour accent { 0xffff7700 };    // Dark series brand orange (Palette::primary)
    juce::Colour accent2 { 0xff38bdf8 };   // sky blue (Palette focus / gate lane)

    static Theme dark() {   // Dark Hat Theme::dark()
        Theme t;
        t.background = juce::Colour(0xff0c0d10); t.panel = juce::Colour(0xff111317); t.panelEdge = juce::Colour(0xff3b3f47);
        t.text = juce::Colour(0xffeceef2); t.textDim = juce::Colour(0xff8b919b); t.faint = juce::Colour(0xff4a4f58);
        t.button = juce::Colour(0xff15171c); t.buttonBorder = juce::Colour(0xff434852); t.track = juce::Colour(0xff23262d);
        return t;
    }
    static Theme light() {  // Dark Hat Theme::light()
        Theme t; t.bright = true;
        t.background = juce::Colour(0xffc4c7cd); t.panel = juce::Colour(0xffd5d8dd); t.panelEdge = juce::Colour(0xffa0a5ae);
        t.text = juce::Colour(0xff121418); t.textDim = juce::Colour(0xff474d57); t.faint = juce::Colour(0xff8f949d);
        t.button = juce::Colour(0xffe0e2e6); t.buttonBorder = juce::Colour(0xff9da2ab); t.track = juce::Colour(0xffbdc1c8);
        return t;
    }
    juce::Colour ink(juce::Colour c) const { return bright ? c.darker(0.45f) : c; }
};

inline Theme& theme() { static Theme t = Theme::dark(); return t; }

// JetBrains Mono, embedded (same files as Dark Hat).
struct Fonts {
    enum Weight { Regular, Bold, Heavy };
    static juce::Typeface::Ptr face(Weight w) {
        static auto r = juce::Typeface::createSystemTypefaceFor(BinaryData::JetBrainsMonoRegular_ttf, BinaryData::JetBrainsMonoRegular_ttfSize);
        static auto b = juce::Typeface::createSystemTypefaceFor(BinaryData::JetBrainsMonoBold_ttf, BinaryData::JetBrainsMonoBold_ttfSize);
        static auto h = juce::Typeface::createSystemTypefaceFor(BinaryData::JetBrainsMonoExtraBold_ttf, BinaryData::JetBrainsMonoExtraBold_ttfSize);
        return w == Heavy ? h : w == Bold ? b : r;
    }
    static juce::Font get(float height, Weight w = Regular, float tracking = 0.f) {
        return juce::Font(juce::FontOptions(face(w)).withHeight(height).withKerningFactor(tracking));
    }
};

} // namespace tofalos
