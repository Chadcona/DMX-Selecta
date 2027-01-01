'use strict';
// All input, lighting and exposure clocks share a simulated time origin.
const TimingLab=(()=>{
  const engine=typeof module==='undefined'?Lab:require('./engine');
  const clockFor=typeof module==='undefined'?createStreamClock:require('./stream-analysis');
  const tick=1000/30;
  function median(values){
    if(!values.length)return null;
    const a=values.slice().sort((x,y)=>x-y),i=Math.floor(a.length/2);
    return (a[i]+a[a.length-1-i])/2;
  }
  // Windows are shorter than half the closest possible pulse spacing.
  // A missing exposure must never shift every subsequent match by one.
  function score(starts,observations,tolerance=250){
    const unused=new Set(observations.keys()),errors=[];
    for(const start of starts){
      let best=null;
      for(const i of unused){
        const error=observations[i]-start;
        if(Math.abs(error)<=tolerance&&(best===null||Math.abs(error)<Math.abs(observations[best]-start)))best=i;
      }
      if(best===null)continue;
      unused.delete(best);
      errors.push(observations[best]-start);
    }
    const mid=median(errors),abs=errors.map(Math.abs).sort((a,b)=>a-b);
    return {matched:errors.length,missed:starts.length-errors.length,extra:unused.size,
      lag:mid,jitter:median(errors.map(v=>Math.abs(v-mid))),p95:abs[Math.ceil(abs.length*.95)-1]??null};
  }
  // A forecast consumes exactly one future pulse. Never free-run on silence.
  // These times come from the detector and the calibration, not the test score.
  function predictor(bias,lead){
    const history=[];
    let due=null,forecast=null;
    return (now,detected)=>{
      // A skipped render can miss the nearest 30 Hz output slot. Drop
      // the stale forecast and let the next actual onset trigger normally.
      if(due!==null&&now>due+tick/2+1e-7){
        forecast=due=null;
        history.length=0;
      }
      if(detected!==null){
        const onset=detected-bias;
        const confirmed=due===null&&forecast!==null&&Math.abs(onset-forecast)<=45;
        if(forecast!==null&&!confirmed){
          // The last observed kick can anchor the new tempo. Keep only that
          // real onset, and discard it too after a gap or a double trigger.
          const anchor=history.at(-1),interval=onset-anchor;
          history.length=0;
          if(interval>=550&&interval<=900)history.push(anchor);
        }
        history.push(onset);
        if(history.length>5)history.shift();
        forecast=due=null;
        if(history.length===5){
          const period=(onset-history[0])/4;
          if(period>=550&&period<=900&&history.every((v,i)=>Math.abs(v-history[0]-i*period)<=15)){
            forecast=onset+period;
            due=forecast-lead;
          }
        }
        return !confirmed;
      }
      if(due!==null&&now>=due-tick/2){
        due=null;
        return true;
      }
      return false;
    };
  }
  function run({inputMs=15,cameraMs=50,fps=60,gap=false,slowdown=false,speedup=false,packetRate=48000,packetFrames=512}={}){
    if([gap,slowdown,speedup].filter(Boolean).length>1)throw RangeError('Choose one rhythm change');
    // Zero selects the idealised comparison with no packet wait.
    if(![0,44100,48000].includes(packetRate))throw RangeError('Invalid packet rate');
    if(![128,256,512].includes(packetFrames))throw RangeError('Invalid packet size');
    const rate=packetRate||48000;
    if(![30,60,120].includes(fps)||![inputMs,cameraMs].every(n=>Number.isFinite(n)&&n>=0&&n<=100))
      throw RangeError('Invalid timing model');
    const rig=engine.createRig(42,'array',{rows:1,cols:3,type:'W',shape:'Grid'});
    const scan=engine.detect((dmx,t)=>rig.camera(dmx,6,t));
    let step;
    do step=scan.next();while(!step.done);
    const plan=engine.chasePlan(step.value.found,'All on');
    const fixtures=plan.cues.map(c=>c.f);
    if(fixtures.length!==3)throw Error('Incomplete simulated patch');
    const delays=[10,40,85];
    function pass(starts,calibration){
      const clock=clockFor(rate),duration=starts.at(-1)+550;
      const pcm=new Int16Array(Math.ceil(duration*rate/1000));
      for(const t of starts){
        const first=Math.round(t*rate/1000);
        for(let i=0;i<rate/10;i++)
          pcm[first+i]=20000*Math.sin(2*Math.PI*70*i/rate)*Math.exp(-35*i/rate);
      }
      const lamps=fixtures.map((f,i)=>({ch:f.channels[0],lit:false,until:0,queue:[],seen:[],sent:[],forecasts:[],
        predict:calibration&&predictor(calibration.bias,calibration.leads[i])}));
      const output=engine.slots(),detected=[];
      let cursor=0,count=0;
      for(let n=0;n*1000/fps<duration;n++){
        const now=n*1000/fps;
        if(n%(fps/30)===0){
          // Only complete worklet packets can reach a lighting render.
          const available=Math.max(0,Math.floor((now-inputMs)*rate/1000+1e-7));
          const end=packetRate?available-available%packetFrames:available;
          while(cursor<end){
            const next=packetRate?cursor+packetFrames:end;
            clock.push(pcm.slice(cursor,next));
            cursor=next;
          }
          const frame=clock.read(),hit=frame.hits[0];
          const onset=hit.count!==count?(frame.time-hit.age)*1000:null;
          count=hit.count;
          if(onset!==null)detected.push(onset);
          for(const lamp of lamps){
            if(lamp.predict?lamp.predict(now,onset):onset!==null){
              if(onset===null)lamp.forecasts.push({now,last:detected.at(-1)});
              lamp.sent.push(now);
              lamp.until=now+100;
            }
          }
          const dmx=engine.render(fixtures,0,'All on',{plan,layer:f=>Number(now<lamps[fixtures.indexOf(f)].until)});
          lamps.forEach((lamp,i)=>lamp.queue.push({at:now+delays[i],value:dmx[lamp.ch]}));
        }
        for(const {ch,queue} of lamps)
          while(queue.length&&queue[0].at<=now)output[ch]=queue.shift().value;
        const levels=engine.cameraSample(plan,rig.camera(output,6,now),0).levels;
        lamps.forEach((lamp,i)=>{
          if(!lamp.lit&&levels[i]>50){lamp.seen.push(now);lamp.lit=true}
          else if(levels[i]<25)lamp.lit=false;
        });
      }
      return {lamps,detected};
    }
    const probes=[507,1160,2043,2634,3419,4094,4867,5476,6336,6971,7705,8533];
    const training=pass(probes);
    function measured(a,b){
      const result=score(a,b);
      if(result.missed||result.extra)throw Error('Unreliable calibration. No correction applied.');
      return result.lag;
    }
    const bias=measured(probes,training.detected);
    const leads=training.lamps.map(lamp=>measured(lamp.sent,lamp.seen));
    // Only the synthetic source knows the change. The predictor must
    // discover the new interval from arriving attacks after kick ten.
    const starts=Array.from({length:18},(_,i)=>{
      const changed=slowdown||speedup?Math.max(0,i-9):0;
      return Math.round(579+(i-changed)*120000/173+changed*120000/(speedup?210:140));
    }).filter((_,i)=>!gap||i!==10);
    const before=pass(starts),after=pass(starts,{bias,leads});
    // Keep the first five hits in the score, including prediction warm-up.
    return fixtures.map((_,i)=>{
      const raw=before.lamps[i].seen;
      // Score recovery after the pass. The first changed kick is index 10.
      const commands=after.lamps[i].forecasts;
      const resumed=slowdown||speedup?commands.find(c=>c.last>=starts[10])?.now:undefined;
      const resumeMs=resumed===undefined?null:Math.round(resumed-starts[10]);
      return {delay:delays[i],forecasts:commands.length,resumeMs,lead:leads[i],arrival:score(starts,raw).lag+cameraMs,
        before:score(starts,raw),after:score(starts,after.lamps[i].seen)};
    });
  }
  function packetComparison(previous,options,data){
    if(!previous||!options.packetRate||previous.options.packetFrames===options.packetFrames)return '';
    if(['packetRate','inputMs','cameraMs','fps','gap','slowdown','speedup'].some(k=>options[k]!==previous.options[k]))return '';
    const changes=data.map(({delay,before},i)=>{
      const prior=previous.data[i];
      if(prior?.delay!==delay||!Number.isFinite(before.lag)||!Number.isFinite(prior.before.lag))return null;
      const delta=Number((before.lag-prior.before.lag).toFixed(1));
      return delta===0?'unchanged':Math.abs(delta)+' ms '+(delta<0?'earlier':'later');
    });
    if(!changes.length||changes.includes(null))return '';
    const effect=new Set(changes).size===1?changes[0]+' across all lamps':
      changes.map((change,i)=>data[i].delay+' ms lamp '+change).join(' · ');
    return 'Compared with the previous '+previous.options.packetFrames+'-frame run, median reactive timing was '+effect+'.';
  }
  return {run,score,predictor,packetComparison};
})();
if(typeof module!=='undefined')module.exports=TimingLab;
