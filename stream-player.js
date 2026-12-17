'use strict';
// Browser rehearsal with a user-selected recording. Only the worklet's
// arriving PCM enters the clock. No access to microphones or DMX devices.
(()=>{
  document.title='DMX Selecta · Streaming rehearsal';
  for(const id of ['modes','tap','first','rehearsalPanel'])$(id).style.setProperty('display','none','important');
  const panel=document.createElement('article');
  panel.style.cssText='padding:14px 18px;margin:12px 0';
  panel.innerHTML=`<div class="row" style="flex-wrap:wrap">
    <h2>Streaming rehearsal</h2>
    <label>Local track <input id="streamFile" type="file" accept="audio/*"></label>
    <button id="streamAuto" aria-pressed="true">Auto looks on</button>
    <label>Audio <span id="streamLevel">0%</span> <input id="streamVolume" type="range" min="0" max="100" value="0"></label>
    <a href="index.html" style="color:#80f2cd">Full desk</a>
    </div><p id="streamMessage" role="status">Choose a recording, then press Play. Audio starts muted. Analysis uses only incoming audio.</p>
    <span id="streamInfo" class="mono"></span>`;
  $('workspace').before(panel);
  const message=$('streamMessage'),file=$('streamFile'),volume=$('streamVolume');
  // Keep tempo searches off the audio render thread. Transfer short blocks
  // of stereo samples while passing stereo through to the listening gain.
  const source=`
    class Capture extends AudioWorkletProcessor{
      constructor(){
        super();
        this.data=new Int16Array(1024);
        this.used=0;
      }
      process([input],[output]){
        if(!input.length)return true;
        for(let ch=0;ch<output.length;ch++)output[ch].set(input[ch]||input[0]);
        for(let i=0;i<input[0].length;i++){
          for(let ch=0;ch<2;ch++){
            const x=(input[ch]||input[0])[i];
            this.data[this.used++]=Math.max(-32768,Math.min(32767,Math.round(x*32768)));
          }
          if(this.used===this.data.length){
            this.port.postMessage(this.data,[this.data.buffer]);
            this.data=new Int16Array(1024);
            this.used=0;
          }
        }
        return true;
      }
    }
    registerProcessor('stream-capture',Capture);`;
  let session=null,automatic=true,previous=-1,request=0;
  const blackout=$('off').onclick,toggle=$('play').onclick;
  function setAuto(value){
    automatic=value;previous=-1;
    $('streamAuto').textContent=value?'Auto looks on':'Auto looks off';
    $('streamAuto').setAttribute('aria-pressed',String(value));
    if(value){mixOrigin=null;cancelLaunch()}
  }
  $('streamAuto').onclick=()=>setAuto(!automatic);
  for(const id of ['quickEffects','quickPalette','presets','midiPads']){
    $(id).addEventListener('click',event=>{
      const button=event.target.closest('button');
      if(!button||button.disabled||id==='quickPalette'&&paletteLocked)return;
      if(id==='midiPads'&&[...$(id).children].indexOf(button)>=8)return;
      setAuto(false);
    },true);
  }
  document.addEventListener('keydown',e=>{
    if(deskShortcut(e)&&/^[1-8]$/.test(e.key))setAuto(false);
  },true);
  $('timing').addEventListener('change',()=>setAuto(false));
  function stop(){
    request++;
    if(session){
      session.audio.pause();
      session.gain.gain.value=0;
      session.ctx.suspend().catch(()=>{});
    }
    file.disabled=false;
  }
  $('off').onclick=()=>{
    stop();blackout();
    if(session?.ready)message.textContent='Blackout. Press Play to resume or choose a different track.';
  };
  function fail(s){
    if(session!==s)return;
    $('off').click();
    message.textContent='Playback stopped. Choose a supported local track and check browser audio worklet support.';
  }
  file.onchange=()=>{
    const track=file.files[0];
    file.value='';
    if(!track||!dark)return;
    $('off').click();
    if(session){
      session.ctx.close().catch(()=>{});
      URL.revokeObjectURL(session.url);
      session=null;
    }
    mixOrigin=null;
    setAuto(true);
    volume.value='0';
    $('streamLevel').textContent='0%';
    $('streamInfo').textContent='';
    if(!window.AudioContext||!window.AudioWorkletNode||!window.isSecureContext){
      message.textContent='Audio worklets unavailable. Open this file in a browser with Web Audio support.';
      return;
    }
    let ctx;
    try{ctx=new AudioContext()}catch{
      message.textContent='Cannot start Web Audio. Close other audio sessions and try again.';
      return;
    }
    const audio=new Audio(),gain=ctx.createGain();
    const s=session={ctx,audio,gain,url:URL.createObjectURL(track),clock:createStreamClock(ctx.sampleRate,2)};
    gain.gain.value=0;
    gain.connect(ctx.destination);
    audio.onerror=()=>fail(s);
    audio.onended=()=>{
      if(session!==s)return;
      $('off').click();
      message.textContent='End of track. Choose another file or press Play to restart.';
    };
    audio.onpause=()=>{if(session===s&&playing&&audio.paused&&!audio.ended)$('off').click()};
    audio.onplaying=()=>{if(session!==s||dark||!playing)audio.pause()};
    audio.src=s.url;
    message.textContent='Preparing audio…';
    // File-origin pages can reject blob module URLs. This source is fixed
    // application code, independent of the chosen track and its metadata.
    const url='data:text/javascript;charset=utf-8,'+encodeURIComponent(source);
    ctx.audioWorklet.addModule(url).then(()=>{
      if(session!==s)return;
      const node=new AudioWorkletNode(ctx,'stream-capture',{outputChannelCount:[2]});
      node.onprocessorerror=()=>{s.ready=false;fail(s)};
      node.port.onmessage=({data})=>{
        if(session===s&&playing&&!dark)s.clock.push(data);
      };
      ctx.createMediaElementSource(audio).connect(node).connect(gain);
      s.ready=true;
      if(!audio.error)message.textContent='Press Play. Raise Audio to listen. Use Blackout to change tracks.';
    }).catch(()=>fail(s));
  };
  volume.oninput=()=>{
    $('streamLevel').textContent=volume.value+'%';
    if(session&&playing&&!dark)session.gain.gain.value=Number(volume.value)/100;
  };
  $('play').onclick=()=>{
    const s=session;
    if(!s?.ready||s.audio.error){
      message.textContent='Choose a playable local track and wait for audio setup.';
      return;
    }
    if(playing){
      stop();toggle();file.disabled=true;
      message.textContent='Paused. Press Play to continue or Blackout to change tracks.';
      return;
    }
    if(s.audio.ended){
      s.clock=createStreamClock(s.ctx.sampleRate,2);
      s.audio.currentTime=0;
      previous=-1;mixOrigin=null;
    }
    const token=++request;
    toggle();
    file.disabled=true;
    volume.oninput();
    message.textContent='Analysing as the track plays. Use Blackout to change tracks.';
    Promise.all([s.ctx.resume(),s.audio.play()]).catch(()=>{if(token===request)fail(s)});
  };
  const idle=createStreamClock().read();
  mixDriver=()=>{
    if(!live)switchMode(true);
    const frame=session?.clock.read()??idle;
    $('bpm').value=frame.bpm;
    if(automatic&&previous!==frame.slot){
      previous=frame.slot;
      currentSlot=mixPads[frame.slot]-1;
      applyLook(presets[currentSlot]);
      controls();
    }
    const seconds=Math.floor(frame.time);
    const info=Math.floor(seconds/60)+':'+num(seconds%60)+' · '+frame.bpm+' BPM · '+
      (frame.held?'Tempo held':'Tracking')+' · '+frame.scene+(automatic?'':' · Manual');
    if($('streamInfo').textContent!==info)$('streamInfo').textContent=info;
    return frame;
  };
  mixDriver.timeAtBeat=target=>{
    const frame=session.clock.read();
    return frame.time+(target-frame.beat)*60/frame.bpm;
  };
  mixDriver.reverseAt=(position,plan,timing)=>{
    setAuto(false);
    const frame=session?.clock.read()??idle;
    if(timing==='Rhythmic')mixOrigin={...mixOrigin,beat:frame.beat+.5-position*plan.count};
    else mixOrigin={...mixOrigin,time:frame.time-position*plan.duration/1000};
  };
  loadShow(Show.parse(JSON.stringify(streamShow)));
})();
