'use strict';
const fs=require('node:fs');
const frame=require('./mix-clock');

// Match by elapsed time, including when the tempo changes between anchors.
// A nearest-grid score measures alignment, not missed or duplicated beats.
function score(data,marks,spacing=1){
  const duration=data.levels.length/10;
  if(!Array.isArray(marks)||!marks.length||marks.some((t,i)=>
    !Number.isFinite(t)||t<0||t>=duration||(i>0&&t<=marks[i-1])))
    throw Error('Supply increasing marker times in seconds within the recording');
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

if(require.main===module){
  const marks=JSON.parse(fs.readFileSync('.local-mix/markers.json','utf8'));
  const data=require('./check-mix').readMix();
  if(!marks.beats&&!marks.downbeats)throw Error('Supply beats or downbeats');
  if(marks.beats)console.log('Beat alignment',score(data,marks.beats));
  if(marks.downbeats)console.log('Downbeat alignment',score(data,marks.downbeats,4));
}
module.exports=score;
