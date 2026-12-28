#!/bin/zsh
# ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
# Mac: builds the plugin and checks it in a small host of its own
cd "$(dirname "$0")"; [[ -f ../dist/ChordWorks.html ]] || python3 ../build.py || exit 1
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release > /dev/null || exit 1
cmake --build build --target ChordWorks_VST3 ChordWorksHostTest -j 4 > build/make.log 2>&1 || { grep error build/make.log; exit 1; }
# the build adds moduleinfo.json after it has signed, which breaks the signature: sign again
P="$PWD/build/ChordWorks_artefacts/Release/VST3/ChordWorks.vst3"; codesign --force --deep --sign - "$P" 2>/dev/null; codesign --verify --deep --strict "$P" || exit 1
perl -e 'alarm 240; exec @ARGV' build/ChordWorksHostTest_artefacts/Release/ChordWorksHostTest.app/Contents/MacOS/ChordWorksHostTest "$P" "$PWD/build/window.png" > build/test.log 2>&1   # (a hang ends after four minutes, as a failure)
grep -E 'FAIL|passed' build/test.log || { echo "no result: see vst/build/test.log"; exit 1; }
grep -q ' passed, 0 failed' build/test.log
