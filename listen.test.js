'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/listen.html','utf8');
function openReview(){
  const elements=Object.fromEntries([...html.matchAll(/id="(\w+)"/g)].map(([,id])=>[id,{}]));
  elements.listenTime.setAttribute=function(name,value){this[name]=value};
  elements.goTime.focus=function(){this.focused=true};
  let key,download;
  const handlers=new Set();
  const window={
    addEventListener(type,fn){assert.equal(type,'beforeunload');handlers.add(fn)},
    removeEventListener(type,fn){assert.equal(type,'beforeunload');handlers.delete(fn)}
  };
  function warns(){
    let blocked=false;
    const event={preventDefault(){blocked=true}};
    for(const handler of handlers)handler(event);
    assert.equal(!elements.unsaved.hidden,blocked);
    return blocked;
  }
  const document={getElementById:id=>elements[id],addEventListener:(_,fn)=>key=fn,
    createElement:()=>({click(){assert.equal(this.download,'markers.json')}})};
  const {track}=elements;
  Object.assign(track,{duration:20,currentTime:2,muted:true,pause(){this.paused=true}});
  const scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(([,file])=>fs.readFileSync(__dirname+'/'+file,'utf8'));
  vm.runInNewContext(scripts.join('\n'),{
    document,window,Blob,setTimeout(){},URL:{createObjectURL:blob=>{download=blob;return 'blob:test'}}
  });
  return {elements,key,warns,output:()=>download};
}
{
  const {elements,key,warns}=openReview();
  const {track,listenTime,goTime,boundary,undo}=elements;
  track.duration=4300;
  for(const value of ['34:60','1:12:00','71:40','-1:00','0:10.0001']){
    listenTime.value=value;
    goTime.onclick();
    assert.equal(listenTime['aria-invalid'],'true');
    assert.equal(track.currentTime,2);
  }
  listenTime.value=' 1:01:02.125 ';
  listenTime.onkeydown({key:'Enter'});
  assert.equal(track.currentTime,3662.125);
  track.currentTime=3662.1248;
  assert(track.paused&&goTime.focused&&!warns());
  boundary.onclick();
  track.currentTime=3700;
  boundary.onclick();
  listenTime.value='24:30';
  goTime.onclick();
  assert.equal(track.currentTime,1470);
  boundary.onclick();
  for(const letter of 'bdpuk')key({key:letter,target:listenTime});
  assert(undo.disabled);
  key({key:'b'});
  for(const value of ['24:29.999','61:02.126']){
    listenTime.value=value;
    goTime.onclick();
    assert.equal(track.currentTime,1470);
  }
  listenTime.value='61:02.125';
  goTime.onclick();
  assert.equal(track.currentTime,3662.1248);
  assert(!undo.disabled&&warns());
  boundary.onclick();
  assert.equal(elements.range.textContent,'2 completed');
}
const {elements,key,warns,output}=openReview();
const {track,boundary,undo,save}=elements;
assert(save.disabled&&!warns());
boundary.onclick();
assert(warns());
elements.cancel.onclick();
assert(!warns());
boundary.onclick();
track.currentTime=6;key({key:'b'});key({key:'b'});
track.currentTime=3;key({key:'b'});key({key:'d'});
track.currentTime=5;elements.drop.onclick();undo.onclick();
track.currentTime=4;elements.drop.onclick();boundary.onclick();
assert(save.disabled);
track.currentTime=8;boundary.onclick();
assert(track.paused&&!save.disabled&&warns());
save.onclick();
assert(!warns());
elements.reopen.onclick();
assert(warns());
track.currentTime=8;boundary.onclick();
assert(!warns());
const single=output();
track.currentTime=5;boundary.onclick();
assert.match(elements.status.textContent,/Already reviewed/);
track.currentTime=0;boundary.onclick();
assert(save.disabled&&undo.disabled);
track.currentTime=1;key({key:'p'});
assert(elements.cancel.disabled);
track.currentTime=3;boundary.onclick();
assert.match(elements.status.textContent,/overlaps/);
track.currentTime=2;boundary.onclick();
assert(!save.disabled);
// Reopen by completion order even though the later interval was reviewed first.
assert(undo.disabled);
elements.reopen.onclick();
assert.equal(track.currentTime,0);
assert(save.disabled&&elements.reopen.disabled);
undo.onclick();
assert(undo.disabled);
track.currentTime=1;key({key:'p'});
track.currentTime=2;boundary.onclick();
track.currentTime=9;boundary.onclick();
key({key:'b'});undo.onclick();
elements.cancel.onclick();
assert(!save.disabled);
track.currentTime=12;boundary.onclick();
track.currentTime=15;boundary.onclick();
save.onclick();
Promise.all([single.text(),output().text()]).then(async ([text,multi])=>{
  assert.deepEqual(JSON.parse(multi),{duration:20,dropReview:[[0,2],[2,8],[12,15]],beats:[3,6],downbeats:[3],drops:[1,4]});
  assert.deepEqual(JSON.parse(text),{duration:20,dropReview:[[2,8]],beats:[3,6],downbeats:[3],drops:[4]});
  const next=openReview();
  const ui=next.elements;
  async function load(data){
    ui.markerFile.files=[new Blob([JSON.stringify(data)])];
    await ui.markerFile.onchange();
  }
  const review=JSON.parse(multi);
  for(const change of [{duration:21},{dropReview:[[0,8],[7,10]]},{beats:[3,3]},{drops:[9]},{drops:null}]){
    await load({...review,...change});
    assert(!ui.resume.disabled&&ui.save.disabled);
    assert.equal(ui.range.textContent,'0 completed');
  }
  const restoring=load(review);
  assert(ui.boundary.disabled);
  await restoring;
  assert(!next.warns());
  assert(ui.undo.disabled&&ui.resume.disabled);
  ui.track.currentTime=5;ui.boundary.onclick();
  assert.match(ui.status.textContent,/Already reviewed/);
  ui.track.currentTime=9;ui.boundary.onclick();next.key({key:'p'});
  ui.track.currentTime=10;next.key({key:'u'});next.key({key:'u'});
  ui.track.currentTime=11;ui.break.onclick();
  ui.track.currentTime=12;ui.boundary.onclick();ui.save.onclick();
  assert.deepEqual(JSON.parse(await next.output().text()),{...review,
    dropReview:[[0,2],[2,8],[9,12],[12,15]],drops:[1,4,9],builds:[10],breaks:[11]});
  const resumed=openReview();
  resumed.elements.markerFile.files=[next.output()];
  await resumed.elements.markerFile.onchange();
  resumed.elements.save.onclick();
  assert.deepEqual(JSON.parse(await resumed.output().text()),JSON.parse(await next.output().text()));
  assert(ui.undo.disabled&&resumed.elements.reopen.disabled);
  ui.reopen.onclick();
  assert(next.warns());
  assert.equal(ui.track.currentTime,9);
  assert(ui.save.disabled&&ui.track.paused);
  ui.track.currentTime=13;ui.boundary.onclick();
  assert.match(ui.status.textContent,/overlaps/);
  for(const kind of ['break','build','drop']){
    ui.undo.onclick();
    assert.ok(ui.status.textContent.startsWith('Removed '+kind+' at '));
  }
  assert(ui.undo.disabled);
  ui.cancel.onclick();
  assert(next.warns());
  assert(ui.reopen.disabled&&!ui.save.disabled);
  ui.save.onclick();
  assert(!next.warns());
  assert.deepEqual(JSON.parse(await next.output().text()),review);
  const practice=openReview();
  const p=practice.elements;
  p.skipDrops.checked=true;p.boundary.onclick();
  assert(p.skipDrops.disabled&&p.drop.disabled);
  practice.key({key:'p'});p.track.currentTime=3;p.boundary.onclick();
  assert.match(p.status.textContent,/Add a mark/);
  practice.key({key:'b'});p.track.currentTime=5;p.boundary.onclick();
  p.save.onclick();
  const timing={duration:20,timingReview:[[2,5]],beats:[3]};
  assert.deepEqual(JSON.parse(await practice.output().text()),timing);
  p.skipDrops.checked=false;
  p.reopen.onclick();
  assert(p.skipDrops.checked&&p.drop.disabled);
  p.track.currentTime=5;p.boundary.onclick();
  p.skipDrops.checked=false;
  p.track.currentTime=0;p.boundary.onclick();
  p.track.currentTime=2;p.boundary.onclick();p.save.onclick();
  const mixed={...timing,dropReview:[[0,2]],drops:[]};
  assert.deepEqual(JSON.parse(await practice.output().text()),mixed);
  const restore=openReview();
  const r=restore.elements;
  for(const bad of [{...mixed,drops:[3]},{...mixed,dropReview:[[0,3]]},{...timing,beats:[]}]){
    r.markerFile.files=[new Blob([JSON.stringify(bad)])];
    await r.markerFile.onchange();
    assert(r.save.disabled&&!r.resume.disabled);
  }
  r.markerFile.files=[practice.output()];await r.markerFile.onchange();
  assert.match(r.reviewed.textContent,/drops skipped/);
  r.save.onclick();
  assert.deepEqual(JSON.parse(await restore.output().text()),mixed);
  const legacy=openReview().elements;
  legacy.markerFile.files=[new Blob(['{"dropReview":[[1,4]],"drops":[]}'])];
  await legacy.markerFile.onchange();
  assert(!legacy.save.disabled);
  console.log('Independent review export, validated resume and protected marks passed');
}).catch(err=>{console.error(err);process.exitCode=1});
