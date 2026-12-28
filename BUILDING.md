# Building ChordWorks

You need Python 3, CMake 3.22 or newer, git, and Node 16 or newer for the page's tests.

## The page
```
python3 build.py
```
makes `dist/ChordWorks.html` from `src/`. Open it in a browser to try most of ChordWorks without a music program. There is nothing to install.

```
node tests/run.js
```
checks it.

## The plugin
JUCE goes into `vst/JUCE`:
```
git clone --depth 1 --branch 9.0.7 https://github.com/juce-framework/JUCE.git vst/JUCE
```

**Mac** (Apple chip, Xcode command line tools):
```
zsh vst/test.sh
```
builds the plugin and checks it. It is then in `vst/build/ChordWorks_artefacts/Release/VST3`.

**Windows** (Visual Studio 2022 with C++), in PowerShell:
```
python build.py
nuget install Microsoft.Web.WebView2 -Version 1.0.3485.44 -OutputDirectory vst/pkg
cmake -S vst -B vst/build -A x64 -DJUCE_WEBVIEW2_PACKAGE_LOCATION="$PWD/vst/pkg"
cmake --build vst/build --config Release --target ChordWorks_VST3 --parallel
```
`.github/workflows/build.yml` does the same on GitHub for both systems and runs all tests.

## How it fits together
The plugin's window is the page. The page works out every note of the song and hands the finished list to the plugin; `vst/src/Sequencer.h` plays it in time with the project, so the music goes on when the window is closed. The two talk through `window.max`: the page also runs as a Max for Live device, which is not part of this repository. Comments that name max.js or the Max patch mean that device.

Notes carry a part with them: chords, bass, melody, guitar and second guitar leave the plugin on MIDI channels 1 to 5.
