'use strict';
const el=id=>document.getElementById(id);
const track=el('track'),boundary=el('boundary');
const listenTime=el('listenTime'),goTime=el('goTime');
const keys={b:'beats',d:'downbeats',u:'builds',k:'breaks',p:'drops'};
const buttons={beat:'beats',bar:'downbeats',build:'builds',break:'breaks',drop:'drops'};
const taps=[],passages=[],completedHere=[];
const skipDrops=el('skipDrops'),timingOnly=new WeakSet();
let start=null,limit=null,firstTap=0,loading=false;
// Keep the comparison in memory. No private marks go into browser storage.
const snapshot=()=>JSON.stringify([passages,passages.map(range=>timingOnly.has(range)),taps]);
let checkpoint=snapshot();
function warnBeforeLeaving(event){
  event.preventDefault();
  event.returnValue=true;
}
function refresh(message){
  const open=start!==null;
  const dirty=open||(passages.length>0&&checkpoint!==snapshot());
  if(dirty)window.addEventListener('beforeunload',warnBeforeLeaving);
  else window.removeEventListener('beforeunload',warnBeforeLeaving);
  el('unsaved').hidden=!dirty;
  el('unsaved').textContent=open?'Passage open. End it before saving.':'Unsaved review. Save all markers before leaving.';
  boundary.disabled=loading||!!track.error||!Number.isFinite(track.duration);
  goTime.disabled=boundary.disabled;
  el('resume').disabled=boundary.disabled||open||passages.length>0;
  skipDrops.disabled=open||loading;
  boundary.textContent=open?'End passage':'Start passage';
  el('range').textContent=open?'From '+start.toFixed(3)+' s · end by '+limit.toFixed(3)+' s':
    passages.length+' completed';
  el('reviewed').textContent=passages.map(range=>range[0].toFixed(3)+' – '+range[1].toFixed(3)+' s'+(timingOnly.has(range)?' (drops skipped)':'')).join(' · ');
  for(const id of Object.keys(buttons))el(id).disabled=!open;
  el('drop').disabled=!open||skipDrops.checked;
  el('undo').disabled=!open||taps.length<=firstTap;
  el('reopen').disabled=boundary.disabled||open||!completedHere.length;
  el('cancel').hidden=!open;
  el('cancel').disabled=taps.length!==firstTap;
  el('save').disabled=open||!passages.length;
  el('counts').textContent=Object.values(keys).map(kind=>
    taps.filter(t=>t.kind===kind).length+' '+kind).join(' · ');
  el('status').textContent=message;
}
function readReview(text,duration){
  const data=JSON.parse(text);
  if(data?.duration!==undefined&&(!Number.isFinite(data.duration)||Math.abs(data.duration-duration)>.1))
    throw Error('Recording length differs. Choose markers for this mix.');
  const scored=data?.dropReview,skipped=data?.timingReview;
  if(scored===undefined&&skipped===undefined)throw Error('Choose a listening export with completed passages.');
  if((scored===undefined)!==(data.drops===undefined)||scored!==undefined&&!Array.isArray(data.drops))
    throw Error('Drop review passages require a drops list.');
  for(const list of [scored,skipped]){
    if(list===undefined)continue;
    if(!Array.isArray(list)||!list.length||list.some((pair,i)=>!Array.isArray(pair)||i&&pair[0]<list[i-1][0]))
      throw Error('Check passage order.');
  }
  const ranges=[...(scored||[]),...(skipped||[])].sort((a,b)=>a[0]-b[0]);
  let end=0;
  for(const pair of ranges){
    if(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isFinite)||
       pair[0]<end||pair[0]>=pair[1]||pair[1]>duration)
      throw Error('Check passage order, overlap and recording length.');
    end=pair[1];
  }
  const marks=[],markedRanges=new Set(),skipSet=new Set(skipped);
  for(const kind of Object.values(keys)){
    const times=data[kind];
    if(times===undefined)continue;
    if(!Array.isArray(times))throw Error('Invalid marker list.');
    let i=0,previous=-1;
    for(const time of times){
      while(i<ranges.length&&Number.isFinite(time)&&time>=ranges[i][1])i++;
      if(!Number.isFinite(time)||time<=previous||i===ranges.length||time<ranges[i][0])
        throw Error('Markers must increase within reviewed passages.');
      if(kind==='drops'&&skipSet.has(ranges[i]))throw Error('Drop outside a drop review passage.');
      markedRanges.add(ranges[i]);
      marks.push({kind,time});
      previous=time;
    }
  }
  for(const pair of skipped||[]){
    if(!markedRanges.has(pair))throw Error('Empty timing passage.');
    timingOnly.add(pair);
  }
  return {ranges,marks};
}
el('resume').onclick=()=>el('markerFile').click();
el('markerFile').onchange=async()=>{
  const file=el('markerFile').files[0];
  el('markerFile').value='';
  if(!file||el('resume').disabled)return;
  loading=true;
  refresh('Reading markers…');
  let message;
  try{
    if(file.size>1000000)throw Error('Marker file exceeds 1 MB.');
    const {ranges,marks}=readReview(await file.text(),track.duration);
    if(track.error||!Number.isFinite(track.duration))throw Error('Audio unavailable.');
    for(const pair of ranges)passages.push(pair);
    for(const mark of marks)taps.push(mark);
    checkpoint=snapshot();
    message='Review restored. Seek outside completed passages to continue.';
  }catch(error){
    message=error instanceof SyntaxError?'Invalid marker JSON.':error.message;
  }finally{
    loading=false;
    refresh(message);
  }
};
function jumpToTime(){
  if(goTime.disabled)return;
  let seconds=parseMixTime(listenTime.value);
  const open=start!==null;
  // The displayed millisecond may round just outside a media boundary.
  if(open&&seconds<start&&timestamp(seconds)===timestamp(start))seconds=start;
  if(open&&seconds>limit&&timestamp(seconds)===timestamp(limit))seconds=limit;
  const valid=Number.isFinite(seconds)&&(open?seconds>=start&&seconds<=limit:seconds<track.duration);
  listenTime.setAttribute('aria-invalid',String(!valid));
  if(!valid)return refresh(open?
    'Enter a time from '+timestamp(start)+' through '+timestamp(limit)+' (m:ss.sss).':
    'Enter a time within the recording, for example 1:02.500.');
  track.pause();
  track.currentTime=seconds;
  goTime.focus();
  refresh('Jump requested at '+timestamp(seconds)+'. Playback paused.');
}
goTime.onclick=jumpToTime;
listenTime.oninput=()=>listenTime.setAttribute('aria-invalid','false');
listenTime.onkeydown=e=>{
  if(e.key==='Enter'&&!e.repeat&&!e.isComposing)jumpToTime();
};
function mark(kind){
  const time=track.currentTime;
  if(start===null||track.seeking||kind==='drops'&&skipDrops.checked)return;
  if(time<start||time>=limit)return refresh('Choose a point inside the passage.');
  if(taps.some(t=>t.kind===kind&&t.time===time))return refresh('Already marked at this time.');
  taps.push({kind,time});
  refresh(kind.slice(0,-1)+' · '+time.toFixed(3)+' s');
}
for(const [id,kind] of Object.entries(buttons))el(id).onclick=()=>mark(kind);
document.addEventListener('keydown',e=>{
  if(e.target===listenTime||e.isComposing)return;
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
    if(skipDrops.checked&&firstTap===taps.length)return refresh('Add a mark or cancel the empty passage.');
    const range=[start,time];
    if(skipDrops.checked)timingOnly.add(range);
    completedHere.push({range,firstTap});
    passages.push(range);
    passages.sort((a,b)=>a[0]-b[0]);
    start=null;
    track.pause();
    refresh('Seek to another passage or save all markers.');
  }
};
el('reopen').onclick=()=>{
  if(el('reopen').disabled||track.seeking)return;
  // Completion order can differ from the chronological order used for scoring.
  const last=completedHere.pop();
  passages.splice(passages.indexOf(last.range),1);
  firstTap=last.firstTap;
  skipDrops.checked=timingOnly.has(last.range);
  start=last.range[0];
  limit=passages.find(([a])=>a>start)?.[0]??track.duration;
  track.pause();
  track.currentTime=start;
  refresh('Marks kept. Previous end · '+last.range[1].toFixed(3)+' s. Review and end the passage again.');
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
  const result={duration:track.duration};
  for(const range of passages){
    const key=timingOnly.has(range)?'timingReview':'dropReview';
    (result[key]??=[]).push(range);
  }
  if(result.dropReview)result.drops=[];
  for(const {kind,time} of taps)(result[kind]??=[]).push(time);
  for(const kind of Object.values(keys))result[kind]?.sort((a,b)=>a-b);
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));
  a.download='markers.json';
  a.click();
  checkpoint=snapshot();
  refresh('Download requested. Check that markers.json was saved before closing.');
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
function ready(){
  if(track.error)refresh('Audio unavailable. Generate the local mix preview first.');
  else if(Number.isFinite(track.duration))refresh('Ready. Select a starting point.');
}
track.onloadedmetadata=track.onerror=ready;
ready();
