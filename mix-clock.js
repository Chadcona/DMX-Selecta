'use strict';
function mixPosition(data,time){
  const index=Math.min(Math.floor(time/8),data.cues.length-1);
  const cue=data.cues[index],next=data.cues[index+1];
  const span=next?next.beat-cue.beat:8*cue.bpm/60;
  return {beat:cue.beat+span*(time/8-index),bpm:cue.bpm,held:cue.held??(cue.confidence<8)};
}

// Invert the same interpolated clock used for playback. A tempo change
// between here and the next look makes a current-BPM estimate inaccurate.
function timeAtBeat(data,beat){
  let lo=0,hi=data.cues.length;
  while(lo+1<hi){
    const mid=Math.floor((lo+hi)/2);
    if(data.cues[mid].beat<=beat)lo=mid;
    else hi=mid;
  }
  const cue=data.cues[lo],next=data.cues[lo+1];
  const span=next?next.beat-cue.beat:8*cue.bpm/60;
  return 8*(lo+(beat-cue.beat)/span);
}

// The tempo estimator runs in seconds. Looks run on a separate four-bar
// grid so a tempo measurement never forces a mid-beat scene change.
const mixSections=new WeakMap();
function sectionsFor(data){
  if(mixSections.has(data))return mixSections.get(data);
  const sections=[];
  for(let i=0;i<data.levels.length;i++){
    const {beat}=mixPosition(data,(i+.5)/10);
    const index=Math.max(0,Math.floor(beat/16));
    const section=sections[index]??={sum:0,count:0};
    const [power,bass]=data.levels[i];
    section.sum+=.55*power+.45*bass;
    section.count++;
  }
  const energy=sections.map(s=>Math.round(s.sum/s.count));
  // Decide once in track order so seeking backwards yields the same
  // scene. A five-point release margin absorbs small energy fluctuations.
  const looks=[];
  for(const [i,value] of energy.entries()){
    const previous=looks.at(-1)?.[0];
    if(value<35||(previous==='Break'&&value<40))looks.push(['Break',3]);
    else if(value>=68||(previous==='Peak'&&value>=63))looks.push(['Peak',2]);
    else if(energy[i+1]>value+15)looks.push(['Rise',1]);
    else looks.push(['Roll',0]);
  }
  // Skip adjacent sections with the same look. Cache the next distinct
  // scene so long runs and backwards seeks have constant lookup cost.
  let next=null;
  for(let i=looks.length-1;i>=0;i--){
    const [scene,slot]=looks[i];
    looks[i]={scene,slot,next};
    if(i>0&&looks[i-1][0]!==scene)next={scene,slot,beat:i*16,time:timeAtBeat(data,i*16)};
  }
  // Rehearse the entry to the current scene, even several sections in.
  // Invert the clock at the lead-in beat to account for tempo changes.
  let leadIn=null,sceneStartBeat=0;
  for(let i=0;i<looks.length;i++){
    if(i && looks[i].scene!==looks[i-1].scene){
      sceneStartBeat=i*16;
      leadIn=timeAtBeat(data,sceneStartBeat-4);
    }
    looks[i].sceneStartBeat=sceneStartBeat;
    looks[i].leadIn=leadIn;
  }
  mixSections.set(data,looks);
  return looks;
}

// Each energy measurement covers 100 ms. Interpolate dimmer gain between
// the centres of adjacent windows. No previous frame is needed after a seek.
function levelGain([power,bass]){
  return Math.sqrt((power+bass)/200);
}
function mixGain(levels,time){
  const position=Math.max(0,Math.min(levels.length-1,time*10-.5));
  const index=Math.floor(position);
  const from=levelGain(levels[index]);
  if(index===position)return from;
  return from+(levelGain(levels[index+1])-from)*(position-index);
}

// Positive delay holds lights behind the audio. Keep lighting time for
// spatial movement and report jump targets back in media time.
function mixFrame(data,mediaTime,delayMs=0,mediaEnd=Infinity){
  const duration=data.levels.length/10;
  const delay=delayMs/1000;
  const time=Math.max(0,Math.min(mediaTime-delay,duration));
  const {beat,bpm,held}=mixPosition(data,time);
  const looks=sectionsFor(data);
  const index=Math.min(looks.length-1,Math.max(0,Math.floor(beat/16)));
  const {scene,slot,next:target,leadIn,sceneStartBeat}=looks[index];
  const replayTime=leadIn===null?null:Math.max(0,leadIn+delay);
  const next=target && target.time+delay<Math.min(duration,mediaEnd)?
    {...target,time:target.time+delay}:null;
  return {time,index,beat,bpm,held,scene,sceneStartBeat,slot,next,replayTime,gain:mixGain(data.levels,time)};
}
function parseMixTime(input){
  const match=/^(?:(\d+):([0-5]\d)|(\d+)):([0-5]\d(?:\.\d{1,3})?)$/.exec(input.trim());
  return match?Number(match[1]||0)*3600+Number(match[2]||match[3])*60+Number(match[4]):NaN;
}
function timestamp(seconds){
  if(seconds===null)return '—';
  const ms=Math.round(seconds*1000);
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+
    '.'+String(ms%1000).padStart(3,'0');
}

if(typeof module!=='undefined')module.exports=Object.assign(mixFrame,{timeAtBeat,timestamp});
