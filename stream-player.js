'use strict';
// Only arriving PCM enters the clock. Capture requires an explicit Connect.
// All lighting output remains simulated.
(()=>{
  document.title='DMX Selecta · Streaming rehearsal';
  for(const id of ['modes','tap','first','rehearsalPanel'])$(id).style.setProperty('display','none','important');
  const panel=document.createElement('article');
  panel.style.cssText='padding:14px 18px;margin:12px 0';
  panel.innerHTML=`<div class="row" style="flex-wrap:wrap">
    <h2>Streaming rehearsal</h2>
    <label>Source <select id="streamSource"><option>Local track</option><option>Mic / line</option></select></label>
    <label id="trackPicker">Local track <input id="streamFile" type="file" accept="audio/*"></label>
    <label id="inputPicker" hidden>Input <select id="inputDevice"><option value="">System default</option></select></label>
    <button id="inputConnect" hidden>Connect input</button>
    <button id="streamAuto" aria-pressed="true">Auto looks on</button>
    <label id="listenLevel">Audio <span id="streamLevel">0%</span> <input id="streamVolume" type="range" min="0" max="100" value="0"></label>
    <a href="timing.html" target="_blank" rel="noopener" style="color:#80f2cd">Timing lab ↗</a>
    <a href="index.html" style="color:#80f2cd">Full desk</a>
    </div><p id="streamMessage" role="status">Choose a recording, then press Play. Audio starts muted. Analysis uses only incoming audio.</p>
    <div id="streamStatus">
      <span id="streamInfo" class="mono"></span>
      <div id="inputPeaks" class="mono" hidden>
        <span>Input peak<br>dBFS</span>
        <div style="min-width:0">
          <div class="peakLane">L <span aria-hidden="true"><i></i></span><b></b></div>
          <div class="peakLane">R <span aria-hidden="true"><i></i></span><b></b></div>
        </div>
      </div>
    </div>
    <div id="balanceHint" role="status" style="color:#ffba76;font-size:13px"></div>
    <style>
      /* Keep the meters and controls in place as the tempo label changes.
         Reserve room for multi-line status only while monitoring audio. */
      #streamStatus{display:grid;align-items:center;gap:12px}
      #streamInfo{line-height:1.25;font-variant-numeric:tabular-nums}
      #streamStatus:has(#inputPeaks:not([hidden])){
        grid-template-columns:minmax(0,1fr) clamp(245px,34%,370px)}
      @media(max-width:850px){
        #streamStatus:has(#inputPeaks:not([hidden])) #streamInfo{min-height:3lh}
      }
      @media(max-width:630px){
        #streamStatus:has(#inputPeaks:not([hidden])){grid-template-columns:1fr;gap:6px}
      }
      @media(max-width:370px){
        #streamStatus:has(#inputPeaks:not([hidden])) #streamInfo{min-height:4lh}
      }
      #inputPeaks:not([hidden]){display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;
        gap:14px;font-size:12px;color:#b6c4da;line-height:1.6}
      .peakLane{display:grid;grid-template-columns:1ch 1fr 9ch;align-items:center;gap:8px;color:#83e9cd}
      .peakLane[data-full=true]{color:#ffba76}
      .peakLane b{text-align:right;white-space:pre;font-weight:500;font-variant-numeric:tabular-nums}
      .peakLane span{height:8px;background:#263145;position:relative;border-radius:3px;overflow:hidden}
      .peakLane i{display:block;height:100%;background:currentColor;transform-origin:left;transform:scaleX(0)}
      .peakLane span:after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(
        to right,transparent 0 calc(10% - 1px),#0a111c 0 10%)}
      #streamSource,#inputDevice{max-width:200px;font:500 14px system-ui;letter-spacing:normal;text-transform:none;padding:6px}
      #inputPicker[hidden],#trackPicker[hidden],#inputConnect[hidden],#listenLevel[hidden]{display:none}
      #reactPanel{display:grid;grid-template-columns:minmax(185px,1fr) minmax(210px,1fr) minmax(245px,1fr);
        gap:20px;border-top:1px solid #334052;margin-top:14px;padding-top:14px}
      #reactPanel label{display:flex;align-items:center;justify-content:space-between;gap:8px}
      #reactPanel select{font:500 14px system-ui;letter-spacing:normal;text-transform:none;padding:6px}
      #reactPanel input{width:100%;accent-color:#80f2cd}
      #reactPanel p{font-size:12px;margin:5px 0}
      #drumTools{margin-top:10px}
      #drumTools[hidden],#drumTune[hidden]{display:none}
      #drumTune{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;grid-column:1/-1}
      #drumTune label{margin-top:8px}
      #drumTune .gateFlag{float:right;color:#ffba76;font:12px ui-monospace,monospace;margin-top:5px}
      #drumTune output{min-width:58px;text-align:right}
      #drumTune input{min-width:0}
      #drumTune #fastSnare{width:18px;height:18px;flex:none}
      #drumEdit{font:500 14px system-ui;letter-spacing:normal;text-transform:none;padding:6px 10px;margin-top:8px}
      #drumRoutes{display:grid;gap:6px}
      #drumRoutes select{min-width:138px}
      #drumRoutes label span{flex:1;height:6px;background:#283443;overflow:hidden;border-radius:4px}
      #drumRoutes i,#spectrum i{display:block;height:100%;background:currentColor;transform-origin:left bottom}
      #spectrum{display:flex;gap:5px;height:70px;padding:6px 0;border-bottom:1px solid #334052}
      #spectrum i{flex:1;border-radius:4px 4px 0 0;background:linear-gradient(0deg,#287e88,#80f2cd)}
      #audioView{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
      #audioView button{font-size:13px;padding:6px 10px}
      #audioView button[aria-expanded=false]{color:#86efd2;background:#1c3532;border-color:#3c7566}
      #layerBypass[aria-pressed=true]{background:#392c1c;border-color:#a97d45;color:#ffcf93}
      #audioSummary{font-size:13px;line-height:1.5;color:#c9d9e5}
      #reactPanel.compact{align-items:center;gap:14px;padding-top:10px;margin-top:10px}
      .compact #drumRoutes select,.compact #drumTune,.compact #bandLabels{display:none}
      .compact #spectrum{height:40px}
      .compact #audioView{margin-bottom:4px}
      @media(max-width:840px){#reactPanel{grid-template-columns:1fr 1fr}#drumRoutes{grid-column:1/-1}}
      @media(max-width:540px){#reactPanel,#drumTune{grid-template-columns:1fr}}
    </style>
    <div id="reactPanel">
      <div>
        <div id="audioView"><small id="audioTitle">Audio response</small>
          <button id="layerBypass" hidden aria-label="Bypass audio layer" aria-pressed="false">Bypass</button>
          <button id="audioDetails" aria-expanded="true" aria-controls="audioSettings drumRoutes drumTune">Compact</button>
        </div>
        <div id="audioSummary" hidden></div>
        <div id="audioSettings"><label>Audio layer <select id="reactMode"><option>Off</option><option>Drums</option>
        <option>Spectrum</option><option>Both</option></select></label>
        <label style="margin-top:10px">Blend <input id="reactDepth" type="range" min="0" max="100" value="70">
        <output id="reactAmount">70%</output></label>
        <div id="spectrumTools" hidden style="margin-top:10px">
          <label>Bass position <select id="bassPosition"><option>Left</option><option>Right</option>
            <option>Centre</option><option>Edges</option></select></label>
        </div>
        <div id="drumTools" hidden>
          <label>Pattern <select id="drumPattern"></select></label>
          <button id="drumEdit" aria-controls="drumTune" aria-expanded="false">Fine tune drums ＋</button>
        </div>
        <p id="reactHint"></p>
        <details><summary style="cursor:pointer;color:#b6c4da">Input timing</summary>
          <div class="row" style="flex-wrap:wrap;margin:8px 0">
            <button id="streamTap" aria-keyshortcuts="T" disabled>Tap tempo</button>
            <button id="tempoLock" aria-keyshortcuts="L" disabled>Lock BPM</button>
            <button id="tempoAuto" aria-keyshortcuts="A" disabled>Auto tempo</button>
          </div>
          <p>Tap at least three beats during playback. Press T to tap, L to lock a tracked BPM or A for Auto tempo. These keys work in Compact view.</p>
          <label>Auto range <select id="tempoRange"><option value="165">165–185 BPM</option><option value="115">115–135 BPM</option></select></label>
          <label>Packets <select id="packetFrames"><option value="512">512 frames</option><option value="256">256 frames</option></select></label>
          <p>256 sends twice as many updates. Use 512 if playback stutters.</p>
        </details></div></div>
      <div><div class="row" style="flex-wrap:wrap"><small>Live spectrum</small>
        <span id="monitorTempo" class="mono" style="color:#83e9cd" hidden></span></div>
        <div id="spectrum" aria-hidden="true"></div>
        <div id="bandLabels" class="row"><small>Bass</small><small>Treble</small></div></div>
      <div id="drumRoutes"></div>
      <div id="drumTune" hidden>
        <div class="row" style="grid-column:1/-1;flex-wrap:wrap;gap:10px">
        <label style="margin:0">Preview
          <select id="drumPreview"><option value="">Full mix</option><option value="0">Kick only</option>
            <option value="1">Snare only</option><option value="2">Hi-hat only</option></select>
        </label>
        <button id="resetHits">Reset counts</button>
        </div>
      </div>
    </div>`;
  $('workspace').before(panel);
  const mode=$('reactMode'),depth=$('reactDepth');
  const bars=Array.from({length:10},()=>{
    const bar=document.createElement('i');
    bar.style.transform='scaleY(0)';
    $('spectrum').append(bar);
    return bar;
  });
  const routes=Reactive.names.map((name,i)=>{
    const label=document.createElement('label'),select=document.createElement('select');
    const meter=document.createElement('span'),fill=document.createElement('i');
    fill.style.color=['#ffb469','#fa91cc','#81dbff'][i];
    fill.style.transform='scaleX(0)';
    meter.append(fill);
    select.id=['kickRoute','snareRoute','hatRoute'][i];
    for(const route of Reactive.routes)select.add(new Option(route,route));
    select.value=Reactive.defaults[i];
    label.append(name,meter,select);
    $('drumRoutes').append(label);
    return {select,fill};
  });
  const pattern=$('drumPattern'),edit=$('drumEdit');
  for(const name of Object.keys(Reactive.patterns))pattern.add(new Option(name,name));
  const custom=new Option('Custom','');
  custom.disabled=true;
  pattern.add(custom);
  const drumTiming={fastSnare:false};
  const shape={peak:[],decay:[],gateDb:[],bass:'Left'};
  const bass=$('bassPosition');
  bass.onchange=()=>{shape.bass=bass.value};
  // Keep one session-local snapshot separate from the mutable live sliders.
  let lastCustom;
  function rememberCustom(){
    lastCustom={targets:routes.map(r=>r.select.value),peak:shape.peak.slice(),decay:shape.decay.slice()};
    custom.disabled=false;
    pattern.value='';
  }
  const sliders=routes.map(({select,fill},i)=>{
    const group=document.createElement('div');
    const title=document.createElement('strong');
    title.textContent=Reactive.names[i];
    title.style.color=fill.style.color;
    const flag=document.createElement('span');
    flag.className='gateFlag';
    flag.textContent='Below gate';
    flag.hidden=true;
    routes[i].flag=flag;
    const tally=document.createElement('span');
    tally.className='mono';
    tally.textContent='0 hits';
    routes[i].tally=tally;
    group.append(title,' ',tally,flag);
    $('drumTune').append(group);
    function slider(key,text,min,max,unit){
      const label=document.createElement('label'),input=document.createElement('input'),output=document.createElement('output');
      input.type='range';input.min=min;input.max=max;input.step=5;
      input.id=select.id.replace('Route',text);
      input.setAttribute('aria-label',Reactive.names[i]+' '+text);
      label.append(text,input,output);
      group.append(label);
      function set(value){
        input.value=value;
        input.setAttribute('aria-valuetext',value+unit);
        output.textContent=value+unit;
        shape[key][i]=value;
      }
      input.oninput=()=>{
        set(+input.value);
        if(key!=='gateDb')rememberCustom();
      };
      return set;
    }
    const peak=slider('peak','Peak',0,100,'%'),decay=slider('decay','Decay',30,500,' ms');
    // Input sensitivity stays independent of lighting preset changes.
    slider('gateDb','Gate',0,30,' dB')(0);
    if(i===1){
      const label=document.createElement('label'),roll=document.createElement('input');
      roll.type='checkbox';roll.id='fastSnare';
      roll.onchange=()=>{drumTiming.fastSnare=roll.checked};
      label.append('Fast snare rolls',roll);
      group.append(label);
    }
    select.onchange=rememberCustom;
    return preset=>{select.value=preset.targets[i];peak(preset.peak[i]);decay(preset.decay[i])};
  });
  pattern.onchange=()=>{
    const preset=pattern.value?Reactive.patterns[pattern.value]:lastCustom;
    if(preset)sliders.forEach(set=>set(preset));
  };
  pattern.onchange();
  // Keep the live meters mounted while folding away the routing controls.
  const details=$('audioDetails'),summary=$('audioSummary');
  const bypass=$('layerBypass'),preview=$('drumPreview');
  let bypassed=false;
  function setBypass(value){
    bypassed=value&&mode.value!=='Off';
    bypass.setAttribute('aria-pressed',String(bypassed));
    bypass.textContent=bypassed?'Bypassed':'Bypass';
  }
  bypass.onclick=()=>setBypass(!bypassed);
  details.onclick=()=>{
    const compact=details.getAttribute('aria-expanded')==='true';
    details.setAttribute('aria-expanded',String(!compact));
    details.textContent=compact?'Edit audio':'Compact';
    $('reactPanel').classList.toggle('compact',compact);
    if(compact)preview.value='';
    $('audioSettings').hidden=compact;
    summary.hidden=!compact;
    const drums=mode.value==='Drums'||mode.value==='Both';
    const name=drums?' · '+(pattern.value||'Custom'):'';
    const placement=mode.value==='Spectrum'||mode.value==='Both'?' · Bass '+shape.bass.toLowerCase():'';
    summary.textContent=mode.value==='Off'?'Meters only':mode.value+name+placement+' · '+depth.value+'% blend';
  };
  function expand(value){
    if(!value)preview.value='';
    $('drumTune').hidden=!value;
    edit.setAttribute('aria-expanded',String(value));
    edit.textContent=value?'Fine tune drums −':'Fine tune drums ＋';
  }
  edit.onclick=()=>expand($('drumTune').hidden);
  function updateRoutes(){
    preview.value='';
    const drums=mode.value==='Drums'||mode.value==='Both';
    routes.forEach(({select})=>select.disabled=!drums);
    $('spectrumTools').hidden=mode.value!=='Spectrum'&&mode.value!=='Both';
    $('drumTools').hidden=!drums;
    if(!drums)expand(false);
    depth.disabled=mode.value==='Off';
    bypass.hidden=depth.disabled;
    $('audioTitle').hidden=!depth.disabled;
    if(depth.disabled)setBypass(false);
    $('reactHint').textContent=mode.value==='Off'?'Meters only. Choose Drums, Spectrum or Both.':
      drums?'Estimated hits. Choose where each pulse lands.':'Bars rise from the bottom. Centre and Edges mirror the spectrum.';
  }
  mode.onchange=updateRoutes;
  depth.oninput=()=>$('reactAmount').textContent=depth.value+'%';
  updateRoutes();
  let layout;
  const message=$('streamMessage'),file=$('streamFile'),volume=$('streamVolume');
  // Keep tempo searches off the audio render thread. Transfer short blocks
  // of stereo samples while passing stereo through to the listening gain.
  const source=`
    class Capture extends AudioWorkletProcessor{
      constructor(options){
        super();
        this.silent=options?.processorOptions?.silent;
        this.frames=options?.processorOptions?.frames===256?256:512;
        this.data=new Int16Array(2*this.frames);
        this.port.onmessage=({data})=>{
          if(data===256||data===512)this.frames=data;
        };
        this.used=0;
      }
      process([input],[output]){
        if(!input.length){
          // Never splice pre-disconnect samples into a fresh packet. Leave
          // the watchdog running by posting nothing until input returns.
          this.used=0;
          for(let ch=0;ch<output.length;ch++)output[ch].fill(0);
          return true;
        }
        for(let ch=0;ch<output.length;ch++){
          if(this.silent)output[ch].fill(0);
          else output[ch].set(input[ch]||input[0]);
        }
        for(let i=0;i<input[0].length;i++){
          for(let ch=0;ch<2;ch++){
            const x=(input[ch]||input[0])[i];
            this.data[this.used++]=Math.max(-32768,Math.min(32767,Math.round(x*32768)));
          }
          if(this.used===this.data.length){
            this.port.postMessage(this.data,[this.data.buffer]);
            // Finish the old packet before switching to preserve every sample.
            this.data=new Int16Array(2*this.frames);
            this.used=0;
          }
        }
        return true;
      }
    }
    registerProcessor('stream-capture',Capture);`;
  const tempoRange=$('tempoRange');
  tempoRange.onchange=()=>session?.clock?.setTempoRange(Number(tempoRange.value));
  const packetFrames=$('packetFrames');
  packetFrames.onchange=()=>{
    const frames=Number(packetFrames.value);
    if(session?.liveInput)session.capture?.setFrames(frames);
    else session?.node?.port.postMessage(frames);
  };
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
  const sourceMenu=$('streamSource'),device=$('inputDevice'),connect=$('inputConnect');
  const moduleURL='data:text/javascript;charset=utf-8,'+encodeURIComponent(source);
  let listing=0;
  async function listInputs(){
    const id=++listing;
    try{
      const devices=await navigator.mediaDevices.enumerateDevices();
      if(id!==listing)return;
      const selected=device.value;
      device.replaceChildren(new Option('System default',''));
      for(const input of devices){
        if(input.kind==='audioinput'&&input.deviceId&&input.deviceId!=='default')
          device.add(new Option(input.label||'Input '+device.length,input.deviceId));
      }
      if([...device.options].some(o=>o.value===selected))device.value=selected;
      else if(selected)device.add(new Option('Unavailable input',selected,true,true));
    }catch{} // The system default can still be requested without a list.
  }
  function release(){
    const s=session;
    session=null;
    if(!s)return;
    if(s.liveInput)s.capture?.close();
    else{
      s.audio.pause();
      s.ctx.close().catch(()=>{});
      URL.revokeObjectURL(s.url);
    }
  }
  function inputStopped(reason){
    release();
    blackout();
    previous=-1;mixOrigin=null;
    connect.textContent='Connect input';
    sourceMenu.disabled=device.disabled=false;
    message.textContent=reason+' Blackout active. Choose an input and connect to try again.';
  }
  sourceMenu.onchange=()=>{
    if(!dark)return;
    release();
    previous=-1;mixOrigin=null;
    const mic=sourceMenu.value==='Mic / line';
    $('trackPicker').hidden=$('listenLevel').hidden=mic;
    $('inputPicker').hidden=connect.hidden=!mic;
    volume.disabled=mic;
    volume.value='0';$('streamLevel').textContent='0%';
    device.disabled=false;
    connect.textContent='Connect input';
    connect.disabled=!window.isSecureContext||!navigator.mediaDevices?.getUserMedia||!window.AudioWorkletNode;
    message.textContent=!mic?'Choose a recording, then press Play. Audio starts muted.':
      connect.disabled?'Live input unavailable. Use Chrome on localhost with microphone access.':
      'Choose an input and connect. Allow audio access when prompted. Monitoring is silent.';
    if(mic&&!connect.disabled)listInputs();
  };
  navigator.mediaDevices?.addEventListener?.('devicechange',()=>{
    if(!connect.hidden&&!session)listInputs();
  });
  connect.onclick=async()=>{
    if(session?.liveInput){inputStopped('Input released.');return}
    if(!dark||connect.hidden)return;
    const s=session={liveInput:true,ready:false};
    device.disabled=true;
    connect.textContent='Cancel input';
    message.textContent='Waiting for audio access…';
    try{
      s.capture=openLiveInput({deviceId:device.value,moduleURL,frames:Number(packetFrames.value),
        onData:data=>{
          if(session!==s)return;
          s.clock.push(data);
          if(!s.ready){
            s.ready=true;
            message.textContent=s.label+' · Monitoring silently. Press Play for lights or Disconnect to release.';
          }
        },
        onLoss:reason=>{if(session===s)inputStopped(reason)}
      });
      s.clock=createStreamClock(s.capture.rate,2,{gateDb:shape.gateDb,timing:drumTiming,minBpm:Number(tempoRange.value)});
      s.label=await s.capture.ready;
      if(session!==s)return;
      connect.textContent='Disconnect';
      message.textContent='Waiting for input samples…';
      listInputs();
    }catch(error){
      if(session===s)inputStopped(error.name==='NotAllowedError'?'Audio access denied. Check browser and system permissions.':
        'Unable to open input. Check the device and browser audio support.');
    }
  };
  window.addEventListener('pagehide',()=>{if(session?.liveInput)inputStopped('Input released.')});
  function stop(){
    request++;
    if(session){
      session.audio.pause();
      session.gain.gain.value=0;
      session.ctx.suspend().catch(()=>{});
    }
    sourceMenu.disabled=file.disabled=false;
  }
  $('off').onclick=()=>{
    if(session?.liveInput){inputStopped('Input released.');return}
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
    if(!track||!dark||!connect.hidden)return;
    $('off').click();
    release();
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
    const s=session={ctx,audio,gain,url:URL.createObjectURL(track),clock:createStreamClock(ctx.sampleRate,2,{gateDb:shape.gateDb,timing:drumTiming,minBpm:Number(tempoRange.value)})};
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
    ctx.audioWorklet.addModule(moduleURL).then(()=>{
      if(session!==s)return;
      const node=s.node=new AudioWorkletNode(ctx,'stream-capture',{
        outputChannelCount:[2],processorOptions:{frames:Number(packetFrames.value)}
      });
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
    if(session?.gain&&playing&&!dark)session.gain.gain.value=Number(volume.value)/100;
  };
  $('play').onclick=()=>{
    const s=session;
    if(!connect.hidden){
      if(!s?.ready){
        if(!s)message.textContent='Connect an input before starting the lights.';
        return;
      }
      s.frozen=playing?s.clock.read():null;
      toggle();
      sourceMenu.disabled=true;
      message.textContent=s.label+(playing?' · Live input active. Monitoring is silent. Blackout releases the input.':
        ' · Lights paused. Input still active. Press Play to rejoin live audio or Blackout to disconnect.');
      return;
    }
    if(!s?.ready||s.audio.error){
      message.textContent='Choose a playable local track and wait for audio setup.';
      return;
    }
    if(playing){
      stop();toggle();sourceMenu.disabled=file.disabled=true;
      message.textContent='Paused. Press Play to continue or Blackout to change tracks.';
      return;
    }
    if(s.audio.ended){
      s.clock=createStreamClock(s.ctx.sampleRate,2,{gateDb:shape.gateDb,timing:drumTiming,minBpm:Number(tempoRange.value)});
      s.taps=[];
      s.hitBaseline=null;
      s.audio.currentTime=0;
      previous=-1;mixOrigin=null;
    }
    const token=++request;
    toggle();
    sourceMenu.disabled=file.disabled=true;
    volume.oninput();
    message.textContent='Analysing as the track plays. Use Blackout to change tracks.';
    Promise.all([s.ctx.resume(),s.audio.play()]).catch(()=>{if(token===request)fail(s)});
  };
  // Each division spans 6 dB. Only actual full-scale samples set the held
  // warning, even when the rounded reading reaches zero.
  function paintPeak(lane,{db,full}){
    const scale=db===null?0:Math.max(0,Math.min(1,1+db/60));
    const text=(db===null?'−∞':String(db))+(full?' FULL':'     ');
    const label=lane.lastElementChild;
    if(label.textContent===text)return;
    label.textContent=text;
    lane.dataset.full=String(full);
    lane.firstElementChild.firstElementChild.style.transform='scaleX('+scale+')';
  }
  const peaks=$('inputPeaks'),lanes=peaks.querySelectorAll('.peakLane');
  const idle=createStreamClock().read();
  const tapButton=$('streamTap'),autoTempo=$('tempoAuto'),lockTempo=$('tempoLock');
  function paintTap(input){
    const active=session?.ready&&playing&&!dark;
    tapButton.disabled=!active;
    lockTempo.disabled=!active||input.manual||input.held||input.aligning;
    autoTempo.disabled=!active||!input.manual;
    const taps=session?.taps;
    if(taps&&(!active||performance.now()-taps.at(-1)>Lab.tapTimeoutMs))taps.length=0;
    const progress=taps?.length&&taps.length<3?'Tap '+taps.length+'/3':'';
    const label=progress||'Tap tempo';
    if(tapButton.textContent!==label)tapButton.textContent=label;
    if(taps?.length>=3&&session.mixedTaps)return 'Mixed tap speeds · Keeping current tempo. Tap again.';
    if(progress||!active||!input.manual)return progress;
    const estimate=input.detectedBpm===null?'No input estimate':'Detected '+input.detectedBpm+' BPM';
    return estimate+' · A for Auto tempo';
  }
  tapButton.onclick=()=>{
    if(!session?.ready||!playing||dark)return;
    const taps=session.taps??=[],previous=taps.at(-1);
    const bpm=Lab.tapTempo(taps,performance.now());
    // A rejected double tap must not change the previous decision.
    if(taps.at(-1)!==previous)session.mixedTaps=taps.length>=3&&bpm===null;
    if(bpm)session.clock.tapRate(bpm);
  };
  lockTempo.onclick=()=>{
    if(!session?.ready||!playing||dark)return;
    if(session.clock.lockTempo())session.taps=[];
  };
  autoTempo.onclick=()=>{
    if(!session?.ready||!playing||dark)return;
    session.taps=[];
    session.clock.tapRate(null);
  };
  // Use the desk's focus and repeat guards. A affects only the beat
  // clock, leaving manually selected looks and queued changes alone.
  document.addEventListener('keydown',event=>{
    if(!deskShortcut(event))return;
    if(event.key==='t'||event.key==='T')tapButton.click();
    if(event.key==='l'||event.key==='L')lockTempo.click();
    if(event.key==='a'||event.key==='A')autoTempo.click();
  });
  // Keep a display baseline separate from the attack count driving
  // chases. A new clock (including replay) starts with fresh totals.
  $('resetHits').onclick=()=>{
    if(!session?.clock)return;
    session.hitBaseline={clock:session.clock,counts:session.clock.read().hits.map(hit=>hit.count)};
  };
  mixDriver=()=>{
    if(!live)switchMode(true);
    // Read once per render. Only the lighting transport uses the snapshot.
    const input=session?.clock?.read()??idle;
    const tapProgress=paintTap(input);
    const frame=session?.frozen??input;
    const monitor=$('monitorTempo');
    monitor.hidden=!session?.frozen;
    if(!monitor.hidden){
      const label=input.held?input.tempoState:(input.tempoLocked?'Locked · ':input.manual?'Tap · ':'')+input.bpm+' BPM'+(input.aligning?' · Aligning beat':'');
      if(monitor.textContent!==label)monitor.textContent=label;
    }
    peaks.hidden=!session?.ready;
    if(!peaks.hidden)session.clock.inputLevels().forEach((level,i)=>paintPeak(lanes[i],level));
    const hint=$('balanceHint');
    const warning=session?.ready&&input.quietSide?
      input.quietSide+' channel very quiet. Check stereo routing if you expect both sides.':'';
    if(hint.textContent!==warning)hint.textContent=warning;
    $('bpm').value=frame.bpm;
    layout??=Reactive.layout(found);
    const meters=session?.liveInput?session.ready:playing&&!dark;
    bars.forEach((bar,i)=>bar.style.transform='scaleY('+(meters?input.spectrum[i]:0)+')');
    const baseline=session?.hitBaseline;
    routes.forEach(({fill,flag,tally},i)=>{
      const count=input.hits[i].count-(baseline&&baseline.clock===session.clock?baseline.counts[i]:0);
      const text=count+(count===1?' hit':' hits');
      if(tally.textContent!==text)tally.textContent=text;
      fill.style.transform='scaleX('+(meters?input.hits[i].pulse:0)+')';
      const hide=!meters||!input.hits[i].gated;
      if(flag.hidden!==hide)flag.hidden=hide;
    });
    // Only bypass the brightness overlay. Analysis and scene timing keep running.
    // Preview filters the overlay only. Keep every detector and chase
    // advancing so returning to the mix needs no reset or catch-up.
    const solo=preview.value;
    const targets=routes.map(({select},i)=>!solo||i===Number(solo)?select.value:'Off');
    frame.layer=bypassed?null:Reactive.layer(layout,frame,solo?'Drums':mode.value,targets,Number(depth.value)/100,shape);
    if(automatic&&previous!==frame.slot){
      previous=frame.slot;
      currentSlot=mixPads[frame.slot]-1;
      applyLook(presets[currentSlot]);
      controls();
    }
    const seconds=Math.floor(frame.time);
    const tempo=frame.heldSeconds>=1?frame.tempoState+' · '+Math.floor(frame.heldSeconds)+' s since tracking':frame.tempoState;
    const speed=frame.bpm+' BPM'+(frame.held?' fallback':'');
    const tapStatus=tapProgress?tapProgress+' · ':'';
    const info=tapStatus+(session?.frozen?'Lights paused · ':'')+Math.floor(seconds/60)+':'+num(seconds%60)+' · '+tempo+' · '+speed+' · '+frame.scene+(automatic?'':' · Manual');
    if($('streamInfo').textContent!==info)$('streamInfo').textContent=info;
    return frame;
  };
  mixDriver.timeAtBeat=target=>{
    const frame=session?.frozen??session?.clock?.read()??idle;
    return frame.time+(target-frame.beat)*60/frame.bpm;
  };
  mixDriver.reverseAt=(position,plan,timing)=>{
    setAuto(false);
    const frame=session?.frozen??session?.clock?.read()??idle;
    if(timing==='Rhythmic')mixOrigin={...mixOrigin,beat:frame.beat+.5-position*plan.count};
    else mixOrigin={...mixOrigin,time:frame.time-position*plan.duration/1000};
  };
  loadShow(Show.parse(JSON.stringify(streamShow)));
})();
