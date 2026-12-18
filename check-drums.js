'use strict';
// Silent synthetic references. Labels are used for synthesis and scoring
// only. The analyser receives complete stereo packets.
const make=require('./stream-analysis');
const {names}=require('./reactive');
const {score}=require('./timing-lab');

function example(rate,scenario){
  const labels=names.map(()=>[]);
  const pcm=new Int16Array(rate*2*4);
  function note(startMs,hz,level,decay,lengthMs){
    const first=Math.round(startMs*rate/1000);
    for(let i=0;i<rate*lengthMs/1000;i++){
      const t=i/rate;
      const value=Math.round(level*Math.sin(2*Math.PI*hz*t)*Math.exp(-decay*t));
      const j=2*(first+i);
      pcm[j]+=value;
      pcm[j+1]-=value;
    }
  }
  function hit(index,ms){
    labels[index].push(ms);
    note(ms,[70,900,8000][index],9000,[35,55,95][index],100);
  }
  if(scenario==='Isolated'){
    for(let i=0;i<9;i++)hit(i%3,304+373*i);
  }else if(scenario==='Fill'){
    for(let i=0;i<16;i++)hit(2,203+i*90);
    for(let i=0;i<12;i++)hit(1,1897+i*130);
  }else if(scenario==='Together'){
    for(let i=0;i<8;i++)for(let j=0;j<3;j++)hit(j,307+419*i);
  }else if(scenario==='Bass only'){
    note(251,30,12000,0,3000);
  }else throw RangeError('Unknown drum scenario');
  return {pcm,labels};
}

function detect(pcm,rate,packetFrames=512){
  if(![256,512].includes(packetFrames))throw RangeError('Unsupported packet size');
  const clock=make(rate,2),events=names.map(()=>[]);
  let cursor=0;
  for(let n=0;n*rate/30<pcm.length/2;n++){
    const available=Math.floor(n*rate/30);
    while(cursor+packetFrames<=available){
      clock.push(pcm.slice(cursor*2,(cursor+packetFrames)*2));
      cursor+=packetFrames;
    }
    const frame=clock.read();
    frame.hits.forEach(({count,age},i)=>{
      // Minimum retrigger spacing exceeds one 30 Hz render interval.
      if(count===events[i].length)return;
      if(count!==events[i].length+1)throw Error('Skipped detector event');
      events[i].push({onset:(frame.time-age)*1000,visible:n*1000/30});
    });
  }
  return events;
}

function checkDrums(rate,scenario){
  if(![44100,48000].includes(rate))throw RangeError('Unsupported sample rate');
  const {pcm,labels}=example(rate,scenario);
  const events=detect(pcm,rate);
  return names.map((drum,i)=>{
    // An 80 ms window is shorter than the 90 ms spacing in the fill.
    const {matched,missed,extra,lag,p95}=score(labels[i],events[i].map(e=>e.onset),40);
    const waits=events[i].map(e=>e.visible-e.onset);
    const maxRenderWaitMs=waits.length?+Math.max(...waits).toFixed(2):null;
    return {rate,scenario,drum,matched,missed,extra,medianMs:lag,p95AbsMs:p95,maxRenderWaitMs};
  });
}
// Offset the same attacks through a full 30 Hz render interval. Compare
// each hit directly, so a faster result cannot hide a missed detection.
function comparePackets(rate,scenario){
  if(![44100,48000].includes(rate))throw RangeError('Unsupported sample rate');
  const {pcm,labels}=example(rate,scenario);
  const stats=names.map(drum=>({rate,scenario,drum,hits:0,missed:0,extra:0,earlier:0,unchanged:0,later:0,
    waits512:[],waits256:[]}));
  for(let phase=0;phase<34;phase++){
    const shift=Math.round(phase*rate/1000);
    const input=new Int16Array(pcm.length);
    input.set(pcm.subarray(0,pcm.length-2*shift),2*shift);
    const normal=detect(input,rate),short=detect(input,rate,256);
    for(const [i,events] of normal.entries()){
      const row=stats[i],remaining=new Set(labels[i]);
      if(events.length!==short[i].length)throw Error('Packet size changed the hit count');
      for(const [j,event] of events.entries()){
        const other=short[i][j];
        if(Math.abs(event.onset-other.onset)>1e-6)throw Error('Packet size changed the onset');
        const at=event.onset-1000*shift/rate;
        const label=labels[i].find(ms=>remaining.has(ms)&&Math.abs(ms-at)<=40);
        if(label===undefined){row.extra++;continue}
        remaining.delete(label);
        row.hits++;
        const start=label+1000*shift/rate;
        row.waits512.push(event.visible-start);
        row.waits256.push(other.visible-start);
        if(other.visible<event.visible)row.earlier++;
        else if(other.visible>event.visible)row.later++;
        else row.unchanged++;
      }
      row.missed+=remaining.size;
    }
  }
  function p95(list){
    if(!list.length)return null;
    return +list.sort((a,b)=>a-b)[Math.ceil(list.length*.95)-1].toFixed(2);
  }
  return stats.filter(row=>row.hits||row.missed||row.extra).map(({waits512,waits256,...row})=>
    ({...row,p95Ms512:p95(waits512),p95Ms256:p95(waits256)}));
}
if(require.main===module&&process.argv.includes('--compare-packets')){
  const rows=[];
  for(const rate of [44100,48000])for(const scenario of ['Isolated','Fill','Together'])
    rows.push(...comparePackets(rate,scenario));
  console.table(rows);
}else if(require.main===module){
  const rows=[];
  for(const rate of [44100,48000])for(const scenario of ['Isolated','Fill','Together','Bass only'])
    rows.push(...checkDrums(rate,scenario));
  console.table(rows);
}
module.exports={checkDrums,detect,example,comparePackets};
