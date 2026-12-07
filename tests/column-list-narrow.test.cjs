'use strict';
// Audit card 04.12 (open low): the column list wrapped at 331 px, so a column's
// "Move down" landed beside the next column. 4.5.0: one row per column (grid),
// arrow buttons of 44 px with the full action as accessible name and tooltip.
const installNativeDialog=require('./helpers/native-dialog.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');

function fixture(language='en'){
  const dom=new JSDOM('',{runScripts:'dangerously',url:'https://local.invalid/',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
  installNativeDialog(dom.window);
  dom.window.eval(fs.readFileSync('ha-data-exporter.js','utf8'));
  const card=dom.window.document.createElement('ha-data-exporter');card.setConfig({show_support:false,show_help:false});dom.window.document.body.append(card);
  card.hass={language,user:{id:'u',is_admin:true},connection:{connected:true,addEventListener(){},removeEventListener(){}},states:{'sensor.a':{state:'1',last_changed:'2026-12-07T10:00:00Z',attributes:{friendly_name:'A',unit_of_measurement:'W'}}},callWS:async()=>[]};
  const d=card.shadowRoot.getElementById('exportColumns');d.open=true;d.dispatchEvent(new dom.window.Event('toggle'));
  return {dom,card,root:card.shadowRoot,close(){dom.window.close();}};
}

test('column list is a three-column grid with each column label starting its own row',()=>{
  const f=fixture();try{
    const css=[...f.root.querySelectorAll('style')].map(s=>s.textContent).join('\n');
    assert.match(css,/#exportColumns #columnControls\{display:grid;grid-template-columns:minmax\(0,1fr\) auto auto;/);
    assert.match(css,/#columnControls label\{grid-column:1;/);
    assert.match(css,/#columnControls \.column-move\{min-width:44px;width:44px;/);
  }finally{f.close();}
});

test('move buttons show arrows and keep the full localized action as name and tooltip',()=>{
  const f=fixture('pl');try{
    const buttons=[...f.root.querySelectorAll('#columnControls button[data-column-move]')];
    assert.ok(buttons.length>=2);
    const up=buttons.find(b=>b.dataset.columnMove==='-1'&&!b.disabled);
    assert.equal(up.textContent,'↑');assert.equal(up.title,'W górę');assert.match(up.getAttribute('aria-label'),/^W górę: /);
    const down=buttons.find(b=>b.dataset.columnMove==='1');
    assert.equal(down.textContent,'↓');assert.equal(down.title,'W dół');
  }finally{f.close();}
});
