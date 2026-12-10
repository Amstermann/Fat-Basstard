#pragma once
#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_audio_devices/juce_audio_devices.h>
#include "ParamTable.h"
#include "../dsp/AudioAnalyser.h"

class TofalosProcessor : public juce::AudioProcessor {
public:
    TofalosProcessor();

    void prepareToPlay(double sampleRate, int) override { engine.prepare(sampleRate); fx.prepare((float)sampleRate); geq.prepare((float)sampleRate); arp.clear(); arpLive.clear(); sRate = sampleRate; previewMidi.reset(sampleRate); analyser.prepare(sampleRate); }
    void releaseResources() override {}
    bool isBusesLayoutSupported(const BusesLayout& l) const override {
        return l.getMainOutputChannelSet() == juce::AudioChannelSet::stereo();
    }
    void processBlock(juce::AudioBuffer<float>&, juce::MidiBuffer&) override;

    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override { return true; }

    const juce::String getName() const override { return "Tofalos"; }
    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return false; }
    bool isMidiEffect() const override { return false; }
    double getTailLengthSeconds() const override { return 4.0; }

    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram(int) override {}
    const juce::String getProgramName(int) override { return "Default"; }
    void changeProgramName(int, const juce::String&) override {}

    void getStateInformation(juce::MemoryBlock&) override;
    void setStateInformation(const void*, int) override;

    juce::AudioProcessorValueTreeState apvts;
    // The editor layout the user picked (0..24); saved with the session, not automatable.
    std::atomic<int> layoutIndex { 0 };
    // Web UI: window scale (design width 3100 px = 1.0), saved with the session; notes played from the UI.
    std::atomic<float> uiScale { 0.5f };
    juce::MidiMessageCollector previewMidi;
    // Effects chain order, as the UI's short keys (cr, ps, ... ott); saved with the session.
    void setFxOrder(const juce::StringArray& keys);
    juce::StringArray getFxOrder() const;
    // Arpeggiator pattern (16 steps on/off + accents) from the UI's step grid; saved with the session.
    void setArpPattern(const juce::var& pat, const juce::var& acc);
    juce::var getArpPattern(bool accents) const;
    // Output analysis for the rack's VISUAL device (read by the editor timer).
    tofalos::AudioAnalyser analyser;
    // host tempo / beat position / transport for the VISUAL device's tempo-synced changes
    std::atomic<double> hostBpm { 0.0 }, hostPpq { 0.0 };
    std::atomic<bool> hostPlaying { false };

private:
    static juce::AudioProcessorValueTreeState::ParameterLayout createLayout();
    tofalos::Engine engine;
    tofalos::FxRack fx;
    tofalos::GraphicEq geq;
    tofalos::Arp arp;
    juce::MidiBuffer arpLive;
    double sRate = 48000.0; bool arpWasOn = false;
    std::array<std::atomic<bool>, 16> arpPat, arpAcc;
    std::array<std::atomic<int>, tofalos::kFxCount> fxOrder;   // unit per chain slot
    std::vector<std::atomic<float>*> raw;   // same order as paramTable()
    void handleMidi(const juce::MidiMessage&);
    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(TofalosProcessor)
};
