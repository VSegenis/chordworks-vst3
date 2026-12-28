# ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
cmake_minimum_required(VERSION 3.22)
project(ChordWorksPlugin VERSION 0.11.1 LANGUAGES C CXX)
if(APPLE)
  enable_language(OBJCXX)
endif()
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_OSX_DEPLOYMENT_TARGET 12.0)
if(MSVC)      # the source is UTF-8, and the plugin brings its own C++ library: nothing else to install
  add_compile_options(/utf-8 /bigobj)
  set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
endif()
add_subdirectory(JUCE EXCLUDE_FROM_ALL)

# the window is a page: python3 build.py makes it
juce_add_binary_data(ChordWorksPage SOURCES ../dist/ChordWorks.html)

# Projects find their plugin by its id and codes. A changed version that you give to others needs its own name, id and codes: change them in the line that calls this.
function(chordworks_plugin target name id code)
  juce_add_plugin(${target}
    PRODUCT_NAME "${name}"
    COMPANY_NAME "ChordWorks"
    BUNDLE_ID ${id}
    PLUGIN_MANUFACTURER_CODE Chwk
    PLUGIN_CODE ${code}
    FORMATS VST3
    IS_SYNTH TRUE
    NEEDS_MIDI_INPUT TRUE
    NEEDS_MIDI_OUTPUT TRUE
    VST3_CATEGORIES Instrument
    NEEDS_WEBVIEW2 TRUE
    COPY_PLUGIN_AFTER_BUILD FALSE)
  target_sources(${target} PRIVATE src/Plugin.cpp $<IF:$<BOOL:${APPLE}>,src/DragOut.mm,src/DragOut.cpp>)
  # (an Objective-C class name is shared by everything a host has loaded: each plugin needs its own)
  target_compile_definitions(${target} PUBLIC JUCE_WEB_BROWSER=1 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0 JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1 CW_DRAG_CLASS=${target}DragSource)
  target_link_libraries(${target}
    PRIVATE ChordWorksPage juce::juce_audio_utils juce::juce_gui_extra
    PUBLIC juce::juce_recommended_config_flags juce::juce_recommended_warning_flags)
endfunction()
chordworks_plugin(ChordWorks "ChordWorks" com.chordworks.plugin Cwk1)

# a small host that loads the finished plugin and checks what comes out of it
juce_add_gui_app(ChordWorksHostTest PRODUCT_NAME "ChordWorksHostTest" BUNDLE_ID com.chordworks.hosttest)
target_sources(ChordWorksHostTest PRIVATE test/HostTest.cpp $<IF:$<BOOL:${APPLE}>,test/PageMac.mm,test/PageWin.cpp>)
target_compile_definitions(ChordWorksHostTest PRIVATE JUCE_PLUGINHOST_VST3=1 JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0)
target_link_libraries(ChordWorksHostTest PRIVATE juce::juce_audio_utils juce::juce_recommended_config_flags $<$<BOOL:${APPLE}>:-framework\ WebKit>)
