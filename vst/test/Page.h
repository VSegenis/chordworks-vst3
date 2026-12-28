// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
#pragma once
#include <juce_audio_utils/juce_audio_utils.h>
// The page inside the plugin's window, as the test sees it: PageMac.mm (the web view itself) and PageWin.cpp (its debugging connection)
struct Page;
void pageStart();                                               // before the first window
void spin (int ms);                                             // lets the program's messages run
Page* findPage (juce::Component& window);                       // null: not there yet. Call it once per window until it answers
juce::String pageJs (Page*, const juce::String& code);          // as text: a true is 1
void pagePicture (Page*, const juce::File& png);
