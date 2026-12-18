'use strict';
// Push mono or interleaved stereo PCM16 in arrival order. No transport clock, recording duration
// or precomputed cues enter the analyser. All timing comes from sample count.
const createStreamClock=(()=>{
  const estimate=typeof module!=='undefined'?require('./tempo-grid'):grid;
  return function createStreamClock(rate=11025,channels=1,{highBandOnly=false,gateDb,timing,minBpm=165}={}){
    if(channels!==1&&channels!==2)throw RangeError('Expected one or two channels');
    if(!Number.isInteger(rate)||rate<8000||rate>192000)throw RangeError('Invalid sample rate');
    function validateRange(value){
      if(value!==115&&value!==165)throw RangeError('Unsupported tempo range');
    }
    validateRange(minBpm);
    const drums=(typeof module!=='undefined'?require('./reactive'):Reactive).detector(rate,channels,gateDb,timing);
    const lowAlpha=1-.905**(11025/rate),midAlpha=1-.27**(11025/rate);
    let count=0,hop=0,end=Math.round(rate/100);
    // Buffer only the current 10 ms hop. Seed the DC estimate from the
    // first complete hop so a biased input cannot look like a kick at
    // connect time. The 2 Hz high-pass state then persists across packets.
    const block=new Float64Array(Math.ceil(rate/100)*channels);
    const bias=[0,0],alpha=1-Math.exp(-2*Math.PI*2/rate);
    let used=0;
    const low=[0,0],mid=[0,0];
    let l=0,m=0,h=0,previous=[0,0,0],quiet=0;
    const flux=[],levels=[];
    // Short analysis windows can turn a pure tone into periodic energy
    // ripples. Compare the last 1.5 s in longer 100 ms slices, including
    // spectral changes so even a level-matched drum pattern can qualify.
    const slices=Array.from({length:15},()=>[0,0,0]);
    function steadyTone(){
      const mean=[0,0,0];
      for(const slice of slices)for(let i=0;i<3;i++)mean[i]+=slice[i]/slices.length;
      const tolerance=.05*(mean[0]+mean[1]+mean[2]);
      return slices.every(slice=>Math.abs(slice[0]-mean[0])+Math.abs(slice[1]-mean[1])+
        Math.abs(slice[2]-mean[2])<=tolerance);
    }
    // Raw input peaks, independent of the adaptive light gain. Keep one
    // 10 ms peak per channel for the most recent quarter second.
    const peaks=Array.from({length:channels},()=>new Uint16Array(25));
    const highest=[0,0],atRail=[false,false],lastFull=[-Infinity,-Infinity];
    // Count consecutive quarter seconds with a clear signal on just one
    // side. Ignore brief pans and breaks. Never change gain or routing.
    // Half the peak-to-peak range ignores constant channel offsets.
    // The separate raw meters still report the actual PCM rails.
    const floor=[32767,32767],ceiling=[-32768,-32768];
    let oneSided=0;
    function checkBalance(){
      if(channels!==2)return;
      const left=(ceiling[0]-floor[0])/2,right=(ceiling[1]-floor[1])/2;
      if((oneSided>0&&right>32)||(oneSided<0&&left>32))oneSided=0;
      if((hop+1)%25)return;
      floor.fill(32767);ceiling.fill(-32768);
      if(left>=328&&right<=32)oneSided=Math.min(8,Math.max(0,oneSided)+1);
      else if(right>=328&&left<=32)oneSided=Math.max(-8,Math.min(0,oneSided)-1);
      else oneSided=0;
    }
    function inputLevels(){
      return peaks.map((window,c)=>{
        const value=Math.max(...window);
        return {db:value?(Math.round(20*Math.log10(value/32768))||0):null,
          full:hop-lastFull[c]<100};
      });
    }
    let bpm=minBpm===115?125:174,beat=0,slew=0,held=true,confidence=0,candidate=null;
    let peak=.01,gain=0,energy=0,slot=3,lastSection=-1;
    let lastTracked=0,phaseError=0,manual=false,tempoLocked=false;
    // Keep the automatic estimate separate from the rate driving the
    // chase. A manual override can span several different input tempos.
    let detectedBpm=null,detectedBeat=0,detectedHop=0;
    function setTempoRange(value){
      validateRange(value);
      if(minBpm===value)return;
      minBpm=value;
      // Collect fresh evidence in the new range. Keep the chase running
      // and leave any explicit tap or lock in charge of the beat.
      flux.length=0;
      candidate=detectedBpm=null;
      held=true;
      confidence=lastTracked=0;
      if(!manual){
        phaseError=slew=0;
        if(!hop)bpm=minBpm===115?125:174;
      }
    }
    function followEstimate(){
      bpm=detectedBpm;
      // The operator can release between estimates. Advance the last
      // measured phase by elapsed audio only, preserving the chase index.
      const target=detectedBeat+(hop-detectedHop)*bpm/6000;
      phaseError=target-beat-Math.round(target-beat);
      slew=Math.max(-.1,Math.min(.1,phaseError))/100;
    }
    function lockTempo(){
      // Preserve the current fractional beat. A lock click can arrive
      // anywhere in the bar and must never be interpreted as an onset.
      if(manual||held||Math.abs(phaseError)>.1)return false;
      manual=tempoLocked=true;
      phaseError=slew=0;
      return true;
    }
    function tapRate(value){
      if(value===null){
        if(!manual)return;
        manual=tempoLocked=false;
        if(!held){
          followEstimate();
          lastTracked=hop;
        }else{
          lastTracked=0;
          phaseError=slew=confidence=0;
        }
        return;
      }
      if(!Number.isFinite(value)||value<60||value>200)throw RangeError('Invalid tap tempo');
      manual=true;tempoLocked=false;
      bpm=value;
      phaseError=Math.round(beat)-beat;
      slew=0;
    }
    const scenes=['Roll','Rise','Peak','Break'];
    function tick(){
      for(let c=0;c<channels;c++){
        peaks[c][hop%25]=highest[c];
        if(atRail[c])lastFull[c]=hop+1;
        atRail[c]=false;
      }
      checkBalance();
      highest[0]=highest[1]=0;
      const slice=slices[Math.floor(hop/10)%slices.length];
      if(hop%10===0)slice.fill(0);
      slice[0]+=l;slice[1]+=m;slice[2]+=h;
      hop++;
      // Approach the tapped beat without skipping or repeating a step.
      if(manual)slew=Math.max(-.001,Math.min(.001,phaseError));
      beat+=bpm/6000+slew;
      phaseError-=slew;
      const bands=[l,m,h].map(v=>Math.log1p(100*v*11025/rate/channels));
      // The comparison tool can isolate treble onsets for tempo only.
      const attack=highBandOnly?Math.max(0,bands[2]-previous[2]):bands.reduce((sum,v,i)=>sum+Math.max(0,v-previous[i]),0);
      previous=bands;
      const power=Math.sqrt((l+m+h)*100/rate/channels);
      l=m=h=0;
      quiet=power<.001?quiet+1:0;
      drums.tick(hop/100,quiet>=50);
      if(quiet===50){
        levels.length=0;gain=energy=0;
        slot=3;lastSection=-1;peak=.01;
      }
      // Keep two beats at the slowest selected tempo plus two 10 ms
      // hops for onset jitter. The light and drum gates stay at 500 ms.
      const forgetAfter=Math.ceil(12000/minBpm)+2;
      if(quiet>=forgetAfter){
        if(quiet===forgetAfter){
          flux.length=0;candidate=null;
          held=true;confidence=0;if(!manual)slew=0;
        }
        return;
      }
      flux.push(quiet>=50?0:attack);
      if(flux.length>800)flux.shift();
      if(hop%100===0){
        // The eight-second grid can still look confident several seconds
        // into a sustained note. Drop stale evidence after a quiet attack
        // window, without silencing the wash or stopping the beat clock.
        const recent=flux.slice(-150).reduce((sum,x)=>sum+x,0);
        const expected=flux.reduce((sum,x)=>sum+x,0)*150/flux.length;
        if(flux.length>=150&&(recent<Math.max(.1,expected*.08)||steadyTone()))flux.length=0;
        let fit=estimate(flux,0,flux.length,minBpm);
        // A tempo change can leave the long grid between two real tempos.
        // Require two consistent wins from the latest four seconds before
        // dropping old attacks. A lone fill cannot force this handoff.
        const short=flux.length===800?estimate(flux,400,800,minBpm):null;
        if(short&&short.strength>=.8&&short.strength>=fit.strength+.12&&Math.abs(short.bpm-fit.bpm)>=2){
          if(candidate!==null&&Math.abs(candidate-short.bpm)<=1){
            flux.splice(0,400);
            fit=short;
            candidate=null;
          }else candidate=short.bpm;
        }else candidate=null;
        confidence=fit.strength;
        held=confidence<.08;
        detectedBpm=held?null:fit.bpm;
        if(!manual)slew=0;
        if(!held){
          detectedHop=hop;
          detectedBeat=flux.length*fit.bpm/6000-fit.offset;
          if(!manual)followEstimate();
        }
      }
      if(!held&&!manual)lastTracked=hop;
      if(quiet>=50)return;
      // Peak reference decays over about 20 seconds. Keep a short envelope
      // for brightness and compare consecutive seconds for rising energy.
      peak=Math.max(.01,power,peak*.9995);
      // During the silence debounce, release existing light but never
      // amplify sub-threshold input into a new pulse or a brightness floor.
      const level=quiet?0:Math.min(1,power/peak);
      // Ease the transition from a measured tail to a zero target.
      const release=quiet ? .025 : .035;
      gain+=(Math.sqrt(level)-gain)*(level>gain*gain ? .35 : release);
      levels.push(level);
      energy+=level;
      if(levels.length>200)energy-=levels.shift();
      // Reconsider scenes once per four estimated bars. An initial
      // decision after warm-up and the silence gate can interrupt a section.
      const section=Math.floor(beat/16);
      if(section!==lastSection&&levels.length>=100){
        lastSection=section;
        const recent=levels.slice(-100).reduce((a,b)=>a+b,0)/100;
        const rising=levels.length===200&&recent>(energy/100-recent)+.12;
        slot=recent<.14?3:rising?1:recent>=(slot===2 ? .44 : .50)?2:0;
      }
    }
    function push(pcm){
      if(!(pcm instanceof Int16Array)||pcm.length%channels)throw TypeError('Expected complete PCM16 frames');
      for(let i=0;i<pcm.length;){
        for(let c=0;c<channels;c++){
          const sample=pcm[i++];
          // PCM16 has asymmetric limits. Keep the sign until both rails are checked.
          if(sample===32767||sample===-32768)atRail[c]=true;
          highest[c]=Math.max(highest[c],Math.abs(sample));
          if(channels===2){
            floor[c]=Math.min(floor[c],sample);
            ceiling[c]=Math.max(ceiling[c],sample);
          }
          block[used++]=sample;
          if(!hop)bias[c]+=sample;
        }
        if(++count!==end)continue;
        if(!hop)for(let c=0;c<channels;c++)bias[c]/=count;
        // Keep raw meter values above. Both musical paths use the same
        // centred samples, without requantising or mutating the input.
        for(let j=0;j<used;){
          for(let c=0;c<channels;c++){
            const centred=block[j]-bias[c];
            bias[c]+=alpha*centred;
            block[j++]=centred;
            const x=centred/32768;
            low[c]+=lowAlpha*(x-low[c]);mid[c]+=midAlpha*(x-mid[c]);
            l+=low[c]*low[c];m+=(mid[c]-low[c])**2;h+=(x-mid[c])**2;
          }
        }
        drums.add(block,0,used);
        used=0;
        tick();
        end=Math.round((hop+1)*rate/100);
      }
    }
    function read(){
      // Keep the fallback clock running without presenting it as a measured tempo.
      // Tempo can be known several seconds before the beat lines up.
      // This is distance to our estimated grid, not physical latency.
      const aligning=(manual||!held)&&Math.abs(phaseError)>.1;
      const tempoState=tempoLocked?'Tempo locked':manual?(aligning?'Tap · Aligning beat':'Tap tempo'):!hop?'Waiting for audio':quiet>=50&&held?'Quiet input':
        aligning?'Aligning beat':!held?'Tracking':!lastTracked?'Finding tempo':'Tempo held';
      const heldSeconds=!manual&&held&&lastTracked?(hop-lastTracked)/100:0;
      const quietSide=oneSided===8?'Right':oneSided===-8?'Left':null;
      return {quietSide,time:hop/100,beat,bpm,detectedBpm:held?null:detectedBpm,manual,tempoLocked,held:!manual&&held,aligning,tempoState,heldSeconds,confidence,gain,slot,scene:scenes[slot],...drums.read(hop/100)};
    }
    return {push,read,inputLevels,tapRate,lockTempo,setTempoRange};
  };
})();
if(typeof module!=='undefined')module.exports=createStreamClock;
