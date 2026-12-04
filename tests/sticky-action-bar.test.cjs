'use strict';
// Audit 2026-12-04 P2: on a phone the single "Preview and save" action sat under
// the whole list (issue #6 reporter could not reach it). On narrow cards the
// action bar with its selection counter sticks to the bottom of the screen and
// the default page holds 15 rows. The layout check needs a real browser engine:
// it runs headless Chrome when one is installed (CHROME_BIN overrides) and is
// skipped otherwise; the jsdom checks always run.
const installNativeDialog=require('./helpers/native-dialog.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {JSDOM,VirtualConsole}=require('jsdom');
const SOURCE=path.resolve(process.env.SOURCE_JS||'ha-data-exporter.js');

function card(config={}){
 const dom=new JSDOM('',{runScripts:'dangerously',url:'https://local.invalid/',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
 installNativeDialog(dom.window);
 dom.window.eval(fs.readFileSync(SOURCE,'utf8'));
 const element=dom.window.document.createElement('ha-data-exporter');element.setConfig({show_support:false,show_help:false,...config});dom.window.document.body.append(element);
 const states=Object.fromEntries(Array.from({length:50},(_,i)=>[`sensor.qa_${String(i).padStart(2,'0')}`,{state:String(i),attributes:{friendly_name:`QA sensor ${i}`}}]));
 element.hass={language:'en',user:{id:'qa',is_admin:false},connection:{connected:true,addEventListener(){},removeEventListener(){}},states,callWS:async()=>{throw Error('denied');}};
 return {dom,root:element.shadowRoot,element};
}

test('default page shows 15 rows and the editor offers 15 when page_size is unset',()=>{
 const f=card();try{
  assert.equal(f.element._pageSize,15);assert.equal(f.element._config.page_size,15);
  assert.equal(f.root.querySelectorAll('#entityBody input[data-entity]').length,15);
  const editor=f.dom.window.document.createElement('ha-data-exporter-editor');editor.setConfig({type:'custom:ha-data-exporter'});f.dom.window.document.body.append(editor);
  assert.equal(editor.shadowRoot.querySelector('#cf_page_size').value,'15');
 }finally{f.dom.window.close();}
 const configured=card({page_size:50});try{assert.equal(configured.root.querySelectorAll('#entityBody input[data-entity]').length,50);}finally{configured.dom.window.close();}
});

test('the action bar keeps the counter and Preview and save together and sticks on narrow cards',()=>{
 const f=card();try{
  const bar=f.root.getElementById('exportBar');
  assert.ok(bar.contains(f.root.getElementById('selectionScope')),'counter lives in the bar');
  assert.ok(bar.contains(f.root.getElementById('exportBtn')),'the action lives in the bar');
  const css=[...f.root.querySelectorAll('style')].map(style=>style.textContent).join('\n');
  const sticky=css.indexOf('#exportBar {position:sticky;bottom:0;');
  assert.ok(sticky>0,'sticky bar rule present');
  assert.ok(css.lastIndexOf('@container data-card (max-width:499px)',sticky)>css.lastIndexOf('}\n    `',sticky),'only inside the narrow-card container query');
 }finally{f.dom.window.close();}
});

function chrome(){
 const candidates=[process.env.CHROME_BIN,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'];
 return candidates.find(candidate=>candidate&&fs.existsSync(candidate));
}

function measure(config,scroll){
 // Headless Chrome windows are at least 500 px wide, so the phone viewport is
 // a 390x844 iframe: its media queries, container queries and sticky
 // positioning use exactly that viewport.
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'de-sticky-'));
 try{
  const inner=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;font:16px system-ui}body{padding:56px 8px 8px;background:#f4f5f7}ha-data-exporter{display:block}</style>
<ha-data-exporter></ha-data-exporter>
<script src="${'file://'+SOURCE}"></script>
<script>
const report=value=>parent.postMessage(JSON.stringify(value),'*');
window.onerror=(message,source,line)=>report({error:String(message),line});
const card=document.querySelector('ha-data-exporter');
card.setConfig(Object.assign({show_support:false,show_help:false},${JSON.stringify(config)}));
const states={};for(let i=0;i<50;i++)states['sensor.qa_'+String(i).padStart(2,'0')]={state:String(i),attributes:{friendly_name:'QA sensor '+i}};
card.hass={language:'en',user:{id:'qa',is_admin:false},themes:{},connection:{connected:true,addEventListener(){},removeEventListener(){}},states,callWS:async()=>{throw Error('denied');}};
card.shadowRoot.getElementById('selectFiltered').click();
setTimeout(()=>{
 window.scrollTo(0,${scroll}*(document.documentElement.scrollHeight-innerHeight));
 setTimeout(()=>{
  const button=card.shadowRoot.getElementById('exportBtn').getBoundingClientRect(),counter=card.shadowRoot.getElementById('selectionScope');
  report({width:innerWidth,height:innerHeight,top:button.top,bottom:button.bottom,scrollY,
   rows:card.shadowRoot.querySelectorAll('#entityBody input[data-entity]').length,disabled:card.shadowRoot.getElementById('exportBtn').disabled,
   counter:counter.textContent,counterVisible:counter.getBoundingClientRect().top>=0&&counter.getBoundingClientRect().bottom<=innerHeight,scrollHeight:document.documentElement.scrollHeight});
 },100);
},100);
</script>`;
  fs.writeFileSync(path.join(dir,'phone.html'),inner);
  fs.writeFileSync(path.join(dir,'host.html'),`<!doctype html><meta charset="utf-8"><style>body{margin:0}iframe{border:0;width:390px;height:844px;display:block}</style>
<pre id="result"></pre><script>addEventListener('message',event=>{document.getElementById('result').textContent=event.data;});</script><iframe src="phone.html"></iframe>`);
  const out=execFileSync(chrome(),[...(process.platform==='linux'?['--no-sandbox']:[]),'--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--allow-file-access-from-files',`--user-data-dir=${path.join(dir,'profile')}`,'--window-size=600,1000','--hide-scrollbars','--virtual-time-budget=5000','--dump-dom','file://'+path.join(dir,'host.html')],{encoding:'utf8',timeout:60000,stdio:['ignore','pipe','ignore']});
  const match=out.match(/<pre id="result">([^<]*)<\/pre>/);
  assert.ok(match&&match[1],'harness produced a measurement');
  const result=JSON.parse(match[1].replace(/&quot;/g,'"').replace(/&amp;/g,'&'));
  assert.equal(result.error,undefined,`harness error: ${result.error} (line ${result.line})`);
  return result;
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}

for(const [name,config] of [['default 15 rows',{}],['page_size 50',{page_size:50}]]) for(const scroll of [0,0.5]) {
 test(`390 px, 50 entities, ${name}, scrolled ${scroll*100}%: Preview and save is on screen without scrolling to it`,{skip:chrome()?false:'no Chrome/Chromium binary'},()=>{
  const m=measure(config,scroll);
  assert.equal(m.width,390);assert.equal(m.height,844);
  if(scroll)assert.ok(m.scrollY>0,'the page actually scrolled');
  assert.equal(m.rows,config.page_size||15);
  assert.ok(m.scrollHeight>m.height*1.5,`the page is much taller than the screen (${m.scrollHeight})`);
  assert.equal(m.disabled,false);assert.match(m.counter,/Selected: 50/);
  assert.ok(m.top>=0&&m.bottom<=m.height,`button inside the viewport: ${m.top}-${m.bottom} of ${m.height}`);
  assert.ok(m.counterVisible,'the selection counter is visible with the button');
 });
}
