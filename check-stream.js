'use strict';
const fs=require('node:fs');
const {samples}=require('./mix-analysis');
const createStreamClock=require('./stream-analysis');
const {checkFrames}=require('./check-mix');
const demo=require('./examples/mirrored-dnb.json');

function replay(pcm,rate=11025){
  if(!(pcm instanceof Int16Array)||pcm.length<rate)throw Error('Expected at least one second of PCM16');
  const clock=createStreamClock(rate);
  let cursor=0,firstLock=null,longest=0,overBudget=0;
  const result=checkFrames(demo,undefined,Math.ceil(pcm.length*30/rate),time=>{
    const end=Math.floor(time*rate+1e-7);
    // Copy so the analyser cannot see the suffix via the backing buffer.
    const chunk=pcm.slice(cursor,end);
    cursor=end;
    const start=performance.now();
    clock.push(chunk);
    const frame=clock.read();
    const elapsed=performance.now()-start;
    longest=Math.max(longest,elapsed);
    if(elapsed>1000/30)overBudget++;
    if(!frame.held)firstLock??=frame.time;
    return frame;
  });
  // Finish the partial block after the last scheduled lighting frame.
  clock.push(pcm.slice(cursor));
  return {...result,firstTempoSeconds:firstLock,maxAnalysisMs:+longest.toFixed(3),overBudget};
}
if(require.main===module){
  try{
    const pcm=samples(fs.readFileSync('.local-mix/test.wav'));
    console.log('Silent streaming rehearsal',replay(pcm));
  }catch(error){
    console.error(error.path?'Could not open the private WAV':error.message);
    process.exitCode=1;
  }
}
module.exports=replay;
