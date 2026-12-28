// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
// The player alone, against a plain model of what a project with a cycle should play: random loops, tempos, block sizes and cycles.
// Hosts turn a cycle in two ways: they end the block there, or the block runs over the end and the next one says where it is by now.
// The loop is the song's, or the rhythm under a held trigger key. Keys played through cut the block into pieces, at the turn too.
#pragma once
#include "../src/Sequencer.h"
#include <random>
struct Loops
{
    int runs = 0, missing = 0, extra = 0, cut = 0, hang = 0, blip = 0, more = 0; juce::String why;
    void one (std::mt19937& g)
    {
        auto r = [&] (double a, double b) { return a + (b - a) * (double) (g() % 100000) / 100000.0; }; auto pick = [&] (std::initializer_list<double> l) { return *(l.begin() + g() % l.size()); };
        const double total = pick ({ 4, 8, 16, 7, 10.5, 12 }), bpm = r (60, 220), rate = pick ({ 44100, 48000, 96000 }), step = bpm / 60 / rate; const int block = (int) pick ({ 32, 64, 256, 441, 512, 1024, 2048 });
        const double L = pick ({ 0, 0, 8, 16, 3 }), R = L + pick ({ total, total * 2, total, 4, 5, 6.5, 12 }); const bool split = g() % 3 == 0, said = split || L == 0 || g() % 4, rounded = g() % 4 == 0; const int kind = (int) (g() % 3); const bool grid = g() % 2 == 0, held = g() % 3 == 0, poke = g() % 2 == 0;
        struct E { double t, d; int p; }; std::vector<E> ev; juce::Array<juce::var> a { total, 1, 0.0 }, b;
        for (double t = 0; t < total - 0.05; ) { const double d = kind == 0 ? 0.25 : kind == 1 ? 0.5 : pick ({ 0.5, 1, 2, 4 }); const double len = juce::jmin (d * r (0.5, 0.95), total - t); const double at = t > 0 && ! grid ? t + r (0, 0.01) : t;
            const int p = 40 + (int) (ev.size() % 7) + 128 * (int) (g() % 3); ev.push_back ({ at, len, p }); b.add (at); b.add (len); b.add (p); b.add (100); t += d; }
        a.add ((int) ev.size()); a.addArray (b); auto q = std::make_unique<Sequencer>(); q->prepare (rate);
        if (held) { juce::Array<juce::var> k { 1, 1, 100, 1, 1, total, 0, 0, 0, 0, 0, 60, 0, (int) ev.size() }; k.addArray (b); q->setPads (Pads::read (k)); } else { q->setLoop (Loop::read (a)); q->play (true); }
        // a cycle the host does not tell of can only be right when it is as long as the loop, or whole times it
        const bool whole = std::abs (std::remainder (R - L, total)) < 1e-9; if (! said && ! split && ! whole) return;
        struct On { double t, end = -1; int p; }; std::vector<On> got; std::map<int, int> open; std::vector<double> turns; double song = L, real = 0; const double stop = 5 * (R - L) + 1.3; ++runs;
        while (real < stop)
        {
            int n = block; if (split && song + n * step > R) n = juce::jlimit (1, n, (int) std::ceil ((R - song) / step - 1e-6));
            juce::AudioPlayHead::PositionInfo i; i.setBpm (bpm); i.setPpqPosition (rounded ? std::round (song * 1e5) / 1e5 : song); i.setIsPlaying (true); if (said) { i.setIsLooping (true); i.setLoopPoints (juce::AudioPlayHead::LoopPoints { L, R }); }
            juce::MidiBuffer m; if (held && real == 0) m.addEvent (juce::MidiMessage::noteOn (1, 60, (juce::uint8) 100), 0);
            if (poke && g() % 3 == 0) { const int w = song + n * step > R ? (int) std::ceil ((R - song) / step) + (int) (g() % 3) - 1 : (int) (g() % n); m.addEvent (g() % 2 ? juce::MidiMessage::noteOn (1, 100, (juce::uint8) 90) : juce::MidiMessage::noteOff (1, 100), juce::jlimit (0, n - 1, w)); }
            q->process (m, n, i);
            for (const auto e : m) { auto x = e.getMessage(); if (x.getNoteNumber() == 100) continue; const int id = x.getNoteNumber() + 128 * x.getChannel(); const double t = real + e.samplePosition * step;
                if (x.isNoteOn()) { open[id] = (int) got.size(); got.push_back ({ t, -1, id }); } else if (x.isNoteOff()) if (auto o = open.find (id); o != open.end()) { got[(size_t) o->second].end = t; open.erase (o); } }
            real += n * step; song += n * step; if (song >= R - 1e-9) { song -= R - L; turns.push_back (real - (song - L)); }
        }
        { juce::MidiBuffer m; m.addEvent (juce::MidiMessage::noteOff (1, 60), 0); m.addEvent (juce::MidiMessage::noteOff (1, 100), 0); juce::AudioPlayHead::PositionInfo i; i.setBpm (bpm); i.setPpqPosition (song); q->process (m, block, i); for (const auto e : m) open.erase (e.getMessage().getNoteNumber() + 128 * e.getMessage().getChannel()); if (! open.empty()) ++hang; }
        // no note of a moment: one that begins right on the cycle's end belongs to the bar that is never reached
        for (auto& o : got) if (said && o.end >= 0 && o.end - o.t < 4 * step) { ++blip; if (why.isEmpty()) why << "a note of a moment at " << o.t << " bpm " << bpm << " block " << block << " cycle " << L << "-" << R << " loop " << total << (split ? " split" : "") << (rounded ? " rounded" : "") << (held ? " held key" : "") << (poke ? " keys" : ""); }
        // the model
        const double tol = 2.5 * step + (rounded ? 3e-5 : 0); std::vector<bool> used (got.size(), false); auto id = [] (int p) { return (p & 127) + 128 * ((p >> 7) == 0 ? 1 : (p >> 7) == 1 ? 2 : 3); };
        std::vector<On> want;
        for (int pass = 0; pass < 6; ++pass) { const double base = pass * (R - L); for (double k = std::floor (L / total) * total; k < R; k += total) for (auto& e : ev) if (k + e.t >= L - 1e-9 && k + e.t < R - 1e-9) want.push_back ({ base + k + e.t - L, base + juce::jmin (k + e.t + e.d, R) - L, id (e.p) }); }
        for (auto& w : want)
        {
            if (w.t > stop - 0.3) continue; int f = -1; for (int i = 0; i < (int) got.size(); ++i) if (! used[(size_t) i] && got[(size_t) i].p == w.p && std::abs (got[(size_t) i].t - w.t) < tol) { f = i; break; }
            if (f < 0) { ++missing; if (why.isEmpty()) why << "missing at " << w.t << " bpm " << bpm << " block " << block << " cycle " << L << "-" << R << " loop " << total << (split ? " split" : "") << (said ? "" : " untold") << (rounded ? " rounded" : "") << (held ? " held key" : ""); continue; }
            used[(size_t) f] = true; double end = w.end; for (auto& o : want) if (o.p == w.p && o.t > w.t + tol && o.t < end) end = o.t;
            if (got[(size_t) f].end >= 0 && got[(size_t) f].end < end - 0.02 && end < stop - 0.1) { ++cut; if (why.isEmpty()) why << "cut at " << w.t << " after " << got[(size_t) f].end - w.t << " of " << end - w.t << " bpm " << bpm << " cycle " << L << "-" << R << " loop " << total; }
        }
        // more may start only where the cycle turns: what rings there
        for (size_t i = 0; i < got.size(); ++i) if (! used[i] && got[i].t < stop - 0.4 && got[i].t > tol) { bool turn = false; for (double t : turns) turn = turn || std::abs (got[i].t - t) < tol + (rounded ? 1e-4 : 0) + block * step; if (! turn || whole) { ++extra; if (why.isEmpty()) why << "extra at " << got[i].t << " bpm " << bpm << " cycle " << L << "-" << R << " loop " << total; } }
    }
    // a few cases by hand, at 120 bpm and 48000 Hz: 24000 samples are a beat
    void rest()
    {
        const double step = 1.0 / 24000;
        // rhythms under the keys from 60 up, each (time, length, pitch) …
        auto pads = [] (double len, std::initializer_list<std::initializer_list<double>> loops)
        {
            juce::Array<juce::var> a { 1, 1, 100, (int) loops.size(), 1, len, 0, 0, 0, 0, 0 }; int key = 60;
            for (auto& l : loops) { a.add (key++); a.add (0); a.add ((int) l.size() / 3); int k = 0; for (double x : l) { a.add (x); if (++k % 3 == 0) a.add (100); } }
            return Pads::read (a);
        };
        struct Got { double t; int p; bool on; }; std::vector<Got> got; double real = 0; std::unique_ptr<Sequencer> q;
        auto begin = [&] { q = std::make_unique<Sequencer>(); q->prepare (48000); got.clear(); real = 0; };
        // one block; keys: (sample, key), a negative key is let go; R > 0: the project's cycle from 0 to R
        auto play = [&] (double told, int n, double R, std::initializer_list<std::pair<int, int>> keys)
        {
            juce::AudioPlayHead::PositionInfo i; i.setBpm (120); i.setPpqPosition (told); i.setIsPlaying (true); if (R > 0) { i.setIsLooping (true); i.setLoopPoints (juce::AudioPlayHead::LoopPoints { 0, R }); }
            juce::MidiBuffer m; for (auto& k : keys) m.addEvent (k.second > 0 ? juce::MidiMessage::noteOn (1, k.second, (juce::uint8) 100) : juce::MidiMessage::noteOff (1, -k.second), k.first);
            q->process (m, n, i); for (const auto e : m) if (e.getMessage().isNoteOnOrOff()) got.push_back ({ real + e.samplePosition, e.getMessage().getNoteNumber(), e.getMessage().isNoteOn() });
            real += n;
        };
        auto sounds = [&] (int p, double at) { bool s = false; for (auto& e : got) if (e.p == p && e.t <= at) s = e.on; return s; };
        auto starts = [&] (int p, double a, double z) { int c = 0; for (auto& e : got) c += e.p == p && e.on && e.t >= a && e.t < z; return c; };
        auto bad = [&] (bool c, const char* what) { if (c) { ++more; if (why.isEmpty()) why << what; } };

        // two held keys with a note in common, the one's ends inside the other's: it sounds as long as one of them holds it
        begin(); q->setPads (pads (1, { { 0, 0.5, 50 }, { 0.25, 0.75, 50 } })); play (0, 48000, 0, { { 0, 60 }, { 0, 61 } });
        bad (! sounds (50, 18000) || ! sounds (50, 42000), "two held keys with a note in common: the end of the one cut the note of the other");
        play (2, 480, 0, { { 0, -60 }, { 0, -61 } }); bad (sounds (50, real), "two held keys with a note in common: it stayed");
        begin(); q->setPads (pads (1, { { 0.4, 0.2, 50 }, { 0, 0.3, 50 } })); play (0, 480, 0, { { 0, 60 }, { 0, 61 } }); play (480 * step, 23000, 0, {});      // (the second ends it, then the first plays it)
        bad (! sounds (50, 12000) || sounds (50, 16800), "two held keys with a note in common: it stayed after both had ended it");

        // the host's clock goes two samples back, and a key played through makes the first piece one sample long: nothing comes twice
        begin(); q->setPads (pads (4, { { 0.99999, 0.5, 50 } })); play (0, 480, 0, { { 0, 60 } }); for (int k = 1; k < 50; ++k) play (k * 480 * step, 480, 0, {});
        play (1 - 2 * step, 480, 0, { { 1, 100 } }); play (1 + 478 * step, 480, 0, {});
        bad (starts (50, 0, real) != 1, "a clock that steps back: the note came twice");

        // a jump to a moment before bar 1, where the cycle begins: the first note of the bar (it begins a quarter of a sample late) sounds
        begin(); q->setPads (pads (4, { { 0.00001, 0.9, 50, 2, 0.9, 50 } })); play (2, 480, 4, { { 0, 60 } }); play (-10.5 * step, 480, 4, {});
        bad (! sounds (50, real - 300), "a jump to before bar 1 under a held key: the first note of the bar is lost");
        // a note in the last moment of the loop ends, too
        begin(); q->setLoop (Loop::read ({ 4, 1, 0.0, 1, 3.998, 0.5, 50, 100 })); q->play (true); for (int k = 0; k < 110; ++k) play (k * 2400 * step, 2400, 0, {});
        bad (starts (50, 0, real) != 2 || sounds (50, real), "a note in the loop's last moment never ends");
        // numbers that are none: the block still ends, and the next one plays
        begin(); q->setLoop (Loop::read ({ 4, 1, 0.0, 1, 1.0, 0.5, 50, 100 })); q->play (true); play (0.5, 480, 0, {});
        for (double x : { std::numeric_limits<double>::infinity(), -std::numeric_limits<double>::infinity(), std::numeric_limits<double>::quiet_NaN() })
        {
            juce::AudioPlayHead::PositionInfo i; i.setBpm (x); i.setPpqPosition (0.52); i.setIsPlaying (true); juce::MidiBuffer m; q->process (m, 480, i);
            i.setBpm (120); i.setPpqPosition (x); q->process (m, 480, i); i.setPpqPosition (0.52); i.setIsLooping (true); i.setLoopPoints (juce::AudioPlayHead::LoopPoints { x, 4 }); q->process (m, 480, i); i.setLoopPoints (juce::AudioPlayHead::LoopPoints { 0, x }); q->process (m, 480, i);
        }
        play (0.98, 960, 0, {}); bad (starts (50, 0, real) != 1 || ! sounds (50, real), "after a number that is none nothing plays");
        // a rounded clock names the cycle's end itself, the block is already at its beginning (the loop is 4 beats, the cycle 6)
        begin(); q->setLoop (Loop::read ({ 4, 1, 0.0, 2, 0.0, 0.5, 50, 100, 2.0, 0.5, 52, 100 })); q->play (true); play (5.98, 480, 6, {}); play (6, 480, 6, {});
        bad (starts (50, 480, 484) != 1 || starts (52, 480, 960) != 0, "a clock that names the cycle's end: the first note of the cycle is missing");
    }
    void run (int n) { std::mt19937 g (7); while (runs < n) one (g); rest(); }
};
