'use strict';
const assert=require('node:assert/strict');
const {samples,analyse}=require('./mix-analysis');
const frame=require('./mix-clock');
assert.throws(()=>samples(Buffer.alloc(0)),/WAV/);
const signal=new Int16Array(11025*32);
const silence=analyse(signal);
assert.equal(frame(silence,5).gain,0);
assert.equal(frame(silence,5).scene,'Break');
for(const bpm of [168,174,180]){
  signal.fill(0);
  for(let n=0;n<32*bpm/60;n++){
    const start=Math.round(n*11025*60/bpm);
    for(let j=0;j<400;j++)signal[start+j]=20000*Math.sin(j*.08)*Math.exp(-j/120);
  }
  const data=analyse(signal);
  assert.equal(data.cues[0].bpm,bpm);
  for(const t of [8,16,24]){
    const delta=frame(data,t).beat-frame(data,t-.001).beat;
    assert(delta>0&&delta<.004);
  }
  assert.deepEqual(frame(data,32),frame(data,33));
  assert(frame(data,0).gain>0);
}
console.log('Mix tempo, silence, clock continuity and end clamping passed');

// A tempo window ends at 8 seconds, between the 16th and 32nd beats.
// Scene selection should depend only on the musical position, even on seek.
const changing={
  cues:[{beat:0,bpm:180},{beat:24,bpm:165},{beat:46,bpm:165}],
  levels:Array.from({length:200},(_,i)=>i<53?[15,15]:i<109?[50,50]:[85,85])
};
const change=8+8*60/165;
assert.equal(frame(changing,change+.001).scene,'Peak');
assert.equal(frame(changing,5.33).scene,'Break');
assert.equal(frame(changing,5.34).scene,'Rise');
assert.equal(frame(changing,7.99).index,frame(changing,8).index);
assert.equal(frame(changing,8).bpm,165);
assert.equal(frame(changing,change-.001).scene,'Rise');
assert.equal(frame(changing,change+.001).index,2);
console.log('Four-bar looks across tempo changes and backward seeks passed');
