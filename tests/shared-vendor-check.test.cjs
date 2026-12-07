'use strict';
// S2 (ha-tools-shared): the shared modules embedded in ha-data-exporter.js must be
// byte-equal to the reviewed shared/ sources. 4.4.1 shipped an edited export block
// without its shared/ source, so this check failed; CI now runs it as well.
const test=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');

test('vendored shared blocks match shared/ sources and provenance (sync_export_factories --check)',()=>{
  const out=execFileSync('python3',['scripts/sync_export_factories.py','--check'],{encoding:'utf8'});
  assert.match(out,/matched/);
});

test('CI runs the vendored-module check',()=>{
  assert.match(fs.readFileSync('.github/workflows/validate.yml','utf8'),/sync_export_factories\.py --check/);
});

test('ui module carries the canonical sourceSummary and the export checkbox accent',()=>{
  const card=fs.readFileSync('ha-data-exporter.js','utf8');
  assert.match(card,/return \{ status, statusHtml, sourceSummary, css, primaryColors, applyTheme \};/);
  assert.match(card,/input\[type=checkbox\] \{ accent-color:var\(--ht-export-accent,#0369a1\)/);
});
