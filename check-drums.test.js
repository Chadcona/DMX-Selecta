'use strict';
const assert=require('node:assert/strict');
const {checkDrums,detect,example,comparePackets}=require('./check-drums');
const {score}=require('./timing-lab');
assert.throws(()=>checkDrums(8000,'Fill'),RangeError);
assert.throws(()=>checkDrums(48000,'Unknown'),RangeError);
assert.deepEqual(score([100,190],[85,110,235],40),
  {matched:1,missed:1,extra:2,lag:10,jitter:0,p95:10});
for(const rate of [44100,48000]){
  for(const [scenario,counts] of [['Isolated',[3,3,3]],['Fill',[0,12,16]],['Together',[8,8,8]]]){
    const rows=checkDrums(rate,scenario);
    assert.deepEqual(rows.map(row=>row.matched),counts);
    for(const row of rows){
      assert.equal(row.missed+row.extra,0);
      if(!row.matched)continue;
      assert(row.p95AbsMs<=20);
      assert(row.maxRenderWaitMs>=0&&row.maxRenderWaitMs<1000/30+512000/rate);
    }
  }
  assert.throws(()=>detect(new Int16Array(8),rate,0),RangeError);
  const comparison=comparePackets(rate,'Together');
  assert.equal(comparison.length,3);
  for(const row of comparison){
    assert.equal(row.hits,8*34);
    assert.equal(row.missed+row.extra+row.later,0);
    assert.equal(row.earlier+row.unchanged,row.hits);
    assert(row.earlier>0&&row.unchanged>0);
    assert(row.p95Ms256<=row.p95Ms512);
  }
  const bass=checkDrums(rate,'Bass only');
  assert(bass[0].extra<=1);
  assert.equal(bass[1].extra+bass[2].extra,0);
  assert(bass.every(row=>row.matched===0&&row.medianMs===null));
  const {pcm}=example(rate,'Together');
  const original=detect(pcm,rate);
  pcm.fill(0,rate*4);
  const earlier=events=>events.map(list=>list.filter(e=>e.visible<2000));
  assert.deepEqual(earlier(detect(pcm,rate)),earlier(original));
}
console.log('Drum scoring, packet timing, overlap and future sample isolation passed');
