'use strict';
// Audit 2026-12-04 P2: expanded-row history used fetch('/api/history/period')
// with a bearer token read from private hass.auth fields, without renewal; an
// expired token (about an hour without reload) failed. History now uses the
// authenticated WebSocket (hass.callWS history/history_during_period).
const installNativeDialog=require('./helpers/native-dialog.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const tick=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};

function fixture({reply}={}){
 const dom=new JSDOM('',{runScripts:'dangerously',url:'https://local.invalid/',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
 installNativeDialog(dom.window);
 const fetches=[],messages=[],tokenReads=[];
 dom.window.fetch=async url=>{fetches.push(String(url));return {ok:false,status:401,json:async()=>({})};};
 dom.window.eval(fs.readFileSync('ha-data-exporter.js','utf8'));
 const card=dom.window.document.createElement('ha-data-exporter');card.setConfig({show_support:false,show_help:false});dom.window.document.body.append(card);
 const states={'sensor.boiler':{state:'55',last_changed:'2026-12-04T10:00:00Z',attributes:{friendly_name:'Boiler'}}};
 // Any read of an access token is recorded; such a token would be expired.
 const guard=target=>new Proxy(target,{get(object,key){if(/token/i.test(String(key)))tokenReads.push(String(key));return object[key];}});
 const auth=guard({data:guard({access_token:'EXPIRED-TOKEN',hassUrl:'https://local.invalid'}),_data:guard({access_token:'EXPIRED-TOKEN'}),accessToken:'EXPIRED-TOKEN'});
 const base=1764842400; // 2025-12-04T10:00:00Z in epoch seconds
 const history={'sensor.boiler':[{s:'50',lu:base},{s:'52',lu:base+600},{s:'52',lu:base+900,lc:base+600},{s:'55',lu:base+1800}]};
 const hass={language:'en',user:{id:'household',is_admin:false},connection:{connected:true,addEventListener(){},removeEventListener(){}},auth,states,
  callWS:async message=>{messages.push(message);if(message.type!=='history/history_during_period')throw {code:'unknown_command',message:'Unknown command.'};return reply?reply(message):history;}};
 card.hass=hass;
 const root=card.shadowRoot;
 const expand=async()=>{root.querySelector('[data-expand="sensor.boiler"]').click();await tick();return root.getElementById('history-sensor_boiler');};
 return {dom,card,root,fetches,messages,tokenReads,expand,base,close(){card.remove();dom.window.close();}};
}

test('expanded history loads through the WebSocket with no fetch and no token access',async()=>{
 const f=fixture();try{
  const box=await f.expand();
  const calls=f.messages.filter(m=>m.type==='history/history_during_period');
  assert.equal(calls.length,1);
  const [call]=calls;
  assert.deepEqual([...call.entity_ids],['sensor.boiler']);assert.equal(call.minimal_response,true);assert.equal(call.no_attributes,true);
  assert.equal(Date.parse(call.end_time)-Date.parse(call.start_time),24*60*60*1000,'24 hours');
  assert.deepEqual(f.fetches,[],'no REST request');
  assert.deepEqual(f.tokenReads,[],'no access token is read from private auth fields');
  assert.deepEqual([...box.querySelectorAll('.history-state')].map(n=>n.textContent),['50','52','55']);
  assert.deepEqual([...box.querySelectorAll('time')].map(n=>n.getAttribute('datetime')),
   [new Date(f.base*1000).toISOString(),new Date((f.base+600)*1000).toISOString(),new Date((f.base+1800)*1000).toISOString()],'epoch seconds become exact ISO times');
  assert.doesNotMatch(box.textContent,/Could not|Error|error/);
 }finally{f.close();}
});

test('after 60 minutes without reload history still loads (no stale token involved)',async()=>{
 const f=fixture();try{
  await f.expand();
  const realNow=f.dom.window.Date.now;const later=realNow()+61*60*1000;
  f.dom.window.Date.now=()=>later;
  // collapse and expand again after the 30 s cache has long expired
  f.root.querySelector('[data-expand="sensor.boiler"]').click();await tick();
  const box=await f.expand();
  assert.equal(f.messages.filter(m=>m.type==='history/history_during_period').length,2,'a fresh WebSocket request, not the cache');
  assert.deepEqual(f.fetches,[]);assert.deepEqual(f.tokenReads,[]);
  assert.deepEqual([...box.querySelectorAll('.history-state')].map(n=>n.textContent),['50','52','55']);
 }finally{f.close();}
});

test('a refused history request shows the localized error with the server message only',async()=>{
 const f=fixture({reply:()=>{throw {code:'unauthorized',message:'Unauthorized'};}});try{
  const box=await f.expand();
  assert.match(box.textContent,/Unauthorized/);
  assert.equal(box.querySelectorAll('.history-state').length,0);
  assert.deepEqual(f.fetches,[]);
 }finally{f.close();}
});

test('an entity with no history in range renders the empty state',async()=>{
 const f=fixture({reply:()=>({})});try{
  const box=await f.expand();
  assert.equal(box.querySelectorAll('.history-state').length,0);
  assert.ok(box.textContent.trim().length>0);
 }finally{f.close();}
});
