'use strict';
const DeskLive=(()=>{
  function blend(stops,phase){
    const i=Math.floor(phase),t=phase-i,w=t*t*(3-2*t);
    return stops[i%stops.length].map((v,k)=>v*(1-w)+stops[(i+1)%stops.length][k]*w);
  }
  function timing(sample,age){
    return !!sample && age<350 && sample.gain>0 && !sample.held && !sample.aligning && Number.isFinite(sample.beat);
  }
  function create(el){
    const journey=el('journey'),hold=el('hold'),sync=el('sync'),listen=el('listen');
    let phase=0,last=null,locked=false,stops=[],input,clock,received=0;
    const status=text=>{el('audioStatus').hidden=false;el('audioStatus').textContent=text};
    for(const name of [...Mood.decks.Duo,...Mood.decks.Trio])
      journey.add(new Option(name.split(' ').join(' → '),name));
    function reset(){
      stops=journey.value?journey.value.split(' ').map(name=>Mood.rgb(name).map(x=>x/255)):[];
      phase=0;last=null;locked=false;
      hold.disabled=!stops.length;
      hold.setAttribute('aria-pressed','false');hold.textContent='Lock colour';
      el('phase').textContent=stops.length?'Ready':'Solid';
      el('colourName').textContent=journey.value?'Blend':el('colour').value;
      el('ribbon').style.background=stops.length?'linear-gradient(90deg,'+journey.value.split(' ').map(n=>Mood.colours[n]).join(',')+')':Mood.colours[el('colour').value];
      for(const b of el('swatches').children)b.setAttribute('aria-pressed',String(!stops.length&&b.value===el('colour').value));
    }
    journey.onchange=reset;
    el('swatches').addEventListener('click',e=>{
      if(e.target.closest('button')){journey.value='';reset()}
    });
    hold.onclick=()=>{
      locked=!locked;last=null;
      hold.setAttribute('aria-pressed',String(locked));
      hold.textContent=locked?'Resume colour':'Lock colour';
      el('phase').textContent=locked?'Locked':'Blending';
    };
    el('master').oninput=()=>el('percent').textContent=el('master').value+'%';
    function disconnect(reason){
      input?.close();input=clock=null;received=0;
      listen.textContent='Connect audio';
      el('audioDevice').disabled=false;status(reason);
    }
    async function devices(){
      try{
        const menu=el('audioDevice'),selected=menu.value;
        const list=await navigator.mediaDevices.enumerateDevices();
        menu.replaceChildren(new Option('Default mic / line',''));
        for(const d of list)if(d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default')
          menu.add(new Option(d.label||'Input '+menu.length,d.deviceId));
        if([...menu.options].some(o=>o.value===selected))menu.value=selected;
      }catch{}
    }
    devices();
    listen.onclick=async()=>{
      if(input)return disconnect('Audio disconnected');
      try{
        const capture=openLiveInput({deviceId:el('audioDevice').value,moduleURL:'./desk-capture.js',
          onData:data=>{
            if(input!==capture)return;
            clock.push(data);received=performance.now();
          },onLoss:reason=>{if(input===capture)disconnect(reason)}});
        input=capture;
        listen.textContent='Cancel audio';el('audioDevice').disabled=true;
        clock=createStreamClock(capture.rate,2,{minBpm:Number(el('tempo').value)});
        try{await capture.ready}catch(err){if(input===capture)disconnect(err.message);return}
        if(input!==capture)return;
        listen.textContent='Disconnect audio';devices();
      }catch(err){disconnect(err.message)}
    };
    el('tempo').onchange=()=>clock?.setTempoRange(Number(el('tempo').value));
    window.addEventListener('pagehide',()=>disconnect('Audio disconnected'));
    setInterval(()=>{
      const sample=clock?.read(),age=performance.now()-received;
      if(sample)status((sample.detectedBpm?Math.round(sample.bpm)+' BPM · ':'')+(age>350?'Waiting for input':sample.tempoState));
      el('syncHint').textContent=sync.value==='free'?'Fixed speed · audio optional':
        timing(sample,age)?'Following the beat':'Waiting for a steady beat · playback dark';
    },250);
    reset();
    function frame(now,start,solid){
      const sample=clock?.read(),music=sync.value==='music';
      const active=!music||timing(sample,now-received);
      const delta=last===null?0:Math.max(0,now-last);
      last=now;
      if(active&&!locked&&stops.length){
        phase+=delta/(1000*Number(el('duration').value));
        el('phase').textContent=Math.floor(phase%1*100)+'%';
      }
      const colour=stops.length?blend(stops,phase):solid;
      if(stops.length)el('ribbon').style.background='rgb('+colour.map(c=>Math.round(c*255)).join(',')+')';
      return {colour,ms:music&&active?sample.beat*5000/16:now-start,
        level:active?Number(el('master').value)/100:0};
    }
    return {frame,start(){last=null}};
  }
  return {blend,timing,create};
})();
if(typeof module!=='undefined')module.exports=DeskLive;
