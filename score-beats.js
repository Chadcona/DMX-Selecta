'use strict';
const fs=require('node:fs');
const frame=require('./mix-clock');

// Match by elapsed time, including when the tempo changes between anchors.
// A nearest-grid score measures alignment, not missed or duplicated beats.
function validate(data,marks){
  const duration=data.levels.length/10;
  if(!Array.isArray(marks)||!marks.length||marks.some((t,i)=>
    !Number.isFinite(t)||t<0||t>=duration||(i>0&&t<=marks[i-1])))
    throw Error('Supply increasing marker times in seconds within the recording');
  return duration;
}
function score(data,marks,spacing=1){
  const duration=validate(data,marks);
  const errors=marks.map(t=>{
    const left=Math.floor(frame(data,t).beat/spacing)*spacing;
    const candidates=[left,left+spacing].map(b=>frame.timeAtBeat(data,b))
      .filter(time=>time>=0&&time<duration);
    if(!candidates.length)throw Error('No matching grid position in recording');
    return 1000*Math.min(...candidates.map(time=>Math.abs(time-t)));
  }).sort((a,b)=>a-b);
  const n=errors.length;
  const median=(errors[Math.floor((n-1)/2)]+errors[Math.floor(n/2)])/2;
  return {count:n,medianMs:Math.round(median),p95Ms:Math.round(errors[Math.ceil(n*.95)-1])};
}

// Peak entries are separated by at least two 16-beat sections. Their
// one-beat matching windows cannot overlap. Ignore a mix already at Peak.
function scoreDrops(data,marks){
  const duration=validate(data,marks);
  const beats=marks.map(t=>frame(data,t).beat);
  const result={matched:0,early:0,late:0,onTime:0,missed:marks.length,extra:0};
  let cursor=0;
  for(let t=0;t<duration;){
    const {next}=frame(data,t);
    if(!next)break;
    t=next.time+.001;
    if(next.scene!=='Peak')continue;
    while(cursor<beats.length&&beats[cursor]<next.beat-1-1e-8)cursor++;
    let best=-1;
    while(cursor<beats.length&&beats[cursor]<=next.beat+1+1e-8){
      if(best<0||Math.abs(marks[cursor]-next.time)<Math.abs(marks[best]-next.time))best=cursor;
      cursor++;
    }
    if(best<0){result.extra++;continue}
    result.matched++;
    result.missed--;
    const ms=Math.round(1000*(next.time-marks[best]));
    if(ms<0)result.early++;
    else if(ms>0)result.late++;
    else result.onTime++;
  }
  return result;
}

function run(){
  const file='.local-mix/markers.json';
  if(!fs.existsSync(file))throw Error('Create .local-mix/markers.json using the example in README.md');
  let marks;
  try{marks=JSON.parse(fs.readFileSync(file,'utf8'))}
  catch{throw Error('Check that markers.json is readable and contains valid JSON')}
  if(!marks||(!marks.beats&&!marks.downbeats&&!marks.drops))throw Error('Supply beats, downbeats or drops');
  const data=require('./check-mix').readMix();
  const beats=marks.beats&&score(data,marks.beats);
  const bars=marks.downbeats&&score(data,marks.downbeats,4);
  const drops=marks.drops&&scoreDrops(data,marks.drops);
  if(drops)console.log('Peak entries against marked drops',drops);
  if(beats)console.log('Beat alignment',beats);
  if(bars)console.log('Downbeat alignment',bars);
}
if(require.main===module){
  try{run()}catch(error){
    console.error(error.message);
    process.exitCode=1;
  }
}
module.exports=Object.assign(score,{scoreDrops});
