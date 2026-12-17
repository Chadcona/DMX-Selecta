'use strict';
const $=id=>document.getElementById(id);
const ctx=$('stage').getContext('2d'), sensor=$('feed').getContext('2d');
const colors={D:"#d3acff",R:'#ff808b',G:'#66e5ae',B:'#88aaff',W:'#fff',A:'#ffbf6d'};
const num=i=>String(i).padStart(2,'0');
const css=c=>'rgb('+c.join(',')+')';
const states=new Map(),taps=[];
const previewWheels=new Map();
let solo=null,playingBeforeSolo=false,live=false,loading=false;
function paletteBar(name,override){
  const bar=document.createElement('span');
  bar.className='paletteBar';
  const stops=override||Lab.palettes[name].map(css);
  const fill=name==='Red / Blue'?stops[0]+' 50%, '+stops[1]+' 50%':stops.join(', ');
  bar.style.background=stops.length===1?stops[0]:'linear-gradient(90deg, '+fill+')';
  return bar;
}
let wheelTravelMs=300;
const travelControl=$('wheelTravel');
if(travelControl)travelControl.onchange=()=>{
  wheelTravelMs=Number(travelControl.value);
  clearTiming();
  controls();
};
// Keep the current look up to date underneath a Live colour override.
// Older generated rehearsals load the extension after the desk starts.
let moodSettings=null,activeMood=null,moodPanel=null;
function setMood(settings){
  moodSettings=settings||null;
  activeMood=settings&&typeof Mood!=='undefined'?Mood.create(settings):null;
  if(settings)paletteLocked=false;
  moodPanel?.reset();
}
function liveMood(){return live?activeMood:null}
let paletteLocked=false;
const paletteLock=document.createElement('button');
paletteLock.id='paletteLock';
paletteLock.onclick=()=>{
  if(!live||liveMood())return;
  paletteLocked=!paletteLocked;
  controls();
};
$('wheelPolicy').before(paletteLock);
let reversed=false;
const reverseButton=document.createElement('button');
reverseButton.id='reverseChase';
reverseButton.onclick=()=>{
  stopRehearsal();cancelLaunch();
  // The new peaks are at 1 - center. Reflect the playhead too so each
  // light keeps its distance to the peak as travel changes direction.
  phase=(1-phase)%1;
  reversed=!reversed;
  if(mixDriver){
    const timing=$('timing').value;
    const plan=currentPlan($('effect').value,timing,+$('bpm').value);
    mixDriver.reverseAt(phase,plan,timing);
  }
  clearTiming();
  controls();
};
$('pace').before(reverseButton);
function applyLook(look){
  reversed=!!look.reverse;
  for(const [key,value] of Object.entries(look)){
    if(key!=='label'&&key!=='reverse'&&(key!=='palette'||!paletteLocked))$(key).value=value;
  }
}
const shortcuts=[];
for(const [group,setting,values] of [
  ['quickEffects','effect',Show.effects],
  ['quickPalette','palette',Object.keys(Lab.palettes)]
]){
  for(const value of values){
    const button=document.createElement('button');
    button.textContent=value;
    if(setting==='palette')button.prepend(paletteBar(value));
    button.onclick=()=>{
      if(!live)return;
      if(setting==='palette'&&liveMood())return;
      if(setting!=='palette'||!paletteLocked){stopRehearsal();cancelLaunch()}
      $(setting).value=value;
      controls();
    };
    $(group).append(button);
    shortcuts.push({button,setting,value});
  }
}
function switchMode(next){
  if(live===next || (next && $('liveMode').disabled))return;
  stopRehearsal();cancelLaunch();
  live=next;
  if(!live)paletteLocked=false;
  bankEdit=null;
  $('desk').setAttribute('data-mode',live?'live':'setup');
  $('desk').scrollIntoView?.({block:'start'});
  $('presetStatus').textContent=live?
    (presets.some(Boolean)?'Recall a look with the pads or keys 1–8.':'No saved looks. Use the chase buttons or store looks in Setup.'):
    'Choose Store look to edit a preset. Save JSON to keep changes.';
  controls();
}
$('setupMode').onclick=()=>switchMode(false);
$('liveMode').onclick=()=>switchMode(true);
let patchWarning='';
let seed=42,rig,found=[],chosen=0,frames=0,playing=false,dark=false,scanning=false,phase=0,last=0;
const array={rows:2,cols:4,type:'Mixed',shape:'Grid',mirror:false};
const custom=()=>$('scenario').value==='array';
let showName='',previousShow=null;
function labelRig(){
  $('seed').textContent=(showName?showName+' · ':'')+'Rig '+seed+'  /  Universe 01';
}
// Older generated rehearsal pages have no name field.
if($('showName'))$('showName').oninput=()=>{
  showName=Show.name($('showName').value);
  labelRig();
};
// Detection replaces the patch as a unit. Reuse its spatial ordering until
// the patch or a plan input changes. Never cache per-frame output or phase.
let cachedPlan=null;
function currentPlan(effect,timing,bpm){
  const grouped=custom();
  if(!cachedPlan||cachedPlan.patch!==found||cachedPlan.effect!==effect||
     cachedPlan.timing!==timing||cachedPlan.bpm!==bpm||cachedPlan.grouped!==grouped||cachedPlan.reversed!==reversed){
    cachedPlan={patch:found,effect,timing,bpm,grouped,reversed,
      plan:Lab.chasePlan(found,effect,timing,bpm,grouped,reversed)};
  }
  return cachedPlan.plan;
}
const fixtureLabel=value=>({W:'White dimmer',M:'Wheel',MD:'Wheel + dimmer',MFX:'Wheel + cycle',MDFX:'Wheel + cycle + dimmer',RGBA:'RGB + amber',RGBAD:'RGB + amber + dimmer',RGBD:'RGB + dimmer',RGBWD:'RGBW + dimmer',RGBWAD:'RGBWA + dimmer'})[value]||value;
const rowSelectors=[];
if($('rowTypes'))for(let i=0;i<5;i++){
  const label=document.createElement('label');
  label.textContent='Row '+(i+1)+' ';
  const select=document.createElement('select');
  for(const type of Lab.arrayTypes){
    const option=document.createElement('option');
    option.value=type==='Mixed'?'':type;
    option.textContent=type==='Mixed'?'Default':fixtureLabel(type);
    select.append(option);
  }
  select.onchange=()=>{
    const rows=Array.from({length:array.rows},(_,n)=>array.rowTypes?.[n]??null);
    rows[i]=select.value||null;
    array.rowTypes=rows.some(Boolean)?rows:undefined;
    array.independentRows=array.rowTypes?true:undefined;
    reset();
  };
  label.append(select);
  $('rowTypes').append(label);
  rowSelectors.push({label,select});
}
const keys=[];
function addKeys(group,key,choices){
  for(const value of choices){
    const button=document.createElement('button');
    button.textContent=fixtureLabel(value);
    button.onclick=()=>{
      if(custom()&&array[key]===value&&!(key==='type'&&array.rowTypes))return;
      if(key==='type')array.rowTypes=undefined;
      if(key==='rows'&&array.rowTypes){
        const rows=Array.from({length:value},(_,i)=>array.rowTypes[i]??null);
        array.rowTypes=rows.some(Boolean)?rows:undefined;
      }
      if(!array.rowTypes)array.independentRows=undefined;
      array[key]=value;
      $('scenario').value='array';
      reset();
    };
    $(group).append(button);
    keys.push({button,key,value});
  }
}
addKeys('rowKeys','rows',[1,2,3,4,5]);
addKeys('colKeys','cols',[1,2,3,4,5]);
addKeys('shapeKeys','shape',['Grid','Border','Checker']);
addKeys('typeKeys','type',Lab.arrayTypes);
for(const key of ['mirror','packed'])if($(key))$(key).onclick=()=>{
  array[key]=!custom()||!array[key];
  $('scenario').value='array';
  reset();
};
const addressOrder=$('addressOrder');
if(addressOrder)addressOrder.onchange=()=>{
  array.addressOrder=addressOrder.value;
  reset();
};
const firstAddress=$('firstAddress');
if(firstAddress)firstAddress.onchange=()=>{
  const value=firstAddress.valueAsNumber;
  if(!Number.isInteger(value)||value<1||value>rig.maxFirst){
    firstAddress.value=array.firstAddress??1;
    $('addressLimit').textContent='Unchanged. Enter 1–'+rig.maxFirst+'.';
    return;
  }
  if(value===(array.firstAddress??1))return;
  array.firstAddress=value;
  reset();
};
let passes=[],samples=[],elapsed=0,measurements=[],history=[],signature='';
let recovering=false,delayMs=100;
const delays=new Map();
const testDelay=$('testDelay'),clearDelays=$('clearDelays');
function changeDelays(){
  advance.clear();
  clearTiming();
  controls();
}
if(clearDelays)clearDelays.onclick=()=>{
  delays.clear();
  changeDelays();
};
if(testDelay)testDelay.onchange=()=>{
  delayMs=Number(testDelay.value);
  if(delays.has(found[chosen])){
    delays.set(found[chosen],delayMs);
    changeDelays();
    return;
  }
  updateDelayTest();
};
const advance=new Map();
function reportCorrection(){
  const report=$('correctionReport');
  if(!report)return;
  const lines=[];
  for(const [i,f] of found.entries()){
    const reading=measurements.find(row=>row.f===f);
    const id='Fixture '+num(i+1);
    const offsets=passes.map(pass=>pass.find(row=>row.f===f)?.ms??'—');
    if(!advance.has(f)){
      if(reading?.adjustable){
        lines.push(id+(advance.size?' · clear correction to retest · late by ':' · proposed advance ')+reading.ms+' ms');
      }else if(reading?.reason&&(delays.has(f)||offsets.some(ms=>Math.abs(ms)>50))){
        lines.push(id+' · no advance · '+reading.reason+' · last three offsets (ms) '+offsets.join(' / '));
      }
      continue;
    }
    const prefix=id+' · advanced '+advance.get(f)+' ms · ';
    if(passes.length<3||!reading){
      lines.push(prefix+'awaiting three passes');
      continue;
    }
    const status=reading.aligned?'within ±50 ms':reading.stable?'outside ±50 ms':'unstable or unclear';
    lines.push(prefix+status+' · last three offsets (ms) '+offsets.join(' / '));
  }
  report.hidden=!lines.length;
  report.textContent=lines.join('\n');
}
function clearTiming(){
  recovering=false;
  passes=[];samples=[];elapsed=0;measurements=[];history=[];
  for(const cell of document.querySelectorAll('.timing')){
    cell.textContent='—';cell.classList.remove('warn');
  }
  $('adjust').disabled=!advance.size;
  $('adjust').textContent=advance.size?'Clear correction':'Apply correction';
  reportCorrection();
}
function interruptTiming(delta,plan){
  // A single short stall spoils the current pass. Require a new complete
  // pass before offering a correction, even if three older passes agreed.
  if(recovering||!passes.length||delta>Math.min(500,plan.duration/2)){
    clearTiming();
    return;
  }
  const recent=passes.slice(-2);
  clearTiming();
  passes=recent;
  recovering=true;
}
function watchTiming(plan,img,delta){
  // Phase measurements wrap at half a pass. A larger delay could appear early.
  const longest=Math.max(0,...delays.values());
  if(longest&&2*longest>=plan.duration){
    $('sync').textContent='Delay spans half a pass or more. Lower BPM or choose a shorter delay.';
    return;
  }
  if(longest&&history.length&&last-history[0].time<longest){
    $('sync').textContent='Filling test delay…';
    return;
  }
  if(samples.length)elapsed+=delta;
  if(elapsed>=plan.duration){
    recovering=false;
    passes.push(Lab.measureCycle(plan,samples));
    if(passes.length>3)passes.shift();
    measurements=Show.summarize(passes);
    reportCorrection();
    let measured=0,flagged=0;
    for(const {f,ms,stable} of measurements){
      const cell=patchRows[found.indexOf(f)].lastElementChild;
      const drift=ms!==null && Math.abs(ms)>50;
      cell.textContent=ms===null?'Steady / unclear':(ms>0?'+':'')+ms+' ms'+(stable?'':' ~');
      cell.classList.toggle('warn',drift);
      if(ms!==null)measured++;
      if(drift)flagged++;
    }
    $('sync').textContent=measured+' measured · '+flagged+' outside ±50 ms'+(advance.size?' · correction on':'')+
      (passes.length<3?' · pass '+passes.length+'/3':' · ~ means unstable');
    $('adjust').disabled=!advance.size && !measurements.some(r=>r.adjustable);
    samples=[];elapsed=0;
  }
  samples.push(Lab.cameraSample(plan,img,phase));
  if(!measurements.length){
    const progress=recovering?'Frame gap · '+passes.length+'/3 complete · restarting pass':'Measuring one pass';
    $('sync').textContent=progress+' · '+Math.round(100*elapsed/plan.duration)+'%';
  }
}
$('lag').onclick=()=>{
  const fixture=found[chosen];
  if(!delays.delete(fixture))delays.set(fixture,delayMs);
  changeDelays();
};
$('adjust').onclick=()=>{
  if(advance.size)advance.clear();
  else for(const {f,ms,adjustable} of measurements)if(adjustable)advance.set(f,ms);
  clearTiming();
};
let presets=Array(8).fill(null),bankEdit=null,currentSlot=-1;
let mixPads=Show.mixPads(),priorBank=null;
// Monitor edits to reusable looks independently of live playback changes.
function bankKey(slots=presets,pads=mixPads){
  return JSON.stringify([Show.bank(slots),pads]);
}
let savedBank=bankKey(),previousSavedBank=null;
function warnBankLoss(event){
  event.preventDefault();
  event.returnValue=true;
}
function updateBankWarning(){
  const notice=$('bankWarning');
  if(!notice)return;
  const current=bankKey();
  const previous=previousShow&&bankKey(previousShow.presets,previousShow.mixPads);
  const messages=[];
  if(current!==savedBank)messages.push('Unsaved looks or mix assignments. Use Save JSON before closing.');
  if(previous&&previous!==previousSavedBank&&previous!==current)
    messages.push('Switch back to save the previous bank before another load or import.');
  const message=messages.join(' ');
  if(notice.textContent===message&&notice.hidden===!messages.length)return;
  notice.hidden=!messages.length;
  notice.textContent=message;
  if(messages.length)window.addEventListener('beforeunload',warnBankLoss);
  else window.removeEventListener('beforeunload',warnBankLoss);
}
const undoImport=$('undoImport');
if(undoImport)undoImport.onclick=()=>{
  if(!priorBank||live||!frames||scanning||loading||bankEdit)return;
  ({presets,mixPads,lastStore}=priorBank);
  priorBank=null;
  currentSlot=-1;
  $('presetStatus').textContent='Previous bank restored. Recall a pad to change the current look.';
  $('fileStatus').textContent='Import undone. Rig and playback unchanged.';
  paintPresets();
};
const assignments=[];
if($('mixAssignments')){
  for(const [i,scene] of ['Roll','Rise','Peak','Break'].entries()){
    const label=document.createElement('label'),select=document.createElement('select');
    label.textContent=scene;
    label.htmlFor=select.id='assignment'+scene;
    for(let n=1;n<=8;n++){
      const option=document.createElement('option');
      option.value=String(n);
      select.append(option);
    }
    select.onchange=()=>{
      if(mixPads[i]!==Number(select.value))priorBank=null;
      mixPads[i]=Number(select.value);
      paintPresets();
    };
    $('mixAssignments').append(label);
    $('mixAssignments').append(select);
    assignments.push(select);
  }
}
// The manual 4/4 clock runs independently of asymmetric chase lengths.
// Beat zero coincides with the first group peak on a fresh rhythmic scan.
let beat=-.5,queued=null;
function cancelLaunch(){
  if(!queued)return;
  queued=null;
  $('presetStatus').textContent='Queued look cancelled.';
  paintPresets();
}
function launchEnabled(){
  return live && playing && !dark && !solo && $('timing').value==='Rhythmic' && $('effect').value!=='All on';
}
let mixDriver=null,mixOrigin=null;
let rehearsal=false,sectionStart=null;
function stopRehearsal(){
  rehearsal=false;
  sectionStart=null;
  $('demo').textContent='Start loop';
  $('demo').setAttribute('aria-pressed','false');
  $('sectionInfo').textContent='Scripted cues at the current BPM. No audio input.';
}
function updateRehearsal(bpm){
  const cue=Show.rehearsalCue(beat);
  const info=cue.name+' · Bar '+cue.bar+'/16 · '+cue.remaining+' beats to next cue';
  if($('sectionInfo').textContent!==info)$('sectionInfo').textContent=info;
  if(sectionStart===cue.at)return false;
  sectionStart=cue.at;
  applyLook({effect:cue.effect,palette:cue.palette,timing:'Rhythmic'});
  const plan=currentPlan(cue.effect,'Rhythmic',bpm);
  phase=((.5+beat-cue.at)/plan.count)%1;
  currentSlot=-1;
  clearTiming();
  controls();
  return true;
}
$('demo').onclick=()=>{
  if(rehearsal){stopRehearsal();controls();return}
  if(!live||!playing||dark||solo||!frames)return;
  cancelLaunch();
  rehearsal=true;beat=0;last=performance.now();
  $('demo').textContent='Stop loop';
  $('demo').setAttribute('aria-pressed','true');
  updateRehearsal(+$('bpm').value);
};
function showRecallClock(){
  const position=Math.floor(beat);
  let label=launchEnabled()?(beat<0?'Count-in':'Beat '+(position%4+1)+' / 4'):'Immediate';
  if(queued&&queued.at>beat){
    const remaining=queued.at-position;
    label+=' · Look '+(queued.i+1)+' in '+remaining+(remaining===1?' beat':' beats');
  }
  if($('barBeat').textContent!==label)$('barBeat').textContent=label;
}
function tickBeat(delta,bpm){
  if(playing)beat+=delta*bpm/60000;
  // Floating-point sums just shy of a whole beat can defer a recall by
  // a full frame. Keep scheduling, display and launch on the same boundary.
  const nearest=Math.round(beat);
  if(Math.abs(beat-nearest)<1e-9)beat=nearest;
  showRecallClock();
  if(rehearsal)return updateRehearsal(bpm);
  if(!queued||beat<queued.at)return false;
  const {i,at}=queued;
  queued=null;
  presetAction(i,true);
  if(mixDriver){
    // Anchor to the scheduled instant even when this render is late.
    mixOrigin={beat:at,time:mixDriver.timeAtBeat(at)};
    clearTiming();
    return true;
  }
  const plan=currentPlan($('effect').value,$('timing').value,bpm);
  const lateBeats=beat-at;
  phase=$('timing').value==='Rhythmic'?((.5+lateBeats)/plan.count)%1:
    (lateBeats*60000/bpm/plan.duration)%1;
  clearTiming();
  return true;
}
$('launch').onchange=cancelLaunch;
function currentLook(){
  return Show.look({reverse:reversed,effect:$('effect').value,timing:$('timing').value,
    policy:$('policy').value,palette:$('palette').value});
}
let lastStore=null;
const undoStore=$('undoStore'),clearLook=$('clearLook');
if(undoStore)undoStore.onclick=()=>{
  if(!lastStore||live||!frames||bankEdit||loading)return;
  const {i,previous}=lastStore;
  presets[i]=previous;
  lastStore=null;
  if(currentSlot===i)currentSlot=-1;
  $('presetStatus').textContent='Look '+(i+1)+(previous?' restored.':' cleared.')+' Current output unchanged.';
  paintPresets();
};
const lookLabel=$('lookLabel');
if(lookLabel)lookLabel.onkeydown=e=>{
  if(e.key==='Escape'&&!e.isComposing&&bankEdit==='store')$('store').click();
};
function paintPresets(){
  updateBankWarning();
  showRecallClock();
  if(lookLabel){
    $('labelEditor').hidden=bankEdit!=='store';
    if(bankEdit!=='store')lookLabel.value='';
  }
  assignments.forEach((select,i)=>{
    presets.forEach((look,n)=>{
      select.children[n].textContent=(n+1)+' · '+(look?[look.label,look.effect,look.palette].filter(Boolean).join(' / '):'Demo');
    });
    select.value=String(mixPads[i]);
  });
  if(undoStore){
    undoStore.disabled=!lastStore||live||!frames||!!bankEdit||loading;
    undoStore.textContent=lastStore?'Undo '+lastStore.action+' '+(lastStore.i+1):'Undo store';
  }
  const clearing=bankEdit==='clear';
  if(clearLook){
    clearLook.disabled=!frames||live||(loading&&!clearing)||bankEdit==='store'||!presets.some(Boolean);
    clearLook.textContent=clearing?'Cancel clear':'Clear look';
    clearLook.setAttribute('aria-pressed',String(clearing));
  }
  $('store').disabled=!frames||live||clearing;
  const importBlocked=!frames||live||scanning||loading||!!bankEdit;
  if($('importLooks'))$('importLooks').disabled=importBlocked;
  if(undoImport){
    undoImport.hidden=!priorBank;
    undoImport.disabled=!priorBank||importBlocked;
  }
  $('store').textContent=bankEdit==='store'?'Cancel store':'Store look';
  $('store').setAttribute('aria-pressed',String(bankEdit==='store'));
  const current=currentLook(),mood=liveMood();
  for(const [i,button] of [...$('presets').children].entries()){
    const slot=presets[i];
    button.setAttribute('data-queued',String(queued?.i===i));
    button.disabled=!frames || (clearing?!slot:!bankEdit&&(!slot||!!solo));
    const selected=i===currentSlot && !!slot && !!slot.reverse===reversed && Object.keys(slot).every(k=>
      k==='label'||(paletteLocked&&k==='palette')||slot[k]===current[k]);
    button.setAttribute('aria-pressed',String(selected));
    const pad=$('midiPads').children[i];
    pad.setAttribute('aria-pressed',String(selected));
    pad.setAttribute('data-queued',String(queued?.i===i));
    const state=queued?.i===i?'Queued':selected?(dark?'Staged':'Selected'):slot?'':'Empty';
    pad.textContent=MidiDesk.notes[i]+(state?' · '+state:'');
    button.textContent=(i+1)+' · '+(slot?(slot.reverse?'↶ ':'')+(slot.label||slot.effect):'Empty');
    const colour=mood?.label??(paletteLocked?current.palette:slot?.palette);
    if(slot)button.prepend(paletteBar(colour,mood?.names.map(name=>Mood.colours[name])));
    const detail=document.createElement('span');
    detail.textContent=slot?(clearing?'Clear · ':'')+[slot.label&&slot.effect,colour,slot.timing,slot.policy].filter(Boolean).join(' / '):bankEdit==='store'?'Store here':'—';
    button.append(detail);
  }
}
function presetAction(i,scheduled=false){
  if(!frames)return;
  if(bankEdit==='clear'){
    if(!presets[i]||live||loading)return;
    priorBank=null;
    lastStore={i,previous:presets[i],action:'clear'};
    presets[i]=null;
    if(currentSlot===i)currentSlot=-1;
    bankEdit=null;
    $('presetStatus').textContent='Cleared look '+(i+1)+'. Current output unchanged.'+
      (mixPads.includes(i+1)?' Mix assignments to this pad will use the demo look.':'');
  }else if(bankEdit==='store'){
    priorBank=null;
    lastStore={i,previous:presets[i],action:'store'};
    presets[i]=currentLook();
    const label=Show.lookLabel(lookLabel?.value??'');
    if(label)presets[i].label=label;
    currentSlot=i;bankEdit=null;
    $('presetStatus').textContent='Stored look '+(i+1)+'. Save JSON to keep the bank after closing.';
  }else{
    const slot=presets[i];
    if(!slot||solo)return;
    stopRehearsal();
    if(!scheduled && launchEnabled() && $('launch').value!=='Now'){
      if(queued?.i===i){cancelLaunch();return}
      const interval=$('launch').value==='Next bar'?4:1;
      queued={i,at:(Math.floor(beat/interval)+1)*interval};
      $('presetStatus').textContent='Look '+(i+1)+' queued for '+$('launch').value.toLowerCase()+'. Press again to cancel.';
      paintPresets();
      return;
    }
    applyLook(slot);
    currentSlot=i;
    $('presetStatus').textContent='Recalled look '+(i+1)+(dark?' in blackout. Press Play to start.':'. Tempo unchanged.');
  }
  controls();
}
for(let i=0;i<8;i++){
  const button=document.createElement('button');
  button.onclick=()=>presetAction(i);
  $('presets').append(button);
}
$('store').onclick=()=>{
  bankEdit=bankEdit?null:'store';
  $('presetStatus').textContent=bankEdit?'Optionally label the look, then choose a slot to store or replace.':'Store cancelled.';
  paintPresets();
};
if(clearLook)clearLook.onclick=()=>{
  bankEdit=bankEdit?null:'clear';
  $('presetStatus').textContent=bankEdit?'Choose a filled pad to clear. Escape cancels.':'Clear cancelled.';
  paintPresets();
};
function deskShortcut(event){
  const target=event.target;
  if(event.repeat||event.isComposing||event.ctrlKey||event.altKey||event.metaKey||
     event.shiftKey||target.isContentEditable)return false;
  // Sliders use navigation keys and can keep focus while the DJ busks.
  if(target.tagName==='INPUT')return target.type==='range';
  return target.tagName!=='SELECT'&&target.tagName!=='TEXTAREA';
}
document.addEventListener('keydown',event=>{
  if(!deskShortcut(event))return;
  if(event.key==='b'||event.key==='B'){$('off').click();return}
  if(!frames)return;
  if(event.key==='Escape' && queued){cancelLaunch();return}
  if(event.key==='Escape' && bankEdit){(bankEdit==='clear'?clearLook:$('store')).click();return}
  if(!bankEdit && /^[1-8]$/.test(event.key))presetAction(Number(event.key)-1);
});
// Older generated mix pages put the controller inside the hidden Setup sidebar.
if($('midiTest').parentElement!==$('bank'))$('bank').append($('midiTest'));
const midi=MidiDesk.create();
function receiveMidi(bytes){
  const event=midi.input(bytes,+$('master').value);
  if(!event)return;
  const status=$('midiStatus');
  if(event.action==='blackout'){
    $('off').click();
    status.textContent='Note 45 · Blackout latched';
    return;
  }
  if(!frames)return;
  if(event.action==='recall'){
    if(bankEdit||solo||!presets[event.index]){
      status.textContent='Recall unavailable. Check solo, pad editing and saved looks.';
      return;
    }
    presetAction(event.index);
    status.textContent='Note '+bytes[1]+' · Look '+(event.index+1);
  }else if(event.action==='tap'){
    $('tap').click();
    status.textContent=$('tap').disabled?'Tap needs a rhythmic chase.':'Note 44 · Tap tempo';
  }else if(event.action==='pickup'){
    status.textContent='CC 7 · Move '+event.direction+' to '+$('master').value+'% for pickup.';
  }else if(event.action==='level'){
    $('master').value=event.value;
    updateLevels();
    status.textContent='CC 7 · Master '+event.value+'%';
  }
}
for(const [index,name] of MidiDesk.notes.entries()){
  const pad=document.createElement('button');
  pad.textContent=name;
  pad.title='Channel 1 · Note '+(36+index);
  pad.onclick=()=>{
    receiveMidi([0x90,36+index,127]);
    receiveMidi([0x80,36+index,0]);
  };
  $('midiPads').append(pad);
}
$('midiFader').oninput=()=>receiveMidi([0xb0,7,+$('midiFader').value]);
let muteSteps=false;
function updateDelayTest(){
  const fixture=found[chosen],delayed=delays.has(fixture);
  if(delayed)delayMs=delays.get(fixture);
  if(clearDelays)clearDelays.hidden=!delays.size;
  const stepped=fixture?.selector&&!fixture.master;
  const reason=!frames?'':!fixture?.ready?'Select an independently mapped light.':
    $('effect').value==='All on'?'Choose a chase to create a timing pulse.':
    +$('master').value===0?'Raise master brightness to measure a pulse.':
    stepped&&!Number.isInteger(fixture.off)?'No off range. Select a dimmable light.':
    stepped&&muteSteps?'Unmute steps to measure this light.':
    stepped&&$('policy').value!=='Cut'?'Choose Cut on / off or a dimmable light. Held colour has no timing pulse.':'';
  $('lag').disabled=!frames||(!delayed&&!!reason);
  if(testDelay){testDelay.disabled=!frames;testDelay.value=String(delayMs)}
  $('lag').textContent=delayed?'Remove test delay':'Delay selected +'+delayMs+' ms';
  const target=found.flatMap((f,i)=>delays.has(f)?
    ['Fixture '+num(i+1)+' · simulated +'+delays.get(f)+' ms']:[]).join(' · ');
  $('lagNote').textContent=[target,reason].filter(Boolean).join(' · ');
}
function updateLevels(){
  updateDelayTest();
  const level=+$('master').value;
  const stepped=found.filter(f=>f.ready&&f.selector&&!f.master);
  const controllable=stepped.filter(f=>Number.isInteger(f.off)).length;
  $('master').disabled=!frames;
  $('masterValue').textContent=level+'%';
  $('master').setAttribute('aria-valuetext',level+' percent');
  $('stepRow').hidden=!stepped.length;
  $('muteSteps').disabled=!controllable;
  $('muteSteps').setAttribute('aria-pressed',String(muteSteps));
  $('muteSteps').textContent=muteSteps?'Unmute steps':'Mute steps';
  $('stepInfo').textContent=stepped.length+' on/off only · '+
    (controllable!==stepped.length?'some lack an off value':muteSteps||level===0?'muted':'full when lit');
}
$('master').oninput=updateLevels;
$('muteSteps').onclick=()=>{muteSteps=!muteSteps;updateLevels()};
function controls(){
  if($('effect').value==='All on')reversed=false;
  $('demo').disabled=!live||!playing||dark||!!solo||!frames;
  $('midiFader').disabled=!frames;
  for(const [i,pad] of [...$('midiPads').children].entries())pad.disabled=i!==9 && !frames;
  if(!launchEnabled())cancelLaunch();
  $('launch').disabled=!launchEnabled();
  updateLevels();
  paintPresets();
  const blocked=loading?'Loading show…':scanning?'Scanning rig…':!frames?'Scan or load a rig to enable Live.':
    solo?'Exit solo preview to enter Live.':delays.size?'Remove all simulated timing delays to enter Live.':
    !found.some(f=>f.ready)?'Live needs at least one independently mapped fixture.':'';
  $('liveMode').disabled=!!blocked;
  $('liveMode').setAttribute('aria-pressed',String(live));
  $('setupMode').setAttribute('aria-pressed',String(!live));
  const blackoutHint=frames?'Blackout active. Press Play to restore the selected look.':
    scanning?'Blackout active during scan.':'Blackout active. Scan or load a rig before pressing Play.';
  const hint=dark?blackoutHint:blocked||(live?
    'Live / Busking · '+$('effect').value+' · '+(liveMood()?.label??$('palette').value)+' · '+(playing?'Playing':'Paused'):
    patchWarning?'Partial rig available for Live.':'Ready for Live. Switching views keeps the current playback state.');
  $('modeHint').textContent=patchWarning?hint+' '+patchWarning:hint;
  $('modeHint').style.color=patchWarning?'#ffc276':'';
  for(const row of $('detail').children){
    if(row.className==='range')row.disabled=dark||!found[chosen]?.ready;
  }
  $('off').setAttribute('aria-pressed',String(dark));
  const blackoutPad=$('midiPads').children[9];
  blackoutPad.setAttribute('aria-pressed',String(dark));
  blackoutPad.textContent=MidiDesk.notes[9]+(dark?' · Latched':'');
  moodPanel?.sync();
  paletteLock.setAttribute('aria-pressed',String(paletteLocked));
  paletteLock.textContent=paletteLocked?'Unlock palette · '+$('palette').value:'Lock palette';
  const hasWheelDimmer=found.some(f=>f.ready&&f.selector&&f.master);
  if(travelControl){
    travelControl.value=String(wheelTravelMs);
    travelControl.disabled=!hasWheelDimmer;
  }
  $('wheelPolicy').textContent='No dimmer · '+($('policy').value==='Cut'?'Cut on / off':'Hold colour')+
    (hasWheelDimmer?' · Wheel travel '+wheelTravelMs+' ms':'');
  for(const {button,setting,value} of shortcuts)button.setAttribute('aria-pressed',String($(setting).value===value));
  $('load').disabled=scanning||loading||live;
  const back=$('previousShow');
  if(back){
    back.hidden=!previousShow;
    back.disabled=!previousShow||$('load').disabled;
    if(previousShow)back.textContent='Switch back · '+(previousShow.name||'Rig '+previousShow.seed);
  }
  for(const key of ['mirror','packed'])if($(key)){
    $(key).disabled=scanning;
    $(key).setAttribute('aria-pressed',String(custom()&&!!array[key]));
  }
  if(addressOrder)addressOrder.disabled=scanning||!custom();
  if(firstAddress)firstAddress.disabled=scanning||!custom();
  if($('rowEditor'))$('rowEditor').hidden=!custom();
  rowSelectors.forEach(({label,select},i)=>{
    label.hidden=i>=array.rows;
    select.disabled=scanning;
    select.value=array.rowTypes?.[i]??'';
    select.children[0].textContent='Default · '+fixtureLabel(array.type);
  });
  for(const {button,key,value} of keys){
    button.disabled=scanning;
    button.setAttribute('aria-pressed',String(custom() && array[key]===value));
  }
  for(const id of ['play','save','effect','palette','policy']) $(id).disabled=!frames;
  if(addressLabels)addressLabels.disabled=!frames||live;
  const chase=$('effect').value!=='All on';
  reverseButton.disabled=!frames||!chase;
  reverseButton.textContent=reversed?'Reverse on':'Reverse';
  reverseButton.setAttribute('aria-pressed',String(reversed));
  $('timing').disabled=!frames||!chase;
  $('bpm').disabled=!!mixDriver||$('timing').disabled||$('timing').value!=='Rhythmic';
  updateTempoButtons();
  $('tap').disabled=$('bpm').disabled;
  const tapPad=$('midiPads').children[8];
  tapPad.disabled=$('tap').disabled;
  updateTapFeedback();
  $('first').disabled=$('bpm').disabled||!playing;
  for(const id of ['shuffle','scan','scenario','noise']) $(id).disabled=scanning;
  $('resume').hidden=!solo;
  $('play').textContent=playing?'Pause':'Play';
  $('count').textContent=scanning?'Scanning…':dark?'Blackout':solo?'Solo · '+num(chosen+1):frames?found.filter(f=>f.ready).length+' independently mapped':'Preview';
}
function reset(){
  // Replacing found invalidates file reads started on the previous rig.
  loading=false;
  paletteLocked=false;
  stopRehearsal();
  midi.reset();
  $('midiStatus').textContent='Simulation only. No connected devices.';
  beat=-.5;queued=null;
  bankEdit=null;currentSlot=-1;
  $('presetStatus').textContent='Store a look, then recall with keys 1–8. Save JSON before loading another show.';
  $('fileStatus').textContent='';
  solo=null;
  states.clear();previewWheels.clear();delays.clear();advance.clear();clearTiming();
  // A larger layout may no longer fit at the previously chosen address.
  const base=Lab.createRig(seed,$('scenario').value,{...array,firstAddress:undefined});
  const overflow=custom()&&array.firstAddress>base.maxFirst;
  if(overflow)delete array.firstAddress;
  rig=custom()&&array.firstAddress>1?Lab.createRig(seed,'array',array):base;
  if(addressOrder){
    $('orderEditor').hidden=!custom();
    addressOrder.value=array.addressOrder??'Shuffled';
  }
  if(firstAddress){
    $('addressEditor').hidden=!custom();
    firstAddress.value=array.firstAddress??1;
    firstAddress.max=rig.maxFirst;
    $('addressLimit').textContent=custom()?
      (overflow?'Reset to 1 to fit this rig. ':'')+'Range 1–'+rig.maxFirst:'';
  }
  $('layout').textContent=custom()?array.rows+' × '+array.cols+' · '+rig.view(Lab.slots()).length+' lights':'Select a button to build';
  $('layout').style.color='#81efc6';
  labelRig();
  patchWarning='';
  channelMeters=[]; frames=0; found=[]; chosen=0; phase=0; playing=false;
  $('status').textContent='Scan to locate lights and learn their DMX channels from virtual camera frames.';
  $('result').textContent='Awaiting scan';
  if($('patchUsage'))$('patchUsage').textContent='';
  patchRows=[];renderPatchRows();$('detail').textContent='Select a fixture after scanning.';
  $('meter').value=0; controls();
}
// Read the final universe after master scaling, step mute and blackout.
let channelMeters=[];
function inspectOutput(output){
  for(const {channel,readout} of channelMeters){
    const value=String(output[channel]);
    if(readout.textContent!==value)readout.textContent=value;
  }
}
function select(i){
  if(solo)resume();
  chosen=i;controls();
  patchRows.forEach((r,j)=>{
    r.classList.toggle('active',i===j);
    r.setAttribute('aria-current',String(i===j));
  });
  const f=found[i]; if(!f)return;
  const label=f.selector?'Stepped colour':fixtureLabel(f.type).replace(/D$/,' + master');
  const note=f.shared?'Shared address. Solo disabled.':!f.ready?'Unverified mapping.':f.master?
    'DMX '+f.master+' gates the whole fixture. Select a row to solo it.':
    f.ranges.some(r=>r.dynamic)?'Colour changed during a 750 ms hold. Click Auto cycle to preview.':'Click a row to preview it in isolation.';
  $('detail').innerHTML='<p>Fixture '+num(i+1)+' · '+label+'</p><p>'+note+'</p>';
  if(f.selector){
    const info=document.createElement('p');
    info.textContent='Selector '+f.selector+' · '+f.transition+(f.off!==null?' · Off at '+f.off:' · No off range');
    $('detail').append(info);
  }
  const meters=document.createElement('div');
  meters.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(76px,1fr));gap:6px;margin-bottom:12px';
  const heading=document.createElement('p');
  heading.textContent='Simulated output · 0–255';
  $('detail').append(heading);
  channelMeters=f.channels.map((channel,k)=>{
    const tile=document.createElement('div');
    tile.style.cssText='background:#090d16;padding:6px;border-radius:5px';
    const label=document.createElement('small');
    label.textContent=channel+' · '+(f.map[k]==='M'?'Step':f.map[k]||'?');
    const readout=document.createElement('div');
    readout.style.cssText='font:18px monospace;color:#80f2cd';
    readout.textContent='—';
    tile.append(label);tile.append(readout);meters.append(tile);
    return {channel,readout};
  });
  $('detail').append(meters);
  const entries=f.selector?f.ranges:f.channels;
  entries.forEach((entry,k)=>{
    const row=document.createElement('button');
    row.className='range';row.disabled=dark||!f.ready;
    const macro=f.selector,key=f.map[k];
    const color=macro?(entry.dynamic?'linear-gradient(120deg,#ff8099,#77f9cf,#9a8aff)':css(entry.rgb)):colors[key];
    const name=macro?entry.lo+' – '+entry.hi:'DMX '+entry;
    const value=macro?(entry.dynamic?'Auto cycle':entry.rgb.join(' / ')):({R:'Red',G:'Green',B:'Blue',A:'Amber',W:'White',D:'Master dimmer'}[key]||'Unknown');
    row.innerHTML='<span class="swatch" style="background:'+color+'"></span>'+name+'<span class="mono">'+value+'</span>';
    row.onclick=()=>{
      if(dark)return;
      if(row.classList.contains('solo'))return resume();
      if(!solo)playingBeforeSolo=playing;
      solo=Lab.slots();playing=false;
      if(macro){
        solo[f.selector]=(entry.lo+entry.hi)>>1;
        if(f.master)solo[f.master]=255;
      }
      else if(key==='D')f.channels.forEach(ch=>solo[ch]=ch===entry?128:255);
      else{
        if(f.master)solo[f.master]=255;
        solo[entry]=255;
      }
      document.querySelector('.solo')?.classList.remove('solo');
      row.classList.add('solo'); controls();
    };
    $('detail').append(row);
  });
}
function clearSolo(){
  solo=null;
  document.querySelector('.solo')?.classList.remove('solo');
}
function resume(){
  if(dark||!solo)return;
  clearSolo();playing=playingBeforeSolo;last=performance.now();controls();
}
$('resume').onclick=resume;
// Use the simulator audit for operator feedback only, never to correct the detector.
function patchSummary(score){
  const issues=[];
  const ids=matches=>found.flatMap((f,i)=>matches(f)?[num(i+1)]:[]).join(', ');
  const shared=ids(f=>f.shared);
  const review=ids(f=>!f.ready&&!f.shared);
  if(shared)issues.push('Shared address · excluded '+shared);
  if(review)issues.push('Unverified · excluded '+review);
  if(score.missing)issues.push(score.missing+' missing · check camera visibility');
  if(score.mismatches.length)issues.push('Map mismatch · review '+score.mismatches.map(id=>num(id)).join(', '));
  if(score.extra)issues.push(score.extra+' unmatched · review scan in Setup');
  if(!issues.length)return '';
  return found.filter(f=>f.ready).length+' / '+score.total+' independently mapped. '+issues.join('. ')+'.';
}
// Keep the inspector and camera readings keyed by stage ID even when
// the operator checks the patch in DMX order.
let patchRows=[];
const patchSort=$('patchSort');
function renderPatchRows(){
  if(patchSort)patchSort.disabled=!patchRows.length;
  const indices=patchRows.map((_,i)=>i);
  if(patchSort?.value==='DMX address')
    indices.sort((a,b)=>(found[a].start??Infinity)-(found[b].start??Infinity)||a-b);
  $('rows').innerHTML='';
  for(const i of indices)$('rows').append(patchRows[i]);
}
if(patchSort)patchSort.onchange=renderPatchRows;
function finish(result,restore){
  ({found,frames}=result); scanning=false; playing=!dark;phase=0;last=performance.now();
  if(restore)$('fileStatus').textContent='Show loaded in blackout. Live recall · '+$('launch').value+'. Press Play to start.';
  const score=rig.audit(found);
  patchWarning=patchSummary(score);
  $('meter').value=1;
  $('status').textContent=found.length+' spots located in '+frames+' probes. '+(found.some(f=>f.shared)?'Shared addresses excluded.':score.missing?'Check camera visibility.':score.mismatches.length||score.extra?'Review detected maps.':'Select a spot or row to inspect.');
  $('result').textContent=score.exact+' / '+score.total+' exact maps · '+score.missing+' missing · '+score.mismatches.length+' incorrect maps · '+score.extra+' unmatched detections';
  if($('patchUsage')){
    const {used,longest,start,end}=Show.patchUsage(found);
    const gap=patchWarning?'Incomplete patch. Check exclusions before assigning addresses.':
      longest?'Largest gap · '+start+'–'+end+' ('+longest+' slots)':'No gap';
    $('patchUsage').textContent=used+' / 512 slots detected · '+gap;
  }
  patchRows=found.map((f,i)=>{
    const r=document.createElement('tr');r.tabIndex=0;
    const slots=f.channels.length>1&&f.channels.every((ch,k)=>ch===f.start+k)?
      f.start+'–'+f.channels.at(-1):f.channels.join(', ')||'—';
    const parts=[num(i+1),slots,f.selector?(f.master?'Steps + D':f.ranges.some(r=>r.dynamic)?'Steps + FX':'Steps'):f.type==='W'?'White':f.type.replace(/D$/,' + D'),f.selector?f.ranges.length+' ranges':[...f.map].map(c=>'<span class="chip" style="background:'+colors[c]+'">'+c+'</span>').join(''),f.x+' / '+f.y,f.ready?'<em>Ready</em>':'<span class="warn">'+(f.shared?'Shared':'Review')+'</span>'];
    r.innerHTML=parts.map(v=>'<td>'+v+'</td>').join('');
    const cell=document.createElement('td');cell.className='timing';cell.textContent='—';r.append(cell);
    r.onclick=()=>select(i);
    r.onkeydown=e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return;
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault();
        if(!e.repeat)select(i);
        return;
      }
      // Navigate in displayed order without interrupting an active solo.
      const rows=$('rows').children;
      const next={ArrowUp:r.previousElementSibling,ArrowDown:r.nextElementSibling,
        Home:rows[0],End:rows[rows.length-1]};
      if(!Object.hasOwn(next,e.key))return;
      e.preventDefault();
      next[e.key]?.focus();
    };
    return r;
  });
  renderPatchRows();
  select(Math.max(0,found.findIndex(f=>f.selector)));controls();
}
function scan(restore=false){
  if(restore)dark=true;
  reset();scanning=true;controls();
  const it=Lab.detect((d,t)=>rig.camera(d,+$('noise').value,t));
  $('meter').removeAttribute('value'); $('result').textContent='Checking responses…';
  function batch(){
    const start=performance.now();
    do{
      const step=it.next();
      if(step.done){finish(step.value,restore);return;}
      $('status').textContent=step.value.stage+' · '+step.value.frames+' probes';
    }while(performance.now()-start<12);
    requestAnimationFrame(batch);
  }
  batch();
}
function circle(x,y,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
const addressLabels=$('addressLabels');
let showAddresses=false;
if(addressLabels)addressLabels.onclick=()=>{
  showAddresses=!showAddresses;
  addressLabels.setAttribute('aria-pressed',String(showAddresses));
};
function stageLabel(f,id){
  const address=showAddresses&&!live;
  const text=address?(f.start?'@'+String(f.start).padStart(3,'0'):'@—'):num(id+1);
  return {text,x:f.x*8+(custom()?(address?80:64):0),y:f.y*7+(custom()?7:-69)};
}
function draw(dmx,plan,delta,monitor){
  const units=rig.view(dmx,last);
  const img=rig.camera(dmx,+$('noise').value,last);
  if(monitor)watchTiming(plan,img,delta);
  const raw=sensor.createImageData(160,90);
  for(let p=0,q=0;p<img.length;p+=3,q+=4){
    raw.data[q]=img[p];raw.data[q+1]=img[p+1];raw.data[q+2]=img[p+2];raw.data[q+3]=255;
  }
  sensor.putImageData(raw,0,0);
  ctx.fillStyle='#090e18';ctx.fillRect(0,0,1280,660);
  ctx.beginPath();ctx.strokeStyle='#172130';ctx.lineWidth=1;
  for(let x=0;x<=1280;x+=40){ctx.moveTo(x,0);ctx.lineTo(x,660)}
  for(let y=0;y<=660;y+=40){ctx.moveTo(0,y);ctx.lineTo(1280,y)}
  ctx.stroke();
  if(custom()){
    // An orthographic panel keeps lower rows visible without overlapping beams.
    for(const f of units){
      const x=f.x*8,y=f.y*7;
      const glow=ctx.createRadialGradient(x,y,20,x,y,62);
      glow.addColorStop(0,css(f.rgb));glow.addColorStop(1,'transparent');
      ctx.globalAlpha=.45;circle(x,y,62,glow);ctx.globalAlpha=1;
      circle(x,y,39,'#384459');circle(x,y,36,'#101621');circle(x,y,28,css(f.rgb));
      const id=found.findIndex(h=>Math.hypot(h.x-f.x,h.y-f.y)<2);
      if(id<0)continue;
      const color=!live&&id===chosen?'#80f2cd':'#c1cee0';
      if(!live&&id===chosen){
        ctx.strokeStyle=color;ctx.lineWidth=4;ctx.beginPath();ctx.arc(x,y,44,0,Math.PI*2);ctx.stroke();
      }
      ctx.textAlign='center';ctx.font='bold 21px monospace';ctx.fillStyle=color;
      const label=stageLabel(found[id],id);
      ctx.fillText(label.text,label.x,label.y);
    }
    return;
  }
  for(const y of [104,244]){
    ctx.strokeStyle='#384459';ctx.lineWidth=3;ctx.beginPath();
    for(let x=40;x<1240;x+=40){ctx.moveTo(x,y);ctx.lineTo(x+20,y+20);ctx.lineTo(x+40,y)}
    for(const t of [y,y+20]){ctx.moveTo(40,t);ctx.lineTo(1240,t)}
    ctx.stroke();
  }
  for(const f of units){
    const x=f.x*8,y=f.y*7,rgb=css(f.rgb);
    ctx.fillStyle='#3b485d';ctx.fillRect(x-5,y-55,10,55);
    ctx.globalCompositeOperation='lighter';
    const gradient=ctx.createLinearGradient(x,y,x,610);
    gradient.addColorStop(0,rgb);gradient.addColorStop(1,'black');
    ctx.globalAlpha=.45;ctx.fillStyle=gradient;ctx.beginPath();ctx.moveTo(x-16,y);ctx.lineTo(x+16,y);ctx.lineTo(x+100,610);ctx.lineTo(x-100,610);ctx.fill();
    ctx.save();ctx.translate(x,594);ctx.scale(1,.17);
    const pool=ctx.createRadialGradient(0,0,0,0,0,116);pool.addColorStop(0,rgb);pool.addColorStop(1,'black');circle(0,0,116,pool);ctx.restore();
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  for(const f of units){
    const x=f.x*8,y=f.y*7;
    circle(x,y,30,'#49566c');circle(x,y,27,'#111721');circle(x,y,19,css(f.rgb));
  }
  found.forEach((f,i)=>{
    const x=f.x*8,y=f.y*7;
    const color=f.shared?'#ffc276':!live&&i===chosen?'#80f2cd':'#ecf0fa';
    ctx.strokeStyle=color;ctx.lineWidth=!live&&i===chosen?5:1;ctx.beginPath();ctx.arc(x,y,36,0,7);ctx.stroke();
    ctx.textAlign='center';ctx.font='bold 22px monospace';ctx.fillStyle=color;
    const label=stageLabel(f,i);
    ctx.fillText(label.text,label.x,label.y);
  });
}
// Keep target timing separate from measured drift and per-light correction.
let schedulePlan=null,scheduleChoice=-1;
function showSchedule(plan,effect){
  const panel=$('schedule');
  if(!panel||live)return;
  if(schedulePlan===plan&&scheduleChoice===chosen)return;
  schedulePlan=plan;scheduleChoice=chosen;
  panel.hidden=!frames||effect==='All on'||!plan.cues.length;
  const rows=$('scheduleRows');
  rows.innerHTML='';
  if(panel.hidden)return;
  const groups=new Map();
  for(const {f,center} of plan.cues){
    const ms=Math.round(center*plan.duration);
    if(!groups.has(ms))groups.set(ms,[]);
    groups.get(ms).push(found.indexOf(f));
  }
  const times=[...groups.keys()].sort((a,b)=>a-b);
  let previous=times.at(-1)-Math.round(plan.duration);
  for(const ms of times){
    const row=document.createElement('tr');
    const ids=groups.get(ms).sort((a,b)=>a-b);
    if(ids.includes(chosen))row.className='active';
    for(const value of [ms+' ms',(ms-previous)+' ms',ids.map(i=>num(i+1)).join(', ')]){
      const cell=document.createElement('td');
      cell.textContent=value;row.append(cell);
    }
    rows.append(row);
    previous=ms;
  }
}
function showBeat(plan,enabled){
  const strip=$('beatStrip');
  const count=enabled?plan.count:0;
  if(strip.children.length!==count){
    strip.replaceChildren();
    for(let i=1;i<=count;i++){
      const cell=document.createElement('span');
      cell.textContent=i;
      strip.append(cell);
    }
  }
  const active=Math.floor(phase*count);
  for(let i=0;i<count;i++)strip.children[i].classList.toggle('current',i===active);
}
// Solo bypasses the chase renderer. Guard both entry and return using
// the last selector and dimmer actually sent to each simulated wheel.
function guardPreview(output,now){
  let waiting=false;
  for(const f of found){
    if(!f.ready||!f.selector||!f.master)continue;
    const wheel=previewWheels.get(f)??{slot:output[f.selector],lit:false,until:0};
    if(solo||wheel.returning){
      // Keep unrelated wheels parked while their dimmers are closed.
      if(solo&&f!==found[chosen])output[f.selector]=wheel.slot;
      if(output[f.selector]!==wheel.slot){
        if(wheel.lit||now<wheel.until)output[f.selector]=wheel.slot;
        else wheel.until=now+wheelTravelMs;
        output[f.master]=0;
        waiting=true;
      }else if(now<wheel.until){
        output[f.master]=0;
        waiting=true;
      }else if(!solo)wheel.returning=false;
      if(solo)wheel.returning=true;
    }else wheel.until=states.get(f.selector)?.until??0;
    wheel.slot=output[f.selector];
    wheel.lit=output[f.master]>0;
    previewWheels.set(f,wheel);
  }
  return waiting;
}
function wheelStatus(now){
  if(!frames||!states.size)return '';
  if(solo)return 'Solo preview · automatic colour changes paused.';
  const queued=[],settling=[];
  let canMute=true,canDim=true;
  for(let i=0;i<found.length;i++){
    const f=found[i];
    if(!f.selector||!f.ready)continue;
    const state=states.get(f.selector);
    if(!state)continue;
    if(f.master&&state.until>now)settling.push(num(i+1));
    if(!state.pending)continue;
    queued.push(num(i+1));
    if(f.master)canMute=false;
    else if(!Number.isInteger(f.off))canDim=canMute=false;
  }
  const messages=[];
  if(queued.length){
    messages.push('Colour queued · '+queued.join(', ')+'.');
    if(!canDim)messages.push('Use Blackout to reset held colours.');
    else if(canMute)messages.push('Wait for a dark gap or use Mute steps.');
    else messages.push('Wait for a dark gap or lower master to 0%.');
  }
  if(settling.length)messages.push('Dimmer closed for colour change · '+settling.join(', ')+'.');
  return messages.join(' ')||'Stepped colours stay fixed while lit. Separate dimmers follow the chase.';
}
function loop(t){
  if(t-last>32){
    if(taps.length&&t-taps.at(-1)>Lab.tapTimeoutMs){
      taps.length=0;
      updateTapFeedback();
    }
    const mix=mixDriver && frames ? mixDriver() : null;
    const bpm=mix?.bpm??Math.max(60,Math.min(200,$('bpm').valueAsNumber||174));
    // A delayed render skips missed frames, but the transport must keep
    // elapsed musical time. Camera calibration discards gaps separately.
    const delta=t-last;
    if(mix)beat=mix.beat;
    const launched=tickBeat(mix?0:delta,bpm);
    const effect=$('effect').value,timing=$('timing').value;
    const plan=currentPlan(effect,timing,bpm);
    const axisUnit=effect==='Horizontal'?'column':'row';
    const unit=plan.unit||(plan.paired?'group':custom()?axisUnit:'step');
    const pace=!frames||effect==='All on'?'':timing==='Rhythmic'?Math.round(60000/bpm)+' ms / '+unit:'4.5 s / pass';
    if($('pace').textContent!==pace)$('pace').textContent=pace;
    const level=+$('master').value;
    const monitor=!mix && level>0 && playing && !dark && !solo && effect!=='All on' && plan.cues.length>0;
    const key=[effect,timing,bpm,reversed,$('policy').value,$('palette').value,monitor,level,muteSteps].join('/');
    if(key!==signature){signature=key;clearTiming()}
    else if(monitor&&delta>100)interruptTiming(delta,plan);
    if(!monitor)$('sync').textContent=mix?'Timing measurement paused during mix playback.':frames&&level===0?'Raise master brightness to measure timing.':frames?'Play a chase to measure timing.':'Scan a rig to measure the chase.';
    if(mix){
      const elapsed=timing==='Rhythmic'?
        (beat-(mixOrigin?.beat??0)+.5)/plan.count:
        (mix.time-(mixOrigin?.time??0))*1000/plan.duration;
      phase=(elapsed%1+1)%1;
    }
    else if(playing && !launched)phase=(phase+delta/plan.duration)%1;
    showSchedule(plan,effect);
    showBeat(plan,frames && !solo && !dark && effect!=='All on' && timing==='Rhythmic');
    last=t;
    const outputPercent=level*(mix?.gain??1);
    const mood=liveMood()?.frame(found,playing&&!dark&&!solo?delta/1000:0);
    moodPanel?.tick();
    const options={plan,advance,states,mood,layer:mix?.layer,settleMs:wheelTravelMs,outputPercent,muteSteps,now:t,policy:$('policy').value,palette:$('palette').value};
    const dmx=solo|| (frames?Lab.render(found,phase,effect,options):Lab.slots().fill(138,1));
    if(dark){dmx.fill(0);states.clear();}
    if(delays.size && monitor){
      // Capture once before applying any delay. Each light reads its own
      // channels from the closest original frame on the same clock.
      history.push({time:t,frame:dmx.slice()});
      const oldest=t-Math.max(...delays.values());
      while(history.length>1 && history[1].time<=oldest)history.shift();
      for(const [fixture,ms] of delays){
        const target=t-ms;
        const sample=history.reduce((best,item)=>
          Math.abs(item.time-target)<Math.abs(best.time-target)?item:best);
        for(const ch of fixture.channels)dmx[ch]=sample.frame[ch];
      }
    }
    const output=frames&&!dark?Lab.applyMaster(found,dmx,outputPercent,muteSteps):dmx;
    const waiting=frames&&!dark&&guardPreview(output,t);
    const message=waiting?'Dimmer closed for solo wheel travel.':wheelStatus(t);
    if($('cue').textContent!==message)$('cue').textContent=message;
    if(frames&&!live)inspectOutput(output);
    draw(output,plan,delta,monitor);
  }
  requestAnimationFrame(loop);
}
$('stage').onclick=e=>{
  if(live)return;
  const r=e.target.getBoundingClientRect();
  const x=(e.clientX-r.left)*1280/r.width,y=(e.clientY-r.top)*660/r.height;
  const i=found.findIndex((f,id)=>{
    if(Math.hypot(x-f.x*8,y-f.y*7)<48)return true;
    const label=stageLabel(f,id);
    return Math.abs(x-label.x)<=label.text.length*7+6&&Math.abs(y-label.y+7)<=17;
  });
  if(i>=0)select(i);
};
$('policy').onchange=$('palette').onchange=$('effect').onchange=$('timing').onchange=()=>{stopRehearsal();controls()};
// Manual tempo corrections keep the current phase and queued beat number.
// Generated mix pages use their own clock and may predate these buttons.
const tempoButtons=[[$('halfTempo'),.5],[$('doubleTempo'),2]];
function updateTempoButtons(){
  const input=$('bpm');
  for(const [button,factor] of tempoButtons){
    if(!button)continue;
    const bpm=input.valueAsNumber;
    const target=Math.round(bpm*factor);
    button.hidden=!!mixDriver;
    button.disabled=input.disabled||!Number.isFinite(bpm)||bpm<60||bpm>200||target<60||target>200;
    const action=factor===2?'Double BPM':'Halve BPM';
    button.title=button.disabled?action+' · Requires a result from 60 to 200 BPM':action+' to '+target;
    button.setAttribute('aria-label',button.title);
  }
}
for(const [button,factor] of tempoButtons){
  if(button)button.onclick=()=>{
    $('bpm').value=Math.round($('bpm').valueAsNumber*factor);
    $('bpm').onchange();
  };
}
$('bpm').oninput=updateTempoButtons;
function updateTapFeedback(){
  const tap=$('tap');
  if(tap.disabled)taps.length=0;
  const progress=taps.length>0&&taps.length<3?'Tap '+taps.length+'/3':'';
  tap.textContent=progress||'Tap tempo';
  $('midiPads').children[8].textContent=mixDriver?'Tap · Mix clock':
    tap.disabled&&frames?'Tap · Rhythmic only':progress||'Tap';
}
$('tap').onclick=()=>{
  const tempo=Lab.tapTempo(taps,performance.now());
  if(tempo){$('bpm').value=tempo;updateTempoButtons()}
  updateTapFeedback();
};
$('first').onclick=()=>{
  const plan=currentPlan($('effect').value,'Rhythmic',+$('bpm').value);
  stopRehearsal();cancelLaunch();beat=0;showRecallClock();
  phase=.5/plan.count;
  last=performance.now();
  clearTiming();
};
$('bpm').onchange=()=>{
  taps.length=0;updateTapFeedback();
  $('bpm').value=Math.max(60,Math.min(200,Math.round($('bpm').valueAsNumber||174)));
  updateTempoButtons();
};
$('scan').onclick=()=>scan();
$('shuffle').onclick=()=>{seed=(seed+1)>>>0;reset()};
$('scenario').onchange=$('noise').onchange=reset;
$('play').onclick=()=>{stopRehearsal();clearSolo();dark=false;playing=!playing;last=performance.now();controls()};
$('off').onclick=()=>{
  stopRehearsal();states.clear();previewWheels.clear();clearSolo();dark=true;playing=false;
  if(bankEdit){bankEdit=null;$('presetStatus').textContent='Pad edit cancelled by blackout.'}
  controls();
};
function showSettings(){
  const playback={...currentLook(),bpm:Math.max(60,Math.min(200,Math.round($('bpm').valueAsNumber||174)))};
  return {version:1,mood:moodSettings??undefined,wheelTravelMs,name:showName||undefined,playback,presets,mixPads,recall:$('launch').value,levels:{master:+$('master').value,muteSteps},simulationOnly:true,seed,array:custom()?array:undefined,scenario:$('scenario').value,noise:+$('noise').value};
}
$('save').onclick=()=>{
  const a=document.createElement('a');
  const data={...showSettings(),width:160,height:90,frames,found};
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  a.download=Show.filename(showName,seed);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  savedBank=bankKey();
  if(previousShow&&bankKey(previousShow.presets,previousShow.mixPads)===savedBank)previousSavedBank=savedBank;
  updateBankWarning();
  $('fileStatus').textContent='Download requested. Check that '+a.download+' was saved.';
};
$('load').onclick=()=>$('file').click();
$('file').onchange=()=>readShowFile($('file'),false);
if($('importLooks')){
  $('importLooks').onclick=()=>$('looksFile').click();
  $('looksFile').onchange=()=>readShowFile($('looksFile'),true);
}
async function readShowFile(input,looksOnly){
  const file=input.files[0];
  input.value='';
  if(!file||live||scanning||loading)return;
  const patch=found;
  loading=true;controls();
  try{
    if(file.size>1_000_000)throw new Error('Show file exceeds 1 MB');
    const contents=await file.text();
    if(patch!==found)return;
    const show=Show.parse(contents);
    if(looksOnly){
      if(!frames||bankEdit)throw Error('Finish rig setup and try importing looks again.');
      if(!show.presets?.some(Boolean))throw Error('No saved looks in this show. Current bank unchanged.');
      previousShow=Show.parse(JSON.stringify(showSettings()));
      previousSavedBank=savedBank;
      // Both arrays are replaced below. Keep their original references for
      // a bank-only undo without rescanning or touching the running chase.
      priorBank={presets,mixPads,lastStore};
      presets=show.presets;
      mixPads=Show.mixPads(show.mixPads);
      lastStore=null;
      currentSlot=-1;
      $('presetStatus').textContent='Imported bank. Recall a pad to change the current look.';
      $('fileStatus').textContent=presets.filter(Boolean).length+' looks imported. Switch back restores the prior show in blackout.';
    }else switchShow(show);
  }catch(err){
    if(patch!==found)return;
    $('fileStatus').textContent=err instanceof SyntaxError?'Invalid JSON. Select a saved show.':err.message;
  }finally{
    if(patch===found){loading=false;controls()}
  }
}
// Keep one prior settings snapshot in memory. Never restore output bytes,
// the running transport, or a patch without a new virtual scan.
function switchShow(show){
  const checkpoint=show===previousShow?previousSavedBank:null;
  previousShow=Show.parse(JSON.stringify(showSettings()));
  previousSavedBank=savedBank;
  loadShow(show,checkpoint);
}
if($('previousShow'))$('previousShow').onclick=()=>{
  if(previousShow&&!loading&&!scanning&&!live)switchShow(previousShow);
};
function loadShow(show,checkpoint=null){
    setMood(show.mood);
    priorBank=null;
    lastStore=null;
    presets=show.presets||Array(8).fill(null);
    mixPads=Show.mixPads(show.mixPads);
    savedBank=checkpoint??bankKey();
    $('launch').value=show.recall??'Now';
    $('master').value=show.levels?.master??100;
    muteSteps=show.levels?.muteSteps??false;
    wheelTravelMs=show.wheelTravelMs??300;
    showName=show.name??'';
    if($('showName'))$('showName').value=showName;
    seed=show.seed;
    $('scenario').value=show.scenario;
    $('noise').value=show.noise;
    if(show.array)Object.assign(array,{addressOrder:undefined,firstAddress:undefined,packed:undefined,rowTypes:undefined,independentRows:undefined},show.array);
    paletteLocked=false;
    applyLook(show.playback);
    scan(true);
}
reset();requestAnimationFrame(loop);

// Existing local rehearsal pages also load this script from the desk folder.
if(document.head){
  for(const src of ['help.js','mood.js','mood-desk.js']){
    const script=document.createElement('script');
    script.async=false;
    script.src=src;
    document.head.append(script);
  }
}
