// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
// Runs the tests of the page (Node 16 or newer, nothing to install):   node tests/run.js [-j how many at a time] [names]
'use strict';
const {spawn} = require('child_process'), fs = require('fs'), a = process.argv.slice(2); let jobs = 2; const only = [];
while (a.length) { const x = a.shift(); if (x === '-j') jobs = Math.max(1, +a.shift() || 1); else only.push(x); }
const list = fs.readdirSync(__dirname).filter(f => f.endsWith('.js') && !/^(run|page|page_strict)\.js$/.test(f) && (!only.length || only.includes(f.slice(0, -3)))), total = list.length; let bad = 0, on = 0;
const next = () => { while (on < jobs && list.length) { const f = list.shift(), p = spawn(process.execPath, [f], {cwd: __dirname}); let out = ''; on++; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  p.on('close', code => { const l = out.trim().split('\n'), ok = code === 0 && l.some(x => /\b0 failed|\bfailed 0\b/.test(x)) && !/^FAIL/m.test(out); if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + f.padEnd(18) + l.slice(ok ? -1 : -12).join('\n     ').slice(0, 1500)); on--; next(); }); }
  if (!on && !list.length) { console.log((total - bad) + ' of ' + total + ' passed'); process.exit(bad || !total ? 1 : 0); } };
next();
