// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
// The web view on Windows belongs to another process. It is asked through its debugging port (DevTools protocol, a web socket on this computer only)
#include "Page.h"
#include <windows.h>
#include <set>
#include <iostream>

static const int port = 9333;
void pageStart()
{
    SetEnvironmentVariableW (L"WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", (juce::String ("--remote-debugging-port=") + juce::String (port)
        + " --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion").toWideCharPointer());
}
void spin (int ms)
{
    const auto end = juce::Time::getMillisecondCounterHiRes() + ms;
    for (;;)
    {
        MSG m; while (PeekMessageW (&m, nullptr, 0, 0, PM_REMOVE)) { TranslateMessage (&m); DispatchMessageW (&m); }
        const auto left = end - juce::Time::getMillisecondCounterHiRes(); if (left <= 0) return;
        MsgWaitForMultipleObjects (0, nullptr, FALSE, (DWORD) juce::jlimit (1, 5, (int) left), QS_ALLINPUT);
    }
}

struct Page
{
    juce::StreamingSocket s; int id = 0;
    bool take (void* to, int n)       // n bytes, and the program keeps running meanwhile
    {
        auto* p = (char*) to; const auto end = juce::Time::getMillisecondCounter() + 5000;
        while (n > 0)
        {
            const int r = s.waitUntilReady (true, 0); if (r < 0) return false;
            if (r == 0) { if (juce::Time::getMillisecondCounter() > end) return false; spin (1); continue; }
            const int got = s.read (p, n, false); if (got <= 0) return false; p += got; n -= got;
        }
        return true;
    }
    bool open (const juce::String& path)
    {
        if (! s.connect ("127.0.0.1", port, 1000)) return false;
        const juce::String ask = "GET " + path + " HTTP/1.1\r\nHost: 127.0.0.1:" + juce::String (port) + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: Q2hvcmRXb3Jrc1Rlc3RLZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n";
        if (s.write (ask.toRawUTF8(), (int) ask.getNumBytesAsUTF8()) < 0) return false;
        juce::String head; char c; while (! head.endsWith ("\r\n\r\n")) { if (! take (&c, 1)) return false; head << juce::String::charToString ((juce::juce_wchar) (juce::uint8) c); }
        return head.contains (" 101 ");
    }
    void send (const juce::String& t)
    {
        const auto n = (juce::uint64) t.getNumBytesAsUTF8(); juce::MemoryOutputStream o; o.writeByte ((char) 0x81);
        if (n < 126) o.writeByte ((char) (0x80 | n)); else if (n < 65536) { o.writeByte ((char) 0xfe); o.writeShortBigEndian ((short) n); } else { o.writeByte ((char) 0xff); o.writeInt64BigEndian ((juce::int64) n); }
        o.writeInt (0); o.write (t.toRawUTF8(), (size_t) n);        // (a mask of zeros leaves the text as it is)
        const auto* p = (const char*) o.getData(); int left = (int) o.getDataSize(); while (left > 0) { const int w = s.write (p, left); if (w <= 0) return; p += w; left -= w; }
    }
    juce::String message()
    {
        juce::MemoryOutputStream all;
        for (;;)
        {
            juce::uint8 h[2]; if (! take (h, 2)) return {};
            juce::uint64 n = h[1] & 127; const int more = n == 126 ? 2 : n == 127 ? 8 : 0; if (more) { juce::uint8 b[8]; if (! take (b, more)) return {}; n = 0; for (int i = 0; i < more; ++i) n = n << 8 | b[i]; }
            juce::MemoryBlock b ((size_t) n); if (n > 0 && ! take (b.getData(), (int) n)) return {};
            const int op = h[0] & 15; if (op == 8) return {}; if (op > 8) continue;
            all << b; if (h[0] & 0x80) return all.toUTF8();
        }
    }
    juce::var call (const juce::String& method, juce::DynamicObject* params)
    {
        auto* o = new juce::DynamicObject(); juce::var v (o); const int mine = ++id; o->setProperty ("id", mine); o->setProperty ("method", method); o->setProperty ("params", juce::var (params)); send (juce::JSON::toString (v, true));
        for (int i = 0; i < 1000; ++i) { const auto m = message(); if (m.isEmpty()) return {}; const auto a = juce::JSON::parse (m); if (a.hasProperty ("id") && (int) a["id"] == mine) return a; }
        return {};
    }
};

// what there is to see, when the page cannot be found
static BOOL CALLBACK tell (HWND w, LPARAM) { wchar_t n[128] = {}; GetClassNameW (w, n, 128); RECT r {}; GetWindowRect (w, &r); std::cout << "  window " << juce::String (n) << " " << (r.right - r.left) << "x" << (r.bottom - r.top) << (IsWindowVisible (w) ? "" : " hidden") << std::endl; return TRUE; }
static void trouble (juce::Component& c, const juce::String& what)
{
    static int calls = 0; if (++calls != 150) return;
    std::cout << "no page yet: " << what << std::endl; tell ((HWND) c.getWindowHandle(), 0); EnumChildWindows ((HWND) c.getWindowHandle(), tell, 0);
}

Page* findPage (juce::Component& window)
{
    // the newest page nobody has asked yet is this window's
    static std::set<juce::String> known; static std::vector<std::unique_ptr<Page>> pages;
    juce::String list;
    {
        juce::StreamingSocket s; if (! s.connect ("127.0.0.1", port, 200)) { trouble (window, "nobody answers on the port"); return nullptr; }
        const juce::String ask = "GET /json/list HTTP/1.1\r\nHost: 127.0.0.1:" + juce::String (port) + "\r\nConnection: close\r\n\r\n"; s.write (ask.toRawUTF8(), (int) ask.getNumBytesAsUTF8());
        juce::MemoryOutputStream o; char b[4096]; const auto end = juce::Time::getMillisecondCounter() + 2000;
        while (juce::Time::getMillisecondCounter() < end)
        {
            const int r = s.waitUntilReady (true, 20); if (r < 0) break; if (r == 0) { spin (1); continue; }
            const int n = s.read (b, sizeof (b), false); if (n <= 0) break; o.write (b, (size_t) n);
            const auto t = o.toUTF8(); const int at = t.indexOf ("\r\n\r\n"); if (at < 0) continue;
            const auto size = t.substring (0, at).fromFirstOccurrenceOf ("Content-Length:", false, true).upToFirstOccurrenceOf ("\r\n", false, false).trim().getIntValue();
            if (size > 0 && (int) t.substring (at + 4).getNumBytesAsUTF8() >= size) break;
        }
        list = o.toUTF8().fromFirstOccurrenceOf ("\r\n\r\n", false, false);
    }
    const auto open = juce::JSON::parse (list);
    if (auto* a = open.getArray()) for (auto& t : *a)
    {
        const auto id = t["id"].toString();
        if (t["type"].toString() != "page" || ! t["url"].toString().startsWith ("https://juce.backend") || known.count (id)) continue;
        auto p = std::make_unique<Page>(); if (! p->open ("/devtools/page/" + id)) { trouble (window, "the socket did not open"); return nullptr; }
        known.insert (id); pages.push_back (std::move (p)); return pages.back().get();
    }
    trouble (window, "the list was: " + list);
    return nullptr;
}
juce::String pageJs (Page* page, const juce::String& code)
{
    auto* o = new juce::DynamicObject(); o->setProperty ("expression", code); o->setProperty ("returnByValue", true);
    const auto a = page->call ("Runtime.evaluate", o); const auto r = a["result"];
    if (! r.isObject()) return "ERROR no answer"; if (r.hasProperty ("exceptionDetails")) return "ERROR " + juce::JSON::toString (r["exceptionDetails"], true);
    const auto v = r["result"]["value"]; return v.isBool() ? ((bool) v ? "1" : "0") : v.toString();
}
void pagePicture (Page* page, const juce::File& png)
{
    const auto a = page->call ("Page.captureScreenshot", new juce::DynamicObject()); juce::MemoryOutputStream m;
    if (juce::Base64::convertFromBase64 (m, a["result"]["data"].toString()) && m.getDataSize() > 0) png.replaceWithData (m.getData(), m.getDataSize());
}
