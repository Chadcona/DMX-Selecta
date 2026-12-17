'use strict';
// Silent bench model. Known pulse times are used only to generate input
// and score the resulting observations, never to schedule the lighting.
const Lab=require('./engine'),Reactive=require('./reactive'),make=require('./stream-analysis');
const assert=require('node:assert/strict');

function checkSync({inputMs=15,fixtureMs=40,cameraMs=50}={}){
  const rig=Lab.createRig(42,'array',{rows:1,cols:1,type:'W',shape:'Grid'});
  const scan=Lab.detect((dmx,t)=>rig.camera(dmx,6,t));
  let step;
  do step=scan.next();while(!step.done);
  const {found}=step.value;
  assert.equal(found.filter(f=>f.ready).length,1);
  const layout=Reactive.layout(found),plan=Lab.chasePlan(found,'All on','Rhythmic',174,true);
  const rate=48000,clock=make(rate);
  const starts=Array.from({length:16},(_,i)=>Math.round(500+i*120000/173));
  const pcm=new Int16Array((starts.at(-1)+600)*48);
  for(const start of starts){
    for(let i=0;i<4800;i++)pcm[start*48+i]=20000*Math.sin(2*Math.PI*70*i/rate)*Math.exp(-35*i/rate);
  }
  let cursor=0,lit=false,output=Lab.slots();
  const pending=[],observed=[];
  for(let n=0;n*1000/60<pcm.length/48;n++){
    const time=n*1000/60;
    if(n%2===0){
      const end=Math.max(0,Math.floor((time-inputMs)*48));
      clock.push(pcm.slice(cursor,end));cursor=end;
      const frame=clock.read(),layer=Reactive.layer(layout,frame,'Drums',['All'],1);
      const raw=Lab.render(found,0,'All on',{plan,layer});
      pending.push({at:time+fixtureMs,dmx:Lab.applyMaster(found,raw,frame.gain*100)});
    }
    while(pending.length&&pending[0].at<=time)output=pending.shift().dmx;
    const level=Lab.cameraSample(plan,rig.camera(output,6,time),0).levels[0];
    if(!lit&&level>50){
      observed.push({capture:time,arrival:time+cameraMs});
      lit=true;
    }else if(level<25)lit=false;
  }
  assert.equal(observed.length,starts.length,'Missed or extra virtual light pulses');
  const delays=observed.map((reading,i)=>reading.capture-starts[i]).sort((a,b)=>a-b);
  const delivery=observed.map((reading,i)=>reading.arrival-starts[i]).sort((a,b)=>a-b);
  const median=list=>Math.round((list[7]+list[8])/2);
  return {pulses:observed.length,medianCaptureMs:median(delays),medianArrivalMs:median(delivery),
    minCaptureMs:Math.round(delays[0]),maxCaptureMs:Math.round(delays.at(-1))};
}
if(require.main===module){
  console.log('Synthetic audio to virtual light timing',checkSync());
  const {run}=require('./timing-lab');
  for(const gap of [false,true]){
    console.log(gap?'One omitted kick':'Steady rhythm','· camera timing in milliseconds');
    console.table(run({gap}).map(({delay,lead,before,after})=>({
      fixture:delay,lead:Math.round(lead),reactive:Math.round(before.lag),forecast:Math.round(after.lag),
      p95:Math.round(after.p95),missed:after.missed,extra:after.extra
    })));
  }
}
module.exports=checkSync;
