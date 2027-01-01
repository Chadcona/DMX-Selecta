'use strict';
const assert=require('node:assert/strict');
const udp=require('node:dgram');
const {once}=require('node:events');
const Bench=require('./bench-core');
const {sender,packet,localAddress}=require('./bench-server');

for(const invalid of ['', '0 D','512 RGB','1 D\n1 D','1 RGB\n3 D','3 RRG','1 RESET','1 -','-3 W']){
  assert.throws(()=>Bench.patch(invalid),invalid);
}
assert.throws(()=>Bench.patch('\n145 RGBWA-\n151 RGBWA-\n150 RGB'),/Line 4 · Slot 150 overlaps line 2.*RGB at 150–152 conflicts with RGBWA- at 145–150/);
assert.throws(()=>Bench.patch('1 RGB\n511 RGB'),/Line 2/);
assert.throws(()=>Bench.patch('1 RGB\n4 RESET'),/Line 2/);
const patch='1 GRB\n5 DRGBW--\n512 D';
const lamps=Bench.patch(patch);
const frame=Bench.frame(lamps,[1,1,4],[1,0,0]);
assert.deepEqual([...frame.slice(0,11)],[0,38,0,0,255,38,0,0,0,0,0]);
assert.equal(frame[511],38);
assert(!Bench.frame(lamps,[0,0,0]).some(Boolean));
assert.equal(Bench.frame(lamps,[NaN])[0],0);
for(const universe of [1,2,258,32768]){
  const address=packet(frame,universe,1).readUInt16LE(14);
  assert.equal(Bench.universeLabel(universe),'DMXking '+universe+' → Art-Net '+address);
}
for(const invalid of [NaN,0,1.5,32769])assert.equal(Bench.universeLabel(invalid),'');
const dmx=packet(frame,258,255);
assert.equal(dmx.length,530);
assert.deepEqual([...dmx.slice(0,18)],[65,114,116,45,78,101,116,0,0,80,0,14,255,0,1,1,2,0]);
assert.equal(dmx[529],38);
assert.throws(()=>packet(frame,0,1));
const nic=[{family:'IPv4',address:'192.168.1.85',netmask:'255.255.255.0'}];
assert.equal(localAddress('192.168.1.112',nic),nic[0].address);
for(const ip of ['192.168.1.0','192.168.1.85','192.168.1.255','192.168.0.112','127.0.0.1','8.8.8.8','foo'])
  assert.throws(()=>localAddress(ip,nic));
const blank=new Uint8Array(160*90*4);
function spot(x,colour){
  const image=blank.slice();
  for(let j=10;j<14;j++)for(let i=x;i<x+4;i++)image.set(colour,4*(j*160+i));
  return image;
}
const first=spot(10,[120,20,10]),second=spot(80,[0,125,20]);
assert.equal(Bench.locate(blank,first).tone,'R');
assert.equal(Bench.locate(blank,second).tone,'G');
assert.equal(Bench.locate(blank,blank),null);
assert.equal(Bench.locate(blank,first.map((v,i)=>v+second[i])),null);
// A hollow beam has no colour signal at its centre. A disconnected white
// reflection inside it must not turn the blue ring into a white channel.
const ring=blank.slice();
for(let y=20;y<=34;y++)for(let x=20;x<=34;x++){
  if(Math.max(Math.abs(x-27),Math.abs(y-27))===7)ring[4*(160*y+x)+2]=140;
}
assert.equal(Bench.locate(blank,ring).tone,'B');
for(let x=26;x<=28;x++)ring.set([200,200,200],4*(160*27+x));
assert.equal(Bench.locate(blank,ring).tone,'B');
const clipped=spot(20,[255,255,255]);
const whiteout=Bench.locate(blank,clipped);
assert.equal(whiteout.tone,'?');
assert.equal(Bench.discover([{...whiteout,start:1}]).valid.length,0);
assert.equal(Bench.locate(blank,spot(20,[180,180,180])).tone,'W');
clipped.set([0,0,30],4*(160*10+20));
assert.equal(Bench.locate(blank,clipped).tone,'?');
for(let x=20;x<24;x++)clipped.set([5,15,180],4*(160*10+x));
assert.equal(Bench.locate(blank,clipped).tone,'B');
// The 18% boundary is inclusive. Report a small overshoot without rounding it away.
const wide=blank.slice();
wide.fill(100,0,2592*4);
assert(Bench.locate(blank,wide));
const over=wide.slice();
over[2592*4]=100;
const faint=blank.slice();
faint[0]=faint[4]=faint[8]=25;
for(const [image,expected] of [[blank,/No clear/],[faint,/too faint/],[over,/18.1%.*18% maximum/],
  [blank.map(()=>255),/100%.*18% maximum/],
  [first.map((v,i)=>v+second[i]),/Multiple bright.*51% across, 13% down and 7% across, 13% down/]]){
  let reason='';
  assert.equal(Bench.locate(blank,image,text=>{reason=text}),null);
  assert.match(reason,expected);
}
assert.throws(()=>Bench.confirm({x:10,y:12},{x:21,y:12},[]),/moved between pulses/);
const nearbySpots=[{x:6,y:12,start:169},{x:14,y:12,start:151},{x:15,y:12,start:145}];
const checkSpot=(x,others)=>Bench.confirm({x:x-1,y:12},{x:x+1,y:12},others);
assert.throws(()=>checkSpot(10,nearbySpots),/addresses 169, 151\. Separate/);
assert.throws(()=>checkSpot(6,nearbySpots),/address 169\. Separate/);
assert.deepEqual(checkSpot(20,nearbySpots),{x:20,y:12});
const responses=[...'GBRWRRGB'].map((tone,i)=>({start:i+1,x:i<4?80:15,y:12,tone}));
const {valid,rejected}=Bench.discover(responses);
assert.equal(valid[0].map,'GBRW');
assert.equal(rejected.length,1);
const discoverRGB=xs=>Bench.discover(xs.map((x,i)=>({x,y:12,start:145+i,tone:'RGB'[i]})));
for(const xs of [[10,6,14],[6,14,10],[14,10,6],[10,8,13]]){
  assert.throws(()=>discoverRGB(xs),/Ambiguous spot at slots 145, 146, 147/);
}
assert.equal(discoverRGB([10,8,12]).valid[0].map,'RGB');
for(const xs of [[10,14,12],[14,12,10],[12,10,14]]){
  assert.equal(discoverRGB(xs).valid[0].x,12);
}
// All individual colours clear the white spot, but their centre is too close.
assert.throws(()=>Bench.discover([...[8,12,8].map((x,i)=>({x,y:10,start:145+i,tone:'RGB'[i]})),
  {x:10,y:14.6,start:151,tone:'W'}]),/overlap at addresses 145 and 151/);
// Saved files cannot transport approval, addresses of nodes, temporary
// readings, camera frames or the sender key into another session.
const saved=Bench.snapshot([{...valid[0],secret:'discard'},{start:512,map:'D',x:15,y:12}],'real');
assert.deepEqual(saved.fixtures,[{start:1,map:'GBRW',x:80,y:12},{start:512,map:'D',x:15,y:12}]);
const json=JSON.stringify({...saved,key:'discard',approved:true,ip:'192.168.1.2'});
const restored=Bench.restore(json,'real');
assert.deepEqual(restored,saved.fixtures);
assert.deepEqual(Bench.frame(restored,[.6,.9],[0,0,1]),Bench.frame(saved.fixtures,[.6,.9],[0,0,1]));
assert.throws(()=>Bench.restore(json,'demo'),/interchanged/);
assert.throws(()=>Bench.restore(JSON.stringify({...saved,mode:'demo'}),'real'),/interchanged/);
assert.throws(()=>Bench.restore('bad json','real'));
assert.throws(()=>Bench.restore(' '.repeat(16385),'real'));
assert.throws(()=>Bench.restore(JSON.stringify({...saved,version:2}),'real'));
for(const override of [{map:'RGB\n2 D'},{map:'WW'},{start:3},{start:513},{start:'12'},
  {x:160},{y:90},{y:-1},{x:null},{x:81,y:13}]){
  const fixtures=[restored[0],{...restored[1],...override}];
  assert.throws(()=>Bench.restore(JSON.stringify({...saved,fixtures}),'real'));
}
assert.throws(()=>Bench.snapshot([],'real'));
console.log('Camera patch round-trip, slot validation, demo isolation and transient data removal passed');
const levels=Bench.look([{x:85},{x:30}],0,'Horizontal');
assert(levels[0]<levels[1]);
// Pairs must stay simultaneous in a skewed camera view, including
// even rigs, vertical stacks with jitter and scrambled patch order.
const pairs=(xs,t)=>Bench.look(xs.map(x=>({x})),t,'Pairs');
const skewed=[110,10,25,140,114,26];
for(let t=0;t<=5000;t+=125){
  const [a,b,c,d,e,f]=pairs(skewed,t);
  assert.equal(a,c);assert.equal(a,e);assert.equal(a,f);
  assert.equal(b,d);
  assert.deepEqual(pairs([...skewed].reverse(),t),pairs(skewed,t).reverse());
  for(const value of [a,b])assert(value>=.08&&value<=1);
}
assert.equal(pairs(skewed,0)[0],1);
assert.equal(pairs(skewed,3250)[1],1);
assert.deepEqual(pairs([35,130],0),[1,1]);
assert.deepEqual(pairs([55],0),[1]);
assert.equal(pairs([0,5,16,95,150],0)[2],1);
assert.equal(pairs([0,5,16,95,150],1625)[1],1);
assert.equal(pairs([0,5,16,95,150],1625)[3],1);
assert.deepEqual(Bench.look([{x:20},{x:120}],0,'Wash'),[.7,.7]);
console.log('Camera column pairing preserves symmetry across different spacing and patch orders');
// A one-pixel vertical offset used to become a full chase across
// a single row. Preserve measured distances between distinct groups.
for(const style of ['Horizontal','Vertical']){
  const line=(values,t)=>Bench.look(values.map((v,i)=>style==='Vertical'?{x:i*12,y:v}:{x:v,y:i*12}),t,style);
  for(let t=0;t<5000;t+=125){
    const single=line([22,23,26],t);
    assert.equal(new Set(single).size,1);
    const noisy=line([55,17,72,13,53,74],t);
    const exact=line([54,15,73],t);
    assert.deepEqual(noisy,[...exact,exact[1],exact[0],exact[2]]);
  }
  assert.equal(line([10,15,30],812.5)[1],1);
  assert.equal(line([10,14,18],3250)[2],1);
  assert.deepEqual(line([],0),[]);
}
console.log('Camera jitter keeps adjacent rows and columns together without flattening distinct distances');
const stacked=[[1,2,1,4],[4,2,5,4],[7,7,5,4]];
assert.match(Bench.overlapHint(stacked,false),/1, 4.*Height/);
assert.match(Bench.overlapHint(stacked,true),/4, 7.*Depth/);
assert.match(Bench.overlapHint([[1,0,0,0],[4,0,0,0]],true),/share a mount/);
assert.equal(Bench.overlapHint(Bench.demoRoom(),false),'');
const stage=[{x:128,y:47},{x:30,y:55},{x:77,y:28}];
const originalStage=JSON.stringify(stage);
for(const [style,expected] of Object.entries({Horizontal:[3,1,2],Vertical:[2,3,1],Upward:[2,1,3],Pairs:[2,2,1],Wash:[0,0,0]})){
  assert.deepEqual(Bench.steps(stage,style),expected);
  assert.equal(JSON.stringify(stage),originalStage);
}
assert.deepEqual(Bench.steps(skewed.map(x=>({x})),'Pairs'),[1,2,1,2,1,1]);
let now=0;
const log=[],engine=sender(data=>log.push(data),()=>now);
const settings={universe:1,patch,approved:true,ip:'127.0.0.1'};
assert.throws(()=>engine.arm({...settings,approved:false}));
const key=engine.arm(settings);
const command={key,levels:[1,1,1],colour:[1,0,0]};
assert(!log[0].slice(18).some(Boolean));
assert.throws(()=>engine.arm(settings));
engine.update(command);engine.tick();
assert.deepEqual([...log.at(-1).slice(18)],[...frame]);
now=401;engine.tick();
assert(!log.at(-1).slice(18).some(Boolean));
assert.throws(()=>engine.update(command));
for(let i=0;i<8;i++)engine.tick();
const other=engine.arm(settings);
assert.throws(()=>engine.update(command));
assert.throws(()=>engine.update({...command,key:other,levels:[1,1,100]}));
assert.throws(()=>engine.update({...command,key:other}));
console.log('Camera grouping, restricted patch, ArtDmx encoding, latched timeout and stale command checks passed');

(async()=>{
  const rx=udp.createSocket('udp4'),tx=udp.createSocket('udp4');
  try{
    rx.bind(0,'127.0.0.1');await once(rx,'listening');
    const output=sender((bytes,ip)=>tx.send(bytes,rx.address().port,ip));
    const read=()=>Promise.race([once(rx,'message').then(([msg])=>msg),
      new Promise((_,reject)=>setTimeout(()=>reject(Error('UDP timeout')),1500).unref())]);
    const armed=output.arm(settings);
    assert(!(await read()).slice(18).some(Boolean));
    output.update({...command,key:armed});output.tick();
    assert.deepEqual(await read(),packet(frame,1,2));
    output.dark();
    assert(!(await read()).slice(18).some(Boolean));
    console.log('Loopback UDP received dark, approved output and blackout');
  }finally{rx.close();tx.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

const desk=require('./desk-live');
const duo=[[1,0,0],[0,0,1]];
assert.deepEqual(desk.blend(duo,0),duo[0]);
assert.deepEqual(desk.blend(duo,.5),[.5,0,.5]);
assert.deepEqual(desk.blend(duo,1),duo[1]);
assert.deepEqual(desk.blend(duo,2),duo[0]);
assert.equal(desk.cycleReadout(null,5),null);
// Beat-to-phase conversion can put an exact tenth just above its boundary.
for(const bpm of [160,175]){
  const cycle=desk.chaseClock();
  for(const [seconds,label] of [[.201,'0.3'],[.2,'0.2'],[.1,'0.1'],[.001,'0.1']]){
    const beat=cycle.read(64-seconds*bpm/60,64);
    assert.equal(desk.cycleReadout(beat.ms,5,beat,60/bpm).label,'Beat 64 / 64 · ≈ '+label+'s');
  }
}
assert.deepEqual(desk.cycleReadout(6250,10),{position:.25,label:'Next cycle · 7.5s'});
assert.equal(desk.cycleReadout(4999,3).label,'Next cycle · 0.1s');
assert.equal(desk.cycleReadout(5000,3).label,'Next cycle · 3.0s');
assert.equal(desk.cycleReadout(2500,3,{position:9,length:16}).label,'Beat 9 / 16');
const bands={gain:1,spectrum:[.9,.2,.1,.3,.1,.6,.2,.2,.3,.8]};
const ramp={gain:1,spectrum:Array.from({length:10},(_,i)=>(i+1)/10)};
const reverseBands=[...ramp.spectrum].reverse();
assert.deepEqual(desk.spectrumRow(ramp,0,10,'right'),reverseBands);
assert.deepEqual(desk.spectrumRow(ramp,0,20,'centre'),[...reverseBands,...ramp.spectrum]);
assert.deepEqual(desk.spectrumRow(ramp,0,20,'edges'),[...ramp.spectrum,...reverseBands]);
assert.deepEqual(desk.spectrumRow(bands,0,3),[.9,.6,.8]);
assert.deepEqual(desk.spectrumRow(bands,0,3,'right'),[.8,.6,.9]);
assert.deepEqual(desk.spectrumRow(bands,0,5,'centre'),[.8,.6,.9,.6,.8]);
assert.deepEqual(desk.spectrumRow(bands,0,6,'edges'),[.9,.6,.8,.8,.6,.9]);
assert.deepEqual(desk.spectrumRow(bands,350,3,'centre'),[0,0,0]);
assert.deepEqual(desk.spectrumRow(bands,1,1),[.9]);
assert.deepEqual(desk.spectrumRow(bands,349,20).slice(-2),[.8,.8]);
for(const age of [-1,350])assert.deepEqual(desk.spectrumRow(bands,age,3),[0,0,0]);
assert.deepEqual(desk.spectrumRow({...bands,gain:0},0,3),[0,0,0]);
assert.deepEqual(desk.spectrumRow({gain:1,spectrum:[NaN,-1,2]},0,3),[0,0,1]);
const percussion={gain:1,held:true,hits:[{count:2,age:.01,pulse:.8},{count:0,age:Infinity,pulse:0},{count:1,age:.03,pulse:.4}]};
assert.deepEqual(desk.drumLevels(percussion,10),[{count:2,level:.8},{count:0,level:0},{count:1,level:.4}]);
assert(desk.drumLevels({...percussion,gain:0},20).every(h=>h.level===0));
for(const age of [-1,350,Infinity])assert(desk.drumLevels(percussion,age).every(h=>h.level===0&&h.count===null));
const tracked={gain:.6,held:false,aligning:false,beat:8};
assert.equal(desk.drumAssignments([{start:145},{start:169}]),'Mapped addresses · Kick 145 · Snare 169 · Hi-hat 145');
assert.equal(desk.drumAssignments([{}]),'Virtual heads · Kick 1 · Snare 1 · Hi-hat 1');
assert.deepEqual(desk.drumRow(percussion,0,3,'split',2),[.4,.8,0]);
assert.deepEqual(desk.drumRow(percussion,0,4,'split',3),[.8,.4,0,.8]);
assert.deepEqual(desk.drumRow(percussion,0,3,'split',4),[0,.8,.4]);
assert.deepEqual(desk.drumRow(percussion,0,3,'split',5),[.4,0,.8]);
assert.deepEqual(desk.drumRow(percussion,0,3,'split',1),[0,.4,.8]);
assert.deepEqual(desk.drumRow(percussion,0,2,'split',2),[.4,.8]);
assert.deepEqual(desk.drumRow(percussion,0,5,'split',0,true),[.4,0,.8,0,.4]);
assert.deepEqual(desk.drumRow(percussion,0,6,'split',3,true),[0,.4,.8,.8,.4,0]);
assert.deepEqual(desk.drumRow(percussion,0,3,'split',2,true),[.8,.4,.8]);
assert.deepEqual(desk.drumRow(percussion,0,3,'kick'),[.8,.8,.8]);
assert.deepEqual(desk.drumRow(percussion,0,3,'snare'),[0,0,0]);
assert.deepEqual(desk.drumRow(percussion,0,3,'hat'),[.4,.4,.4]);
assert.deepEqual(desk.drumRow(percussion,0,5,'split'),[.8,0,.4,.8,0]);
assert.deepEqual(desk.drumRow(percussion,0,1,'split'),[.8]);
assert.deepEqual(desk.drumRow(percussion,350,2,'split'),[0,0]);
for(const times of [[0,500,1500,2000,2500],[0,1000,1500,2000]]){
  const history=[];
  const rates=times.map(time=>desk.tapTempo(history,time));
  assert.equal(rates.pop(),120);
  assert(rates.every(rate=>rate===null));
}
// Alternating 120 and 80 BPM intervals must not invent a 96 BPM lock.
for(const [short,long] of [[500,750],[750,500],[350,525],[525,350]]){
  const history=[];
  let now=0;
  for(const gap of [0,short,long,short,long])assert.equal(desk.tapTempo(history,now+=gap),null);
  assert.equal(desk.tapTempo(history,now+long),Math.round(60000/long));
}
for(const [gap,measured,limit] of [[250,240,200],[1040,58,60]]){
  const taps=[];
  for(const time of [0,gap])assert.equal(desk.tapTempo(taps,time),null);
  assert.equal(desk.tapHint(taps),'Taps ≈ '+measured+' BPM · Tap again to set '+limit+' BPM');
  assert.equal(desk.tapTempo(taps,2*gap),limit);
  assert.equal(desk.tapHint(taps),'Taps ≈ '+measured+' BPM · Tempo limited to '+limit+' BPM');
  assert.equal(desk.tapTempo(taps,2*gap+1200),null);
  assert.equal(desk.tapHint(taps),'');
}
for(const gap of [300,1000])assert.equal(desk.tapHint([0,gap,2*gap]),'');
const dottedTie=[];
assert.deepEqual([0,500,1000,1750,2500].map(t=>desk.tapTempo(dottedTie,t)),[null,null,120,120,null]);
assert.match(desk.tapHint(dottedTie),/Keeping current tempo/);
assert.equal(desk.tapTempo(dottedTie,3250),80);
assert.equal(desk.tapHint(dottedTie),'');
const splitTaps=[];
for(const time of [0,500,1000,2000,3000])desk.tapTempo(splitTaps,time);
assert.match(desk.tapHint(splitTaps),/Keeping current tempo/);
desk.tapTempo(splitTaps,3500);
assert.equal(desk.tapHint(splitTaps),'');
desk.tapTempo(splitTaps,5000);
assert.equal(desk.tapHint(splitTaps),'');
const uneven=[];
assert.deepEqual([0,460,1000].map(t=>desk.tapTempo(uneven,t)),[null,null,120]);
const taps=[];
assert.deepEqual([0,100,500,1000,2500].map(t=>desk.tapTempo(taps,t)),[null,null,null,120,null]);
assert.equal(desk.tempoControl({manual:true,bpm:120},500).label,'Release 120 BPM');
// A half-BPM change must be visible before the DJ releases a tempo lock.
const fractional={...tracked,bpm:173.5,tempoLocked:true,detectedBpm:174,tempoState:'Tempo locked'};
assert.equal(desk.autoEstimate(fractional,0),'Auto estimate · 174 BPM · +0.5 BPM');
assert.equal(desk.autoEstimate({...fractional,bpm:173.9,detectedBpm:173.6},0),'Auto estimate · 173.6 BPM · -0.3 BPM');
assert.equal(desk.monitor(fractional,0).tempoText,'173.5 BPM · Tempo locked');
assert.equal(desk.tempoControl(fractional,0).label,'Release 173.5 BPM');
assert.equal(desk.tempoControl({...tracked,bpm:173.9},0).label,'Lock 173.9 BPM');
const beatSample={...tracked,bpm:174};
assert.deepEqual(desk.tempoControl(beatSample,10),{locked:false,disabled:false,label:'Lock 174 BPM'});
assert(desk.tempoControl(null,0).disabled);
assert(desk.tempoControl(beatSample,350).disabled);
assert(desk.tempoControl({...beatSample,aligning:true},0).disabled);
assert.equal(desk.autoEstimate(beatSample,0),'');
const tapped={...beatSample,manual:true,detectedBpm:172};
assert.equal(desk.autoEstimate(tapped,0),'Auto estimate · 172 BPM · -2 BPM');
assert.match(desk.autoEstimate({...tapped,detectedBpm:176},0),/\+2 BPM/);
assert.match(desk.autoEstimate({...tapped,detectedBpm:174},0),/same tempo/);
assert.match(desk.autoEstimate(tapped,350),/No current/);
assert.match(desk.autoEstimate({...tapped,gain:0},0),/No current/);
const quietLock={...beatSample,tempoLocked:true,gain:0};
assert(!desk.timing(quietLock,0));
const silentLock={...quietLock,detectedBpm:null,tempoState:'Tempo locked'};
assert.equal(desk.monitor(silentLock,10).tempoText,'174 BPM · Tempo locked · No signal');
assert.equal(desk.monitor(silentLock,350).tempoText,'Waiting for input');
assert.equal(desk.monitor({...silentLock,gain:1},10).tempoText,'174 BPM · Tempo locked');
assert.equal(desk.monitor({...beatSample,detectedBpm:null,tempoState:'Finding tempo'},10).tempoText,'Finding tempo');
assert.deepEqual(desk.tempoControl(quietLock,0),{locked:true,disabled:false,label:'Release 174 BPM'});
assert(desk.timing(tracked,10));
const previewBeat={...tracked,bpm:120.1};
assert.equal(desk.beatLabel(16,desk.previewSeconds(previewBeat,10,1)),'16 · ≈ 7.99 s');
assert.equal(desk.beatLabel(8,60/128),'8 · ≈ 3.75 s');
assert.equal(desk.beatLabel(32,desk.previewSeconds(previewBeat,350,1)),'32');
assert.equal(desk.previewSeconds(previewBeat,10,16),960/120.1);
assert.equal(desk.previewSeconds(previewBeat,350,16),null);
assert.equal(desk.previewSeconds({...previewBeat,aligning:true},10,16),null);
assert.equal(desk.previewSeconds({...previewBeat,bpm:0},10,16),null);
assert.equal(desk.previewSeconds(previewBeat,10,8),480/120.1);
for(const bpm of [120,120.5,173.5]){
  const seconds=desk.previewSeconds({...previewBeat,bpm},10,1);
  assert(Math.abs(seconds*64*bpm/60-64)<1e-10);
  assert.equal(desk.cycleReadout(0,5,{position:1,length:64},seconds).label,
    'Beat 1 / 64 · ≈ '+(Math.ceil(38400/bpm)/10).toFixed(1)+'s');
}
for(const change of [{gain:0},{held:true},{aligning:true},{beat:NaN}])
  assert(!desk.timing({...tracked,...change},10));
assert(desk.timing(tracked,349.99));
for(const age of [-1,350,NaN,Infinity]){
  assert(!desk.timing(tracked,age));
  assert(!desk.monitor(tracked,age,[]).fresh);
}
assert(!desk.timing(null,0));

// A fresh interface-specific socket per session, retained through blackout.
{
  const events=[],errors=[],callbacks=[];
  const link=require('./bench-server').transport(e=>errors.push(e),()=>nic[0].address,()=>({
    on(){},bind(port,ip){events.push([port,ip])},
    send(data,port,ip,cb){callbacks.push(cb);events.push(data[18])},
    close(){events.push('closed')}
  }));
  const out=sender(link.send,()=>0);
  assert.deepEqual(events,[]);
  for(let i=0;i<2;i++){
    out.arm({ip:'192.168.1.3',universe:2,patch:'1 RGB',approved:true});
    out.dark();
    for(let n=0;n<7;n++)out.tick();
    assert(!out.busy());link.close();
    assert.deepEqual(events.splice(0),[[6454,nic[0].address],...Array(8).fill(0),'closed']);
  }
  callbacks[0](Error('late'));
  assert.equal(errors.length,0);
  link.send(Buffer.alloc(530),'192.168.1.3');
  callbacks.at(-1)(Error('broken pipe'));
  assert.equal(errors.length,1);link.close();
}

for(const ip of ['10.0.0.2','172.16.0.1','172.31.254.1','192.168.0.112','169.254.1.1']){
  assert.equal(Bench.setupIssue(ip,1),'');
  assert.equal(Bench.setupIssue(ip,32768),'');
}
for(const ip of ['', '192.168.00.1','10.256.1.1','10.1.1','172.32.1.2','127.0.0.1','8.8.8.8'])
  assert.match(Bench.setupIssue(ip,1),/Node IP/);
for(const u of [0,32769,2.5,NaN])assert.match(Bench.setupIssue('192.168.0.112',u),/universe/);

{
  const row=[{x:138},{x:16},{x:73}];
  assert.deepEqual(Bench.steps(row,'Reverse'),[1,3,2]);
  assert.deepEqual(Bench.steps(row,'Inward'),[1,1,2]);
  assert.deepEqual(Bench.steps(row,'Alternating'),[1,1,2]);
  assert.deepEqual(Bench.steps(row,'Pulse'),[1,1,1]);
  assert.deepEqual(Bench.look(row,2500,'Alternating'),[.08,.08,1]);
}

const allowedPalettes=['Red','Red Blue','Blue Cyan White'];
const combinations=desk.paletteNames(['Red','Blue','Green']);
const bankFile={format:'selecta-palettes',version:1,palettes:['Blue Red','Green','Blue Red']};
assert.deepEqual(desk.paletteFile(JSON.stringify(bankFile),combinations),['Blue Red','Green']);
for(const change of [{version:2},{format:'selecta-camera-patch'},{palettes:['Blue','Red Red']},{palettes:[]}]){
  assert.throws(()=>desk.paletteFile(JSON.stringify({...bankFile,...change}),combinations));
}
assert.equal(new Set(combinations).size,15);
assert.deepEqual(desk.readStars('["Green Blue Red","Red Red","Green Blue","Green Blue Red Blue"]',combinations),['Green Blue Red','Green Blue']);
assert.deepEqual(desk.readStars('["Red Blue","Red Blue",null,"Unknown","Red"]',allowedPalettes),['Red Blue','Red']);
for(const bad of [null,'invalid','{}','"Red"','[{"armed":true}]'])
  assert.deepEqual(desk.readStars(bad,allowedPalettes),[]);

// Indicate the actual colour pair even on the return leg of a loop.
const trioNames=['Red','Purple','Blue'];
assert.equal(desk.secondsToFinal(0,12,10,30,3),62);
assert.equal(desk.secondsToFinal(.5,0,10,30,3),45);
assert.equal(desk.secondsToFinal(2,30,10,30,3),0);
assert.equal(desk.secondsToFinal(2.5,0,10,30,3),85);
// Switching to Once just after Blue has started fading back to Red.
const pastBlue=1+Number.EPSILON;
assert.equal(desk.secondsToFinal(pastBlue,0,10,30,2),50);
assert(desk.advancePalette(pastBlue,0,1,10,30,2).phase>pastBlue);
assert.equal(desk.secondsToFinal(1.4,0,10,0,3),6);
assert.deepEqual(desk.leg(trioNames,1.4,10),{from:'Purple',to:'Blue',percent:40,seconds:6});
assert.deepEqual(desk.leg(trioNames,2-Number.EPSILON,10),{from:'Purple',to:'Blue',percent:99,seconds:1});
// At 25 Hz the final 40 ms used to skip the entire next hold.
for(const fade of [10,30,60,300]){
  const start=1-.04/fade;
  const stop=desk.advancePalette(start,0,.04,fade,30);
  assert.equal(stop.phase,1);
  assert(Math.abs(stop.remaining-30)<1e-10);
  const held=desk.advancePalette(stop.phase,stop.remaining,15,fade,30);
  assert.equal(held.phase,1);
  assert(Math.abs(held.remaining-15)<1e-10);
  assert.deepEqual(desk.advancePalette(start,0,.04,fade,30,2),{phase:1,remaining:0});
}
assert.deepEqual(desk.advancePalette(0,30,121,10,30,3),{phase:2,remaining:0});
assert.deepEqual(desk.advancePalette(2,0,40,10,30,3),{phase:2,remaining:0});
assert.deepEqual(desk.advancePalette(2.5,0,6,10,0,3),{phase:3.1,remaining:0});
assert.deepEqual(desk.advancePalette(2.5,0,99,10,0,3),{phase:5,remaining:0});
assert.deepEqual(desk.advancePalette(.9,0,2,10,0,2),{phase:1,remaining:0});
assert.deepEqual(desk.advancePalette(0,30,25,10,30),{phase:0,remaining:5});
assert.deepEqual(desk.advancePalette(0,5,10,10,30),{phase:.5,remaining:0});
assert.deepEqual(desk.advancePalette(.5,0,5,10,120),{phase:1,remaining:120});
assert.deepEqual(desk.advancePalette(0,30,121,10,30),{phase:3,remaining:29});
assert.deepEqual(desk.advancePalette(.5,0,20,10,0),{phase:2.5,remaining:0});
assert.deepEqual(desk.leg(trioNames,0,60),{from:'Red',to:'Purple',percent:0,seconds:60});
assert.deepEqual(desk.leg(trioNames,1.5,10),{from:'Purple',to:'Blue',percent:50,seconds:5});
assert.deepEqual(desk.leg(trioNames,2.999,300),{from:'Blue',to:'Red',percent:99,seconds:1});
assert.deepEqual(desk.leg(trioNames,3,60),desk.leg(trioNames,0,60));
assert.deepEqual(desk.leg(['Red','Blue'],5.25,300),{from:'Blue',to:'Red',percent:25,seconds:225});

// Pulse width and background affect the envelope only, never spatial phase.
{
  const row=[{x:0},{x:50},{x:100}];
  for(const shape of ['Narrow','Classic','Wide']){
    for(const [index,ms] of [0,1625,3250].entries()){
      assert.equal(Bench.look(row,ms,'Horizontal',shape,.25)[index],1);
      assert.equal(Bench.look(row,ms+2500,'Horizontal',shape,.25)[index],.25);
      assert.equal(Bench.look(row,ms+2500,'Horizontal',shape,0)[index],0);
    }
    assert.deepEqual(Bench.look(row,250,'Wash',shape,.4),[.7,.7,.7]);
    for(const background of [-1,0,.2,.4,1,NaN]){
      for(const level of Bench.look(row,1250,'Pairs',shape,background))
        assert(level>=0&&level<=1);
    }
  }
  const sample=shape=>Bench.look(row,1250,'Pulse',shape)[0];
  assert(sample('Narrow')<sample('Classic')&&sample('Classic')<sample('Wide'));
  assert.equal(sample('Classic'),.08+.92*.5**3);
  assert.equal(sample('unknown'),sample('Classic'));
}

// A virtual row must preserve the correct dimmer when camera order and
// address order differ. No changes to the live patch are allowed.
{
  const spots=Object.freeze([{start:169,x:138,y:20},{start:151,x:16,y:9},{start:145,x:73,y:14}]);
  for(let i=0;i<=32;i++){
    const angle=i*Math.PI/16;
    for(const offset of [-1,-.5,0,.5,1]){
      for(const mode of ['Fan','Cross','Sweep','Focus','Wings','Wave','Reverse wave','Scissor','Surge','Echo']){
        const target=desk.beamTarget(mode,offset,angle);
        assert(target>=40&&target<=860);
      }
      const mirror=desk.beamTarget('Wave',offset,angle)+desk.beamTarget('Reverse wave',-offset,angle);
      assert(Math.abs(mirror-900)<1e-9);
      for(const shape of ['Wings','Surge','Echo']){
        assert(Math.abs(desk.beamTarget(shape,offset,angle)+desk.beamTarget(shape,-offset,angle)-900)<1e-9);
      }
    }
  }
  assert(desk.beamTarget('Wings',1,1.5*Math.PI)<450);
  assert.equal(desk.beamTarget('Scissor',0,Math.PI/2,0),572);
  assert.equal(desk.beamTarget('Scissor',0,Math.PI/2,1),328);
  assert.equal(desk.beamTarget('Surge',1,Math.PI/2),604);
  assert.equal(desk.beamTarget('Echo',1,Math.PI/2),848);
  assert.equal(desk.beamTarget('Wave',0,0),450);
  assert.equal(desk.beamTarget('Wave',.5,Math.PI/2),588);
  assert.equal(desk.beamTarget('Wave',.5,0),466);
  // Follow the crest from one head to the next in either direction.
  for(const direction of [1,-1]){
    const shape=direction===1?'Wave':'Reverse wave';
    for(const side of [-1,1]){
      const angle=Math.PI/2+side*direction*Math.PI/4;
      const shift=x=>desk.beamTarget(shape,x,angle,(x+1)/2,2)-450-x*276;
      assert(Math.abs(shift(side)-direction*122)<1e-9);
      assert(Math.abs(shift(-side))<1e-9);
    }
    for(let step=0;step<3;step++){
      const angle=Math.PI/2+(step-1)*2*Math.PI/3;
      const shifts=[-1,0,1].map((offset,rank)=>
        direction*(desk.beamTarget(shape,offset,angle,rank,3)-450-offset*276));
      assert.equal(shifts.indexOf(Math.max(...shifts)),1+direction*(step-1));
      assert(Math.abs(Math.max(...shifts)-122)<1e-9);
      assert(Math.abs(shifts.reduce((a,b)=>a+b))<1e-9);
    }
  }
  assert.deepEqual(desk.beamMotion(0,null,-1,true,50),{angle:Math.PI,status:'Manual · 50%'});
  assert.equal(desk.beamMotion(9000,6250,-1,false,75).angle,1.5*Math.PI);
  assert.equal(desk.beamMotion(1500,null,0,false).angle,1);
  assert.deepEqual(desk.beamMotion(7500,null,-2,false),{angle:Math.PI/2,status:'Slow · 30s'});
  assert.equal(desk.beamMotion(30000,1250,-2,false).angle,0);
  assert.equal(desk.beamMotion(45000,0,-2,false).angle,Math.PI);
  assert.equal(desk.beamMotion(7500,null,-2,true).status,'Reduced motion');
  assert.equal(desk.beamMotion(3000,6250,1,false).angle,Math.PI/2);
  assert.equal(desk.beamMotion(3000,6250,2,false).angle,Math.PI);
  assert.equal(desk.beamMotion(3000,5000,2,false).angle,0);
  assert.equal(desk.beamMotion(0,250,4,false,25,{beats:16}).status,'4× chase · 4 beats per movement');
  assert.equal(desk.beamMotion(0,250,4,false,25,{seconds:3}).status,'4× chase · 0.75s per movement');
  assert.equal(desk.beamMotion(0,null,4,false,25,{seconds:3}).status,'Waiting for chase');
  for(let bar=0;bar<4;bar++){
    const motion=desk.beamMotion(3000,bar*1250+312.5,4,false);
    assert.equal(motion.status,'4× chase');
    assert(Math.abs(Math.sin(motion.angle)-1)<1e-9);
  }
  assert.equal(desk.beamMotion(3000,null,4,false).status,'Waiting for chase');
  assert.equal(desk.beamMotion(3000,625,4,true).status,'Reduced motion');
  assert.equal(desk.beamMotion(3000,null,1,false).status,'Waiting for chase');
  assert.equal(desk.beamMotion(3000,6250,2,true).angle,1);
  for(const count of [1,3,7,25]){
    const open=desk.beamRadius(count,'open',0),tight=desk.beamRadius(count,'tight',0);
    assert.equal(open,Math.min(40,310/count));
    assert(tight>=4&&tight<open);
    assert.equal(desk.beamRadius(count,'breathe',0),tight);
    assert.equal(desk.beamRadius(count,'breathe',Math.PI),open);
    assert.equal(desk.beamRadius(count,'breathe',2*Math.PI),tight);
    const half=desk.beamMotion(0,1250,2,false);
    assert.equal(desk.beamRadius(count,'breathe',half.angle),open);
  }
  const stops=[[1,0,0],[0,1,0],[0,0,1]];
  const colours=(mode,n,phase=0)=>Array.from({length:n},(_,i)=>desk.beamColour(mode,i,n,stops,phase,'base'));
  const red='rgb(255,0,0)',green='rgb(0,255,0)',blue='rgb(0,0,255)';
  for(const n of [2,3,4,7,25]){
    for(const phase of [0,.2,.5,1.7,2.9,3]){
      assert.deepEqual(colours('reverse',n,phase),colours('travel',n,phase).reverse());
    }
  }
  assert.deepEqual(colours('outward',5,1.5),[green,'rgb(0,128,128)',blue,'rgb(0,128,128)',green]);
  assert.deepEqual(colours('outward',4,2.5),[blue,red,red,blue]);
  assert.deepEqual(colours('outward',2,.5),[green,green]);
  assert.deepEqual(colours('travel',3,0),[red,red,red]);
  assert.deepEqual(colours('travel',3,.2),['rgb(128,128,0)',red,red]);
  assert.deepEqual(colours('travel',3,.5),[green,'rgb(128,128,0)',red]);
  assert.deepEqual(colours('travel',3,1),[green,green,green]);
  assert.deepEqual(colours('converge',5,1.5),[blue,'rgb(0,128,128)',green,'rgb(0,128,128)',blue]);
  assert.deepEqual(colours('converge',4,2.5),[red,blue,blue,red]);
  assert.deepEqual(colours('converge',4,3),[red,red,red,red]);
  assert.deepEqual(colours('together',3),['base','base','base']);
  assert.deepEqual(colours('alternate',4),['base','rgb(0,255,0)','rgb(0,0,255)','base']);
  assert.deepEqual(colours('mirror',5),['base','rgb(0,255,0)','rgb(0,0,255)','rgb(0,255,0)','base']);
  assert.deepEqual(colours('mirror',4,.5),['base','rgb(0,128,128)','rgb(0,128,128)','base']);
  assert.equal(desk.beamColour('alternate',1,3,[],0,'solid'),'solid');
  assert.equal(desk.beamColour('alternate',1,3,[[1,0,0],[0,0,1]],1,'blue'),'rgb(255,0,0)');
  const row=desk.beamRow(spots,[.25,.5,1]);
  assert.deepEqual(row.map(h=>h.start),[151,145,169]);
  assert.deepEqual(row.map(h=>h.level),[.5,1,.25]);
  assert.deepEqual(row.map(h=>h.offset),[-1,0,1]);
  assert.deepEqual(desk.beamRow([spots[0]],[0]),[{start:169,offset:0,level:0}]);
  assert.equal(desk.beamRow([],null).length,7);
  const strip=Bench.stripLook(24,0,'Horizontal','Classic',0,'Classic',1);
  assert.equal(strip[0],1);
  assert(new Set(strip).size>20);
  assert.deepEqual(Bench.stripLook(24,0,'Upward','Classic',0,'Classic',1).map(v=>v.toFixed(6)),strip.map(v=>v.toFixed(6)).reverse());
  assert(Bench.stripLook(24,0,'Wash','Classic',0,'Classic',0).every(v=>v===0));
  assert.deepEqual(desk.previewRow(spots,[.25,.5,1],1),[{offset:0,level:1}]);
  assert(Bench.stripLook(1,0,'Horizontal','Classic',0,'Classic',1).every(Number.isFinite));
  const pair=desk.previewRow(spots,[.25,.5,1],2);
  assert.deepEqual(pair.map(h=>[h.offset,h.level,h.start]),[[-1,.5,undefined],[1,.25,undefined]]);
  const expanded=desk.previewRow(spots,[.25,.5,1],24);
  assert.equal(expanded.length,24);
  assert.equal(expanded[0].level,row[0].level);
  assert.equal(expanded[23].level,row[2].level);
  assert(expanded.every(h=>h.start===undefined));
  assert(desk.previewRow([spots[0]],[0],12).every(h=>h.level===0));
  assert.deepEqual(desk.previewRow(spots,[.25,.5,1],0),row);
  assert(desk.beamRow(spots,null).every(h=>h.level===1));
  assert(desk.beamRow(spots,[NaN,0]).every(h=>h.level===0));
}

// Virtual depth is independent of camera coordinates and DMX order.
{
  const room=[{depth:12,x:76},{depth:0,x:128},{depth:4,x:30},{depth:4,x:130}];
  assert.deepEqual(Bench.steps(room,'To rear'),[3,1,2,2]);
  assert.deepEqual(Bench.steps(room,'To stage'),[1,3,2,2]);
  assert.equal(Bench.look(room,3250/3,'To rear')[2],1);
  assert.equal(Bench.look(room,3250*2/3,'To stage')[3],1);
  assert.deepEqual(Bench.steps([{depth:1},{depth:1.5}],'To rear'),[1,2]);
  assert.deepEqual(Bench.steps([{depth:1},{depth:1}],'To stage'),[1,1]);
  assert.deepEqual(Bench.steps([{depth:1},{x:2}],'To stage'),[1,1]);
}

assert.equal(Bench.depthAt(-20,160),0);
assert.equal(Bench.depthAt(80,160),10);
assert.equal(Bench.depthAt(83,160),10.5);
assert.equal(Bench.depthAt(170,160),20);
assert.equal(Bench.depthAt(100,0),null);
assert.equal(Bench.depthAt(NaN,160),null);

{
  const flat=[{x:0,y:10},{x:30,y:12}];
  assert.match(Bench.chaseHint(flat,'Upward'),/one row.*Try Horizontal/);
  assert.deepEqual(Bench.look(flat,0,'Upward'),Bench.look(flat,0,'Vertical'));
  assert.match(Bench.chaseHint(flat,'Vertical'),/one row.*Try Horizontal/);
  assert.match(Bench.chaseHint(flat,'Inward'),/mirrored.*Try Horizontal/);
  assert.match(Bench.chaseHint([{x:1,y:1},{x:2,y:20}],'Reverse'),/Try Vertical/);
  assert.match(Bench.chaseHint(flat.slice(0,1),'Horizontal'),/One light/);
  for(const style of ['Wash','Pulse','Horizontal','Alternating'])assert.equal(Bench.chaseHint(flat,style),'');
  assert.equal(Bench.chaseHint([],'Vertical'),'');
  const mounts=[0,1,2].map(i=>({x:10*i,y:0,depth:0,height:i,across:i%2}));
  assert.match(Bench.chaseHint(mounts,'To rear',true),/Try Rise/);
  const grid=[0,4].flatMap(depth=>[1,3].map(across=>({across,depth,height:2})));
  assert.match(Bench.chaseHint(grid,'Rise',true),/Try Rear right/);
  assert.deepEqual(Bench.steps(grid,Bench.chaseAlternative(grid,true)),[1,2,3,4]);
  const stacked=grid.map(({depth,across})=>({across:5,depth,height:across}));
  assert.equal(Bench.chaseAlternative(stacked,true),'Rear climb');
  assert.equal(Bench.chaseAlternative(grid.slice(0,2),true),'To right');
  assert.match(Bench.chaseHint([mounts[0],mounts[0]],'To rear',true),/Move a light/);
}

// A single camera column or mirrored pair has no direction to reverse.
for(const style of ['Reverse','Inward']){
  const rig=style==='Reverse'?[{x:8},{x:9}]:[{x:8},{x:90}];
  assert.deepEqual(Bench.peakPhases(rig,style,'Long'),[0,0]);
  assert.deepEqual(Bench.look(rig,0,style),[1,1]);
}
assert.deepEqual(Bench.peakPhases([{x:0},{x:4}],'Wash'),[null,null]);

// Travel changes peak spacing without moving the start of the next cycle.
{
  const pair=[{x:0},{x:90}];
  for(const [travel,peak] of [['Quick',1750],['Classic',3250],['Long',4250],['unknown',3250]]){
    const look=(ms,style='Horizontal')=>Bench.look(pair,ms,style,'Narrow',0,travel);
    assert.equal(Bench.peakPhases(pair,'Horizontal',travel)[1]*5000,peak);
    assert.equal(look(peak)[1],1);
    assert.equal(look(peak,'Reverse')[0],1);
    assert.equal(look(5000)[0],1);
    assert.equal(look(2500,'Alternating')[1],1);
    assert.deepEqual(look(0,'Pulse'),[1,1]);
  }
}

// Equal radii must peak together even on different axes and at different heights.
{
  const room=[{across:5,depth:0,height:0},{across:2,depth:0,height:4},
    {across:8,depth:4,height:0},{across:5,depth:12,height:0}];
  assert.deepEqual(Bench.steps(room,'Expand'),[1,2,2,3]);
  assert.deepEqual(Bench.steps(room,'Contract'),[3,2,2,1]);
  assert.equal(Bench.look(room,3250*5/12,'Expand')[1],1);
  assert.equal(Bench.look(room,3250*7/12,'Contract')[2],1);
  assert.deepEqual(Bench.peakPhases(room.slice(1,3),'Contract'),[0,0]);
  assert.deepEqual(Bench.peakPhases([room[0],{height:2,depth:3}],'Expand'),[0,0]);
}

// Diagonal planes group fixtures even across different rows and heights.
{
  const sides=[{across:1,depth:1},{across:9,depth:12},{across:5},{across:7}];
  assert.deepEqual(Bench.peakPhases(sides,'To walls'),[.65,.65,0,.325]);
  assert.deepEqual(Bench.peakPhases(sides,'To centre'),[0,0,.65,.325]);
  assert.deepEqual(Bench.steps(sides.slice(0,2),'To centre'),[1,1]);
  assert.deepEqual(Bench.steps([...sides,{}],'To walls'),[1,1,1,1,1]);
  const diagonal=[{depth:0,height:3},{depth:2,height:1},{depth:1,height:4},{depth:9,height:2}];
  const corners=[{across:0,depth:0},{across:4,depth:0},{across:0,depth:4},{across:8,depth:8}];
  assert.deepEqual(Bench.steps(corners,'Rear left'),[2,1,3,2]);
  assert.deepEqual(Bench.steps(corners,'Stage right'),[2,3,1,2]);
  const mirroredCorners=corners.map(p=>({...p,across:10-p.across}));
  assert.deepEqual(Bench.peakPhases(mirroredCorners,'Rear left'),Bench.peakPhases(corners,'Rear right'));
  assert.deepEqual(Bench.steps(corners,'Rear right'),[1,2,2,3]);
  assert.deepEqual(Bench.steps(corners,'Stage left'),[3,2,2,1]);
  assert.deepEqual(Bench.peakPhases(corners,'Rear right'),[0,.1625,.1625,.65]);
  assert.deepEqual(Bench.steps([{depth:2},corners[0]],'Rear right'),[1,1]);
  assert.deepEqual(Bench.steps(diagonal,'Stage climb'),[3,2,3,1]);
  assert.deepEqual(Bench.steps(diagonal,'Rear dive'),[1,2,1,3]);
  assert.deepEqual(Bench.peakPhases(diagonal,'Stage climb'),
    Bench.peakPhases(diagonal.map(p=>({...p,depth:9-p.depth})),'Rear climb'));
  assert.deepEqual(Bench.steps(diagonal,'Rear climb'),[1,1,2,3]);
  assert.deepEqual(Bench.steps(diagonal,'Stage dive'),[3,3,2,1]);
  assert.equal(Bench.look(diagonal,812.5,'Rear climb')[2],1);
  assert.equal(Bench.look(diagonal,2437.5,'Stage dive')[2],1);
  assert.deepEqual(Bench.steps(diagonal.slice(0,2),'Rear climb'),[1,1]);
  assert.deepEqual(Bench.steps([...diagonal,{depth:1}],'Stage dive'),[1,1,1,1,1]);
}

// Mount height is independent of the image and the stage-to-rear distance.
{
  const rig=[{height:3,y:1,depth:0},{height:6,y:40,depth:4},{height:1,y:9,depth:12}];
  assert.deepEqual(Bench.steps(rig,'Rise'),[2,3,1]);
  assert.deepEqual(Bench.steps(rig,'Fall'),[2,1,3]);
  assert.deepEqual(Bench.steps(rig,'To rear'),[1,2,3]);
  assert.deepEqual(Bench.steps(rig,'Vertical'),[1,3,2]);
  assert.equal(Bench.look(rig,1300,'Rise')[0],1);
  assert.equal(Bench.look(rig,1950,'Fall')[0],1);
  assert.equal(Bench.depthAt(80,160,10),5);
  assert.equal(Bench.depthAt(161,160,10),10);
}

// Demo room recall accepts only the known three fixtures and half-metre grid.
{
  const layout=[[1,20,0],[4,0,10],[7,12.5,2.5]];
  const asymmetric=[[1,3,1,9],[4,8,2,2],[7,4,4,6]];
  const centred=Bench.centreRoom(asymmetric);
  assert.deepEqual(centred,[[1,3,1,8.5],[4,8,2,1.5],[7,4,4,5.5]]);
  assert.equal(Bench.centreRoom(centred),null);
  assert.equal(Bench.centreRoom([[1,3,1,9.5],...asymmetric.slice(1)]),null);
  const spaced=Bench.evenRoom(asymmetric,3);
  assert.deepEqual(spaced,[[1,3,1,9],[4,8,2,2],[7,4,4,5.5]]);
  assert.equal(Bench.evenRoom(spaced,3),null);
  assert.equal(Bench.evenRoom([[1,0],[4,0],[7,8]],1),null);
  assert.equal(Bench.evenRoom([[1,0],[4,1],[7,8.5]],1),null);
  const left=Bench.mirrorRoom(asymmetric,'left');
  assert.deepEqual(left,[[1,8,2,8],[4,8,2,2],[7,4,4,5]]);
  assert.deepEqual(Bench.mirrorRoom(asymmetric,'right'),[[1,3,1,9],[4,3,1,1],[7,4,4,5]]);
  assert.deepEqual(Bench.mirrorRoom(left,'right'),left);
  assert.equal(Bench.mirrorRoom(asymmetric.map(row=>[...row.slice(0,3),5]),'left'),null);
  const upgraded=[[1,20,0,8],[4,0,10,2],[7,12.5,2.5,5]];
  assert.deepEqual(Bench.demoRoom(JSON.stringify(layout)),upgraded);
  assert.deepEqual(Bench.demoRoom(JSON.stringify(upgraded)),upgraded);
  assert.equal(Bench.demoRoom(JSON.stringify([[1,20,0,11],...upgraded.slice(1)])),null);
  const mounts=[{x:10,across:10},{x:50,across:2},{x:90,across:0}];
  assert.deepEqual(Bench.steps(mounts,'Horizontal'),[1,2,3]);
  assert.deepEqual(Bench.steps(mounts,'To right'),[3,2,1]);
  assert.deepEqual(Bench.steps(mounts,'To left'),[1,2,3]);
  assert.equal(Bench.look(mounts,650,'To right')[1],1);
  assert.notEqual(Bench.demoRoom(),Bench.demoRoom());
  for(const invalid of [null,'x','[]','{"armed":true}',[...layout,[9,1,1]],
    ...[[4,1,1],[1,-1,0],[1,20.5,0],[1,0,10.5],[1,0,.25],[1,'5',0],[1,2,3,4]]
      .map(row=>[row,...layout.slice(1)])]){
    assert.equal(Bench.demoRoom(typeof invalid==='string'?invalid:JSON.stringify(invalid)),null);
  }
}

// Live input indicators must never hold a peak or clipping flag after loss.
{
  const levels=[{db:0,full:true},{db:-30,full:false}];
  const state={...tracked,quietSide:'Right'};
  const fresh=desk.monitor(state,349,levels);
  assert.deepEqual(fresh.meters.map(m=>m.percent),[100,50]);
  assert.match(fresh.warning,/Left reached full scale .*gain.*Right very quiet/);
  assert.match(desk.monitor(tracked,0,levels.slice().reverse()).warning,/Right reached full scale/);
  const heldPeak=desk.monitor(tracked,0,[{db:-18,full:true},levels[0]]);
  assert.match(heldPeak.warning,/Both channels reached full scale/);
  assert.equal(heldPeak.meters[0].db,-18);
  assert.match(desk.monitor(state,0,[]).warning,/Right/);
  assert.equal(desk.monitor(state,0,[{db:-90}]).meters[0].percent,0);
  for(const age of [350,1000,Infinity]){
    const lost=desk.monitor(state,age,levels);
    assert(lost.meters.every(m=>m.db===null&&!m.full&&m.percent===0));
    assert.equal(lost.warning,'');
    assert.match(lost.hint,/packets/);
  }
  assert.match(desk.monitor(null,0).hint,/Connect/);
  assert.match(desk.monitor({...state,gain:0},10).hint,/signal/);
  assert.match(desk.monitor({...state,aligning:true},10).hint,/Aligning/);
  assert.match(desk.monitor(state,0).hint,/Following/);
}

// Tempo division changes land at cycle boundaries, not at the button press.
{
  const cancelled=desk.chaseClock();
  cancelled.read(0,16);
  assert.equal(cancelled.read(12,32).ms,3750);
  assert.equal(cancelled.read(12,16).ms,3750);
  assert.deepEqual(cancelled.read(16,16),{ms:0,length:16,position:1});
  const queued=desk.chaseClock();
  queued.read(0,16);
  const readout=beat=>desk.cycleReadout(beat.ms,20,beat,.5).label;
  assert.equal(readout(queued.read(8,32)),'Beat 9 / 16 · ≈ 4.0s');
  assert.equal(readout(queued.read(15.99,32)),'Beat 16 / 16 · ≈ 0.1s');
  assert.equal(readout(queued.read(16,32)),'Beat 1 / 32 · ≈ 16.0s');
  assert.equal(readout(queued.read(48,8)),'Beat 1 / 8 · ≈ 4.0s');
  const cycle=desk.chaseClock();
  assert.deepEqual(cycle.read(4,16),{ms:1250,length:16,position:5});
  assert.equal(cycle.read(8,8).ms,2500);
  assert.equal(cycle.read(15.5,32).length,16);
  assert.deepEqual(cycle.read(16.25,32),{ms:39.0625,length:32,position:1});
  assert.equal(cycle.read(47,8).length,32);
  assert.equal(cycle.read(48,8).ms,0);
  assert.equal(cycle.read(66,8).ms,1250);
  cycle.reset();
  assert.equal(cycle.read(66,16).ms,625);
  assert.equal(cycle.read(2,32).length,32);
  assert.equal(cycle.read(NaN,16),null);
  assert.equal(cycle.read(10,0).length,16);
  assert.equal(cycle.read(15.75,64).length,16);
  assert.deepEqual(cycle.read(16,64),{ms:0,length:64,position:1});
  assert.deepEqual(cycle.read(48,8),{ms:2500,length:64,position:33});
  assert.deepEqual(cycle.read(80,8),{ms:0,length:8,position:1});
  const fallback=desk.chaseClock();
  for(const beat of [0,.5,16,31.5,129.75]){
    const {ms}=fallback.read(beat,16);
    assert.equal(ms,beat*5000/16%5000);
  }
}

// Free speed changes retain phase, including after many completed cycles.
{
  const clock=desk.freeClock();
  clock.set(100,5,0);
  assert.equal(clock.read(11350)%5000,1250);
  clock.set(11350,10);
  assert.equal(clock.read(11350),1250);
  assert.equal(clock.read(13850),2500);
  clock.set(13850,20);
  assert.equal(clock.read(23850)%5000,0);
  clock.set(23850,3,2500);
  assert.equal(clock.read(25350),5000);
  clock.set(25350,0,0);
  assert.equal(clock.read(26350),1000);
}
