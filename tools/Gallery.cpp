// Renders every Tofalos layout to a PNG (no window needed), for review.
#include "../Source/PluginEditor.h"
int main(int argc, char** argv) {
    juce::ScopedJuceInitialiser_GUI gui;
    const juce::File out(argc > 1 ? argv[1] : "gallery");
    out.createDirectory();
    TofalosProcessor proc;
    auto ed = std::unique_ptr<TofalosEditor>(static_cast<TofalosEditor*>(proc.createEditor()));
    for (int i = 0; i < (int)tofalos::layouts().size(); ++i) {
        ed->applyLayout(i);
        auto img = ed->createComponentSnapshot(ed->getLocalBounds(), true, 1.0f);
        juce::File f = out.getChildFile(juce::String(i + 1).paddedLeft('0', 2) + ".png");
        f.deleteFile();
        juce::FileOutputStream os(f);
        juce::PNGImageFormat().writeImageToStream(img, os);
        std::printf("%s %dx%d\n", tofalos::layouts()[(size_t)i].name, img.getWidth(), img.getHeight());
    }
    return 0;
}
