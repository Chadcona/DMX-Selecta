'use strict';
// Silent synthetic references. Labels are used for synthesis and scoring
// only. The analyser receives complete 512-frame stereo packets.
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

function detect(pcm,rate){
  const clock=make(rate,2),events=names.map(()=>[]);
  let cursor=0;
  for(let n=0;n*rate/30<pcm.length/2;n++){
    const available=Math.floor(n*rate/30);
    while(cursor+512<=available){
      clock.push(pcm.slice(cursor*2,(cursor+512)*2));
      cursor+=512;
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
if(require.main===module){
  const rows=[];
  for(const rate of [44100,48000])for(const scenario of ['Isolated','Fill','Together','Bass only'])
    rows.push(...checkDrums(rate,scenario));
  console.table(rows);
}
module.exports={checkDrums,detect,example};
