'use strict';
// Loaded only by the generated local rehearsal page.
(()=>{
  const audio=new Audio();
  audio.preload='metadata';
  audio.volume=.4;
  const panel=document.createElement('section');
  panel.style.cssText='padding:12px 18px;border-bottom:1px solid #334052';
  const sceneColors={Break:'#87a8ff',Roll:'#60d9c2',Rise:'#ffca62',Peak:'#fa829f'};
  panel.innerHTML=`<style>
    #seekMix{appearance:none;display:block;width:100%;height:24px;margin:5px 0;cursor:pointer;
      background:transparent center / calc(100% - 14px) 12px no-repeat}
    #seekMix::-webkit-slider-thumb{appearance:none;width:14px;height:24px;
      border:2px solid #101621;background:white;border-radius:5px}
    #seekMix::-moz-range-thumb{box-sizing:border-box;width:14px;height:24px;
      border:2px solid #101621;background:white;border-radius:5px}
    #seekMix::-moz-range-track{background:transparent}
    #seekMix:focus-visible{outline:2px solid white;outline-offset:2px}
    #mixTransport{flex-wrap:wrap;gap:8px}
    #reviewTime{font:16px monospace;color:inherit;background:#101621;border:1px solid #44526b;border-radius:6px;padding:10px;width:14ch}
    #reviewTime[aria-invalid=true]{border-color:#ff7887}
    #mixVolume{width:96px;accent-color:#80f2cd}
    #mixVolumeValue{display:inline-block;min-width:4ch}
    #sceneKey{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px;margin-bottom:8px}
    #sceneKey button{padding:4px 9px;min-height:34px;font-size:13px}
  </style><div class="row"><h2 id="mixTitle"></h2><em id="mixInfo"></em></div>
    <p id="mixError" role="alert" hidden></p>
    <div class="row"><small id="mixAhead"></small>
      <div class="row"><button id="replayMix" disabled title="Seek four beats before the current scene">Replay transition</button>
      <button id="jumpMix" disabled>Next scene</button></div></div>
    <input type="range" id="seekMix" min="0" step=".1" value="0" aria-label="Mix position">
    <div id="sceneKey" role="group" aria-label="Skip to next scene by type"><small>Skip to next</small></div>
    <div class="row" id="mixTransport"><small id="mixTime"></small><button id="followMix">Auto looks</button>
    <button id="autoNext" hidden disabled aria-pressed="false">Auto next scene</button>
    <div class="row"><label for="mixVolume">Audio <span id="mixVolumeValue"></span></label>
    <input type="range" id="mixVolume" min="0" max="100" step="1" value="40">
    <button id="muteMix">Mute audio</button></div><a href="index.html" style="color:#80f2cd">Full desk</a></div>
    <details><summary>Review a timestamp</summary>
      <div class="row" style="flex-wrap:wrap">
        <label for="reviewTime">Mix time</label>
        <input id="reviewTime" type="text" placeholder="32:15.400" maxlength="16" autocomplete="off" aria-describedby="reviewStatus">
        <button id="goReview">Go to time</button>
        <button id="leadReview">4 beats before</button>
      </div>
      <small id="reviewStatus" role="status">Enter minutes:seconds or hours:minutes:seconds. Milliseconds are optional.</small>
    </details>
    <details><summary>Rehearsal rig</summary>
      <div class="row"><button id="mixLoad" disabled>Load show JSON</button>
      <input hidden id="mixFile" type="file" accept=".json,application/json">
      <button id="mixRestore" disabled>Restore demo rig</button></div>
      <small id="mixRigStatus" role="status">Wait for the rig scan.</small>
    </details>
    <details><summary>Light timing · <span id="syncOffset"></span></summary>
      <div class="row"><button id="lightsEarlier">10 ms earlier</button>
      <button id="lightsLater">10 ms later</button><button id="resetOffset">Reset timing</button></div>
    </details>`;
  $('monitor').prepend(panel);
  document.title=$('mixTitle').textContent=mixData.title;
  const analysisEnd=mixData.levels.length/10;
  let playbackEnd=analysisEnd;
  $('seekMix').max=playbackEnd;
  for(const id of ['rehearsalPanel','modes','tap','first'])$(id).style.setProperty('display','none','important');
  const demoShow=Show.parse(JSON.stringify(mixData.show));
  let importing=null,rigMessage='Demo rig';
  let borrowedPads=new Set();
  function describePad(slot,current=false){
    const number=mixPads[slot],look=presets[number-1];
    const label=look.label||look.effect;
    const colour=paletteLocked?$('palette').value+' locked':current?$('palette').value:look.palette;
    return 'Pad '+number+' · '+label+' / '+colour+(borrowedPads.has(number)?' (demo fallback)':'');
  }
  function rigControls(){
    const blocked=!!importing||scanning||!dark;
    $('mixLoad').disabled=$('mixRestore').disabled=blocked;
    const message=importing?'Reading show…':scanning?'Scanning rig…':!dark?
      'Press Blackout to change rigs.':rigMessage+' · Empty pads use demo looks. Press Play to start.';
    if($('mixRigStatus').textContent!==message)$('mixRigStatus').textContent=message;
  }
  function replaceRig(show,label){
    rigMessage=label;
    borrowedPads=new Set(demoShow.presets.flatMap((_,i)=>show.presets?.[i]?[]:[i+1]));
    follow(true);
    // Keep the imported settings isolated from the bundled rehearsal.
    loadShow(Show.rehearsalRig(show,demoShow));
    rigControls();
  }
  $('mixRestore').onclick=()=>{if(dark&&!scanning&&!importing)replaceRig(demoShow,'Demo rig')};
  $('mixLoad').onclick=()=>$('mixFile').click();
  $('mixFile').onchange=async()=>{
    const file=$('mixFile').files[0];
    $('mixFile').value='';
    if(!file||!dark||scanning||importing)return;
    const request=Symbol();
    importing=request;
    rigControls();
    try{
      if(file.size>1_000_000)throw Error('File too large');
      const text=await file.text();
      if(importing!==request)return;
      const show=Show.parse(text);
      if(dark&&!scanning)replaceRig(show,'Saved rig loaded');
      else rigMessage='Import cancelled. Rig unchanged';
    }catch{
      if(importing!==request)return;
      rigMessage='Load failed. Choose a Selecta simulation JSON up to 1 MB. Rig unchanged';
    }finally{
      if(importing===request){
        importing=null;
        rigControls();
      }
    }
  };
  let automatic=true,previousSceneStart=-1;
  let returnBeat=null;
  function scheduleReturn(target){
    returnBeat=target?.beat??null;
    $('autoNext').setAttribute('aria-pressed',String(returnBeat!==null));
    $('autoNext').textContent=target?'Cancel auto at '+target.scene:'Auto next scene';
  }
  $('autoNext').onclick=()=>{
    if(automatic||dark||!playing||queued)return;
    const {next}=currentFrame();
    scheduleReturn(returnBeat===null?next:null);
  };
  function follow(enabled){
    scheduleReturn(null);
    $('autoNext').hidden=enabled;
    automatic=enabled;
    if(enabled)mixOrigin=null;
    previousSceneStart=-1;
    $('followMix').setAttribute('aria-pressed',String(enabled));
    $('followMix').textContent=enabled?'Auto looks on':'Auto looks off';
  }
  follow(true);
  $('followMix').onclick=()=>{cancelLaunch();follow(!automatic)};
  for(const id of ['quickEffects','quickPalette','presets','midiPads']){
    $(id).addEventListener('click',event=>{
      if(id==='quickPalette'&&paletteLocked)return;
      const button=event.target.closest('button');
      if(button && (id!=='midiPads'||[...$(id).children].indexOf(button)<8))follow(false);
    },true);
  }
  document.addEventListener('keydown',e=>{
    if(frames&&deskShortcut(e)&&/^[1-8]$/.test(e.key))follow(false);
  },true);
  $('timing').addEventListener('change',()=>follow(false));
  function showVolume(){
    const level=Math.round(audio.volume*100);
    $('mixVolume').value=level;
    $('mixVolumeValue').textContent=level+'%';
    $('mixVolume').setAttribute('aria-valuetext',level+' percent'+(audio.muted?', muted':''));
    $('muteMix').textContent=audio.muted?'Unmute audio':'Mute audio';
  }
  $('mixVolume').oninput=()=>{
    audio.volume=+$('mixVolume').value/100;
    showVolume();
  };
  $('muteMix').onclick=()=>{
    audio.muted=!audio.muted;
    showVolume();
  };
  audio.onvolumechange=showVolume;
  showVolume();
  let delayMs=0;
  function currentFrame(){
    return mixFrame(mixData,Math.min(audio.currentTime,playbackEnd),delayMs,playbackEnd);
  }
  // Keep even a very short final scene inside the playable interval.
  function enterScene(time){
    seek(time+Math.min(.01,(playbackEnd-time)/2));
  }
  const sceneButtons=Object.entries(sceneColors).map(([name,color])=>{
    const button=document.createElement('button');
    button.textContent='■ '+name;
    button.style.color=color;
    button.disabled=true;
    button.setAttribute('aria-label','Next '+name);
    const starts=[];
    button.onclick=()=>{
      const target=starts.find(t=>t>audio.currentTime);
      if(target!==undefined)enterScene(target);
    };
    $('sceneKey').append(button);
    return {name,button,starts};
  });
  function paintTimeline(){
    // Each run shares one next cue. Paint it once, in media time, so
    // the bar and the jump buttons stay aligned after a timing adjustment.
    const duration=playbackEnd;
    const stops=[];
    for(const {starts} of sceneButtons)starts.length=0;
    let start=0;
    for(const {scene,next} of sectionsFor(mixData)){
      const end=next?Math.min(duration,next.time+delayMs/1000):duration;
      if(end<=start)continue;
      if(start>0)sceneButtons.find(item=>item.name===scene).starts.push(start);
      stops.push(sceneColors[scene]+' '+100*start/duration+'% '+100*end/duration+'%');
      start=end;
      if(start===duration)break;
    }
    $('seekMix').style.backgroundImage='linear-gradient(to right, '+stops.join(', ')+')';
  }
  function setDelay(ms){
    delayMs=Math.min(250,Math.max(-250,ms));
    paintTimeline();
    $('syncOffset').textContent=delayMs===0?'Original':Math.abs(delayMs)+' ms '+(delayMs<0?'early':'late');
    $('lightsEarlier').disabled=delayMs===-250;
    $('lightsLater').disabled=delayMs===250;
    $('resetOffset').disabled=delayMs===0;
  }
  setDelay(0);
  $('lightsEarlier').onclick=()=>setDelay(delayMs-10);
  $('lightsLater').onclick=()=>setDelay(delayMs+10);
  $('resetOffset').onclick=()=>setDelay(0);
  function seek(time){
    scheduleReturn(null);
    mixOrigin=null;
    audio.currentTime=Math.min(time,playbackEnd);
    // Wheel travel uses elapsed render time. Preserve held colours and
    // dimmer deadlines across jumps in either direction on the audio clock.
    cancelLaunch();
  }
  $('seekMix').oninput=()=>seek(+$('seekMix').value);
  function reviewTimestamp(lead){
    const field=$('reviewTime');
    const match=/^(?:(\d+):([0-5]\d)|(\d+)):([0-5]\d(?:\.\d{1,3})?)$/.exec(field.value.trim());
    const seconds=match?Number(match[1]||0)*3600+Number(match[2]||match[3])*60+Number(match[4]):NaN;
    const valid=Number.isFinite(seconds)&&seconds<playbackEnd;
    field.setAttribute('aria-invalid',String(!valid));
    if(!valid){
      $('reviewStatus').textContent='Enter a time within the mix, for example 0:03.250.';
      return;
    }
    // Review markers are audio timestamps. Lighting trim never moves them.
    const target=lead?Math.max(0,timeAtBeat(mixData,mixPosition(mixData,seconds).beat-4)):seconds;
    seek(target);
    $('reviewStatus').textContent='Seek requested at '+target.toFixed(3)+' seconds.';
  }
  $('goReview').onclick=()=>reviewTimestamp(false);
  $('leadReview').onclick=()=>reviewTimestamp(true);
  $('reviewTime').onkeydown=event=>{
    if(event.key==='Enter'&&!event.repeat&&!event.isComposing)reviewTimestamp(false);
  };
  $('replayMix').onclick=()=>{
    const {replayTime}=currentFrame();
    if(replayTime!==null)seek(replayTime);
  };
  $('jumpMix').onclick=()=>{
    const {next}=currentFrame();
    // Land just inside the scene despite media timestamp rounding.
    if(next)enterScene(next.time);
  };
  let playRequest=0;
  const blackout=$('off').onclick;
  $('off').onclick=()=>{playRequest++;scheduleReturn(null);audio.pause();blackout()};
  const toggle=$('play').onclick;
  function failed(){
    $('off').click();
    $('mixError').textContent='Audio unavailable. Check the local M4A file and browser playback support, then retry Play.';
    $('mixError').hidden=false;
  }
  // Level windows round the recording up to 100 ms. Leave room for AAC
  // padding, but stop a stale rehearsal paired with a different-length file.
  function durationMatches(){
    if(!Number.isFinite(audio.duration))return true;
    if(Math.abs(audio.duration-analysisEnd)<=.25){
      const end=Math.min(audio.duration,analysisEnd);
      if(end!==playbackEnd){
        playbackEnd=end;
        $('seekMix').max=end;
        paintTimeline();
      }
      return true;
    }
    $('off').click();
    $('mixError').textContent='Audio length differs from this rehearsal. Rebuild the audio preview and analysis from the same recording, then reload.';
    $('mixError').hidden=false;
    return false;
  }
  audio.onerror=failed;
  audio.onloadedmetadata=audio.ondurationchange=durationMatches;
  // Browser media keys and interruptions can pause the element outside
  // our buttons. Ignore stale pause events after an immediate restart.
  audio.onpause=()=>{
    if(audio.paused&&!audio.ended&&playing&&!dark){playRequest++;scheduleReturn(null);toggle()}
  };
  audio.onplaying=()=>{
    // A media-key resume must never start audio behind a latched blackout.
    if(dark||!playing){audio.pause();return}
    if(durationMatches())$('mixError').hidden=true;
  };
  audio.onended=()=>{mixOrigin=null;$('off').click()};
  $('play').onclick=()=>{
    if(!durationMatches())return;
    // A delayed read belongs only to the blackout in which it started.
    if(importing){
      importing=null;
      rigMessage='Import cancelled. Rig unchanged';
    }
    // An older play promise may reject after a pause and a successful retry.
    // Only a failure of the current request should latch blackout.
    const request=++playRequest;
    toggle();
    if(playing)audio.play().catch(()=>{if(request===playRequest)failed()});
    else{scheduleReturn(null);audio.pause()}
  };
  const clock=t=>[Math.floor(t/3600),num(Math.floor(t/60)%60),num(Math.floor(t)%60)].join(':');
  mixDriver=()=>{
    rigControls();
    const frame=currentFrame();
    if(!live)switchMode(true);
    $('bpm').value=frame.bpm;
    // Wait for a distinct scene, even when its preceding look spans
    // several four-bar sections or the render loop skips the boundary.
    if(returnBeat!==null&&playing&&!dark&&frame.beat>=returnBeat)follow(true);
    if(returnBeat!==null&&!frame.next)scheduleReturn(null);
    $('autoNext').disabled=automatic||!playing||dark||!!queued||!frame.next;
    // Repeated four-bar estimates belong to one cue. Recalling the same
    // pad mid-scene would discard a palette the operator just unlocked.
    if(previousSceneStart!==frame.sceneStartBeat){
      previousSceneStart=frame.sceneStartBeat;
      if(automatic){
        const pad=mixPads[frame.slot]-1;
        const slot=presets[pad];
        applyLook(slot);
        currentSlot=pad;
        controls();
      }
    }
    const info=frame.scene+' · ~'+frame.bpm+' BPM'+(frame.held?' · Tempo held':'')+
      (automatic?' · '+describePad(frame.slot,true):' · Manual');
    if($('mixInfo').textContent!==info)$('mixInfo').textContent=info;
    const next=frame.next;
    // Avoid showing five beats for a four-beat seek after clock inversion.
    const remaining=next?Math.max(1,Math.ceil(next.beat-frame.beat-1e-8)):0;
    const action=automatic?'Next':returnBeat!==null?'Auto return':'Suggestion';
    const ahead=next?action+' · '+next.scene+' at '+clock(next.time)+' · '+remaining+
      (remaining===1?' beat':' beats')+' · '+describePad(next.slot):'Final scene';
    if($('mixAhead').textContent!==ahead)$('mixAhead').textContent=ahead;
    for(const {button,starts} of sceneButtons){
      const disabled=!(starts.at(-1)>audio.currentTime);
      if(button.disabled!==disabled)button.disabled=disabled;
    }
    $('jumpMix').disabled=!next;
    $('replayMix').disabled=frame.replayTime===null;
    const position=Math.min(audio.currentTime,playbackEnd);
    $('seekMix').value=position;
    $('seekMix').setAttribute('aria-valuetext',clock(position)+' · '+frame.scene);
    $('mixTime').textContent=clock(position)+' / '+clock(playbackEnd);
    return frame;
  };
  mixDriver.reverseAt=(phase,plan,timing)=>{
    follow(false);
    const current=currentFrame();
    // Invert the playback phase equation at the click. Keep the other
    // clock's origin intact if the operator later changes timing modes.
    if(timing==='Rhythmic'){
      mixOrigin={...mixOrigin,beat:current.beat+.5-phase*plan.count};
    }else{
      mixOrigin={...mixOrigin,time:current.time-phase*plan.duration/1000};
    }
  };
  mixDriver.timeAtBeat=beat=>timeAtBeat(mixData,beat);
  audio.src='.local-mix/preview.m4a';
  loadShow(demoShow);
})();
