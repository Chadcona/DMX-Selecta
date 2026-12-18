'use strict';
// Private offline experiment. Never replace the rehearsal or its embedded grid.
const fs=require('node:fs');
const {analyse,samples}=require('./mix-analysis');
const score=require('./score-beats');
const makeClock=require('./stream-analysis');

// Build the visible grid before reading any labels. Match check:stream's
// 44.1 kHz packet cadence on the private 11,025 Hz mono recording.
function streamingGrid(pcm,highBandOnly=false,deskFrames=512){
  if(![256,512].includes(deskFrames))throw RangeError('Unsupported packet size');
  const block=deskFrames/4;
  const rate=11025,clock=makeClock(rate,1,{highBandOnly}),frames=Math.ceil(pcm.length*30/rate);
  const beats=[],downbeats=[];
  let held=0,cursor=0,next=0;
  for(let i=0;i<frames;i++){
    const time=i/30;
    while(cursor+block<=Math.floor(time*rate+1e-7)){
      clock.push(pcm.slice(cursor,cursor+block));
      cursor+=block;
    }
    const frame=clock.read();
    if(frame.held)held++;
    // The desk cannot display a crossing until the first render after it.
    if(frame.beat>=next){
      beats.push(time);
      if(next%4===0)downbeats.push(time);
      next++;
    }
  }
  return {beats,downbeats,heldPercent:Math.round(held*10000/frames)/100};
}
function visibleScore(grid,marks){
  let i=0;
  const events=marks.map(time=>{
    while(i+1<grid.length&&Math.abs(grid[i+1]-time)<Math.abs(grid[i]-time))i++;
    return {offset:1000*(grid[i]-time)};
  });
  return score.alignment(events);
}

function offlineHeld(data){
  let held=0;
  for(const [i,cue] of data.cues.entries()){
    if(cue.held)held+=Math.min(80,data.levels.length-80*i);
  }
  return Math.round(held*10000/data.levels.length)/100;
}

// Offline selection only. Keep the listening page free of grid predictions.
// Rank sustained disagreement, excluding silence and completed passages.
function reviewWindows(full,high,levels,markers={}){
  const excluded=[];
  for(const ranges of [markers.dropReview,markers.timingReview]){
    if(ranges===undefined)continue;
    if(!Array.isArray(ranges))throw Error('Invalid review passages');
    for(const pair of ranges){
      if(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isFinite)||pair[0]<0||pair[1]<=pair[0])
        throw Error('Invalid review passage');
      excluded.push(pair);
    }
  }
  const windows=[];
  let a=0,b=0;
  const limit=Math.min(levels.length/10,markers.duration??Infinity);
  for(let start=8;start+16<=limit;start+=16){
    const end=start+16;
    if(excluded.some(([lo,hi])=>lo<end&&hi>start))continue;
    if(levels.slice(start*10,end*10).filter(([level])=>level>0).length<120)continue;
    const errors=[];
    while(a<full.length&&full[a]<start)a++;
    while(a<full.length&&full[a]<end){
      const mark=full[a++];
      while(b+1<high.length&&Math.abs(high[b+1]-mark)<Math.abs(high[b]-mark))b++;
      errors.push(Math.abs(high[b]-mark));
    }
    errors.sort((x,y)=>x-y);
    const gap=errors[Math.floor(errors.length/2)];
    if(gap>=.08)windows.push({start,end,gap});
  }
  const picks=[];
  for(const candidate of windows.sort((x,y)=>y.gap-x.gap)){
    if(picks.every(p=>Math.abs(p.start-candidate.start)>=60))picks.push(candidate);
    if(picks.length===3)break;
  }
  return picks.sort((x,y)=>x.start-y.start).map(({start,end})=>({
    start:score.timestamp(start),end:score.timestamp(end)
  }));
}

// Same clock, same audio, same beat index. Count only crossings that
// both packet sizes delivered before the last render.
function crossingChanges(normal,small){
  const shared=Math.min(normal.length,small.length);
  let earlier=0,later=0;
  for(let i=0;i<shared;i++){
    if(small[i]<normal[i])earlier++;
    if(small[i]>normal[i])later++;
  }
  return {earlier,same:shared-earlier-later,later,unpaired:Math.abs(normal.length-small.length)};
}
function compare(pcm,markers={},review,packets){
  const full=analyse(pcm),high=analyse(pcm,{highBandOnly:true});
  const marks=score.reviewForMix(full,markers);
  const report=[];
  const passes=[
    ['All bands',full,false],['High band',high,false],
    ['Streaming · 30 Hz',streamingGrid(pcm),true],
    ['Streaming high · 30 Hz',streamingGrid(pcm,true),true]
  ];
  if(packets){
    const small=streamingGrid(pcm,false,256);
    passes.push(['Streaming · 256 frames',small,true]);
    packets(['beats','downbeats'].map(kind=>({kind,...crossingChanges(passes[2][1][kind],small[kind])})));
  }
  for(const [source,data,streaming] of passes){
    const row={source,heldPercent:streaming?data.heldPercent:offlineHeld(data)};
    for(const [kind,spacing] of [['beats',1],['downbeats',4]]){
      if(marks[kind]===undefined)continue;
      // The offline reports validate the common marker set first.
      const result=streaming?visibleScore(data[kind],marks[kind]):score.beatReport(data,marks[kind],spacing);
      const summary=result.summary??result;
      row[kind]=summary.count;
      row[kind+'MedianMs']=summary.medianMs;
      row[kind+'P95Ms']=summary.p95Ms;
      row[kind+'SignedMs']=result.signedMedianMs;
    }
    report.push(row);
  }
  if(review)review(reviewWindows(passes[2][1].beats,passes[3][1].beats,full.levels,marks));
  return report;
}
if(require.main===module){
  try{
    const path='.local-mix/markers.json';
    const markers=fs.existsSync(path)?JSON.parse(fs.readFileSync(path,'utf8')):{};
    if(!markers||typeof markers!=='object'||Array.isArray(markers))throw Error('Invalid marker file');
    const pcm=samples(fs.readFileSync('.local-mix/test.wav'));
    let windows;
    const review=process.argv.includes('--review')?rows=>{windows=rows}:undefined;
    let changes;
    const packets=process.argv.includes('--compare-packets')?rows=>{changes=rows}:undefined;
    console.table(compare(pcm,markers,review,packets));
    if(changes){
      console.log('256 versus 512 frames at 44.1 kHz. Earlier crossings can still be off beat.');
      console.table(changes);
    }
    if(windows?.length){
      console.log('Optional listening checks in listen.html. Use Jump to and Skip drop scoring.');
      console.table(windows);
      console.log('Selected for clock disagreement. These passages cannot establish overall accuracy.');
    }else if(windows)console.log('No remaining active passages with sustained disagreement.');
    console.log('Lower held time alone cannot establish beat accuracy. Playback unchanged.');
    if(!markers.beats&&!markers.downbeats)console.log('Add independent beat or downbeat marks for timing scores.');
  }catch(error){
    console.error(error instanceof SyntaxError?'Invalid marker JSON':error.path?'Cannot read local WAV or markers':error.message);
    process.exitCode=1;
  }
}
module.exports=Object.assign(compare,{streamingGrid,reviewWindows,crossingChanges});
