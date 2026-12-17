'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/listen.html','utf8');
const elements=Object.fromEntries([...html.matchAll(/id="(\w+)"/g)].map(([,id])=>[id,{}]));
let key,download;
const document={getElementById:id=>elements[id],addEventListener:(_,fn)=>key=fn,
  createElement:()=>({click(){assert.equal(this.download,'markers.json')}})};
const {track,boundary,undo,save}=elements;
Object.assign(track,{duration:20,currentTime:2,muted:true,pause(){this.paused=true}});
vm.runInNewContext(fs.readFileSync(__dirname+'/listen.js','utf8'),{
  document,Blob,setTimeout(){},URL:{createObjectURL:blob=>{download=blob;return 'blob:test'}}
});
assert(save.disabled);
boundary.onclick();
track.currentTime=6;key({key:'b'});key({key:'b'});
track.currentTime=3;key({key:'b'});key({key:'d'});
track.currentTime=5;elements.drop.onclick();undo.onclick();
track.currentTime=4;elements.drop.onclick();boundary.onclick();
assert(save.disabled);
track.currentTime=8;boundary.onclick();
assert(track.paused&&!save.disabled);
save.onclick();
const single=download;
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
track.currentTime=9;boundary.onclick();
key({key:'b'});undo.onclick();
elements.cancel.onclick();
assert(!save.disabled);
track.currentTime=12;boundary.onclick();
track.currentTime=15;boundary.onclick();
save.onclick();
Promise.all([single.text(),download.text()]).then(([text,multi])=>{
  assert.deepEqual(JSON.parse(multi),{dropReview:[[0,2],[2,8],[12,15]],beats:[3,6],downbeats:[3],drops:[1,4]});
  assert.deepEqual(JSON.parse(text),{dropReview:[[2,8]],beats:[3,6],downbeats:[3],drops:[4]});
  console.log('Independent listening review export passed');
}).catch(err=>{console.error(err);process.exitCode=1});
