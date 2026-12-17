'use strict';
const el=id=>document.getElementById(id);
const track=el('track'),boundary=el('boundary');
const keys={b:'beats',d:'downbeats',p:'drops'};
const buttons={beat:'beats',bar:'downbeats',drop:'drops'};
const taps=[],passages=[];
let start=null,limit=null,firstTap=0;
function refresh(message){
  const open=start!==null;
  boundary.disabled=!!track.error||!Number.isFinite(track.duration);
  boundary.textContent=open?'End passage':'Start passage';
  el('range').textContent=open?'From '+start.toFixed(3)+' s · end by '+limit.toFixed(3)+' s':
    passages.length+' completed';
  el('reviewed').textContent=passages.map(([a,b])=>a.toFixed(3)+' – '+b.toFixed(3)+' s').join(' · ');
  for(const id of Object.keys(buttons))el(id).disabled=!open;
  el('undo').disabled=taps.length<=(open?firstTap:0);
  el('cancel').hidden=!open;
  el('cancel').disabled=taps.length!==firstTap;
  el('save').disabled=open||!passages.length;
  el('counts').textContent=Object.values(keys).map(kind=>
    taps.filter(t=>t.kind===kind).length+' '+kind).join(' · ');
  el('status').textContent=message;
}
function mark(kind){
  const time=track.currentTime;
  if(start===null||track.seeking)return;
  if(time<start||time>=limit)return refresh('Choose a point inside the passage.');
  if(taps.some(t=>t.kind===kind&&t.time===time))return refresh('Already marked at this time.');
  taps.push({kind,time});
  refresh(kind.slice(0,-1)+' · '+time.toFixed(3)+' s');
}
for(const [id,kind] of Object.entries(buttons))el(id).onclick=()=>mark(kind);
document.addEventListener('keydown',e=>{
  if(!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&Object.hasOwn(keys,e.key))mark(keys[e.key]);
});
boundary.onclick=()=>{
  if(track.seeking||boundary.disabled)return;
  const time=track.currentTime;
  if(start===null){
    if(time>=track.duration)return refresh('Seek earlier to start a passage.');
    if(passages.some(([a,b])=>a<=time&&time<b))return refresh('Already reviewed. Seek outside the completed passages.');
    limit=passages.find(([a])=>a>time)?.[0]??track.duration;
    firstTap=taps.length;
    start=time;
    refresh('Use the audio controls to play, pause or refine a mark.');
  }else{
    if(time>limit)return refresh('This overlaps a completed passage. Seek back to the end limit.');
    if(time<=start||taps.slice(firstTap).some(t=>t.time>=time))return refresh('End after the start and all marks.');
    passages.push([start,time]);
    passages.sort((a,b)=>a[0]-b[0]);
    start=null;
    track.pause();
    refresh('Seek to another passage or save all markers.');
  }
};
el('cancel').onclick=()=>{
  if(start===null||taps.length!==firstTap)return;
  start=null;
  refresh('Empty passage cancelled.');
};
el('undo').onclick=()=>{
  if(el('undo').disabled)return;
  const last=taps.pop();
  refresh('Removed '+last.kind.slice(0,-1)+' at '+last.time.toFixed(3)+' s.');
};
el('save').onclick=()=>{
  if(el('save').disabled)return;
  const result={dropReview:passages,drops:[]};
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
