// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
// ChordWorks as a VST3. The window is the same page the Max for Live device shows (dist/ChordWorks.html).
// The page believes it talks to Max: bridge below is its window.max, and Processor::fromPage answers in the place of max.js.
#include <juce_audio_utils/juce_audio_utils.h>
#include <juce_gui_extra/juce_gui_extra.h>
#include <BinaryData.h>
#include "Sequencer.h"
#include "DragOut.h"

// Runs before the page. What the page sends before it knows the stored song (its empty start) is kept back: with a stored song it is dropped
static const char* bridge = R"JS(
(() => { const B = window.__JUCE__.backend, H = {}; let known = false, early = [];
  const send = a => B.emitEvent('cw', a);
  window.max = { vst: 1,
    bindInlet: (n, f) => { H[n] = f; },
    outlet: (...a) => { if (!known && (a[0] === 'sync' || a[0] === 'padmap' || a[0] === 'evload')) early.push(a); else send(a); } };
  B.addEventListener('cw', a => {
    if (a[0] === 'loadstate') { known = true; early = []; }
    if (a[0] === 'nostate' && !known) { known = true; early.forEach(send); early = []; }
    const f = H[a[0]]; if (f) f(...a.slice(1)); });
  // it is a plugin window, not a browser: no reload, print, find, zoom or browser menu (text fields keep their menu)
  const field = t => !!(t && t.closest && t.closest('input,textarea,[contenteditable]'));
  addEventListener('contextmenu', e => { if (!field(e.target)) e.preventDefault(); }, true);
  addEventListener('keydown', e => { if (/^F[357]$/.test(e.key) || (e.ctrlKey && !e.altKey && /^[rpfgjuso+=0-]$/i.test(e.key))) e.preventDefault(); }, true);
  addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, {passive: false, capture: true}); })();
)JS";

class Editor;

// where the dragged MIDI files are made: one place, whatever the host is called
static juce::File midiFolder()
{
   #if JUCE_MAC
    return juce::File::getSpecialLocation (juce::File::userHomeDirectory).getChildFile ("Library/Caches/ChordWorks MIDI");
   #else
    return juce::File::getSpecialLocation (juce::File::tempDirectory).getChildFile ("ChordWorks MIDI");
   #endif
}

class Processor : public juce::AudioProcessor, private juce::AsyncUpdater
{
public:
    Processor() : AudioProcessor (BusesProperties().withOutput ("Output", juce::AudioChannelSet::stereo(), true)) {}
    ~Processor() override { cancelPendingUpdate(); }

    const juce::String getName() const override { return JucePlugin_Name; }
    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return true; }
    double getTailLengthSeconds() const override { return 0; }
    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram (int) override {}
    const juce::String getProgramName (int) override { return {}; }
    void changeProgramName (int, const juce::String&) override {}
    bool isBusesLayoutSupported (const BusesLayout& l) const override { return l.getMainOutputChannelSet() == juce::AudioChannelSet::stereo() || l.getMainOutputChannelSet() == juce::AudioChannelSet::mono(); }
    void prepareToPlay (double rate, int) override { seq.prepare (rate); }
    void releaseResources() override { seq.idle(); }
    void reset() override { seq.idle(); }
    void processBlock (juce::AudioBuffer<float>& audio, juce::MidiBuffer& midi) override
    {
        audio.clear();                                  // it makes notes, not sound
        auto* h = getPlayHead(); seq.process (midi, audio.getNumSamples(), h ? h->getPosition() : juce::nullopt);
    }
    bool hasEditor() const override { return true; }
    juce::AudioProcessorEditor* createEditor() override;

    // The project keeps the song as the page packs it, and what the plugin itself plays: so it plays after opening a project, also when its window stays closed
    void getStateInformation (juce::MemoryBlock& to) override
    {
        const juce::ScopedLock s (lock);
        auto* o = new juce::DynamicObject(); juce::var v (o);
        o->setProperty ("chordworks", 1); o->setProperty ("song", song); o->setProperty ("loop", loop); o->setProperty ("pads", pads);
        o->setProperty ("repeat", repeat); o->setProperty ("sync", seq.sync.load()); o->setProperty ("armed", seq.armed && seq.sync);
        o->setProperty ("w", width); o->setProperty ("h", height);
        const auto t = juce::JSON::toString (v, true); to.replaceAll (t.toRawUTF8(), t.getNumBytesAsUTF8());
    }
    void setStateInformation (const void* data, int size) override
    {
        const auto v = juce::JSON::parse (juce::String::fromUTF8 ((const char*) data, size));
        if (! v.isObject() || (int) v["chordworks"] != 1) return;
        {
            const juce::ScopedLock s (lock);
            song = v["song"].toString(); loop = v["loop"]; pads = v["pads"]; repeat = v["repeat"];
            width = juce::jlimit (700, 4000, (int) v["w"]); height = juce::jlimit (450, 3000, (int) v["h"]);
            seq.panic(); seq.setSync (v["sync"]); seq.setLoop (loop.isArray() ? Loop::read (*loop.getArray()) : Loop()); readPads();
            if (v["armed"]) seq.play (repeat);
        }
        reload = true; triggerAsyncUpdate();
    }

    void fromPage (const juce::Array<juce::var>& a);
    std::function<void (const juce::Array<juce::var>&)> toPage;     // set while the window is open
    std::function<bool (const juce::File&)> dragOut;                // the same
    void say (std::initializer_list<juce::var> a) { if (toPage) toPage (juce::Array<juce::var> (a)); }
    void syncState() { say ({ "syncstate", seq.sync ? 1 : 0, seq.hostRuns() ? 1 : 0, seq.armed ? 1 : 0 }); }

    Sequencer seq;
    int width = 1200, height = 780;

private:
    void handleAsyncUpdate() override { if (reload.exchange (false)) giveSong(); }
    int padVel() const { const juce::ScopedLock s (lock); auto* a = pads.getArray(); return a != nullptr && a->size() > 2 ? juce::jlimit (1, 127, (int) (*a)[2]) : 100; }
    void giveSong() { juce::String s; { const juce::ScopedLock l (lock); s = song; } if (s.isNotEmpty()) say ({ "loadstate", s }); else say ({ "nostate" }); }
    void changed() { updateHostDisplay (ChangeDetails().withNonParameterStateChanged (true)); }
    void readPads() { seq.setPads (pads.isArray() ? Pads::read (*pads.getArray()) : std::make_shared<const Pads>()); }

    juce::CriticalSection lock;
    juce::String song; juce::var loop, pads; bool repeat = true;
    juce::Array<juce::var> bulk; std::atomic<bool> reload { false };
};

void Processor::fromPage (const juce::Array<juce::var>& a)
{
    if (a.isEmpty()) return;
    const auto name = a[0].toString(); auto args = a; args.remove (0);
    if (name == "bulkbegin") bulk.clear();
    else if (name == "bulkadd") bulk.addArray (args);
    else if (name == "bulkend") { juce::Array<juce::var> b; b.add (args[0]); b.addArray (bulk); bulk.clear(); fromPage (b); }
    else if (name == "ready") { say ({ "winsize", width, height }); say ({ "tempo", seq.bpm.load() }); giveSong(); syncState(); }
    else if (name == "state") { { const juce::ScopedLock s (lock); if (song == args[0].toString()) return; song = args[0].toString(); } changed(); }
    else if (name == "evload") { { const juce::ScopedLock s (lock); loop = args; } seq.setLoop (Loop::read (args)); changed(); }
    else if (name == "padmap") { const juce::ScopedLock s (lock); pads = args; readPads(); }
    else if (name == "evplay")
    {
        { const juce::ScopedLock s (lock); repeat = args[0]; }
        seq.play (repeat); syncState(); changed();
        say ({ "msg", ! seq.sync ? "Playing on its own, at the project's tempo" : seq.hostRuns() ? "Playing in sync with the project" : "Ready: press Play in the project" });
    }
    else if (name == "evstop") { seq.stop(); say ({ "seqpos", -1 }); say ({ "msg", "Stopped" }); syncState(); changed(); }
    else if (name == "evloop") { { const juce::ScopedLock s (lock); repeat = args[0]; } seq.setRepeat (repeat); }
    else if (name == "sync") { seq.setSync ((int) args[0] != 0); syncState(); }
    else if (name == "preview") seq.preview (Loop::read (args));
    else if (name == "audition") { std::vector<int> p; for (auto& x : args) if ((int) x >= 0 && (int) x < Loop::codes) p.push_back ((int) x); seq.audition (p, padVel());  }
    else if (name == "auditionoff") seq.audition ({}, 0);
    else if (name == "learn") seq.learn ((int) args[0]);
    else if (name == "listen") seq.listen ((int) args[0] != 0);
    else if (name == "earin") seq.ear ((int) args[0] != 0);
    else if (name == "dragmidi")        // [name, the .mid file in base64]: into a file of its own, and out of the window with the mouse
    {
        juce::MemoryOutputStream m; const auto dir = midiFolder();
        bool ok = args.size() > 1 && juce::Base64::convertFromBase64 (m, args[1].toString()) && m.getDataSize() > 22 && std::memcmp (m.getData(), "MThd", 4) == 0 && dir.createDirectory();
        if (ok) for (auto& f : dir.findChildFiles (juce::File::findFiles, false, "*.mid")) if (f.getLastModificationTime() < juce::Time::getCurrentTime() - juce::RelativeTime::days (1)) f.deleteFile();
        // the name: nothing that leaves the folder or that a file name cannot hold. A sharp stays (F#m is not Fm)
        juce::String title; for (auto c : args[0].toString()) if (c >= 32 && c != 127 && ! juce::String ("\"<>:*|?\\/").containsChar (c)) title << juce::String::charToString (c);
        title = title.trimCharactersAtStart (". ").substring (0, 80).trim(); const auto file = dir.getChildFile ((title.isEmpty() ? "ChordWorks" : title) + ".mid");
        ok = ok && file.replaceWithData (m.getData(), m.getDataSize());
        if (! ok) say ({ "dragged", -1 }); else if (dragOut == nullptr || ! dragOut (file)) say ({ "dragged", 0 });
    }
    else if (name == "panic") { seq.panic(); say ({ "seqpos", -1 }); syncState(); }
    else if (name.startsWith ("write") || name == "readclip" || name == "setsig" || name == "setlivescale")
    { say ({ "err", "Not in the plugin yet" }); }
}

class Editor : public juce::AudioProcessorEditor, private juce::Timer
{
public:
    explicit Editor (Processor& p) : AudioProcessorEditor (p), proc (p),
        web (options())
    {
       #if JUCE_WINDOWS
        if (! juce::WebBrowserComponent::areOptionsSupported (options())) { noPage = true; addChildComponent (web); } else
       #endif
        addAndMakeVisible (web);
        proc.toPage = [this] (const juce::Array<juce::var>& a) { web.emitEventIfBrowserIsVisible ("cw", a); };
        proc.dragOut = [this] (const juce::File& f) { return dragFileOut (*this, f, [me = juce::Component::SafePointer<Editor> (this)] (bool ok) { if (me != nullptr) me->proc.say ({ "dragged", ok ? 1 : 0 }); }); };
        int w = proc.width, h = proc.height;      // (the limits resize an empty window at once)
        // not larger than the largest screen, less what the host puts around it: the corner to resize it by must be in reach
        juce::Rectangle<int> room; for (auto& d : juce::Desktop::getInstance().getDisplays().displays) if (d.userArea.getWidth() * d.userArea.getHeight() > room.getWidth() * room.getHeight()) room = d.userArea;
        if (! room.isEmpty()) { w = juce::jlimit (700, juce::jmax (700, room.getWidth() - 40), w); h = juce::jlimit (450, juce::jmax (450, room.getHeight() - 90), h); }
        setResizable (true, true); setResizeLimits (700, 450, 4000, 3000); setSize (w, h);
        web.goToURL (juce::WebBrowserComponent::getResourceProviderRoot());
        { Sequencer::News old; while (proc.seq.read (old)) {} }      // what was played before the window opened
        startTimerHz (60);
    }
    ~Editor() override { proc.toPage = nullptr; proc.dragOut = nullptr; proc.seq.learn (0); proc.seq.listen (false); proc.seq.ear (false); }
    void resized() override { web.setBounds (getLocalBounds()); proc.width = getWidth(); proc.height = getHeight(); proc.say ({ "winsize", getWidth(), getHeight() }); }

    void paint (juce::Graphics& g) override
    {
        g.fillAll (juce::Colour (0xff16171a)); if (! noPage && ! silent) return;
        g.setColour (juce::Colours::white); g.setFont (16.0f);
        g.drawFittedText (silent ? "The ChordWorks window could not start.\nYour song is safe. Close your other music programs, then open this window again. If that does not help, restart the computer."
                                 : "ChordWorks needs the Microsoft Edge WebView2 Runtime to show its window.\nIt is free from Microsoft and part of Windows 11. Install it, then open this window again.", getLocalBounds().reduced (40), juce::Justification::centred, 4);
    }

private:
    juce::WebBrowserComponent::Options options()
    {
        return juce::WebBrowserComponent::Options()
             .withNativeIntegrationEnabled().withUserScript (bridge).withKeepPageLoadedWhenBrowserIsHidden()
             .withEventListener ("cw", [this] (juce::var v) { heard = true; if (auto* a = v.getArray()) proc.fromPage (*a); })
             .withResourceProvider ([] (const juce::String& path) -> std::optional<juce::WebBrowserComponent::Resource>
             {
                 if (path != "/" && path != "/index.html") return {};
                 juce::WebBrowserComponent::Resource r; r.mimeType = "text/html; charset=utf-8";
                 const auto* b = reinterpret_cast<const std::byte*> (BinaryData::ChordWorks_html); r.data.assign (b, b + BinaryData::ChordWorks_htmlSize); return r;
             })
           #if JUCE_WINDOWS
             // (without a folder of its own the web view wants to write next to the host program, where it may not. One folder a host, as on the Mac)
             .withBackend (juce::WebBrowserComponent::Options::Backend::webview2)
             .withWinWebView2Options (juce::WebBrowserComponent::Options::WinWebView2()
                 .withUserDataFolder (juce::File::getSpecialLocation (juce::File::windowsLocalAppData).getChildFile ("ChordWorks/WebView2").getChildFile (juce::File::getSpecialLocation (juce::File::hostApplicationPath).getFileNameWithoutExtension()))
                 .withStatusBarDisabled().withBuiltInErrorPageDisabled().withBackgroundColour (juce::Colour (0xff16171a)))
           #endif
             ;
    }
    void timerCallback() override
    {
       #if JUCE_WINDOWS
        // the web view is there but its page never speaks: say so instead of an empty window (and take it back if it was only slow)
        if (! noPage && silent == heard) { if (heard || juce::Time::getMillisecondCounter() - opened > 20000) { silent = ! heard; web.setVisible (heard); repaint(); } }
       #endif
        keyboard(); auto& s = proc.seq; const double b = s.bpm; const bool host = s.hostRuns(), arm = s.armed; const int m = s.mark;
        if (std::abs (b - tempo) > 0.001) proc.say ({ "tempo", tempo = b });
        if (host != wasHost || arm != wasArmed) { if (wasArmed && ! arm) proc.say ({ "seqpos", -1 }); wasHost = host; wasArmed = arm; proc.syncState(); }
        if (m != wasMark) proc.say ({ "seqpos", wasMark = m });
        if (s.running) { const double at = std::floor (s.pos * 4) / 4; if (at != step) proc.say ({ "spos", step = at }); } else step = -1;
    }
    // what was played, in the words of max.js
    void keyboard()
    {
        static const char* kinds[] = { "slot", "latched", "unlatched", "mod", "thru", "ignored", "learned", "answer" }; static const char* names[] = { "inv", "oct", "sev", "nine", "flip" };
        Sequencer::News n; for (int i = 0; i < 200 && proc.seq.read (n); ++i) switch (n.what)
        {
            case Sequencer::noteIn: if (n.c == Sequencer::mod) proc.say ({ "notein", n.a, n.b, kinds[n.c], names[n.d] }); else proc.say ({ "notein", n.a, n.b, kinds[n.c], n.d }); break;
            case Sequencer::trig: proc.say ({ "trig", n.a, n.b }); break;
            case Sequencer::liveIn: proc.say ({ "livein", n.a, n.b }); break;
            case Sequencer::earNote: proc.say ({ "earnote", n.a, n.b }); break;
            case Sequencer::learned: proc.say ({ "learned", n.a }); break;
            case Sequencer::drumNote: proc.say ({ "drumnote", n.a == 2 ? "k" : "s", n.b }); break;
            case Sequencer::mods: { juce::Array<juce::var> a { "mods" }; for (int k = 0; k < 5; ++k) if (n.a >> k & 1) a.add (names[k]); if (a.size() == 1) a.add ("none"); if (proc.toPage) proc.toPage (a); break; }
        }
    }
    Processor& proc; juce::WebBrowserComponent web;
    double tempo = 0, step = -1; bool wasHost = false, wasArmed = false, noPage = false, silent = false, heard = false; const juce::uint32 opened = juce::Time::getMillisecondCounter(); int wasMark = -1;
};

juce::AudioProcessorEditor* Processor::createEditor() { return new Editor (*this); }
juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new Processor(); }
