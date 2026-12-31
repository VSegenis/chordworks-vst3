# ChordWorks: chord, guitar, bass and drum MIDI plugin (VST3)

**[Download the free beta for Mac and Windows](https://github.com/VSegenis/chordworks-vst3/releases)** · [User manual (PDF)](https://vsegenis.github.io/chordworks-manual/ChordWorks-User-Manual.pdf) · [Ableton Live version](https://maxforlive.com/library/device/18060)

[![Watch the intro video (1:35): ChordWorks in Nuendo and Ableton Live](images/video.png)](https://www.youtube.com/watch?v=ss231FHI1sM)

*Intro video (1:35): the plugin in Nuendo, then the device in Ableton Live*

**New in 0.24:** [the lead players, playing a synth over a trance track (video, 1:35)](https://www.youtube.com/watch?v=zkVCkf7Y7b4)

ChordWorks is a chord and composition tool. Find chords, shape how they are voiced and played, add guitar, bass, drums, melody and arpeggios, arrange it all into a song, and learn the theory behind it as you go. It makes MIDI only: the sounds come from your own instruments.

This is the VST®3 version of the [ChordWorks device for Ableton Live](https://maxforlive.com/library/device/18060). It is a **free beta**. If something breaks or sounds wrong, please [open an issue](https://github.com/VSegenis/chordworks-vst3/issues) and say which music program you use and what you did.

![ChordWorks, the Chords page](images/chords.png)

## You need
- **Mac:** an Apple chip (M1 or newer), macOS 12 or newer. No Intel Macs.
- **Windows:** Windows 10 or 11, 64-bit. This version is new: please [tell how it goes](https://github.com/VSegenis/chordworks-vst3/issues).
- A program that loads VST3 instruments and passes MIDI between plugins. Tried in **Nuendo 15** and **FL Studio 2026** on the Mac, and in **Reaper 7** on Windows. Cubase should work like Nuendo, but it has not been tried.
- For Ableton Live, use the [Max for Live device](https://maxforlive.com/library/device/18060) instead.

## Install
### Mac
1. Download the `mac` zip from the [latest release](https://github.com/VSegenis/chordworks-vst3/releases) and open it.
2. Close your music program, and put `ChordWorks.vst3` in `~/Library/Audio/Plug-Ins/VST3` (Finder: Go > Go to Folder).
3. Open your music program. ChordWorks is listed as an instrument.

**macOS will probably block it the first time**, because this beta is not signed with a paid Apple developer account. Close the message, open System Settings > Privacy & Security, choose *Open Anyway* next to ChordWorks, and start your music program again.

### Windows
1. Download the `windows` zip from the [latest release](https://github.com/VSegenis/chordworks-vst3/releases) and unpack it.
2. Close your music program, and copy the whole `ChordWorks.vst3` folder into `C:\Program Files\Common Files\VST3`.
3. Open your music program and let it scan its plugins. ChordWorks is listed as an instrument.

If it is not listed, right-click the downloaded zip, choose *Properties*, tick *Unblock*, unpack it again and copy the folder again.

`INSTALL.txt` in the download has the first steps for Nuendo, Cubase and FL Studio, and for Reaper in the Windows one. The [user manual (PDF)](https://vsegenis.github.io/chordworks-manual/ChordWorks-User-Manual.pdf) is written for the Live version; the window is the same.

## What is in it
![ChordWorks, the Guitar tab](images/guitar.png)

- 74 chord templates by genre, a progression generator, 8 voicing styles with voice leading, and a "Why?" that explains each chord
- "Idea": a full loop in one click
- Guitar in 40 styles, 36 ready-made riffs and a riff editor. One click turns a riff into an open chorus or a half-time breakdown, and a second guitar plays along in harmony (thirds, fifths, sixths, an octave up), doubles the first, or has a part of its own. It can send the articulation and string notes of Odin 3 and Odin X
- Lead guitar in 15 styles, from metal solos and blues to pop hooks, soul, jazz and country, with bends, slides and vibrato. It plays throughout, answers the melody or adds fills, and a second lead joins in harmony or takes turns. Works with a synth too. Paint your own line on a grid, or start from one of 35 line-ups
- A bass guitar player in 12 feels, plus synth basses. It can send the articulations of EZbass and the SubMission Audio basses
- 35 drum grooves with fills, dragged out as MIDI, with drum maps for General MIDI and EZdrummer 3
- 17 two-hand piano styles, melodies, and an arpeggiator with its own step sequencer
- Song sections, odd meters and song analysis
- Ear training, composing challenges and a circle of fifths

![ChordWorks, the Drums tab](images/drums.png)

## Good to know
- Each part has its own MIDI channel: 1 chords, 2 bass, 3 melody or arp, 4 guitar, 5 second guitar, 6 lead guitar, 7 second lead.
- Press Play in ChordWorks first, then in your music program.
- Drums are dragged into the project, not played live.
- Not in the plugin: writing clips by itself (drag them instead), reading MIDI from the project, and following the project's key.

## Source code
ChordWorks is open source under the [GNU Affero General Public License, version 3](LICENSE) (AGPL-3.0-only). In short: you may use, study, change and share it, also for money. If you pass it on, changed or not, or let others use a changed version over a network, you have to offer its source under the same licence. The songs you make with it are yours.

| Folder | What is in it |
|---|---|
| `src/` | The window and everything musical, in plain JavaScript: `engine.js` (theory, chords, ear training), `rhythm.js` (rhythms, piano, guitar, bass, drums), `melody.js`, `modulation.js`, `detect.js`, `ui.js` |
| `vst/` | The plugin around it, in C++ with [JUCE](https://juce.com): the window, the player that keeps time (`Sequencer.h`) and dragging files out |
| `tests/` | Checks for the page. `vst/test/` has a small host that loads the finished plugin and checks what comes out |

[BUILDING.md](BUILDING.md) tells how to build and test it. If you publish a version of your own, give it another name and its own plugin codes, so that it does not take the place of this one in people's projects.

VST is a registered trademark of Steinberg Media Technologies GmbH. ChordWorks is not connected to the makers of the plugins and programs named here; the names belong to their owners. Licences of the parts made by others are in the download.
