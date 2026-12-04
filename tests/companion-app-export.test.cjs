'use strict';
// Audit 2026-12-04 P1 / issue #6: in the Home Assistant app on macOS/iOS a blob
// download is cancelled (NSURLErrorDomain -999). The review dialog must hand over
// the exact reviewed content without a download: Copy to clipboard and Show as
// text, with a hint inside the companion app.
const installNativeDialog=require('./helpers/native-dialog.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const tick=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};

function fixture({app=null,clipboard='async',execCommand=null,language='en'}={}){
 const dom=new JSDOM('',{runScripts:'dangerously',url:'http://homeassistant.local:8123/',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
 installNativeDialog(dom.window);
 const blobs=[],anchors=[],clips=[],commands=[];
 dom.window.Blob=class{constructor(parts,options){this.parts=parts;this.type=options?.type;blobs.push(this);}async text(){return this.parts.join('');}};
 dom.window.URL.createObjectURL=()=>'blob:test';dom.window.URL.revokeObjectURL=()=>{};
 dom.window.HTMLAnchorElement.prototype.click=function(){anchors.push(this.download);};
 if(app==='apple')dom.window.webkit={messageHandlers:{externalBus:{postMessage(){}},getExternalAuth:{postMessage(){}}}};
 if(app==='android')dom.window.externalApp={getExternalAuth(){},externalBus(){}};
 if(clipboard==='async')Object.defineProperty(dom.window.navigator,'clipboard',{configurable:true,value:{writeText:async text=>{clips.push(text);}}});
 if(clipboard==='denied')Object.defineProperty(dom.window.navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new dom.window.DOMException('denied','NotAllowedError');}}});
 dom.window.document.execCommand=command=>{
  const active=dom.window.document.querySelector('ha-data-exporter').shadowRoot.querySelector('[data-ha-tools-export]').shadowRoot.activeElement;
  commands.push({command,selected:active?.value?.slice(active.selectionStart,active.selectionEnd)});
  return typeof execCommand==='function'?execCommand():!!execCommand;
 };
 dom.window.eval(fs.readFileSync('ha-data-exporter.js','utf8'));
 const card=dom.window.document.createElement('ha-data-exporter');card.setConfig({show_support:false,show_help:false});dom.window.document.body.append(card);
 const states={
  'sensor.alpha':{state:'21.5',last_changed:'2026-12-04T10:00:00Z',attributes:{friendly_name:'Alpha secret name',unit_of_measurement:'°C'}},
  'switch.beta':{state:'on',attributes:{friendly_name:'Beta'}},
 };
 const connection={connected:true,addEventListener(){},removeEventListener(){}};
 const hass={language,user:{id:'household',is_admin:false},connection,states,callWS:async()=>{throw Error('denied');}};
 card.hass=hass;
 const root=card.shadowRoot;
 const dialog=()=>root.querySelector('[data-ha-tools-export]')?.shadowRoot;
 const node=key=>dialog()?.querySelector(`[data-export="${key}"]`);
 const open=async()=>{root.querySelector('#previewMode').value='all';card._updateStats();root.querySelector('#exportBtn').click();await tick();assert.ok(dialog());};
 return {dom,card,hass,states,root,dialog,node,open,blobs,anchors,clips,commands,close(){card.remove();dom.window.close();}};
}

test('Copy to clipboard hands over the exact reviewed preview without a download and keeps Save available',async()=>{
 const f=fixture();try{
  await f.open();
  const bytes=f.node('preview').textContent;assert.ok(bytes.length>0);
  assert.equal(f.node('copy').textContent,'Copy to clipboard');assert.equal(f.node('copy').disabled,false);
  f.node('copy').click();await tick();
  assert.deepEqual(f.clips,[bytes],'exactly the frozen preview bytes reach the clipboard');
  assert.equal(f.anchors.length,0,'copy starts no download');
  assert.match(f.node('message').textContent,/Copied the exact preview/);
  assert.equal(bytes.includes('Alpha secret name'),false,'private names stay off by default');
  assert.equal(f.node('save').disabled,false,'copy does not consume the Save intent');
  f.node('save').click();await tick();assert.equal(f.anchors.length,1);
  assert.equal(f.node('copy').disabled,true,'after Save the consumed preview cannot be copied without Refresh');
 }finally{f.close();}
});

test('macOS/iOS app web view without the Clipboard API copies the selected text synchronously',async()=>{
 const f=fixture({app:'apple',clipboard:'none',execCommand:true});try{
  await f.open();
  const bytes=f.node('preview').textContent;
  assert.match(f.node('app-hint').textContent,/In the Home Assistant app, Save may not download the file/);
  f.node('copy').click();await tick();
  assert.equal(f.commands.length,1);assert.equal(f.commands[0].command,'copy');
  assert.equal(f.commands[0].selected,bytes,'the whole exact preview is selected for copying');
  assert.match(f.node('message').textContent,/Copied the exact preview/);
  assert.equal(f.anchors.length,0);assert.equal(f.blobs.length,1,'only the review Blob exists; no second payload');
 }finally{f.close();}
});

test('when copying is refused the exact text is shown selected with manual-copy guidance',async()=>{
 for(const options of [{app:'apple',clipboard:'none',execCommand:false},{clipboard:'denied'}]){
  const f=fixture(options);try{
   await f.open();const bytes=f.node('preview').textContent;
   f.node('copy').click();await tick();
   const text=f.node('text');
   assert.equal(text.hidden,false);assert.equal(text.readOnly,true);assert.equal(text.value,bytes);
   assert.equal(f.dialog().activeElement,text);assert.equal(text.selectionStart,0);assert.equal(text.selectionEnd,bytes.length);
   assert.match(f.node('message').textContent,/Copying is not available here/);
   assert.equal(f.anchors.length,0);
  }finally{f.close();}
 }
});

test('Show as text reveals the exact preview as selectable text, translated, and hides it after a change',async()=>{
 const f=fixture({app:'android',language:'pl'});try{
  await f.open();const bytes=f.node('preview').textContent;
  assert.match(f.node('app-hint').textContent,/W aplikacji Home Assistant przycisk Zapisz może nie pobrać pliku/);
  assert.equal(f.node('show-text').textContent,'Pokaż jako tekst');assert.equal(f.node('copy').textContent,'Kopiuj do schowka');
  assert.equal(f.node('text').hidden,true);
  f.node('show-text').click();await tick();
  assert.equal(f.node('text').hidden,false);assert.equal(f.node('text').value,bytes);assert.equal(f.dialog().activeElement,f.node('text'));
  assert.match(f.node('message').textContent,/Dokładny podgląd jest poniżej/);
  assert.equal(f.anchors.length,0);
  f.node('format').value='json';f.node('format').dispatchEvent(new f.dom.window.Event('change'));
  assert.equal(f.node('text').hidden,true);assert.equal(f.node('text').value,'');
  assert.equal(f.node('copy').disabled,true);assert.equal(f.node('show-text').disabled,true);
 }finally{f.close();}
});

test('Copy re-checks access and choices like Save and never hands over stale or unreviewed bytes',async()=>{
 const f=fixture();try{
  await f.open();
  f.card.hass={...f.hass,user:{id:'someone-else',is_admin:true}};
  f.node('copy').click();await tick();
  assert.deepEqual(f.clips,[],'an access change revokes the reviewed bytes');
  assert.equal(f.node('preview').textContent,'');
  f.node('refresh').click();await tick();
  f.node('filename').value='edited.csv';
  f.node('copy').click();await tick();
  assert.deepEqual(f.clips,[],'an unapplied filename change requires a refresh first');
  f.node('show-text').click();await tick();assert.equal(f.node('text').hidden,true);
 }finally{f.close();}
});

test('a state update after Copy or Show as text keeps the result visible next to the newer-data notice',async()=>{
 const f=fixture();try{
  await f.open();
  const update=value=>{f.states['sensor.alpha']={...f.states['sensor.alpha'],state:value,last_changed:'2026-12-04T10:0'+value.length+':0'+value.at(-1)+'Z'};f.card.hass={...f.hass,states:{...f.states}};};
  f.node('copy').click();await tick();
  update('22.0');await tick();update('22.5');await tick();
  assert.match(f.node('message').textContent,/Copied the exact preview/,'the copy confirmation survives live updates');
  assert.match(f.node('message').textContent,/Home Assistant has newer data/);
  assert.equal(f.node('message').textContent.match(/newer data/g).length,1,'the notice is not repeated');
  f.node('show-text').click();await tick();update('23.0');await tick();
  assert.match(f.node('message').textContent,/shown below as selectable text.*newer data/);
 }finally{f.close();}
});

test('ordinary browsers show no app hint',async()=>{
 const f=fixture();try{await f.open();assert.equal(f.node('app-hint'),null);}finally{f.close();}
});
