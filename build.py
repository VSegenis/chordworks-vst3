#!/usr/bin/env python3
# ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
"""Puts src/ together into one page, dist/ChordWorks.html: the plugin's window. Open it in a browser to try it without a music program."""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
rd = lambda n: open(os.path.join(HERE, 'src', n), encoding='utf-8').read()
html = rd('index.html').replace('/*CSS*/', rd('style.css')).replace('/*ENGINE*/', rd('engine.js')).replace('/*MELODY*/', rd('melody.js')).replace('/*MODULATION*/', rd('modulation.js')).replace('/*RHYTHM*/', rd('rhythm.js')).replace('/*DETECT*/', rd('detect.js')).replace('/*UI*/', rd('ui.js'))
os.makedirs(os.path.join(HERE, 'dist'), exist_ok=True)
open(os.path.join(HERE, 'dist', 'ChordWorks.html'), 'w', encoding='utf-8', newline='\n').write(html)
print('built dist/ChordWorks.html,', len(html), 'characters')
