'use strict';
const assert=require('node:assert/strict'),Mood=require('./mood');
const red=[255,0,0],blue=[0,0,255],green=[0,255,0];
const pair=[red,blue],trio=[red,green,blue];
const frame=(t,stops=pair,style)=>Array.from({length:25},(_,i)=>Mood.colour(i,stops,t,style));
const solid=c=>Array(25).fill(c);
assert.deepEqual(frame(.25),solid(red));
assert.equal(frame(.30).filter(c=>c[2]===255).length,2);
assert.equal(frame(.30).filter(c=>c[0]===255).length,23);
assert.deepEqual(frame(1),solid(blue));
assert.deepEqual(frame(.5,trio),solid(green));
assert.deepEqual(frame(.55,trio),solid(green));
assert.deepEqual(frame(1,trio),solid(blue));
assert.deepEqual(frame(.7,[red]),solid(red));
assert.deepEqual(frame(0,trio,'Split'),frame(1,trio,'Split'));
assert.equal(new Set(frame(.3,trio,'Split')).size,3);
assert.deepEqual(frame(.625,pair,'Blend'),solid([128,0,128]));
for(let i=0;i<25;i++){
  const mirror=i-(i%5)+4-i%5;
  let previous=0;
  for(let n=0;n<=300;n++){
    const c=Mood.colour(i,pair,n/300);
    assert.deepEqual(c,Mood.colour(mirror,pair,n/300));
    assert(c[2]>=previous);
    previous=c[2];
  }
}
assert.equal(Mood.advance(.3,300,300,true),.3);
assert.equal(Mood.advance(.3,30,300,false),.4);
assert.equal(Mood.advance(.3,300,300,false),1);
console.log('Colour dwell, mirror pairs, split, blend, hold and three-colour transitions passed');

const Lab=require('./engine'),Show=require('./show');
const {wheelMonitor}=require('./check-mix');
const settings={names:['Red','Blue'],duration:300,style:'Travel',dwell:25};
const show=require('./examples/mirrored-dnb.json');
const read=overrides=>Show.parse(JSON.stringify({...show,mood:{...settings,...overrides}}));
assert.deepEqual(read({}).mood,settings);
for(const name of Object.keys(Mood.colours))assert.deepEqual(read({names:[name]}).mood.names,[name]);
for(const invalid of [{names:['Red','Red']},{names:[]},{names:['__proto__']},{style:'Random'},{duration:0},{dwell:71}])
  assert.throws(()=>read(invalid));
const found=Array.from({length:25},(_,i)=>({ready:true,map:'RGB',x:16+32*(i%5),y:9+18*Math.floor(i/5)}));
const stops=settings.names.map(Mood.rgb);
const run=Mood.create(settings);
const shuffled=[...found].reverse();
for(const seconds of [0,90,55,47,68,40]){
  const target=run.frame(shuffled,seconds);
  assert.deepEqual(found.map(target),frame(run.progress,stops));
}
run.seek(.3);
const held=found.map(run.frame(found,100));
run.boost();
const split=found.map(run.frame(found,300));
assert.equal(new Set(split.map(c=>c.join())).size,3);
run.boost();
assert.deepEqual(found.map(run.frame(found,300)),held);
assert.equal(run.progress,.3);
assert(run.held);
const two=[found[0],found[4]];
assert.deepEqual(two.map(Mood.create({...settings,style:'Split'}).frame(two,0)),stops);
const testSingle=Mood.create(settings);
const single=[found[0],{ready:false,map:'RGB',x:100,y:50},{ready:true,map:'W',x:120,y:60}];
const singleFrame=testSingle.frame(single,187.5);
assert.deepEqual(single.map(singleFrame),[Mood.colour(0,stops,.625,'Blend'),null,null]);

// Observe final selector bytes, including wheel settling, across changes.
const rig=Lab.createRig(42,'array',{rows:1,cols:4,type:'MDFX',mirror:true});
const scan=Lab.detect((dmx,time)=>rig.camera(dmx,6,time));
let result;
do result=scan.next();while(!result.done);
const wheels=result.value.found;
assert.equal(wheels.length,4);
const watch=wheelMonitor(wheels,500),states=new Map();
const blend=Mood.create({...settings,duration:30,style:'Blend'});
let changes=0;
for(let ms=0;ms<=32000;ms+=50){
  const target=blend.frame(wheels,ms ? .05 : 0);
  for(const f of wheels)assert(stops.some(c=>c.join()===target(f).join()));
  const gain=ms>=20000&&ms<20200?0:100;
  const raw=Lab.render(wheels,0,'All on',{states,mood:target,now:ms,outputPercent:gain,settleMs:500});
  changes=watch(Lab.applyMaster(wheels,raw,gain),ms);
  if(ms<20000)assert.equal(changes,0);
}
assert.equal(changes,4);
console.log('Live mood layout, hold, trio return, saved settings and stepped wheel settling passed');
