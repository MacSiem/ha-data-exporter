'use strict';
// 4.5.0 (DB1 plan, wave 3: "Data Exporter: variant tile/compact"; KONTRAKT: shared
// card layout 1.0.3 for HACS plugin cards; K1 small sizes work right after install).
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const {JSDOM,VirtualConsole}=require('jsdom');
const SOURCE=fs.readFileSync('ha-data-exporter.js','utf8');
const tick=async(n=6)=>{for(let i=0;i<n;i++)await Promise.resolve();};

function env(){
  const errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(String(e?.message||e)));
  const dom=new JSDOM('<!doctype html><body></body>',{runScripts:'dangerously',url:'https://local.invalid/lovelace/0',pretendToBeVisual:true,virtualConsole:vc});
  const w=dom.window;
  if(w.HTMLDialogElement&&!w.HTMLDialogElement.prototype.showModal)w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  if(w.HTMLDialogElement&&!w.HTMLDialogElement.prototype.close)w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  w.eval(SOURCE);
  const connection={connected:true,addEventListener(){},removeEventListener(){}};
  const states={'sensor.a':{state:'1',last_changed:'2026-12-07T10:00:00Z',attributes:{friendly_name:'A'}},
    'sensor.b':{state:'2',last_changed:'2026-12-07T10:00:00Z',attributes:{friendly_name:'B'}},
    'light.c':{state:'on',last_changed:'2026-12-07T10:00:00Z',attributes:{friendly_name:'C'}}};
  const hass=(extra={})=>({language:'en',locale:{language:'en'},config:{time_zone:'UTC'},themes:{darkMode:false},user:{id:'u1',is_admin:false},connection,states,callWS:async()=>[],...extra});
  const make=(config,{order='hass-first',h=hass()}={})=>{
    const card=w.document.createElement('ha-data-exporter');card.setConfig(config);
    if(order==='hass-first'){card.hass=h;w.document.body.append(card);}else{w.document.body.append(card);card.hass=h;}
    return card;
  };
  return {dom,w,errors,hass,states,make,close(){dom.window.close();}};
}
const text=card=>card.shadowRoot.textContent.replace(/\s+/g,' ').trim();

test('without variant the card and its grid are exactly the full Data Exporter',()=>{
  const e=env();try{
    const card=e.make({});
    assert.deepEqual({...card.getGridOptions()},{columns:12,min_rows:3,min_columns:6});
    assert.equal(card.getCardSize(),6);
    assert.ok(card.shadowRoot.querySelector('.card-header h2'));
    assert.equal(card.shadowRoot.querySelector('.hat-l'),null);
    const full=e.make({variant:'full'});
    assert.deepEqual({...full.getGridOptions()},{columns:12,min_rows:3,min_columns:6});
    assert.ok(full.shadowRoot.querySelector('#exportBtn'));
  }finally{e.close();}
});

for(const variant of ['button','tile','compact']){
  for(const order of ['hass-first','connect-first']){
    test(`${variant} renders a summary in either order (K1, ${order})`,()=>{
      const e=env();try{
        const card=e.make({variant,domains:['sensor']},{order});
        const main=card.shadowRoot.querySelector('[data-hat-open]');
        assert.ok(main,'small surface rendered');
        assert.equal(card.shadowRoot.querySelector('.hat-l').dataset.variant,variant);
        assert.match(text(card),/Data Exporter/);
        assert.match(text(card),/2 entities/);
        if(variant!=='compact')assert.match(card.shadowRoot.querySelector('.hat-l-secondary').textContent,/sensor/);
        else assert.match(card.shadowRoot.querySelector('.hat-l-summary').textContent,/sensor/);
        assert.equal(card.shadowRoot.querySelector('#exportBtn'),null,'no full card behind the small one');
        const grid=card.getGridOptions();
        assert.equal(grid.columns,variant==='compact'?12:6);
        assert.equal(card.getCardSize(),variant==='compact'?3:1);
        assert.deepEqual(e.errors,[]);
      }finally{e.close();}
    });
  }
}

test('a small card renders before Home Assistant connects and after being moved',()=>{
  const e=env();try{
    const card=e.w.document.createElement('ha-data-exporter');card.setConfig({variant:'tile'});e.w.document.body.append(card);
    assert.match(text(card),/Data Exporter/);assert.match(text(card),/—/);
    assert.equal(card.shadowRoot.querySelector('.hat-l').dataset.state,'idle','not connected yet: idle');
    card.hass=e.hass();card.remove();e.w.document.body.append(card);
    assert.match(text(card),/3 entities/);assert.match(text(card),/All domains/);
  }finally{e.close();}
});

test('Polish summary uses the localized name and plural forms',()=>{
  const e=env();try{
    const card=e.make({variant:'button'},{h:e.hass({language:'pl',locale:{language:'pl'}})});
    assert.match(text(card),/Eksporter danych/);assert.match(text(card),/3 encje/);assert.match(text(card),/Wszystkie domeny/);
    assert.equal(card.shadowRoot.querySelector('.hat-l').dataset.state,'ok','entities to export: ready');
  }finally{e.close();}
});

test('hass updates change only the text in place: the icon element and focus stay',()=>{
  const e=env();try{
    const card=e.make({variant:'tile'});
    const icon=card.shadowRoot.querySelector('ha-icon'),main=card.shadowRoot.querySelector('[data-hat-open]');main.focus();
    card.hass=e.hass();
    assert.equal(card.shadowRoot.querySelector('ha-icon'),icon,'same update: nothing re-created');
    const more={...e.states,'sensor.d':{state:'4',attributes:{}}};
    card.hass=e.hass({states:more});
    assert.equal(card.shadowRoot.querySelector('ha-icon'),icon,'new count: icon kept');
    assert.match(card.shadowRoot.querySelector('.hat-l-value').textContent,/4 entities/);
    assert.match(card.shadowRoot.querySelector('[data-hat-open]').getAttribute('aria-label'),/4 entities/);
    assert.equal(card.shadowRoot.activeElement,main);
  }finally{e.close();}
});

test('tap opens the full card in a dialog with the same settings, its own title hidden and live hass',async()=>{
  const e=env();try{
    const card=e.make({variant:'button',name:'Export',domains:['sensor'],page_size:20,storage_key:'x'});
    card.shadowRoot.querySelector('[data-hat-open]').click();await tick();
    const dialog=e.w.document.querySelector('[data-hat-full-card], ha-tools-full-card-dialog-v1, ha-tools-full-card-dialog-v1-r2')||card._fullDialog;
    assert.ok(dialog&&dialog.isConnected,'dialog mounted');
    const full=dialog.card;
    assert.equal(full.localName,'ha-data-exporter');
    const cfg=full._rawConfig;
    assert.equal(cfg.variant,'full');assert.equal(cfg.show_title,false);assert.deepEqual([...cfg.domains],['sensor']);assert.equal(cfg.storage_key,'x');
    assert.equal(cfg.name,undefined,'small-card keys are not passed on');
    assert.ok(full.shadowRoot.querySelector('#exportBtn'),'full exporter inside the dialog');
    assert.equal(full.shadowRoot.querySelector('.card-header h2').hidden,true,'title shown once, by the dialog');
    assert.equal(dialog.shadowRoot.querySelector('h2').textContent,'Export','dialog titled after the small card');
    const next=e.hass({states:{...e.states,'sensor.z':{state:'9',attributes:{}}}});
    card.hass=next;assert.equal(full._hass,next,'hass forwarded to the full card');
  }finally{e.close();}
});

test('tap target more-info and navigate fire Home Assistant events; invalid new keys throw, old keys stay lenient',()=>{
  const e=env();try{
    const card=e.make({variant:'tile',tap_target:'more-info',tap_entity:'sensor.a'});
    let detail=null;card.addEventListener('hass-more-info',ev=>{detail=ev.detail;});
    card.shadowRoot.querySelector('[data-hat-open]').click();
    assert.deepEqual({...detail},{entityId:'sensor.a'});
    const nav=e.make({variant:'tile',tap_target:'navigate',navigation_path:'/lovelace/1'});
    nav.shadowRoot.querySelector('[data-hat-open]').click();
    assert.equal(e.w.location.pathname,'/lovelace/1');
    const fresh=e.w.document.createElement('ha-data-exporter');
    assert.throws(()=>fresh.setConfig({variant:'huge'}),/variant/);
    assert.throws(()=>fresh.setConfig({variant:'tile',appearance:'round'}),/appearance/);
    assert.doesNotThrow(()=>fresh.setConfig({show_help:'no',show_support:1,title:'Old'}));
  }finally{e.close();}
});

test('switching size in the editor flow: small to full renders the exporter, full to small removes it',()=>{
  const e=env();try{
    const card=e.make({variant:'tile'});
    card.setConfig({});
    assert.ok(card.shadowRoot.querySelector('#exportBtn'),'full card after clearing the size');
    assert.equal(card.shadowRoot.querySelector('.hat-l'),null);
    card.setConfig({variant:'compact'});
    assert.ok(card.shadowRoot.querySelector('.hat-l'));
    assert.equal(card.shadowRoot.querySelector('#exportBtn'),null);
    assert.equal(card._exportDialog,null);
  }finally{e.close();}
});

test('vendored card layout is the canonical 1.0.3 module, once, inside the closure, without a VERSION constant',()=>{
  const raw=fs.readFileSync('shared/ha-tools-card-layout.js');
  assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'23dc9e1be8262e1f655f74cdb2d1e1de19738d269f8810832cf1f5a31af2a9a5');
  assert.match(SOURCE,/\/\/ Provenance: ha-tools-shared shared\/ha-tools-card-layout\.js 1\.0\.3 SHA256 23dc9e1be8262e1f655f74cdb2d1e1de19738d269f8810832cf1f5a31af2a9a5\n\/\/ BEGIN VENDORED ha-tools-card-layout\.js\n/);
  assert.equal(SOURCE.split('function createCardLayoutV1(').length,2);
  assert.doesNotMatch(SOURCE,/const VERSION\s*=\s*['"]\d+\.\d+\.\d+/);
  const e=env();try{assert.equal(typeof e.w.createCardLayoutV1,'undefined');}finally{e.close();}
});

test('stub has no fixed title: a new card shows the tool name in the user language; customCards links the docs',()=>{
  const e=env();try{
    const C=e.w.customElements.get('ha-data-exporter');
    const stub=C.getStubConfig();assert.equal(stub.title,undefined);
    const card=e.make(stub,{h:e.hass({language:'pl',locale:{language:'pl'}})});
    assert.equal(card.shadowRoot.querySelector('.card-header h2').textContent,'Eksporter danych');
    const entry=e.w.customCards.find(c=>c.type==='ha-data-exporter');
    assert.equal(entry.documentationURL,'https://github.com/MacSiem/ha-data-exporter');
  }finally{e.close();}
});

test('legacy compact: true without variant keeps the full card and grid; only variant: compact gives the compact size',()=>{
  const e=env();try{
    const legacy=e.make({compact:true});
    assert.equal(legacy.shadowRoot.querySelector('.hat-l'),null);
    assert.ok(legacy.shadowRoot.querySelector('#exportBtn'),'full exporter as before 4.5.0');
    assert.deepEqual({...legacy.getGridOptions()},{columns:12,min_rows:3,min_columns:6});
    assert.equal(legacy.getCardSize(),6);
    const compact=e.make({variant:'compact'});
    assert.equal(compact.shadowRoot.querySelector('.hat-l').dataset.variant,'compact');
    assert.equal(compact.getGridOptions().columns,12);assert.equal(compact.getGridOptions().rows,'auto');
    const both=e.make({variant:'compact',compact:true});
    assert.equal(both.shadowRoot.querySelector('.hat-l').dataset.variant,'compact','an explicit size wins');
    const tile=e.make({variant:'tile',compact:true});
    assert.equal(tile.shadowRoot.querySelector('.hat-l').dataset.variant,'tile');
  }finally{e.close();}
});
