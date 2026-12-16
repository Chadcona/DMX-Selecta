'use strict';
function mixFrame(data,time){
  time=Math.max(0,Math.min(time,data.levels.length/10));
  const index=Math.min(Math.floor(time/8),data.cues.length-1);
  const cue=data.cues[index],next=data.cues[index+1];
  const span=next?next.beat-cue.beat:8*cue.bpm/60;
  const beat=cue.beat+span*(time/8-index);
  const [power,bass]=data.levels[Math.min(data.levels.length-1,Math.floor(time*10))];
  const [scene,slot]=cue.energy<35?['Break',3]:
    cue.energy>=68?['Peak',2]:next?.energy>cue.energy+15?['Rise',1]:['Roll',0];
  return {time,index,beat,bpm:cue.bpm,scene,slot,gain:Math.sqrt((power+bass)/200)};
}
if(typeof module!=='undefined')module.exports=mixFrame;
