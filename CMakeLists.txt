cmake_minimum_required(VERSION 3.22)
project(Tofalos VERSION 0.1.0)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_OSX_DEPLOYMENT_TARGET "10.13" CACHE STRING "Minimum macOS version")
set(CMAKE_OSX_ARCHITECTURES "arm64;x86_64" CACHE STRING "Universal binary on macOS")

# JUCE: uses ./JUCE if present (git clone), otherwise downloads 8.0.4.
if(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/JUCE/CMakeLists.txt")
    add_subdirectory(JUCE)
else()
    include(FetchContent)
    FetchContent_Declare(JUCE
        GIT_REPOSITORY https://github.com/juce-framework/JUCE.git
        GIT_TAG        8.0.4
        GIT_SHALLOW    TRUE)
    FetchContent_MakeAvailable(JUCE)
endif()

juce_add_plugin(Tofalos
    COMPANY_NAME "Amstermann"
    PLUGIN_MANUFACTURER_CODE Amst
    PLUGIN_CODE Tfls
    FORMATS VST3
    PRODUCT_NAME "Fat Basstard"
    IS_SYNTH TRUE
    NEEDS_MIDI_INPUT TRUE
    NEEDS_MIDI_OUTPUT FALSE
    IS_MIDI_EFFECT FALSE
    VST3_CATEGORIES Instrument Synth
    NEEDS_WEB_BROWSER TRUE
    NEEDS_WEBVIEW2 TRUE
    COPY_PLUGIN_AFTER_BUILD FALSE)

# The plugin window is the design page (ui/Tofalos.dc.html), built into one file by tools/build_ui.py.
juce_add_binary_data(TofalosUI HEADER_NAME TofalosUIData.h NAMESPACE TofalosUI SOURCES Resources/ui/index.html)

juce_add_binary_data(TofalosFonts SOURCES
    Resources/Fonts/JetBrainsMono-Regular.ttf Resources/Fonts/JetBrainsMono-Bold.ttf Resources/Fonts/JetBrainsMono-ExtraBold.ttf)

target_sources(Tofalos PRIVATE Source/PluginProcessor.cpp Source/PluginEditor.cpp Source/WebEditor.cpp)
target_compile_definitions(Tofalos PUBLIC TOFALOS_WEB_UI=1 JUCE_WEB_BROWSER=1 JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1 JUCE_USE_CURL=0
    JUCE_VST3_CAN_REPLACE_VST2=0 JUCE_DISPLAY_SPLASH_SCREEN=0)
target_link_libraries(Tofalos PRIVATE TofalosFonts TofalosUI juce::juce_audio_utils juce::juce_audio_processors juce::juce_gui_extra
    PUBLIC juce::juce_recommended_config_flags juce::juce_recommended_lto_flags juce::juce_recommended_warning_flags)

# Tofalos Rack: the same synth (same sound engine and parameters) as a separate plugin with the rack-style window
# (folding rack devices with a column of green displays, MONITOR panel), built by tools/build_ui.py rack.
juce_add_plugin(TofalosRack
    COMPANY_NAME "Amstermann"
    PLUGIN_MANUFACTURER_CODE Amst
    PLUGIN_CODE Tflr
    FORMATS VST3
    PRODUCT_NAME "Fat Basstard Rack"
    IS_SYNTH TRUE
    NEEDS_MIDI_INPUT TRUE
    NEEDS_MIDI_OUTPUT FALSE
    IS_MIDI_EFFECT FALSE
    VST3_CATEGORIES Instrument Synth
    NEEDS_WEB_BROWSER TRUE
    NEEDS_WEBVIEW2 TRUE
    COPY_PLUGIN_AFTER_BUILD FALSE)
juce_add_binary_data(TofalosRackUI HEADER_NAME TofalosUIData.h NAMESPACE TofalosUI SOURCES Resources/ui-rack/index.html)
target_sources(TofalosRack PRIVATE Source/PluginProcessor.cpp Source/PluginEditor.cpp Source/WebEditor.cpp)
target_compile_definitions(TofalosRack PUBLIC TOFALOS_WEB_UI=1 TOFALOS_DESIGN_W=1950 TOFALOS_MAX_H=6000 JUCE_WEB_BROWSER=1 JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1 JUCE_USE_CURL=0
    JUCE_VST3_CAN_REPLACE_VST2=0 JUCE_DISPLAY_SPLASH_SCREEN=0)
target_link_libraries(TofalosRack PRIVATE TofalosFonts TofalosRackUI juce::juce_audio_utils juce::juce_audio_processors juce::juce_gui_extra
    PUBLIC juce::juce_recommended_config_flags juce::juce_recommended_lto_flags juce::juce_recommended_warning_flags)

# Offline tools: engine tests and the layout gallery renderer
add_executable(EngineTest test/engine_test.cpp)
option(TOFALOS_GALLERY "Build the layout gallery renderer" ON)
if(TOFALOS_GALLERY)
    juce_add_console_app(TofalosGallery PRODUCT_NAME "TofalosGallery")
    target_sources(TofalosGallery PRIVATE tools/Gallery.cpp Source/PluginProcessor.cpp Source/PluginEditor.cpp)
    target_compile_definitions(TofalosGallery PRIVATE JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JucePlugin_Name="Tofalos" JucePlugin_IsSynth=1
        JucePlugin_WantsMidiInput=1 JucePlugin_ProducesMidiOutput=0 JucePlugin_IsMidiEffect=0 JucePlugin_PreferredChannelConfigurations=)
    target_link_libraries(TofalosGallery PRIVATE TofalosFonts juce::juce_audio_utils juce::juce_audio_processors juce::juce_gui_basics juce::juce_recommended_config_flags)
endif()
