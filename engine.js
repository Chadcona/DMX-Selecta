'use strict';
const Lab = (() => {
  const W=160,H=90, slots=()=>new Uint8Array(513);
  const primaries={R:[255,0,0],G:[0,255,0],B:[0,0,255],W:[255,255,255],A:[255,115,0]};
  const steps=[[0,[0,0,0]],[13,[255,0,0]],[43,[0,255,0]],[82,[0,0,255]],[110,[255,90,0]],[132,[190,0,255]],[175,[0,230,255]],[210,[255,35,105]],[238,[255,255,255]]];
  function random(seed){
    return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  }
  function createRig(seed=42,scenario='mixed'){
    const rng=random(seed);
    const shuffle=a=>{
      for(let i=a.length-1;i>0;i--){
        let j=Math.floor(rng()*(i+1)); [a[i],a[j]]=[a[j],a[i]];
      }
      return a;
    };
    const starts=shuffle([1,39,108,165,212,348,408,481]);
    const types=shuffle(['RGBWA','RGB','RGBW','M','RGBWA','RGB','M','RGBW']);
    const units=types.map((type,i)=>({
      x:Math.round(14+i*19+rng()*3), y:Math.round((i%2?39:20)+rng()*4),
      start:starts[i], type, map:shuffle([...type]).join(''),
      wheel:type==='M'?[[0,steps[0][1]],...shuffle(steps.slice(1).map(s=>s[1])).map((c,k)=>[steps[k+1][0]+Math.floor(rng()*9),c])]:null
    }));
    if(scenario==='shared') Object.assign(units[7],{...units[0],x:units[7].x,y:units[7].y});
    if(scenario==='hidden') units[4].hidden=true;
    function light(f,dmx){
      if(f.wheel) return f.wheel.filter(([v])=>dmx[f.start]>=v).at(-1)[1];
      return [0,1,2].map(k=>Math.min(255,Math.round([...f.map].reduce((sum,key,i)=>sum+primaries[key][k]*dmx[f.start+i]/255,0))));
    }
    const pixels=new Uint8ClampedArray(W*H*3);
    function camera(dmx,noise){
      // Ambient light, sensor noise, a fixed background lamp and diffuse LED spots.
      for(let i=0;i<pixels.length;i++) pixels[i]=12+rng()*noise;
      pixels.fill(208,3*(W*6+12),3*(W*6+16));
      for(const f of units){
        if(f.hidden) continue;
        const rgb=light(f,dmx);
        for(let y=-3;y<=3;y++) for(let x=-3;x<=3;x++){
          const gain=.78*Math.exp(-(x*x+y*y)/7);
          const p=((f.y+y)*W+f.x+x)*3;
          for(let k=0;k<3;k++) pixels[p+k]+=rgb[k]*gain;
        }
      }
      return pixels;
    }
    // The evaluator and viewer have the answer key. The detector receives only camera().
    function audit(found){
      let exact=0;
      for(const f of units){
        const hit=found.find(h=>Math.hypot(h.x-f.x,h.y-f.y)<2);
        if(hit && hit.start===f.start && hit.map===f.map &&
          (!f.wheel || hit.ranges.map(r=>r.lo).join()===f.wheel.map(r=>r[0]).join() &&
          hit.ranges.every((r,i)=>r.rgb.every((v,k)=>Math.abs(v-f.wheel[i][1][k])<28)))) exact++;
      }
      return {exact,total:units.length,extra:found.length-exact};
    }
    return {camera,audit,view:dmx=>units.map(f=>({x:f.x,y:f.y,rgb:light(f,dmx)}))};
  }
  function locate(bg,img){
    const mask=new Uint8Array(W*H),out=[];
    for(let i=0;i<mask.length;i++) for(let k=3*i;k<3*i+3;k++) if(img[k]-bg[k]>60) mask[i]=1;
    for(let i=0;i<mask.length;i++) if(mask[i]){
      const queue=[i]; mask[i]=0;
      let sx=0,sy=0;
      for(const p of queue){
        sx+=p%W; sy+=Math.floor(p/W);
        for(const q of [p-W,p+W,p-1,p+1]) if(mask[q] && Math.abs(q%W-p%W)<=1){
          mask[q]=0;queue.push(q);
        }
      }
      if(queue.length>=5) out.push({x:Math.round(sx/queue.length),y:Math.round(sy/queue.length),channels:[]});
    }
    return out.sort((a,b)=>a.x-b.x||a.y-b.y);
  }
  const distance=(a,b)=>Math.hypot(...a.map((x,k)=>x-b[k]));
  function read(img,bg,f){
    const rgb=[0,0,0];
    for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){
      const p=((f.y+dy)*W+f.x+dx)*3;
      for(let k=0;k<3;k++) rgb[k]+=img[p+k]-bg[p+k];
    }
    return rgb.map(v=>Math.max(0,Math.min(255,Math.round(v/5.82))));
  }
  function* detect(camera){
    let frames=0;
    const dmx=slots();
    function shot(a,b,v){
      dmx.fill(0); dmx.fill(v,a,b+1); frames++;
      return camera(dmx);
    }
    const bg=shot(1,512,0).slice();
    const found=locate(bg,shot(1,512,205));
    yield {stage:'Locate',frames,found};
    // Prune dark branches. Assumes independently visible, additive channels.
    const stack=[[1,512]];
    while(stack.length){
      const [a,b]=stack.pop(), img=shot(a,b,205);
      const hits=found.filter(f=>Math.max(...read(img,bg,f))>85);
      if(hits.length && a!==b){
        const mid=(a+b)>>1; stack.push([mid+1,b],[a,mid]);
      }else if(a===b) for(const f of hits) f.channels.push(a);
      yield {stage:'Find channels',frames,found};
    }
    for(const f of found){
      f.start=f.channels[0]; f.map='';f.ranges=[];
      for(const ch of f.channels){
        if(f.channels.length===1){
          // Sample all values so even narrow preset ranges are visible.
          for(let v=0;v<=255;v++){
            const rgb=read(shot(ch,ch,v),bg,f);
            const last=f.ranges.at(-1);
            if(!last || distance(rgb,last.rgb)>48) f.ranges.push({lo:v,hi:v,rgb});
            else last.hi=v;
            yield {stage:'Learn color ranges',frames,found};
          }
          f.map=f.ranges.length>1 && f.ranges.length<=32?'M':'?';
        }else{
          const rgb=read(shot(ch,ch,255),bg,f);
          const half=read(shot(ch,ch,128),bg,f);
          const key=Object.keys(primaries).find(k=>distance(rgb,primaries[k])<45 && distance(half,primaries[k].map(v=>v/2))<40);
          f.map+=key||'?';
          yield {stage:'Identify emitters',frames,found};
        }
      }
      f.type=['RGB','RGBW','RGBWA','M'].find(t=>[...t].sort().join('')===[...f.map].sort().join(''))||'Unknown';
      f.shared=found.some(g=>g!==f && g.channels.some(ch=>f.channels.includes(ch)));
      f.ready=!f.shared && f.type!=='Unknown';
    }
    return {found,frames};
  }
  function render(found,phase,effect){
    const dmx=slots();
    for(const f of found.filter(h=>h.ready)){
      const u=effect==='Vertical'?f.y/H:f.x/W;
      const d=Math.abs(u-phase);
      const level=effect==='All on'?1:Math.exp(-Math.pow(Math.min(d,1-d)/.15,2));
      const target=[Math.round(32+215*u),Math.round(218-140*u),255];
      if(f.map==='M'){
        const desired=level>.35?target:[0,0,0];
        const r=f.ranges.reduce((a,b)=>distance(a.rgb,desired)<distance(b.rgb,desired)?a:b);
        dmx[f.start]=(r.lo+r.hi)>>1;
      }else f.channels.forEach((ch,i)=>dmx[ch]=Math.round(level*(target['RGB'.indexOf(f.map[i])]||0)));
    }
    return dmx;
  }
  return {W,H,slots,createRig,detect,render};
})();
if(typeof module!=='undefined') module.exports=Lab;
