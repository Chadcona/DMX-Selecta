'use strict';
const assert=require('node:assert/strict');
const make=require('./stream-analysis');
const Reactive=require('./reactive');
const Lab=require('./engine');
for(const rate of [11025,44100,48000]){
  for(const [index,hz] of [70,900,rate===11025?3500:8000].entries()){
    const clock=make(rate);
    const pulses=Int16Array.from({length:rate},(_,i)=>{
      const t=i/rate;
      return 20000*Math.sin(t*hz*2*Math.PI)*Math.exp(-(t%.25)*35);
    });
    const start=Math.round(rate*.02);
    clock.push(pulses.slice(0,start));
    assert(clock.read().hits[index].pulse>.8);
    clock.push(pulses.slice(start));
    const counts=clock.read().hits.map(hit=>hit.count);
    assert.deepEqual(counts,[0,1,2].map(i=>i===index?4:0));
    clock.push(new Int16Array(rate));
    assert(clock.read().spectrum.every(v=>v===0));
    assert(clock.read().hits.every(hit=>hit.pulse===0));
  }
}
const bass=make(48000);
bass.push(Int16Array.from({length:48000},(_,i)=>15000*Math.sin(i*140*Math.PI/24000)));
assert.deepEqual(bass.read().hits.map(h=>h.count),[1,0,0]);
const fixtures=Array.from({length:25},(_,i)=>({x:i%5,y:Math.floor(i/5),ready:true}));
const rig=Reactive.layout(fixtures.slice().reverse());
const frame={hits:[{count:1,age:0,pulse:1},{count:0,age:Infinity,pulse:0},{count:0,age:Infinity,pulse:0}],
  spectrum:[1,0,.5,0,0,0,0,0,0,0]};
assert.equal(Reactive.layer(rig,frame,'Off'),null);
assert.equal(Reactive.layer(rig,frame,'Both',undefined,0),null);
const spectrum=Reactive.layer(rig,frame,'Spectrum',undefined,1);
assert.equal(spectrum(fixtures[0],0),1);
assert.equal(spectrum(fixtures[1],1),0);
assert.equal(spectrum(fixtures[11],0),.5);
assert.equal(spectrum(fixtures[21],0),1);
assert.equal(spectrum(fixtures[24],1),0);
const wave=Reactive.layer(rig,frame,'Drums',['Outward wave'],1);
assert.equal(wave(fixtures[12],0),1);
assert.equal(wave(fixtures[14],0),0);
frame.hits[0].age=.16;
assert.equal(wave(fixtures[14],0),1);
const sides=Reactive.layer(rig,frame,'Drums',['Alternate sides'],1);
assert.equal(sides(fixtures[10],0),1);
assert.equal(sides(fixtures[14],0),0);
frame.hits[0].count++;
assert.equal(sides(fixtures[10],0),0);
assert.equal(sides(fixtures[14],0),1);
const all=Reactive.layer(rig,frame,'Drums',['All'],.7);
const wheel=Object.assign(fixtures[0],{selector:1});
assert.equal(all(wheel,.25),.25);
wheel.master=2;
assert(all(wheel,.25)>.25);
assert.equal(all(fixtures[12],0),.7);
const fixture=Object.assign(fixtures[12],{channels:[1],map:'W'});
const dmx=Lab.render([fixture],0,'All on',{layer:spectrum});
assert.equal(dmx[1],0);
const pulse=Lab.render([fixture],0,'All on',{layer:all});
assert.equal(pulse[1],255);
assert.equal(Lab.applyMaster([fixture],pulse,0)[1],0);
console.log('Drum estimates, spectrum placement, wave, side alternation and master priority passed');

const checkSync=require('./check-sync');
const baseline=checkSync(),slower=checkSync({cameraMs:150});
assert.equal(baseline.pulses,16);
assert.equal(baseline.medianCaptureMs,slower.medianCaptureMs);
assert.equal(slower.medianArrivalMs-baseline.medianArrivalMs,100);
assert(baseline.minCaptureMs>=55&&baseline.maxCaptureMs<120);
assert(checkSync({fixtureMs:0}).medianCaptureMs<baseline.medianCaptureMs);
console.log('Virtual camera timing separates frame arrival from light onset');
