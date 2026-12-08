#include "PluginProcessor.h"
#include "PluginEditor.h"
#if TOFALOS_WEB_UI
 #include "WebEditor.h"
#endif

using namespace tofalos;

juce::AudioProcessorValueTreeState::ParameterLayout TofalosProcessor::createLayout() {
    juce::AudioProcessorValueTreeState::ParameterLayout layout;
    for (const auto& d : paramTable()) {
        const juce::ParameterID pid { d.id, 1 };
        if (d.kind == Kind::Choice) {
            layout.add(std::make_unique<juce::AudioParameterChoice>(pid, d.name, d.choices, (int)d.def));
        } else if (d.kind == Kind::Bool) {
            layout.add(std::make_unique<juce::AudioParameterBool>(pid, d.name, d.def > 0.5f));
        } else {
            juce::NormalisableRange<float> r { d.min, d.max, d.step };
            if (d.skewCentre > 0) r.setSkewForCentre(d.skewCentre);
            const juce::String unit = d.unit;
            layout.add(std::make_unique<juce::AudioParameterFloat>(pid, d.name, r, d.def,
                juce::AudioParameterFloatAttributes().withStringFromValueFunction([unit, step = d.step](float v, int) {
                    const int dec = step >= 1.f ? 0 : step >= 0.1f ? 1 : 2;
                    return juce::String(v, dec) + unit; })));
        }
    }
    return layout;
}

TofalosProcessor::TofalosProcessor()
    : AudioProcessor(BusesProperties().withOutput("Output", juce::AudioChannelSet::stereo(), true)),
      apvts(*this, nullptr, "TOFALOS", createLayout()) {
    for (const auto& d : paramTable()) raw.push_back(apvts.getRawParameterValue(d.id));
}

void TofalosProcessor::handleMidi(const juce::MidiMessage& m) {
    if (m.isNoteOn()) engine.noteOn(m.getNoteNumber(), m.getFloatVelocity());
    else if (m.isNoteOff()) engine.noteOff(m.getNoteNumber());
    else if (m.isAllNotesOff() || m.isAllSoundOff()) engine.allNotesOff();
    else if (m.isPitchWheel()) engine.setPitchBend((m.getPitchWheelValue() - 8192) / 8192.f);
    else if (m.isControllerOfType(1)) engine.setModWheel(m.getControllerValue() / 127.f);
}

void TofalosProcessor::processBlock(juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi) {
    juce::ScopedNoDenormals noDenormals;
    previewMidi.removeNextBlockOfMessages(midi, buffer.getNumSamples());   // notes from the UI's TRIGGER NOTE
    const auto& table = paramTable();
    for (size_t i = 0; i < table.size(); ++i) table[i].apply(engine.p, raw[i]->load());
    if (auto* ph = getPlayHead())
        if (auto pos = ph->getPosition())
            if (auto bpm = pos->getBpm()) engine.setTempo(*bpm);

    buffer.clear();
    float* L = buffer.getWritePointer(0);
    float* R = buffer.getNumChannels() > 1 ? buffer.getWritePointer(1) : L;
    int pos = 0;
    for (const auto meta : midi) {           // sample-accurate MIDI
        const int at = juce::jlimit(0, buffer.getNumSamples(), meta.samplePosition);
        if (at > pos) { engine.process(L + pos, R + pos, at - pos); pos = at; }
        handleMidi(meta.getMessage());
    }
    if (pos < buffer.getNumSamples()) engine.process(L + pos, R + pos, buffer.getNumSamples() - pos);
}

juce::AudioProcessorEditor* TofalosProcessor::createEditor() {
#if TOFALOS_WEB_UI
    return new TofalosWebEditor(*this);
#else
    return new TofalosEditor(*this);
#endif
}

void TofalosProcessor::getStateInformation(juce::MemoryBlock& dest) {
    auto state = apvts.copyState();
    state.setProperty("layout", layoutIndex.load(), nullptr);
    state.setProperty("uiScale", (double)uiScale.load(), nullptr);
    if (auto xml = state.createXml()) copyXmlToBinary(*xml, dest);
}

void TofalosProcessor::setStateInformation(const void* data, int size) {
    if (auto xml = getXmlFromBinary(data, size))
        if (xml->hasTagName(apvts.state.getType())) {
            auto state = juce::ValueTree::fromXml(*xml);
            layoutIndex = juce::jlimit(0, 24, (int)state.getProperty("layout", 0));
            uiScale = juce::jlimit(0.2f, 1.5f, (float)(double)state.getProperty("uiScale", 0.5));
            apvts.replaceState(state);
        }
}

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new TofalosProcessor(); }
