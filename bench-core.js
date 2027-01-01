'use strict';
const Bench=(()=>{
  const width=160,height=90,cap=38;
  function privateNode(ip){
    const parts=ip.split('.');
    if(parts.length!==4||parts.some(x=>! /^(0|[1-9]\d{0,2})$/.test(x)||Number(x)>255))return false;
    const [a,b]=parts.map(Number);
    return a===10||a===192&&b===168||a===172&&b>=16&&b<=31||a===169&&b===254;
  }
  function universeLabel(universe){
    if(!Number.isInteger(universe)||universe<1||universe>32768)return '';
    return 'DMXking '+universe+' → Art-Net '+(universe-1);
  }
  function setupIssue(ip,universe){
    if(!ip)return 'Enter the controller address in Setup → Node IP.';
    if(!privateNode(ip))return 'Check Node IP in Setup. Use a private IPv4 address.';
    if(!universeLabel(universe))return 'Choose a DMXking universe from 1 to 32768 in Setup.';
    return '';
  }
  function patch(text){
    const used=new Map();
    const leading=text.slice(0,text.length-text.trimStart().length).split('\n').length;
    const lamps=text.trim().split(/\n/).map((line,index)=>{
      const number=leading+index;
      const prefix='Line '+number+' · ';
      const [address,map,...rest]=line.trim().toUpperCase().split(/\s+/);
      const start=Number(address);
      if(!/^\d{1,3}$/.test(address)||start<1||!map||rest.length||start+map.length>513)
        throw Error(prefix+'Use one starting address and channel map per line, within slots 1–512.');
      const active=map.replaceAll('-','');
      if(!/^[DRGBWA]+$/.test(active)||new Set(active).size!==active.length||
        !(['D','W','DW','WD'].includes(active)||[...'RGB'].every(c=>active.includes(c))))
        throw Error(prefix+'Use a dimmer, white or RGB map. Add D for master, W for white, A for amber and - for verified zero slots.');
      const range=map.length===1?String(start):start+'–'+(start+map.length-1);
      const fixture={number,range,map};
      for(let i=0;i<map.length;i++){
        const prior=used.get(start+i);
        if(prior)throw Error(prefix+'Slot '+(start+i)+' overlaps line '+prior.number+
          '. '+map+' at '+range+' conflicts with '+prior.map+' at '+prior.range+'.');
        used.set(start+i,fixture);
      }
      return {start,map};
    });
    if(!lamps.length||lamps.length>25)throw Error('Use 1–25 lamps.');
    return lamps;
  }
  // A frame is always rebuilt from a dark universe. No raw slot writes from UI.
  function frame(lamps,levels,colour=[1,1,1]){
    const slots=new Uint8Array(512);
    const scale=n=>Number.isFinite(n)?Math.max(0,Math.min(n,1)):0;
    lamps.forEach(({map,start},i)=>{
      const value=Math.round(cap*scale(levels[i]));
      if(!value)return;
      const rgb=map.includes('R');
      const master=rgb||map.includes('W');
      for(const [j,k] of [...map].entries()){
        const index='RGB'.indexOf(k);
        slots[start-1+j]=index>=0?Math.round(value*scale(colour[index])):
          k==='D'?(master?255:value):k==='W'&&!rgb?value:0;
      }
    });
    return slots;
  }
  // Locate a dominant connected region in a pair of RGBA camera exposures.
  function locate(off,on,onReject){
    const n=width*height;
    if(off.length!==n*4||on.length!==n*4)throw Error('Unexpected camera resolution');
    const mask=new Uint8Array(n),regions=[];
    for(let i=0;i<n;i++){
      const j=i*4;
      const gain=Math.max(on[j]-off[j],on[j+1]-off[j+1],on[j+2]-off[j+2]);
      if(gain>=24)mask[i]=gain;
    }
    for(let i=0;i<n;i++){
      if(!mask[i])continue;
      let sum=0,x=0,y=0,size=0;
      const todo=[i],rgb=[0,0,0];
      while(todo.length){
        const p=todo.pop(),w=mask[p];
        if(!w)continue;
        mask[p]=0;
        // Measure colour only on pixels belonging to this connected spot.
        // A blown-out centre still locates the spot but carries no hue evidence.
        if(on[4*p]!==255||on[4*p+1]!==255||on[4*p+2]!==255){
          for(let c=0;c<3;c++)rgb[c]+=Math.max(0,on[4*p+c]-off[4*p+c]);
        }
        const u=p%width,v=Math.floor(p/width);
        sum+=w;x+=u*w;y+=v*w;size++;
        if(u)todo.push(p-1);
        if(u<width-1)todo.push(p+1);
        if(v)todo.push(p-width);
        if(v<height-1)todo.push(p+width);
      }
      if(size>=3)regions.push({x:x/sum,y:y/sum,sum,size,rgb});
    }
    regions.sort((a,b)=>b.sum-a.sum);
    const [a,b]=regions;
    function reject(reason){
      onReject?.(reason);
      return null;
    }
    if(!a)return reject('No clear spot appeared. Check the address and frame the wall spot.');
    if(a.size>n*.18){
      const coverage=Math.ceil(1000*a.size/n)/10;
      return reject('Bright area covers '+coverage+'% of the view (18% maximum). Frame more wall and let exposure settle.');
    }
    if(a.sum<140)return reject('The spot is too faint. Check exposure and reduce ambient light.');
    if(b&&b.sum>.4*a.sum){
      const position=p=>Math.round(100*p.x/(width-1))+'% across, '+Math.round(100*p.y/(height-1))+'% down';
      return reject('Multiple bright areas appeared at '+position(a)+' and '+position(b)+
        ' from the top left. Check reflections and separate the spots.');
    }
    const {rgb}=a;
    const order=[0,1,2].sort((i,j)=>rgb[j]-rgb[i]);
    const tone=rgb[order[0]]<140?'?':rgb[order[2]]>=rgb[order[0]]*.64?'W':
      rgb[order[1]]<=rgb[order[0]]*.58?'RGB'[order[0]]:'?';
    return {x:a.x,y:a.y,tone};
  }
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function confirm(first,second,others){
    if(!first||!second)throw Error('Weak or ambiguous response. Check the map, exposure and reflections.');
    if(distance(first,second)>5)throw Error('The spot moved between pulses. Keep the camera and fixture still.');
    const point={x:(first.x+second.x)/2,y:(first.y+second.y)/2};
    const nearby=others.filter(p=>distance(p,point)<5);
    if(nearby.length){
      const addresses=nearby.map(p=>p.start).filter(Number.isInteger);
      const conflict=addresses.length?'Spot overlaps previously scanned '+(addresses.length===1?'address ':'addresses ')+addresses.join(', '):
        'Two lamps appear in the same place';
      throw Error(conflict+'. Separate their spots and check addressing.');
    }
    return point;
  }
  function discover(readings){
    const groups=[];
    for(const r of readings){
      // A middle spot can sit within tolerance of two distinct lamps.
      // Require every channel in a group to agree, regardless of scan order.
      const candidates=groups.filter(g=>g.channels.some(c=>distance(c,r)<5));
      if(candidates.length>1||candidates.some(g=>g.channels.some(c=>distance(c,r)>=5))){
        const slots=[...candidates.flatMap(g=>g.channels.map(c=>c.start)),r.start];
        throw Error('Ambiguous spot at slots '+slots.join(', ')+'. Separate the lamps and check reflections.');
      }
      let g=candidates[0];
      if(!g){g={x:r.x,y:r.y,channels:[]};groups.push(g)}
      g.channels.push(r);
    }
    const valid=[],rejected=[];
    for(const g of groups){
      const tones=g.channels.map(r=>r.tone);
      const signature=tones.slice().sort().join('');
      if(!['BGR','BGRW','W'].includes(signature)||
        g.channels.some((r,i)=>r.start!==g.channels[0].start+i)){
        rejected.push(g);continue;
      }
      // Give each confirmed emitter equal weight, regardless of channel order.
      const mean=axis=>g.channels.reduce((sum,c)=>sum+c[axis],0)/g.channels.length;
      const point={...g,x:mean('x'),y:mean('y'),start:g.channels[0].start,map:tones.join('')};
      const nearby=valid.find(other=>distance(point,other)<5);
      if(nearby)throw Error('Combined spots overlap at addresses '+nearby.start+' and '+point.start+'. Separate the lamps.');
      valid.push(point);
    }
    return {valid,rejected};
  }
  // Only geometry and reviewed slot maps travel between sessions.
  function snapshot(points,mode){
    if(!['demo','real'].includes(mode)||!Array.isArray(points)||!points.length||points.length>25)
      throw Error('Expected 1–25 camera positions in a bench patch.');
    const fixtures=points.map(p=>{
      if(!Number.isInteger(p?.start)||typeof p.map!=='string'||!/^[DRGBWA-]+$/.test(p.map)||
         !Number.isFinite(p.x)||p.x<0||p.x>=width||!Number.isFinite(p.y)||p.y<0||p.y>=height)
        throw Error('Invalid slot, channel map or camera position.');
      return {start:p.start,map:p.map,x:p.x,y:p.y};
    });
    patch(fixtures.map(p=>p.start+' '+p.map).join('\n'));
    for(const [i,p] of fixtures.entries())
      if(fixtures.slice(0,i).some(q=>distance(p,q)<5))throw Error('Overlapping camera positions.');
    return {format:'selecta-camera-patch',version:1,mode,fixtures};
  }
  function restore(text,mode){
    if(typeof text!=='string'||text.length>16384)throw Error('Expected a small camera patch JSON file.');
    let data;
    try{data=JSON.parse(text)}catch{throw Error('Cannot read camera patch JSON.')}
    if(data?.format!=='selecta-camera-patch'||data.version!==1)throw Error('Expected a version 1 camera patch.');
    if(data.mode!==mode)throw Error('Demo and physical camera patches cannot be interchanged.');
    return snapshot(data.fixtures,mode).fixtures;
  }
  // Group by the first spot on each axis so small camera offsets
  // stay together without chaining jitter across the whole stage.
  function phases(positions,paired){
    const groups=[],index=new Map();
    for(const v of [...positions].sort((a,b)=>a-b)){
      const group=groups.at(-1);
      if(!group||v-group.first>=5)groups.push({first:v,centre:v});
      else group.centre=(group.first+v)/2;
      index.set(v,groups.length-1);
    }
    if(groups.length<2)return positions.map(()=>0);
    const last=groups.length-1,radius=Math.floor(last/2);
    const start=groups[0].centre,span=groups[last].centre-start;
    return positions.map(v=>{
      const i=index.get(v);
      // Pairs use rank so perspective cannot stagger mirrored hits.
      if(paired)return radius?1-Math.min(i,last-i)/radius:0;
      return (groups[i].centre-start)/span;
    });
  }
  // Demo room data never carries an output address, approval or transport.
  function demoRoom(raw){
    const defaults=[[1,0,3,8],[4,4,6,2],[7,12,1,5]];
    if(raw===undefined)return defaults;
    try{
      const data=JSON.parse(raw);
      if(!Array.isArray(data)||data.length!==defaults.length)return null;
      const valid=(n,max)=>typeof n==='number'&&Number.isInteger(n*2)&&n>=0&&n<=max;
      const legacy=data.every(row=>Array.isArray(row)&&row.length===3);
      if(!data.every((row,i)=>Array.isArray(row)&&row.length===(legacy?3:4)&&
        row[0]===defaults[i][0]&&valid(row[1],20)&&valid(row[2],10)&&(legacy||valid(row[3],10))))return null;
      return legacy?data.map((row,i)=>[...row,defaults[i][3]]):data;
    }catch{return null}
  }
  // Demo mount tuples are [address, depth, height, metres from left].
  // Only move an unambiguous middle mount to an exact half-metre grid point.
  function evenRoom(rows,axis){
    const [a,b,c]=[...rows].sort((l,r)=>l[axis]-r[axis]);
    const centre=(a[axis]+c[axis])/2;
    if(a[axis]===b[axis]||b[axis]===c[axis]||b[axis]===centre||!Number.isInteger(centre*2))return null;
    return rows.map(row=>row===b?row.map((v,i)=>i===axis?centre:v):row);
  }
  // Centre the mounting span only when the whole group fits the half-metre grid.
  function centreRoom(rows){
    const positions=rows.map(row=>row[3]);
    const shift=5-(Math.min(...positions)+Math.max(...positions))/2;
    if(!shift||!Number.isInteger(shift*2))return null;
    return rows.map(([address,d,h,x])=>[address,d,h,x+shift]);
  }
  // Preserve patch order and the middle lamp's depth and height.
  function mirrorRoom(rows,side){
    const [left,middle,right]=[...rows].sort((a,b)=>a[3]-b[3]||a[0]-b[0]);
    const source=side==='right'?right:left;
    if(side==='right'?source[3]<=5:source[3]>=5)return null;
    const half=Math.abs(source[3]-5);
    return rows.map(row=>row===middle?[row[0],row[1],row[2],5]:
      [row[0],source[1],source[2],row===left?5-half:5+half]);
  }
  function overlapGroups(rows,elevation){
    const groups=new Map();
    for(const row of rows){
      const [,depth,height,x]=row;
      const key=x+','+(elevation?height:depth);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(row);
    }
    return [...groups.values()].filter(group=>group.length>1);
  }
  function overlapHint(rows,elevation){
    const notes=[];
    for(const group of overlapGroups(rows,elevation)){
      const ids=group.map(row=>row[0]).join(', ');
      const unique=new Set(group.map(row=>row[elevation?1:2])).size;
      notes.push('Lights '+ids+(unique===1?' share a mount position.':
        ' overlap in this view. Check '+(elevation?'Depth':'Height')+'.'));
    }
    return notes.join(' ');
  }
  function depthAt(y,height,metres=20){
    if(!Number.isFinite(y)||!Number.isFinite(height)||height<=0)return null;
    return Math.round(Math.min(1,Math.max(0,y/height))*metres*2)/2;
  }
  function offsets(points,style){
    const elevation=style==='Rise'||style==='Fall';
    const towardStage=style==='Stage climb'||style==='Rear dive';
    const diagonal=towardStage||style==='Rear climb'||style==='Stage dive';
    const mirroredCorner=style==='Rear left'||style==='Stage right';
    const corner=mirroredCorner||style==='Rear right'||style==='Stage left';
    const symmetric=style==='To walls'||style==='To centre';
    const lateral=symmetric||style==='To left'||style==='To right';
    const radial=style==='Expand'||style==='Contract';
    if(corner||radial||lateral||diagonal||elevation||style==='To rear'||style==='To stage'){
      // Room coordinates are supplied in metres. Camera jitter grouping only
      // applies to image coordinates. Never infer depth from wall spots.
      const axes=corner?['across','depth']:radial?['across','depth','height']:diagonal?['depth','height']:
        [lateral?'across':elevation?'height':'depth'];
      if(!points.every(p=>axes.every(key=>Number.isFinite(p[key])&&p[key]>=0)))return points.map(()=>0);
      const rear=towardStage?Math.max(...points.map(p=>p.depth)):0;
      const distances=points.map(p=>{
        // Stage centre at floor level in the 10 m wide demo room.
        if(symmetric)return Math.abs(p.across-5);
        if(radial)return Math.sqrt((p.across-5)**2+p.depth**2+p.height**2);
        if(corner)return (mirroredCorner?10-p.across:p.across)+p.depth;
        if(diagonal)return (towardStage?rear-p.depth:p.depth)+p.height;
        return p[axes[0]];
      });
      if(!distances.every(v=>Number.isFinite(v)&&v>=0))return points.map(()=>0);
      const near=Math.min(...distances),far=Math.max(...distances);
      if(near===far)return points.map(()=>0);
      const ascending=style==='To walls'||style==='Rear left'||style==='Rear right'||style==='Expand'||style==='To right'||style==='To rear'||style==='Rise'||style==='Stage climb'||style==='Rear climb';
      return distances.map(d=>(ascending?d-near:far-d)/(far-near));
    }
    const axis=(style==='Vertical'||style==='Upward')?'y':'x';
    const shifts=phases(points.map(p=>p[axis]),style==='Pairs'||style==='Inward');
    if(style==='Pulse')return shifts.map(()=>0);
    if(style==='Reverse'||style==='Upward'||style==='Inward'){
      // Reversing a single group must leave it on the cycle downbeat.
      return shifts.every(v=>v===0)?shifts:shifts.map(v=>1-v);
    }
    if(style==='Alternating'){
      const columns=[...new Set(shifts)].sort((a,b)=>a-b);
      return shifts.map(v=>columns.indexOf(v)%2);
    }
    return shifts;
  }
  function steps(points,style){
    if(style==='Wash')return points.map(()=>0);
    const delays=offsets(points,style);
    const order=[...new Set(delays)].sort((a,b)=>a-b);
    return delays.map(delay=>order.indexOf(delay)+1);
  }
  function chaseAlternative(points,room){
    // Prefer a simple axis on ties. A diagonal can separate rows and columns
    // that would otherwise pulse together on a rectangular rig.
    const candidates=room?['To right','To rear','Rise','Rear right','Rear left','Rear climb','Stage climb']:
      ['Horizontal','Vertical'];
    return candidates.map(name=>({name,count:new Set(steps(points,name)).size}))
      .filter(item=>item.count>1).sort((a,b)=>b.count-a.count)[0]?.name;
  }
  function chaseHint(points,style,room=false){
    if(!points.length||style==='Wash'||style==='Pulse')return '';
    if(points.length===1)return 'One light pulses in place. Map another light for a chase.';
    if(new Set(steps(points,style)).size>1)return '';
    const alternative=chaseAlternative(points,room);
    if(room&&!alternative)return 'All mounts share one position. Move a light on the room map to create a chase.';
    const reason=(style==='Vertical'||style==='Upward')?'The spots share one row.':
      style==='Pairs'||style==='Inward'?'The mirrored lights form one group.':
      ['Horizontal','Reverse','Alternating'].includes(style)?'The spots share one column.':
      'The lights line up along this direction.';
    return reason+' All pulse together.'+(alternative?' Try '+alternative+' for a chase.':'');
  }
  function peakPhases(points,style,travel='Classic'){
    if(style==='Wash')return points.map(()=>null);
    const spread=style==='Alternating'?.5:travel==='Quick'?.35:travel==='Long'?.85:.65;
    return offsets(points,style).map(shift=>spread*shift);
  }
  function look(points,ms,style,shape='Classic',floor=.08,travel='Classic'){
    if(style==='Wash')return points.map(()=>.7);
    // Shape changes the shoulders of the pulse while preserving its peak time.
    const exponent=shape==='Wide'?1:shape==='Narrow'?6:3;
    const base=Number.isFinite(floor)?Math.min(.4,Math.max(0,floor)):.08;
    return peakPhases(points,style,travel).map(peak=>{
      const wave=.5+.5*Math.cos(2*Math.PI*(ms/5000-peak));
      return base+(1-base)*wave**exponent;
    });
  }
  // A virtual strip spans the full chase axis, including for vertical sweeps.
  function stripLook(count,ms,style,shape,floor,travel,level){
    const strip=Array.from({length:count},(_,i)=>({x:i*10,y:i*10}));
    return look(strip,ms,style,shape,floor,travel).map(v=>v*level);
  }
  return {overlapGroups,overlapHint,universeLabel,stripLook,width,height,cap,privateNode,setupIssue,patch,frame,locate,confirm,discover,snapshot,restore,demoRoom,evenRoom,centreRoom,mirrorRoom,depthAt,steps,chaseHint,chaseAlternative,peakPhases,look};
})();
if(typeof module!=='undefined')module.exports=Bench;
