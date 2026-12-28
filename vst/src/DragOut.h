// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
#pragma once
#include <juce_gui_basics/juce_gui_basics.h>
// Starts dragging a file out of the plugin window with the mouse button that is down. done (true) when something took the file.
// False: the button is up already, or there is no window. (JUCE's own takes the window's last event, which is not a mouse event when the page asks a moment later)
bool dragFileOut (juce::Component& from, const juce::File& file, std::function<void (bool)> done);
