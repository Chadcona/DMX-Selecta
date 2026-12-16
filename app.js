'use strict';
const $=id=>document.getElementById(id);
const ctx=$('stage').getContext('2d'), sensor=$('feed').getContext('2d');
const colors={R:'#ff808b',G:'#66e5ae',B:'#88aaff',W:'#fff',A:'#ffbf6d'};
const num=i=>String(i).padStart(2,'0');
const css=c=>'rgb('+c.join(',')+')';
let seed=42,rig,found=[],chosen=0,frames=0,playing=false,dark=false,scanning=false,phase=0,last=0;
function controls(){
  for(const id of ['play','off','save','effect']) $(id).disabled=!frames;
  for(const id of ['shuffle','scan','scenario','noise']) $(id).disabled=scanning;
  $('play').textContent=playing?'Pause':'Play';
  $('count').textContent=scanning?'Scanning…':dark?'Blackout':frames?found.filter(f=>f.ready).length+' independently mapped':'Preview';
}
function reset(){
  rig=Lab.createRig(seed,$('scenario').value);
  $('seed').textContent='Rig '+seed+'  /  Universe 01';
  frames=0; found=[]; chosen=0; phase=0; playing=false; dark=false;
  $('status').textContent='Scan to locate lights and learn their DMX channels from virtual camera frames.';
  $('result').textContent='Awaiting scan';
  $('rows').innerHTML='';$('detail').textContent='Select a fixture after scanning.';
  $('meter').value=0; controls();
}
function select(i){
  chosen=i;
  [...$('rows').children].forEach((r,j)=>r.classList.toggle('active',i===j));
  const f=found[i]; if(!f)return;
  $('detail').innerHTML='<p>Fixture '+num(i+1)+' · '+(f.type==='M'?'Color presets':f.type)+'</p>'+
    (f.shared?'<p class="warn">Shared address. Excluded from playback.</p>':'')+
    (f.map==='M'? f.ranges.map(r=>'<div class="range"><span class="swatch" style="background:'+css(r.rgb)+'"></span>'+r.lo+' – '+r.hi+' <span class="mono">'+r.rgb.join(' / ')+'</span></div>').join(''):
    f.channels.map((ch,k)=>'<div class="range"><span class="swatch" style="background:'+colors[f.map[k]]+'"></span>DMX '+ch+' · '+({R:'Red',G:'Green',B:'Blue',A:'Amber',W:'White'}[f.map[k]]||'Unknown')+'</div>').join(''));
}
function finish(result){
  ({found,frames}=result); scanning=false; playing=true; dark=false;phase=0;
  const score=rig.audit(found);
  $('meter').value=1;
  $('status').textContent=found.length+' spots located in '+frames+' probes. '+(found.some(f=>f.shared)?'Shared addresses excluded.':score.exact<score.total?'Check camera visibility.':'Select a spot or row to inspect.');
  $('result').textContent=score.exact+' / '+score.total+' exact maps · '+score.extra+' unmatched detections';
  $('rows').innerHTML='';
  found.forEach((f,i)=>{
    const r=document.createElement('tr');r.tabIndex=0;
    const parts=[num(i+1),f.start,f.type==='M'?'Macro':f.type,f.map==='M'?f.ranges.length+' ranges':[...f.map].map(c=>'<span class="chip" style="background:'+colors[c]+'">'+c+'</span>').join(''),f.x+' / '+f.y,f.ready?'<em>Ready</em>':'<span class="warn">'+(f.shared?'Shared':'Review')+'</span>'];
    r.innerHTML=parts.map(v=>'<td>'+v+'</td>').join('');
    r.onclick=()=>select(i);r.onkeydown=e=>{if(e.key==='Enter')select(i)};
    $('rows').append(r);
  });
  select(Math.max(0,found.findIndex(f=>f.map==='M')));controls();
}
function scan(){
  reset();scanning=true;controls();
  const it=Lab.detect(d=>rig.camera(d,+$('noise').value));
  $('meter').removeAttribute('value'); $('result').textContent='Checking responses…';
  function batch(){
    const start=performance.now();
    do{
      const step=it.next();
      if(step.done){finish(step.value);return;}
      $('status').textContent=step.value.stage+' · '+step.value.frames+' probes';
    }while(performance.now()-start<12);
    requestAnimationFrame(batch);
  }
  batch();
}
function circle(x,y,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
function draw(dmx){
  const units=rig.view(dmx);
  const img=rig.camera(dmx,+$('noise').value);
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
    const color=f.shared?'#ffc276':i===chosen?'#80f2cd':'#ecf0fa';
    ctx.strokeStyle=color;ctx.lineWidth=i===chosen?5:1;ctx.beginPath();ctx.arc(x,y,36,0,7);ctx.stroke();
    ctx.textAlign='center';ctx.font='bold 22px monospace';ctx.fillStyle=color;ctx.fillText(num(i+1),x,y-69);
  });
}
function loop(t){
  if(t-last>32){
    if(playing)phase=(phase+Math.min(100,t-last)/4500)%1;
    last=t;
    const dmx=dark?Lab.slots():frames?Lab.render(found,phase,$('effect').value):Lab.slots().fill(138,1);
    draw(dmx);
  }
  requestAnimationFrame(loop);
}
$('stage').onclick=e=>{
  const r=e.target.getBoundingClientRect();
  const i=found.findIndex(f=>Math.hypot((e.clientX-r.left)*1280/r.width-f.x*8,(e.clientY-r.top)*660/r.height-f.y*7)<48);
  if(i>=0)select(i);
};
$('scan').onclick=scan;
$('shuffle').onclick=()=>{seed++;reset()};
$('scenario').onchange=$('noise').onchange=reset;
$('play').onclick=()=>{dark=false;playing=!playing;controls()};
$('off').onclick=()=>{dark=true;playing=false;controls()};
$('save').onclick=()=>{
  const a=document.createElement('a');
  const data={simulationOnly:true,seed,scenario:$('scenario').value,noise:+$('noise').value,width:160,height:90,frames,found};
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  a.download='selecta-sim-'+seed+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
reset();requestAnimationFrame(loop);
