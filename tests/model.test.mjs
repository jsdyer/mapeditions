import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import test from 'node:test';
import {groups,search,geometry,restore,label} from '../web/model.mjs';

const file=p=>new URL('../web/'+p,import.meta.url);
const read=p=>JSON.parse(readFileSync(file(p),'utf8'));
const {records}=read('catalogue.json'), tours=read('tours.json');
const sheets=groups(records);
test('each scan belongs to one sheet group, with an unambiguous year label',()=>{
  assert.ok(records.length>=1088);
  assert.equal(new Set(records.map(r=>r.id)).size,records.length);
  assert.equal(sheets.reduce((n,s)=>n+s.records.length,0),records.length);
  for(const s of sheets)assert.equal(new Set(s.records.map(label)).size,s.records.length,s.sheet);
});
test('tour images are present and from matching sheets',()=>{
  for(const {a,b} of tours){
    const view=restore(new URLSearchParams({a,b}).toString(),sheets,tours);
    assert.equal(view.a.id,a);assert.equal(view.b.id,b);
    assert.ok(view.tour);
    for(const r of [a,b])assert.ok(existsSync(file('previews/'+r+'.jpg')),r);
  }
});
test('search works beyond presets and distinguishes single and multi-edition groups',()=>{
  const more=groups([...records,{...records[0],id:'sample',sheet:'NEW',name:'Île bleue'}]);
  assert.equal(search(more,'ile BLEUE','all').length,1);
  assert.equal(search(more,'ile bleue','pairs').length,0);
  assert.equal(search(more,'030 M11 1949','63360')[0].title,'Toronto');
  assert.equal(search(more,'Toronto 1949','25000').length,0);
  assert.ok(search(more,'Barrie','pairs').length);
});
test('fragment cannot combine mismatched sheets or inject file names',()=>{
  const view=restore('#a=../../bogus&b='+tours[1].a+'&z=900&s=-20',sheets,tours);
  assert.equal(view.a.sheet,view.b.sheet);
  assert.equal(view.a.id,tours[0].a);
  assert.equal(view.z,14);assert.equal(view.split,0);
});
test('cropped frames line up on the same landmark',()=>{
  const model={x:.25,y:.5,z:2,dx:0,dy:0,scale:1};
  const g=geometry([800,100,50,500],model,400,350,true);
  assert.equal(g.width,1280);
  assert.ok(Math.abs(g.left+225/800*g.width-200)<.0001);
  assert.ok(Math.abs(g.top+300/800*g.width-175)<.0001);
});
