'use strict';
// Audit 04.12 P3 and REMAINING-20261206 C: the editor picks domains from a list instead
// of comma-separated text, offers show_select_all, keeps the title localized, and
// (4.5.0) sets the card size on Home Assistant's ha-form.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');

function env(config={type:'custom:ha-data-exporter'},language='en'){
  const dom=new JSDOM('<!doctype html><body></body>',{runScripts:'dangerously',url:'https://local.invalid/',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
  dom.window.eval(fs.readFileSync('ha-data-exporter.js','utf8'));
  const editor=dom.window.document.createElement('ha-data-exporter-editor');
  const states={'sensor.a':{state:'1',attributes:{}},'light.b':{state:'on',attributes:{}},'switch.c':{state:'off',attributes:{}}};
  editor.hass={language,locale:{language},states};
  editor.setConfig(config);dom.window.document.body.append(editor);
  const events=[];editor.addEventListener('config-changed',e=>events.push(e.detail.config));
  const root=editor.shadowRoot;
  const change=node=>node.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  return {dom,editor,root,events,change,last:()=>events.at(-1),close(){dom.window.close();}};
}

test('domains are a list of the domains in Home Assistant plus configured ones; ticking writes a list, none removes the key',()=>{
  const e=env({type:'custom:ha-data-exporter',domains:['climate'],keep:{x:1}});try{
    assert.equal(e.root.querySelector('#cf_domains input[type=text]'),null,'no free-text domain field');
    const boxes=[...e.root.querySelectorAll('input[data-domain]')].map(b=>[b.dataset.domain,b.checked]);
    assert.deepEqual(boxes,[['climate',true],['light',false],['sensor',false],['switch',false]]);
    const light=e.root.querySelector('input[data-domain=light]');light.checked=true;e.change(light);
    assert.deepEqual([...e.last().domains],['climate','light']);assert.equal(e.last().keep.x,1);
    for(const b of e.root.querySelectorAll('input[data-domain]')){b.checked=false;}e.change(light);
    assert.equal('domains' in e.last(),false,'nothing ticked = all domains, key removed');
  }finally{e.close();}
});

test('show_select_all is editable and defaults to on',()=>{
  const e=env();try{
    const box=e.root.getElementById('cf_show_select_all');assert.equal(box.checked,true);
    box.checked=false;e.change(box);assert.equal(e.last().show_select_all,false);
  }finally{e.close();}
});

test('title field is empty with the localized name as placeholder; clearing it removes the key',()=>{
  const e=env({type:'custom:ha-data-exporter',title:'Mine'},'pl');try{
    const title=e.root.getElementById('cf_title');assert.equal(title.value,'Mine');assert.equal(title.placeholder,'Eksporter danych');
    title.value='  ';title.dispatchEvent(new e.dom.window.Event('input'));
    assert.equal('title' in e.last(),false);
  }finally{e.close();}
  const f=env();try{assert.equal(f.root.getElementById('cf_title').value,'');assert.equal(f.root.getElementById('cf_title').placeholder,'Data Exporter');}finally{f.close();}
});

test('card size on ha-form: choosing tile writes variant, full removes it, invalid values are refused',()=>{
  const e=env({type:'custom:ha-data-exporter',domains:['sensor']});try{
    const form=e.root.querySelector('ha-form[data-de-layout-form]');assert.ok(form,'ha-form for the size');
    assert.deepEqual([...form.schema].map(i=>i.name),['variant'],'full size: only the size field');
    assert.equal(form.data.variant,'full');
    form.dispatchEvent(new e.dom.window.CustomEvent('value-changed',{detail:{value:{...form.data,variant:'tile'}}}));
    assert.equal(e.last().variant,'tile');assert.deepEqual([...e.last().domains],['sensor']);
    assert.equal(e.last().tap_target,undefined,'defaults are not written');
    assert.deepEqual([...form.schema].map(i=>i.name),['variant','appearance_group','interactions_group']);
    form.dispatchEvent(new e.dom.window.CustomEvent('value-changed',{detail:{value:{...form.data,variant:'full'}}}));
    assert.equal('variant' in e.last(),false);
    const count=e.events.length;
    form.dispatchEvent(new e.dom.window.CustomEvent('value-changed',{detail:{value:{...form.data,variant:'tile',tap_target:'more-info'}}}));
    assert.equal(e.events.length,count,'more-info without an entity is refused');
    assert.match(e.root.querySelector('[data-de-layout-error]').textContent,/tap_entity/);
    const labels=form.computeLabel({name:'variant'});assert.equal(labels,'Card size');
  }finally{e.close();}
});

test('legacy compact: true shows Full in the size field; clearing a chosen size returns to the full card',()=>{
  const e=env({type:'custom:ha-data-exporter',compact:true});try{
    const form=e.root.querySelector('ha-form[data-de-layout-form]');
    assert.equal(form.data.variant,'full');
    form.dispatchEvent(new e.dom.window.CustomEvent('value-changed',{detail:{value:{...form.data,variant:'tile'}}}));
    assert.equal(e.last().variant,'tile');
    form.dispatchEvent(new e.dom.window.CustomEvent('value-changed',{detail:{value:{...form.data,variant:undefined}}}));
    assert.equal('variant' in e.last(),false);assert.equal(e.last().compact,true,'legacy key kept: full card as before');
  }finally{e.close();}
});
