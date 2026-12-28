// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
// Windows: the file is dragged as Explorer would drag it (the Mac's is DragOut.mm)
#include <windows.h>
#include <shlobj.h>
#include <shellapi.h>
#include "DragOut.h"

static bool buttonDown() { return (GetAsyncKeyState (GetSystemMetrics (SM_SWAPBUTTON) ? VK_RBUTTON : VK_LBUTTON) & 0x8000) != 0; }

// the drag swallowed the mouse button's release: the page would think it is still down, and miss the next press
static BOOL CALLBACK letGo (HWND w, LPARAM)
{
    wchar_t name[64] = {};
    if (GetClassNameW (w, name, 64) && wcscmp (name, L"Chrome_RenderWidgetHostHWND") == 0)
    {
        POINT p {}; GetCursorPos (&p); ScreenToClient (w, &p); PostMessageW (w, WM_LBUTTONUP, 0, MAKELPARAM (p.x, p.y));
    }
    return TRUE;
}

static bool carry (HWND window, const juce::File& file)
{
    // the plugin stays loaded from here on: the drop may make the host close it while this still runs
    static bool busy = false; if (busy) return false; const juce::ScopedValueSetter<bool> one (busy, true);
    HMODULE self; GetModuleHandleExW (GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_PIN, (LPCWSTR) &carry, &self);
    const auto ole = OleInitialize (nullptr); DWORD effect = DROPEFFECT_NONE; HRESULT r = E_FAIL;
    PIDLIST_ABSOLUTE id = nullptr;
    if (SUCCEEDED (SHParseDisplayName (file.getFullPathName().toWideCharPointer(), nullptr, &id, 0, nullptr)))
    {
        IShellFolder* folder = nullptr; PCUITEMID_CHILD item = nullptr;
        if (SUCCEEDED (SHBindToParent (id, IID_IShellFolder, (void**) &folder, &item)))
        {
            IDataObject* data = nullptr;
            if (SUCCEEDED (folder->GetUIObjectOf (window, 1, &item, IID_IDataObject, nullptr, (void**) &data)))
            {
                r = SHDoDragDrop (window, data, nullptr, DROPEFFECT_COPY, &effect); data->Release();       // comes back when the button is let go
            }
            folder->Release();
        }
        CoTaskMemFree (id);
    }
    if (SUCCEEDED (ole)) OleUninitialize();
    return r == DRAGDROP_S_DROP && effect != DROPEFFECT_NONE;
}

bool dragFileOut (juce::Component& from, const juce::File& file, std::function<void (bool)> done)
{
    if (from.getWindowHandle() == nullptr || ! buttonDown()) return false;
    // not from inside the page's own message: the web view stands still until that returns
    juce::MessageManager::callAsync ([me = juce::Component::SafePointer<juce::Component> (&from), file, done = std::move (done)]
    {
        if (me == nullptr) return;
        auto* window = (HWND) me->getWindowHandle(); const bool took = window != nullptr && buttonDown() && carry (window, file);
        if (me != nullptr && window != nullptr) EnumChildWindows (window, letGo, 0);
        done (took);
    });
    return true;
}
