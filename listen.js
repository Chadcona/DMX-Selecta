'use strict';
const el=id=>document.getElementById(id);
const track=el('track'),boundary=el('boundary');
const keys={b:'beats',d:'downbeats',p:'drops'};
const buttons={beat:'beats',bar:'downbeats',drop:'drops'};
const taps=[];
let start=null,end=null;
function refresh(message){
  const open=start!==null&&end===null;
  boundary.disabled=!Number.isFinite(track.duration)||end!==null;
  boundary.textContent=open?'End passage':end===null?'Start passage':'Passage complete';
  el('range').textContent=start===null?'No passage selected':
    start.toFixed(3)+' s – '+(open?'in progress':end.toFixed(3)+' s');
  for(const id of Object.keys(buttons))el(id).disabled=!open;
  el('undo').disabled=!taps.length;
  el('save').disabled=end===null;
  el('counts').textContent=Object.values(keys).map(kind=>
    taps.filter(t=>t.kind===kind).length+' '+kind).join(' · ');
  el('status').textContent=message;
}
function mark(kind){
  const time=track.currentTime;
  if(start===null||end!==null||track.seeking)return;
  if(time<start||time>=track.duration)return refresh('Choose a point inside the passage.');
  if(taps.some(t=>t.kind===kind&&t.time===time))return refresh('Already marked at this time.');
  taps.push({kind,time});
  refresh(kind.slice(0,-1)+' · '+time.toFixed(3)+' s');
}
for(const [id,kind] of Object.entries(buttons))el(id).onclick=()=>mark(kind);
document.addEventListener('keydown',e=>{
  if(!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&Object.hasOwn(keys,e.key))mark(keys[e.key]);
});
boundary.onclick=()=>{
  if(track.seeking||end!==null)return;
  const time=track.currentTime;
  if(start===null){
    if(time>=track.duration)return refresh('Seek earlier to start a passage.');
    start=time;
    refresh('Use the audio controls to play, pause or refine a mark.');
  }else{
    if(time<=start||taps.some(t=>t.time>=time))return refresh('End after the start and all marks.');
    end=time;
    track.pause();
    refresh('Save your markers before closing.');
  }
};
el('undo').onclick=()=>{taps.pop();refresh('Last mark removed.')};
el('save').onclick=()=>{
  if(end===null)return;
  const result={dropReview:[[start,end]],drops:[]};
  for(const {kind,time} of taps)(result[kind]??=[]).push(time);
  for(const kind of Object.values(keys))result[kind]?.sort((a,b)=>a-b);
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));
  a.download='markers.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
function ready(){
  if(track.error)refresh('Audio unavailable. Generate the local mix preview first.');
  else if(Number.isFinite(track.duration))refresh('Ready. Select a starting point.');
}
track.onloadedmetadata=track.onerror=ready;
ready();
