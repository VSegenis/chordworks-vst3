// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
// The timing part of ChordWorks as a plugin: plays the loop the page has written, on the host's beats, to the sample.
// It takes the place of max.js and the clocks in the Max patch. Everything here runs on the audio thread, with the lock held for a moment.
#pragma once
#include <juce_audio_processors/juce_audio_processors.h>
#include <map>
#include <memory>
#include <array>

struct Loop
{
    struct Ev { double t; int p, v; };                  // beats from the start of the loop, encoded pitch, velocity (0: the end of a note)
    struct Note { double a, z; int p, v; };
    struct Bend { double t; int ch, v; };               // the pitch wheel: 0 to 16383, 8192 in the middle
    double total = 0;
    std::vector<double> marks;                          // where each chord begins
    std::vector<Ev> evs;
    std::vector<Note> notes;
    std::vector<Bend> bends;

    // args as the page sends them: total, how many marks, marks …, how many events, (time, length, pitch, velocity) …, and for a line with bends: how many, (time, block, value) …
    static Loop read (const juce::Array<juce::var>& a)
    {
        Loop l; int i = 0; auto next = [&] { return i < a.size() ? (double) a[i++] : 0.0; };
        l.total = next(); if (! std::isfinite (l.total) || l.total < 0.05) l.total = 0;      // (no loop is that short: it would keep the audio thread busy for ever)
        const int nm = juce::jlimit (0, 100000, (int) next());
        for (int k = 0; k < nm && i < a.size(); ++k) l.marks.push_back (next());
        const int ne = juce::jlimit (0, 200000, (int) next());
        for (int k = 0; k < ne && i + 3 < a.size(); ++k)
        {
            const double t = next(), d = next(); const int p = (int) next(), v = juce::jlimit (1, 127, (int) next());
            if (! std::isfinite (t) || ! std::isfinite (d) || t < 0 || t >= l.total || p < 0 || p >= codes) continue;
            // a note ends before the loop does: past its end it would cut the same note starting again
            double z = juce::jmin (t + juce::jmax (0.01, d) - 0.003, juce::jmax (t + 0.005, l.total - 0.002));
            if (z >= l.total) z = (t + l.total) / 2;      // (a note in the loop's last moment: an end past the loop's would never come)
            l.notes.push_back ({ t, z, p, v }); l.evs.push_back ({ t, p, v }); l.evs.push_back ({ z, p, 0 });
        }
        std::stable_sort (l.evs.begin(), l.evs.end(), [] (const Ev& x, const Ev& y) { return x.t != y.t ? x.t < y.t : (x.v == 0) > (y.v == 0); });
        const int nw = juce::jlimit (0, 500000, (int) next());
        for (int k = 0; k < nw && i + 2 < a.size(); ++k)
        {
            const double t = next(); const int b = (int) next(), v = juce::jlimit (0, 16383, (int) next());
            if (std::isfinite (t) && t >= 0 && t < l.total && b >= 0 && b <= 56) l.bends.push_back ({ t, channel (b << 7), v });
        }
        std::stable_sort (l.bends.begin(), l.bends.end(), [] (const Bend& x, const Bend& y) { return x.t < y.t; });
        return l;
    }
    // where the wheel of a channel stands at a place of the loop (nothing written before it: in the middle)
    int wheel (int ch, double at) const { int v = 8192; for (auto& b : bends) { if (b.t > at + 1e-9) break; if (b.ch == ch) v = b.v; } return v; }
    // the pitch carries where the note goes (ui.js, encP): 0 this track, 1–16 bass (odd) and melody or arp (even), 17–24 guitar, 25–32 chords, 33–40 second guitar, 41–48 lead, 49–56 second lead. Here each part has a MIDI channel: 1 chords, 2 bass, 3 melody, 4 guitar, 5 second guitar, 6 lead, 7 second lead
    static constexpr int codes = 57 * 128;                // blocks 0 to 56: every table a note or its code goes into is this long
    static int channel (int p) { const int b = p >> 7; return b > 48 ? 7 : b > 40 ? 6 : b > 32 ? 5 : b == 0 || b > 24 ? 1 : b <= 16 ? (b & 1 ? 2 : 3) : 4; }
    double wrap (double b) const { const double r = std::fmod (b, total); return r < 0 ? r + total : r; }
    // how far `from` is from where the loop should go on (`expected`), counted round the loop: a project cycle that jumps back by whole loops is no jump for the loop
    double off (double from, double expected) const { if (std::abs (from - expected) > 1e9) return 1e9; const double d = std::remainder (from - expected, total); return std::abs (d) < std::abs (from - expected) ? d : from - expected; }
    bool sounds (int p, double at) const { for (auto& n : notes) if (n.p == p && n.a <= at && n.z > at) return true; return false; }
};

// The trigger keys as the page sends them (ui.js sendPads → max.js padmap): what each key plays, and how
struct Pads
{
    struct Pad { std::vector<int> notes, soft, hard; Loop loop; bool loops = false; std::array<bool, Loop::codes / 128> slap {}; };
    bool on = false, thru = true, latch = false, modsOn = false, again = false, keyed = false;
    int vel = 100, lo = 1, hi = 127, block = -1;        // a guitar plugin with key notes reads the articulation from the velocity: the softest and loudest its notes may get, and which notes are its own (-1: all)
    std::array<int, 128> padOf, modOf;
    std::vector<Pad> pads;
    Pads() { padOf.fill (-1); modOf.fill (-1); }

    static std::shared_ptr<const Pads> read (const juce::Array<juce::var>& a)
    {
        auto m = std::make_shared<Pads>(); int i = 0;
        auto next = [&] { return i < a.size() ? (double) a[i++] : 0.0; }; auto whole = [&] { return (int) next(); };
        auto notes = [&] (int n) { std::vector<int> l; for (int q = 0; q < n && i < a.size(); ++q) if (const int p = whole(); p >= 0 && p < Loop::codes) l.push_back (p); return l; };
        m->on = whole() != 0; m->thru = whole() != 0; m->vel = juce::jlimit (1, 127, whole()); const int n = whole(); const bool rhythm = whole() != 0; const double len = next();
        m->latch = whole() != 0; m->modsOn = whole() != 0;
        for (int k = whole(); k > 0 && i < a.size(); --k) { const int key = whole(), what = whole(); if (key >= 0 && key < 128 && what >= 0 && what < 5) m->modOf[(size_t) key] = what; }
        m->again = whole() != 0; const bool layers = whole() != 0;
        for (int k = 0; k < n && i < a.size(); ++k)
        {
            const int key = whole(); Pad p; p.notes = notes (whole());
            if (layers) { p.soft = notes (whole()); p.hard = notes (whole()); }
            if (rhythm)
            {
                const int ne = whole(); juce::Array<juce::var> l { std::isfinite (len) && len >= 0.05 ? len : 4.0, 0, ne };
                for (int e = 0; e < 4 * ne && i < a.size(); ++e) l.add (a[i++]);
                p.loop = Loop::read (l); p.loops = ! p.loop.notes.empty();
                for (auto& e : p.loop.notes) if (e.v == 1 && (e.p & 127) == 23) p.slap[(size_t) (e.p >> 7)] = true;     // EZbass's slap key
            }
            if (key >= 0 && key < 128) m->padOf[(size_t) key] = (int) m->pads.size();
            m->pads.push_back (std::move (p));
        }
        if (i + 1 < a.size()) { m->keyed = true; m->lo = juce::jlimit (1, 127, whole()); m->hi = juce::jlimit (m->lo, 127, whole()); if (i < a.size()) m->block = whole(); }
        return m;
    }
    bool own (int p) const { return block < 0 || p >> 7 == block; }
    int plain (int p, int v) const { return own (p) ? juce::jlimit (lo, hi, v) : v; }
    // a rhythm under a key follows how hard it was pressed, but not where the velocity chooses the articulation; a hard press may not turn EZbass's slaps into pops
    int inLoop (const Pad& pad, int p, int v, int press) const
    {
        if ((keyed && own (p)) || press == 100) return v;
        return juce::jlimit (1, pad.slap[(size_t) (p >> 7)] && v < 120 ? 110 : 127, juce::roundToInt (v * press / 100.0));
    }
    const std::vector<int>& layer (const Pad& p, int v) const { return v < 50 && ! p.soft.empty() ? p.soft : v > 100 && ! p.hard.empty() ? p.hard : p.notes; }
};

class Sequencer
{
public:
    // ---- to the page: what happened on the keyboard. The audio thread writes, the window reads; with the window closed nobody does, and what does not fit is dropped
    enum What { noteIn, trig, liveIn, earNote, learned, drumNote, mods };
    enum Kind { slot, latchedKind, unlatched, mod, through, ignored, learnKind, answer };
    struct News { What what; int a = 0, b = 0, c = 0, d = 0; };
    bool read (News& n) { int s1, l1, s2, l2; fifo.prepareToRead (1, s1, l1, s2, l2); if (l1 < 1) return false; n = news[(size_t) s1]; fifo.finishedRead (1); return true; }

    // ---- from the page (message thread)
    void setLoop (Loop l) { const juce::SpinLock::ScopedLockType s (lock); std::swap (loop, l); fresh = true; }
    void play (bool again) { const juce::SpinLock::ScopedLockType s (lock); repeat = again; free = 0; armed = ! loop.notes.empty(); join = true; }
    void stop() { armed = false; }
    void setRepeat (bool on) { repeat = on; }
    void setSync (bool on) { if (sync.exchange (on) != on) { armed = false; } }
    void preview (Loop l) { const juce::SpinLock::ScopedLockType s (lock); std::swap (once, l); onceAt = 0; onceOn = true; onceOff = true; }
    void audition (std::vector<int> p, int v) { const juce::SpinLock::ScopedLockType s (lock); std::swap (want, p); wantV = v; wantNew = true; }
    void setPads (std::shared_ptr<const Pads> m)
    {
        old.push_back (m);                              // kept here, so that the audio thread never frees one
        { const juce::SpinLock::ScopedLockType s (lock); pads.swap (m); newPads = true; }
        m.reset(); std::erase_if (old, [] (auto& x) { return x.use_count() == 1; });     // (only pads hands them out, so what is held here alone stays alone)
    }
    void learn (int what) { learning = what; }          // 1 the first trigger key, 2 the kick, 3 the snare
    void listen (bool on) { listening = on; }
    void ear (bool on) { earAt = on ? juce::jmax ((juce::uint32) 1, juce::Time::getMillisecondCounter()) : 0; }   // ear training answers: the page repeats it, and it ends by itself when the page is gone
    // some hosts stop calling a plugin while nothing plays: then the song is not running either
    bool hostRuns() const { return hostPlays && juce::Time::getMillisecondCounter() - lastCall < 400; }
    void idle() { hostPlays = false; quiet = true; }     // the host switched it off: what sounded is ended with its next call
    void panic() { armed = false; quiet = true; }

    std::atomic<bool> armed { false }, sync { true }, hostPlays { false }, running { false };
    std::atomic<double> bpm { 120 }, pos { 0 };         // pos: beats from the start of the loop, for the page's playhead
    std::atomic<int> mark { -1 };
    std::atomic<juce::uint32> lastCall { 0 };

    void prepare (double sr) { rate = sr > 0 ? sr : 44100; expected = -1e18; out.ensureSize (1 << 16); kept.reserve (1 << 14); }

    // ---- the audio thread
    void process (juce::MidiBuffer& midi, int n, const juce::Optional<juce::AudioPlayHead::PositionInfo>& at)
    {
        lastCall = juce::Time::getMillisecondCounter(); n = juce::jmax (0, n);
        const juce::SpinLock::ScopedLockType s (lock);
        out.clear(); shift = 0;                         // (kept between calls: no memory is asked for here once it has grown)
        double song = 0, left = 0, right = 0; bool plays = false;     // left, right: the project's cycle, while it is on
        // (a number that is none, or a tempo beyond all music, is not followed: the loops below would never end)
        if (at) { if (at->getIsLooping()) if (auto c = at->getLoopPoints()) if (c->ppqEnd - c->ppqStart > 0.01 && std::isfinite (c->ppqStart) && std::isfinite (c->ppqEnd)) { left = c->ppqStart; right = c->ppqEnd; } if (auto b = at->getBpm()) if (*b > 0 && *b < 100000) bpm = *b; plays = at->getIsPlaying(); if (auto q = at->getPpqPosition(); q && std::isfinite (*q)) song = *q; else plays = false; }
        hostPlays = plays;
        const double step = bpm / 60.0 / rate;          // beats in a sample
        // a host's rounded clock may name the cycle's end itself where the cycle turns: the block is already at its beginning
        if (plays && right > left && song >= right && song - right < step && std::abs (song - ahead) < step * 2) song = left + (song - right);
        ahead = plays ? song + n * step : -1e18;

        if (quiet.exchange (false))
        {
            release (out, 0, seqOn); wheelsTo (out, 0, nullptr, 0); release (out, 0, onceSet); release (out, 0, handOn); for (int c = 1; c <= 16; ++c) out.addEvent (juce::MidiMessage::allNotesOff (c), 0);
            for (auto& h : hands) if (h.key >= 0) let (out, 0, h.key); release (out, 0, thruSet); count.fill (0); latched = -1; onceOn = false; join = true;
            if (modsHeld != 0) tell ({ mods, 0 }); modsHeld = 0; modKey.fill (-1);     // (the page would go on showing a modifier whose key is not followed any more)
        }
        if (latched >= 0 && earLive()) { let (out, 0, latched); latched = -1; }     // a latched chord would sound under every answer
        if (newPads) { newPads = false; swapped (out); }
        if (wantNew) { wantNew = false; release (out, 0, handOn); for (int p : want) on (out, 0, p, pads->plain (p, wantV), handOn); }

        turn = plays && right > left ? left : 1e18;
        // The block goes by in the order of its time: the song and the held rhythms up to each key, then the key.
        // (All keys first and the song after them got the count of a note wrong that both play: a note-on twice, or the song's note ended by the key.)
        // Where the project's cycle ends inside the block, the rest of the block is already its beginning.
        int done = 0;
        auto until = [&] (int w)
        {
            while (w > done)
            {
                int k = w - done; const bool turns = plays && right > left && song < right && song + k * step > right - 1e-9;
                if (turns) k = juce::jlimit (1, k, (int) std::ceil ((right - song) / step - 1e-6));
                edge = turns ? right : 1e18; span (done, k, song, plays, step); done += k; song += k * step;
                if (turns && song > right - 1e-6 * step) song = left + std::fmod (juce::jmax (0.0, song - right), right - left);
            }
        };
        for (const auto m : midi)
        {
            const auto e = m.getMessage(); const int w = juce::jlimit (0, juce::jmax (0, n - 1), m.samplePosition);
            if (! e.isNoteOnOrOff()) { out.addEvent (e, w); continue; }
            until (w);
            key (out, w, e.getNoteNumber(), e.isNoteOn() ? e.getVelocity() : 0);
        }
        until (n);
        midi.clear(); midi.addEvents (out, 0, -1, 0);
    }

private:
    using Set = std::array<bool, Loop::codes>;
    juce::SpinLock lock; juce::MidiBuffer out; int shift = 0;      // shift: where in the block the piece that is played now begins
    Loop loop, once; double rate = 44100, turn = 1e18, edge = 1e18, ahead = -1e18, free = 0, expected = -1e18, onceAt = 0;
    bool fresh = false, join = true, onceOn = false, onceOff = false, wantNew = false, newPads = false; std::atomic<bool> repeat { true }, quiet { false };
    std::vector<int> want; int wantV = 100;
    std::shared_ptr<const Pads> pads = std::make_shared<Pads>(); std::vector<std::shared_ptr<const Pads>> old { pads };
    Set seqOn {}, onceSet {}, handOn {}, thruSet {};
    std::array<int, Loop::codes> count {};                     // how many parts hold a note: it ends when the last one lets go
    struct Kept { int s, k, p, v; }; std::vector<Kept> kept; bool piece = false;     // the notes of the piece that is played now

    struct Hand { int key = -1, pad = 0, vel = 100; bool fresh = false; std::shared_ptr<const Pads> map; Set on {}; const Pads::Pad& what() const { return map->pads[(size_t) pad]; } };
    std::array<Hand, 24> hands;                         // the trigger keys that sound
    int latched = -1, modsHeld = 0; double keyPos = 0, keyExpected = -1e18; bool keySong = false;
    std::array<bool, 128> swallow {}, earHeld {}; std::array<signed char, 128> modKey = [] { std::array<signed char, 128> a; a.fill (-1); return a; }();     // modKey: the modifier a held black key stands for
    int modMask() const { int m = 0; for (auto k : modKey) if (k >= 0) m |= 1 << k; return m; }
    std::atomic<int> learning { 0 }; std::atomic<bool> listening { false }; std::atomic<juce::uint32> earAt { 0 };
    juce::AbstractFifo fifo { 512 }; std::array<News, 512> news;
    void tell (News n) { int s1, l1, s2, l2; fifo.prepareToWrite (1, s1, l1, s2, l2); if (l1 > 0) { news[(size_t) s1] = n; fifo.finishedWrite (1); } }

    static int channel (int p) { return Loop::channel (p); }
    static int sample (double beats, double step, int n) { return juce::jlimit (0, juce::jmax (0, n - 1), (int) std::floor (beats / step + 1e-6)); }
    void on (juce::MidiBuffer& o, int s, int p, int v, Set& w) { if (w[(size_t) p]) off (o, s, p, w); w[(size_t) p] = true; put (o, s, p, v); }
    void off (juce::MidiBuffer& o, int s, int p, Set& w) { if (! w[(size_t) p]) return; w[(size_t) p] = false; put (o, s, p, 0); }
    // A note goes out (v 0: its end). Inside a piece of the block the parts are worked through one after the other, each to the piece's end: their notes are kept
    // and counted in the order of their time when the piece is done. (Counted as they came, a note that two parts play was ended by the one while the other held it, or it stayed.)
    void put (juce::MidiBuffer& o, int s, int p, int v)
    {
        if (piece) { kept.push_back ({ s, (int) kept.size(), p, v }); return; }
        if (p < 0) { o.addEvent (juce::MidiMessage::pitchWheel (-p, v), s + shift); return; }     // (the wheel of channel -p)
        if (v > 0) { if (count[(size_t) p]++ > 0) o.addEvent (juce::MidiMessage::noteOff (channel (p), p & 127), s + shift); o.addEvent (juce::MidiMessage::noteOn (channel (p), p & 127, (juce::uint8) v), s + shift); }
        else if (! (count[(size_t) p] > 0 && --count[(size_t) p] > 0)) o.addEvent (juce::MidiMessage::noteOff (channel (p), p & 127), s + shift);
    }
    // the pitch wheel of a channel, only where it moves. A wheel that is left somewhere would put everything that follows out of tune: it goes back to the middle wherever the song stops
    std::array<int, 17> wheels = [] { std::array<int, 17> a; a.fill (8192); return a; }();
    void wheel (juce::MidiBuffer& o, int s, int ch, int v) { if (wheels[(size_t) ch] != v) { wheels[(size_t) ch] = v; put (o, s, -ch, v); } }
    void wheelsTo (juce::MidiBuffer& o, int s, const Loop* l, double at) { for (int c = 1; c <= 16; ++c) wheel (o, s, c, l != nullptr ? l->wheel (c, at) : 8192); }
    void release (juce::MidiBuffer& o, int s, Set& w) { for (int p = 0; p < (int) w.size(); ++p) off (o, s, p, w); }
    // the first sample after the project's cycle turned is up to one sample past its beginning: a note right on the beginning is still to come
    double past (double from, double step) const { const double d = from - turn; return d > 0 && d < step * 1.5 ? d : 0; }
    // ends what the loop does not hold at this place
    void leave (juce::MidiBuffer& o, int s, Set& w, const Loop& l, double at) { for (int p = 0; p < (int) w.size(); ++p) if (w[(size_t) p] && ! l.sounds (p, at)) off (o, s, p, w); }
    // a piece of the block, n samples from `begin` on: the song, the rhythms under held keys, a clicked preview
    void span (int begin, int n, double song, bool plays, double step)
    {
        shift = begin; piece = true;
        // a host with slow instruments (Odin in Nuendo) begins about a tenth of a second early, before bar 1 too: nothing belongs there yet
        int skip = 0; if (plays && song < 0) { skip = juce::jmin (n, (int) std::ceil (-song / step - 1e-6)); song += skip * step; }
        const bool go = armed && loop.total > 0 && (! sync || (plays && skip < n));
        if (! go) { if (running) { release (out, 0, seqOn); wheelsTo (out, 0, nullptr, 0); running = false; mark = -1; } join = true; }
        else
        {
            const double from = sync ? song : free;
            double late = sync ? loop.off (from, expected) : 0;
            if (std::abs (late) > juce::jmax (0.002, step * 4)) join = true;     // the song jumped or began somewhere else
            if (join) late = sync ? past (from, step) : 0;     // (otherwise the piece goes on exactly where the last one ended: a host's clock is rounded, and a note between the two would be left out or come twice)
            const double ph = loop.wrap (from - late), tail = juce::jmax (0.05, bpm / 60.0 * 0.25);     // (started just before a chord: the last quarter second of the one before is left out)
            if (! sync) skip = 0;
            // after a jump only what does not belong there ends: a note of the new place that sounds already (it began a moment ago) goes on
            if (join || fresh) wheelsTo (out, join ? skip : 0, &loop, ph);
            if (join) { leave (out, 0, seqOn, loop, ph); for (auto& e : loop.notes) if (e.a < ph - 1e-6 && e.z > ph + tail && ! seqOn[(size_t) e.p]) on (out, skip, e.p, e.v, seqOn); }
            else if (fresh) leave (out, 0, seqOn, loop, ph);     // changed while it plays
            join = fresh = false; running = true;
            // (a piece that reaches the cycle's end stops there: a note right on the end belongs to the bar that is never reached)
            const double end = juce::jmin (from + (n - skip) * step, sync ? edge : 1e18); double a = ph, left = end - from + late, base = skip * step - late; const bool some = left > 0;
            while (left > 1e-12)
            {
                const double z = juce::jmin (a + left, loop.total); emit (loop, a, z, base, step, n, out, seqOn);
                base += z - a; left -= z - a; a = 0;
                if (z >= loop.total - 1e-12 && ! sync && ! repeat) { release (out, sample (base, step, n), seqOn); armed = false; break; }
                if (z >= loop.total - 1e-12) continue;
                break;
            }
            expected = some ? end : from - late; free = end; const double now = loop.wrap (end); pos = now;
            int k = 0; while (k + 1 < (int) loop.marks.size() && loop.marks[(size_t) k + 1] <= now + 1e-6) ++k; mark = k;
        }
        rhythms (out, n, step, sync && plays && skip < n, song, skip);
        if (onceOff) { onceOff = false; release (out, 0, onceSet); }
        if (onceOn)
        {
            emit (once, onceAt, onceAt + n * step, 0, step, n, out, onceSet); onceAt += n * step;
            if (onceAt >= once.total) { release (out, n - 1, onceSet); onceOn = false; }
        }
        piece = false; std::sort (kept.begin(), kept.end(), [] (const Kept& x, const Kept& y) { return x.s != y.s ? x.s < y.s : x.k < y.k; });
        for (auto& e : kept) put (out, e.s, e.p, e.v);
        kept.clear(); shift = 0;
    }
    void emit (const Loop& l, double a, double z, double base, double step, int n, juce::MidiBuffer& o, Set& w)
    {
        for (auto b = std::lower_bound (l.bends.begin(), l.bends.end(), a - 1e-9, [] (const Loop::Bend& e, double t) { return e.t < t; }); b != l.bends.end() && b->t < z - 1e-9; ++b) wheel (o, sample (base + b->t - a, step, n), b->ch, b->v);
        auto it = std::lower_bound (l.evs.begin(), l.evs.end(), a - 1e-9, [] (const Loop::Ev& e, double t) { return e.t < t; });
        for (; it != l.evs.end() && it->t < z - 1e-9; ++it) { const int s = sample (base + it->t - a, step, n); if (it->v) on (o, s, it->p, it->v, w); else off (o, s, it->p, w); }
    }
    // ---- the keyboard, by the rules of max.js
    static void drop (Hand& h) { h.key = -1; h.map = nullptr; h.on.fill (false); }
    Hand* find (int key) { for (auto& h : hands) if (h.key == key) return &h; return nullptr; }
    bool earLive() { const auto t = earAt.load(); return t != 0 && juce::Time::getMillisecondCounter() - t < 3000; }
    void sound (juce::MidiBuffer& o, int s, Hand& h)
    {
        const auto& p = h.what(); h.fresh = p.loops;
        if (! p.loops) for (int q : h.map->layer (p, h.vel)) on (o, s, q, h.map->plain (q, h.vel), h.on);
    }
    void press (juce::MidiBuffer& o, int s, int key, int pad, int v)
    {
        auto* h = find (-1); if (h == nullptr) return;
        if (pads->pads[(size_t) pad].loops && ! looping()) { keyPos = -1; }     // the first rhythm under a key starts its own clock (when it does not follow the song)
        h->key = key; h->pad = pad; h->vel = v; h->map = pads; sound (o, s, *h); tell ({ trig, pad, 1 });
    }
    void let (juce::MidiBuffer& o, int s, int key) { if (auto* h = find (key)) { release (o, s, h->on); tell ({ trig, h->pad, 0 }); drop (*h); } }
    bool looping() const { for (auto& h : hands) if (h.key >= 0 && h.what().loops) return true; return false; }
    // new trigger keys: what sounds stays as it is, except after a modifier (again): then it is voiced anew at once
    void swapped (juce::MidiBuffer& o)
    {
        if (latched >= 0 && ! pads->latch) { let (o, 0, latched); latched = -1; }
        if (! pads->modsOn) { modsHeld = 0; modKey.fill (-1); }
        if (pads->again) for (auto& h : hands) if (h.key >= 0) if (const int k = pads->padOf[(size_t) h.key]; k >= 0) { release (o, 0, h.on); h.pad = k; h.map = pads; sound (o, 0, h); }
    }
    void key (juce::MidiBuffer& o, int s, int k, int v)
    {
        const auto i = (size_t) k;
        if (v > 0) if (const int m = learning.exchange (0); m > 0) { swallow[i] = true; tell ({ noteIn, k, v, learnKind }); if (m > 1) tell ({ drumNote, m, k }); else tell ({ learned, k }); return; }
        if (v == 0 && swallow[i]) { swallow[i] = false; return; }
        if (listening) tell ({ liveIn, k, v });
        // ear training is answered on the keyboard: the key goes to the instrument as it was played, and to the page
        if (v == 0 && earHeld[i]) { earHeld[i] = false; off (o, s, k, thruSet); if (earLive()) tell ({ earNote, k, 0 }); return; }
        if (v > 0 && earHeld[i]) { earHeld[i] = false; off (o, s, k, thruSet); }     // the same key again with no note-off in between: what it held ends first, or its note-off would be taken for the answer's and the chord would stay
        if (v > 0 && earLive())
        {
            if (latched >= 0) { let (o, s, latched); latched = -1; } let (o, s, k);
            earHeld[i] = true; on (o, s, k, v, thruSet); tell ({ earNote, k, v }); tell ({ noteIn, k, v, answer }); return;
        }
        if (v == 0 && thruSet[i]) { off (o, s, k, thruSet); if (find (k) == nullptr) return; }
        // a black key between the trigger keys: changes the chord while it is held. The page works out the new chord. Two keys may stand for the same modifier (one in each octave)
        if (v == 0 && modKey[i] >= 0) { modKey[i] = -1; if (const int all = modMask(); all != modsHeld) tell ({ mods, modsHeld = all }); return; }
        if (pads->on && pads->modsOn && pads->modOf[i] >= 0)
        {
            if (v > 0) { const int m = pads->modOf[i]; modKey[i] = (signed char) m; tell ({ noteIn, k, v, mod, m }); if (const int all = modMask(); all != modsHeld) tell ({ mods, modsHeld = all }); }
            return;
        }
        if (const int pad = pads->on ? pads->padOf[i] : -1; pad >= 0)
        {
            if (v > 0)
            {
                if (pads->latch && latched == k) { let (o, s, k); latched = -1; tell ({ noteIn, k, v, unlatched }); return; }    // the same key again: stop
                if (pads->latch && latched >= 0) let (o, s, latched);
                let (o, s, k); press (o, s, k, pad, v); if (pads->latch) latched = k;
                tell ({ noteIn, k, v, pads->latch ? latchedKind : slot, pad + 1 });
            }
            else if (! (pads->latch && latched == k)) let (o, s, k);
            return;
        }
        if (v == 0) { if (! (pads->latch && latched == k)) let (o, s, k); return; }
        tell ({ noteIn, k, v, pads->thru ? through : ignored });
        if (pads->thru) on (o, s, k, v, thruSet);
    }
    // the rhythms and arps under held keys: on the song's beats while it plays (with Sync), otherwise on a clock that starts with the first key
    void rhythms (juce::MidiBuffer& o, int n, double step, bool withSong, double song, int skip)
    {
        if (! looping()) { keyExpected = -1e18; keyPos = -1; return; }
        bool again = withSong != keySong; keySong = withSong; const double was = keyExpected;
        const double end = withSong ? juce::jmin (song + (n - skip) * step, edge) : 0;
        if (withSong) keyExpected = end < was && was - end < juce::jmax (0.002, step * 4) ? was : end;     // (a piece that ends before the last one did plays nothing, and the next goes on from there)
        else { keyExpected = -1e18; skip = 0; }
        if (! withSong && (keyPos < 0 || again)) keyPos = 0;     // (a key begins a piece of the block: the clock starts with it, to the sample)
        const double base = withSong ? song - skip * step : keyPos;     // the beat at the block's first sample
        for (auto& h : hands)
        {
            if (h.key < 0 || ! h.what().loops) continue;
            const auto& pad = h.what(); const auto& l = pad.loop; const int s = skip; if (s >= n) continue;
            double at = l.wrap (base + s * step); if (l.total - at < 1e-7) at = 0;
            auto vel = [&] (int p, int v) { return h.map->inLoop (pad, p, v, h.vel); };
            double late = withSong && ! h.fresh && ! again ? l.off (song, was) : 0; const bool jumped = std::abs (late) > juce::jmax (0.002, step * 4);
            if (jumped) { late = past (song, step); at = l.wrap (base + s * step - late); } else if (h.fresh || again) late = 0;
            if (h.fresh || again || jumped) { leave (o, s, h.on, l, at); for (auto& e : l.notes) if (e.a < at - 1e-6 && e.z > at + 0.05 && ! h.on[(size_t) e.p]) on (o, s, e.p, vel (e.p, e.v), h.on); }
            at = l.wrap (base + s * step - late);     // (on from where the last piece ended, as the song)
            h.fresh = false; double left = (withSong ? end - song : n * step) + late, done = s * step - late;
            while (left > 1e-12)
            {
                const double z = juce::jmin (at + left, l.total);
                auto it = std::lower_bound (l.evs.begin(), l.evs.end(), at - 1e-9, [] (const Loop::Ev& e, double t) { return e.t < t; });
                for (; it != l.evs.end() && it->t < z - 1e-9; ++it) { const int w = sample (done + it->t - at, step, n); if (it->v) on (o, w, it->p, vel (it->p, it->v), h.on); else off (o, w, it->p, h.on); }
                done += z - at; left -= z - at; at = 0;
            }
        }
        if (! withSong) keyPos = base + n * step;
    }
};
