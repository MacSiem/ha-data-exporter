'use strict';
// 4.5.0: one version in the file header, the console banner and the CHANGELOG.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('header, console banner and newest CHANGELOG entry carry the same version',()=>{
  const card=fs.readFileSync('ha-data-exporter.js','utf8');
  const header=card.split('\n')[0].match(/ha-data-exporter v(\d+\.\d+\.\d+) \((\d{4}-\d{2}-\d{2})\)/);
  const banner=card.match(/HA-DATA-EXPORTER  %c v(\d+\.\d+\.\d+) /);
  const log=fs.readFileSync('CHANGELOG.md','utf8').match(/^## (\d+\.\d+\.\d+) \((\d{4}-\d{2}-\d{2})\)/m);
  assert.ok(header&&banner&&log);
  assert.equal(banner[1],header[1]);assert.equal(log[1],header[1]);assert.equal(log[2],header[2]);
  assert.equal(header[1],'4.5.1');
  assert.equal((card.match(/HA-DATA-EXPORTER  %c v/g)||[]).length,1,'one banner');
});
