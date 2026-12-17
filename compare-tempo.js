'use strict';
// Private offline experiment. Never replace the rehearsal or its embedded grid.
const fs=require('node:fs');
const {analyse,samples}=require('./mix-analysis');
const score=require('./score-beats');

function compare(pcm,markers={}){
  const full=analyse(pcm),high=analyse(pcm,{highBandOnly:true});
  const marks=score.reviewForMix(full,markers);
  const report=[];
  for(const [source,data] of [['All bands',full],['High band',high]]){
    let held=0;
    for(const [i,cue] of data.cues.entries()){
      if(cue.held)held+=Math.min(80,data.levels.length-80*i);
    }
    const row={source,heldPercent:Math.round(held*10000/data.levels.length)/100};
    for(const [kind,spacing] of [['beats',1],['downbeats',4]]){
      if(marks[kind]===undefined)continue;
      const result=score(data,marks[kind],spacing);
      row[kind]=result.count;
      row[kind+'MedianMs']=result.medianMs;
      row[kind+'P95Ms']=result.p95Ms;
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
module.exports=compare;
