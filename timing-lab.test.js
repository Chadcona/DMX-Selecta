'use strict';
const assert=require('node:assert/strict');
const {score,predictor,run,packetComparison}=require('./timing-lab');
assert.deepEqual(score([0,600,1200],[15,1195,1500]),{matched:2,missed:1,extra:1,lag:5,jitter:10,p95:15});
assert.equal(score([0],[]).lag,null);
assert.equal(score([0],[47,10]).lag,10);
assert.throws(()=>run({fps:0}),RangeError);
assert.throws(()=>run({packetRate:32000}),RangeError);
for(const packetFrames of [0,64,NaN])assert.throws(()=>run({packetFrames}),RangeError);
const predict=predictor(0,50);
for(let i=0;i<5;i++)assert.equal(predict(700*i,700*i),true);
assert.equal(predict(3400,null),false);
assert.equal(predict(3450,null),true);
for(let time=3500;time<=7000;time+=20)assert.equal(predict(time,null),false);
assert.equal(predict(7100,7100),true);
assert.equal(predict(7750,null),false);
// A slower rhythm can use the last real kick before the change. Four
// more observed intervals must agree before the next advance command.
const changed=predictor(0,50);
for(let i=0;i<5;i++)assert(changed(i*700,i*700));
assert(changed(3450,null));
for(let i=1;i<=4;i++){
  const hit=2800+i*850;
  assert(changed(hit,hit));
  assert.equal(changed(hit+800,null),i===4);
}
assert.equal(changed(7050,7050),false);
// A delayed render must neither fire an old prediction nor swallow the
// kick it would have predicted. Rebuild confidence from five fresh hits.
const stalled=predictor(0,50);
for(let i=0;i<5;i++)assert(stalled(i*700,i*700));
assert.equal(stalled(3470,null),false);
assert(stalled(3520,3500));
assert.equal(stalled(4150,null),false);
for(let i=6;i<=9;i++)assert(stalled(i*700+20,i*700));
assert(stalled(6950+1000/60,null));
assert.equal(stalled(7020,7000),false);
const irregular=predictor(0,50);
for(const t of [0,700,1400,1990,2800])assert(irregular(t,t));
assert.equal(irregular(3450,null),false);
const stable=run(),late=run({cameraMs:100}),gap=run({gap:true});
assert.throws(()=>run({gap:true,slowdown:true}),RangeError);
assert.throws(()=>run({speedup:true,slowdown:true}),RangeError);
const faster=run({speedup:true});
for(const lamp of faster){
  assert.equal(lamp.after.matched,18);
  assert.equal(lamp.after.extra,0);
  assert(Math.abs(lamp.resumeMs+lamp.lead-4*120000/210)<70);
}
const slower=run({slowdown:true});
const ideal=run({packetRate:0}),cd=run({packetRate:44100});
const fast=run({packetFrames:256}),fastCD=run({packetRate:44100,packetFrames:256});
const small=run({packetFrames:128}),smallCD=run({packetRate:44100,packetFrames:128});
const prior={options:{packetRate:48000,packetFrames:256},data:fast};
const smaller={packetRate:48000,packetFrames:128};
assert.match(packetComparison(prior,smaller,small),/2.3 ms earlier across all lamps/);
for(const changed of [{packetRate:44100},{speedup:true},{gap:true},{inputMs:30},{packetFrames:256}]){
  assert.equal(packetComparison(prior,{...smaller,...changed},small),'');
}
for(const [i,lamp] of stable.entries()){
  for(const [test,baseline] of [[small[i],fast[i]],[smallCD[i],fastCD[i]]]){
    assert(test.before.lag<baseline.before.lag);
    assert.equal(test.before.matched,18);
    assert.equal(test.after.matched,18);
    assert.equal(test.after.extra,0);
    assert.equal(test.lead,baseline.lead);
  }
  // With this rhythm, smaller packets advance the median at 44.1 kHz
  // but the same 30 Hz renders still catch the attacks at 48 kHz.
  assert(fastCD[i].before.lag<cd[i].before.lag);
  assert.equal(fast[i].before.lag,lamp.before.lag);
  // With these particular kicks some onsets miss the next render when
  // the final partial packet is withheld. Camera calibration stays fixed.
  for(const test of [lamp,cd[i],fast[i],fastCD[i]]){
    assert(test.before.lag>ideal[i].before.lag);
    assert.equal(test.before.matched,18);
    assert.equal(test.after.matched,18);
    assert.equal(test.lead,ideal[i].lead);
    assert.equal(test.after.extra,0);
  }
  assert.notEqual(lamp.before.lag,cd[i].before.lag);
  assert.equal(lamp.forecasts,13);
  // Five correct forecasts, one early flash, then four forecasts after
  // the predictor has observed five hits at the new tempo.
  assert.equal(slower[i].forecasts,10);
  assert.equal(lamp.resumeMs,null);
  // Four new intervals minus the calibrated lead, with one render of slack.
  assert(Math.abs(slower[i].resumeMs+slower[i].lead-4*120000/140)<70);
  assert.equal(slower[i].before.extra,0);
  assert.equal(slower[i].after.extra,1);
  assert.equal(slower[i].after.matched,18);
  assert.equal(slower[i].lead,lamp.lead);
  assert.equal(lamp.after.matched,18);
  assert.equal(lamp.after.missed+lamp.after.extra,0);
  assert(Math.abs(lamp.after.lag)<15);
  assert(lamp.before.lag>lamp.after.lag);
  assert(lamp.after.p95>lamp.after.lag);
  assert(Math.abs(late[i].arrival-lamp.arrival-50)<1e-6);
  assert.deepEqual(late[i].after,lamp.after);
  assert.equal(late[i].lead,lamp.lead);
  assert.equal(gap[i].after.extra,1);
  assert.equal(gap[i].before.extra,0);
  assert.equal(gap[i].after.matched,17);
}
console.log('Independent camera calibration, irregular pulses, prediction warm-up, omitted kicks and delivery lag passed');
