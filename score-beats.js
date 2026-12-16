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

function run(){
  const file='.local-mix/markers.json';
  if(!fs.existsSync(file))throw Error('Create .local-mix/markers.json using the example in README.md');
  let marks;
  try{marks=JSON.parse(fs.readFileSync(file,'utf8'))}
  catch{throw Error('Check that markers.json is readable and contains valid JSON')}
  if(!marks||(!marks.beats&&!marks.downbeats))throw Error('Supply beats or downbeats');
  const data=require('./check-mix').readMix();
  const beats=marks.beats&&score(data,marks.beats);
  const bars=marks.downbeats&&score(data,marks.downbeats,4);
  if(beats)console.log('Beat alignment',beats);
  if(bars)console.log('Downbeat alignment',bars);
}
if(require.main===module){
  try{run()}catch(error){
    console.error(error.message);
    process.exitCode=1;
  }
}
module.exports=score;
