'use strict';
(()=>{
  const el=id=>document.getElementById(id),real=()=>el('mode').value==='real',auto=()=>el('method').value==='auto';
  const view=el('view').getContext('2d'),video=el('video'),device=el('device');
  const buffer=document.createElement('canvas');
  buffer.width=160;buffer.height=90;
  const camera=buffer.getContext('2d',{willReadFrequently:true});
  const demo=[{start:1,map:'RGB',x:128,y:47},{start:4,map:'GRB',x:30,y:55},{start:7,map:'BRG',x:77,y:28}];
  const palette={Red:[1,0,0],Green:[0,1,0],Blue:[0,0,1],White:[1,1,1]};
  let session=null,epoch=0,stream=null,cameraOpening=false,cameraRequest=0,fresh=0,points=[],playing=false,scanning=false,pending=false;
  let reference=null,loading=false;
  const message=text=>el('message').textContent=text;
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function post(path,body,keepalive=false){
    const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive});
    const data=await response.json();
    if(!response.ok)throw Error(data.error);
    return data;
  }
  const tips={
    journey:'Choose a repeating two or three colour blend. Use Fine tune to change the duration.',
    hold:'Shift+L locks or resumes the palette. The chase keeps moving.',
    tempo:'Choose the BPM range that fits the music. Changing range restarts automatic tempo detection.',
    holdBpm:'Keep the current tempo through breaks. Silence still dims the demo lights.',
    sync:'Beat sync waits in darkness for a measured beat. Free runs independently of audio.',
    master:'Adjust playback within the test limit. Scan levels stay fixed.',
    listen:'Use your mixer or microphone locally without playing the sound back.',
    recall:'Restore the last saved rig in blackout. Review and check its positions before playback.',
    help:'With Help on, hover over a control or focus it with Tab. Click Help again to hide tips.',
    dark:'Disarm the bench and request dark frames. If the network fails, use the independent blackout.',
    mode:'Demo uses simulated lamps. Art-Net can send real output after you arm the bench.',
    host:'Enter the verified IP address of the DMXking node on the same network.',
    universe:'Enter the universe shown by DMXking. The bench subtracts one for Art-Net.',
    method:'Find direct channels tests each approved slot. Locate known fixtures tests each supplied map together.',
    first:'First verified direct intensity or colour slot. Never scan unknown control channels.',
    last:'Last slot, inclusive. Up to 25 direct slots per scan.',
    patch:'Enter one fixture per line, starting with its address and then its channel order.',
    approved:'Confirm the physical patch, private test line and independent blackout before arming.',
    arm:'Prepare the selected rig in darkness. Check that real fixtures are dark before testing.',
    probe:'Light the first slot or known fixture for two seconds to check the signal path.',
    scan:'Compare two dark and lit camera samples per test. Keep the camera still.',
    saveMap:'Save the confirmed channel maps and positions locally. No camera images or network settings are included.',
    loadMap:'While disarmed, load a patch for this mode and recheck the positions.',
    device:'Select the camera facing the rig. Stop the current camera to switch devices.',
    camera:'Start or stop local video capture. No video leaves the browser.',
    refresh:'Update the list after connecting a camera or enabling Continuity Camera.',
    cycleSeconds:'Set the time for one full chase. The palette keeps its own fade time.',
    cycleBeats:'One chase takes this many beats. During synced playback the new length starts at the next cycle.',
    travel:'Quick sends the wave across early. Long uses most of the cycle. The next cycle starts on time.',
    pulseWidth:'Narrow isolates each peak. Wide overlaps adjacent lights without changing the tempo.',
    floor:'Keep a low glow between peaks. Zero allows full darkness at the bottom of the pulse.',
    resetChase:'Restore Classic travel, Classic width and 8% background without changing the pattern or colours.',
    play:'Review the map first. Start the selected look and change colour or pattern while playing.',
    Reverse:'Sweep from right to left.',
    Inward:'Both edges move toward the centre.',
    Pulse:'All mapped lamps breathe together.',
    Alternating:'Odd and even columns take turns.',
    saveRoom:'Remember demo positions in all three dimensions in this browser. No camera or output settings are saved.',
    undoRoom:'Restore the last saved room, or the initial example if none was saved.',
    defaultRoom:'Try the original demo layout. Your saved room stays available until you save again.',
    'To right':'Sweep from left to right across the floor plan.',
    'To left':'Sweep from right to left across the floor plan.',
    'To walls':'Start along the room centre line and spread toward both side walls.',
    'To centre':'Sweep inward from both walls, pairing mounts equally far from the centre line.',
    Expand:'Pulse from the nearest mount to the farthest, measured from stage centre at floor level.',
    Contract:'Pulse from the farthest mount back toward stage centre.',
    'Rear left':'Sweep from the right at the stage to the left at the rear of the floor plan.',
    'Stage right':'Sweep from the left at the rear to the right at the stage on the floor plan.',
    'Rear right':'Sweep across the floor plan from the left at the stage toward the right at the rear.',
    'Stage left':'Reverse the floor sweep from the right at the rear toward the left at the stage.',
    'Rear climb':'Sweep diagonally up toward the rear using depth and height together.',
    'Stage climb':'Sweep from low at the rear toward high stage lights.',
    'Rear dive':'Sweep from high at the stage down toward the rear.',
    'Stage dive':'Reverse the diagonal sweep down toward the stage.',
    Rise:'Pulse from low to high using simulated mounting heights.',
    Fall:'Pulse from high to low using simulated mounting heights.',
    'To rear':'Travel from the nearest row to the back of the room. Demo only.',
    'To stage':'Travel from the farthest row toward the stage. Demo only.',
    Horizontal:'Move a soft pulse across the rig from left to right.',
    Upward:'Move the pulse from the bottom of the camera view up.',
    Vertical:'Move the pulse from the top of the camera view down.',
    Pairs:'Move from the centre towards both edges in mirrored pairs.',
    Wash:'Keep the mapped fixtures at a steady level.'
  };
  const tip=el('tip'),help=el('help');
  let activeTip;
  function dismiss(){
    if(activeTip){
      const ids=(activeTip.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!=='tip');
      if(ids.length)activeTip.setAttribute('aria-describedby',ids.join(' '));
      else activeTip.removeAttribute('aria-describedby');
    }
    activeTip=null;tip.hidden=true;
  }
  function explain(event){
    const target=event.target.closest('button,input,select,textarea,[data-tip]');
    if(!target||help.getAttribute('aria-pressed')!=='true')return;
    const reason=target.disabled&&({play:'playHint',arm:'guide',scan:'guide',tapBeat:'syncHint',holdBpm:'syncHint'})[target.id];
    const release=target.id==='holdBpm'&&target.getAttribute('aria-pressed')==='true';
    const detail=release?'Return to automatic tempo tracking. The chase may pause while the beat aligns.':
      reason?el(reason).textContent:target.dataset.tip||tips[target.id];
    if(!detail)return;
    dismiss();activeTip=target;
    const description=target.getAttribute('aria-describedby');
    target.setAttribute('aria-describedby',description?description+' tip':'tip');
    tip.textContent=detail;
    if(target===help&&document.body.dataset.page==='live'){
      const shortcuts=Array.from(el('liveJump').querySelectorAll('[aria-keyshortcuts]:not([hidden])'),
        button=>button.getAttribute('aria-keyshortcuts').replace('Shift+','')+' '+button.textContent);
      shortcuts.push('L '+el('hold').textContent);
      if(!flipChase.hidden)shortcuts.push('D Flip direction');
      if(!el('tapBeat').disabled)shortcuts.push('T Tap tempo');
      const guide=document.createElement('div');
      guide.className='keyGuide';
      guide.textContent='Hold Shift outside input fields and press '+shortcuts.join(' · ')+'.';
      guide.textContent+=' On palette, chase and beam cards, use arrows to browse and A to focus the active card in this group.';
      tip.append(guide);
    }
    tip.hidden=false;
    const rect=target.getBoundingClientRect();
    tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,rect.left))+'px';
    // On phones the Live shortcuts wrap onto a second sticky row.
    const top=document.querySelector('body > header').getBoundingClientRect().bottom+6;
    const limit=innerHeight-tip.offsetHeight-6;
    const preferred=rect.bottom+6<=limit?rect.bottom+6:rect.top-tip.offsetHeight-6;
    tip.style.top=Math.max(top,Math.min(limit,preferred))+'px';
  }
  help.onclick=()=>{
    const on=help.getAttribute('aria-pressed')!=='true';
    help.setAttribute('aria-pressed',String(on));
    help.textContent=on?'Help on':'? Help';
    if(on)explain({target:help});
  };
  for(const name of ['pointerover','focusin'])document.addEventListener(name,explain);
  for(const name of ['pointerout','focusout','click'])document.addEventListener(name,dismiss,true);
  window.addEventListener('scroll',dismiss,true);
  window.addEventListener('resize',dismiss);
  const roomKey='selecta.demo.room.v1';
  let savedRoom=null,roomWarning='';
  try{
    const raw=localStorage.getItem(roomKey);
    savedRoom=Bench.demoRoom(raw);
    if(raw!==null&&!savedRoom)roomWarning='Invalid saved room. Using the example.';
  }catch{roomWarning='Local storage unavailable. Changes are temporary.'}
  const initialRoom=savedRoom||Bench.demoRoom();
  const depthByAddress=new Map(initialRoom.map(([id,d])=>[id,d]));
  const heightByAddress=new Map(initialRoom.map(([id,,h])=>[id,h]));
  const acrossByAddress=new Map(initialRoom.map(([id,,,x])=>[id,x]));
  function roomData(){
    return [...depthByAddress].map(([id,d])=>[id,d,heightByAddress.get(id),acrossByAddress.get(id)]);
  }
  const roomHistory=[],roomRedo=[];
  let dragPointer=null,dragRecorded=false;
  function rememberRoom(){
    if(dragPointer!==null&&dragRecorded)return;
    roomRedo.length=0;
    roomHistory.push(roomData());
    if(roomHistory.length>20)roomHistory.shift();
    if(dragPointer!==null)dragRecorded=true;
  }
  function showOverlap(){
    const note=el('roomOverlap');
    const rows=roomData(),choices=el('overlapChoices');
    note.textContent=Bench.overlapHint(rows,elevation);
    const ids=Bench.overlapGroups(rows,elevation).flatMap(group=>group.map(row=>row[0]));
    if(choices.dataset.ids!==ids.join(',')){
      choices.dataset.ids=ids.join(',');
      choices.hidden=!ids.length;
      choices.replaceChildren();
      for(const id of ids){
        const button=document.createElement('button');
        button.textContent='Edit '+id;
        button.dataset.tip='Bring this marker forward. Drag it or use arrow keys to move it.';
        button.onclick=()=>markers.get(id).focus({preventScroll:true});
        choices.append(button);
      }
    }
    note.hidden=!note.textContent;
  }
  function mountMoves(id,d,h,x){
    const moves=[];
    for(const [delta,negative,positive] of [
      [x-acrossByAddress.get(id),'left','right'],
      [d-depthByAddress.get(id),'toward stage','toward rear'],
      [h-heightByAddress.get(id),'down','up']
    ])if(delta)moves.push(Math.abs(delta)+' m '+(delta<0?negative:positive));
    return moves;
  }
  function roomStatus(){
    showOverlap();
    el('undoMove').disabled=!roomHistory.length;
    el('redoMove').disabled=!roomRedo.length;
    const data=JSON.stringify(roomData()),example=JSON.stringify(Bench.demoRoom());
    let layoutName=data===example?'Example':'Custom';
    for(const [id,rows] of Object.entries(layouts)){
      const matches=data===JSON.stringify(rows);
      el(id).setAttribute('aria-pressed',String(matches));
      if(matches)layoutName=el(id).textContent;
    }
    el('roomLayoutName').textContent=layoutName;
    const changed=data!==JSON.stringify(savedRoom||Bench.demoRoom());
    if(savedRoom&&!changed)roomWarning='';
    el('roomStatus').textContent=roomWarning||(changed?'Unsaved room changes.':savedRoom?'Room saved in this browser.':'Example room · demo only');
    updateAlignment();
    const left=Bench.mirrorRoom(roomData(),'left'),right=Bench.mirrorRoom(roomData(),'right');
    el('mirrorLeft').disabled=!left||JSON.stringify(left)===data;
    el('mirrorRight').disabled=!right||JSON.stringify(right)===data;
    el('mirrorHint').textContent=!left||!right?'Move a lamp onto the source side to mirror from it.':
      JSON.stringify(left)===data?'The mounts are symmetrical.':'';
    el('undoRoom').disabled=!changed;
    const review=el('revertReview');
    review.hidden=!changed;
    if(changed){
      const changes=(savedRoom||Bench.demoRoom()).map(([id,d,h,x])=>{
        const moves=mountMoves(id,d,h,x);
        return moves.length?'Light '+id+' · '+moves.join(' · '):'';
      }).filter(Boolean);
      el('revertMoves').textContent=changes.join('\n');
      el('revertSummary').textContent='Preview before reverting · '+changes.length+(changes.length===1?' light':' lights');
    }else review.open=false;
    el('defaultRoom').disabled=data===example;
    updateRoomSave();
  }
  function setRoom(rows,record=true){
    if(record)rememberRoom();
    for(const [id,d,h,x] of rows){acrossByAddress.set(id,x);depthByAddress.set(id,d);heightByAddress.set(id,h)}
    roomView(elevation,false);showSteps();roomStatus();
  }
  for(const side of ['left','right']){
    el(side==='left'?'mirrorLeft':'mirrorRight').onclick=()=>{
      const mirrored=Bench.mirrorRoom(roomData(),side);
      if(mirrored&&!real())setRoom(mirrored);
    };
  }
  el('undoMove').onclick=()=>{
    if(real()||!roomHistory.length)return;
    roomRedo.push(roomData());
    setRoom(roomHistory.pop(),false);
  };
  el('redoMove').onclick=()=>{
    if(real()||!roomRedo.length)return;
    roomHistory.push(roomData());
    setRoom(roomRedo.pop(),false);
  };
  // Address, depth, height and distance from the left wall, in metres.
  const layouts={
    trussRoom:[[1,1,4,9],[4,1,4,1],[7,1,4,5]],
    rearRoom:[[1,1,4,5],[4,18,3,1],[7,18,3,9]],
    staggerRoom:[[1,1,4,9],[4,10,7,1],[7,19,1,5]],
    towerRoom:[[1,2,1,5],[4,2,4,5],[7,2,7,5]]
  };
  for(const [id,rows] of Object.entries(layouts)){
    el(id).onclick=()=>{
      if(real())return;
      roomView(id==='towerRoom');
      if(JSON.stringify(roomData())!==JSON.stringify(rows))setRoom(rows);
    };
  }
  el('defaultRoom').onclick=()=>setRoom(Bench.demoRoom());
  el('undoRoom').onclick=()=>setRoom(savedRoom||Bench.demoRoom());
  el('saveRoom').onclick=()=>{
    if(updateRoomSave())return;
    const data=roomData();
    try{
      localStorage.setItem(roomKey,JSON.stringify(data));
      savedRoom=data;roomWarning='';
    }catch{roomWarning='Could not save this room. Changes are temporary.'}
    roomStatus();
  };
  const roomPatterns=['To rear','To stage','Rise','Fall','Rear climb','Stage dive','Stage climb','Rear dive','To right','To left','To walls','To centre','Expand','Contract','Rear right','Stage left','Rear left','Stage right'];
  const roomPattern=()=>roomPatterns.includes(el('effect').value);
  let elevation=false;
  const refreshRows=[];
  function roomView(up,keepDraft=true){
    elevation=up;
    el('planView').setAttribute('aria-pressed',String(!up));
    el('heightView').setAttribute('aria-pressed',String(up));
    el('topEdge').textContent=up?'CEILING':'STAGE';
    el('bottomEdge').textContent=up?'FLOOR':'REAR';
    el('topValue').textContent=up?'10 m':'0 m';
    el('bottomValue').textContent=up?'0 m':'20 m';
    for(const refresh of refreshRows)refresh(keepDraft);
    previewMount();
    showOverlap();
  }
  el('heightView').onclick=()=>roomView(true);
  el('planView').onclick=()=>roomView(false);
  function spatialPoints(source=points,room=roomPattern()){
    if(real()||!room)return source;
    return source.map(p=>({...p,across:acrossByAddress.get(p.start),depth:depthByAddress.get(p.start),height:heightByAddress.get(p.start)}));
  }
  const floorLanes=el('floorLanes'),markers=new Map();
  let selectedMount=depthByAddress.keys().next().value;
  const coordinates=['editX','editZ','editY'].map(el);
  const mountLeft=x=>'calc('+x*10+'% + '+(20-4*x)+'px)';
  const mountTop=v=>(elevation?100-v*10:v*5)+'%';
  let draftTiming=[];
  function renderDraftTiming(seconds){
    const label=v=>seconds?(v*seconds).toFixed(2)+'s':Math.round(v*1000)/10+'%';
    const changes=draftTiming.flatMap(({start,from,to})=>label(from)===label(to)?[]:
      ['Light '+start+' '+label(from)+' → '+label(to)]);
    const output=el('draftPeaks');
    output.hidden=!changes.length;
    const text=changes.length?'Peak timing · '+changes.join(' · '):'';
    if(output.textContent!==text)output.textContent=text;
  }
  function updateRoomSave(){
    const values=[acrossByAddress,depthByAddress,heightByAddress];
    const issue=el('coordinateIssue'),fix=el('fixCoordinate');
    const index=coordinates.findIndex(field=>!field.validity.valid);
    issue.hidden=fix.hidden=index<0;
    if(index>=0){
      const field=coordinates[index],axis=['Across','Depth','Height'][index];
      const min=Number(field.min),max=Number(field.max),step=Number(field.step);
      issue.textContent=axis+' needs a value from '+min+' to '+max+' m in '+step+' m steps.';
      const entered=field.valueAsNumber;
      const next=Number.isFinite(entered)?Math.max(min,Math.min(max,Math.round(entered/step)*step)):values[index].get(selectedMount);
      fix.textContent=(Number.isFinite(entered)?'Use ':'Restore ')+axis+' · '+next+' m';
      fix.onclick=()=>{
        field.value=next;
        previewMount();
        field.focus({preventScroll:true});
      };
    }
    const pending=coordinates.some((field,i)=>!field.validity.valid||field.valueAsNumber!==values[i].get(selectedMount));
    const review=el('reviewCoordinates');
    review.hidden=!pending;
    if(pending)review.textContent='Review light '+selectedMount+' before saving';
    el('saveRoom').disabled=pending||!!savedRoom&&JSON.stringify(roomData())===JSON.stringify(savedRoom);
    return pending;
  }
  el('reviewCoordinates').onclick=()=>{
    el('editMount').open=true;
    const target=coordinates.find(field=>!field.validity.valid)||el('placeMount');
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'center'});
  };
  function previewMount(){
    updateRoomSave();
    const ring=el('draftMount');
    const [x,d,h]=coordinates.map(field=>field.valueAsNumber);
    const axis=elevation?h:d;
    const valid=el('editMount').open&&coordinates.every(field=>field.validity.valid);
    // Include changes along the axis hidden in the current projection.
    const shift=el('draftShift');
    const moves=valid?mountMoves(selectedMount,d,h,x):[];
    shift.hidden=!moves.length;
    shift.textContent=moves.length?'Move light '+selectedMount+' · '+moves.join(' · '):'';
    const draftOrder=el('draftOrder');
    draftOrder.hidden=!moves.length||!roomPattern()||real();
    const draftPeaks=el('draftPeaks');
    draftPeaks.hidden=true;
    if(!draftOrder.hidden){
      const style=el('effect').value;
      const current=spatialPoints(points.length?points:demo,true);
      const draft=current.map(p=>p.start===selectedMount?{...p,across:x,depth:d,height:h}:p);
      const sequence=rig=>addressOrder(rig,Bench.steps(rig,style)).join(' → ');
      const next=sequence(draft);
      // Compare the entire row because moving an endpoint rescales the sweep.
      const peaks=rig=>Bench.peakPhases(rig,style,travel.value);
      const before=peaks(current),after=peaks(draft);
      draftTiming=current.map(({start},i)=>({start,from:before[i],to:after[i]}));
      renderDraftTiming(timedPeaks&&peakDuration());
      draftOrder.textContent=style+' after move · '+next+(next===sequence(current)?' (same order)':'');
    }
    const note=el('draftOverlap');
    note.hidden=true;
    if(valid){
      const others=roomData().filter(([id,z,y,left])=>id!==selectedMount&&left===x&&(elevation?y:z)===axis);
      const exact=others.filter(([,z,y])=>z===d&&y===h);
      if(others.length){
        const matches=exact.length?exact:others;
        note.textContent='Draft overlaps light '+matches.map(row=>row[0]).join(' and ')+
          (exact.length?' in all three dimensions.':' in this view only. Check '+(elevation?'Depth':'Height')+'.');
        note.hidden=false;
      }
    }
    ring.hidden=!valid||
      (x===acrossByAddress.get(selectedMount)&&axis===(elevation?heightByAddress:depthByAddress).get(selectedMount));
    if(ring.hidden)return;
    ring.style.left=mountLeft(x);
    ring.style.top=mountTop(axis);
  }
  for(const field of coordinates)field.oninput=previewMount;
  el('editMount').ontoggle=previewMount;
  function loadCoordinates(){
    el('draftMount').hidden=true;
    el('draftOverlap').hidden=true;
    el('draftShift').hidden=true;
    el('draftOrder').hidden=true;
    el('draftPeaks').hidden=true;
    el('editAddress').textContent=selectedMount;
    const values=[acrossByAddress,depthByAddress,heightByAddress];
    coordinates.forEach((field,i)=>{field.value=values[i].get(selectedMount)});
    updateRoomSave();
  }
  el('cancelMount').onclick=()=>{
    loadCoordinates();
    el('editMount').open=false;
    el('editMount').querySelector('summary').focus({preventScroll:true});
  };
  el('placeMount').onclick=()=>{
    if(real()||coordinates.some(field=>!field.reportValidity()))return;
    const [x,d,h]=coordinates.map(field=>field.valueAsNumber);
    const rows=roomData().map(row=>row[0]===selectedMount?[selectedMount,d,h,x]:row);
    if(JSON.stringify(rows)!==JSON.stringify(roomData()))setRoom(rows);
    el('editMount').open=false;
    markers.get(selectedMount).focus({preventScroll:true});
  };
  function updateAlignment(){
    const rows=roomData(),source=rows.find(row=>row[0]===selectedMount);
    const centre=el('centreRoom'),centred=Bench.centreRoom(rows);
    centre.hidden=!centred;
    if(centred){
      const shift=centred[0][3]-rows[0][3];
      centre.textContent='Centre rig · '+Math.abs(shift)+' m '+(shift>0?'right':'left');
      centre.onclick=()=>{if(!real()&&!centre.hidden)setRoom(centred)};
    }
    const flipDepth=el('flipDepth');
    flipDepth.disabled=rows.every(row=>row[1]===10);
    flipDepth.onclick=()=>{
      if(real()||flipDepth.disabled)return;
      setRoom(rows.map(([id,d,h,x])=>[id,20-d,h,x]));
    };
    const blocked=[];
    for(const [axis,name] of [[1,'Depth'],[2,'Height'],[3,'Across']]){
      const space=el('even'+name),even=Bench.evenRoom(rows,axis);
      space.hidden=!even;
      if(even){
        const moved=even.find((row,i)=>row!==rows[i]);
        space.textContent='Even '+(axis===3?'horizontal':name.toLowerCase())+' spacing · '+moved[0]+' → '+moved[axis]+' m';
        space.dataset.tip='Move only the middle light along this axis. Keep both ends fixed.';
        space.onclick=()=>{if(!real()&&!space.hidden)setRoom(even)};
      }
      const button=el('align'+name);
      const next=rows.map(row=>row.map((value,i)=>i===axis?source[i]:value));
      const collision=new Set(next.map(row=>row.slice(1).join(','))).size!==rows.length;
      if(collision)blocked.push(name);
      button.disabled=collision||rows.every(row=>row[axis]===source[axis]);
      button.textContent=(axis===3?'Line up across':'Match '+name.toLowerCase())+' · '+source[axis]+' m';
      button.onclick=()=>{
        if(!real()&&!button.disabled)setRoom(next);
      };
    }
    el('spaceMounts').hidden=!el('spaceMounts').querySelector('button:not([hidden])');
    el('alignHint').textContent='Align all mounts with light '+selectedMount+'.'+
      (blocked.length?' '+blocked.join(' and ')+' alignment would overlap mounts.':'');
  }
  function showMount(){
    updateAlignment();
    loadCoordinates();
    el('mountId').textContent=selectedMount;
    for(const button of el('mountRows').querySelectorAll('button')){
      button.setAttribute('aria-pressed',String(Number(button.value)===selectedMount));
    }
    el('mountX').textContent=acrossByAddress.get(selectedMount)+' m';
    el('mountZ').textContent=depthByAddress.get(selectedMount)+' m';
    el('mountY').textContent=heightByAddress.get(selectedMount)+' m';
  }
  for(const address of depthByAddress.keys()){
    const label=document.createElement('label'),slider=document.createElement('input'),value=document.createElement('output');
    slider.type='range';slider.min=0;slider.step=.5;
    const marker=document.createElement('button');
    marker.type='button';marker.textContent=address;
    marker.setAttribute('role','slider');marker.setAttribute('aria-orientation','vertical');
    marker.setAttribute('aria-valuemin','0');
    const mount=document.createElement('div'),across=document.createElement('input'),distance=document.createElement('output');
    across.type='range';across.min=0;across.max=10;across.step=.5;
    across.setAttribute('aria-label','Light '+address+' metres from left wall');
    const pick=document.createElement('button');
    pick.value=address;
    pick.textContent='Light '+address;
    pick.dataset.tip='Select this light for alignment without moving it. Switching lights resets the coordinate draft.';
    pick.onclick=()=>{
      if(selectedMount===address)return;
      selectedMount=address;
      showMount();
    };
    mount.append(pick,across,distance);el('mountRows').append(mount);
    function place(){
      across.value=acrossByAddress.get(address);
      distance.textContent=across.value+' m';
      marker.style.left=mountLeft(across.value);
    }
    refreshRows.push(place);
    across.oninput=()=>{
      rememberRoom();
      acrossByAddress.set(address,Number(across.value));
      place();position();showSteps();roomStatus();
    };
    markers.set(address,marker);floorLanes.append(marker);
    function position(keepDraft=false){
      (elevation?heightByAddress:depthByAddress).set(address,Number(slider.value));
      if(address===selectedMount&&!keepDraft)showMount();
      value.textContent=slider.value+' m';
      marker.style.top=mountTop(slider.value);
      marker.setAttribute('aria-valuenow',slider.value);
      marker.setAttribute('aria-valuetext',slider.value+(elevation?' metres above floor':' metres from stage')+', '+across.value+' metres from left wall');
    }
    refreshRows.push(keepDraft=>{
      const description='Light '+address+(elevation?' height above floor':' distance from stage');
      slider.max=elevation?10:20;
      slider.value=(elevation?heightByAddress:depthByAddress).get(address);
      slider.setAttribute('aria-label',description+' in metres');
      marker.setAttribute('aria-label',description);
      marker.setAttribute('aria-valuemax',slider.max);
      position(keepDraft);
    });
    // Collapse pointer movement into one edit while retaining keyboard steps.
    function highlightMount(active){
      if(active){selectedMount=address;showMount()}
      for(const item of [marker,label,mount])item.classList.toggle('editingMount',active);
    }
    for(const source of [across,slider,marker]){
      // Scope room history to the mount controls. Text fields keep native undo.
      source.addEventListener('keydown',event=>{
        if(real()||event.defaultPrevented||event.isComposing||event.altKey||
          event.ctrlKey===event.metaKey||event.key.toLowerCase()!=='z')return;
        event.preventDefault();
        if(!event.repeat&&dragPointer===null)el(event.shiftKey?'redoMove':'undoMove').click();
      });
      source.addEventListener('focus',()=>highlightMount(true));
      source.addEventListener('blur',()=>highlightMount(false));
      source.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0)return;
        selectedMount=address;showMount();
        dragPointer=e.pointerId;dragRecorded=false;
      });
    }
    slider.oninput=()=>{rememberRoom();position();showSteps();roomStatus()};
    marker.onkeydown=e=>{
      const step={ArrowUp:elevation?.5:-.5,ArrowDown:elevation?-.5:.5,ArrowLeft:-.5,ArrowRight:.5,Home:-20,End:20}[e.key];
      if(typeof step!=='number')return;
      e.preventDefault();
      const target=e.key==='ArrowLeft'||e.key==='ArrowRight'?across:slider;
      const before=target.value;
      target.value=Number(before)+step;
      if(target.value!==before)target.oninput();
    };
    let grab=0,grabX=0;
    marker.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      const rect=marker.getBoundingClientRect();
      grab=e.clientY-rect.top-rect.height/2;
      grabX=e.clientX-rect.left-rect.width/2;
      marker.setPointerCapture(e.pointerId);
    };
    marker.onpointermove=e=>{
      if(e.pointerId!==dragPointer||!marker.hasPointerCapture(e.pointerId)||real())return;
      const rect=floorLanes.getBoundingClientRect();
      const y=e.clientY-grab-rect.top;
      const depth=Bench.depthAt(elevation?rect.height-y:y,rect.height,elevation?10:20);
      // Invert the same 20px edge inset used to keep markers in view.
      const x=Bench.depthAt(e.clientX-grabX-rect.left-20,rect.width-40,10);
      if(depth===null||x===null||(depth===Number(slider.value)&&x===Number(across.value)))return;
      slider.value=depth;across.value=x;
      across.oninput();
    };
    label.append('Light '+address,slider,value);el('depthRows').append(label);
  }
  // Lifting a second finger must not split one mount drag into many undo steps.
  for(const event of ['pointerup','pointercancel'])window.addEventListener(event,e=>{
    if(e.pointerId===dragPointer)dragPointer=null;
  });
  window.addEventListener('blur',()=>{dragPointer=null});
  roomView(false,false);roomStatus();
  // The room editor can audition an order before a scan. Keep its example
  // fixtures local to this readout, never in the playback patch.
  function addressOrder(rig,steps){
    const groups=[];
    steps.forEach((step,i)=>(groups[step]??=[]).push(rig[i].start));
    return groups.filter(Boolean).map(ids=>ids.sort((a,b)=>a-b).join(' + '));
  }
  let timedPeaks=false,peakHint='';
  const peakLabels=[];
  // Tempo updates only affect timing labels. Keep the spatial order and playhead intact.
  function peakDuration(){
    return el('sync').value==='free'?Number(el('cycleSeconds').value):musicSeconds;
  }
  function refreshPeakTimes(){
    if(real())return;
    const free=el('sync').value==='free';
    const duration=peakDuration();
    const seconds=timedPeaks&&duration;
    if(!el('draftOrder').hidden)renderDraftTiming(seconds);
    peakUnits.hidden=!peakLabels.length||!duration;
    const action=seconds?'Show cycle percentages':'Show peak times';
    if(peakUnits.textContent!==action)peakUnits.textContent=action;
    for(const {label,fraction,peak} of peakLabels){
      const text=seconds?(fraction*duration).toFixed(2)+'s':peak;
      if(label.textContent!==text)label.textContent=text;
    }
    const units=seconds?(free?'seconds from start':'estimated seconds from start'):'% of cycle';
    const hint=peakHint+(peakLabels.length?' · '+units:'');
    if(el('orderHint').textContent!==hint)el('orderHint').textContent=hint;
  }
  const peakUnits=el('peakUnits');
  el('depthDemo').addEventListener('toggle',()=>{if(el('depthDemo').open)refreshPeakTimes()});
  peakUnits.onclick=()=>{timedPeaks=!timedPeaks;refreshPeakTimes()};
  for(const id of ['sync','cycleSeconds'])el(id).addEventListener('change',refreshPeakTimes);
  function roomOrder(){
    if(real())return;
    const source=points.length?points:demo;
    const mounts=spatialPoints(source,true);
    for(const button of el('depthPatterns').querySelectorAll('button')){
      const sequence=addressOrder(mounts,Bench.steps(mounts,button.value));
      const count=sequence.length;
      const label=mounts.length===1?'One light':count===1?'Together':count+' steps';
      const badge=button.querySelector('.directionSteps');
      const detail=tips[button.value]+' '+(points.length?'Mapped':'Example')+' order · '+sequence.join(' → ');
      if(button.dataset.tip===detail)continue;
      button.dataset.tip=detail;
      badge.textContent=label;
      badge.classList.toggle('stationary',count===1);
      button.setAttribute('aria-description',label+'. '+detail);
    }
    const rig=roomPattern()?mounts:source;
    const style=el('effect').value,steps=Bench.steps(rig,style);
    const order=addressOrder(rig,steps);
    // Audition template orders without replacing or saving the current mounts.
    for(const [id,rows] of Object.entries(layouts)){
      const button=el(id);
      if(!roomPattern()){
        delete button.dataset.order;
        button.removeAttribute('aria-description');
        continue;
      }
      const trial=rows.filter(([id])=>source.some(p=>p.start===id))
        .map(([start,depth,height,across])=>({start,depth,height,across}));
      const groups=addressOrder(trial,Bench.steps(trial,style));
      const preview=groups.length===1?'Together':groups.join(' → ');
      button.setAttribute('aria-label',button.textContent);
      button.dataset.order=preview;
      button.setAttribute('aria-description',style+' · '+preview);
    }
    const timeline=el('roomPeaks');
    timeline.hidden=order.length<2;
    peakLabels.length=0;
    timeline.replaceChildren();
    if(!timeline.hidden){
      const peaks=Bench.peakPhases(rig,style,travel.value);
      order.forEach((addresses,index)=>{
        const fraction=peaks[steps.indexOf(index+1)];
        const peak=Math.round(fraction*1000)/10+'%';
        const lane=document.createElement('div'),track=document.createElement('i'),label=document.createElement('span');
        track.style.setProperty('--peak',peak);
        peakLabels.push({label,fraction,peak});
        lane.append(addresses,track,label);
        timeline.append(lane);
      });
    }
    const suggestion=el('tryRoomChase');
    const alternative=roomPattern()&&order.length===1?Bench.chaseAlternative(rig,true):null;
    suggestion.hidden=!alternative;
    suggestion.value=alternative||'';
    suggestion.textContent=alternative?'Try '+alternative:'';
    if(el('editMount').open)previewMount();
    el('roomOrder').textContent=style+' · '+order.join(' → ');
    peakHint=(points.length?'Mapped lights':'Example lights')+' · '+
      (style==='Wash'?'Steady wash':order.length===1?'All lights pulse together':
        order.length<rig.length?'Joined lights pulse together':'Addresses in peak order');
    refreshPeakTimes();
  }
  el('tryRoomChase').onclick=()=>{
    const target=el('tryRoomChase').value;
    if(real()||!roomPattern()||!roomPatterns.includes(target))return;
    selectPattern(target);
    syncPattern();
  };
  function explainChase(){
    const hint=Bench.chaseHint(spatialPoints(),el('effect').value,roomPattern());
    el('chaseHint').hidden=!hint;
    el('chaseHint').textContent=hint;
  }
  function showSteps(){
    explainChase();
    roomOrder();
    const rig=spatialPoints(),style=el('effect').value;
    const steps=Bench.steps(rig,style),peaks=Bench.peakPhases(rig,style,travel.value);
    const entries=[...el('results').querySelectorAll('.point')];
    entries.forEach(entry=>{
      const i=Number(entry.dataset.index),step=steps[i];
      entry.firstElementChild.textContent=step?'Step '+step+' · peak '+Math.round(peaks[i]*1000)/10+'% · ':'Steady · ';
    });
    // Reorder the display only. Output and saved patches retain slot order.
    entries.sort((a,b)=>steps[a.dataset.index]-steps[b.dataset.index]);
    el('results').prepend(...entries);
  }
  const pattern=el('effect');
  const travel=el('travel'),widthControl=el('pulseWidth'),floorControl=el('floor');
  // These recipes never include colour, timing, transport or master controls.
  const recipes=[
    ['Glide','Horizontal','Wide',15],
    ['Pinpoint','Reverse','Narrow',0],
    ['Open out','Pairs','Classic',5],
    ['Close in','Inward','Narrow',8],
    ['Breath','Pulse','Wide',25],
    ['Split','Alternating','Classic',0],
    ['Cascade','Vertical','Wide',10],
    ['Lift','Upward','Classic',10],
    ['Ripple','Horizontal','Narrow',12]
  ];
  const cards=el('chaseCards');
  // Evaluate playback curves on example or mapped points without changing output.
  // Animations exist only while the preview is visible.
  const previewChases=el('previewChases'),drawer=el('chaseLooks');
  const samplePoints=Array.from({length:7},(_,i)=>({x:i*12,y:i*12}));
  const pauseCards=el('pauseCards'),cardPhase=el('cardPhase');
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let pausedCards=reducedMotion.matches;
  const cardAnimations=()=>cards.getAnimations({subtree:true}).filter(a=>a.effect.target.matches('.sampleRow i'));
  // Include the 35%, 65% and 85% travel endpoints even on narrow pulses.
  const cardSegments=100;
  const mappedFrames=new WeakMap();
  function describeCards(){
    for(const label of cards.querySelectorAll('.mappedSteps')){
      const {frames,addresses,summary}=mappedFrames.get(label);
      if(!pausedCards){label.textContent=summary;continue}
      // Match the linear interpolation between the animation's keyframes.
      const phase=Number(cardPhase.value)*cardSegments/100,index=Math.floor(phase),fraction=phase-index;
      const levels=frames[index].map((v,i)=>v+(frames[index+1][i]-v)*fraction);
      const peak=Math.max(...levels);
      const group=addresses.filter((_,i)=>peak-levels[i]<1e-9);
      label.textContent=(group.length>1&&group.length===addresses.length?'All':group.join(' + '))+' · '+Math.round(100*peak)+'%';
    }
  }
  const cardJumps=el('cardJumps'),travelJump=el('travelJump');
  travelJump.onclick=()=>{
    cardPhase.value=travelJump.value;
    scrubCards();
  };
  for(const button of cardJumps.children)button.onclick=()=>{
    cardPhase.value=button.value;
    scrubCards();
  };
  const returnCapture=el('returnCapture');
  returnCapture.onclick=()=>{
    cardPhase.value=returnCapture.value;
    scrubCards();
    cardPhase.focus({preventScroll:true});
  };
  function scrubCards(){
    returnCapture.hidden=!returnCapture.value||returnCapture.value===cardPhase.value;
    for(const button of cardJumps.children)button.setAttribute('aria-pressed',String(button.value===cardPhase.value));
    describeCards();
    showCardTime();
    for(const animation of cardAnimations()){
      animation.pause();
      animation.currentTime=Number(cardPhase.value)*50;
    }
  }
  function cardControls(){
    if(!pausedCards)returnCapture.hidden=true;
    pauseCards.textContent=pausedCards?'Resume previews':'Pause previews';
    el('cardPosition').hidden=cardJumps.hidden=travelJump.hidden=!pausedCards;
  }
  cardPhase.oninput=scrubCards;
  // Keep ordinary arrows at 1% while Shift uses the fine native slider step.
  cardPhase.onkeydown=event=>{
    if(event.altKey||event.ctrlKey||event.metaKey)return;
    if(!beatSteps.hidden&&(event.key==='PageUp'||event.key==='PageDown')){
      event.preventDefault();
      stepPreviewBeat((event.key==='PageUp'?1:-1)*(event.shiftKey?4:1));
      return;
    }
    if(event.shiftKey)return;
    const delta={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[event.key];
    if(!delta)return;
    event.preventDefault();
    cardPhase.value=Number(cardPhase.value)+delta;
    scrubCards();
  };
  el('captureCycle').onclick=()=>{
    if(!playing||el('cycleReadout').hidden)return;
    const phase=live.capturePosition();
    if(phase===null)return;
    pausedCards=true;
    cardPhase.value=Math.floor(phase*1600)/16;
    returnCapture.value=cardPhase.value;
    returnCapture.textContent='Back to capture · '+cardPhase.value+'%';
    scrubCards();
    cardControls();
  };
  pauseCards.onclick=()=>{
    pausedCards=!pausedCards;
    if(pausedCards){
      // Keep sub-percent beat boundaries such as beat 10 of 16 at 56.25%.
      const percent=((cardAnimations()[0]?.currentTime||0)%5000)/50;
      cardPhase.value=Math.floor(percent*16)/16;
      scrubCards();
    }else for(const animation of cardAnimations())animation.play();
    cardControls();
    if(!pausedCards){beatSteps.hidden=barStart.hidden=true;describeCards()}
  };
  // Respect a preference change during rehearsal. Only the operator resumes.
  reducedMotion.addEventListener('change',event=>{
    if(event.matches&&!pausedCards)pauseCards.click();
  });
  let musicSeconds=null,musicBeats=null;
  const cardSeconds=free=>free?Number(el('cycleSeconds').value):(musicSeconds??5);
  const beatSteps=el('previewBeatSteps'),barStart=el('previewBarStart');
  barStart.onclick=()=>{
    if(!pausedCards||!musicBeats||el('sync').value!=='music')return;
    cardPhase.value=barStart.value;
    scrubCards();
  };
  for(const button of beatSteps.children)button.onclick=()=>stepPreviewBeat(Number(button.value));
  function stepPreviewBeat(delta){
    if(!pausedCards||!musicBeats||el('sync').value!=='music')return;
    const index=Math.floor(musicBeats*Number(cardPhase.value)/100);
    cardPhase.value=((index+delta+musicBeats)%musicBeats)*100/musicBeats;
    scrubCards();
  }
  function showCardTime(){
    if(!pausedCards)return;
    const free=el('sync').value==='free';
    const seconds=cardSeconds(free);
    const elapsed=(seconds*Number(cardPhase.value)/100).toFixed(Number(cardPhase.value)>99?3:2);
    const synced=!free&&musicBeats;
    beatSteps.hidden=barStart.hidden=!synced;
    const beatAt=value=>1+Math.floor(musicBeats*Number(value)/100);
    if(synced){
      const bar=Math.floor((beatAt(cardPhase.value)-1)/4);
      barStart.value=bar*400/musicBeats;
      barStart.disabled=barStart.value===cardPhase.value;
      barStart.textContent='Chase bar '+(bar+1)+' / '+musicBeats/4+' · Start at beat '+(bar*4+1);
    }
    for(const button of cardJumps.children){
      const label=synced?'Beat '+beatAt(button.value):button.value==='0'?'Start':button.value+'%';
      if(button.textContent!==label)button.textContent=label;
    }
    const beat=synced?'Beat '+beatAt(cardPhase.value)+' / '+musicBeats+' · ':'';
    const text=beat+cardPhase.value+'% · '+(free?'':musicSeconds?'≈ ':'sample ')+elapsed+'s';
    el('cardTime').textContent=text;
    cardPhase.setAttribute('aria-valuetext',text);
  }
  function cardTiming(){
    showCardTime();
    const free=el('sync').value==='free';
    const seconds=cardSeconds(free);
    // Keep the five-second animation timeline so paused scrubbing stays normalized.
    for(const animation of cardAnimations())animation.updatePlaybackRate(5/seconds);
    const mapped=points.length>0&&el('mappedPreview').checked;
    const layout=mapped?points.length+' mapped spots in camera view.':
      'Seven sample lights. For Cascade and Lift, the left dot represents the top light.';
    el('previewHint').textContent=layout+' '+Number(seconds.toFixed(2))+' seconds per cycle'+
      (free?' · Free speed.':musicSeconds?' · music speed, independent phase.':' · sample speed while waiting for music.')+' Tap a card to apply it live.';
  }
  el('sync').addEventListener('change',cardTiming);
  el('cycleSeconds').addEventListener('change',cardTiming);
  let diagramTravel;
  function drawChaseDiagrams(){
    if(diagramTravel===travel.value)return;
    diagramTravel=travel.value;
    recipes.forEach(([,effect,width,base],index)=>{
      const ctx=cards.children[index].querySelector('canvas').getContext('2d');
      ctx.clearRect(0,0,210,72);
      ctx.fillStyle='#80f6d2';
      for(let y=0;y<72;y++){
        const levels=Bench.look(samplePoints,5000*y/72,effect,width,base/100,diagramTravel);
        levels.forEach((level,x)=>{
          ctx.globalAlpha=level;
          ctx.fillRect(x*30+3,y,24,1);
        });
      }
    });
  }
  function previewCards(){
    const enabled=previewChases.getAttribute('aria-pressed')==='true';
    previewChases.textContent=enabled?'Hide previews':'Preview all chases';
    el('previewHint').hidden=!enabled;
    if(!enabled&&drawer.open&&document.body.dataset.page==='live')drawChaseDiagrams();
    el('previewTransport').hidden=!enabled;
    cardControls();
    el('mappedPreviewSetting').hidden=!enabled||!points.length;
    const mapped=points.length>0&&el('mappedPreview').checked;
    const layout=mapped?points:samplePoints;
    const endpoint=Math.max(...Bench.peakPhases(samplePoints,'Horizontal',travel.value));
    travelJump.value=Math.round(endpoint*100);
    travelJump.textContent='Jump to travel end · '+travelJump.value+'%';
    // Preserve the running cycle when switching layouts or travel spacing.
    const phase=pausedCards?0:(cardAnimations()[0]?.currentTime??0)%5000;
    for(const label of cards.querySelectorAll('.mappedSteps')){
      label.parentElement.removeAttribute('aria-describedby');
      label.remove();
    }
    for(const row of cards.querySelectorAll('.sampleRow')){
      for(const animation of row.getAnimations({subtree:true}))animation.cancel();
      row.remove();
    }
    if(!enabled||!drawer.open||document.hidden||document.body.dataset.page!=='live')return;
    recipes.forEach(([,effect,width,base],index)=>{
      const row=document.createElement('span');
      row.className='sampleRow';row.setAttribute('aria-hidden','true');
      row.classList.toggle('mapped',mapped);
      const frames=Array.from({length:cardSegments+1},(_,i)=>Bench.look(layout,i*5000/cardSegments,effect,width,base/100,travel.value));
      layout.forEach((point,i)=>{
        const dot=document.createElement('i');
        if(mapped){
          dot.style.left=(5+90*point.x/Bench.width)+'%';
          dot.style.top=(8+84*point.y/Bench.height)+'%';
          dot.title='Address '+point.start;
        }
        row.append(dot);
        const animation=dot.animate(frames.map(levels=>({opacity:.1+.9*levels[i]})),{duration:5000,iterations:Infinity});
        if(phase)animation.currentTime=phase;
      });
      const card=cards.children[index];
      card.append(row);
      if(mapped){
        const count=new Set(Bench.steps(layout,effect)).size;
        const label=document.createElement('span');
        label.className='mappedSteps';
        label.id='mappedSteps'+index;
        label.textContent=count>1?count+' steps':layout.length===1?'One light':'All together';
        mappedFrames.set(label,{frames,addresses:layout.map(point=>point.start),summary:label.textContent});
        if(count===1&&effect!=='Pulse')label.classList.add('stationary');
        card.append(label);
        card.setAttribute('aria-describedby',label.id);
      }
    });
    cardTiming();
    if(pausedCards)scrubCards();
  }
  el('mappedPreview').onchange=previewCards;
  previewChases.onclick=()=>{
    previewChases.setAttribute('aria-pressed',String(previewChases.getAttribute('aria-pressed')!=='true'));
    previewCards();
  };
  drawer.addEventListener('toggle',previewCards);
  document.addEventListener('visibilitychange',previewCards);
  new MutationObserver(previewCards).observe(document.body,{attributes:true,attributeFilter:['data-page']});
  // Session-only recipe. Never capture playback, patch, timing or colour.
  const pinChase=el('pinChase'),recallChase=el('recallChase');
  let pinned=null,previousPin=null,beforeRecall=null;
  const returnChase=el('returnChase');
  const undoPin=el('undoPin'),removePin=el('removePin');
  removePin.onclick=()=>{
    if(!pinned)return;
    previousPin=pinned;
    pinned=null;
    markRecipe();
    undoPin.focus({preventScroll:true});
  };
  undoPin.onclick=()=>{
    if(!previousPin)return;
    beforeRecall=null;
    pinned=previousPin;
    previousPin=null;
    markRecipe();
    (recallChase.disabled?removePin:recallChase).focus({preventScroll:true});
  };
  const usesTravel=effect=>!['Alternating','Pulse','Wash'].includes(effect);
  function applyChase(effect,width,base,spacing){
    if(real()&&roomPatterns.includes(effect))return;
    // A steady wash has no pulse settings. Preserve the last chase for later.
    if(effect==='Wash'){selectPattern(effect);syncPattern();return}
    if(spacing&&spacing!==travel.value){
      travel.value=spacing;
      previewCards();
    }
    selectPattern(effect);widthControl.value=width;floorControl.value=base;
    floorControl.oninput();syncPattern();
  }
  const chaseSnapshot=()=>[pattern.value,widthControl.value,Number(floorControl.value),usesTravel(pattern.value)?travel.value:null];
  pinChase.onclick=()=>{
    beforeRecall=null;
    previousPin=pinned;
    pinned=chaseSnapshot();
    markRecipe();
  };
  recallChase.onclick=()=>{
    if(!pinned||recallChase.disabled)return;
    const previous=chaseSnapshot();
    applyChase(...pinned);
    beforeRecall=previous;
    markRecipe();
  };
  returnChase.onclick=()=>{
    if(!beforeRecall||returnChase.hidden)return;
    const previous=beforeRecall;
    beforeRecall=null;
    applyChase(...previous);
    drawer.querySelector('summary').focus({preventScroll:true});
  };
  const quickRecall=el('quickRecall');
  quickRecall.onclick=()=>{
    if(!pinned||recallChase.disabled)return;
    recallChase.click();
    drawer.querySelector('summary').focus({preventScroll:true});
  };
  const opposite=new Map([
    ['Horizontal','Reverse'],['Vertical','Upward'],['Pairs','Inward'],
    ['To rear','To stage'],['Rise','Fall'],['Rear climb','Stage dive'],['Stage climb','Rear dive'],
    ['To right','To left'],['Expand','Contract'],['To walls','To centre'],['Rear right','Stage left'],
    ['Rear left','Stage right']
  ].flatMap(([a,b])=>[[a,b],[b,a]]));
  const flipChase=el('flipChase');
  flipChase.onclick=()=>{
    const next=opposite.get(pattern.value);
    if(!next||real()&&roomPatterns.includes(next))return;
    selectPattern(next);
    syncPattern();
  };
  function pinName([effect,width,base]){
    const recipe=recipes.find(([,pattern,pulse,floor])=>pattern===effect&&pulse===width&&floor===base);
    return recipe?recipe[0]:effect;
  }
  function markRecipe(){
    const next=opposite.get(pattern.value);
    flipChase.hidden=!next;
    flipChase.textContent=next?'Flip direction · '+next:'';
    const spacing=usesTravel(pattern.value)?travel.value+' travel · ':'';
    el('chasePlan').textContent=spacing+widthControl.value+' pulse · '+floorControl.value+'% background';
    const current=pinned&&pinned[0]===pattern.value
      &&(pattern.value==='Wash'||pinned[1]===widthControl.value&&pinned[2]===Number(floorControl.value))
      &&(!pinned[3]||pinned[3]===travel.value);
    if(!current)beforeRecall=null;
    returnChase.hidden=!beforeRecall;
    el('returnTitle').textContent=beforeRecall?'Return to chase · '+pinName(beforeRecall):'';
    removePin.hidden=!pinned;
    undoPin.hidden=!previousPin;
    undoPin.textContent=previousPin?(pinned?'Undo replacement · ':'Undo unpin · ')+pinName(previousPin):'';
    pinChase.disabled=!!current;
    pinChase.textContent=current?'Pinned':pinned?'Replace pin':'Pin current chase';
    quickRecall.hidden=!pinned||!!current;
    el('pinTitle').textContent=pinned?'Recall pinned · '+pinName(pinned):'';
    const changes=[];
    const target=beforeRecall||(!quickRecall.hidden&&pinned);
    if(target){
      const [effect,width,base,spacing]=target;
      if(effect!==pattern.value)changes.push(effect);
      if(effect!=='Wash'){
        if(spacing&&spacing!==travel.value)changes.push(spacing+' travel');
        if(width!==widthControl.value)changes.push(width+' pulse');
        if(base!==Number(floorControl.value))changes.push(base+'% background');
      }
    }
    el('pinChanges').textContent=quickRecall.hidden?'':changes.join(' · ');
    el('returnChanges').textContent=beforeRecall?changes.join(' · '):'';
    recallChase.hidden=!pinned;
    recallChase.disabled=!!current;
    recallChase.textContent=pinned?'Recall '+pinName(pinned):'Recall';
    el('pinInfo').textContent=pinned?
      (pinned[0]==='Wash'?'Steady wash':pinned[0]+' · '+pinned[1]+' · '+pinned[2]+'% background')+
      (pinned[3]?' · '+pinned[3]+' travel':'')+' · this session':
      'Keep one chase here until you reload or change test mode.';
    let description=pattern.value;
    recipes.forEach(([name,effect,width,base],i)=>{
      const active=pattern.value===effect&&widthControl.value===width&&Number(floorControl.value)===base;
      if(active)description=name+' · '+effect;
      cards.children[i].setAttribute('aria-pressed',String(active));
    });
    el('activeChase').textContent=description+(current?' · Pinned':'');
  }
  for(const [name,effect,width,base] of recipes){
    const button=document.createElement('button'),detail=document.createElement('span');
    detail.append(effect,document.createElement('br'),width+' · '+base+'% base');
    const diagram=document.createElement('canvas');
    diagram.width=210;diagram.height=72;
    diagram.setAttribute('aria-hidden','true');
    button.append(diagram,name,detail);
    button.setAttribute('aria-label',name);
    button.title=button.dataset.tip=effect+' · '+width+' pulse · '+base+'% background';
    button.onclick=()=>applyChase(effect,width,base);
    cards.append(button);
  }
  floorControl.oninput=()=>{
    el('floorValue').textContent=floorControl.value+'%';
    markRecipe();
  };
  widthControl.onchange=markRecipe;
  travel.onchange=()=>{markRecipe();previewCards();showSteps()};
  el('resetChase').onclick=()=>{
    travel.value='Classic';travel.onchange();
    widthControl.value='Classic';floorControl.value='8';floorControl.oninput();
  };
  function syncPattern(){
    markRecipe();
    el('travelSetting').hidden=!usesTravel(pattern.value);
    el('chaseTune').hidden=pattern.value==='Wash';
    showSteps();
    for(const b of document.querySelectorAll('#patterns button,#depthPatterns button'))b.setAttribute('aria-pressed',String(b.value===pattern.value));
  }
  // Keep keyboard order aligned with the stage at the top of the plan.
  const directions=['Stage left','To stage','Stage right','To left',null,'To right','Rear left','To rear','Rear right'];
  const arrows=['↖','↑','↗','←',null,'→','↙','↓','↘'];
  function selectPattern(effect){
    pattern.value=effect;
    if(directions.includes(effect)||effect==='To walls'||effect==='To centre')roomView(false);
    else if(effect==='Rise'||effect==='Fall')roomView(true);
  }
  const floorButtons=new Map();
  for(const option of pattern.options){
    const b=document.createElement('button');
    b.value=b.textContent=option.value;
    b.dataset.tip=tips[b.value];
    b.onclick=()=>{
      selectPattern(b.value);
      syncPattern();
    };
    if(roomPatterns.includes(b.value)){
      const badge=document.createElement('small');
      badge.className='directionSteps';
      badge.setAttribute('aria-hidden','true');
      b.append(badge);
    }
    if(directions.includes(b.value))floorButtons.set(b.value,b);
    else el(roomPatterns.includes(b.value)?'spaceDirections':'patterns').append(b);
  }
  directions.forEach((name,index)=>{
    const cell=name?floorButtons.get(name):document.createElement('small');
    if(name){
      const arrow=document.createElement('span');
      arrow.setAttribute('aria-hidden','true');
      arrow.textContent=arrows[index];
      cell.prepend(arrow);
    }else cell.textContent='Floor plan';
    el('floorDirections').append(cell);
  });
  syncPattern();
  if(typeof DeskLive==='undefined'||typeof Mood==='undefined'){
    message('Older sender detected. Disarm any other open desk and confirm darkness before restarting the server.');
    for(const button of document.querySelectorAll('button'))button.disabled=true;
    return;
  }
  for(const name of Mood.decks.Solo)palette[name]??=Mood.rgb(name).map(v=>v/255);
  let previewLevels=null,previewFrame=null;
  function readBeamPreview(size){
    const strip=playing&&previewFrame&&size&&!roomPattern();
    if(strip){
      const {ms,level}=previewFrame;
      const levels=Bench.stripLook(size,ms,pattern.value,widthControl.value,Number(floorControl.value)/100,travel.value,level);
      return {points,levels:previewLevels,stripLevels:levels};
    }
    return {points,levels:playing?previewLevels:null};
  }
  let playbackReason='';
  const playbackHint=()=> (playbackReason?'Armed · '+playbackReason:'Playing')+' · Escape disarms output.';
  const live=DeskLive.create(el,readBeamPreview,(seconds,beats)=>{
    musicBeats=beats;
    musicSeconds=seconds;
    if(el('depthDemo').open)refreshPeakTimes();
    if(drawer.open&&!el('previewTransport').hidden)cardTiming();
  },reason=>{
    if(reason===playbackReason)return;
    playbackReason=reason;
    if(playing){
      el('playHint').textContent=playbackHint();
      playbackShortcut();
    }
  });
  function playbackShortcut(){
    const button=el('playShortcut');
    button.hidden=!playing||!playbackReason;
    button.textContent=Number(el('master').value)===0?'Review brightness →':'Review music input →';
  }
  el('playShortcut').onclick=()=>{
    if(!playing||!playbackReason)return;
    if(Number(el('master').value)===0)focusControl('master');
    else reviewAudio();
  };
  function reviewAudio(){
    page('setup');
    focusControl('audioHeading');
  }
  el('drumSetup').onclick=el('beamAudioSetup').onclick=reviewAudio;
  el('backToBeams').onclick=()=>{
    page('live');
    jumpToLive('beams');
  };
  function focusControl(id){
    const target=el(id);
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'center'});
  }
  function page(name){
    dismiss();document.body.dataset.page=name;
    for(const panel of document.querySelectorAll('[data-panel]'))panel.hidden=panel.dataset.panel!==name;
    for(const tab of document.querySelectorAll('[data-page]'))tab.setAttribute('aria-pressed',String(tab.dataset.page===name));
    window.scrollTo(0,0);
  }
  for(const b of document.querySelectorAll('[data-page],[data-go]'))b.onclick=()=>page(b.dataset.page||b.dataset.go);
  function openMappedLive(){
    page('live');
    if(!points.length||!session||scanning)return;
    // Land on the heading, so a repeated key cannot start playback.
    const heading=el('playbackHeading');
    heading.focus({preventScroll:true});
    const top=heading.getBoundingClientRect().top-document.querySelector('body > header').getBoundingClientRect().bottom;
    window.scrollBy(0,top-12);
  }
  document.querySelector('[data-go="live"]').onclick=openMappedLive;
  // Navigation moves focus without changing playback or audio capture.
  function jumpToLive(id,keyboard=false){
    if(id==='top'){
      document.querySelector('nav [data-page="live"]').focus({preventScroll:true});
      window.scrollTo(0,0);
      return;
    }
    const target=el(id);
    if(target.hidden)return;
    if(target.matches('details'))target.open=true;
    // Keep brightness visible without putting arrow keys on the master fader.
    const active=keyboard&&id==='timingPanel'?target.querySelector('h2'):
      id==='levelStrip'?el('banks').querySelector('[aria-pressed=true]'):
      id==='patterns'?target.querySelector('[aria-pressed=true]'):null;
    (active||target.querySelector('summary,input,button,select')).focus({preventScroll:true});
    const top=target.getBoundingClientRect().top-document.querySelector('body > header').getBoundingClientRect().bottom;
    window.scrollBy(0,top-12);
  }
  const jumpKeys=new Map();
  for(const button of el('liveJump').children){
    button.onclick=()=>jumpToLive(button.dataset.jump);
    const key=button.getAttribute('aria-keyshortcuts');
    if(key){
      jumpKeys.set(key.slice(-1).toLowerCase(),button);
      button.dataset.tip='Jump to '+button.textContent+' · '+key;
    }
  }
  document.addEventListener('keydown',event=>{
    if(document.body.dataset.page!=='live'||event.defaultPrevented||event.repeat||event.isComposing||
      !event.shiftKey||event.altKey||event.ctrlKey||event.metaKey||event.target.isContentEditable||
      event.target.closest?.('input,textarea,select,[role="textbox"]'))return;
    if(event.key.toLowerCase()==='d'&&!flipChase.hidden){
      event.preventDefault();
      flipChase.click();
      return;
    }
    if(event.key.toLowerCase()==='l'){
      event.preventDefault();
      el('hold').click();
      return;
    }
    const button=jumpKeys.get(event.key.toLowerCase());
    if(!button||button.hidden)return;
    event.preventDefault();
    jumpToLive(button.dataset.jump,true);
  });
  for(const [id,feed] of [['previewDrums','split'],['previewSpectrum','spectrum'],['followChase','playback']]){
    el(id).onclick=()=>{
      const menu=el('beamSource');
      menu.value=feed;
      menu.dispatchEvent(new Event('change',{bubbles:true}));
      jumpToLive('beams');
    };
  }
  el('openTiming').onclick=()=>{
    page('live');
    jumpToLive('timingPanel');
  };
  page('setup');
  const legacyKey='selecta.bench.lastRig.v1';
  const rigKey=mode=>legacyKey+'.'+mode;
  function readRig(mode=el('mode').value){
    try{
      const data=JSON.parse(localStorage.getItem(rigKey(mode))??localStorage.getItem(legacyKey));
      if(data?.map?.mode!==mode)return null;
      const fixtures=Bench.restore(JSON.stringify(data.map),mode);
      return {...data,fixtures};
    }catch{return null}
  }
  let displayedRig;
  window.addEventListener('storage',event=>{
    if(event.key===null||[legacyKey,rigKey('demo'),rigKey('real')].includes(event.key))recallInfo();
  });
  // A click may be queued ahead of another tab's storage event.
  function reviewedRig(){
    const rig=readRig();
    if(JSON.stringify(rig)===displayedRig)return rig;
    recallInfo();
    message('Saved rig changed. Review the updated setup before continuing.');
    return null;
  }
  function recallInfo(){
    const rig=readRig(),busy=!!session||pending||loading;
    displayedRig=JSON.stringify(rig);
    el('savedInfo').textContent=rig?(rig.map.mode==='real'?rig.host+' · Universe '+rig.universe:'Demo')+' · '+rig.fixtures.length+' lights. Restore replaces the current patch.':'Save a patch in Rig to remember this setup locally.';
    if(readRig(real()?'demo':'real'))el('savedInfo').textContent+=
      real()?' Switch to Demo for the saved simulation.':' Switch to Art-Net for the saved physical rig.';
    const preview=el('savedChannels'),ranges=el('savedRanges');
    preview.hidden=!rig;
    if(!rig)preview.open=false;
    const labels=(rig?.fixtures||[]).slice().sort((a,b)=>a.start-b.start).map(({start,map})=>{
      const range=map.length===1?start:start+'–'+(start+map.length-1);
      return range+' · '+map;
    });
    if(ranges.dataset.labels!==labels.join(',')){
      ranges.dataset.labels=labels.join(',');
      ranges.replaceChildren(...labels.map(label=>{
        const item=document.createElement('li');
        item.textContent=label;
        return item;
      }));
    }
    // Identical channel lists can have different spots after a rescan.
    const order=el('savedOrder'),spots=rig?.fixtures||[];
    order.hidden=spots.length<2;
    for(const [axis,label] of [['Horizontal','Left to right'],['Vertical','Top to bottom']]){
      const line=el('saved'+axis);
      const sequence=order.hidden?'':label+' · '+addressOrder(spots,Bench.steps(spots,axis)).join(' → ');
      if(line.textContent!==sequence)line.textContent=sequence;
    }
    el('backupRig').disabled=el('recall').disabled=el('forget').disabled=busy||!rig;
  }
  function applyReference(saved){
    clearMap();reference=saved;el('method').value='known';
    el('patch').value=saved.map(p=>p.start+' '+p.map).join('\n');
    controls();
    message('Review the saved map in Rig. Arm in dark and check positions before playback.');
  }
  el('recall').onclick=()=>{
    const rig=reviewedRig();
    if(!rig||session||pending||loading)return;
    el('host').value=rig.host;el('universe').value=rig.universe;
    applyReference(rig.fixtures);
    if(!real()||cameraOK())page('rig');
    else message('Rig restored disarmed. Verify the controller and start the camera.');
  };
  el('forget').onclick=()=>{
    if(session||pending||loading||!reviewedRig())return;
    try{
      const mode=el('mode').value;
      let legacy;
      try{legacy=JSON.parse(localStorage.getItem(legacyKey))}catch{}
      // Clear a matching fallback first so forgetting cannot revive an older rig.
      if(legacy?.map?.mode===mode)localStorage.removeItem(legacyKey);
      localStorage.removeItem(rigKey(mode));
      recallInfo();
    }catch{message('Local storage unavailable.')}
  };
  function reviewAddition(){
    const raw=el('moreStarts').value.trim();
    const add=el('appendFixtures');
    el('cancelStarts').hidden=!raw;
    el('pendingStarts').textContent=raw?'· pending':'';
    add.disabled=true;
    if(auto()||el('patch').disabled||el('repeatFixture').hidden)return;
    try{
      const text=el('patch').value.trimEnd();
      const lamps=Bench.patch(text),menu=el('copyMode');
      const modes=[...new Set(lamps.map(lamp=>lamp.map))];
      el('copyModeRow').hidden=modes.length===1;
      if(menu.dataset.patch!==text){
        menu.dataset.patch=text;
        menu.replaceChildren(new Option('Choose a channel order',''));
        for(const mode of modes){
          const source=lamps.find(lamp=>lamp.map===mode);
          menu.add(new Option(mode+' · address '+source.start,mode));
        }
      }
      const map=modes.length===1?modes[0]:menu.value;
      if(!map){
        el('repeatHint').textContent='Mixed rig. Choose the matching channel order first.';
        return;
      }
      el('repeatHint').textContent='Copies '+map+'. Use only matching channel modes. Adding clears mapped positions.';
      if(!raw)return;
      const starts=raw.split(/[,\s]+/);
      if(starts.some(v=>!/^\d{1,3}$/.test(v)))throw Error('Separate starting addresses with commas or spaces.');
      const result=[text,...starts.map(v=>v+' '+map)].join('\n');
      const additions=Bench.patch(result).slice(-starts.length);
      const ranges=additions.map(({start})=>map.length===1?start:start+'–'+(start+map.length-1));
      el('repeatHint').textContent='Add '+map+' at slots '+ranges.join(', ')+'. Verify matching modes. Adding clears mapped positions.';
      el('pendingStarts').textContent='· '+additions.length+' pending';
      add.disabled=false;
      return result;
    }catch(error){el('repeatHint').textContent=error.message}
  }
  let lastAddition=null;
  function forgetAddition(){
    lastAddition=null;
    el('undoFixtures').hidden=true;
  }
  el('undoFixtures').onclick=()=>{
    if(!lastAddition||el('patch').disabled||auto()||el('moreStarts').value)return;
    const {patch,starts,mode}=lastAddition;
    el('patch').value=patch;
    clearMap();
    el('copyMode').value=mode;
    el('moreStarts').value=starts;
    guidance();
    el('moreStarts').focus();
  };
  el('moreStarts').oninput=()=>{forgetAddition();el('approved').checked=false;guidance()};
  el('copyMode').onchange=el('moreStarts').oninput;
  el('cancelStarts').onclick=()=>{
    el('moreStarts').value='';
    el('moreStarts').oninput();
    el('moreStarts').focus();
  };
  el('appendFixtures').onclick=()=>{
    const next=reviewAddition();
    if(!next)return;
    const previous={patch:el('patch').value,starts:el('moreStarts').value,mode:el('copyMode').value};
    el('patch').value=next;
    clearMap();
    lastAddition=previous;
    el('undoFixtures').hidden=false;
  };
  const slotReview=el('slotReview');
  const slotFixture=el('slotFixture');
  let reviewedPatch='';
  slotReview.ontoggle=slotFixture.onchange=guidance;
  function reviewSlots(lamps){
    slotReview.hidden=!lamps;
    const rows=el('slotRows');
    const key=lamps&&slotReview.open?el('patch').value:'';
    if(reviewedPatch!==key){
      reviewedPatch=key;
      slotFixture.replaceChildren();
      el('slotFilter').hidden=!key||lamps.length<2;
      if(key&&lamps.length>1){
        slotFixture.add(new Option('All fixtures · '+lamps.length,''));
        lamps.forEach(({start,map},i)=>slotFixture.add(new Option((i+1)+' · Address '+start+' · '+map,start)));
      }
    }
    rows.replaceChildren();
    if(!key)return;
    const channels={R:'Red',G:'Green',B:'Blue',W:'White',A:'Amber',D:'Dimmer','-':'Held at zero'};
    for(const lamp of lamps){
      if(slotFixture.value&&Number(slotFixture.value)!==lamp.start)continue;
      const frame=Bench.frame([lamp],[1]);
      [...lamp.map].forEach((channel,i)=>{
        const slot=lamp.start+i,value=frame[slot-1],row=rows.insertRow();
        if(value===255)row.dataset.master='';
        if(!value)row.dataset.zero='';
        for(const cell of [lamp.start,slot,value===255?'Master':channels[channel],value])
          row.insertCell().textContent=cell;
      });
    }
  }
  const editPatchLine=el('editPatchLine');
  editPatchLine.onclick=()=>{
    const field=el('patch');
    if(auto()||field.disabled||editPatchLine.hidden)return;
    const lines=field.value.split('\n'),index=Number(editPatchLine.value)-1;
    if(lines[index]===undefined)return;
    const start=lines.slice(0,index).reduce((offset,line)=>offset+line.length+1,0);
    field.focus();
    field.setSelectionRange(start,start+lines[index].length);
  };
  const reviewSetup=el('reviewSetup');
  reviewSetup.onclick=()=>{
    if(reviewSetup.hidden||session||pending||loading)return;
    page('setup');
    focusControl(reviewSetup.value);
  };
  const reviewPending=el('reviewPending');
  const repeatFixture=el('repeatFixture');
  function pendingShortcut(){
    reviewPending.hidden=repeatFixture.hidden||repeatFixture.open||!el('moreStarts').value.trim();
  }
  repeatFixture.addEventListener('toggle',pendingShortcut);
  reviewPending.onclick=()=>{
    repeatFixture.open=true;
    const target=!el('copyModeRow').hidden&&!el('copyMode').value?el('copyMode'):el('moreStarts');
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'center'});
  };
  const captureDelay=()=>real()?900:95;
  const sampleAfterMs=550;
  const scanSeconds=count=>Math.ceil(count*4*captureDelay()/1000);
  let previewReady=false;
  function guidance(){
    const host=el('host').value.trim(),universe=Number(el('universe').value);
    const setup=real()?Bench.setupIssue(host,universe):'';
    const route=Bench.universeLabel(universe);
    el('routeInfo').textContent=route;
    el('rigRoute').textContent=real()&&!setup?host+' · '+route:'';
    el('setupIssue').textContent=setup;
    el('setupIssue').hidden=!setup;
    previewReady=!!cameraOK();
    const tag=el('sourceTag');
    const source=!real()?'Simulation':previewReady?'Camera live':cameraOpening?'Opening camera':
      !stream?'Camera off':fresh?'Video stalled':'Waiting for video';
    if(tag.textContent!==source)tag.textContent=source;
    tag.toggleAttribute('data-waiting',real()&&!previewReady);
    reviewSetup.hidden=!real()||!!session||pending||loading||(!setup&&previewReady);
    if(!reviewSetup.hidden){
      reviewSetup.value=setup?(Bench.privateNode(host)?'universe':'host'):cameraOpening||stream?'camera':'device';
      reviewSetup.textContent={host:'Review Node IP',universe:'Review universe',device:'Review camera input',camera:'Review camera preview'}[reviewSetup.value];
    }
    let issue=setup;
    if(!issue&&real()&&!previewReady)issue=cameraOpening?'Waiting for the camera to open in Setup.':
      stream?'Waiting for live camera frames. Check the preview in Setup.':'Start the camera in Setup.';
    // Review the channel footprint even before camera or controller setup.
    let problem='',summary='',review=null,scanCount=0;
    try{
      const text=patch();
      if(!text.trim())problem='Enter a fixture address and channel order, or load a patch.';
      else{
        const lamps=Bench.patch(text);
        scanCount=lamps.length;
        if(!auto())review=lamps;
        const ranges=lamps.map(({start,map})=>map.length===1?start:start+'–'+(start+map.length-1));
        summary=lamps.length+(lamps.length===1?' fixture':' fixtures')+' · slots '+ranges.join(', ');
      }
    }catch(error){problem=error.message}
    const estimate=el('scanEstimate');
    estimate.hidden=!scanCount||scanning||playing||pending||loading;
    if(!estimate.hidden){
      const units=auto()?(scanCount===1?'slot':'slots'):(scanCount===1?'fixture':'fixtures');
      estimate.textContent='Scan · '+scanCount+' '+units+' · two pulses each · about '+scanSeconds(scanCount)+'s';
    }
    reviewSlots(review);
    el('patchReview').textContent=auto()?'':problem||summary;
    const line=problem.match(/^Line (\d+) ·/);
    editPatchLine.hidden=auto()||el('patch').disabled||!line;
    if(!editPatchLine.hidden){
      editPatchLine.value=line[1];
      editPatchLine.textContent='Edit line '+line[1];
    }
    el('patchReview').setAttribute('aria-invalid',String(!auto()&&!!problem));
    el('patch').setAttribute('aria-invalid',String(!auto()&&!!problem));
    el('repeatFixture').hidden=auto()||!!problem||el('patch').disabled;
    reviewAddition();
    pendingShortcut();
    if(!issue)issue=problem;
    if(!issue&&!auto()&&el('moreStarts').value.trim())issue='Add or clear the pending start addresses before arming.';
    if(!issue&&real()&&!el('approved').checked)issue='Verify the rig and tick the box, then arm in dark.';
    el('arm').disabled=!!session||pending||loading||!!issue;
    el('guide').textContent=playing?'Blackout to edit the rig.':scanning?'Working · Escape stops output.':
      pending?'Arming in dark…':loading?'Reading saved patch…':
      session?(points.length?'Review the positions, then open Live.':real()?'Check by eye. If all fixtures are dark, choose '+el('scan').textContent+'. Otherwise use Blackout.':'Choose '+el('scan').textContent+' to map the simulated lamps.'):
      issue||'Arm in dark to enable '+el('scan').textContent+'.';
    playbackShortcut();
    const shortcut=el('rigShortcut');
    shortcut.hidden=playing||pending||scanning||loading||!!(session&&points.length);
    shortcut.textContent=!session?'Review rig →':reference?'Review saved positions →':'Go to scan →';
    el('playHint').textContent=pending?'Arming in dark…':loading?'Reading patch…':scanning?'Scan in progress…':playing?playbackHint():!session?'Arm in Rig before playback.':!points.length?'Scan in Rig before playback.':'Review the mapped positions before playing.';
  }
  el('approved').onchange=guidance;
  function canQuickDemo(){
    return !real()&&auto()&&!session&&!pending&&!loading&&!reference&&!points.length&&
      el('first').value==='1'&&el('last').value==='9';
  }
  let describedPoints;
  function describeCameraPatterns(){
    if(points===describedPoints)return;
    describedPoints=points;
    function orderHint(effect){
      if(!points.length||effect==='Wash')return '';
      const order=addressOrder(points,Bench.steps(points,effect));
      if(order.length===1)return points.length===1?' One mapped light.':' All mapped lights pulse together.';
      return points.length<=7?' Mapped order · '+order.join(' → '):' '+order.length+' steps across '+points.length+' lights.';
    }
    for(const button of el('patterns').children){
      button.dataset.tip=tips[button.value]+orderHint(button.value);
      button.setAttribute('aria-description',button.dataset.tip);
    }
    recipes.forEach(([,effect],i)=>{
      const button=cards.children[i];
      button.dataset.tip=button.title+orderHint(effect);
      button.setAttribute('aria-description',button.dataset.tip);
    });
  }
  function controls(){
    describeCameraPatterns();
    el('quickDemo').hidden=!canQuickDemo();
    el('demoTools').hidden=real()||!!session||pending;
    recallInfo();
    document.body.dataset.active=String(!!session);
    document.body.dataset.output=el('mode').value;
    el('roomJump').hidden=el('depthDemo').hidden=real();
    explainChase();
    roomOrder();
    if(real()&&roomPattern()){pattern.value='Horizontal';syncPattern()}
    if(!points.length&&el('mappedPreview').checked){
      el('mappedPreview').checked=false;previewCards();
    }
    live.syncDraftRow(points);
    el('count').textContent=points.length?points.length+' mapped':reference?'Check required':'No fixtures mapped';
    if(!scanning)el('progress').hidden=true;
    const locked=!!session||pending||loading;
    if(locked)forgetAddition();
    el('loadMap').disabled=locked;
    el('saveMap').disabled=!points.length||scanning||pending||loading;
    el('scan').classList.toggle('primary',!!session&&!points.length);
    el('scan').textContent=reference?'Check positions':'Scan';
    el('mapInfo').textContent=reference?
      'Loaded '+reference.length+' fixtures. Check channel order before arming. Amber boxes show saved positions.':
      'Save confirmed fixtures after a scan. Load while disarmed.';
    for(const id of ['mode','method','patch','first','last','host','universe','approved'])el(id).disabled=locked;
    el('refresh').disabled=locked||cameraOpening;
    device.disabled=locked||cameraOpening||!!stream;
    el('camera').disabled=locked||(!stream&&!cameraOpening&&!!device.selectedOptions[0]?.disabled);
    el('probe').disabled=el('scan').disabled=!session||scanning||playing;
    guidance();
    el('play').disabled=!session||scanning||playing||!points.length;
    el('physical').hidden=el('consent').hidden=el('cameraPanel').hidden=!real();
    el('manual').hidden=auto();el('range').hidden=!auto();
    el('state').textContent=(real()?'Art-Net':'Demo')+' · '+(pending?'arming':!session?'disarmed':scanning?'scanning':playing?'playing':'armed');
  }
  function dark(reason='Disarmed. Check the lamps are dark.'){
    dismiss();epoch++;
    returnCapture.value='';returnCapture.hidden=true;
    const old=session;
    live.stop();session=null;playing=scanning=false;el('approved').checked=false;
    if(old?.key||pending&&real())post('/dark',{},true).catch(()=>message('Cannot reach sender. Use independent blackout.'));
    message(reason);controls();
  }
  el('dark').onclick=()=>dark();
  document.addEventListener('keydown',e=>{if(e.key==='Escape')dark()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&(session||pending))dark('Page hidden. Output disarmed.')});
  function closeCamera(){
    cameraRequest++;cameraOpening=false;
    el('frameGap').hidden=true;
    stream?.getTracks().forEach(t=>t.stop());
    stream=null;video.srcObject=null;fresh=0;
    points=[];el('results').textContent='';el('approved').checked=false;
    el('camera').textContent='Start camera';controls();
  }
  window.addEventListener('pagehide',()=>{dark();closeCamera()});
  let cameraListRequest=0;
  function cameraSelection(){
    el('missingCamera').hidden=!device.selectedOptions[0]?.disabled;
    controls();
  }
  device.onchange=cameraSelection;
  async function list(){
    const request=++cameraListRequest;
    try{
      const items=await navigator.mediaDevices.enumerateDevices();
      if(request!==cameraListRequest)return;
      const selected=stream?.getVideoTracks()[0]?.getSettings().deviceId||device.value;
      device.replaceChildren(new Option('Default camera',''));
      for(const d of items)if(d.kind==='videoinput'&&d.deviceId)
        device.add(new Option(d.label||'Camera '+device.length,d.deviceId));
      if(selected&&![...device.options].some(o=>o.value===selected)){
        const missing=new Option('Camera not listed',selected);
        missing.disabled=true;
        device.add(missing);
      }
      device.value=selected;
      cameraSelection();
    }catch{if(request===cameraListRequest)message('Open the local bench in Chrome and check camera permissions.')}
  }
  el('refresh').onclick=list;
  el('camera').onclick=async()=>{
    if(stream||cameraOpening){closeCamera();message('Camera stopped.');return}
    const id=++cameraRequest;
    cameraListRequest++;cameraOpening=true;
    el('camera').textContent='Cancel';controls();
    try{
      const videoOptions={width:{ideal:1280},height:{ideal:720}};
      if(device.value)videoOptions.deviceId={exact:device.value};
      const input=await navigator.mediaDevices.getUserMedia({audio:false,video:videoOptions});
      if(id!==cameraRequest){input.getTracks().forEach(t=>t.stop());return}
      stream=input;
      const track=input.getVideoTracks()[0];
      track.onended=track.onmute=()=>{
        if(stream===input){dark('Camera lost. Check blackout.');closeCamera()}
      };
      video.srcObject=input;
      await video.play();
      if(id!==cameraRequest)return;
      let lastGap=null;
      function presented(now,metadata){
        if(id!==cameraRequest)return;
        // A delayed callback can describe a frame submitted before the pulse.
        // Presentation time shares the scan clock, but is not sensor exposure time.
        const submitted=metadata?.presentationTime??now;
        const previous=fresh;
        fresh=Number.isFinite(submitted)&&submitted>0&&submitted<=performance.now()?submitted:0;
        // A gap wider than the scan sampling window can miss a pulse.
        if(previous&&fresh-previous>captureDelay()-sampleAfterMs){
          lastGap=fresh;
          el('frameGap').hidden=false;
        }else if(lastGap!==null&&fresh-lastGap>=2000){
          lastGap=null;
          el('frameGap').hidden=true;
        }
        video.requestVideoFrameCallback(presented);
      }
      video.requestVideoFrameCallback(presented);
      cameraOpening=false;
      el('camera').textContent='Stop camera';
      message('Confirm moving video, orientation and exposure before arming.');
      controls();list();
    }catch(error){
      if(id!==cameraRequest)return;
      closeCamera();
      switch(error?.name){
        case 'NotAllowedError':
          message('Camera access blocked. Check camera permission for this site and for Chrome in system settings.');
          break;
        case 'NotFoundError':
        case 'OverconstrainedError':
          message('No matching camera. Reconnect it and refresh the camera list, or choose another camera.');
          break;
        case 'NotReadableError':
          message('Camera could not start. Close other apps using it and check the connection before retrying.');
          break;
        default:message('Camera unavailable. Check access and try another device in Chrome.');
      }
    }
  };
  function clearMap(){
    forgetAddition();
    el('copyMode').value='';
    el('moreStarts').value='';
    clearPositions();
  }
  function clearPositions(){
    reference=null;
    points=[];el('results').textContent='';el('approved').checked=false;
    controls();
  }
  for(const id of ['patch','first','last','method'])el(id).oninput=clearMap;
  for(const id of ['host','universe'])el(id).oninput=()=>{
    if(reference){el('approved').checked=false;guidance()}
    // Route corrections must not silently discard uncommitted fixture addresses.
    else clearPositions();
  };
  el('mode').onchange=()=>{
    cameraListRequest++;
    previousPin=pinned=null;markRecipe();
    closeCamera();clearMap();
    el('patch').value='';el('method').value='auto';
    el('first').value=real()?'':1;el('last').value=real()?'':9;controls();
    el('hint').textContent=real()?'Use an isolated test line. UDP has no delivery acknowledgement.':'The demo simulates a scrambled three-light rig.';
    message(real()?'Start the camera before arming.':'Arm the demo and scan.');
    if(real())list();
  };
  function downloadPatch(data){
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    link.download='selecta-camera-'+data.mode+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  el('backupRig').onclick=()=>{
    if(session||pending||loading)return;
    const rig=reviewedRig();
    if(!rig)return;
    // Rebuild from validated fixtures so stored transport details stay local.
    try{downloadPatch(Bench.snapshot(rig.fixtures,el('mode').value))}
    catch(error){message(error.message)}
  };
  el('saveMap').onclick=()=>{
    if(el('saveMap').disabled)return;
    try{
      const data=Bench.snapshot(points,el('mode').value);
      downloadPatch(data);
      try{
        localStorage.setItem(rigKey(data.mode),JSON.stringify({map:data,host:real()?el('host').value.trim():'',universe:el('universe').value}));
        recallInfo();message('Saved locally. Use Restore rig in Setup next time.');
      }catch{message('Patch download requested. Local recall unavailable.')}
    }catch(error){message(error.message)}
  };
  el('loadMap').onclick=()=>el('patchFile').click();
  el('patchFile').onchange=async()=>{
    const file=el('patchFile').files[0];
    el('patchFile').value='';
    if(!file||session||pending||loading)return;
    const id=epoch;
    loading=true;controls();
    try{
      if(file.size>16384)throw Error('Patch exceeds 16 KB.');
      const saved=Bench.restore(await file.text(),el('mode').value);
      if(epoch!==id)return;
      applyReference(saved);
    }catch(error){if(epoch===id)message(error.message)}
    finally{loading=false;controls()}
  };
  function patch(){
    if(!auto())return el('patch').value;
    const a=Number(el('first').value),b=Number(el('last').value);
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b>512||b<a||b-a>=25)throw Error('Choose 1–25 consecutive, verified slots.');
    return Array.from({length:b-a+1},(_,i)=>(a+i)+' D').join('\n');
  }
  function cameraOK(){
    // Track state can change before the browser delivers mute or ended.
    if(!stream||!fresh||performance.now()-fresh>=750)return false;
    const track=stream.getVideoTracks()[0];
    return track?.readyState==='live'&&track.enabled&&!track.muted;
  }
  el('arm').onclick=async()=>{
    if(el('arm').disabled)return;
    const id=++epoch;
    pending=true;controls();
    try{
      const text=patch(),lamps=Bench.patch(text);
      if(document.hidden)throw Error('Keep the bench visible.');
      let link={};
      if(real()){
        if(location.origin!=='http://127.0.0.1:8794')throw Error('Start npm run bench and open http://127.0.0.1:8794');
        if(!cameraOK())throw Error('Wait for live camera frames before arming.');
        if(!el('approved').checked)throw Error('Verify the patch and independent blackout first.');
        link=await post('/arm',{ip:el('host').value.trim(),universe:Number(el('universe').value),patch:text,approved:true});
        if(id!==epoch||!cameraOK()){await post('/dark',{});return}
      }
      session={...link,lamps,levels:lamps.map(()=>0),colour:palette.White};
      if(reference)message(real()?'Look at the fixtures. If all are dark, click Check positions. Otherwise use Blackout.':'Click Check positions to recheck the simulated lamps.');
      else message(link.key?'Sending dark frames via '+link.local+'. If every fixture stays dark, click Scan. Otherwise use Blackout.':'Demo armed. Press Scan.');
    }catch(error){message(error.message)}
    finally{pending=false;controls()}
  };
  function sample(){
    if(real()){
      if(!cameraOK())throw Error('Camera frames stopped.');
      camera.drawImage(video,0,0,160,90);
    }else{
      camera.fillStyle='#0b1017';camera.fillRect(0,0,160,90);
      const slots=session?Bench.frame(session.lamps,session.levels,session.colour):new Uint8Array(512);
      for(const f of demo){
        const rgb=[...'RGB'].map(c=>slots[f.start-1+f.map.indexOf(c)]*6);
        camera.fillStyle='rgb('+rgb.join(',')+')';
        camera.beginPath();camera.arc(f.x,f.y,5,0,2*Math.PI);camera.fill();
      }
    }
    return camera.getImageData(0,0,160,90).data;
  }
  // Keep illustration and labels entirely outside the detector's 160×90 buffer.
  view.scale(2,2);
  const backdrop=document.createElement('canvas');
  backdrop.width=1280;backdrop.height=720;
  const stage=backdrop.getContext('2d');
  stage.scale(2,2);
  const haze=stage.createRadialGradient(320,155,20,320,150,360);
  haze.addColorStop(0,'#22283b');haze.addColorStop(1,'#0b0d15');
  stage.fillStyle=haze;stage.fillRect(0,0,640,360);
  stage.fillStyle='#a1b8ef29';
  for(let x=0;x<=640;x+=16)for(let y=4;y<=360;y+=16)stage.fillRect(x,y,1,1);
  stage.strokeStyle='#b6c3ff14';stage.lineWidth=.6;
  for(const x of [160,320,480]){stage.beginPath();stage.moveTo(x,0);stage.lineTo(x,360);stage.stroke()}
  for(const y of [90,180,270]){stage.beginPath();stage.moveTo(0,y);stage.lineTo(640,y);stage.stroke()}
  for(const [x,y] of [[18,18],[622,18],[18,342],[622,342]]){
    stage.strokeStyle='#a9b7db75';stage.lineWidth=1;
    stage.beginPath();stage.moveTo(x,y+(y<180?12:-12));stage.lineTo(x,y);stage.lineTo(x+(x<320?12:-12),y);stage.stroke();
  }
  function disc(x,y,r,fill){
    view.fillStyle=fill;view.beginPath();view.arc(x,y,r,0,Math.PI*2);view.fill();
  }
  function lamp(f,slots){
    const rgb=[...'RGB'].map(c=>slots[f.start-1+f.map.indexOf(c)]*6);
    const lit=rgb.some(Boolean),colour=rgb.join(','),x=f.x*4,y=f.y*4;
    view.save();view.translate(x,y);
    if(lit){
      const glow=view.createRadialGradient(0,0,20,0,0,122);
      glow.addColorStop(0,'rgba('+colour+',.7)');glow.addColorStop(1,'rgba('+colour+',0)');
      disc(0,0,122,glow);
    }
    view.strokeStyle='#090b12';view.lineWidth=6;
    view.beginPath();view.moveTo(-29,-5);view.lineTo(-29,19);view.lineTo(-20,29);
    view.lineTo(20,29);view.lineTo(29,19);view.lineTo(29,-5);view.stroke();
    disc(0,0,28,'#070911');disc(0,0,26,'#586078');disc(0,0,25,'#252c39');disc(0,0,22,'#080b14');
    for(let i=0;i<7;i++){
      const a=i*Math.PI/3,u=i?13*Math.cos(a):0,v=i?13*Math.sin(a):0;
      const lens=view.createRadialGradient(u-1,v-2,0,u,v,6);
      lens.addColorStop(0,lit?'#ffffff':'#919eb8');
      lens.addColorStop(.38,lit?'rgb('+colour+')':'#47536c');
      lens.addColorStop(1,lit?'rgba('+colour+',.65)':'#171d29');
      disc(u,v,6,lens);
    }
    if(lit){view.globalCompositeOperation='screen';disc(0,0,24,'rgba('+colour+',.35)')}
    view.restore();
  }
  function draw(){
    if(!real()){
      view.drawImage(backdrop,0,0,640,360);
      const slots=session?Bench.frame(session.lamps,session.levels,session.colour):new Uint8Array(512);
      for(const f of demo){
        lamp(f,slots);
        if(el('depthDemo').open&&document.body.dataset.page==='live'){
          const channels=[...'RGB'].map(c=>Math.round(255*slots[f.start-1+f.map.indexOf(c)]/Bench.cap));
          const colour=channels.some(Boolean)?'rgb('+channels.join(',')+')':'#263040';
          const marker=markers.get(f.start);
          if(marker.style.getPropertyValue('--light')!==colour)marker.style.setProperty('--light',colour);
        }
      }
    }else if(cameraOK())view.drawImage(video,0,0,640,360);
    else{
      view.clearRect(0,0,640,360);
      view.fillStyle='#a5afc3';view.font='14px system-ui';view.textAlign='center';
      view.fillText(stream&&fresh?'Video stalled · check camera':stream||cameraOpening?'Waiting for video…':'Camera off',320,180);view.textAlign='left';
    }
    view.font='bold 12px ui-monospace, monospace';
    for(const p of reference||points){
      const x=p.x*4,y=p.y*4,size=real()?21:38;
      const label=p.start+'  '+p.map;
      const w=Math.min(190,view.measureText(label).width+18);
      const left=Math.max(2,Math.min(638-w,x-w/2)),top=y>size+26?y-size-26:y+size+4;
      view.fillStyle='#080c13ee';view.fillRect(left,top,w,21);
      view.strokeStyle=view.fillStyle=reference?'#ffc276':'#85ffd8';
      view.strokeRect(x-size,y-size,size*2,size*2);
      view.fillText(label,left+9,top+15,w-18);
    }
    requestAnimationFrame(draw);
  }
  draw();
  el('probe').onclick=async()=>{
    const s=session;
    if(!s||playing||scanning)return;
    scanning=true;controls();
    s.colour=palette.White;s.levels[0]=1;
    message('Testing '+s.lamps[0].start+' for two seconds. Check that just one fixture responds.');
    await sleep(2000);
    if(session!==s)return;
    s.levels.fill(0);scanning=false;controls();
    message('Test ended. Confirm darkness. If the wrong light responded, black out and check the patch.');
  };
  el('scan').onclick=async()=>{
    const s=session;
    if(!s||playing||scanning)return;
    scanning=true;points=[];controls();
    el('results').textContent='';
    const progress=el('progress');
    progress.value=0;progress.max=s.lamps.length*4;progress.hidden=false;
    const readings=[],skipped=new Map();
    function omit(reason,...slots){
      if(!skipped.has(reason))skipped.set(reason,[]);
      skipped.get(reason).push(...slots);
    }
    let checking='';
    async function capture(index){
      s.levels=s.lamps.map((_,i)=>Number(i===index));
      const start=performance.now();
      await sleep(captureDelay());
      if(session!==s)throw Error('Scan cancelled');
      if(real()&&fresh<start+sampleAfterMs)throw Error('Camera too slow for this test.');
      progress.value++;
      return sample();
    }
    try{
      s.colour=palette.White;
      for(const [i,f] of s.lamps.entries()){
        checking=(auto()?'Slot ':'Fixture ')+f.start+(auto()?'':' · '+f.map);
        message(checking+' · '+(i+1)+' of '+s.lamps.length+' · about '+scanSeconds(s.lamps.length-i)+'s left');
        const failures=[];
        const read=async()=>Bench.locate(await capture(-1),await capture(i),reason=>failures.push(reason));
        const first=await read(),second=await read();
        s.levels.fill(0);
        const rejection=failures.length===2&&failures[0]!==failures[1]?
          'Pulse 1 · '+failures[0]+' Pulse 2 · '+failures[1]:
          failures.length===1?'Only pulse '+(first?'1':'2')+' detected. '+failures[0]:
          failures.length===2?failures[0]+' Both pulses failed.':'';
        if(auto()&&(!first||!second||first.tone!==second.tone)){
          omit(rejection||'The two pulses produced different colours.',f.start);
          continue;
        }
        if(rejection)throw Error(rejection);
        const point=Bench.confirm(first,second,auto()?[]:readings);
        readings.push({...point,...f,tone:first.tone});
      }
      checking='';
      const {valid,rejected}=auto()?Bench.discover(readings):{valid:readings,rejected:[]};
      const toneNames={R:'red',G:'green',B:'blue',W:'white','?':'unclear'};
      for(const {channels} of rejected){
        const reason=channels.some(c=>c.tone==='?')?
          'Unclear colour. Check exposure for blown-out spots and verify direct colour mode.':
          'No complete consecutive RGB, RGBW or white map. Check the channel mode.';
        const observed=channels.map(c=>c.start+' '+toneNames[c.tone]).join(', ');
        omit(reason+' Camera estimates · '+observed,...channels.map(c=>c.start));
      }
      const moved=reference?valid.filter((p,i)=>Math.hypot(p.x-reference[i].x,p.y-reference[i].y)>5):[];
      reference=null;
      points=valid;
      for(const [i,p] of points.entries()){
        const entry=document.createElement('span'),start=document.createElement('b');
        entry.dataset.index=i;
        entry.append(document.createElement('span'));
        entry.className='point';start.textContent=p.start+' '+p.map;
        entry.append(start,'  ·  x '+Math.round(p.x)+'  y '+Math.round(p.y));
        el('results').append(entry);
      }
      showSteps();
      if(skipped.size){
        const omitted=document.createElement('details'),summary=document.createElement('summary');
        omitted.className='omitted';
        omitted.open=!points.length;
        const slots=[...skipped.values()].flat().sort((a,b)=>a-b);
        summary.textContent='Unconfirmed slots omitted · '+slots.join(', ');
        omitted.append(summary);
        for(const [reason,addresses] of skipped){
          const line=document.createElement('p');
          line.textContent=addresses.join(', ')+' · '+reason;
          omitted.append(line);
        }
        el('results').append(omitted);
      }
      scanning=false;controls();
      if(moved.length)message('Position changed at '+moved.map(p=>p.start).join(', ')+'. Review the new positions before playing or saving.');
      else message(points.length?'Review '+points.length+' detected positions and channel maps. Play only if correct.':'No confirmed lamps. Check exposure, routing and channel mode.');
    }catch(error){
      if(session===s)dark('Scan stopped'+(checking?' at '+checking:'')+'. '+error.message+' Verify blackout.');
    }
  };
  el('quickDemo').onclick=async()=>{
    if(!canQuickDemo()||document.hidden)return;
    page('rig');
    await el('arm').onclick();
    const demoSession=session;
    if(!demoSession||demoSession.key||real())return;
    await el('scan').onclick();
    if(session===demoSession&&!real()&&points.length===demo.length&&document.body.dataset.page==='rig'){
      openMappedLive();
      message('Demo ready. Choose a palette and a chase, then press Play mapped lights.');
    }
  };
  el('play').onclick=()=>{
    if(!session||scanning||!points.length)return;
    previewFrame=null;previewLevels=points.map(()=>0);live.start();playing=true;controls();message('Playing mapped lamps. Esc disarms output.');
  };
  function render(s){
    const {colour,ms,level}=live.frame(performance.now(),palette[el('colour').value]);
    const levels=Bench.look(spatialPoints(),ms,pattern.value,widthControl.value,Number(floorControl.value)/100,travel.value).map(x=>x*level);
    previewFrame={ms,level};previewLevels=levels;
    if(auto()){
      const slots=Bench.frame(points,levels,colour);
      s.levels=s.lamps.map(f=>slots[f.start-1]/Bench.cap);
    }else{s.levels=levels;s.colour=colour}
  }
  setInterval(async()=>{
    const s=session;
    if(!s){
      if(real()&&stream&&previewReady!==!!cameraOK())guidance();
      return;
    }
    if(s.sending){
      if(performance.now()-s.sentAt>350)dark('Sender stalled. Verify independent blackout.');
      return;
    }
    if(s.key&&!cameraOK()){dark('Camera stalled. Verify blackout.');return}
    if(playing)render(s);
    if(!s.key)return;
    s.sending=true;s.sentAt=performance.now();
    try{await post('/frame',{key:s.key,levels:s.levels,colour:s.colour})}
    catch(error){if(session===s)dark(error.message+' Verify physical blackout.')}
    finally{s.sending=false}
  },50);
  controls();
})();
