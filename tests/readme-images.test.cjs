'use strict';
// Audit 2026-12-04 P2: README images weighed ~1.1 MB (HACS renders the README).
// Budget: at most 400 KB of local images, all referenced files present, and
// screenshot provenance hashes describing the published files.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const BUDGET=400*1024;
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

function localImages(){
 const readme=fs.readFileSync('README.md','utf8');
 const refs=[...readme.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g),...readme.matchAll(/<img[^>]+src="([^"]+)"/g)].map(match=>match[1]);
 return [...new Set(refs.filter(ref=>!/^[a-z]+:/i.test(ref)))];
}

test('README local images exist and stay within 400 KB in total',()=>{
 const images=localImages();
 assert.ok(images.length>0);
 let total=0;
 for(const image of images){assert.ok(fs.existsSync(image),image);total+=fs.statSync(image).size;}
 assert.ok(total<=BUDGET,`README images ${Math.round(total/1024)} KB > 400 KB`);
});

test('earlier 4.2/4.3 reference sections are gone from the README',()=>{
 const readme=fs.readFileSync('README.md','utf8');
 assert.doesNotMatch(readme,/Earlier 4\.[23]/);
 for(const image of ['card-main-light.png','card-main-dark.png','export-flow-4.3-native.png'])assert.equal(localImages().some(ref=>ref.endsWith(image)),false,image);
});

test('screenshot provenance hashes match the published README images',()=>{
 const v53=JSON.parse(fs.readFileSync('docs/screenshots/native-v53-provenance.json','utf8'));
 for(const image of v53.images)assert.equal(sha(image.image),image.sha256,image.image);
 const synthetic=JSON.parse(fs.readFileSync('docs/screenshots/provenance.json','utf8'));
 // 4.5.0 card sizes: synthetic captures from a separate test Home Assistant.
 const sizes=JSON.parse(fs.readFileSync('docs/screenshots/card-sizes-4.5-provenance.json','utf8'));
 assert.equal(sizes.synthetic,true);
 for(const image of sizes.images)assert.equal(sha(image.image),image.sha256,image.image);
 const comparison='docs/screenshots/snapshot-comparison.png';
 assert.equal(sha(comparison),synthetic.files[comparison]);
 for(const image of localImages())if(image.startsWith('docs/screenshots/'))assert.ok(
  v53.images.some(entry=>entry.image===image)||Object.hasOwn(synthetic.files,image)||sizes.images.some(entry=>entry.image===image)||path.basename(image).startsWith('newer-data'),`${image} has provenance`);
});
