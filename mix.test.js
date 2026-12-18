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

assert.equal(frame(changing,8).next.scene,'Peak');
assert.equal(frame(changing,8).next.beat,32);
assert(Math.abs(frame(changing,6).next.time-change)<1e-9);
assert.equal(frame(changing,change+.01).next,null);
assert.equal(frame(silence,0).next,null);
const longBreak={...changing,levels:changing.levels.map((v,i)=>i<109?[10,10]:v)};
for(const t of [8,0,7,1]){
  const {next}=frame(longBreak,t);
  assert.equal(next.beat,32);
  assert.equal(frame(longBreak,next.time+.01).scene,next.scene);
}
const tail={cues:[{beat:0,bpm:180}],levels:changing.levels.slice(0,75)};
assert.equal(frame(tail,0).next.time,16/3);
console.log('Next distinct scene, variable tempo jumps and final section passed');

for(const delay of [-250,0,250]){
  const target=frame(changing,7,delay).next;
  assert(Math.abs(target.time-change-delay/1000)<1e-9);
  assert.equal(frame(changing,target.time-.01,delay).scene,'Rise');
  assert.equal(frame(changing,target.time+.01,delay).scene,'Peak');
  assert.equal(frame(changing,0,250).time,0);
  assert.equal(frame(changing,20,-250).time,20);
}
const clipped={...tail,levels:tail.levels.slice(0,55)};
assert.equal(frame(clipped,0,250).next,null);
assert.equal(frame(clipped,0).next.scene,'Roll');
assert.equal(frame(clipped,0,0,5.3).next,null);
assert.equal(frame(clipped,0,0,16/3).next,null);
assert.equal(frame(clipped,0,-100,5.3).next.scene,'Roll');
assert.equal(frame(clipped,0,250,5.7).next,null);
console.log('Light timing advances, delays, scene jumps and boundaries passed');

assert.equal(frame(longBreak,8).replayTime,null);
for(const delay of [-250,0,250]){
  // The last two sections share one peak. Replay its original entry.
  const {replayTime}=frame(longBreak,19,delay);
  const before=frame(longBreak,replayTime,delay);
  assert.equal(before.scene,'Break');
  assert(Math.abs(before.next.beat-before.beat-4)<1e-8);
  assert.equal(before.replayTime,null);
}
// The lead-in can fall before a tempo change even when the scene follows it.
const crossing={...changing,cues:[{beat:0,bpm:180},{beat:30,bpm:165},{beat:52,bpm:165}],
  levels:changing.levels.map((_,i)=>i<87?[10,10]:[85,85])};
assert.equal(frame(crossing,10).replayTime,8*28/30);
console.log('Transition lead-in across repeated scenes, offsets and tempo changes passed');

const pulse={cues:[{beat:0,bpm:174}],levels:[[0,0],[100,100],[0,0]]};
for(const [time,gain] of [[0,0],[.05,0],[.1,.5],[.15,1],[.2,.5],[.25,0],[.3,0],[.075,.25]]){
  assert(Math.abs(frame(pulse,time).gain-gain)<1e-9);
  assert(Math.abs(frame(pulse,time+.1,100).gain-gain)<1e-9);
}
assert.equal(frame({cues:pulse.cues,levels:[[25,25]]},.1).gain,.5);
console.log('Continuous mix gain, offsets, backward seeks and endpoint holds passed');

// An isolated hit or a short fill has high phase concentration at many
// unrelated tempos. It should not steer the clock through a quiet passage.
const sparse=new Int16Array(11025*24);
sparse[11025]=31000;
assert.equal(analyse(sparse).cues[0].confidence,0);
for(let i=0;i<5;i++)sparse[11025+i*3675]=31000;
const intro=analyse(sparse);
assert.equal(frame(intro,1).held,true);
assert.equal(frame(intro,1).bpm,174);
sparse.fill(0);
for(let i=0;i<21;i++)sparse[i*3675]=31000;
sparse[11025*12]=31000;
const outro=analyse(sparse);
assert.equal(frame(outro,1).held,false);
assert.equal(frame(outro,1).bpm,180);
assert.equal(frame(outro,9).held,true);
assert.equal(frame(outro,9).bpm,180);
assert.equal(frame(outro,17).bpm,180);
console.log('Isolated hits and short fills preserve the last supported tempo');

// Repeated near-threshold changes should not alternate the lighting bank.
const energies=[50,34,35,39,40,55,68,67,63,62,67,68];
const steady={cues:[{beat:0,bpm:180}],levels:Array.from({length:640},(_,i)=>{
  const value=energies[Math.floor((i+.5)*3/160)];
  return [value,value];
})};
const expected=['Roll','Break','Break','Break','Roll','Roll','Peak','Peak','Peak','Roll','Roll','Peak'];
for(let i=expected.length-1;i>=0;i--){
  const result=frame(steady,(i*16+8)/3);
  assert.equal(result.scene,expected[i]);
}
assert.equal(frame(steady,16/3+.1).next.beat,64);
assert.equal(frame(steady,32.1).next.beat,144);
console.log('Peak and break release margins survive backward seeks');

// A louder incoming rhythm can dominate the overlapping analysis window
// eight seconds before the transition. Test both directions and a silent lead.
for(const [outgoing,incoming] of [[165,180],[180,165],[172.5,180],[175,170],[0,180]]){
  const pcm=new Int16Array(11025*64);
  for(const [start,tempo] of [[0,outgoing],[32,incoming]]){
    if(!tempo)continue;
    for(let i=start*11025;i<(start+32)*11025;i+=11025*60/tempo)pcm[Math.round(i)]=31000;
  }
  const transition=analyse(pcm);
  const before=frame(transition,31.9),after=frame(transition,32);
  assert(Math.abs(before.bpm-(outgoing||174))<=.5);
  assert.equal(before.held,!outgoing);
  assert.equal(after.bpm,incoming);
  assert(!after.held);
  assert(after.beat>before.beat&&after.beat-before.beat<.32);
}
console.log('Abrupt tempo changes and silent lead-ins avoid early switches');

const checkMix=require('./check-mix');
const result=checkMix({...changing,show:require('./examples/mirrored-dnb.json')});
assert.deepEqual(result,{tempoHolds:{count:0,durationMs:0,percent:0,longest:null},
  wheelChanges:10,frames:600,changes:2,fixtures:25,darkFrames:0,activeDarkFrames:0,longestActiveDark:null,longestDarkMs:0,unlitIds:[]});
console.log('Silent full-rig rehearsal with synthetic audio features passed');

const score=require('./score-beats');
assert.deepEqual(score(changing,[.01,1.02,2.03,3.04]),{count:4,medianMs:25,p95Ms:40});
const earlyGrid=score.beatReport(changing,[.01,1.02,2.03,3.04]);
assert.equal(earlyGrid.signedMedianMs,-25);
assert.equal(earlyGrid.worst.length,3);
assert.deepEqual(earlyGrid.worst[0],{marker:'0:03.040',grid:'0:03.000',offsetMs:-40,tempo:'tracked'});
assert.equal(score.beatReport(changing,[change-.05],4).signedMedianMs,50);
assert.equal(score.beatReport(changing,[.98,2.02]).signedMedianMs,0);
assert.equal(score.beatReport(silence,[2]).worst[0].tempo,'held');
const heldMiddle={...changing,cues:changing.cues.map((cue,i)=>({...cue,held:i===1}))};
// Both sides of the boundary point at the same beat and bar start.
// Opposite timing errors would hide the difference in a pooled median.
for(const spacing of [1,4]){
  const report=score.beatReport(heldMiddle,[3.98,7.98,8.08,change+.1],spacing);
  assert.deepEqual(report.byTempo,[
    {tempo:'tracked',count:2,medianMs:20,p95Ms:20,signedMedianMs:20},
    {tempo:'held',count:2,medianMs:90,p95Ms:100,signedMedianMs:-90}
  ]);
}
assert.deepEqual(score.beatReport(heldMiddle,[8]).byTempo,[
  {tempo:'held',count:1,medianMs:0,p95Ms:0,signedMedianMs:0}
]);
assert.equal(score(changing,[1]).medianMs,0);
assert.equal(score(changing,[1],4).medianMs,333);
assert.equal(score(changing,[change],4).medianMs,0);
for(const invalid of [[],[1,1],[1,0],[20],[-1],['1']])assert.throws(()=>score(changing,invalid));
console.log('Independent beat and downbeat marker scoring passed');

assert.deepEqual(score.sceneChecks(changing,{breaks:[4,12],builds:[6]}),[
  {time:4,expected:'Break',scene:'Break',match:true},
  {time:6,expected:'Rise',scene:'Rise',match:true},
  {time:12,expected:'Break',scene:'Peak',match:false}
]);
assert.deepEqual(score.sceneChecks(changing,{drops:[]}),[]);
assert.throws(()=>score.sceneChecks(changing,{builds:[8,7]}));
assert.throws(()=>score.sceneChecks(changing,{breaks:[20]}));
const {scoreDrops,reviewForMix}=score;
const padded={duration:20.08,dropReview:[[0,5],[15,20.08]],drops:[]};
const aligned=reviewForMix(changing,padded);
assert.equal(score.dropReport(changing,aligned.drops,aligned.dropReview).rates.reviewedSeconds,10);
assert.equal(padded.dropReview[1][1],20.08);
const shorter=reviewForMix(changing,{duration:19.82,drops:[]});
assert.equal(score.dropReport(changing,shorter.drops,shorter.dropReview).rates.reviewedSeconds,19.82);
assert.deepEqual(reviewForMix(changing,{duration:19.82,beats:[2]}),{duration:19.82,beats:[2]});
assert.deepEqual(reviewForMix(changing,{beats:[1]}),{beats:[1]});
for(const duration of [19.74,20.26,null,'20'])assert.throws(()=>reviewForMix(changing,{duration,beats:[1]}));
assert.throws(()=>reviewForMix(changing,{duration:19.9,downbeats:[19.95]}));
assert.throws(()=>reviewForMix(changing,{...padded,dropReview:[[0,20.1]]}));
console.log('Marker duration checks, legacy exports and preview padding passed');
assert.deepEqual(scoreDrops(changing,[change]),{matched:1,early:0,late:0,onTime:1,missed:0,extra:0});
assert.deepEqual(scoreDrops(changing,[change-.1,change+.04]),{matched:1,early:1,late:0,onTime:0,missed:1,extra:0});
assert.equal(scoreDrops(changing,[change-60/165]).late,1);
assert.equal(scoreDrops(changing,[change+.5]).extra,1);
assert.equal(scoreDrops(steady,[32]).extra,1);
assert.throws(()=>scoreDrops(changing,[1,1]));
console.log('One-to-one Peak matching, timing signs and unmatched drops passed');

assert.equal(scoreDrops(steady,[32],[[30,35]]).extra,0);
assert.equal(scoreDrops(steady,[],[[0,32],[50,58]]).extra,0);
assert.equal(scoreDrops(steady,[],[[32,33],[58,60]]).extra,2);
assert.equal(scoreDrops(changing,[change+.05],[[change+.01,12]]).early,1);
assert.throws(()=>scoreDrops(changing,[change],[[0,change]]));
for(const ranges of [null,[],[[0,21]],[[2,1]],[[0,4],[3,6]],[[0,'2']]])
  assert.throws(()=>scoreDrops(changing,[],ranges));
console.log('Partial drop review, silent passages and boundary matches passed');

const detail=score.dropReport(steady,[31.9,36],[[30,40],[58,60]]);
assert.deepEqual(detail.rates,{reviewedSeconds:12,precision:.5,recall:.5,extrasPerHour:300});
assert.deepEqual(detail.events,[
  {status:'late',drop:31.9,peak:32,offsetMs:100},
  {status:'missed',drop:36,peak:null,offsetMs:null},
  {status:'extra',drop:null,peak:176/3,offsetMs:null}
]);
const quiet=score.dropReport(steady,[],[[0,32]]);
assert.deepEqual(quiet.rates,{reviewedSeconds:32,precision:null,recall:null,extrasPerHour:0});
assert.deepEqual(quiet.events,[]);
const edge=score.dropReport(changing,[change+.05],[[change+.01,12]]);
assert.equal(edge.events[0].offsetMs,-50);
assert.equal(edge.rates.precision,1);
assert.equal(score.timestamp(59.9999),'1:00.000');
assert.equal(score.timestamp(4307.006),'71:47.006');
console.log('Chronological cue review and rates over reviewed time passed');

const rehearsal={...changing,show:require('./examples/mirrored-dnb.json')};
const small={...rehearsal.show,levels:undefined,presets:Array(8).fill(null),
  mixPads:[6,4,7,8],array:{...rehearsal.show.array,rows:1,cols:2,type:'MDFX'}};
small.presets[6]=rehearsal.show.presets[0];
assert.equal(checkMix(rehearsal,JSON.stringify(small)).fixtures,2);
assert.equal(rehearsal.show.array.rows,5);
assert.throws(()=>checkMix(rehearsal,JSON.stringify({...small,scenario:'shared'})),/Shared/);
assert.throws(()=>checkMix(rehearsal,'{}'),/simulation file/);
console.log('Custom silent rehearsal, fallback bank and shared patch checks passed');

// The final cue spans only four seconds. Adjacent holds form a single
// passage, and separate holds must not absorb the tracked section.
const holds=flags=>checkMix({...rehearsal,cues:changing.cues.map((cue,i)=>({...cue,held:flags[i]}))},
  JSON.stringify({...small,array:{...small.array,type:'RGB'}})).tempoHolds;
assert.deepEqual(holds([false,true,true]),{count:1,durationMs:12000,percent:60,
  longest:{start:'0:08.000',end:'0:20.000',durationMs:12000}});
assert.deepEqual(holds([true,false,true]),{count:2,durationMs:12000,percent:60,
  longest:{start:'0:00.000',end:'0:08.000',durationMs:8000}});
const darkShow={...small,levels:{master:0,muteSteps:false}};
const darkReport=checkMix(rehearsal,JSON.stringify(darkShow));
assert.deepEqual(darkReport.unlitIds,[1,2]);
assert.equal(darkReport.darkFrames,darkReport.frames);
assert.equal(darkReport.longestDarkMs,20000);
assert.equal(darkReport.activeDarkFrames,600);
assert.deepEqual(darkReport.longestActiveDark,{
  start:'0:00.000',end:'0:20.000',durationMs:20000,startScene:'Break',startPad:8
});
// Silent lead, short audible island, silence, longer island, silent tail.
// Gain interpolates between the centres of 100 ms analysis windows.
const islands={...rehearsal,levels:Array.from({length:200},(_,i)=>
  (i>=10&&i<20)||(i>=60&&i<100)?[85,85]:[0,0])};
const gaps=checkMix(islands,JSON.stringify(darkShow));
assert.equal(gaps.darkFrames,600);
assert.equal(gaps.activeDarkFrames,156);
assert.deepEqual(gaps.longestActiveDark,{
  start:'0:05.967',end:'0:10.067',durationMs:4100,startScene:'Roll',startPad:6
});
const muted={...small,array:{...small.array,type:'M'},levels:{master:80,muteSteps:true}};
assert.deepEqual(checkMix(rehearsal,JSON.stringify(muted)).unlitIds,[1,2]);
console.log('Silent rehearsal reports closed dimmers and muted wheel fixtures');

// Feed deliberately faulty output directly into the independent monitor.
const selector={ready:true,selector:1,off:0,ranges:[{lo:0,hi:199},{lo:200,hi:255,dynamic:true}]};
const monitor=master=>checkMix.wheelMonitor([{...selector,master}]);
const slow=checkMix.wheelMonitor([{...selector,master:2}],750);
slow([0,10,0],0);
slow([0,80,0],40);
assert.throws(()=>slow([0,80,255],789),/before wheel settled/);
assert.equal(slow([0,80,255],790),1);
const travel=monitor(2);
travel([0,10,255],0);
travel([0,10,0],40);
assert.equal(travel([0,80,0],80),1);
assert.throws(()=>travel([0,80,1],379),/Fixture 1 at 0:00.379.*before wheel settled/);
assert.throws(()=>travel([0,10,0],379),/moved again/);
assert.equal(travel([0,80,255],380),1);
const exposed=monitor(2);
exposed([0,10,1],0);
assert.throws(()=>exposed([0,80,0],40),/two dark samples/);
const cut=monitor();
cut([0,10],0);
cut([0,0],40);
assert.throws(()=>cut([0,80],80),/two off samples/);
cut([0,0],80);
assert.equal(cut([0,80],120),1);
assert.throws(()=>cut([0,200],160),/cycling/);
console.log('Final wheel output checked for exposed changes and premature dimmer openings');

// Offbeat low-frequency hits can cancel the beat harmonic of brighter hits.
// Compare against a known grid, then move the labels to the offbeats to
// demonstrate that strong high-band evidence alone does not establish phase.
const compareTempo=require('./compare-tempo');
const split=new Int16Array(11025*32);
for(let i=0;i<split.length;i+=3675)for(let j=0;j<500;j++){
  split[i+j]=20000*(j%2?1:-1)*Math.exp(-j/100);
  split[i+1838+j]=20000*Math.sin(.05*j)*Math.exp(-j/200);
}
const beats=Array.from({length:90},(_,i)=>(i+1)/3);
const [full,high]=compareTempo(split,{beats,downbeats:beats.filter((_,i)=>i%4===3)});
assert.equal(full.heldPercent,100);
assert.equal(high.heldPercent,0);
assert(high.beatsP95Ms<10&&high.downbeatsP95Ms<10);
assert(full.beatsP95Ms>100);
assert(compareTempo(split,{beats:beats.map(t=>t+1/6)})[1].beatsMedianMs>150);
assert(compareTempo(new Int16Array(11025*9)).every(row=>row.heldPercent===100));
assert.throws(()=>compareTempo(split,{duration:90,beats}),/duration/);
console.log('Independent high-band comparison, offbeat ambiguity and silence passed');

// Labels must not influence the live grid. A different future suffix
// cannot change any crossing already visible on the lighting desk.
const liveGrid=compareTempo.streamingGrid(split);
const changed=split.slice();
changed.fill(0,11025*16);
const otherGrid=compareTempo.streamingGrid(changed);
for(const kind of ['beats','downbeats']){
  const before=grid=>grid[kind].filter(t=>t<=16);
  assert.deepEqual(before(liveGrid),before(otherGrid));
  assert(liveGrid[kind].every(t=>Math.abs(t*30-Math.round(t*30))<1e-8));
}
assert.deepEqual(liveGrid.downbeats,liveGrid.beats.filter((_,i)=>i%4===0));
const smallGrid=compareTempo.streamingGrid(split,false,256);
const changedSmall=compareTempo.streamingGrid(changed,false,256);
assert.throws(()=>compareTempo.streamingGrid(split,false,0),RangeError);
assert.deepEqual(compareTempo.crossingChanges([0,1,2,3],[0,.9,2.1]),
  {earlier:1,same:1,later:1,unpaired:1});
for(const kind of ['beats','downbeats']){
  const prefix=grid=>grid[kind].filter(t=>t<=16);
  assert.deepEqual(prefix(smallGrid),prefix(changedSmall));
  assert(smallGrid[kind].every((t,i)=>t<=liveGrid[kind][i]));
}
let changes;
const fastReport=compareTempo(split,{beats:smallGrid.beats.slice(1,30)},null,rows=>{changes=rows});
assert.equal(fastReport[4].beatsP95Ms,0);
assert(changes[0].earlier>0);
assert.equal(changes[0].later,0);
assert.equal(changes[0].earlier+changes[0].same,liveGrid.beats.length);
const marked=compareTempo(split,{beats:liveGrid.beats.slice(1,30).map(t=>t-.02),
  downbeats:liveGrid.downbeats.slice(1,10).map(t=>t+.03)})[2];
assert.equal(marked.beatsSignedMs,20);
assert.equal(marked.beatsP95Ms,20);
assert.equal(marked.downbeatsSignedMs,-30);
assert.equal(marked.downbeatsMedianMs,30);
console.log('Streaming comparison respects packet causality, render boundaries and signed marker errors');

// Compare the two streaming clocks after warm-up on conflicting rhythms.
// Changing the independent labels reverses the apparent advantage.
const settled=beats.filter(t=>t>=10);
const [,,normalLive,trebleLive]=compareTempo(split,{beats:settled});
const offbeatLive=compareTempo(split,{beats:settled.map(t=>t+1/6)})[3];
assert(trebleLive.heldPercent<normalLive.heldPercent);
assert(trebleLive.beatsP95Ms<=34&&normalLive.beatsP95Ms>100);
assert.equal(offbeatLive.heldPercent,trebleLive.heldPercent);
assert(offbeatLive.beatsMedianMs>100);
const trebleGrid=compareTempo.streamingGrid(split,true);
const trebleChanged=compareTempo.streamingGrid(changed,true);
assert.deepEqual(trebleGrid.beats.filter(t=>t<=16),trebleChanged.beats.filter(t=>t<=16));
console.log('Causal treble comparison preserves prefix timing and exposes offbeat ambiguity');

// Review suggestions omit predictions and avoid completed or quiet passages.
const reviewGrid=Array.from({length:900},(_,i)=>i/3);
const shiftedGrid=reviewGrid.map(t=>t+.13);
const active=Array.from({length:3000},()=>[50,0]);
const suggest=(high,levels,marks)=>compareTempo.reviewWindows(reviewGrid,high,levels,marks);
assert.deepEqual(suggest(reviewGrid,active),[]);
assert.deepEqual(suggest(shiftedGrid,active.map(()=>[0,0])),[]);
const picks=suggest(shiftedGrid,active,{dropReview:[[0,24]],timingReview:[[39,55]]});
assert.equal(picks.length,3);
const starts=picks.map(row=>{
  assert.deepEqual(Object.keys(row),['start','end']);
  const [m,s]=row.start.split(':').map(Number);
  return 60*m+s;
});
assert(starts[0]>=56&&starts.every((t,i)=>!i||t-starts[i-1]>=60));
assert.deepEqual(suggest(shiftedGrid,active,{duration:23.9}),[]);
assert.throws(()=>suggest(shiftedGrid,active,{timingReview:[[8,2]]}),/passage/);
console.log('Blind timing review suggestions exclude completed, quiet and agreeing passages');
