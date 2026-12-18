'use strict';
const fs=require('node:fs');
const {samples,readWave}=require('./mix-analysis');
const createStreamClock=require('./stream-analysis');
const {checkFrames}=require('./check-mix');
const Reactive=require('./reactive');
const demo=require('./examples/mirrored-dnb.json');

// Measure returns to sustained tracking at the 30 Hz lighting boundary.
// A single good estimate between holds must not end a recovery.
function recoveryTracker(){
  const durations=[];
  let index=0,streak=0,locked=false,lost=null,interrupted=0;
  function observe(held){
    if(held){
      if(locked){
        if(lost===null)lost=index;
        else if(streak)interrupted++;
      }
      streak=0;
    }else if(++streak===60){
      locked=true;
      if(lost!==null){
        // Backdate to the first tracked render once two seconds confirm it.
        durations.push(index-59-lost);
        lost=null;
      }
    }
    index++;
  }
  function report(){
    const sorted=durations.slice().sort((a,b)=>a-b);
    const ms=frames=>Math.round(frames*1000/30);
    const percentile=q=>sorted.length?ms(sorted[Math.ceil(q*sorted.length)-1]):null;
    return {established:locked,recovered:sorted.length,interrupted,
      medianMs:percentile(.5),p95Ms:percentile(.95),unresolvedMs:lost===null?null:ms(index-lost)};
  }
  return {observe,report};
}

function replay(pcm,rate=11025,mode='Off',pattern='Outward wave',packetFrames=0,channels=1,{fastSnare=false,onSnare,minBpm=165}={}){
  // Keep packets shorter than the 30 Hz render interval minus one 10 ms hop.
  if(!Number.isInteger(packetFrames)||packetFrames<0||packetFrames>rate*.02)
    throw Error('Use an integer packet size up to 20 ms');
  if(!Object.hasOwn(Reactive.patterns,pattern))throw Error('Choose '+Object.keys(Reactive.patterns).join(', '));
  const preset=Reactive.patterns[pattern];
  if(!['Off','Drums','Spectrum','Both'].includes(mode))throw Error('Choose Off, Drums, Spectrum or Both');
  const clock=createStreamClock(rate,channels,{minBpm,timing:{fastSnare}});
  if(!(pcm instanceof Int16Array)||pcm.length%channels)throw Error('Expected complete PCM16 frames');
  // Cursor and time always count frames, independent of interleaving.
  const length=pcm.length/channels;
  if(length<rate)throw Error('Expected at least one second of PCM16');
  let cursor=0,firstLock=null,longest=0,overBudget=0;
  let rig,firstVisible=null,firstSettled=null;
  const rates=new Map();
  const waits=[],ages=[],recovery=recoveryTracker(),gridRecovery=recoveryTracker();
  function feed(end){
    while(cursor<end){
      const next=packetFrames?cursor+packetFrames:end;
      // Isolate arriving samples from the recording's future suffix.
      clock.push(pcm.slice(cursor*channels,next*channels));
      cursor=next;
    }
  }
  const result=checkFrames(demo,undefined,Math.ceil(length*30/rate),(time,found)=>{
    const available=Math.floor(time*rate+1e-7);
    const end=packetFrames?available-available%packetFrames:available;
    const start=performance.now();
    feed(end);
    const frame=clock.read();
    const elapsed=performance.now()-start;
    longest=Math.max(longest,elapsed);
    if(elapsed>1000/30)overBudget++;
    if(onSnare)onSnare(frame.hits[1].count);
    recovery.observe(frame.held);
    // A confident BPM can still leave a chase noticeably out of phase.
    // Count phase corrections even when tempo tracking never drops.
    gridRecovery.observe(frame.held||frame.aligning);
    if(!frame.held){
      firstLock??=frame.time;firstVisible??=time;
      rates.set(frame.bpm,(rates.get(frame.bpm)??0)+1);
    }
    if(!frame.held&&!frame.aligning)firstSettled??=time;
    if(packetFrames){
      waits.push((available-end)*1000/rate);
      ages.push(Math.max(0,(time-frame.time)*1000));
    }
    rig??=Reactive.layout(found);
    frame.layer=Reactive.layer(rig,frame,mode,preset.targets,.7,preset);
    return frame;
  });
  // Complete packets after the final render contribute only to hit totals.
  const tail=packetFrames?length%packetFrames:0;
  feed(length-tail);
  function summary(list){
    list.sort((a,b)=>a-b);
    return {p95:+list[Math.ceil(list.length*.95)-1].toFixed(3),max:+list.at(-1).toFixed(3)};
  }
  const delivery=packetFrames?{packetFrames,rate,channels,packets:cursor/packetFrames,unpostedFrames:tail,
    packetWaitMs:summary(waits),analysisAgeMs:summary(ages),
    firstVisibleTempoSeconds:firstVisible===null?null:+firstVisible.toFixed(3),
    firstSettledGridSeconds:firstSettled===null?null:+firstSettled.toFixed(3)}:undefined;
  const estimates=Object.fromEntries(clock.read().hits.map((hit,i)=>[Reactive.names[i],hit.count]));
  // Only count detected rates at lighting renders, excluding the
  // startup default, held estimates and audio after the final render.
  const top=[...rates].sort((a,b)=>b[1]-a[1])[0];
  const tempoRange={minBpm,maxBpm:minBpm+20,mostFrequentBpm:top?.[0]??null,
    secondsAtRate:top?+(top[1]/30).toFixed(2):0};
  return {...result,tempoRange,tempoRecovery:recovery.report(),gridRecovery:gridRecovery.report(),mode,pattern,estimates,...(delivery?{delivery}:{}),firstTempoSeconds:firstLock,maxAnalysisMs:+longest.toFixed(3),overBudget};
}
// At 11,025 Hz the mono rehearsal uses one quarter of the desk's
// 44.1 kHz frame count. Each pass gets a fresh clock and virtual rig.
function comparePackets(pcm,rate,mode,pattern,channels=1,minBpm=165){
  if(![11025,44100,48000].includes(rate))throw Error('Unsupported comparison rate');
  return [512,256].map(deskFrames=>{
    const size=rate===11025?deskFrames/4:deskFrames;
    const run=replay(pcm,rate,mode,pattern,size,channels,{minBpm});
    return {deskFrames,...run};
  });
}
// Compare only attacks visible to a render. A trailing packet that never
// reached a lighting update cannot change the suggested listening window.
function compareSnare(pcm,rate,mode='Drums',pattern='Mirror bounce',channels=1,minBpm=165){
  const size=rate===11025?128:512;
  const passes=[false,true].map(fastSnare=>{
    const counts=[];
    const result=replay(pcm,rate,mode,pattern,size,channels,{minBpm,fastSnare,onSnare:n=>counts.push(n)});
    return {counts,activeDarkFrames:result.activeDarkFrames};
  });
  const [normal,fast]=passes.map(p=>p.counts);
  let peak=null;
  for(let i=0;i<normal.length;i++){
    const hits=counts=>counts[i]-(counts[i-120]??0);
    const extra=hits(fast)-hits(normal);
    if(extra>(peak?.extra??0)){
      peak={startSeconds:+(Math.max(0,i-119)/30).toFixed(3),endSeconds:+((i+1)/30).toFixed(3),
        normal:hits(normal),fast:hits(fast),extra};
    }
  }
  return {mode,pattern,minBpm,packetFrames:size,normal:normal.at(-1),fast:fast.at(-1),peak,
    activeDarkFrames:passes.map(p=>p.activeDarkFrames)};
}
if(require.main===module){
  try{
    const args=process.argv.slice(2);
    const flags=['--packets','--stereo','--compare-packets','--compare-snare','--house'];
    const [mode,pattern]=args.filter(arg=>!flags.includes(arg));
    const minBpm=args.includes('--house')?115:165;
    const stereo=args.includes('--stereo');
    const {pcm,rate,channels}=stereo?readWave(fs.readFileSync('.local-mix/stereo.wav')):
      {pcm:samples(fs.readFileSync('.local-mix/test.wav')),rate:11025,channels:1};
    if(stereo&&(channels!==2||![44100,48000].includes(rate)))throw Error('Use a 44.1 or 48 kHz stereo PCM16 WAV');
    // 128 samples at 11,025 Hz take exactly 512 samples' time at 44,100 Hz.
    const size=stereo?512:args.includes('--packets')?128:0;
    if(args.includes('--compare-snare')){
      if(args.includes('--compare-packets'))throw Error('Choose one comparison at a time');
      console.log('Estimated snare triggers at lighting renders',compareSnare(pcm,rate,mode,pattern,channels,minBpm));
    }else if(args.includes('--compare-packets')){
      const runs=comparePackets(pcm,rate,mode,pattern,channels,minBpm);
      console.log('Silent packet comparison',rate,'Hz',channels,'channel(s)',runs[0].mode,runs[0].pattern,minBpm+'–'+(minBpm+20)+' BPM');
      console.table(runs.map(({deskFrames,tempoRange,delivery:d,tempoRecovery:r,gridRecovery:g,tempoHolds,activeDarkFrames})=>({
        deskFrames,mostFrequentBpm:tempoRange.mostFrequentBpm,packetFrames:d.packetFrames,tailFrames:d.unpostedFrames,
        waitP95Ms:d.packetWaitMs.p95,ageP95Ms:d.analysisAgeMs.p95,
        settledSec:d.firstSettledGridSeconds,holdPct:tempoHolds.percent,
        recovered:r.recovered,recoveryP95Ms:r.p95Ms,unresolvedMs:r.unresolvedMs,
        gridRecovered:g.recovered,gridP95Ms:g.p95Ms,gridUnresolvedMs:g.unresolvedMs,activeDarkFrames
      })));
    }else console.log('Silent streaming rehearsal',replay(pcm,rate,mode,pattern,size,channels,{minBpm}));
  }catch(error){
    console.error(error.path?'Could not open the private WAV':error.message);
    process.exitCode=1;
  }
}
module.exports=replay;
module.exports.compareSnare=compareSnare;
module.exports.comparePackets=comparePackets;
module.exports.recoveryTracker=recoveryTracker;
