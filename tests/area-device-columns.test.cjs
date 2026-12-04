'use strict';
// Audit 2026-12-04 P2: Area and Device (issue #1) are ordinary columns in
// "Columns and format"; they no longer require "Include reviewed private fields".
const installNativeDialog=require('./helpers/native-dialog.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const tick=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
const OPT_IN=['device_id','device_name','area_id','area_name'];

function fixture({areaName='Office',deviceName='Desk Lamp'}={}){
 const dom=new JSDOM('',{runScripts:'dangerously',url:'https://local.invalid/',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
 installNativeDialog(dom.window);
 dom.window.Blob=class{constructor(parts,options){this.parts=parts;this.type=options?.type;}async text(){return this.parts.join('');}};
 dom.window.eval(fs.readFileSync('ha-data-exporter.js','utf8'));
 const card=dom.window.document.createElement('ha-data-exporter');card.setConfig({show_support:false,show_help:false});dom.window.document.body.append(card);
 const states={
  'sensor.desk_power':{state:'12',last_changed:'2026-12-04T10:00:00Z',attributes:{friendly_name:'Desk power private name'}},
  'sensor.orphan':{state:'3',attributes:{friendly_name:'Orphan'}},
 };
 const calls=[];
 const registry={'config/entity_registry/list':[{entity_id:'sensor.desk_power',device_id:'dev1',area_id:null},{entity_id:'sensor.orphan',device_id:null,area_id:null}],
  'config/device_registry/list':[{id:'dev1',name:deviceName,area_id:'office',configuration_url:'https://CANARY-CONFIG.invalid'}],
  'config/area_registry/list':[{area_id:'office',name:areaName}]};
 const connection={connected:true,addEventListener(){},removeEventListener(){}};
 // A household (non-admin) user: the card never substitutes another account.
 const hass={language:'en',user:{id:'household',is_admin:false},connection,states,callWS:async({type})=>{calls.push(type);return registry[type];}};
 card.hass=hass;
 const root=card.shadowRoot;
 const dialog=()=>root.querySelector('[data-ha-tools-export]')?.shadowRoot;
 const node=key=>dialog()?.querySelector(`[data-export="${key}"]`);
 const openColumns=()=>{const d=root.getElementById('exportColumns');d.open=true;d.dispatchEvent(new dom.window.Event('toggle'));};
 const box=key=>[...root.querySelectorAll('#columnControls input')].find(input=>input.getAttribute('aria-label')===key);
 const open=async(format='json')=>{root.querySelector('#formatSelect').value=format;root.querySelector('#previewMode').value='all';card._updateStats();root.querySelector('#exportBtn').click();await tick();assert.ok(dialog());};
 const json=()=>JSON.parse(node('preview').textContent);
 return {dom,card,root,calls,node,open,json,openColumns,box,close(){card.remove();dom.window.close();}};
}

test('area and device columns are listed in Columns and format, unticked by default and absent from the default file',async()=>{
 const f=fixture();try{
  f.openColumns();
  for(const key of OPT_IN){assert.ok(f.box(key),key);assert.equal(f.box(key).checked,false,key);}
  assert.match(f.root.getElementById('columnSummaryText').textContent,/^5 columns/);
  await f.open();
  for(const row of f.json().rows)for(const key of OPT_IN)assert.equal(Object.hasOwn(row,key),false,key);
  assert.equal(f.calls.length,0,'no registry request without a filter or a chosen area/device column');
 }finally{f.close();}
});

test('ticking Area and Device exports their reviewed names without the private-fields switch',async()=>{
 const f=fixture();try{
  f.openColumns();
  for(const key of ['area_name','device_name']){f.box(key).click();await tick();}
  assert.deepEqual(f.calls.sort(),['config/area_registry/list','config/device_registry/list','config/entity_registry/list'],'ticking loads the registries once');
  assert.equal(f.box('area_name').checked,true);assert.equal(f.box('device_name').checked,true);
  await f.open();
  assert.equal(f.node('private').checked,false,'the private-fields switch stays off');
  const rows=f.json().rows;
  const desk=rows.find(row=>row.state===12),orphan=rows.find(row=>row.state===3);
  assert.equal(desk.area_name,'Office','an entity without its own area uses its device area');
  assert.equal(desk.device_name,'Desk Lamp');
  assert.equal(orphan.area_name,null);assert.equal(orphan.device_name,null);
  assert.match(desk.entity_id,/^row-\d+$/,'entity IDs remain pseudonymous');
  assert.equal(Object.hasOwn(desk,'friendly_name'),true);assert.equal(desk.friendly_name,null,'entity names still require the private switch');
  assert.equal(Object.hasOwn(desk,'area_id'),false,'unticked metadata columns stay out');
  const bytes=f.node('preview').textContent;
  for(const danger of ['Desk power private name','sensor.desk_power','CANARY-CONFIG','household'])assert.equal(bytes.includes(danger),false,danger);
  assert.match(f.node('included').textContent,/Chosen area and device columns/);
  f.node('format').value='csv';f.node('format').dispatchEvent(new f.dom.window.Event('change'));
  f.node('filename').value=f.node('filename').value.replace(/json$/,'csv');f.node('filename').dispatchEvent(new f.dom.window.Event('input'));
  f.node('refresh').click();await tick();
  const [header,...lines]=f.node('preview').textContent.split('\n');
  assert.match(header,/,area_name,device_name,/);assert.ok(lines.some(line=>line.includes('Office,Desk Lamp')));
 }finally{f.close();}
});

test('chosen area/device columns keep the address and URL label guards',async()=>{
 const f=fixture({areaName:'123 Secret Street',deviceName:'https://CANARY-DEVICE.invalid'});try{
  f.openColumns();
  for(const key of ['area_name','device_name','device_id']){f.box(key).click();await tick();}
  await f.open();
  const desk=f.json().rows.find(row=>row.state===12);
  assert.equal(desk.area_name,null);assert.equal(desk.device_name,null);assert.equal(desk.device_id,'dev1');
  const bytes=f.node('preview').textContent;
  for(const danger of ['Secret Street','CANARY-DEVICE'])assert.equal(bytes.includes(danger),false,danger);
 }finally{f.close();}
});

test('the private-fields switch with default columns still includes area and device metadata',async()=>{
 const f=fixture();try{
  await f.card._ensureRegistryMetadata();
  await f.open();
  f.node('private').checked=true;f.node('private').dispatchEvent(new f.dom.window.Event('change'));f.node('refresh').click();await tick();
  const desk=f.json().rows.find(row=>row.state===12);
  assert.equal(desk.entity_id,'sensor.desk_power');assert.equal(desk.area_name,'Office');assert.equal(desk.device_id,'dev1');
  f.node('cancel').click();await f.open();assert.equal(f.node('private').checked,false,'private consent still resets for each export');
 }finally{f.close();}
});
