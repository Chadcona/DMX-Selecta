'use strict';
const Lab = (() => {
  const W=160,H=90, slots=()=>new Uint8Array(513);
  // Preserve the original Mixed sequence so saved seeds reproduce their rig.
  const mixedProfiles=['RGB','RGBW','RGBWA','M','MD'];
  const channelMaps=[...mixedProfiles,'RGBA','RGBD','RGBWD','RGBAD','RGBWAD','W'];
  const arrayTypes=Object.freeze(['Mixed',...channelMaps,'MFX','MDFX']);
  const addressOrders=Object.freeze(['Shuffled','Rows','Snake rows','Columns']);
  const primaries={R:[255,0,0],G:[0,255,0],B:[0,0,255],W:[255,255,255],A:[255,115,0]};
  const steps=[[0,[0,0,0]],[13,[255,0,0]],[43,[0,255,0]],[82,[0,0,255]],[110,[255,90,0]],[132,[190,0,255]],[175,[0,230,255]],[210,[255,35,105]],[238,[255,255,255]]];
  function random(seed){
    return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  }
  function createRig(seed=42,scenario='mixed',array={}){
    const rng=random(seed);
    const shuffle=(a,draw=rng)=>{
      for(let i=a.length-1;i>0;i--){
        let j=Math.floor(draw()*(i+1)); [a[i],a[j]]=[a[j],a[i]];
      }
      return a;
    };
    const grid=scenario==='array';
    const {rows=2,cols=4,type='Mixed',shape='Grid',mirror=false}=array;
    const cells=[];
    if(grid){
      if(![rows,cols].every(n=>Number.isInteger(n)&&n>=1&&n<=5) ||
         !['Grid','Border','Checker'].includes(shape) || !arrayTypes.includes(type))
        throw new RangeError('Invalid fixture array');
      for(let col=0;col<cols;col++)for(let row=0;row<rows;row++){
        if(shape==='Border' && col>0 && row>0 && col<cols-1 && row<rows-1)continue;
        if(shape==='Checker' && ((mirror?Math.min(col,cols-1-col):col)+row)%2)continue;
        cells.push({row,x:Math.round(W*(col+.5)/cols),y:Math.round(H*(row+.5)/rows)});
      }
    }
    const starts=shuffle(grid?Array.from({length:cells.length},(_,i)=>1+i*20):[1,39,108,165,212,348,408,481]);
    // Auto programs occupy selector ranges, never extra DMX slots.
    const profile=type.replace(/FX$/,'');
    const types=shuffle(grid?cells.map((_,i)=>type==='Mixed'?mixedProfiles[i%mixedProfiles.length]:profile):
      ['RGBWA','RGB','RGBW','M','RGBWA','RGB','M','RGBW']);
    const fixture=(type,draw=rng)=>({
      type,map:shuffle([...type],draw).join(''),
      wheel:type.includes('M')?[[0,steps[0][1]],...shuffle(steps.slice(1).map(s=>s[1]),draw).map((c,k)=>[steps[k+1][0]+Math.floor(draw()*9),c])]:null
    });
    const units=types.map((type,i)=>({
      ...(grid?cells[i]:{x:Math.round(14+i*19+rng()*3),y:Math.round((i%2?39:20)+rng()*4)}),
      start:starts[i],...fixture(type)
    }));
    if(grid && type!==profile){
      for(const f of units)f.wheel[6+Math.floor(rng()*2)][1]=null;
    }
    // Build overrides after the default rig so unedited rows retain their
    // original seeded channel maps. Mirror and pack the final footprints.
    if(grid&&array.rowTypes){
      // Earlier exports drew every override from one stream. Keep that
      // order on reload, but isolate new edits by row and rig seed.
      const streams=Array.from({length:rows},(_,i)=>array.independentRows?
        random(seed^Math.imul(i+1,0x9e3779b9)):rng);
      for(const f of units){
        const override=array.rowTypes[f.row];
        if(override==null)continue;
        if(!arrayTypes.includes(override)||override==='Mixed')throw new RangeError('Invalid row fixture');
        const draw=streams[f.row];
        Object.assign(f,fixture(override.replace(/FX$/,''),draw));
        if(override.endsWith('FX'))f.wheel[6+Math.floor(draw()*2)][1]=null;
      }
    }
    if(grid && mirror){
      for(const f of units.filter(f=>f.x>W/2)){
        const pair=units.find(g=>g.x===W-f.x && g.y===f.y);
        if(!pair)throw new Error('Missing mirror fixture');
        Object.assign(f,{type:pair.type,map:pair.map,wheel:pair.wheel});
      }
    }
    if(grid){
      // Assign addresses after all seeded draws and mirroring. Keep stage
      // order intact so changing the patch never moves a light or its cues.
      const {addressOrder='Shuffled'}=array;
      if(!addressOrders.includes(addressOrder))throw RangeError('Unknown address order');
      const order=units.slice();
      if(addressOrder==='Shuffled')order.sort((a,b)=>a.start-b.start);
      else if(addressOrder!=='Columns')order.sort((a,b)=>a.row-b.row||
        (addressOrder==='Snake rows'&&a.row%2?b.x-a.x:a.x-b.x));
      let next=1;
      for(const unit of order){
        unit.start=next;
        next+=array.packed?unit.map.length:20;
      }
    }
    if(scenario==='advanced'){
      for(const f of units){
        if(f.wheel){
          const step=f.wheel[6+Math.floor(rng()*2)];
          step[1]=null; // A time-dependent program inside an otherwise static wheel.
        }else if(f.type!=='RGB'){
          f.type+='D';
          f.map=shuffle([...f.type]).join('');
        }
      }
    }
    if(scenario==='wheel'){
      const pair=units.filter(f=>f.wheel);
      pair[0].map=shuffle(['D','M']).join('');
    }
    if(scenario==='shared') Object.assign(units[7],{...units[0],x:units[7].x,y:units[7].y});
    if(scenario==='hidden') units[4].hidden=true;
    const maxFirst=513-Math.max(...units.map(f=>f.start+f.map.length-1));
    if(grid&&array.firstAddress!==undefined){
      const first=array.firstAddress;
      if(!Number.isInteger(first)||first<1||first>maxFirst)
        throw RangeError('First address must be between 1 and '+maxFirst+' for this array.');
      for(const unit of units)unit.start+=first-1;
    }
    function light(f,dmx,time){
      if(f.wheel){
        const preset=f.wheel.filter(([v])=>dmx[f.start+f.map.indexOf('M')]>=v).at(-1)[1];
        const colour=preset??[0,1,2].map(k=>Math.round(127.5*(1+Math.cos(time*Math.PI/1500+k*2*Math.PI/3))));
        if(f.map.includes('D'))return colour.map(v=>Math.round(v*dmx[f.start+f.map.indexOf('D')]/255));
        return colour;
      }
      const master=f.map.indexOf('D');
      const gain=master<0?1:dmx[f.start+master]/255;
      return [0,1,2].map(k=>{
        const sum=[...f.map].reduce((v,key,i)=>key==='D'?v:v+primaries[key][k]*dmx[f.start+i]/255,0);
        return Math.round(gain*Math.min(255,sum));
      });
    }
    const pixels=new Uint8ClampedArray(W*H*3);
    function camera(dmx,noise,time=0){
      // Ambient light, sensor noise, a fixed background lamp and diffuse LED spots.
      for(let i=0;i<pixels.length;i++) pixels[i]=12+rng()*noise;
      pixels.fill(208,3*(W*6+12),3*(W*6+16));
      for(const f of units){
        if(f.hidden) continue;
        const rgb=light(f,dmx,time);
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
      let exact=0,missing=0;
      const mismatches=[],remaining=new Set(found.keys());
      for(const f of units){
        const i=found.findIndex((h,index)=>remaining.has(index)&&Math.hypot(h.x-f.x,h.y-f.y)<2);
        if(i<0){missing++;continue}
        remaining.delete(i);
        const hit=found[i];
        if(hit.start===f.start && hit.map===f.map &&
          (!f.wheel || hit.ranges.map(r=>r.lo).join()===f.wheel.map(r=>r[0]).join() &&
          hit.ranges.every((r,i)=>f.wheel[i][1]===null?r.dynamic:!r.dynamic && r.rgb.every((v,k)=>Math.abs(v-f.wheel[i][1][k])<28)))) exact++;
        else mismatches.push(i+1);
      }
      return {exact,total:units.length,missing,mismatches,extra:remaining.size};
    }
    return {camera,audit,maxFirst,view:(dmx,time=0)=>units.map(f=>({x:f.x,y:f.y,rgb:light(f,dmx,time)}))};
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
  function independentGroups(items,keys){
    const groups=[];
    for(const item of items){
      const ids=keys(item);
      let group=groups.find(g=>ids.every(id=>!g.used.has(id)));
      if(!group){
        group={used:new Set(),items:[]};
        groups.push(group);
      }
      for(const id of ids)group.used.add(id);
      group.items.push(item);
    }
    return groups.map(g=>g.items);
  }
  function* detect(camera){
    let frames=0;
    const dmx=slots();
    let time=0;
    function capture(delay=40){
      frames++; time+=delay;
      return camera(dmx,time);
    }
    const bg=capture().slice();
    dmx.fill(205,1);
    const found=locate(bg,capture());
    yield {stage:'Locate',frames,found};
    const lit=(img,f)=>Math.max(...read(img,bg,f))>85;
    // A required slot always extinguishes its spot when cut, even
    // alongside unrelated cuts. Combined cuts may also remove all the
    // emitters of a split fixture, so confirm candidates individually.
    let cuts=[{a:1,b:512,targets:found}];
    while(cuts.length){
      const children=[];
      for(const batch of independentGroups(cuts,cut=>cut.targets)){
        dmx.fill(205,1);
        for(const {a,b} of batch)dmx.fill(0,a,b+1);
        const img=capture();
        // Read every spot before capture reuses the camera buffer.
        const results=batch.map(({a,b,targets})=>({a,b,dark:targets.filter(f=>!lit(img,f))}));
        for(const {a,b,dark} of results){
          if(!dark.length)continue;
          if(a!==b){
            const mid=(a+b)>>1;
            children.push({a,b:mid,targets:dark},{a:mid+1,b,targets:dark});
            continue;
          }
          let confirmed=dark;
          if(batch.length>1){
            dmx.fill(205,1);dmx[a]=0;
            const single=capture();
            confirmed=dark.filter(f=>!lit(single,f));
          }
          if(confirmed.length){
            dmx.fill(0);dmx[a]=205;
            const solo=capture();
            for(const f of confirmed)if(!lit(solo,f))(f.required??=[]).push(a);
          }
          yield {stage:'Verify master dimmers',frames,found};
        }
        yield {stage:'Isolate master dimmers',frames,found};
      }
      cuts=children;
    }
    // Two interdependent slots can be a stepped selector plus intensity.
    // Require proportional response at two levels before assigning intensity.
    for(const f of found)if(f.required?.length===1)f.master=f.required[0];
    const pairs=found.filter(f=>f.required?.length===2);
    for(const batch of independentGroups(pairs,f=>f.required)){
      // Both possible channel orders share the same five exposures. Read
      // each spot before the next capture overwrites the pixel buffer.
      dmx.fill(255,1);
      const reference=capture();
      const candidates=batch.map(f=>({f,full:read(reference,bg,f),linear:[true,true]}));
      for(const index of [0,1])for(const value of [80,160]){
        dmx.fill(255,1);
        for(const f of batch)dmx[f.required[index]]=value;
        const img=capture();
        for(const {f,full,linear} of candidates){
          const expected=full.map(c=>c*value/255);
          if(distance(read(img,bg,f),expected)>=38)linear[index]=false;
        }
        yield {stage:'Distinguish selectors and dimmers',frames,found};
      }
      for(const {f,linear} of candidates){
        if(linear[0]!==linear[1])f.master=f.required[linear.indexOf(true)];
      }
    }
    const masters=found.filter(f=>f.master);
    // At each depth, probe blocks together only when no spot responded to
    // both parent blocks. A fixture spanning a split stays in both searches.
    let blocks=[{a:1,b:512,targets:found}];
    while(blocks.length){
      const children=[];
      for(const batch of independentGroups(blocks,block=>block.targets)){
        dmx.fill(0);
        for(const {a,b} of batch)dmx.fill(205,a,b+1);
        for(const f of masters)dmx[f.master]=255;
        const img=capture();
        for(const {a,b,targets} of batch){
          const hits=targets.filter(f=>lit(img,f));
          if(!hits.length)continue;
          if(a===b){
            for(const f of hits)f.channels.push(a);
          }else{
            const mid=(a+b)>>1;
            children.push({a,b:mid,targets:hits},{a:mid+1,b,targets:hits});
          }
        }
        yield {stage:'Find channels',frames,found};
      }
      blocks=children;
    }
    for(const f of found){
      if(f.master)f.channels.push(f.master);
      f.channels.sort((a,b)=>a-b);
      f.start=f.channels[0]; f.map=''; f.ranges=[];
      if(f.channels.length===1 || (f.channels.length===2 && f.master)){
        f.selector=f.channels.find(ch=>ch!==f.master);
      }
    }
    // Each independent spot can identify one emitter in the same exposure.
    // Keep overlapping addresses isolated so a second channel cannot tint a sample.
    const additive=found.filter(f=>!f.selector);
    for(const batch of independentGroups(additive,f=>f.channels)){
      const spots=batch.map(f=>({f,emitters:f.channels.filter(ch=>ch!==f.master),roles:new Map()}));
      const gated=spots.filter(({f})=>f.master);
      if(gated.length){
        dmx.fill(255,1);
        for(const {f} of gated)dmx[f.master]=128;
        const mid=capture();
        for(const {f,roles} of gated)
          roles.set(f.master,distance(read(mid,bg,f),[128,128,128])<40?'D':'?');
      }
      for(let i=0;;i++){
        const batch=spots.filter(s=>i<s.emitters.length);
        if(!batch.length)break;
        const probe=value=>{
          dmx.fill(0);
          for(const {f,emitters} of batch){
            if(f.master)dmx[f.master]=255;
            dmx[emitters[i]]=value;
          }
          const img=capture();
          return batch.map(({f})=>read(img,bg,f));
        };
        const full=probe(255),half=probe(128);
        batch.forEach(({emitters,roles},j)=>{
          const key=Object.keys(primaries).find(k=>distance(full[j],primaries[k])<45 &&
            distance(half[j],primaries[k].map(v=>v/2))<40);
          roles.set(emitters[i],key||'?');
        });
        yield {stage:'Identify emitters',frames,found};
      }
      for(const {f,roles} of spots)f.map=f.channels.map(ch=>roles.get(ch)).join('');
    }
    // Sample inside the existing hold as well as at its end. A programme
    // can cycle back to the same colour during the 750 ms interval.
    const wheels=found.filter(f=>f.selector);
    // White dimmers and stepped wheels can both have one required slot.
    // Verify proportional white output across the entire selector sweep.
    const whiteDimmers=new Set(wheels.filter(f=>!f.master));
    const previousFixed=new Map(),ramps=new Set();
    for(let v=0;wheels.length && v<=255;v++){
      dmx.fill(0);
      for(const f of wheels){if(f.master)dmx[f.master]=255;dmx[f.selector]=v;}
      const first=capture().slice(),middle=capture(290).slice(),lastFrame=capture(460);
      for(const f of wheels){
        const rgb=read(first,bg,f),mid=read(middle,bg,f),end=read(lastFrame,bg,f);
        const dynamic=distance(rgb,mid)>55||distance(rgb,end)>55;
        if(whiteDimmers.has(f)&&[rgb,mid,end].some(sample=>sample.some(c=>Math.abs(c-v)>22)))
          whiteDimmers.delete(f);
        const last=f.ranges.at(-1);
        // A gradual ramp can drift far from a range's first sample without
        // a discrete change between adjacent DMX values.
        if(!dynamic&&previousFixed.has(f)&&distance(rgb,last.rgb)>48&&
           distance(rgb,previousFixed.get(f))<32)ramps.add(f);
        if(dynamic)previousFixed.delete(f);
        else previousFixed.set(f,rgb);
        if(!last || dynamic!==last.dynamic || (!dynamic && distance(rgb,last.rgb)>48))
          f.ranges.push({lo:v,hi:v,dynamic,rgb:dynamic?null:rgb});
        else last.hi=v;
      }
      yield {stage:'Compare held colors',frames,found};
    }
    for(const f of found){
      if(whiteDimmers.has(f)||ramps.has(f)){
        f.map=whiteDimmers.has(f)?'W':'?'.repeat(f.channels.length);
        f.ranges=[];
        delete f.selector;
      }else if(f.selector){
        const fixed=f.ranges.filter(r=>!r.dynamic);
        const off=fixed.find(r=>Math.max(...r.rgb)<28);
        f.off=off?midpoint(off):null;
        f.map=f.ranges.length<=32 && fixed.some(r=>Math.max(...r.rgb)>85)?
          f.channels.map(ch=>ch===f.master?'D':'M').join(''):'?';
        f.transition=f.master?'Dimmer only':off?'Hold or cut':'Hold only';
      }
      f.type=channelMaps.find(t=>[...t].sort().join('')===[...f.map].sort().join(''))||'Unknown';
      f.shared=found.some(g=>g!==f && g.channels.some(ch=>f.channels.includes(ch)));
      f.ready=!f.shared && f.type!=='Unknown';
    }
    return {found,frames};
  }
  const midpoint=r=>(r.lo+r.hi)>>1;
  // In rhythmic mode, use row/column indices to prevent camera pixel
  // rounding from splitting a diagonal or a mirrored ring across beats.
  function wavePlan(active,effect,rhythmic,bpm){
    const axis=key=>[...new Set(active.map(f=>f[key]))].sort((a,b)=>a-b);
    const xs=axis('x'),ys=axis('y');
    const ripple=effect==='Ripple',reverse=effect==='Diagonal left';
    const points=active.map(f=>{
      const col=xs.indexOf(f.x),row=ys.indexOf(f.y);
      const x=(2*f.x-xs[0]-xs.at(-1))/W;
      const y=(2*f.y-ys[0]-ys.at(-1))/H;
      const group=ripple?(2*col-xs.length+1)**2+(2*row-ys.length+1)**2:
        row+(reverse?xs.length-1-col:col);
      const distance=ripple?Math.hypot(x,y):y+(reverse?-x:x);
      return {f,group,distance};
    });
    const groups=[...new Set(points.map(p=>p.group))].sort((a,b)=>a-b);
    const count=Math.max(1,groups.length);
    const distances=points.map(p=>p.distance);
    const min=Math.min(...distances),max=Math.max(...distances);
    const cues=points.map(({f,group,distance})=>{
      const rank=groups.indexOf(group);
      const position=max===min ? .5 : (distance-min)/(max-min);
      const u=rhythmic && count>1 ? rank/(count-1) : position;
      return {f,u,rank,center:rhythmic?(rank+.5)/count:.1+.8*position};
    });
    return {count,cues,unit:ripple?'ring':'diagonal',
      duration:rhythmic?count*60000/bpm:4500,cutRadius:Math.min(.08,.4/count)};
  }
  function chasePlan(found,effect,timing='Spatial',bpm=174,groupLines=false,reverse=false){
    if(reverse&&effect!=='All on'){
      // Reflect time only. Keep each light's palette coordinate and paired group.
      const plan=chasePlan(found,effect,timing,bpm,groupLines);
      for(const cue of plan.cues){
        cue.rank=plan.count-1-cue.rank;
        cue.center=1-cue.center;
      }
      return plan;
    }
    const active=found.filter(f=>f.ready);
    const vertical=effect==='Vertical';
    const paired=effect==='Centre out'||effect==='Outside in';
    const inward=effect==='Outside in';
    const rhythmic=timing==='Rhythmic';
    if(['Ripple','Diagonal right','Diagonal left'].includes(effect))return wavePlan(active,effect,rhythmic,bpm);
    const axis=f=>vertical?f.y:f.x;
    active.sort((a,b)=>axis(a)-axis(b)||a.x-b.x||a.y-b.y);
    const lines=[...new Set(active.map(axis))];
    const count=Math.max(1,paired?Math.ceil(lines.length/2):groupLines?lines.length:active.length);
    const midpoint=(lines[0]+lines.at(-1))/2;
    const cues=active.map((f,i)=>{
      const index=lines.indexOf(axis(f));
      let rank=groupLines?index:i;
      let u=axis(f)/(vertical?H:W);
      if(paired){
        // Match outside columns by rank, allowing for uneven camera spacing.
        const edge=Math.min(index,lines.length-1-index);
        rank=inward?edge:count-1-edge;
        u=count===1 ? .5 : 1-edge/(count-1);
      }
      // Reserve a margin at both ends to avoid wrapping the outer cue
      // onto the inner cue when the clock loops.
      const radius=paired?Math.abs(axis(f)-midpoint)/Math.max(1,midpoint-lines[0]):0;
      const spatial=paired ? .1+.8*(inward?1-radius:radius):u;
      return {f,u,rank,center:rhythmic?(rank+.5)/count:spatial};
    });
    return {
      duration:rhythmic?count*60000/bpm:4500,
      count,paired,
      cutRadius:Math.min(.08,.4/count),
      cues
    };
  }
  // Match Live so straight and dotted taps cannot create a false middle BPM.
  const tapTimeoutMs=1050,maxTapRatio=1.4;
  function tapTempo(taps,now){
    const gap=now-taps.at(-1);
    if(gap<240)return null;
    if(gap>tapTimeoutMs)taps.length=0;
    taps.push(now);
    if(taps.length>7)taps.shift();
    if(taps.length<3)return null;
    // Match Live when a skipped opening tap doubles one interval.
    if(taps.length===3){
      const first=taps[1]-taps[0];
      if(Math.max(first,gap)>maxTapRatio*Math.min(first,gap)){
        taps.shift();
        return null;
      }
    }
    const gaps=taps.slice(1).map((t,i)=>t-taps[i]).sort((a,b)=>a-b);
    const mid=Math.floor(gaps.length/2);
    // Equal support for two distant tempos. Keep the existing clock until
    // another tap breaks the tie instead of inventing an intermediate rate.
    const lower=gaps[gaps.length-1-mid];
    if(gaps[mid]>maxTapRatio*lower)return null;
    const interval=(gaps[mid]+lower)/2;
    return Math.min(200,Math.max(60,Math.round(60000/interval)));
  }
  // Stops are spatial RGB targets. The wheel solver still chooses only
  // measured fixed slots and queues changes while a fixture is lit.
  const palettes={
    Cool:[[32,218,255],[247,78,255]],
    Warm:[[255,0,20],[255,155,20]],
    Neon:[[0,248,255],[85,0,255],[255,0,136]],
    Sunset:[[255,144,0],[255,34,68],[162,0,255]],
    Forest:[[162,255,0],[0,255,92],[0,208,255]],
    'Red / Blue':[[255,0,0],[0,0,255]]
  };
  function targetRGB(name,u){
    const stops=Object.hasOwn(palettes,name)?palettes[name]:palettes.Cool;
    const x=Math.max(0,Math.min(1,u))*(stops.length-1);
    // Keep a clean two-colour split, including for rigs with an odd centre.
    if(name==='Red / Blue')return stops[x<.5?0:1].slice();
    const i=Math.min(stops.length-2,Math.floor(x));
    return stops[i].map((v,k)=>Math.round(v+(stops[i+1][k]-v)*(x-i)));
  }
  // Mix in the simulator's linear RGB model. White supplies the common
  // component, then amber replaces as much red and green as it can cover.
  // Round its green contribution exactly as the simulated lamp does.
  function additiveFrame(f,target,level,dmx){
    if(f.map==='W'){
      dmx[f.channels[0]]=Math.round(level*255);
      return;
    }
    const gain=f.master?1:level;
    const [r,g,b]=target.map(v=>Math.round(v*gain));
    const white=f.map.includes('W')?Math.min(r,g,b):0;
    const greenRatio=primaries.A[1]/255;
    const amber=f.map.includes('A')?Math.min(r-white,Math.round((g-white)/greenRatio)):0;
    const channels={R:r-white-amber,G:g-white-Math.round(amber*greenRatio),
      B:b-white,W:white,A:amber,D:Math.round(255*level)};
    f.channels.forEach((ch,i)=>{dmx[ch]=channels[f.map[i]]});
  }
  function masterGain(percent){
    return Number.isFinite(percent)?Math.max(0,Math.min(100,percent))/100:0;
  }
  // Pass a persistent Map for live cues. Keep the current slot until a
  // dark interval, then allow travel time before reopening the dimmer.
  function render(found,phase,effect,options={}){
    const {policy='Hold',palette='Cool',states=new Map(),now=0,settleMs=300}=options;
    const dmx=slots();
    const gain=masterGain(options.outputPercent===undefined?100:options.outputPercent);
    const plan=options.plan||chasePlan(found,effect,options.timing,options.bpm,false,options.reverse);
    for(const {f,u,center} of plan.cues){
      const advance=options.advance?.get(f)||0;
      const d=Math.abs(center-(phase+advance/plan.duration)%1);
      const offset=Math.min(d,1-d);
      const base=effect==='All on'?1:Math.exp(-Math.pow(offset/.15,2));
      const level=options.layer?options.layer(f,base):base;
      const target=options.mood?.(f)??targetRGB(palette,u);
      if(f.selector){
        const fixed=f.ranges.filter(r=>!r.dynamic && Math.max(...r.rgb)>28);
        if(!fixed.length)continue;
        const wanted=midpoint(fixed.reduce((a,b)=>distance(a.rgb,target)<distance(b.rgb,target)?a:b));
        const state=states.get(f.selector)||{slot:wanted,until:0};
        const cut=!f.master && policy==='Cut' && f.off!==null && effect!=='All on' && offset>=plan.cutRadius;
        // A continuous wash can still have a dark interval at the desk.
        // Only count step mute when the fixture has a verified off slot.
        // Match the final byte rounding in applyMaster. Even a low positive
        // gain can produce a zero dimmer, but it never scales a selector.
        const dimmer=Math.round(level*255);
        const closed=f.master?Math.round(dimmer*gain)===0:
          cut||((gain===0||options.muteSteps===true)&&Number.isInteger(f.off));
        if(closed && state.closed && state.slot!==wanted && now>=state.until){
          state.slot=wanted;
          state.until=now+settleMs;
        }
        state.closed=closed;
        state.pending=state.slot!==wanted;
        states.set(f.selector,state);
        dmx[f.selector]=cut?f.off:state.slot;
        if(f.master)dmx[f.master]=now<state.until?0:dimmer;
      }else additiveFrame(f,target,level,dmx);
    }
    return dmx;
  }
  // Apply after chase, solo and simulated transport delay. Never change a
  // colour selector numerically or scale both an emitter and its dimmer.
  function applyMaster(found,frame,percent,muteSteps=false){
    const result=frame.slice();
    const gain=masterGain(percent);
    for(const f of found){
      if(!f.ready)continue;
      if(f.master)result[f.master]=Math.round(frame[f.master]*gain);
      else if(f.selector){
        if((gain===0||muteSteps)&&Number.isInteger(f.off))result[f.selector]=f.off;
      }else for(const ch of f.channels)result[ch]=Math.round(frame[ch]*gain);
    }
    return result;
  }
  // Compare the first harmonic of the observed brightness envelope with
  // the scheduled centre. Circular averaging handles pulses across beat zero.
  function measureCycle(plan,samples){
    const tau=2*Math.PI;
    return plan.cues.map(({f,center},i)=>{
      const values=samples.map(s=>s.levels[i]);
      const low=Math.min(...values),high=Math.max(...values);
      if(samples.length<8 || high-low<35)return {f,ms:null};
      let x=0,y=0,total=0;
      samples.forEach(({phase},j)=>{
        const gap=(samples[(j+1)%samples.length].phase-samples[(j+samples.length-1)%samples.length].phase+1)%1;
        const w=Math.max(0,values[j]-low-8)*gap;
        x+=w*Math.cos(tau*phase);y+=w*Math.sin(tau*phase);total+=w;
      });
      if(!total || Math.hypot(x,y)<.4*total)return {f,ms:null};
      const delta=(Math.atan2(y,x)/tau-center+2.5)%1-.5;
      return {f,ms:Math.round(delta*plan.duration)};
    });
  }
  function cameraSample(plan,img,phase){
    const levels=plan.cues.map(({f})=>{
      const rgb=[0,0,0];
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const p=((f.y+dy)*W+f.x+dx)*3;
        for(let k=0;k<3;k++)rgb[k]+=img[p+k];
      }
      return Math.max(...rgb)/9;
    });
    return {phase,levels};
  }
  return {W,H,arrayTypes,addressOrders,palettes,targetRGB,slots,createRig,detect,chasePlan,tapTimeoutMs,tapTempo,render,applyMaster,cameraSample,measureCycle};
})();
if(typeof module!=='undefined') module.exports=Lab;
