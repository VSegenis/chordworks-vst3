// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
// Opens the finished VST3 as a host does, plays a pretend project and checks the notes that come out. Usage: ChordWorksHostTest <plugin.vst3> <picture.png>
#include <juce_audio_utils/juce_audio_utils.h>
#include "Page.h"
#include "Loops.h"
#include <iostream>
#include <map>
#include <set>

static int good = 0, bad = 0;
static void ok (bool c, const juce::String& what) { if (c) ++good; else { ++bad; std::cout << "FAIL " << what << std::endl; } }

struct Head : juce::AudioPlayHead
{
    double beat = 0, bpm = 120; bool plays = false;
    juce::Optional<PositionInfo> getPosition() const override { PositionInfo p; p.setBpm (bpm); p.setPpqPosition (beat); p.setIsPlaying (plays); p.setTimeSignature (TimeSignature { 4, 4 }); p.setTimeInSamples ((juce::int64) (beat * 60 / bpm * 48000)); return p; }
};
// (as in Plugin.cpp)
static juce::File midiFolder()
{
   #if JUCE_MAC
    return juce::File::getSpecialLocation (juce::File::userHomeDirectory).getChildFile ("Library/Caches/ChordWorks MIDI");
   #else
    return juce::File::getSpecialLocation (juce::File::tempDirectory).getChildFile ("ChordWorks MIDI");
   #endif
}
struct Hit { double beat; int p, v, ch; };

struct Test : juce::JUCEApplication
{
    const juce::String getApplicationName() override { return "ChordWorksHostTest"; }
    const juce::String getApplicationVersion() override { return "1"; }
    void initialise (const juce::String&) override { pageStart(); juce::MessageManager::callAsync ([this] { run(); std::cout << good << " passed, " << bad << " failed" << std::endl; setApplicationReturnValue (bad ? 1 : 0); quit(); }); }
    void shutdown() override {}

    juce::VST3PluginFormat format; Head head; const int N = 2048;
    std::unique_ptr<juce::AudioPluginInstance> load()
    {
        juce::OwnedArray<juce::PluginDescription> d; format.findAllTypesForFile (d, getCommandLineParameterArray()[0]); if (d.isEmpty()) return nullptr;
        juce::String e; auto p = format.createInstanceFromDescription (*d[0], 48000, N, e); if (p) { p->setPlayHead (&head); p->prepareToPlay (48000, N); } else std::cout << e << std::endl; return p;
    }
    // plays from the song position on; returns the notes with the beat they came at
    std::vector<Hit> go (juce::AudioPluginInstance& p, double from, double beats, std::vector<juce::MidiMessage> in = {}, bool plays = true, int block = 512, int inAt = 0)
    {
        std::vector<Hit> h; head.beat = from; head.plays = plays; const double step = head.bpm / 60 / 48000; double done = 0;
        while (done < beats - 1e-6)
        {
            juce::AudioBuffer<float> b (juce::jmax (2, p.getTotalNumOutputChannels()), block); b.clear(); juce::MidiBuffer m; for (auto& x : in) m.addEvent (x, inAt); in.clear();
            p.processBlock (b, m); for (const auto e : m) { auto x = e.getMessage(); if (x.isNoteOnOrOff()) h.push_back ({ from + done + e.samplePosition * step, x.getNoteNumber(), x.isNoteOn() ? x.getVelocity() : 0, x.getChannel() }); }
            done += block * step; if (plays) head.beat = from + done;
        }
        return h;
    }
    static int hanging (const std::vector<Hit>& h) { std::map<int, int> n; for (auto& x : h) { auto& c = n[x.p + 128 * x.ch]; if (x.v) c = 1; else c = 0; } int s = 0; for (auto& x : n) s += x.second; return s; }
    static int twice (const std::vector<Hit>& h) { std::map<int, int> n; int s = 0; for (auto& x : h) { auto& c = n[x.p + 128 * x.ch]; if (x.v && c) ++s; c = x.v ? 1 : 0; } return s; }     // a note-on for a note that sounds
    static juce::String list (const std::vector<Hit>& h, double base = 0) { juce::String s; for (auto& x : h) if (x.v) s << juce::String (x.beat - base, 2) << ":" << x.p << " "; return s; }

    juce::String js (Page* w, const juce::String& code) { return pageJs (w, code); }
    struct Window : juce::DocumentWindow { Window (juce::AudioProcessorEditor* e) : DocumentWindow ("ChordWorks test", juce::Colours::black, 0) { setUsingNativeTitleBar (true); setContentOwned (e, true); setTopLeftPosition (60, 60); setVisible (true); } void closeButtonPressed() override {} };
    Page* web (Window& w) { Page* v = nullptr; for (int i = 0; i < 200; ++i) { spin (25); if (v == nullptr) v = findPage (w); if (v != nullptr && js (v, "typeof S !== 'undefined' && typeof stateKnown !== 'undefined' && stateKnown ? 1 : 0") == "1") return v; } return nullptr; }

    void picture (Page* v, const juce::String& name) { pagePicture (v, juce::File (getCommandLineParameterArray()[1]).getSiblingFile (name)); }
    void run()
    {
        { Loops l; l.run (4000); std::cout << "cycles: " << l.runs << " projects" << std::endl; ok (l.missing + l.extra + l.cut + l.hang + l.blip + l.more == 0, "a project cycle loses no note: missing " + juce::String (l.missing) + ", extra " + juce::String (l.extra) + ", cut " + juce::String (l.cut) + ", hanging " + juce::String (l.hang) + ", of a moment " + juce::String (l.blip) + ", by hand " + juce::String (l.more) + ": " + l.why); }
        auto p = load(); ok (p != nullptr, "the plugin loads"); if (! p) return;
        ok (p->producesMidi() && p->acceptsMidi(), "takes and gives MIDI");
        ok (go (*p, 0, 4).empty(), "an empty plugin plays nothing"); spin (500);
        juce::MemoryBlock saved; juce::String song, first;
        {
            Window w (p->createEditorIfNeeded()); auto* v = web (w); ok (v != nullptr, "the page opens and gets its answer"); if (! v) return;
            ok (js (v, "MAX ? 1 : 0") == "1", "the page sees its host");
            {   // (smaller on a small screen, never larger than it)
                juce::Rectangle<int> room; for (auto& d : juce::Desktop::getInstance().getDisplays().displays) if (d.userArea.getWidth() * d.userArea.getHeight() > room.getWidth() * room.getHeight()) room = d.userArea;
                const auto want = juce::String (juce::jlimit (700, 1200, room.getWidth() - 40)) + "x" + juce::String (juce::jlimit (450, 780, room.getHeight() - 90)), is = js (v, "innerWidth+'x'+innerHeight");
                std::cout << "screen " << room.toString() << std::endl; ok (is == want, "the window opens at its size: " + is + ", expected " + want); } ok (js (v, "ROLE()") == "editor", "it shows the editor");
            // four chords, one bar each, plain held chords
            auto r = js (v, "S.prog=[[0,'maj'],[7,'maj'],[9,'m'],[5,'maj']].map(([r,t])=>({ch:{root:r,t},beats:4})); S.root=0; S.scale='major'; S.sync=true; S.loop=true; changed(); startPlay(); S.prog.length+' '+status.text");
            std::cout << "page: " << r << std::endl; spin (900);
            song = js (v, "JSON.stringify(S.prog.map(x=>[x.ch.root,x.ch.t]))"); std::cout << "chords: " << song << std::endl;
            ok (js (v, "status.text").contains ("press Play"), "it waits for the project: " + js (v, "status.text"));
            ok (go (*p, 0, 2, {}, false).empty(), "nothing plays while the project stands still");
            auto a = go (*p, 0, 16); first = list (a); std::cout << "notes: " << first << std::endl;
            std::set<int> bars; for (auto& x : a) if (x.v) { bars.insert ((int) std::round (x.beat / 4)); ok (std::abs (x.beat / 4 - std::round (x.beat / 4)) < 0.001, "on the bar: " + juce::String (x.beat, 4)); }
            ok (bars == std::set<int> { 0, 1, 2, 3 }, "a chord on every bar"); 
            auto stop = go (*p, 16, 0.1, {}, false); a.insert (a.end(), stop.begin(), stop.end()); ok (hanging (a) == 0, "Stop ends every note");
            // from the middle of a chord, a loop in the project, another block size and tempo
            auto mid = go (*p, 6, 1); ok (! mid.empty() && mid[0].beat < 6.01, "starting inside a chord sounds it at once");
            auto jump = go (*p, 8, 4); mid.insert (mid.end(), jump.begin(), jump.end()); auto e2 = go (*p, 12, 0.1, {}, false); mid.insert (mid.end(), e2.begin(), e2.end()); ok (hanging (mid) == 0, "a jump leaves no note behind");
            // the host begins 0.1 s early, before bar 1 and before bar 3
            for (double at : { 0.0, 8.0 }) { auto pre = go (*p, at - 0.2, 4.1, {}, true, 256); std::vector<Hit> on; for (auto& x : pre) if (x.v) on.push_back (x); ok (on.size() == 3 && std::abs ((on[0].beat - at) - (js (v, "JSON.stringify(playEvents(playEventsNow()).filter(e=>e[0]>=" + juce::String (at - 0.1) + "&&e[0]<" + juce::String (at + 1) + ").map(e=>e[0]-" + juce::String (at) + ").sort((x,y)=>x-y)[0])")).getDoubleValue()) < 1e-4 && on[0].p == (at > 0 ? 57 : 60), "an early start plays nothing before the bar: " + list (pre) + juce::String (on.empty() ? 0.0 : (on[0].beat - at) * 24000, 3) + " samples off, " + juce::String ((int) on.size())); auto z = go (*p, at + 4, 0.1, {}, false); pre.insert (pre.end(), z.begin(), z.end()); ok (hanging (pre) == 0, "and all ends"); }
            head.bpm = 97.3; auto b = go (*p, 0, 16, {}, true, 64); ok (list (b) == first, "the same notes at another tempo and block size"); go (*p, 16, 0.1, {}, false); head.bpm = 120;
            auto far = go (*p, 160, 16); ok (list (far, 160) == first, "the same 40 bars later"); go (*p, 176, 0.1, {}, false);
            // switched off in the middle of a chord and on again
            { auto off = go (*p, 0, 1); p->reset(); auto z = go (*p, 1, 0.1, {}, false); off.insert (off.end(), z.begin(), z.end()); ok (hanging (off) == 0, "switched off by the host: no note stays"); }
            // a busy rhythm, changed while it plays; the loop may be shorter than a block of the project
            js (v, "S.R.pattern='funk'; changed(); 1"); spin (700); auto f = go (*p, 0, 16); std::cout << "funk notes: " << f.size() << std::endl; ok (list (f) != first && f.size() > first.length() / 8, "another rhythm plays other notes");
            { std::vector<Hit> all; for (int i = 0; i < 8; ++i) { js (v, i % 2 ? "S.R.pattern='sustain'; changed(); 1" : "S.R.pattern='funk'; changed(); 1"); auto q = go (*p, i * 1.7, 1.7); all.insert (all.end(), q.begin(), q.end()); spin (60); } auto z = go (*p, 13.6, 0.1, {}, false); all.insert (all.end(), z.begin(), z.end()); ok (hanging (all) == 0, "changes while playing leave no note behind"); }
            js (v, "S.R.pattern='funk'; changed(); 1"); spin (700); { auto a1 = go (*p, 0, 16, {}, true, 32), a2 = go (*p, 0, 16, {}, true, 2048); std::erase_if (a2, [] (auto& x) { return x.beat >= 16 - 1e-6; }); { double far = 0; int n = 0; std::vector<Hit> o1, o2; for (auto& x : a1) if (x.v) o1.push_back (x); for (auto& x : a2) if (x.v) o2.push_back (x); n = (int) o1.size() - (int) o2.size(); auto by = [] (auto& x, auto& y) { return x.p != y.p ? x.p < y.p : x.beat < y.beat; }; std::sort (o1.begin(), o1.end(), by); std::sort (o2.begin(), o2.end(), by); for (size_t i = 0; i < juce::jmin (o1.size(), o2.size()); ++i) far = juce::jmax (far, std::abs (o1[i].beat - o2[i].beat) + (o1[i].p != o2[i].p ? 100 : 0)); std::cout << "blocks of 32 and 2048: " << n << " notes more, at most " << far * 24000 << " samples apart" << std::endl; ok (n == 0 && far * 24000 < 1.5, "the block size does not move a note"); } go (*p, 16, 0.1, {}, false); }
            // on its own clock (Sync off), once and not looped
            js (v, "stopPlay(); S.sync=false; S.loop=false; changed(); max.outlet('sync',0); 1"); spin (500); js (v, "S.R.pattern='sustain'; changed(); startPlay(); 1"); spin (200);
            { auto o = go (*p, 0, 20, {}, false); ok (o.size() == 24 && hanging (o) == 0, "without the project's Play it runs once and ends: " + juce::String ((int) o.size())); spin (300); ok (js (v, "isPlaying ? 1 : 0") == "0", "and the page knows it ended"); }
            // a melody and a bass on parts of their own: their own MIDI channels
            js (v, "S.sync=true; S.loop=true; max.outlet('sync',1); max.outlet('evload',4,1,0,3, 0,1,60,90, 0,1,164,90, 0,1,332,90); max.outlet('evplay',1); 1"); spin (300);
            { auto o = go (*p, 0, 2); std::set<int> ch; for (auto& x : o) if (x.v) ch.insert (x.ch * 1000 + x.p); ok (ch == std::set<int> { 1060, 2036, 3076 }, "each part on its channel"); go (*p, 2, 0.1, {}, false); }
            // the pitch wheel of a lead: on the melody's channel at its time, once round the loop too; back in the middle on Stop, a jump and a change
            {
                struct W { double t; int ch, v; }; auto wheels = [&] (double from, double beats, bool plays, int block) { std::vector<W> l; head.beat = from; head.plays = plays; const double step = head.bpm / 60 / 48000; double done = 0;
                    while (done < beats - 1e-6) { juce::AudioBuffer<float> b (juce::jmax (2, p->getTotalNumOutputChannels()), block); b.clear(); juce::MidiBuffer m; p->processBlock (b, m); for (const auto e : m) if (e.getMessage().isPitchWheel()) l.push_back ({ from + done + e.samplePosition * step, e.getMessage().getChannel(), e.getMessage().getPitchWheelValue() }); done += block * step; if (plays) head.beat = from + done; } return l; };
                const juce::String load = "stopPlay(); max.outlet('evload',4,1,0,2, 0,1,316,90, 2,1,318,90, 4, 0.5,2,9000, 0.75,2,16383, 1.25,2,8192, 3.5,2,10000); max.outlet('evplay',1); 1"; js (v, load); spin (300);
                for (int block : { 64, 2048 }) { auto w = wheels (0, 8, true, block); std::erase_if (w, [] (auto& x) { return x.t > 7.9; }); const std::vector<W> want { { 0.5, 3, 9000 }, { 0.75, 3, 16383 }, { 1.25, 3, 8192 }, { 3.5, 3, 10000 }, { 4.5, 3, 9000 }, { 4.75, 3, 16383 }, { 5.25, 3, 8192 }, { 7.5, 3, 10000 } }; int wrong = std::abs ((int) w.size() - (int) want.size()); for (size_t i = 0; i < juce::jmin (w.size(), want.size()); ++i) if (std::abs (w[i].t - want[i].t) > 0.001 || w[i].ch != want[i].ch || w[i].v != want[i].v) ++wrong;
                    ok (wrong == 0, "the wheel at its time, block " + juce::String (block) + ": " + juce::String (wrong) + " wrong, " + juce::String ((int) w.size()) + " came"); auto z = wheels (8, 0.1, false, 512); ok (z.size() == 1 && z[0].v == 8192 && z[0].ch == 3, "Stop: back in the middle"); ok (wheels (8, 0.1, false, 512).empty(), "and nothing after that"); }
                { auto w = wheels (1, 0.1, true, 512); ok (! w.empty() && w[0].v == 16383, "starting inside a bend: it is bent"); auto j = wheels (2, 0.1, true, 512); ok (j.size() == 1 && j[0].v == 8192, "a jump out of it: the middle"); }
                { wheels (0.8, 0.1, true, 512); js (v, "max.outlet('evload',4,1,0,1, 0,2,316,90); 1"); spin (200); auto w = wheels (0.9, 0.1, true, 512); ok (w.size() == 1 && w[0].v == 8192, "the bend is gone while it plays: the middle"); wheels (1, 0.1, false, 512); }
                // what the page itself sends for a lead
                js (v, "window.keepL=JSON.stringify(S); S.gtr={plug:'odin3',tuning:'std',str:'auto',maps:{}}; S.M.mode='melody'; S.M.playMel=true; S.R.lead={on:true,style:'lg:blues',role:'all',seed:3,tech:'some'}; startPlay(); 1"); spin (900);
                const int n = js (v, "playEventsNow().lead.wheel.length").getIntValue(); auto w = wheels (0, 16, true, 512); auto z = wheels (16, 0.1, false, 512); std::cout << "a lead: " << w.size() << " wheel messages of " << n << std::endl;
                ok (n > 50 && (int) w.size() >= n - 20 && (int) w.size() <= n, "a lead's bends and vibrato come out"); ok (std::all_of (w.begin(), w.end(), [] (auto& x) { return x.ch == 6; }), "on the lead's channel only"); ok ((w.empty() || w.back().v == 8192) && z.empty(), "and end in the middle");
                js (v, "stopPlay(); S=JSON.parse(window.keepL); changed(); 1"); spin (400); go (*p, 0, 0.1, {}, false);
            }
            // a whole arrangement: each part on its channel, every note the page means and no other
            js (v, "window.keepS=JSON.stringify(S); 1");
            for (auto what : { "S.gtr={plug:'odin3',str:'single'}; S.R.guitar=Object.assign({},RH.GUITAR_DEFAULTS,{on:true,style:'rock8',harm:'3'}); S.bs={plug:'ezbass'}; S.R.bass='gen'; S.M.touched=true; S.M.playMel=true; S.M.playChords=true; S.R.lead={on:true,style:'lg:shred',role:'all',seed:4,tech:'some'}; S.R.lead2={on:true,style:'lg:shred',role:'harm',seed:4,tech:'some'}",
                               "S.gtr={plug:'odinari',str:'single'}; S.R.guitar=Object.assign({},RH.GUITAR_DEFAULTS,{on:true,style:'funkline'}); S.R.swing=0.3; S.M.mode='arp'", "S.R.guitar.on=false; delete S.bs; S.R.lead.play=false" })
            {
                js (v, juce::String ("stopPlay(); ") + what + "; changed(); startPlay(); 1"); spin (900);
                auto want = juce::JSON::parse (js (v, "(()=>{const ev=playEventsNow(); return JSON.stringify(playEvents(ev).map(e=>[+e[0].toFixed(4),encP(e[2],e[4]),e[3]]))})()"));
                std::vector<Hit> w; if (auto* l = want.getArray()) for (auto& e : *l) { const int q = e[1], b = q >> 7; w.push_back ({ (double) e[0], q & 127, juce::jmax (1, (int) e[2]), b == 0 ? 1 : b == 1 ? 2 : b == 2 ? 3 : b == 17 ? 4 : b == 33 ? 5 : b == 41 ? 6 : b == 49 ? 7 : 99 }); }
                auto got = go (*p, 0, 16); auto end = go (*p, 16, 0.1, {}, false); auto both = got; both.insert (both.end(), end.begin(), end.end()); std::erase_if (got, [] (auto& x) { return ! x.v; });
                auto by = [] (auto& x, auto& y) { return std::tuple (x.ch, x.p, x.beat) < std::tuple (y.ch, y.p, y.beat); }; std::sort (w.begin(), w.end(), by); std::sort (got.begin(), got.end(), by);
                double far = 0; int wrong = std::abs ((int) w.size() - (int) got.size()); std::map<int, int> n;
                for (size_t i = 0; i < juce::jmin (w.size(), got.size()); ++i) { ++n[got[i].ch]; if (w[i].ch != got[i].ch || w[i].p != got[i].p || w[i].v != got[i].v) ++wrong; else far = juce::jmax (far, std::abs (w[i].beat - got[i].beat)); }
                std::cout << "parts:"; for (auto& [c, k] : n) std::cout << " channel " << c << ": " << k; std::cout << ", furthest " << far * 24000 << " samples" << std::endl;
                ok (! w.empty() && wrong == 0, "the notes the page means: " + juce::String (wrong) + " wrong of " + juce::String ((int) w.size())); ok (far * 24000 <= 1.5, "at their time"); ok (hanging (both) == 0, "and all end");
                if (juce::String (what).contains ("rock8")) ok (n.size() == 7, "seven parts on seven channels");
            }
            // a held key: the guitar's velocities stay within what Odin reads as the open sound
            js (v, "S.gtr={plug:'odin3',str:'single'}; S.R.guitar.on=true; S.keysPlay='chord'; S.trig.mode='prog'; S.trig.base=36; changed(); sendPads(true); 1"); spin (700);
            { auto h = go (*p, 0, 0.5, { juce::MidiMessage::noteOn (1, 36, (juce::uint8) 127) }, false); auto h2 = go (*p, 0, 0.1, { juce::MidiMessage::noteOff (1, 36) }, false); const int top = js (v, "GP().open[1]").getIntValue(); int g = 0, high = 0; for (auto& x : h) if (x.v && x.ch == 4) { ++g; high = juce::jmax (high, x.v); } std::cout << "held key, guitar: " << g << " notes, loudest " << high << " of " << top << std::endl; ok (g > 0 && top > 0 && high <= top, "a hard press does not change the articulation"); h.insert (h.end(), h2.begin(), h2.end()); ok (hanging (h) == 0, "and ends"); }
            // ---- playing from the keyboard
            js (v, "stopPlay(); S=JSON.parse(window.keepS); S.gtr={plug:'general',tuning:'std',str:'auto',maps:{}}; S.R.human=0; S.M.playMel=false; S.trig.mode='prog'; S.trig.base=36; S.trig.thru=true; S.keysPlay='rhythm'; S.R.pattern='funk'; { const o=max.outlet; max.outlet=(...a)=>{ if(a[0]==='padmap') window.pm=a.slice(1); o(...a); }; } changed(); sendPads(true); 1"); spin (500);
            auto on = [] (int k, int v) { return juce::MidiMessage::noteOn (1, k, (juce::uint8) v); }; auto offKey = [] (int k) { return juce::MidiMessage::noteOff (1, k); };
            auto starts = [] (std::vector<Hit> h, double base) { std::erase_if (h, [] (auto& x) { return ! x.v; }); std::vector<std::tuple<long, int, int>> l; for (auto& x : h) l.push_back ({ std::lround ((x.beat - base) * 24000), x.p, x.v }); std::sort (l.begin(), l.end()); return l; };
            // what the page sent for key k, over some passes of its loop, from beat 0 to end
            auto wanted = [&] (int k, double from, double end, int press)
            {
                auto a = juce::JSON::parse (js (v, "JSON.stringify((()=>{const a=pm;let i=9+2*a[8];const re=a[i++],la=a[i++];for(let k=0;k<a[3];k++){const key=a[i++];i+=1+a[i];if(la){i+=1+a[i];i+=1+a[i];}const n=a[4]?a[i++]:0,ev=[];for(let e=0;e<n;e++){ev.push(a.slice(i,i+4));i+=4;}if(k===" + juce::String (k) + ")return [a[5],ev];}return [4,[]];})())"));
                std::vector<std::tuple<long, int, int>> l; const double len = a[0]; if (auto* ev = a[1].getArray()) for (auto& e : *ev) for (double t = (double) e[0]; t < end; t += len) if (t >= from - 1e-6) l.push_back ({ std::lround (t * 24000), (int) e[2] & 127, juce::jlimit (1, 127, juce::roundToInt ((int) e[3] * press / 100.0)) });
                std::sort (l.begin(), l.end()); return l;
            };
            auto near = [] (const auto& a, const auto& b) { if (a.size() != b.size() || a.empty()) return false; std::vector<bool> used (b.size()); for (auto& [t, p, w] : a) { bool found = false; for (size_t i = 0; i < b.size() && ! found; ++i) if (! used[i] && std::abs (std::get<0> (b[i]) - t) <= 2 && std::get<1> (b[i]) == p && std::get<2> (b[i]) == w) used[i] = found = true; if (! found) return false; } return true; };
            {   // the project stands still: the rhythm starts with the key
                auto h = go (*p, 0, 9.5, { on (38, 80) }, false, 480); auto w = wanted (1, 0, 9.5, 80); ok (near (starts (h, 0), w), "a held rhythm, twice round, from the moment the key goes down: " + juce::String ((int) starts (h, 0).size()) + " of " + juce::String ((int) w.size()));
                auto z = go (*p, 0, 0.5, { offKey (38) }, false); ok (starts (z, 0).empty(), "it stops with the key"); h.insert (h.end(), z.begin(), z.end()); ok (hanging (h) == 0, "and nothing hangs");
                // two keys together, one let go
                auto a = go (*p, 0, 3, { on (36, 100) }, false); auto b2 = go (*p, 0, 3, { on (40, 100) }, false); auto c = go (*p, 0, 3, { offKey (36) }, false); auto d = go (*p, 0, 0.5, { offKey (40) }, false); ok (starts (c, 0).size() > 0 && starts (b2, 0).size() > starts (c, 0).size(), "two held keys, then one"); for (auto* x : { &b2, &c, &d }) a.insert (a.end(), x->begin(), x->end()); ok (hanging (a) == 0, "both end");
                // in the song: on its beats, whenever the key goes down
                spin (100); auto s0 = go (*p, 4, 1.3, {}, true, 480); auto s1 = go (*p, 5.3, 6.7, { on (38, 100) }, true, 480); std::erase_if (s1, [] (auto& x) { return x.beat < 5.3 + 1e-3; }); auto sw = wanted (1, 1.3 + 1e-3, 8, 100); for (auto& x : sw) std::get<0> (x) += 4 * 24000; std::sort (sw.begin(), sw.end()); ok (near (starts (s1, 0), sw), "on the song's beats while it plays: " + juce::String ((int) starts (s1, 0).size()) + " of " + juce::String ((int) sw.size()));
                auto s2 = go (*p, 12, 1, {}, false, 480); auto s3 = go (*p, 12, 0.5, { offKey (38) }, false); ok (starts (s2, 0).size() > 0, "it goes on when the project stops"); ok (near (starts (s2, 12), wanted (1, 0, 1, 100)), "from its top, with the first block: " + juce::String ((int) starts (s2, 12).size()) + " of " + juce::String ((int) wanted (1, 0, 1, 100).size())); for (auto* x : { &s1, &s2, &s3 }) s0.insert (s0.end(), x->begin(), x->end()); ok (hanging (s0) == 0, "and ends");
            }
            {   // arp under a key; the pads change while it is held
                js (v, "S.keysPlay='arp'; changed(); sendPads(true); 1"); spin (300); auto h = go (*p, 0, 3.9, { on (36, 100) }, false); { auto x = starts (h, 0), y = wanted (0, 0, 3.9, 100); juce::String t; for (size_t i = 0; i < juce::jmax (x.size(), y.size()); ++i) { auto f = [] (auto& l, size_t k) { return k < l.size() ? juce::String (std::get<0> (l[k])) + ":" + juce::String (std::get<1> (l[k])) + "/" + juce::String (std::get<2> (l[k])) : juce::String ("-"); }; if (f (x, i) != f (y, i)) t << f (x, i) << " not " << f (y, i) << "  "; } ok (near (x, y), "an arp under a key " + t); }
                js (v, "S.M.arp.rate='1/8'; changed(); sendPads(true); 1"); spin (300); auto h2 = go (*p, 0, 4, {}, false), h3 = go (*p, 0, 0.2, { offKey (36) }, false); h.insert (h.end(), h2.begin(), h2.end()); h.insert (h.end(), h3.begin(), h3.end()); ok (! starts (h2, 0).empty() && hanging (h) == 0, "changed while it is held");
            }
            {   // latch, layers, modifiers
                js (v, "S.keysPlay='chord'; S.perf.latch=true; S.perf.layers=true; changed(); sendPads(true); 1"); spin (300);
                auto a = go (*p, 0, 0.2, { on (36, 90) }, false), b2 = go (*p, 0, 0.2, { offKey (36) }, false); ok (a.size() > 2 && b2.empty(), "latch: the chord stays"); auto shown = [&] { return js (v, "trigOn.has(0)?1:0") == "1" && js (v, "lastIn.kind") == "latched"; }; for (int i = 0; i < 30 && ! shown(); ++i) spin (100);   // (a slow computer needs a moment)
                ok (shown(), "and the page shows it");
                auto c = go (*p, 0, 0.2, { on (38, 90), offKey (38) }, false); int offs = 0; for (auto& x : c) offs += ! x.v; ok (offs >= 3 && starts (c, 0).size() >= 3, "the next key replaces it"); auto d = go (*p, 0, 0.2, { on (38, 90), offKey (38) }, false); ok (starts (d, 0).empty(), "the same key again stops it"); for (auto* x : { &b2, &c, &d }) a.insert (a.end(), x->begin(), x->end()); ok (hanging (a) == 0, "nothing hangs");
                js (v, "S.perf.latch=false; changed(); sendPads(true); 1"); spin (300);
                auto soft = go (*p, 0, 0.1, { on (36, 30) }, false), e1 = go (*p, 0, 0.1, { offKey (36) }, false), hard = go (*p, 0, 0.1, { on (36, 120) }, false), e2 = go (*p, 0, 0.1, { offKey (36) }, false); ok (starts (hard, 0).size() == starts (a, 0).size() / 2 + 1 || starts (hard, 0).size() > starts (soft, 0).size(), "a hard press plays the fuller chord: " + juce::String ((int) starts (soft, 0).size()) + " and " + juce::String ((int) starts (hard, 0).size()));
                js (v, "S.perf.layers=false; S.perf.mods=true; changed(); sendPads(true); 1"); spin (300); const int black = js (v, "pm[9]").getIntValue(); auto m0 = go (*p, 0, 0.1, { on (36, 90) }, false), m1 = go (*p, 0, 0.1, { on (black, 90) }, false); spin (300); auto m2 = go (*p, 0, 0.1, {}, false); ok (starts (m1, 0).empty() && ! starts (m2, 0).empty() && js (v, "liveMods.size") == "1", "a modifier voices the held chord anew: key " + juce::String (black));
                auto m3 = go (*p, 0, 0.1, { offKey (black) }, false); spin (300); auto m4 = go (*p, 0, 0.1, {}, false); auto m5 = go (*p, 0, 0.1, { offKey (36) }, false); ok (starts (m4, 0).size() == starts (m0, 0).size(), "and back"); for (auto* x : { &m1, &m2, &m3, &m4, &m5 }) m0.insert (m0.end(), x->begin(), x->end()); ok (hanging (m0) == 0, "nothing hangs"); js (v, "S.perf.mods=false; changed(); sendPads(true); 1"); spin (200);
            }
            {   // Learn, other keys, Panic, ear training
                js (v, "document.querySelector('[data-act=\"learn\"]').click(); 1"); spin (100); auto l = go (*p, 0, 0.1, { on (50, 90), offKey (50) }, false); spin (300); ok (l.empty() && js (v, "S.trig.base") == "50", "Learn: that key is the first one now: " + js (v, "S.trig.base")); js (v, "S.trig.base=36; changed(); sendPads(true); 1"); spin (200);
                auto t = go (*p, 0, 0.1, { on (90, 77) }, false), t2 = go (*p, 0, 0.1, { offKey (90) }, false); ok (t.size() == 1 && t[0].p == 90 && t[0].v == 77 && t2.size() == 1, "other keys go through"); js (v, "S.trig.thru=false; changed(); sendPads(true); 1"); spin (200); ok (go (*p, 0, 0.1, { on (90, 77), offKey (90) }, false).empty(), "or not, with Thru off"); js (v, "S.trig.thru=true; changed(); sendPads(true); 1"); spin (200);
                auto q = go (*p, 0, 0.1, { on (36, 90) }, false); js (v, "max.outlet('panic'); 1"); spin (100); auto q2 = go (*p, 0, 0.1, {}, false); q.insert (q.end(), q2.begin(), q2.end()); ok (hanging (q) == 0, "Panic ends a held chord"); go (*p, 0, 0.1, { offKey (36) }, false);
                js (v, "window.heard=[]; { const f=earNoteIn; earNoteIn=(p,v)=>{heard.push([p,v]);}; } max.outlet('earin',1); 1"); spin (100); auto r = go (*p, 0, 0.1, { on (36, 90) }, false), r2 = go (*p, 0, 0.1, { offKey (36) }, false); spin (150); ok (r.size() == 1 && r[0].p == 36 && r2.size() == 1 && js (v, "JSON.stringify(heard)") == "[[36,90],[36,0]]", "ear training hears the key itself: " + js (v, "JSON.stringify(heard)")); js (v, "max.outlet('earin',0); 1"); spin (100);
                // a sequence and a held chord share a note: letting the key go does not cut it, and all ends with Stop
                js (v, "S.R.pattern='sustain'; changed(); startPlay(); 1"); spin (700); auto x0 = go (*p, 0, 1); auto x1 = go (*p, 1, 1, { on (36, 90) }), x2 = go (*p, 2, 1, { offKey (36) }); ok (hanging (x0) > 0 && [&] { auto y = x0; y.insert (y.end(), x1.begin(), x1.end()); y.insert (y.end(), x2.begin(), x2.end()); return hanging (y) >= 3; }(), "the song's chord goes on under a key that is let go"); auto x3 = go (*p, 3, 0.1, {}, false); for (auto* x : { &x1, &x2, &x3 }) x0.insert (x0.end(), x->begin(), x->end()); ok (hanging (x0) == 0, "and ends with the song");
            }
            {   // the song and a key play the same note inside one block, the key after the song: in the order of their time
                auto cat = [] (std::vector<Hit>& a, const std::vector<Hit>& b) { a.insert (a.end(), b.begin(), b.end()); };
                double at = 15.5; auto all = go (*p, at, 0.46, {}, true, 480); at += 0.46;
                cat (all, go (*p, at, 0.08, { on (36, 90) }, true, 2048, 1500)); at += 2048 / 24000.0; ok (twice (all) == 0 && hanging (all) >= 3, "a key just after the song's chord: no note-on twice: " + juce::String (twice (all)));
                cat (all, go (*p, at, 3.9, { offKey (36), on (38, 90) }, true, 480)); at += 3.9;
                cat (all, go (*p, at, 0.08, { offKey (38) }, true, 2048, 1500)); at += 2048 / 24000.0; ok (twice (all) == 0, "a key let go just after the song's chord: no note-on twice: " + juce::String (twice (all))); ok (hanging (all) >= 3, "and the song's chord sounds on: " + juce::String (hanging (all)));
                // a call with no samples in it changes nothing
                { juce::AudioBuffer<float> b (juce::jmax (2, p->getTotalNumOutputChannels()), 0); juce::MidiBuffer m; head.beat = at; head.plays = true; p->processBlock (b, m); ok (m.isEmpty(), "an empty block says nothing"); }
                auto more = go (*p, at, 1); ok (starts (more, 0).empty(), "and the chord is not struck again after it: " + list (more)); cat (all, more); cat (all, go (*p, at + 1, 0.1, {}, false)); ok (hanging (all) == 0, "all ends with the song");
                js (v, "stopPlay(); 1"); spin (200);
                // ear training ends, the same key comes again with no note-off between: its chord ends with the key
                js (v, "max.outlet('earin',1); 1"); spin (100); auto e = go (*p, 0, 0.1, { on (36, 90) }, false); js (v, "max.outlet('earin',0); 1"); spin (100);
                auto e2 = go (*p, 0, 0.1, { on (36, 90) }, false); ok (starts (e2, 0).size() >= 3, "after ear training the key plays its chord again"); cat (e, e2); cat (e, go (*p, 0, 0.1, { offKey (36) }, false)); ok (hanging (e) == 0, "and letting go ends it: " + juce::String (hanging (e)));
                // a latched chord ends when ear training begins
                js (v, "S.perf.latch=true; changed(); sendPads(true); 1"); spin (300); auto l = go (*p, 0, 0.1, { on (36, 90), offKey (36) }, false); ok (hanging (l) >= 3, "latched");
                js (v, "max.outlet('earin',1); 1"); spin (100); cat (l, go (*p, 0, 0.1, {}, false)); ok (hanging (l) == 0, "ear training ends a latched chord: " + juce::String (hanging (l))); js (v, "max.outlet('earin',0); S.perf.latch=false; changed(); sendPads(true); 1"); spin (300);
                // two black keys for the same modifier (one in each octave), and Panic under a held one
                js (v, "window.keepProg=JSON.stringify(S.prog); S.prog=[0,2,4,5,7,9,11,0,2].map(r=>({ch:{root:r,t:'maj'},beats:4})); S.perf.mods=true; changed(); sendPads(true); 1"); spin (400);
                auto two = juce::StringArray::fromTokens (js (v, "(()=>{const m=[];for(let i=0;i<pm[8];i++)m.push([pm[9+2*i],pm[10+2*i]]);const a=m.find(x=>x[1]===0),b=a&&m.find(x=>x[1]===0&&x[0]!==a[0]);return (a?a[0]:-1)+' '+(b?b[0]:-1)})()"), " ", ""); const int k1 = two[0].getIntValue(), k2 = two[1].getIntValue();
                ok (k1 > 0 && k2 > 0, "two keys for one modifier: " + two.joinIntoString (" "));
                go (*p, 0, 0.1, { on (k1, 90) }, false); spin (200); go (*p, 0, 0.1, { on (k2, 90) }, false); spin (200); go (*p, 0, 0.1, { offKey (k1) }, false); spin (300); ok (js (v, "liveMods.size") == "1", "one of them let go: the modifier stays: " + js (v, "liveMods.size"));
                go (*p, 0, 0.1, { offKey (k2) }, false); spin (300); ok (js (v, "liveMods.size") == "0", "both let go: it ends");
                go (*p, 0, 0.1, { on (k1, 90) }, false); spin (300); ok (js (v, "liveMods.size") == "1", "held again"); js (v, "max.outlet('panic'); 1"); spin (100); go (*p, 0, 0.1, {}, false); spin (300); ok (js (v, "liveMods.size") == "0", "Panic ends the modifier on the page too: " + js (v, "liveMods.size")); go (*p, 0, 0.1, { offKey (k1) }, false);
                js (v, "S.prog=JSON.parse(window.keepProg); S.perf.mods=false; changed(); sendPads(true); 1"); spin (400);
                // a message that makes no sense: a loop of no length under a key, and as the song
                js (v, "max.outlet('padmap',1,1,100,1,1,1e-9,0,0,0,0,0,36,1,60,1,0,1,60,100); max.outlet('sync',0); max.outlet('evload',1e-9,1,0,1,0,1,60,90); max.outlet('evplay',1); 1"); spin (200);
                auto t0 = juce::Time::getMillisecondCounterHiRes(); auto bad = go (*p, 0, 0.5, { on (36, 100) }, false); cat (bad, go (*p, 0, 0.1, { offKey (36) }, false)); const double took = juce::Time::getMillisecondCounterHiRes() - t0;
                ok (took < 300 && hanging (bad) == 0, "a loop of no length does not hold the audio up: " + juce::String (took, 1) + " ms"); js (v, "max.outlet('evstop'); max.outlet('sync',1); changed(); sendPads(true); 1"); spin (300);
            }
            {   // ---- dragging MIDI out: real mouse moves on the page, and the file the plugin made (nothing holds the mouse here, so no drag begins)
                const auto dir = midiFolder(); dir.createDirectory();
                auto old = dir.getChildFile ("old test.mid"); old.replaceWithText ("x"); old.setLastModificationTime (juce::Time::getCurrentTime() - juce::RelativeTime::days (2)); const auto start = juce::Time::getCurrentTime() - juce::RelativeTime::seconds (1);
                js (v, "window.ptr=(el,t,x,y,b)=>el.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,button:0,buttons:b,clientX:x,clientY:y})); window.pull=(sel,dx,dy)=>{const el=document.querySelector(sel); if(!el)return 'none'; const r=el.getBoundingClientRect(),x=r.left+5,y=r.top+5; ptr(el,'pointerdown',x,y,1); ptr(el,'pointermove',x+3,y,1); ptr(el,'pointermove',x+dx,y+dy,1); return 'ok';}; { const o=max.outlet; max.outlet=(...a)=>{ if(a[0]==='dragmidi') window.sent=a; o(...a); }; } 1");
                auto pulled = [&] (const char* sel, int dx, int dy) { js (v, "window.sent=null; 1"); const auto r = js (v, juce::String ("pull(\"") + sel + "\"," + juce::String (dx) + "," + juce::String (dy) + ")"); spin (300); juce::MidiFile f; const auto name = js (v, "sent?sent[1]:''"); if (name.isNotEmpty()) if (auto in = dir.getChildFile (name + ".mid").createInputStream()) f.readFrom (*in); return std::make_pair (name, f); };
                auto notes = [] (const juce::MidiMessageSequence& t) { std::vector<std::tuple<long, long, int, int>> l; juce::MidiMessageSequence q (t); q.updateMatchedPairs(); for (auto* e : q) if (e->message.isNoteOn()) l.push_back ({ std::lround (e->message.getTimeStamp()), e->noteOffObject ? std::lround (e->noteOffObject->message.getTimeStamp()) : -1, e->message.getNoteNumber(), e->message.getVelocity() }); std::sort (l.begin(), l.end()); return l; };
                // what the plugin plays on a channel, in the file's ticks; nothing lasts past the end
                auto plays = [&] (int ch) { std::vector<std::tuple<long, long, int, int>> l; auto a = juce::JSON::parse (js (v, "JSON.stringify((()=>{const ev=playEventsNow(),c=b=>b===0||b>24?1:b>16?4:b%2?2:3;return [ev.total,playEvents(ev).filter(e=>c(e[2]>=128?e[2]>>7:encP(e[2],e[4]||0)>>7)===" + juce::String (ch) + ").map(e=>[e[0],e[1],e[2]&127,e[3]])];})())")); const double total = a[0]; if (auto* n = a[1].getArray()) for (auto& e : *n) { const double t = e[0], d = (t + (double) e[1] > total ? juce::jmax (0.02, total - t) : (double) e[1]); const long q = (long) std::floor (t * 480 + 0.5); l.push_back ({ q, juce::jmax (q + 1, (long) std::floor ((t + d) * 480 + 0.5) - 1), (int) e[2], (int) e[3] }); } std::sort (l.begin(), l.end()); return l; };
                auto same = [] (const auto& a, const auto& b) { int miss = 0; if (a.empty() || a.size() != b.size()) return -1; for (size_t i = 0; i < a.size(); ++i) if (std::abs (std::get<0> (a[i]) - std::get<0> (b[i])) > 1 || std::abs (std::get<1> (a[i]) - std::get<1> (b[i])) > 1 || std::get<2> (a[i]) != std::get<2> (b[i]) || std::get<3> (a[i]) != std::get<3> (b[i])) ++miss; return miss; };
                for (int song = 0; song < 2; ++song)
                {
                    js (v, song ? "S.R.guitar=null; S.M.mode='arp'; S.M.playMel=true; S.R.pattern='funk'; syncCur(); S.song=[{s:S.cur,r:2}]; S.playMode='song'; changed(); render(); 1"
                                : "S=JSON.parse(window.keepS); S.R.bass='gen'; S.bs={plug:'ezbass'}; S.M.touched=true; S.M.playMel=true; S.M.playBass=true; S.M.playChords=true; S.M.mode='arp'; S.R.guitar=Object.assign({},RH.GUITAR_DEFAULTS,{style:'rock8',on:true}); S.gtr=Object.assign({},S.gtr,{plug:'odinari'}); changed(); render(); 1"); spin (300);
                    const juce::String tag = song ? " (whole song)" : "";
                    const std::pair<const char*, int> parts[] = { { "chords", 1 }, { "gtr", 4 }, { "bass", 2 }, { "line", 3 } }; std::vector<std::pair<juce::String, std::vector<std::tuple<long, long, int, int>>>> singles;
                    for (auto& [what, ch] : parts)
                    {
                        if (song && ch == 4) { ok (js (v, "document.querySelector('[data-mdrag=gtr]')?1:0") == "0", "no Guitar button without a guitar"); continue; }
                        auto [name, f] = pulled (("[data-mdrag=" + juce::String (what) + "]").toRawUTF8(), 30, 0); const auto want = plays (ch); const auto got = f.getNumTracks() == 2 ? notes (*f.getTrack (1)) : decltype (want) {};
                        ok (f.getNumTracks() == 2 && same (got, want) == 0, juce::String (what) + tag + ": the file is what the channel plays: " + juce::String ((int) got.size()) + " of " + juce::String ((int) want.size()) + " notes, " + juce::String (same (got, want)) + " differ, \"" + name + "\""); singles.push_back ({ what, got });
                    }
                    auto [name, f] = pulled ("[data-mdrag=all]", 0, 40); bool all = f.getNumTracks() == (int) singles.size() + 1; for (size_t i = 0; all && i < singles.size(); ++i) all = notes (*f.getTrack ((int) i + 1)) == singles[i].second; ok (all, "all parts" + tag + ": one file, the same notes, a track each: " + juce::String (f.getNumTracks() - 1));
                }
                js (v, "S.M.playMel=false; S.playMode='section'; changed(); render(); 1"); { auto [name, f] = pulled ("[data-mdrag=all]", 0, 40); auto [n2, f2] = pulled ("[data-mdrag=line]", 0, 40); ok (f.getNumTracks() == 3 && f2.getNumTracks() == 2, "a part that is off next to Play stays out of All parts, and has its own button"); }
                js (v, "S.M.playChords=S.M.playBass=false; changed(); render(); 1"); { auto [name, f] = pulled ("[data-mdrag=all]", 0, 40); ok (name.isEmpty() && js (v, "status.text").startsWith ("Nothing to drag"), "all off: said so"); } js (v, "S.M.playChords=S.M.playBass=true; changed(); render(); 1"); pulled ("[data-mdrag=chords]", 0, 40);
                ok (js (v, "status.text").startsWith ("Not dropped"), "without a mouse button nothing hangs: " + js (v, "status.text"));
                js (v, "S.playMode='section'; changed(); render(); 1"); spin (200);
                // single chords: only when they leave the window; the order stays
                const auto before = js (v, "JSON.stringify(S.prog)"); auto [none, f0] = pulled ("#slots [data-slot='1']", 40, 0); js (v, "ptr(document.body,'pointercancel',0,0,0); 1"); ok (none.isEmpty(), "a chord inside the window is only moved");
                js (v, "S.prog=" + before + "; changed(); 1"); auto [cn, f1] = pulled ("#slots [data-slot='1']", 40, 5000); const auto c = f1.getNumTracks() == 2 ? notes (*f1.getTrack (1)) : std::vector<std::tuple<long, long, int, int>> {}; juce::String ps; for (auto& x : c) ps << std::get<2> (x) << ","; ok (c.size() > 2 && ps == js (v, "progVoicings()[1].notes.slice().sort((a,b)=>a-b).join(',')+','") && std::get<1> (c[0]) == js (v, "S.prog[1].beats*480-1").getIntValue(), "a chord pulled out of the window: \"" + cn + "\" " + ps);
                ok (js (v, "JSON.stringify(S.prog)") == before && js (v, "document.querySelector('.dragghost')?1:0") == "0" && js (v, "drag===null?1:0") == "1", "and the progression stays as it was");
                js (v, "S.view='chords'; render(); 1"); auto [bn, f2] = pulled ("[data-ci]", 0, 5000); ok (f2.getNumTracks() == 2 && notes (*f2.getTrack (1)).size() > 2, "a chord from the list: \"" + bn + "\"");
                js (v, "S.prog=[]; S.song=[]; changed(); render(); 1"); auto [en, f3] = pulled ("[data-mdrag=all]", 30, 0); ok (en.isEmpty() && js (v, "status.text") == "Progression is empty", "nothing to drag: said so"); ok (! old.exists(), "files of days ago are removed");
                js (v, "max.outlet('dragmidi','../../bad/na:me','AAAA'); 1"); spin (100); ok (js (v, "status.text").startsWith ("The MIDI file could not"), "a broken file is refused"); js (v, "setStatus(''); 1");
                {   // the kick guide of a whole song is each section's own, whichever section is in front (the second one has no guitar)
                    auto made = [&] (const juce::String& code) { js (v, "window.sent=null; " + code + "; 1"); spin (300); juce::MidiFile f; const auto name = js (v, "sent?sent[1]:''"); if (name.isNotEmpty()) if (auto in = dir.getChildFile (name + ".mid").createInputStream()) f.readFrom (*in); return std::make_pair (name, f); };
                    js (v, "(()=>{ S=JSON.parse(window.keepS); S.R.guitar=Object.assign({},RH.GUITAR_DEFAULTS,{style:'rock8',on:true}); S.R.drums={style:'guide'}; syncCur(); const a=S.sections[S.cur], b=JSON.parse(JSON.stringify(a)); b.name='B'; b.R.guitar=null; S.sections=[a,b]; S.cur=0; S.song=[{s:0,n:1},{s:1,n:1},{s:0,n:1}]; S.playMode='song'; S.writeWhat='both'; changed(); render(); })(); 1"); spin (200);
                    auto [n1, d1] = made ("dragOut('drums')"); js (v, "switchSection(1); 1"); spin (200); auto [n2, d2] = made ("dragOut('drums')"); const auto k1 = d1.getNumTracks() == 2 ? notes (*d1.getTrack (1)) : std::vector<std::tuple<long, long, int, int>> {}, k2 = d2.getNumTracks() == 2 ? notes (*d2.getTrack (1)) : k1;
                    const long len = js (v, "Math.round(buildSong().total*480)").getIntValue(); int inFirst = 0, inSecond = 0, inThird = 0; for (auto& x : k1) ++(std::get<0> (x) < len / 3 ? inFirst : std::get<0> (x) < 2 * len / 3 ? inSecond : inThird);
                    ok (inFirst > 3 && inSecond == 0 && inThird == inFirst && d2.getNumTracks() == 2 && k1 == k2 && js (v, "S.writeWhat") == "both", "the kick guide of a song follows each section's guitar, whichever is in front: " + juce::String (inFirst) + " / " + juce::String (inSecond) + " / " + juce::String (inThird) + " hits, \"" + n2 + "\"");
                    // names: a sharp stays in the file's name, and nothing leaves the folder
                    auto [n3, d3] = made ("dragOut({name:'F\\u266fm7/C\\u266f: \\u00d7', notes:[54,57,61], beats:4})"); ok (n3 == "F#m7/C#: x" && dir.getChildFile ("F#m7C# x.mid").existsAsFile() && d3.getNumTracks() == 0, "a sharp stays in the file's name: \"" + n3 + "\"");
                    const auto up = dir.getParentDirectory().getChildFile ("cwtest-up"); js (v, "(()=>{ let s=''; dragFile('chords').data.forEach(b=>{ s+=String.fromCharCode(b); }); max.outlet('dragmidi','../cwtest-up/..hid\\u0007den',btoa(s)); })(); 1"); spin (200);
                    ok (dir.getChildFile ("cwtest-up..hidden.mid").existsAsFile() && ! up.exists() && ! dir.getParentDirectory().getChildFile ("cwtest-up.mid").exists(), "a name cannot leave the folder");
                    {   // the browser's own keys and menu do nothing; ChordWorks' keys and a text field's menu stay
                        const auto keys = js (v, "(()=>{ const k=(key,o)=>{ const e=new KeyboardEvent('keydown',Object.assign({key,bubbles:true,cancelable:true},o)); document.body.dispatchEvent(e); return e.defaultPrevented?1:0; }; const m=el=>{ const e=new MouseEvent('contextmenu',{bubbles:true,cancelable:true}); el.dispatchEvent(e); return e.defaultPrevented?1:0; }; const w=c=>{ const e=new WheelEvent('wheel',{bubbles:true,cancelable:true,ctrlKey:c}); document.body.dispatchEvent(e); return e.defaultPrevented?1:0; }; const f=document.createElement('input'); document.body.appendChild(f); const r=[k('F5'),k('r',{ctrlKey:true}),k('p',{ctrlKey:true}),k('=',{ctrlKey:true}),k('F9'),k('c',{ctrlKey:true}),m(document.body),m(f),w(true),w(false)].join(''); f.remove(); return r; })()");
                        ok (keys == "1111001010", "no browser keys, menu or zoom in the window: " + keys);
                    }
                    // a file let go over the page is refused, on a chord slot too; chords dragged inside the page are not touched
                    js (v, "window.over=(sel,type,file)=>{ const dt=new DataTransfer(); if(file) dt.items.add(new File(['x'],'a.mid',{type:'audio/midi'})); else dt.setData('text/plain','slot:0'); const e=new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt}); document.querySelector(sel).dispatchEvent(e); return (e.defaultPrevented?'refused':'left')+(document.querySelector('.slot.drop')?' marked':''); }; S.playMode='section'; switchSection(0); render(); 1"); spin (200);
                    const auto before2 = js (v, "location.href+JSON.stringify(S.prog)");
                    ok (js (v, "over('#slots [data-slot=\"1\"]','dragover',true)") == "refused" && js (v, "over('#slots [data-slot=\"1\"]','drop',true)") == "refused" && js (v, "over('body','dragover',true)") == "refused" && js (v, "over('body','drop',true)") == "refused" && js (v, "location.href+JSON.stringify(S.prog)") == before2, "a file let go over the window is refused: " + js (v, "over('#slots [data-slot=\"1\"]','dragover',true)"));
                    { const auto body = js (v, "over('body','dragover',false)"), slot = js (v, "over('#slots [data-slot=\"1\"]','dragover',false)"); ok (body == "left" && slot.startsWith ("refused marked"), "a chord dragged inside the page is as before: " + body + ", " + slot); } js (v, "document.querySelectorAll('.slot.drop').forEach(x=>x.classList.remove('drop')); 1");
                }
                for (auto& x : dir.findChildFiles (juce::File::findFiles, false, "*.mid")) if (x.getLastModificationTime() > start) x.deleteFile();
                js (v, "S=JSON.parse(window.keepS); changed(); render(); 1"); spin (200);
            }
            js (v, "pop='outputs'; render(); 1"); spin (200); ok (js (v, "document.querySelector('.outpop').innerText").contains ("MIDI channel 4"), "the Outputs panel tells the channels"); picture (v, "outputs.png"); js (v, "pop=null; S.view='guitar'; render(); 1"); spin (200); picture (v, "guitar.png"); ok (js (v, "status.err ? status.text : ''").isEmpty(), "no error on the page: " + js (v, "status.text"));
            // every page and panel: no words from Live, and no button for something the plugin cannot do
            {
                js (v, R"JS(window.sweep=()=>{ const bad=new Set(), dead='writeclip wtarget wwhat readclip follow pushlive meterlive drumwrite exportmid outsplit outparts outgtr outbus partcheck'.split(' '); let n=0;
                  const words=/\bLive\b|Ableton|Max for|\bclips?\b|Detail View|ChordWorks Part|\bParts?\b(?= (is|set|of))|User Library|the device/;
                  const look=(where,root)=>{ n++; const h=root||document.body, t=[h.innerText]; h.querySelectorAll('[title]').forEach(e=>t.push(e.title)); h.querySelectorAll('option').forEach(e=>t.push(e.textContent));
                    t.join('\n').split('\n').forEach(l=>{ if(words.test(l)) bad.add(where+': '+l.slice(0,90)); }); h.querySelectorAll('[data-act]').forEach(e=>{ if(dead.includes(e.dataset.act)) bad.add(where+': button '+e.dataset.act); }); };
                  const keep=JSON.stringify(S); setStatus('');
                  for (const g of [false,true]) for (const v of ['chords','melody','rhythm','guitar','bass','drums','detect','modulate','vary','learn']) { S.R.guitar=Object.assign({},S.R.guitar,{on:g,own:true}); S.view=v; F=null; pop=null; render(); look(v);
                    if (S.prog.length) { F={ch:S.prog[0].ch,from:'slot',i:0}; S.sel=0; render(); look(v+' with a chord chosen'); } }
                  const lt=learnLoad(); S.view='learn'; F=null; for (const t of new Set([...document.querySelectorAll('[data-act=learntab],[data-act=ltab]')].map(e=>e.dataset.v))) { lt.set.tab=t; render(); look('learn '+t); }
                  S.view='bass'; for (const p of ['any','ezbass','djinn2','nocturnal','omni']) for (const m of ['line','guitar']) { setBassSound(p); render(); const b=document.querySelector('[data-act="bkind"][data-v="'+(m==='line'?'line':'player')+'"]'); if(!b){ bad.add('bass: no '+m); continue; } b.click(); render(); if (p!=='any' && BP().id!==p) bad.add('bass sound '+p); look('bass '+p+' '+m); }
                  S.view='chords'; for (const p of ['analyse','gen','library','outputs','perform','secren','songopt','transform','voicing']) { pop=p; try { render(); } catch (e) { bad.add(p+': '+e.message); } look('panel '+p); } pop=null; render(); showHelp(); look('help'); hideHelp();
                  const say=(w,f)=>{ setStatus(''); try { f(); } catch (e) { bad.add(w+': '+e.message); } look('message '+w); };
                  say('sync',()=>ACT.sync()); say('sync back',()=>ACT.sync()); say('loop',()=>ACT.loop()); say('loop back',()=>ACT.loop()); document.querySelector('[data-act=meter]'); 
                  for (const w of ['bass','line','drums','gtr','harm','both']) { S.writeWhat=w; say('nothing '+w,()=>setStatus(noneTxt())); }
                  S=JSON.parse(keep); setStatus(''); changed(); render(); return n+' places|'+[...bad].join(' # '); }; 1)JS");
                const auto r = js (v, "sweep()"); std::cout << r << std::endl; ok (r.getIntValue() > 50 && r.endsWith ("|"), "no word from Live and no dead button anywhere: " + r.substring (0, 1500));
            }
            js (v, "stopPlay(); S=JSON.parse(window.keepS); render(); 1"); spin (100);
            js (v, "stopPlay(); changed(); startPlay(); 1"); spin (700); ok (list (go (*p, 0, 16)) == first, "back to the first notes"); go (*p, 16, 0.1, {}, false);
            // the page's playhead
            go (*p, 4, 1); spin (300); ok (js (v, "playing") == "1", "the page marks the second chord: " + js (v, "playing")); go (*p, 5, 0.1, {}, false);
            // trigger keys: on, first key
            js (v, "S.trig.mode='prog'; S.trig.base=36; changed(); sendPads(true); 1"); spin (500);
            auto k = go (*p, 0, 0.5, { juce::MidiMessage::noteOn (1, 36, (juce::uint8) 90) }, false); auto k2 = go (*p, 0, 0.2, { juce::MidiMessage::noteOff (1, 36) }, false);
            std::cout << "key: " << list (k) << std::endl; ok (k.size() >= 3, "a trigger key plays its chord"); k.insert (k.end(), k2.begin(), k2.end()); ok (hanging (k) == 0, "letting go ends it");
            // a click on a chord
            js (v, "max.outlet('audition',60,64,67); 1"); spin (200); auto c = go (*p, 0, 0.1, {}, false); ok (c.size() == 3, "a clicked chord sounds"); js (v, "max.outlet('auditionoff'); 1"); spin (200); auto c2 = go (*p, 0, 0.1, {}, false); c.insert (c.end(), c2.begin(), c2.end()); ok (hanging (c) == 0, "and ends");
            // a whole song goes through in pieces
            js (v, "S.R.pattern='pop'; changed(); 1"); spin (700);
            auto t0 = juce::Time::getMillisecondCounterHiRes(); go (*p, 0, 64); std::cout << "64 beats took " << juce::Time::getMillisecondCounterHiRes() - t0 << " ms" << std::endl; go (*p, 64, 0.1, {}, false);
            js (v, "S.R.pattern='sustain'; changed(); 1"); spin (900);
            std::cout << "errors on the page: " << js (v, "status.err ? status.text : 'none'") << ", library kept: " << js (v, "(()=>{try{localStorage.setItem('cwtest','1');const r=localStorage.getItem('cwtest');localStorage.removeItem('cwtest');return r}catch(e){return String(e)}})()") << std::endl;
            picture (v, "window.png");
            p->getStateInformation (saved);
        }
        std::cout << "saved: " << saved.getSize() << " bytes" << std::endl; p.reset(); spin (200);
        // the project opened again: first with the window closed, then with it open
        auto q = load(); q->setStateInformation (saved.getData(), (int) saved.getSize()); spin (200);
        auto again = go (*q, 0, 16); ok (list (again) == first, "after reopening it plays the same, window closed: " + list (again)); go (*q, 16, 0.1, {}, false);
        {
            Window w (q->createEditorIfNeeded()); auto* v = web (w); ok (v != nullptr, "the window opens again"); if (! v) return; spin (600);
            ok (js (v, "JSON.stringify(S.prog.map(x=>[x.ch.root,x.ch.t]))") == song, "with the same chords"); ok (js (v, "S.trig.mode") == "prog", "and settings");
            ok (list (go (*q, 0, 16)) == first, "still the same notes with the window open"); go (*q, 16, 0.1, {}, false);
            js (v, "stopPlay(); 1"); spin (200); ok (go (*q, 0, 4).empty(), "Stop in the window stops it");
            // a song far bigger than the Live device can store, and the instruments remembered for the next new song
            js (v, "S.sections[0].note=(q=>Array.from({length:120000},()=>String.fromCharCode(35+((q=(Math.imul(q,1103515245)+12345)>>>0)>>>16)%56)).join(''))(7); changed(); 1"); spin (1500);
            juce::MemoryBlock big; q->getStateInformation (big); std::cout << "big song: " << big.getSize() << " bytes" << std::endl; ok (big.getSize() > 90000, "a very big song is stored");
            const auto note = js (v, "S.sections[0].note.length+':'+S.sections[0].note.slice(-40)");
            { auto r = load(); r->setStateInformation (big.getData(), (int) big.getSize()); spin (200); Window w2 (r->createEditorIfNeeded()); auto* v2 = web (w2); spin (900); ok (v2 != nullptr && js (v2, "S.sections[0].note.length+':'+S.sections[0].note.slice(-40)") == note, "and opens whole"); }
            { js (v, "setGtr({plug:'odinari',tuning:'dropc'}); setBassSound('ezbass'); 1"); spin (900); auto r = load(); Window w2 (r->createEditorIfNeeded()); auto* v2 = web (w2); spin (900); ok (v2 != nullptr && js (v2, "GP().id+BP().id") == "generalany", "a new song starts plain");
              ok (js (v2, "switchGuitar(true); S.R.bass='gen'; BG().kind='player'; GP().id+' '+GP().tuning+' '+BP().id") == "odinari dropc ezbass", "with a guitar and a bass player it knows your instruments"); js (v2, "localStorage.removeItem('chordworks-setup'); 1"); spin (300); }
        }
        // two at once do not share anything
        auto two = load(); ok (go (*two, 0, 4).empty(), "a second one starts empty"); q.reset(); two.reset(); spin (200);
    }
};
START_JUCE_APPLICATION (Test)
