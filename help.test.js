'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const nodes={},events={};
function element(id){
  const attrs=new Map();
  const node={
    id,style:{},offsetWidth:290,offsetHeight:80,
    append(child){nodes[child.id]=child},
    prepend(child){nodes[child.id]=child},
    getBoundingClientRect:()=>({left:310,top:410,bottom:450,width:40}),
    getAttribute:key=>attrs.get(key)??null,
    hasAttribute:key=>attrs.has(key),
    setAttribute:(key,value)=>attrs.set(key,value),
    removeAttribute:key=>attrs.delete(key),
    closest(selector){return selector.startsWith('#')?(selector==='#'+this.group?this:null):this},
    contains(target){return target===this}
  };
  return nodes[id]=node;
}
const on=(type,fn)=>events[type]=fn;
const document={head:element('head'),body:element('body'),createElement:element,addEventListener:on};
const get=id=>nodes[id]??element(id);
vm.runInNewContext(fs.readFileSync(__dirname+'/help.js','utf8'),{
  document,window:{addEventListener:on},$:get,innerWidth:360,innerHeight:460
});
const {deskTip:tip,deskHelp:toggle}=nodes;
const off=get('off');
off.setAttribute('title','Blackout');
off.setAttribute('aria-describedby','other');
events.pointerover({target:off});
assert(tip.hidden);
toggle.onclick();
assert.equal(toggle.getAttribute('aria-pressed'),'true');
events.focusin({target:off});
assert.match(tip.textContent,/blackout/);
assert.equal(off.getAttribute('aria-describedby'),'other deskTip');
assert.equal(tip.style.left,'60px');
assert.equal(tip.style.top,'322px');
events.keydown({key:'b'});
assert(!tip.hidden);
events.keydown({key:'Escape',stopImmediatePropagation(){}});
assert(tip.hidden);
assert.equal(off.getAttribute('aria-describedby'),'other');
assert.equal(off.getAttribute('title'),'Blackout');
for(const file of ['index.html','mix-player.js','stream-player.js','mood-desk.js']){
  const source=fs.readFileSync(__dirname+'/'+file,'utf8');
  for(const [tag,id] of source.matchAll(/<(?:button|select|input) [^>]*?id="(\w+)"[^>]*>/g)){
    if(tag.includes('type="file"'))continue;
    events.pointerover({target:get(id)});
    assert(!tip.hidden&&tip.textContent.length>10,id);
  }
}
// A route tip describes the selected movement for every instrument,
// including keyboard changes while the same control stays focused.
for(const id of ['kickRoute','snareRoute','hatRoute']){
  const target=get(id);
  target.disabled=true;
  events.focusin({target});
  assert.match(tip.textContent,/Drums or Both/);
  target.disabled=false;
  for(const value of require('./reactive').routes){
    target.value=value;
    events.change({target});
    assert(tip.textContent.includes(' · '+value+'. '),id+' '+value);
    assert.equal(target.getAttribute('aria-describedby'),'deskTip');
  }
  events.keydown({key:'Escape',stopImmediatePropagation(){}});
  events.change({target});
  assert(tip.hidden);
}
const gate=element('hatGate');
gate.group='drumTune';
events.pointerover({target:gate});
assert.match(tip.textContent,/sensitivity/);
const pad=element('pad');
pad.group='presets';
pad.setAttribute('data-queued','true');
events.pointerover({target:pad});
assert.match(tip.textContent,/cancel/);
events.pointerout({target:pad,relatedTarget:null});
assert(tip.hidden);
get('store').setAttribute('aria-pressed','true');
events.focusin({target:pad});
assert.match(tip.textContent,/replacing/);
toggle.onclick();
events.pointerover({target:pad});
assert(tip.hidden);
console.log('Help coverage, dismissal, keyboard access and dynamic pad tips passed');
