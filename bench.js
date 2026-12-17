'use strict';
(()=>{
  const el=id=>document.getElementById(id),real=()=>el('mode').value==='real',auto=()=>el('method').value==='auto';
  const view=el('view').getContext('2d'),video=el('video'),device=el('device');
  const buffer=document.createElement('canvas');
  buffer.width=160;buffer.height=90;
  const camera=buffer.getContext('2d',{willReadFrequently:true});
  const demo=[{start:1,map:'RGB',x:128,y:47},{start:4,map:'GRB',x:30,y:55},{start:7,map:'BRG',x:77,y:28}];
  const palette={Red:[1,0,0],Green:[0,1,0],Blue:[0,0,1],White:[1,1,1]};
  let session=null,epoch=0,stream=null,cameraRequest=0,fresh=0,points=[],playing=false,scanning=false,pending=false;
  let reference=null,loading=false;
  const message=text=>el('message').textContent=text;
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function post(path,body,keepalive=false){
    const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive});
    const data=await response.json();
    if(!response.ok)throw Error(data.error);
    return data;
  }
  function controls(){
    const locked=!!session||pending||loading;
    el('loadMap').disabled=locked;
    el('saveMap').disabled=!points.length||scanning||pending||loading;
    el('scan').textContent=reference?'Check positions':'Scan';
    el('mapInfo').textContent=reference?
      'Loaded '+reference.length+' fixtures. Check channel order before arming. Amber boxes show saved positions.':
      'Save confirmed fixtures after a scan. Load while disarmed.';
    for(const id of ['mode','method','patch','first','last','host','universe','approved','refresh'])el(id).disabled=locked;
    el('device').disabled=locked||!!stream;
    el('camera').disabled=locked;
    el('arm').disabled=locked;
    el('probe').disabled=el('scan').disabled=!session||scanning||playing;
    el('play').disabled=!session||scanning||playing||!points.length;
    el('physical').hidden=el('consent').hidden=el('cameraPanel').hidden=!real();
    el('manual').hidden=auto();el('range').hidden=!auto();
    el('state').textContent=(real()?'Art-Net':'Demo')+' · '+(pending?'arming':!session?'disarmed':scanning?'scanning':playing?'playing':'armed');
  }
  function dark(reason='Disarmed. Check the lamps are dark.'){
    epoch++;
    const old=session;
    session=null;playing=scanning=false;
    if(old?.key||pending&&real())post('/dark',{},true).catch(()=>message('Cannot reach sender. Use independent blackout.'));
    message(reason);controls();
  }
  el('dark').onclick=()=>dark();
  document.addEventListener('keydown',e=>{if(e.key==='Escape')dark()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&(session||pending))dark('Page hidden. Output disarmed.')});
  function closeCamera(){
    cameraRequest++;
    stream?.getTracks().forEach(t=>t.stop());
    stream=null;video.srcObject=null;fresh=0;
    points=[];el('results').textContent='';el('approved').checked=false;
    el('camera').textContent='Start camera';controls();
  }
  window.addEventListener('pagehide',()=>{dark();closeCamera()});
  async function list(){
    try{
      const items=await navigator.mediaDevices.enumerateDevices();
      const selected=stream?.getVideoTracks()[0]?.getSettings().deviceId||device.value;
      device.replaceChildren(new Option('Default camera',''));
      for(const d of items)if(d.kind==='videoinput'&&d.deviceId)
        device.add(new Option(d.label||'Camera '+device.length,d.deviceId));
      if([...device.options].some(o=>o.value===selected))device.value=selected;
    }catch{message('Open the local bench in Chrome and check camera permissions.')}
  }
  el('refresh').onclick=list;
  el('camera').onclick=async()=>{
    if(stream||el('camera').textContent==='Cancel'){closeCamera();message('Camera stopped.');return}
    const id=++cameraRequest;
    el('camera').textContent='Cancel';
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
      function presented(){
        if(id!==cameraRequest)return;
        fresh=performance.now();
        video.requestVideoFrameCallback(presented);
      }
      video.requestVideoFrameCallback(presented);
      el('camera').textContent='Stop camera';
      message('Camera active. Confirm orientation and exposure before arming.');
      controls();list();
    }catch{if(id===cameraRequest){closeCamera();message('Camera unavailable. Check access and try another device in Chrome.')}}
  };
  function clearMap(){
    reference=null;
    points=[];el('results').textContent='';el('approved').checked=false;
    controls();
  }
  for(const id of ['patch','first','last','method'])el(id).oninput=clearMap;
  for(const id of ['host','universe'])el(id).oninput=()=>{
    if(reference)el('approved').checked=false;
    else clearMap();
  };
  el('mode').onchange=()=>{
    closeCamera();clearMap();
    el('patch').value='';el('method').value='auto';controls();
    el('first').value=real()?'':1;el('last').value=real()?'':9;
    el('hint').textContent=real()?'Use an isolated test line. UDP has no delivery acknowledgement.':'The demo simulates a scrambled three-light rig.';
    message(real()?'Start the camera before arming.':'Arm the demo and scan.');
    if(real())list();
  };
  el('saveMap').onclick=()=>{
    if(el('saveMap').disabled)return;
    try{
      const data=Bench.snapshot(points,el('mode').value);
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
      link.download='selecta-camera-'+data.mode+'.json';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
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
      clearMap();
      reference=saved;
      el('method').value='known';
      el('patch').value=saved.map(p=>p.start+' '+p.map).join('\n');
      message('Patch loaded in blackout. Review the channel map, arm and check positions before playing.');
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
    return stream&&fresh&&performance.now()-fresh<750;
  }
  el('arm').onclick=async()=>{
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
      if(reference)message('Confirm darkness and choose Check positions to locate each lamp again.');
      else message(link.key?'Sending dark frames via '+link.local+'. Confirm dark before scanning.':'Demo armed. Press Scan.');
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
  function draw(){
    if(!real())sample();
    if(!real()||cameraOK())view.drawImage(real()?video:buffer,0,0,640,360);
    else view.clearRect(0,0,640,360);
    view.font='bold 17px monospace';
    for(const p of reference||points){
      view.strokeStyle=view.fillStyle=reference?'#ffc276':'#85ffd8';
      view.strokeRect(p.x*4-22,p.y*4-22,44,44);
      view.fillText(p.start+' '+p.map,Math.max(3,Math.min(528,p.x*4-22)),Math.max(18,p.y*4-28));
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
    const readings=[],skipped=[];
    async function capture(index){
      s.levels=s.lamps.map((_,i)=>Number(i===index));
      const start=performance.now();
      await sleep(real()?900:95);
      if(session!==s)throw Error('Scan cancelled');
      if(real()&&fresh<start+550)throw Error('Camera too slow for this test.');
      return sample();
    }
    try{
      s.colour=palette.White;
      for(const [i,f] of s.lamps.entries()){
        message('Checking slot '+f.start+' · '+(i+1)+' of '+s.lamps.length);
        const read=async()=>Bench.locate(await capture(-1),await capture(i));
        const first=await read(),second=await read();
        s.levels.fill(0);
        if(auto()&&(!first||!second||first.tone!==second.tone)){skipped.push(f.start);continue}
        const point=Bench.confirm(first,second,auto()?[]:readings);
        readings.push({...point,...f,tone:first.tone});
      }
      const {valid,rejected}=auto()?Bench.discover(readings):{valid:readings,rejected:[]};
      for(const group of rejected)skipped.push(...group.channels.map(c=>c.start));
      const moved=reference?valid.filter((p,i)=>Math.hypot(p.x-reference[i].x,p.y-reference[i].y)>5):[];
      reference=null;
      points=valid;
      el('results').textContent=points.map(p=>p.start+' '+p.map+'  ·  x '+Math.round(p.x)+'  y '+Math.round(p.y)).join('\n')+
        (skipped.length?'\nUnconfirmed slots omitted · '+skipped.join(', '):'');
      scanning=false;controls();
      if(moved.length)message('Position changed at '+moved.map(p=>p.start).join(', ')+'. Review the new positions before playing or saving.');
      else message(points.length?'Review '+points.length+' detected positions and channel maps. Play only if correct.':'No confirmed lamps. Check exposure, routing and channel mode.');
    }catch(error){if(session===s)dark(error.message)}
  };
  el('play').onclick=()=>{
    if(!session||scanning||!points.length)return;
    playing=true;session.start=performance.now();controls();message('Playing mapped lamps. Esc disarms output.');
  };
  function render(s){
    const levels=Bench.look(points,performance.now()-s.start,el('effect').value);
    const colour=palette[el('colour').value];
    if(auto()){
      const slots=Bench.frame(points,levels,colour);
      s.levels=s.lamps.map(f=>slots[f.start-1]/Bench.cap);
    }else{s.levels=levels;s.colour=colour}
  }
  setInterval(async()=>{
    const s=session;
    if(!s)return;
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
