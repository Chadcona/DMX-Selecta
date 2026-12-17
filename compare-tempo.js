'use strict';
// Private offline experiment. Never replace the rehearsal or its embedded grid.
const fs=require('node:fs');
const {analyse,samples}=require('./mix-analysis');
const score=require('./score-beats');
const makeClock=require('./stream-analysis');

// Build the visible grid before reading any labels. Match check:stream's
// 44.1 kHz packet cadence on the private 11,025 Hz mono recording.
function streamingGrid(pcm,highBandOnly=false){
  const rate=11025,clock=makeClock(rate,1,{highBandOnly}),frames=Math.ceil(pcm.length*30/rate);
  const beats=[],downbeats=[];
  let held=0,cursor=0,next=0;
  for(let i=0;i<frames;i++){
    const time=i/30;
    while(cursor+128<=Math.floor(time*rate+1e-7)){
      clock.push(pcm.slice(cursor,cursor+128));
      cursor+=128;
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

function compare(pcm,markers={}){
  const full=analyse(pcm),high=analyse(pcm,{highBandOnly:true});
  const marks=score.reviewForMix(full,markers);
  const report=[];
  const passes=[
    ['All bands',full,false],['High band',high,false],
    ['Streaming · 30 Hz',streamingGrid(pcm),true],
    ['Streaming high · 30 Hz',streamingGrid(pcm,true),true]
  ];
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
  return report;
}
if(require.main===module){
  try{
    const path='.local-mix/markers.json';
    const markers=fs.existsSync(path)?JSON.parse(fs.readFileSync(path,'utf8')):{};
    if(!markers||typeof markers!=='object'||Array.isArray(markers))throw Error('Invalid marker file');
    const pcm=samples(fs.readFileSync('.local-mix/test.wav'));
    console.table(compare(pcm,markers));
    console.log('Lower held time alone cannot establish beat accuracy. Playback unchanged.');
    if(!markers.beats&&!markers.downbeats)console.log('Add independent beat or downbeat marks for timing scores.');
  }catch(error){
    console.error(error instanceof SyntaxError?'Invalid marker JSON':error.path?'Cannot read local WAV or markers':error.message);
    process.exitCode=1;
  }
}
module.exports=Object.assign(compare,{streamingGrid});
