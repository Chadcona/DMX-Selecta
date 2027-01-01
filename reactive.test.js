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
// Toggle mid-stream, without resetting the chase or changing tempo.
for(const rate of [11025,44100,48000])for(const bpm of [165,174,185]){
  const timing={fastSnare:false},clock=make(rate,1,{timing}),baseline=make(rate);
  const ms=15000/bpm;
  const roll=Int16Array.from({length:Math.round(rate*ms*32/1000)},(_,i)=>{
    const t=(i*1000/rate)%ms;
    return 20000*Math.sin(2*Math.PI*900*t/1000)*Math.exp(-t*.08);
  });
  for(const enabled of [false,true,false]){
    timing.fastSnare=enabled;
    const start=clock.read().hits[1].count;
    for(let i=0;i<roll.length;i+=256)clock.push(roll.subarray(i,i+256));
    baseline.push(roll);
    const {hits,...rest}=clock.read(),{hits:normal,...reference}=baseline.read();
    assert.equal(hits[1].count-start,enabled?32:16);
    assert.deepEqual(hits[0],normal[0]);
    assert.deepEqual(hits[2],normal[2]);
    assert.deepEqual(rest,reference);
    const silence=new Int16Array(rate);
    clock.push(silence);baseline.push(silence);
  }
}
// At the retrigger boundary, every hit should advance the chase exactly
// once. A roll one analysis hop faster must still be rate limited.
for(const rate of [11025,44100,48000]){
  for(const [instrument,hz,limit] of [[0,70,130],[1,900,110]]){
    for(const ms of [limit,limit-10]){
      const clock=make(rate);
      const roll=Int16Array.from({length:Math.round(rate*ms*30/1000)},(_,i)=>{
        const t=(i*1000/rate)%ms;
        return 20000*Math.sin(2*Math.PI*hz*t/1000)*Math.exp(-t*.08);
      });
      for(let i=0;i<roll.length;i+=512)clock.push(roll.subarray(i,i+512));
      const count=clock.read().hits[instrument].count;
      if(ms===limit)assert.equal(count,30);
      else assert(count>0&&count<30);
    }
  }
}
console.log('Kick and snare retrigger boundaries remain stable across sample rates');
// Change one gate on a running clock. Weak attacks should stop advancing
// that chase without changing other instruments, spectrum, gain or time.
for(const rate of [11025,44100,48000]){
  for(const [index,hz] of [70,900,rate===11025?3500:8000].entries()){
    const gateDb=[0,0,0],gated=make(rate,1,{gateDb}),normal=make(rate);
    for(const [db,peak,count] of [[0,1200,1],[25,1200,1],[25,20000,2],[0,1200,3]]){
      gateDb[index]=db;
      const pulse=Int16Array.from({length:rate},(_,i)=>
        peak*Math.sin(2*Math.PI*hz*i/rate)*Math.exp(-35*i/rate));
      const split=Math.round(rate*.05);
      gated.push(pulse.subarray(0,split));
      assert.equal(gated.read().hits[index].gated,db===25&&peak===1200);
      gated.push(pulse.subarray(split));
      assert.equal(gated.read().hits[index].gated,false);
      normal.push(pulse);
      const a=gated.read(),b=normal.read();
      assert.equal(a.hits[index].count,count);
      a.hits[index]=b.hits[index];
      assert.deepEqual(a,b);
    }
  }
}
console.log('Independent live drum gates, strong attacks and sensitivity restoration passed');
// Two simultaneous tones 20 Hz apart produce a steady 50 ms ripple.
// It must stop stepping the chase after startup. A louder attack over
// those same tones must still register, including on packet boundaries.
for(const rate of [11025,44100,48000]){
  for(const [index,hz] of [[1,880],[2,rate===11025?3500:5500]]){
    const c=make(rate);
    const second=attack=>Int16Array.from({length:rate},(_,i)=>{
      const t=i/rate;
      const a=Math.sin(2*Math.PI*hz*t),b=Math.sin(2*Math.PI*(hz+20)*t);
      return 4000*(a+b)+(attack?18000*a*Math.exp(-80*(t%.25)):0);
    });
    const tone=second(false);
    c.push(tone);
    const start=c.read().hits[index].count;
    assert(start>=1&&start<=2);
    for(let i=0;i<tone.length;i+=256)c.push(tone.subarray(i,i+256));
    assert.equal(c.read().hits[index].count,start);
    assert(c.read().gain>0);
    c.push(second(true));
    assert.equal(c.read().hits[index].count,start+4);
  }
}
console.log('Sustained tone pairs stop advancing snare and hat chases while new hits pass');
// Sustained bass pairs 25 Hz apart previously caused dozens of kick
// triggers. Retain the first attack and distinct kicks over the notes.
for(const rate of [11025,44100,48000]){
  for(const hz of [60,80,100]){
    const clock=make(rate);
    const pair=Int16Array.from({length:rate*2},(_,i)=>{
      const t=i/rate;
      return 4000*(Math.sin(2*Math.PI*hz*t)+Math.sin(2*Math.PI*(hz+25)*t));
    });
    clock.push(pair);
    const initial=clock.read().hits[0].count;
    assert(initial>=1&&initial<=2);
    for(let i=0;i<pair.length;i+=256)clock.push(pair.subarray(i,i+256));
    assert.equal(clock.read().hits[0].count,initial);
    clock.push(pair.map((v,i)=>{
      const t=i/rate;
      return v+21000*Math.sin(2*Math.PI*72*t)*Math.exp(-35*(t%.25));
    }));
    assert.equal(clock.read().hits[0].count,initial+8);
  }
}
// A sustained sub note used to advance the kick chase up to five times.
for(const rate of [11025,44100,48000]){
  for(const hz of [20,25,30,35]){
    const clock=make(rate);
    const signal=Int16Array.from({length:rate*2},(_,i)=>{
      const t=i/rate;
      const tone=6000*Math.sin(2*Math.PI*t*hz);
      const kick=20000*Math.sin(2*Math.PI*72*t)*Math.exp(-35*(t%.25));
      return t<1?tone:tone+kick;
    });
    for(let i=0;i<rate;i+=128)clock.push(signal.subarray(i,Math.min(rate,i+128)));
    assert.equal(clock.read().hits[0].count,1);
    assert(clock.read().gain>.5);
    for(let n=1;n<=4;n++){
      const end=Math.round(rate*(1+n/4));
      clock.push(signal.subarray(Math.round(rate*(1+(n-1)/4)),end));
      assert.equal(clock.read().hits[0].count,n+1);
    }
  }
}
console.log('Sustained sub-bass holds one kick while distinct attacks advance the chase');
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
// Changing placement must preserve all ten bands and camera order.
for(let cols=1;cols<=5;cols++){
  const lamps=fixtures.slice(0,cols),layout=Reactive.layout(lamps.slice().reverse());
  for(let bin=0;bin<10;bin++){
    const input={hits:[],spectrum:Array.from({length:10},(_,i)=>Number(i===bin))};
    function values(bass){
      const layer=Reactive.layer(layout,input,'Spectrum',[],1,{bass});
      return lamps.map(lamp=>layer(lamp,0));
    }
    assert.deepEqual(values('Right'),values('Left').reverse());
    for(const bass of ['Centre','Edges']){
      const lit=values(bass);
      assert(lit.includes(1));
      assert.deepEqual(lit,lit.slice().reverse());
      if(bin===0||bin===9){
        const atEdge=(bin===0)===(bass==='Edges');
        assert.equal(lit[atEdge?0:Math.floor(cols/2)],1);
        if(cols>2)assert.equal(lit[atEdge?Math.floor(cols/2):0],0);
      }
    }
  }
}
console.log('Mirrored and reversed spectra cover all bands on one to five columns');
const wave=Reactive.layer(rig,frame,'Drums',['Outward wave'],1);
assert.equal(wave(fixtures[12],0),1);
assert.equal(wave(fixtures[14],0),0);
frame.hits[0].age=.16;
assert.equal(wave(fixtures[14],0),1);
frame.hits[0].age=0;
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

for(const preset of Object.values(Reactive.patterns)){
  assert.equal(preset.targets.length,3);
  assert(preset.targets.every(route=>Reactive.routes.includes(route)));
  assert(preset.peak.every(n=>n>=0&&n<=100));
  assert(preset.decay.every(n=>n>=30&&n<=500));
}
const shape={peak:[60,0,0],decay:[200,100,100]};
function response(route,count,age,layout=rig){
  const hits=[{count,age}];
  return Reactive.layer(layout,{hits},'Drums',[route],1,shape);
}
for(const [route,columns] of [['Column chase',[0,1,2,3,4,0,1,2,3]],['Bounce',[0,1,2,3,4,3,2,1,0]]]){
  columns.forEach((col,index)=>{
    const step=response(route,index+1,0);
    for(const [i,f] of fixtures.entries()){
      assert.equal(step(f,0),i%5===col ? .6 : 0);
      assert.equal(step(f,1),i%5===col ? .6 : 0);
    }
  });
}
// Read columns in stage order even when the patch arrives backwards.
for(const [cols,steps] of [
  [2,[[0,1],[0,1]]],
  [3,[[0,2],[1],[0,2]]],
  [4,[[0,3],[1,2],[0,3]]],
  [5,[[0,4],[1,3],[2],[1,3],[0,4]]]
]){
  const lamps=fixtures.filter(f=>f.x<cols).reverse();
  const mirror=Reactive.layout(lamps);
  steps.forEach((lit,i)=>{
    const step=response('Mirror bounce',i+1,0,mirror);
    for(const lamp of lamps)assert.equal(step(lamp,1),lit.includes(lamp.x) ? .6 : 0);
  });
}
const mirrored=Reactive.patterns['Mirror bounce'];
const snare=Reactive.layer(rig,{hits:[{age:Infinity},{age:0,count:2},{age:Infinity}]},
  'Drums',mirrored.targets,.5,mirrored);
assert.equal(snare(fixtures[11],.2),.6);
assert.equal(snare(fixtures[12],.2),.1);
assert.equal(snare(fixtures[13],.2),.6);
assert.equal(response('All',1,.2)(fixture,0),.6*Math.exp(-1));
assert.equal(response('Outward wave',1,.16)(fixtures[14],0),.6);
for(const route of Reactive.routes.slice(1)){
  const lamp={ready:true,x:12,y:16};
  assert.equal(response(route,2,0,Reactive.layout([lamp]))(lamp,0),.6,route);
}
for(const cols of [2,3,4,5]){
  const lamps=fixtures.slice(0,cols),small=Reactive.layout(lamps);
  for(const count of [1,2]){
    const sides=response('Alternate sides',count,0,small);
    for(const lamp of lamps){
      const offset=lamp.x-(cols-1)/2;
      const active=count===1?offset<0:offset>0;
      assert.equal(sides(lamp,1),offset===0?1:active ? .6 : 0);
    }
  }
  const first=response('Outward wave',1,0,small);
  assert.equal(first(lamps[Math.floor((cols-1)/2)],0),.6);
  assert.equal(first(lamps[Math.floor(cols/2)],0),.6);
  if(cols>2)assert.equal(response('Outward wave',1,.16,small)(lamps[0],0),.6);
  const inward=response('Inward wave',1,0,small);
  for(const lamp of lamps){
    const edge=Math.min(lamp.x,cols-1-lamp.x);
    assert.equal(inward(lamp,0),edge===0 ? .6 : 0);
    if(edge){
      const delay=.16*edge/Math.floor((cols-1)/2);
      assert.equal(response('Inward wave',1,delay-.001,small)(lamp,0),0);
      assert.equal(response('Inward wave',1,delay,small)(lamp,0),.6);
    }
  }
  for(const route of ['Centre','Edges','Alternate sides','Column chase','Bounce']){
    const on=response(route,1,0,small);
    assert(lamps.some(lamp=>on(lamp,0)===.6),route);
  }
}
const mixedStep=Reactive.layer(rig,frame,'Drums',['Column chase'],.5,shape);
assert.equal(mixedStep(fixtures[14],1),.5);
assert.equal(mixedStep(fixtures[11],1),.8);
assert.equal(response('Edges',1,0)(fixture,.75),.75);
assert.equal(response('Bounce',1,0)(fixtures[14],1),0);
shape.peak[0]=0;
assert.equal(response('Bounce',1,0)(fixtures[14],1),1);
assert.equal(response('All',1,0)(fixture,.75),.75);
const hats=Reactive.patterns['Pulse & chase'];
const simultaneous={hits:[{count:1,age:.16},{count:1,age:0},{count:3,age:0}]};
const layered=Reactive.layer(rig,simultaneous,'Drums',hats.targets,1,hats);
assert.equal(layered(fixtures[10],0),1);
assert.equal(layered(fixtures[12],0),.65);
assert.equal(layered(fixtures[11],0),.9*Math.exp(-1));
console.log('Drum presets, chase direction, peak, decay, simultaneous hits and single lamps passed');

// Rapid 150 ms kicks arrive before their predecessors reach the edges.
const roll=make(48000);
for(let j=0;j<50;j++){
  roll.push(Int16Array.from({length:480},(_,i)=>{
    const t=((j%15)*480+i)/48000;
    return 20000*Math.sin(440*t)*Math.exp(-45*t);
  }));
  const current=roll.read();
  const inward=Reactive.layer(rig,current,'Drums',['Inward wave'],1);
  const travel=Reactive.layer(rig,current,'Drums',['Outward wave'],1);
  for(let col=0;col<5;col++){
    assert.equal(inward(fixtures[col],0),travel(fixtures[Math.abs(col-2)],0));
  }
  if(j<16)assert.equal(travel(fixtures[14],0),0);
  if(j%15===0)assert.equal(travel(fixtures[12],0),1);
  if(j>=16&&j%15===1)assert(travel(fixtures[14],0)>.999);
}
assert.equal(roll.read().hits[0].prior.length,3);
roll.push(new Int16Array(48000));
assert.equal(roll.read().hits[0].prior.length,0);
assert.equal(Reactive.layer(rig,roll.read(),'Drums',['Outward wave'],1)(fixtures[14],0),0);
assert.equal(Reactive.layer(rig,roll.read(),'Drums',['Inward wave'],1)(fixtures[12],0),0);
console.log('Overlapping waves reach the edges and silence clears pending pulses');

// Separate channel histories must survive split callbacks, polarity inversion
// and silent intervals without cancellation or leakage between the channels.
for(const rate of [44100,48000]){
  const mono=Reactive.detector(rate,1),stereo=Reactive.detector(rate,2);
  const hop=rate/100;
  for(let n=0;n<100;n++){
    const samples=Int16Array.from({length:hop},(_,i)=>
      n%20<6?18000*Math.sin(2*Math.PI*(n*hop+i)*75/rate):0);
    const pair=Int16Array.from({length:2*hop},(_,i)=>samples[i>>1]*(i%2?-1:1));
    mono.add(samples,0,hop);
    stereo.add(pair,0,256);
    stereo.add(pair,256,pair.length);
    const time=(n+1)/100;
    mono.tick(time,false);
    stereo.tick(time,false);
    assert.deepEqual(stereo.read(time),mono.read(time));
  }
}
