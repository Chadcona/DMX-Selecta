const form=document.querySelector('form'),note=document.querySelector('#status'),panel=document.querySelector('section');
let previous=null;
form.onchange=()=>{panel.hidden=true;note.textContent='Settings changed. Run again to update results.'};
form.onsubmit=e=>{
  e.preventDefault();
  const [packetRate,packetFrames=512]=form.elements.packetRate.value.split('-').map(Number);
  const options={packetRate,packetFrames,inputMs:+form.elements.input.value,cameraMs:+form.elements.delivery.value,fps:+form.elements.fps.value,gap:form.elements.rhythm.value==='gap',slowdown:form.elements.rhythm.value==='slow',speedup:form.elements.rhythm.value==='fast'};
  for(const el of form.elements)el.disabled=true;
  panel.hidden=true;note.textContent='Scanning virtual lamps and checking exposures…';
  setTimeout(()=>{
    try{
      const data=TimingLab.run(options),body=document.querySelector('tbody');
      body.replaceChildren();
      for(const {delay,arrival,before,after,forecasts} of data){
        const row=body.insertRow();
        for(const v of [delay,arrival,before.lag,after.lag,after.jitter,after.p95,forecasts,after.missed,after.extra])
          row.insertCell().textContent=v===null?'—':Math.round(v);
      }
      document.querySelector('#packetNote').textContent=options.packetRate?
        (packetFrames===128?'128 frames is a simulation only. Live still uses 256 or 512 frames. ':'')+
        'Only complete packets reach the simulation. At '+options.packetRate/1000+' kHz each packet spans '+(packetFrames*1000/packetRate).toFixed(2)+' ms. Audio delay is added separately. Shorter packets can still land on the same 30 Hz lighting update.':
        'Idealised comparison at 48 kHz. Each render receives every available sample without waiting for a packet.';
      document.querySelector('#packetDelta').textContent=TimingLab.packetComparison(previous,options,data)||
        (packetRate?'Compare reactive timing with all other settings held constant.':'');
      const compare=document.querySelector('#compare');
      compare.replaceChildren();
      if(packetRate){
        compare.append('Compare '+packetFrames+' frames with');
        for(const size of [512,256,128]){
          if(size===packetFrames)continue;
          const button=document.createElement('button');
          button.type='button';
          button.textContent=size+' frames'+(size===128?' (experimental)':'');
          button.onclick=()=>{
            form.elements.packetRate.value=String(packetRate)+(size===512?'':'-'+size);
            form.requestSubmit();
          };
          compare.append(button);
        }
      }
      previous={options,data};
      panel.hidden=false;
      const recovery=document.querySelector('#recovery');
      recovery.hidden=!options.slowdown&&!options.speedup;
      recovery.textContent=!recovery.hidden?'Time from the first kick at the new tempo to the next forecast command by lamp delay · '+
        data.map(({delay,resumeMs})=>delay+' ms → '+(resumeMs===null?'no forecast':(resumeMs/1000).toFixed(2)+' s')).join(' · '):'';
      const extra=data.some(f=>f.after.extra);
      note.textContent=options.speedup?
        'The rhythm sped up after kick ten. '+(extra?'An extra pulse was measured.':'No extra pulse was measured.'):
        options.slowdown?
        'The rhythm slowed after kick ten. '+(extra?'An early forecast produced an extra pulse. ':'')+'Prediction needs five regular hits to resume.':
        options.gap?'One kick was omitted. '+(extra?'The forecast still produced an extra pulse.':'No extra pulse was measured.'):
        'Prediction starts after five regular hits. Try a skipped kick or a tempo change to test recovery.';
    }catch(error){note.textContent=error.message}
    finally{for(const el of form.elements)el.disabled=false}
  },60);
};
