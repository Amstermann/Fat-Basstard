#include "PluginEditor.h"

using namespace tofalos;

// ---------------- look and feel ----------------
TofalosLookAndFeel::TofalosLookAndFeel() {
    setDefaultSansSerifTypeface(Fonts::face(Fonts::Regular));
    const auto& t = theme();
    setColour(juce::ResizableWindow::backgroundColourId, t.background);
    setColour(juce::Slider::textBoxTextColourId, t.text);
    setColour(juce::Slider::textBoxOutlineColourId, juce::Colours::transparentBlack);
    setColour(juce::Slider::textBoxBackgroundColourId, juce::Colours::transparentBlack);
    setColour(juce::Slider::trackColourId, t.accent);
    setColour(juce::Slider::backgroundColourId, t.track);
    setColour(juce::Slider::thumbColourId, t.text);
    setColour(juce::Slider::rotarySliderFillColourId, t.accent);
    setColour(juce::Slider::rotarySliderOutlineColourId, t.track);
    setColour(juce::Label::textColourId, t.textDim);
    setColour(juce::ComboBox::backgroundColourId, t.background);
    setColour(juce::ComboBox::textColourId, t.text);
    setColour(juce::ComboBox::outlineColourId, t.panelEdge);
    setColour(juce::ComboBox::arrowColourId, t.accent);
    setColour(juce::PopupMenu::backgroundColourId, t.panel);
    setColour(juce::PopupMenu::textColourId, t.text);
    setColour(juce::PopupMenu::highlightedBackgroundColourId, t.accent);
    setColour(juce::PopupMenu::highlightedTextColourId, t.background);
    setColour(juce::ToggleButton::textColourId, t.text);
    setColour(juce::ToggleButton::tickColourId, t.accent);
    setColour(juce::ToggleButton::tickDisabledColourId, t.textDim);
    setColour(juce::TabbedButtonBar::tabTextColourId, t.textDim);
    setColour(juce::TabbedButtonBar::frontTextColourId, t.text);
    setColour(juce::TabbedComponent::outlineColourId, t.panelEdge);
    setColour(juce::TabbedComponent::backgroundColourId, t.background);
    setColour(juce::BubbleComponent::backgroundColourId, t.panel);
    setColour(juce::BubbleComponent::outlineColourId, t.panelEdge);
    setColour(juce::TooltipWindow::textColourId, t.text);
}

void TofalosLookAndFeel::drawRotarySlider(juce::Graphics& g, int x, int y, int w, int h, float pos, float a0, float a1, juce::Slider& s) {
    const auto& t = theme();
    auto b = juce::Rectangle<float>((float)x, (float)y, (float)w, (float)h).reduced(3.f);
    const float r = juce::jmin(b.getWidth(), b.getHeight()) * 0.5f;
    if (r < 4.f) return;
    const auto c = b.getCentre();
    const float ang = a0 + pos * (a1 - a0);
    const bool bipolar = s.getMinimum() < 0 && s.getMaximum() > 0;
    const float from = bipolar ? a0 + (float)((0 - s.getMinimum()) / (s.getMaximum() - s.getMinimum())) * (a1 - a0) : a0;
    auto arc = [&](float rad, float s0, float s1, float thick, juce::Colour col) {
        juce::Path p; p.addCentredArc(c.x, c.y, rad, rad, 0, s0, s1, true);
        g.setColour(col); g.strokePath(p, juce::PathStrokeType(thick, juce::PathStrokeType::curved, juce::PathStrokeType::rounded));
    };
    switch (knob) {
    case Ctl::Arc: {
        const float th = juce::jmax(3.f, r * 0.18f);
        arc(r - th * 0.5f, a0, a1, th, t.track);
        arc(r - th * 0.5f, juce::jmin(from, ang), juce::jmax(from, ang), th, t.accent);
        break; }
    case Ctl::Mini: {
        g.setColour(t.panelEdge); g.fillEllipse(c.x - r * 0.72f, c.y - r * 0.72f, r * 1.44f, r * 1.44f);
        arc(r * 0.92f, juce::jmin(from, ang), juce::jmax(from, ang), 2.f, t.accent);
        const auto dot = c.getPointOnCircumference(r * 0.48f, ang);
        g.setColour(t.accent); g.fillEllipse(dot.x - 2.5f, dot.y - 2.5f, 5.f, 5.f);
        break; }
    default: { // Dark series dial #3 "Perimeter Halo": lit trench, black bakelite cap, coloured dial line
        const float size = r * 2.f, trench = juce::jmax(3.f, size * 0.075f), rRing = r - trench * 0.5f;
        arc(rRing, a0, a1, trench, t.bright ? juce::Colour(0xffc9cdd4) : juce::Colour(0xff1f1f1f));
        if (std::abs(ang - from) > 0.001f) {
            arc(rRing, juce::jmin(from, ang), juce::jmax(from, ang), trench + 5.f, t.accent.withAlpha(0.22f));
            arc(rRing, juce::jmin(from, ang), juce::jmax(from, ang), trench, t.accent);
        }
        const float capR = size * 0.34f;
        const auto cap = juce::Rectangle<float>(capR * 2, capR * 2).withCentre(c);
        g.setGradientFill(juce::ColourGradient(juce::Colour(0xff17181b), c.x, cap.getY(), juce::Colour(0xff070707), c.x, cap.getBottom(), false));
        g.fillEllipse(cap);
        g.setColour(juce::Colour(0xff3a3d43)); g.drawEllipse(cap, 1.f);
        surface::knobCap(g, cap);
        const float pw = size > 70.f ? 5.f : 3.f, ph = size > 70.f ? 10.f : 6.5f;
        juce::Path ptr; ptr.addRoundedRectangle(-pw * 0.5f, -size * 0.23f - ph * 0.5f, pw, ph, pw * 0.5f);
        const auto tx = juce::AffineTransform::rotation(ang).translated(c.x, c.y);
        g.setColour(t.accent.withAlpha(0.35f)); g.strokePath(ptr, juce::PathStrokeType(3.f), tx);
        g.setColour(t.accent); g.fillPath(ptr, tx);
    } }
}

void TofalosLookAndFeel::drawLinearSlider(juce::Graphics& g, int x, int y, int w, int h, float pos, float mn, float mx,
                                          juce::Slider::SliderStyle st, juce::Slider& s) {
    const auto& t = theme();
    if (st == juce::Slider::LinearBar) {
        auto b = juce::Rectangle<float>((float)x, (float)y, (float)w, (float)h).reduced(0.f, 2.f);
        g.setColour(t.track); g.fillRoundedRectangle(b, 3.f);
        const bool bipolar = s.getMinimum() < 0 && s.getMaximum() > 0;
        const float zero = bipolar ? x + w * (float)((0 - s.getMinimum()) / (s.getMaximum() - s.getMinimum())) : (float)x;
        g.setColour(t.accent.withAlpha(0.85f));
        g.fillRoundedRectangle(juce::Rectangle<float>(juce::jmin(zero, pos), b.getY(), std::abs(pos - zero), b.getHeight()), 3.f);
        return;
    }
    LookAndFeel_V4::drawLinearSlider(g, x, y, w, h, pos, mn, mx, st, s);
}

void TofalosLookAndFeel::drawToggleButton(juce::Graphics& g, juce::ToggleButton& b, bool highlighted, bool) {
    const auto& t = theme();
    auto r = b.getLocalBounds().toFloat().reduced(1.f);
    const float box = juce::jmin(16.f, r.getHeight());
    auto tick = r.removeFromLeft(box).withSizeKeepingCentre(box, box);
    const bool on = b.getToggleState();
    g.setColour(on ? t.accent : t.button); g.fillRoundedRectangle(tick, 4.f);
    g.setColour(on ? t.accent.brighter(0.2f) : (highlighted ? t.textDim : t.buttonBorder)); g.drawRoundedRectangle(tick, 4.f, 1.f);
    if (on) { juce::Path p; p.startNewSubPath(tick.getX() + box * 0.25f, tick.getCentreY()); p.lineTo(tick.getX() + box * 0.43f, tick.getBottom() - box * 0.28f); p.lineTo(tick.getRight() - box * 0.22f, tick.getY() + box * 0.28f);
        g.setColour(juce::Colour(0xff0b0b0c)); g.strokePath(p, juce::PathStrokeType(2.f)); }
    g.setColour(t.text); g.setFont(tofalos::Fonts::get(10.f, tofalos::Fonts::Bold, 0.04f));
    g.drawFittedText(b.getButtonText().toUpperCase(), r.withTrimmedLeft(6.f).toNearestInt(), juce::Justification::centredLeft, 2, 0.8f);
}

// ---------------- one control ----------------
ParamControl::ParamControl(juce::AudioProcessorValueTreeState& st, const ParamDef& d, Ctl s, TofalosLookAndFeel&)
    : def(d), style(s) {
    label.setText(d.name, juce::dontSendNotification);
    label.setFont(Fonts::get(10.f, Fonts::Bold, 0.04f));
    label.setColour(juce::Label::textColourId, theme().textDim);
    label.setJustificationType(s == Ctl::HFader || s == Ctl::Bar ? juce::Justification::centredLeft : juce::Justification::centred);
    label.setMinimumHorizontalScale(0.7f);
    if (d.kind == Kind::Float) {
        slider = std::make_unique<juce::Slider>();
        using SS = juce::Slider;
        switch (s) {
        case Ctl::VFader: slider->setSliderStyle(SS::LinearVertical); slider->setTextBoxStyle(SS::TextBoxBelow, false, 70, 16); break;
        case Ctl::HFader: slider->setSliderStyle(SS::LinearHorizontal); slider->setTextBoxStyle(SS::TextBoxRight, false, 64, 18); break;
        case Ctl::Bar:    slider->setSliderStyle(SS::LinearBar); slider->setTextBoxStyle(SS::TextBoxLeft, false, 0, 0); break;
        case Ctl::Mini:   slider->setSliderStyle(SS::RotaryHorizontalVerticalDrag); slider->setTextBoxStyle(SS::NoTextBox, false, 0, 0); slider->setPopupDisplayEnabled(true, true, nullptr); break;
        default:          slider->setSliderStyle(SS::RotaryHorizontalVerticalDrag); slider->setTextBoxStyle(SS::TextBoxBelow, false, 70, 16); break;
        }
        addAndMakeVisible(*slider); addAndMakeVisible(label);
        sa = std::make_unique<juce::AudioProcessorValueTreeState::SliderAttachment>(st, d.id, *slider);
        slider->setTooltip(d.name);
    } else if (d.kind == Kind::Choice) {
        combo = std::make_unique<juce::ComboBox>();
        combo->addItemList(d.choices, 1);
        addAndMakeVisible(*combo); addAndMakeVisible(label);
        ca = std::make_unique<juce::AudioProcessorValueTreeState::ComboBoxAttachment>(st, d.id, *combo);
    } else {
        toggle = std::make_unique<juce::ToggleButton>(d.name);
        addAndMakeVisible(*toggle);
        ba = std::make_unique<juce::AudioProcessorValueTreeState::ButtonAttachment>(st, d.id, *toggle);
    }
}

float ParamControl::preferredAspect() const {
    switch (style) { case Ctl::VFader: return 0.42f; case Ctl::HFader: return 4.5f; case Ctl::Bar: return 5.f; case Ctl::Mini: return 1.0f; default: return 0.85f; }
}

void ParamControl::paint(juce::Graphics&) {}

void ParamControl::resized() {
    auto b = getLocalBounds().reduced(3);
    if (toggle) { toggle->setBounds(b.withSizeKeepingCentre(b.getWidth(), juce::jmin(b.getHeight(), 26))); return; }
    const bool side = style == Ctl::HFader || style == Ctl::Bar;
    if (side) {
        label.setBounds(b.removeFromLeft(juce::jmax(70, (int)(b.getWidth() * 0.36f))));
        if (slider) slider->setBounds(b.withSizeKeepingCentre(b.getWidth(), juce::jmin(b.getHeight(), 22)));
        if (combo) combo->setBounds(b.withSizeKeepingCentre(b.getWidth(), juce::jmin(b.getHeight(), 24)));
        return;
    }
    label.setBounds(b.removeFromTop(14));
    if (slider) {
        const bool rotary = style == Ctl::Knob || style == Ctl::Arc;
        if (rotary) {   // small cells: drop the value box, show the value while dragging instead
            const bool roomy = b.getHeight() >= 74 && b.getWidth() >= 56;
            slider->setTextBoxStyle(roomy ? juce::Slider::TextBoxBelow : juce::Slider::NoTextBox, false, juce::jmin(b.getWidth(), 76), 16);
            slider->setPopupDisplayEnabled(!roomy, true, nullptr);
        }
        slider->setBounds(b);
    }
    if (combo) combo->setBounds(b.withSizeKeepingCentre(juce::jmin(b.getWidth(), 120), juce::jmin(b.getHeight(), 24)));
}

// ---------------- a section ----------------
SectionPanel::SectionPanel(juce::AudioProcessorValueTreeState& st, Section s, Ctl c, bool cardStyle)
    : section(s), style(c), cards(cardStyle) {
    lnf.knob = c;
    setLookAndFeel(&lnf);
    for (const auto& d : paramTable())
        if (d.section == s) { controls.push_back(std::make_unique<ParamControl>(st, d, c, lnf)); addAndMakeVisible(*controls.back()); }
}

void SectionPanel::paint(juce::Graphics& g) {
    const auto& t = theme();
    auto b = getLocalBounds().toFloat().reduced(1.f);
    if (cards) {   // Dark series drawPanel: shadow, panel, brushed faceplate, border
        surface::plateShadow(g, b, 10.f, t.bright);
        g.setColour(t.panel); g.fillRoundedRectangle(b, 10.f);
        surface::faceplate(g, b, 10.f, t.bright, b.getWidth() > 160.f && b.getHeight() > 110.f);
        g.setColour(t.panelEdge); g.drawRoundedRectangle(b.reduced(0.5f), 10.f, 1.f);
    } else {
        g.setColour(t.panelEdge); g.drawLine(b.getRight(), b.getY() + 6, b.getRight(), b.getBottom() - 6, 1.f);
        g.drawLine(b.getX() + 6, b.getBottom(), b.getRight() - 6, b.getBottom(), 1.f);
    }
    g.setColour(t.textDim);
    g.setFont(Fonts::get(10.5f, Fonts::Bold, 0.12f));
    g.drawText(juce::String(sectionName(section)).toUpperCase(), getLocalBounds().reduced(14, 0).removeFromTop(26), juce::Justification::centredLeft, true);
}

void SectionPanel::resized() {
    auto area = getLocalBounds().reduced(6);
    area.removeFromTop(22);
    const int n = (int)controls.size();
    if (n == 0 || area.isEmpty()) return;
    const float aspect = controls.front()->preferredAspect();
    int best = 1; float bestScore = 1e9f;
    for (int cols = 1; cols <= n; ++cols) {
        const int rows = (n + cols - 1) / cols;
        const float cw = area.getWidth() / (float)cols, ch = area.getHeight() / (float)rows;
        const float score = std::abs(std::log((cw / ch) / aspect)) + 0.02f * (rows * cols - n);
        if (score < bestScore) { bestScore = score; best = cols; }
    }
    const int cols = best, rows = (n + cols - 1) / cols;
    const float cw = area.getWidth() / (float)cols, ch = area.getHeight() / (float)rows;
    for (int i = 0; i < n; ++i) {
        const int r = i / cols, c = i % cols;
        controls[(size_t)i]->setBounds(juce::Rectangle<float>(area.getX() + c * cw, area.getY() + r * ch, cw, ch).toNearestInt());
    }
}

// ---------------- flow container ----------------
void Flow::resized() {
    const float gap = 8.f, tw = totalWeight();
    if (items.empty() || tw <= 0) return;
    auto b = getLocalBounds().toFloat();
    const float len = (horiz ? b.getWidth() : b.getHeight()) - gap * (float)(items.size() - 1);
    float p = horiz ? b.getX() : b.getY();
    for (auto& i : items) {
        const float s = len * i.weight / tw;
        i.c->setBounds((horiz ? juce::Rectangle<float>(p, b.getY(), s, b.getHeight()) : juce::Rectangle<float>(b.getX(), p, b.getWidth(), s)).toNearestInt());
        p += s + gap;
    }
}

// ---------------- editor ----------------
static int sectionCount(Section s) { int n = 0; for (const auto& d : paramTable()) if (d.section == s) ++n; return n; }

TofalosEditor::TofalosEditor(TofalosProcessor& p) : AudioProcessorEditor(p), proc(p) {
    setLookAndFeel(&lnf);

    int id = 1; for (const auto& l : layouts()) layoutBox.addItem(l.name, id++);
    layoutBox.setTooltip("Layout");
    layoutBox.onChange = [this] { const int i = layoutBox.getSelectedId() - 1; if (i >= 0 && i != current) applyLayout(i); };
    addAndMakeVisible(layoutBox);
    setResizable(true, true);
    setResizeLimits(560, 400, 2600, 1800);
    applyLayout(juce::jlimit(0, (int)layouts().size() - 1, proc.layoutIndex.load()));
}

TofalosEditor::~TofalosEditor() { body.reset(); setLookAndFeel(nullptr); }

void TofalosEditor::applyLayout(int index) {
    const auto& L = layouts()[(size_t)index];
    current = index; proc.layoutIndex = index;
    layoutBox.setSelectedId(index + 1, juce::dontSendNotification);
    auto& st = proc.apvts;
    auto panel = [&](Section s, Ctl c) { return std::make_unique<SectionPanel>(st, s, c, L.cards); };
    auto rowOf = [&](const std::vector<Section>& g, bool horiz, Ctl c) {
        auto f = std::make_unique<Flow>(horiz);
        for (auto s : g) f->add(panel(s, c), (float)sectionCount(s) + 2.f);
        return f;
    };
    auto groupWeight = [](const std::vector<Section>& g) { float t = 0; for (auto s : g) t += (float)sectionCount(s); return std::sqrt(t) + 1.f; };

    body.reset();
    switch (L.arrange) {
    case Arrange::Rows: {
        auto f = std::make_unique<Flow>(false);
        for (auto& g : L.groups) f->add(rowOf(g, true, L.style), L.style == Ctl::VFader ? 1.f : groupWeight(g) / (float)g.size() + 1.f);
        body = std::move(f); break; }
    case Arrange::Columns: {
        auto f = std::make_unique<Flow>(true);
        for (auto& g : L.groups) f->add(rowOf(g, false, L.style), groupWeight(g));
        body = std::move(f); break; }
    case Arrange::Strip:
        body = rowOf(L.groups.front(), true, L.style); break;
    case Arrange::Tabs:
    case Arrange::SideTabs: {
        auto tabs = std::make_unique<juce::TabbedComponent>(L.arrange == Arrange::Tabs ? juce::TabbedButtonBar::TabsAtTop : juce::TabbedButtonBar::TabsAtLeft);
        tabs->setTabBarDepth(L.arrange == Arrange::Tabs ? 32 : 30);
        tabs->setOutline(0);
        for (auto& g : L.groups) {
            juce::String name; for (auto s : g) name << (name.isEmpty() ? "" : " + ") << sectionName(s);
            if (L.arrange == Arrange::SideTabs) { static const char* sn[] = { "Osc", "Osc B", "Sub", "Filter", "Drive", "Amp Env", "Filt Env", "Pitch", "LFO", "Output" }; name = sn[(int)g.front()]; }
            tabs->addTab(name, theme().panel, rowOf(g, true, L.style).release(), true);
        }
        body = std::move(tabs); break; }
    case Arrange::Focus: {
        auto f = std::make_unique<Flow>(true);
        f->add(rowOf(L.groups.front(), false, L.heroStyle), 1.15f);
        auto side = std::make_unique<Flow>(false);
        for (size_t i = 1; i < L.groups.size(); ++i) side->add(rowOf(L.groups[i], true, L.style), groupWeight(L.groups[i]));
        f->add(std::move(side), 1.6f);
        body = std::move(f); break; }
    }
    addAndMakeVisible(*body);
    if (getWidth() == L.width && getHeight() == L.height) resized(); else setSize(L.width, L.height);
}

void TofalosEditor::paint(juce::Graphics& g) {
    const auto& t = theme();
    const auto orange = t.accent;
    const auto& L = layouts()[(size_t)juce::jmax(0, current)];
    const auto all = getLocalBounds().toFloat();
    g.fillAll(juce::Colours::black);   // rounded window, as on every Dark plugin
    g.setColour(t.background); g.fillRoundedRectangle(all, 16.f);
    { juce::Path chassis; chassis.addRoundedRectangle(all, 16.f); surface::chassis(g, chassis, t.bright); }

    // header: logo tile, TOFALOS, subtitle and the engraved model plate
    auto head = L.sideHeader ? juce::Rectangle<float>(20, 14, 130, 32) : juce::Rectangle<float>(20, 12, 400, 32);
    auto logo = head.removeFromLeft(32);
    g.setColour(orange.withAlpha(0.14f)); g.fillRoundedRectangle(logo, 7.f);
    g.setColour(orange.withAlpha(0.7f)); g.drawRoundedRectangle(logo.reduced(0.5f), 7.f, 1.f);
    g.setFont(Fonts::get(17.f, Fonts::Heavy)); g.setColour(orange); g.drawText("T", logo, juce::Justification::centred);
    head.removeFromLeft(10);
    g.setFont(Fonts::get(17.f, Fonts::Heavy, 0.08f)); g.setColour(t.ink(orange));
    g.drawText("FAT BASSTARD", head, juce::Justification::centredLeft);
    const float w = juce::GlyphArrangement::getStringWidth(g.getCurrentFont(), "FAT BASSTARD");
    if (!L.sideHeader) {
        g.setFont(Fonts::get(10.f, Fonts::Heavy, 0.04f)); g.setColour(t.text);
        g.drawText("BASS SYNTH", (int)(head.getX() + w + 10), 11, 170, 22, juce::Justification::centredLeft);
        surface::modelPlate(g, surface::modelLabel("75"), juce::Rectangle<float>(head.getX() + w + 10, 28.f, 170.f, 12.f),
                            Fonts::get(8.f, Fonts::Bold, 0.14f), t.textDim);
    } else {
        g.setFont(Fonts::get(10.f, Fonts::Heavy, 0.04f)); g.setColour(t.text);
        g.drawText("BASS SYNTH", 20, 50, 130, 16, juce::Justification::centredLeft);
        surface::modelPlate(g, surface::modelLabel("75"), juce::Rectangle<float>(20.f, 68.f, 130.f, 12.f), Fonts::get(8.f, Fonts::Bold, 0.14f), t.textDim);
    }

    // footer, as on Dark Hat: a status line on the left, the designer credit on the right
    auto foot = getLocalBounds().removeFromBottom(30).reduced(20, 3);
    g.setFont(Fonts::get(9.f, Fonts::Bold, 0.08f)); g.setColour(t.textDim);
    g.drawText("AUDIO - MONO BASS - SUB + MID LAYERS - LAYOUT " + juce::String(current + 1) + "/25", foot, juce::Justification::centredLeft);
    const auto glow = (t.bright ? juce::Colour(0xff111111) : juce::Colours::white).interpolatedWith(orange, 0.5f);
    juce::AttributedString as; as.setJustification(juce::Justification::centredRight);
    as.append("Designed by: ", Fonts::get(10.f, Fonts::Bold), t.textDim);
    as.append("AMSTERMANN", Fonts::get(10.5f, Fonts::Heavy, 0.12f), t.bright ? glow.darker(0.2f) : glow);
    if (!t.bright) { g.setColour(orange.withAlpha(0.05f)); g.fillRoundedRectangle(juce::Rectangle<float>((float)foot.getRight() - 100, (float)foot.getY() + 2, 96, 20), 8.f); }
    as.draw(g, foot.toFloat());
}

void TofalosEditor::resized() {
    if (current < 0) return;
    const auto& L = layouts()[(size_t)current];
    auto b = getLocalBounds().reduced(14, 0);
    b.removeFromBottom(30);
    if (L.sideHeader) {
        auto side = b.removeFromLeft(150).reduced(6, 0);
        side.removeFromTop(92);
        layoutBox.setBounds(side.removeFromTop(28));
    } else {
        auto top = b.removeFromTop(56).reduced(6, 12);
        layoutBox.setBounds(top.removeFromRight(230));
    }
    if (body) body->setBounds(b.reduced(6, 4));
}
