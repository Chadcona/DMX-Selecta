'use strict';
const assert=require('node:assert/strict');
const make=require('./stream-analysis');
const replay=require('./check-stream');
function clicks(rate,bpm,seconds,offsetBeats=0){
  const pcm=new Int16Array(seconds*rate);
  for(let n=0;n<seconds*bpm/60;n++){
    const start=Math.round((n+offsetBeats)*rate*60/bpm);
    for(let j=0;j<rate*.04&&start+j<pcm.length;j++){
      const t=j/rate;
      pcm[start+j]=20000*Math.sin(t*882)*Math.exp(-t*92);
    }
  }
  return pcm;
}
assert.throws(()=>make(44100,1,{minBpm:0}),/tempo range/);
for(const rate of [11025,44100,48000]){
  for(const bpm of [115,120,128,135]){
    const clock=make(rate,1,{minBpm:115});
    assert.equal(clock.read().bpm,125);
    const audio=clicks(rate,bpm,12);
    for(let i=0;i<audio.length;i+=256)clock.push(audio.subarray(i,i+256));
    const frame=clock.read();
    assert.equal(frame.bpm,bpm);
    assert.equal(frame.tempoState,'Tracking');
    const delta=frame.beat-12*bpm/60;
    assert(Math.abs(delta-Math.round(delta))<.03);
  }
}
{
  const clock=make();
  clock.push(clicks(11025,174,10));
  const start=clock.read();
  clock.setTempoRange(115);
  assert.equal(clock.read().beat,start.beat);
  assert.equal(clock.read().detectedBpm,null);
  assert.equal(clock.read().bpm,174);
  assert.deepEqual(clock.read().hits,start.hits);
  clock.push(clicks(11025,128,10));
  assert.equal(clock.read().bpm,128);
  assert(clock.lockTempo());
  clock.setTempoRange(165);
  clock.push(clicks(11025,180,10));
  assert.equal(clock.read().bpm,128);
  assert.equal(clock.read().detectedBpm,180);
  clock.tapRate(null);
  assert.equal(clock.read().bpm,180);
}
console.log('House and DnB range selection, live changes and locked handback passed');
assert.throws(()=>make(0),/sample rate/);
assert.throws(()=>make().push(new Float32Array(1)),/PCM16/);
for(const rate of [11025,44100,48000]){
  const a=make(rate),b=make(rate);
  assert.equal(a.read().tempoState,'Waiting for audio');
  const input=clicks(rate,168,12);
  const altered=input.slice();
  altered.fill(30000,rate*10);
  let beat=-1;
  for(let t=0;t<10;t++){
    const end=(t+1)*rate;
    a.push(input.subarray(t*rate,end));
    for(let i=t*rate;i<end;i+=128)b.push(altered.subarray(i,Math.min(end,i+128)));
    assert.deepEqual(a.read(),b.read());
    assert.equal(a.read().time,t+1);
    assert(a.read().beat>beat);
    beat=a.read().beat;
    if(t<2){
      assert(a.read().held);
      assert.equal(a.read().tempoState,'Finding tempo');
      assert.equal(a.read().heldSeconds,0);
    }
  }
  assert.equal(a.read().bpm,168);
  assert(!a.read().held);
  assert(Math.abs(beat-28)<.05);
  const original=a.read();
  a.push(input.subarray(rate*10));b.push(altered.subarray(rate*10));
  assert.notDeepEqual(a.read(),b.read());
  assert.equal(original.time,10);
  a.push(new Int16Array(rate));
  assert.equal(a.read().gain,0);
  assert(a.read().held);
  assert.equal(a.read().scene,'Break');
  assert.equal(a.read().tempoState,'Quiet input');
  assert(a.read().heldSeconds>0);
  a.push(clicks(rate,180,12));
  assert.equal(a.read().bpm,180);
  assert.equal(a.read().tempoState,'Tracking');
  assert.equal(a.read().heldSeconds,0);
  assert(!a.read().held);
  assert(Math.abs(a.read().beat-Math.round(a.read().beat))<.05);
}
// Sparse half-time kicks used to clear the grid between attacks.
// Darkness must still clear drum tails while the clock stays in phase.
for(const rate of [11025,44100,48000])for(const bpm of [115,120,128,135,165,168,174]){
  const house=bpm<165;
  const clock=make(rate,1,{minBpm:house?115:165}),input=clicks(rate,bpm/2,12);
  let dark=0;
  for(let i=0;i<input.length;i+=256){
    clock.push(input.subarray(i,i+256));
    const frame=clock.read();
    if(frame.time<8)continue;
    assert.equal(frame.bpm,bpm);
    assert(!frame.held);
    if(frame.gain===0){
      dark++;
      assert.equal(frame.scene,'Break');
      assert(frame.hits.every(h=>h.pulse===0));
    }
  }
  assert(dark>0);
  const delta=clock.read().beat-12*bpm/60;
  assert(Math.abs(delta-Math.round(delta))<.03);
  clock.push(new Int16Array(house?rate*2:rate));
  assert(clock.read().held);
  assert.equal(clock.read().tempoState,'Quiet input');
  clock.push(clicks(rate,house?125:180,2));
  assert(clock.read().held);
}
console.log('Half-time kicks preserve the double-time grid across dark gaps while sustained silence resets it');
// A tapped grid can run outside the detector range without resetting
// the accumulated beat, meters or drum counters. Auto uses recent input.
for(const rate of [11025,44100,48000]){
  const c=make(rate),music=clicks(rate,174,9);
  c.push(music);
  const before=c.read();
  assert.throws(()=>c.tapRate(0),RangeError);
  c.tapRate(120);
  assert.equal(c.read().beat,before.beat);
  c.push(new Int16Array(rate*6));
  const quiet=c.read();
  assert.equal(quiet.gain,0);
  assert.equal(quiet.tempoState,'Tap tempo');
  assert.equal(quiet.detectedBpm,null);
  assert.equal(quiet.held,false);
  assert(Math.abs(quiet.beat-Math.round(before.beat)-12)<1e-6);
  c.push(music.subarray(0,8*rate));
  assert.equal(c.read().bpm,120);
  assert.equal(c.read().detectedBpm,174);
  assert(c.read().hits[0].count>before.hits[0].count);
  const manualBeat=c.read().beat;
  c.tapRate(null);
  assert.equal(c.read().beat,manualBeat);
  assert(!c.read().held);
  assert.equal(c.read().bpm,174);
  c.push(music.subarray(8*rate));
  assert.equal(c.read().bpm,174);
  assert(!c.read().manual&&!c.read().held);
}
// An off-beat lock click must preserve phase through a silent break
// and a new tempo. Automatic tracking can then rejoin the incoming deck.
for(const rate of [11025,44100,48000]){
  const c=make(rate);
  assert.equal(c.lockTempo(),false);
  c.push(clicks(rate,174,8));
  const start=c.read();
  assert(Math.abs(start.beat-Math.round(start.beat))>.15);
  assert(c.lockTempo());
  assert.equal(c.read().detectedBpm,174);
  assert.equal(c.read().beat,start.beat);
  c.push(new Int16Array(rate*2));
  assert.equal(c.read().detectedBpm,null);
  assert.equal(c.read().gain,0);
  const next=clicks(rate,180,10);
  c.push(next.subarray(0,rate*9));
  const locked=c.read();
  assert.equal(locked.tempoState,'Tempo locked');
  assert(Math.abs(locked.beat-start.beat-11*174/60)<1e-7);
  assert.equal(locked.bpm,174);
  assert.equal(locked.detectedBpm,180);
  c.tapRate(null);
  assert.equal(c.read().bpm,180);
  assert.equal(c.read().beat,locked.beat);
  c.push(next.subarray(rate*9));
  assert.equal(c.read().bpm,180);
  assert(!c.read().manual);
}
// Release 500 ms after an estimate at 180 BPM. The stale phase would
// be half a beat away even though the tapped and measured grids agree.
for(const rate of [11025,44100,48000]){
  const c=make(rate),pcm=clicks(rate,180,10);
  c.tapRate(180);
  c.push(pcm.subarray(0,Math.round(8.5*rate)));
  const at=c.read();
  assert.equal(at.detectedBpm,180);
  c.tapRate(null);
  assert.equal(c.read().beat,at.beat);
  assert.equal(c.read().tempoState,'Tracking');
  c.push(new Int16Array(rate*2));
  c.tapRate(125);
  c.tapRate(null);
  assert.equal(c.read().bpm,125);
  assert(c.read().held);
  assert.equal(c.read().detectedBpm,null);
}
// A near half-beat start can leave the fallback clock ~170 ms away
// even after it has found the correct tempo. Report that catch-up.
for(const rate of [11025,44100,48000]){
  const pcm=clicks(rate,174,10,.49);
  const clock=make(rate);
  clock.push(pcm.subarray(0,4*rate));
  const early=clock.read();
  assert.equal(early.bpm,174);
  assert.equal(early.held,false);
  assert.equal(early.tempoState,'Aligning beat');
  assert.equal(clock.lockTempo(),false);
  clock.push(pcm.subarray(4*rate));
  const settled=clock.read();
  assert.equal(settled.tempoState,'Tracking');
  assert(Math.abs(settled.beat-(29-.49))<.03);
  const size=rate===11025?128:512;
  const {delivery}=replay(pcm,rate,'Off',undefined,size);
  const wait=delivery.firstSettledGridSeconds-delivery.firstVisibleTempoSeconds;
  assert(wait>3.5&&wait<4.1);
  assert.equal(replay(pcm.subarray(0,5*rate),rate,'Off',undefined,size).delivery.firstSettledGridSeconds,null);
}
console.log('Delayed phase alignment is distinguished from finding the tempo');
// No silence between decks. The old eight-second estimate took up to
// eight seconds to settle and could drift back towards the outgoing tempo.
for(const [from,to] of [[168,180],[180,168],[170,174]]){
  const rate=11025,clock=make(rate);
  clock.push(clicks(rate,from,10));
  const next=clicks(rate,to,10);
  let previous=clock.read().beat;
  for(let second=1;second<=10;second++){
    const end=rate*second;
    for(let i=end-rate;i<end;i+=128)clock.push(next.subarray(i,Math.min(i+128,end)));
    const frame=clock.read();
    assert(frame.beat>previous);
    previous=frame.beat;
    if(second>=5){
      assert(!frame.held);
      assert.equal(frame.bpm,to);
    }
  }
  assert(Math.abs(previous-Math.round(previous))<.05);
}
console.log('Consecutive short-grid wins recover uninterrupted tempo changes within five seconds');
// A steady 98.55 Hz sine creates a 2.9 Hz ripple in 10 ms energy
// measurements (174 BPM). A tone must not invent tempo or mute the wash.
for(const rate of [11025,44100,48000]){
  for(const hz of [60,98.55,101.45,198.6,440]){
    const clock=make(rate);
    const tone=Int16Array.from({length:rate*10},(_,i)=>12000*Math.sin(2*Math.PI*hz*i/rate));
    for(let i=0;i<tone.length;i+=rate){
      clock.push(tone.subarray(i,i+rate));
      const frame=clock.read();
      assert(frame.held,rate+' Hz input falsely tracked '+hz+' Hz at '+frame.time+' s');
      assert(frame.gain>.5);
    }
    if(hz===98.55){
      const music=clicks(rate,180,7);
      // The tone ends its tenth second half a cycle out of phase.
      clock.push(music.map((v,i)=>v-tone[i]));
      assert.equal(clock.read().tempoState,'Tracking');
      assert(Math.abs(clock.read().bpm-180)<=.5); // Within one search step.
    }
  }
}
console.log('Steady tones cannot start tempo tracking and fresh attacks still establish the grid');
// A sustained bass note keeps the gain open but supplies no fresh beats.
// The old grid used to report tracking for four seconds into this break.
for(const rate of [11025,44100,48000]){
  const follow=make(rate);
  const tone=Int16Array.from({length:rate},(_,i)=>9000*Math.sin(2*Math.PI*100*i/rate));
  const intro=clicks(rate,172,8);
  follow.push(intro.map((v,i)=>v+tone[i%rate]));
  const locked=follow.read();
  assert(!locked.held);
  assert.equal(locked.bpm,172);
  follow.push(tone);follow.push(tone);
  const coast=follow.read();
  assert(coast.held);
  assert.equal(coast.tempoState,'Tempo held');
  follow.push(tone);
  assert.equal(follow.read().heldSeconds,coast.heldSeconds+1);
  assert.equal(coast.confidence,0);
  assert.equal(coast.bpm,locked.bpm);
  assert(coast.gain>0&&coast.beat>locked.beat);
  const restart=clicks(rate,180,7);
  follow.push(restart.subarray(0,rate));
  assert(follow.read().held);
  follow.push(restart.subarray(rate));
  assert(!follow.read().held);
  assert.equal(follow.read().bpm,180);
}
console.log('Sustained bass releases stale tracking within two seconds and fresh beats restore tempo');
// A one-sample peak at a packet boundary must survive until the UI reads
// it. A quiet opposite channel must not inherit the warning.
for(const rate of [11025,44100,48000]){
  const meter=make(rate,2);
  const sampleCount=hops=>2*Math.round(rate*hops/100);
  const limits=make(rate,2);
  const near=new Int16Array(sampleCount(1)).fill(-32767);
  near[1]=32767;
  limits.push(near);
  assert.deepEqual(limits.inputLevels(),[{db:0,full:false},{db:0,full:true}]);
  const first=new Int16Array(sampleCount(1));
  first[0]=-32768;first[1]=16384;
  meter.push(first.subarray(0,2));
  assert.deepEqual(meter.inputLevels(),[{db:null,full:false},{db:null,full:false}]);
  meter.push(first.subarray(2));
  assert.deepEqual(meter.inputLevels(),[{db:0,full:true},{db:-6,full:false}]);
  meter.push(new Int16Array(sampleCount(25)-sampleCount(1)));
  assert.equal(meter.inputLevels()[0].db,0);
  meter.push(new Int16Array(sampleCount(26)-sampleCount(25)));
  assert.deepEqual(meter.inputLevels(),[{db:null,full:true},{db:null,full:false}]);
  meter.push(new Int16Array(sampleCount(100)-sampleCount(26)));
  assert(meter.inputLevels()[0].full);
  first.fill(0);first[1]=32767;
  meter.push(first);
  assert.deepEqual(meter.inputLevels(),[{db:null,full:false},{db:0,full:true}]);
}
console.log('Separate stereo peaks, full-scale warning duration and partial audio blocks passed');
// Silence on one side needs sustained evidence. The range threshold
// tolerates a little converter noise and clears as soon as signal returns.
for(const rate of [11025,44100,48000]){
  const clock=make(rate,2);
  const pair=(left,right,seconds)=>Int16Array.from({length:2*Math.round(rate*seconds)},
    (_,i)=>(i%2?right:left)*Math.cos(Math.PI*200*Math.floor(i/2)/rate));
  // A DC offset used to look like music on an otherwise silent pair,
  // and could mask a missing input during playback.
  const offset=make(rate,2);
  offset.push(pair(0,0,2).map((v,i)=>i%2?-500:0));
  assert.equal(offset.read().quietSide,null);
  assert.equal(offset.inputLevels()[1].db,-36);
  const biasedMusic=pair(4000,32,2).map((v,i)=>v-(i%2?500:0));
  for(let start=0;start<biasedMusic.length;start+=512)
    offset.push(biasedMusic.subarray(start,start+512));
  assert.equal(offset.read().quietSide,'Right');
  offset.push(pair(4000,4000,.01).map((v,i)=>v-(i%2?500:0)));
  assert.equal(offset.read().quietSide,null);
  clock.push(pair(0,0,2));
  assert.equal(clock.read().quietSide,null);
  const leftOnly=pair(4000,32,2);
  clock.push(leftOnly.subarray(0,-2));
  assert.equal(clock.read().quietSide,null);
  clock.push(leftOnly.subarray(-2));
  assert.equal(clock.read().quietSide,'Right');
  assert(clock.read().gain>0);
  clock.push(pair(4000,4000,.01));
  assert.equal(clock.read().quietSide,null);
  clock.push(pair(0,0,.24));
  clock.push(pair(0,4000,2));
  assert.equal(clock.read().quietSide,'Left');
  // Round cumulative hop boundaries, including the fractional 11,025 Hz quarter.
  clock.push(new Int16Array(2*(Math.round(rate*.5)-Math.round(rate*.25))));
  assert.equal(clock.read().quietSide,null);
  clock.push(pair(0,300,2));
  assert.equal(clock.read().quietSide,null);
}
console.log('Sustained one-sided audio, recovery, silence and low noise passed');
const stereo=make(11025,2);
assert.throws(()=>stereo.push(new Int16Array(3)),/complete PCM16/);
const mono=clicks(11025,174,8);
const inverted=new Int16Array(mono.length*2);
mono.forEach((sample,i)=>{inverted[2*i]=sample;inverted[2*i+1]=-sample});
stereo.push(inverted);
assert(!stereo.read().held&&stereo.read().gain>0);
assert.equal(stereo.read().bpm,174);
// Constant positive and negative offsets once selected Peak and counted
// a kick on connection. Preserve raw metering and subsequent sub-bass.
for(const rate of [11025,44100,48000]){
  const clock=make(rate,2);
  const biased=Int16Array.from({length:rate*2},(_,i)=>i%2?-1500:500);
  const original=biased.slice();
  for(let start=0;start<biased.length;start+=256){
    clock.push(biased.subarray(start,start+256));
    const frame=clock.read();
    assert.equal(frame.gain,0);
    assert(frame.hits.every(hit=>hit.count===0));
    assert(frame.spectrum.every(value=>value===0));
  }
  assert.deepEqual(biased,original);
  assert.equal(clock.read().tempoState,'Quiet input');
  assert.deepEqual(clock.inputLevels().map(level=>level.db),[-36,-27]);
  const music=biased.map((v,i)=>v+(i%2?-1:1)*5000*Math.sin(2*Math.PI*30*Math.floor(i/2)/rate));
  clock.push(music);
  assert(clock.read().gain>.8);
  clock.push(biased);
  assert.equal(clock.read().gain,0);
  assert.equal(clock.read().scene,'Break');
}
console.log('Biased stereo inputs stay dark at startup, pass sub-bass and recover to quiet');
// Low-level line hum used to raise gain to about 25% for the first
// half-second. The raw meter should show it without lighting the stage.
for(const rate of [11025,44100,48000]){
  const input=make(rate);
  const hum=Int16Array.from({length:rate},(_,i)=>30*Math.sin(2*Math.PI*100*i/rate));
  for(let i=0;i<hum.length;i+=128){
    input.push(hum.subarray(i,i+128));
    assert.equal(input.read().gain,0);
  }
  assert(input.inputLevels()[0].db!==null);
  const note=Int16Array.from({length:Math.round(rate*.1)},(_,i)=>1800*Math.sin(2*Math.PI*100*i/rate));
  input.push(note);
  assert(input.read().gain>.8);
  input.push(hum.subarray(0,Math.round(rate*.1)));
  const fading=input.read().gain;
  assert(fading>0);
  input.push(hum.subarray(Math.round(rate*.1),Math.round(rate*.4)));
  assert(input.read().gain<fading*.5);
  input.push(hum.slice(Math.round(rate*.4)));
  assert.equal(input.read().gain,0);
}
console.log('Sub-threshold line hum stays visible on the meter without lighting the rig');
const sustained=new Int16Array(11025*6);
for(let i=0;i<sustained.length;i++)sustained[i]=15000*Math.sin(i*.12);
const clock=make();
clock.push(sustained);
assert.equal(clock.read().scene,'Peak');
clock.push(new Int16Array(11025));
assert.equal(clock.read().scene,'Break');
// A dense four-second roll after a silent lead should point the operator
// to the roll itself. Silence alone must not suggest a passage.
const snareClip=new Int16Array(11025*10);
assert.equal(replay.compareSnare(snareClip,11025).peak,null);
for(let i=0;i<11025*4;i++){
  const t=i*1000/11025%90;
  snareClip[11025*5+i]=20000*Math.sin(2*Math.PI*900*t/1000)*Math.exp(-t*.08);
}
const rollReport=replay.compareSnare(snareClip,11025);
assert.equal(rollReport.normal,23);
assert.equal(rollReport.fast,45);
assert.equal(rollReport.peak.extra,22);
assert(Math.abs(rollReport.peak.startSeconds-5)<.15);
assert(Math.abs(rollReport.peak.endSeconds-9)<.15);
assert.deepEqual(rollReport.activeDarkFrames,[0,0]);
// Neither a silent input nor a long fallback interval can turn the
// initial 125 BPM setting into a detected tempo.
const quietReplay=new Int16Array(11025*4);
const silentRange=replay(quietReplay,11025,'Off',undefined,128,1,{minBpm:115});
assert.deepEqual(silentRange.tempoRange,{minBpm:115,maxBpm:135,mostFrequentBpm:null,secondsAtRate:0});
const houseClip=clicks(11025,128,10);
const withBreak=new Int16Array(11025*24);
withBreak.set(houseClip);
for(const run of replay.comparePackets(withBreak,11025,'Both','Mirror bounce',1,115)){
  assert.equal(run.tempoRange.mostFrequentBpm,128);
  assert(run.tempoRange.secondsAtRate>4&&run.tempoRange.secondsAtRate<10);
  assert.equal(run.activeDarkFrames,0);
}
const tracker=replay.recoveryTracker();
function observe(seconds,held){
  for(let i=0;i<seconds*30;i++)tracker.observe(held);
}
observe(4,true);observe(1,false);observe(2,true);
assert.deepEqual(tracker.report(),{established:false,recovered:0,interrupted:0,medianMs:null,p95Ms:null,unresolvedMs:null});
observe(2,false);observe(3,true);observe(1,false);observe(2,true);observe(2,false);
assert.deepEqual(tracker.report(),{established:true,recovered:1,interrupted:1,medianMs:6000,p95Ms:6000,unresolvedMs:null});
observe(1,true);observe(2,false);observe(4,true);observe(1,false);
assert.deepEqual(tracker.report(),{established:true,recovered:2,interrupted:1,medianMs:1000,p95Ms:6000,unresolvedMs:5000});
const transition=new Int16Array(11025*19);
transition.set(clicks(11025,168,8));
transition.set(clicks(11025,180,9),11025*10);
const recovery=replay(transition,11025,'Both','Outward wave',128).tempoRecovery;
assert.equal(recovery.recovered,1);
assert.equal(recovery.unresolvedMs,null);
assert(recovery.medianMs>=4000&&recovery.medianMs<=7000);
console.log('Tempo recovery excludes startup, merges interrupted returns and reports unfinished holds');
// Same BPM, nearly half a beat out of phase. A BPM-only report misses
// this realignment entirely. Only confirm it once two stable seconds arrive.
const shifted=new Int16Array(11025*26);
shifted.set(clicks(11025,174,10));
shifted.set(clicks(11025,174,16,.49),11025*10);
for(const size of [64,128]){
  const result=replay(shifted,11025,'Off',undefined,size);
  assert.equal(result.tempoRecovery.recovered,0);
  assert.equal(result.tempoRecovery.unresolvedMs,null);
  assert.equal(result.gridRecovery.recovered,1);
  assert(result.gridRecovery.medianMs>2500&&result.gridRecovery.medianMs<4000);
  assert.equal(result.gridRecovery.unresolvedMs,null);
  const partial=replay(shifted.subarray(0,11025*16),11025,'Off',undefined,size);
  assert.equal(partial.gridRecovery.recovered,0);
  assert(partial.gridRecovery.unresolvedMs>0);
}
const report=replay(clicks(11025,174,8));
assert.equal(report.frames,240);
assert.equal(report.tempoRange.mostFrequentBpm,174);
assert.equal(report.fixtures,25);
assert(report.firstTempoSeconds>=3&&report.firstTempoSeconds<=6);
for(const rate of [11025,44100,48000]){
  const size=rate===11025?128:512;
  const pcm=clicks(rate,174,8);
  const run=replay(pcm,rate,'Both','Pulse & chase',size);
  const d=run.delivery;
  assert.equal(d.packets*size+d.unpostedFrames,pcm.length);
  assert(d.packetWaitMs.max<size*1000/rate);
  assert(d.analysisAgeMs.max<=size*1000/rate+10.1);
  assert(d.firstVisibleTempoSeconds>=run.firstTempoSeconds);
  assert(d.firstVisibleTempoSeconds-run.firstTempoSeconds<.05);
  assert.equal(run.activeDarkFrames,0);
  if(d.unpostedFrames){
    const changed=pcm.slice();
    changed.fill(32767,d.packets*size);
    const again=replay(changed,rate,'Both','Pulse & chase',size);
    assert.deepEqual(again.estimates,run.estimates);
    assert.deepEqual(again.delivery,d);
  }
}
const comparison=replay.comparePackets(clicks(11025,174,8),11025,'Both','Inward wave');
assert.deepEqual(comparison.map(r=>[r.deskFrames,r.delivery.packetFrames,r.pattern]),
  [[512,128,'Inward wave'],[256,64,'Inward wave']]);
assert.throws(()=>replay.comparePackets(mono,32000),/rate/);
// Preserve the real stereo packet layout, including opposite polarity.
const {readWave,samples}=require('./mix-analysis');
for(const hz of [44100,48000]){
  const input=clicks(hz,174,7);
  const wav=Buffer.alloc(44+input.length*4);
  wav.write('RIFF');wav.write('WAVEfmt ',8);wav.write('data',36);
  for(const [p,v] of [[4,wav.length-8],[16,16],[24,hz],[28,hz*4],[40,input.length*4]])wav.writeUInt32LE(v,p);
  for(const [p,v] of [[20,1],[22,2],[32,4],[34,16]])wav.writeUInt16LE(v,p);
  input.forEach((v,i)=>{wav.writeInt16LE(v,44+i*4);wav.writeInt16LE(-v,46+i*4)});
  const {pcm,rate,channels}=readWave(wav);
  assert.equal(rate,hz);
  assert.equal(channels,2);
  assert.throws(()=>samples(wav),/mono/);
  const [dual,small]=replay.comparePackets(pcm,rate,'Drums','Outward wave',channels);
  assert.equal(small.delivery.packetFrames,256);
  assert.equal(small.delivery.channels,2);
  assert.equal(small.delivery.unpostedFrames,input.length%256);
  assert.equal(small.frames,dual.frames);
  assert.deepEqual(small.estimates,dual.estimates);
  assert(small.delivery.analysisAgeMs.p95<=dual.delivery.analysisAgeMs.p95);
  const single=replay(input,rate,'Drums','Outward wave',512);
  assert.equal(dual.frames,210);
  assert.equal(dual.delivery.packets,Math.floor(input.length/512));
  assert.equal(dual.delivery.unpostedFrames,input.length%512);
  assert.deepEqual(dual.estimates,single.estimates);
  assert.equal(dual.firstTempoSeconds,single.firstTempoSeconds);
  assert.equal(dual.activeDarkFrames,0);
  assert.throws(()=>replay(pcm.subarray(1),hz,'Off',undefined,512,2),/complete/);
  wav.writeUInt32LE(input.length*4-2,40);
  assert.throws(()=>readWave(wav),/complete/);
}
console.log('Stereo WAV replay preserves duration, opposite-polarity onsets and both desk packet sizes');
assert.throws(()=>replay(mono,11025,'Both',undefined,512),/packet size/);
console.log('Packet delivery timing and incomplete tail isolation passed');
console.log('Causal stream prefix, chunk independence, silence and tempo recovery passed');

// Execute the exact capture code from the desk with a silent worklet stub.
// The listening path stays stereo and only completed packets go to analysis.
const fs=require('node:fs'),vm=require('node:vm');
const script=fs.readFileSync(__dirname+'/stream-player.js','utf8');
// A preset audition must leave the last custom routes and pulse settings
// available for recall. Exercise the same event handlers as the desk.
{
  const nodes={};
  function element(){
    return {style:{},setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},append(){},
      set id(id){this.key=id;nodes[id]=this},get id(){return this.key}};
  }
  const options=[];
  const pattern=nodes.drumPattern={add(option){options.push(option);this.value??=option.value}};
  const routes=['kick','snare','hat'].map(name=>{
    const select=element();
    select.id=name+'Route';
    return {select,fill:element()};
  });
  const mode={value:'Both'},depth={value:'65'};
  nodes.reactPanel={classList:{toggle(key,value){this[key]=value}}};
  const desk={mode,depth,routes,Reactive:require('./reactive'),$:id=>nodes[id]??=element(),
    document:{createElement:element},Option:class{constructor(text,value=text){this.value=value}}};
  vm.runInNewContext(script.slice(script.indexOf("const pattern=$('drumPattern')"),script.indexOf('function expand(value)')),desk);
  nodes.fastSnare.checked=true;
  nodes.fastSnare.onchange();
  const custom=options.find(option=>option.value==='');
  assert(custom.disabled);
  nodes.bassPosition.value='Edges';nodes.bassPosition.onchange();
  nodes.hatGate.value='15';
  nodes.hatGate.oninput();
  assert.equal(pattern.value,'Outward wave');
  assert(custom.disabled);
  nodes.snareRoute.value='Bounce';
  nodes.snareRoute.onchange();
  assert.equal(pattern.value,'');
  assert.equal(custom.disabled,false);
  nodes.kickPeak.value='65';nodes.kickPeak.oninput();
  nodes.hatDecay.value='230';nodes.hatDecay.oninput();
  for(const name of ['Slow glow','Inward wave','']){
    pattern.value=name;
    pattern.onchange();
  }
  assert(vm.runInNewContext('drumTiming.fastSnare',desk));
  assert.equal(nodes.hatGate['aria-valuetext'],'15 dB');
  assert.equal(nodes.snareRoute.value,'Bounce');
  assert.equal(nodes.kickPeak['aria-valuetext'],'65%');
  assert.equal(nodes.hatDecay['aria-valuetext'],'230 ms');
  pattern.value='Slow glow';pattern.onchange();
  nodes.kickRoute.value='Centre';nodes.kickRoute.onchange();
  pattern.value='Outward wave';pattern.onchange();
  pattern.value='';pattern.onchange();
  assert.equal(nodes.kickRoute.value,'Centre');
  assert.equal(nodes.kickDecay['aria-valuetext'],'360 ms');
  nodes.drumPreview.value='1';
  const button=nodes.audioDetails;
  button.setAttribute('aria-expanded','true');
  button.onclick();
  assert.equal(nodes.audioSettings.hidden,true);
  assert.equal(nodes.drumPreview.value,'');
  assert.equal(nodes.reactPanel.classList.compact,true);
  assert.equal(nodes.audioSummary.textContent,'Both · Custom · Bass edges · 65% blend');
  nodes.layerBypass.onclick();
  assert.equal(nodes.layerBypass['aria-pressed'],'true');
  button.onclick();
  assert.equal(nodes.audioSettings.hidden,false);
  assert.equal(nodes.layerBypass['aria-pressed'],'true');
  nodes.layerBypass.onclick();
  assert.equal(nodes.layerBypass['aria-pressed'],'false');
  assert.equal(nodes.reactPanel.classList.compact,false);
  assert.equal(nodes.kickDecay['aria-valuetext'],'360 ms');
  assert.equal(nodes.kickRoute.value,'Centre');
  mode.value='Off';
  button.onclick();
  assert.equal(nodes.audioSummary.textContent,'Meters only');
}
console.log('Custom drum routes and pulse settings survive preset auditions');
// Exercise the desk renderer without a browser or an audio device.
const paintPeak=vm.runInNewContext('('+script.match(/function paintPeak[\s\S]*?\n  }/)[0]+')');
function lane(){
  const style={},label={};
  const element={dataset:{},lastElementChild:label,firstElementChild:{firstElementChild:{style}}};
  return (db,full=false)=>{
    paintPeak(element,{db,full});
    return [style.transform,label.textContent.trim(),element.dataset.full];
  };
}
const leftLane=lane(),rightLane=lane();
assert.deepEqual(leftLane(-30),['scaleX(0.5)','-30','false']);
assert.deepEqual(rightLane(-90),['scaleX(0)','-90','false']);
assert.deepEqual(leftLane(0),['scaleX(1)','0','false']);
assert.deepEqual(leftLane(0,true),['scaleX(1)','0 FULL','true']);
assert.deepEqual(leftLane(null,true),['scaleX(0)','−∞ FULL','true']);
assert.deepEqual(rightLane(-6),['scaleX(0.9)','-6','false']);
assert.deepEqual(leftLane(null),['scaleX(0)','−∞','false']);
console.log('Stereo meter floor, rounded zero, full-scale hold and release passed');
// Busking from Compact view uses the same tempo handlers and keyboard
// exclusions as the main desk, including during pause and blackout.
{
  const app=fs.readFileSync(__dirname+'/app.js','utf8');
  const clock=make(),session={ready:true,clock};
  let now=0,key;
  const button=()=>({click(){if(!this.disabled)this.onclick()}});
  const nodes={streamTap:button(),tempoAuto:button(),tempoLock:button()};
  const desk={session,Lab:require('./engine'),playing:true,dark:false,$:id=>nodes[id],
    performance:{now:()=>now},document:{addEventListener(type,fn){assert.equal(type,'keydown');key=fn}}};
  vm.runInNewContext(app.match(/function deskShortcut[\s\S]*?\n}/)[0],desk);
  vm.runInNewContext(script.slice(script.indexOf("const tapButton=$('streamTap')"),script.indexOf('// Keep a display baseline')),desk);
  const render=()=>desk.paintTap(clock.read());
  const press=(value,props={})=>key({key:value,target:{tagName:'BUTTON'},...props});
  render();
  for(const props of [{repeat:true},{ctrlKey:true},{metaKey:true},{shiftKey:true},{isComposing:true},
    {target:{tagName:'SELECT'}},{target:{tagName:'INPUT',type:'text'}}])press('t',props);
  assert.equal(render(),'');
  press('l');assert.equal(clock.read().manual,false);
  clock.push(clicks(11025,174,10));
  render();press('L');
  assert(clock.read().tempoLocked);
  assert.equal(render(),'Detected 174 BPM · A for Auto tempo');
  press('a');render();
  assert(!clock.read().manual);
  press('t');assert.equal(render(),'Tap 1/3');
  now+=1100;assert.equal(render(),'');
  for(let i=0;i<3;i++){press('T',{target:{tagName:'INPUT',type:'range'}});now+=500;render()}
  assert(clock.read().manual);
  assert.equal(clock.read().bpm,120);
  assert.equal(render(),'Detected 174 BPM · A for Auto tempo');
  now+=250;press('t');
  now+=750;press('t');
  assert.match(render(),/Mixed tap speeds/);
  assert.equal(clock.read().bpm,120);
  now+=50;press('t');
  assert.match(render(),/Mixed tap speeds/);
  now+=1100;
  assert.equal(render(),'Detected 174 BPM · A for Auto tempo');
  clock.push(new Int16Array(11025));
  assert.equal(render(),'No input estimate · A for Auto tempo');
  clock.push(clicks(11025,180,10));
  assert.equal(render(),'Detected 180 BPM · A for Auto tempo');
  assert.equal(clock.read().bpm,120);
  press('a',{repeat:true});
  desk.playing=false;assert.equal(render(),'');press('a');
  assert(clock.read().manual);
  desk.playing=true;render();press('A');
  assert(!clock.read().manual);
  desk.dark=true;render();press('t');
  assert.equal(session.taps.length,0);
}
// Drive the actual desk render function with distinct lighting and input
// frames. Pausing must not leak new tempo or hits into the lighting layer.
{
  const frozen={...make().read(),time:5,bpm:168};
  const incoming={...make().read(),time:10,bpm:180,held:false};
  incoming.spectrum[0]=.75;
  incoming.hits[0].pulse=.5;
  const session={liveInput:true,ready:true,frozen,clock:{read:()=>incoming,inputLevels:()=>[]}};
  const elements={resetHits:{},bpm:{},streamInfo:{},monitorTempo:{},balanceHint:{}};
  const bar={style:{}},fill={style:{}};
  const desk={session,paintTap(){},preview:{value:''},bypassed:false,live:true,peaks:{},$:id=>elements[id],layout:[],bars:[bar],
    routes:[{fill,tally:{},flag:{hidden:true},select:{}}],mode:{},depth:{},shape:{},automatic:false,num:String,
    Reactive:{layer:(_,frame)=>frame.hits[0].pulse}};
  vm.runInNewContext(script.slice(script.indexOf("$('resetHits').onclick"),script.indexOf('  mixDriver=()=>')),desk);
  vm.runInNewContext(script.match(/mixDriver=\(\)=>\{[\s\S]*?\n  };/)[0],desk);
  const original=desk.Reactive.layer;
  desk.Reactive.layer=(_,frame,mode,targets)=>[mode,...targets];
  desk.mode.value='Both';
  const route=desk.routes[0];
  desk.routes=['All','Bounce','Edges'].map(value=>({...route,select:{value}}));
  for(const [index,expected] of [['0',['Drums','All','Off','Off']],['1',['Drums','Off','Bounce','Off']],
    ['2',['Drums','Off','Off','Edges']],['',['Both','All','Bounce','Edges']]]){
    desk.preview.value=index;
    assert.deepEqual(desk.mixDriver().layer,expected);
  }
  desk.routes=[route];
  desk.Reactive.layer=original;
  assert.equal(desk.mixDriver().layer,0);
  assert.equal(elements.bpm.value,168);
  assert.equal(elements.monitorTempo.textContent,'180 BPM');
  assert.equal(bar.style.transform,'scaleY(0.75)');
  assert.equal(fill.style.transform,'scaleX(0.5)');
  incoming.hits[0].count=7;
  desk.mixDriver();
  assert.equal(route.tally.textContent,'7 hits');
  elements.resetHits.onclick();
  desk.mixDriver();
  assert.equal(route.tally.textContent,'0 hits');
  assert.equal(incoming.hits[0].count,7);
  incoming.hits[0].count++;
  desk.mixDriver();
  assert.equal(route.tally.textContent,'1 hit');
  session.clock={...session.clock};
  incoming.hits[0].count=2;
  desk.mixDriver();
  assert.equal(route.tally.textContent,'2 hits');
  incoming.hits[0].gated=true;
  desk.mixDriver();
  assert.equal(desk.routes[0].flag.hidden,false);
  incoming.hits[0].gated=false;
  incoming.quietSide='Left';
  desk.mixDriver();
  assert.match(elements.balanceHint.textContent,/Left channel/);
  assert.equal(desk.routes[0].flag.hidden,true);
  incoming.quietSide=null;
  incoming.aligning=true;
  desk.mixDriver();
  assert.equal(elements.monitorTempo.textContent,'180 BPM · Aligning beat');
  assert.equal(elements.balanceHint.textContent,'');
  incoming.aligning=false;
  incoming.held=true;
  incoming.tempoState='Quiet input';
  assert.equal(desk.mixDriver(),frozen);
  assert.equal(elements.monitorTempo.textContent,'Quiet input');
  session.frozen=null;
  assert.equal(desk.mixDriver().layer,.5);
  assert.equal(elements.monitorTempo.hidden,true);
  desk.bypassed=true;
  assert.equal(desk.mixDriver().layer,null);
  incoming.hits[0].pulse=.25;
  assert.equal(desk.mixDriver().layer,null);
  assert.equal(fill.style.transform,'scaleX(0.25)');
  desk.bypassed=false;
  assert.equal(desk.mixDriver().layer,.25);
  session.liveInput=false;
  desk.playing=false;
  desk.mixDriver();
  assert.equal(bar.style.transform,'scaleY(0)');
  assert.equal(fill.style.transform,'scaleX(0)');
}
console.log('Live meters follow incoming audio independently of paused lights and local transport');
const source=script.match(/const source=`([^`]+)`;/)[1];
let Capture;
vm.runInNewContext(source,{
  AudioWorkletProcessor:class {port={}},
  registerProcessor(name,processor){assert.equal(name,'stream-capture');Capture=processor}
});
assert.equal(source.trim(),fs.readFileSync(__dirname+'/desk-capture.js','utf8').trim());
for(const frames of [256,512]){
  const worklet=new Capture({processorOptions:{silent:true,frames}});
  const received=[];
  worklet.port.postMessage=(data,transfer)=>received.push(structuredClone(data,{transfer}));
  const output=[new Float32Array(128),new Float32Array(128)];
  const push=value=>worklet.process([[new Float32Array(128).fill(value)]],[output]);
  for(let i=0;i<frames/128-1;i++)push(1);
  output.forEach(channel=>channel.fill(1));
  assert(worklet.process([[]],[output]));
  assert(output.every(channel=>channel.every(v=>v===0)));
  for(let i=0;i<frames/128-1;i++)push(0);
  assert.equal(received.length,0);
  push(0);
  assert.equal(received.length,1);
  assert.equal(received[0].length,frames*2);
  assert(received[0].every(v=>v===0));
}
const capture=new Capture(),packets=[];
capture.port={postMessage:(data,transfer)=>packets.push(structuredClone(data,{transfer}))};
for(let block=0;block<8;block++){
  const left=new Float32Array(128).fill(block<4 ? .5 : -1);
  const right=new Float32Array(128).fill(1);
  const output=[new Float32Array(128),new Float32Array(128)];
  const input=block<4?[left,right]:[left];
  assert(capture.process([input],[output]));
  assert.deepEqual(output,[left,input.at(-1)]);
  assert.equal(packets.length,Math.floor((block+1)/4));
}
assert.deepEqual(packets[0],Int16Array.from({length:1024},(_,i)=>i%2?32767:16384));
assert.deepEqual(packets[1],new Int16Array(1024).fill(-32768));
console.log('Worklet stereo passthrough, mono duplication and PCM packet transfer passed');

const silent=new Capture({processorOptions:{silent:true}});
let livePacket;
silent.port={postMessage:data=>livePacket=data};
for(let block=0;block<4;block++){
  const output=[new Float32Array(128).fill(1),new Float32Array(128).fill(1)];
  silent.process([[new Float32Array(128).fill(.5),new Float32Array(128).fill(-.5)]],[output]);
  assert(output.every(channel=>channel.every(sample=>sample===0)));
}
assert.deepEqual([...livePacket.slice(0,4)],[16384,-16384,16384,-16384]);
console.log('Live worklet analyses both channels with silent speaker output');

// Switch in the middle of both packet sizes and preserve the exact
// interleaved stream, even when a control message is invalid.
for(const silent of [false,true]){
  const worklet=new Capture({processorOptions:{silent,frames:256}});
  const received=[];
  worklet.port.postMessage=(data,transfer)=>received.push(structuredClone(data,{transfer}));
  for(let block=0;block<8;block++){
    if(block===1)worklet.port.onmessage({data:512});
    if(block===3)worklet.port.onmessage({data:256});
    if(block===4)worklet.port.onmessage({data:0});
    const input=Float32Array.from({length:128},(_,i)=>(128*block+i)/32768);
    const output=[new Float32Array(128),new Float32Array(128)];
    worklet.process([[input]],[output]);
    for(const channel of output)assert.deepEqual(channel,silent?new Float32Array(128):input);
  }
  assert.deepEqual(received.map(packet=>packet.length/2),[256,512,256]);
  assert.deepEqual(received.flatMap(packet=>Array.from(packet)),Array.from({length:2048},(_,i)=>i>>1));
}
console.log('Packet changes retain every stereo sample and preserve silent monitoring');
