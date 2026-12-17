const lab=require('./engine.js'),assert=require('node:assert/strict');
for(const mode of ['wheel','advanced','mixed','shared','hidden']) for(let seed=1;seed<=10;seed++){
  const rig=lab.createRig(seed,mode);
  const it=lab.detect((d,t)=>rig.camera(d,seed%2?22:6,t));
  let result; do result=it.next(); while(!result.done);
  const {found,frames}=result.value;
  const n=mode==='hidden'?7:8;
  assert.deepEqual(rig.audit(found),{exact:n,total:8,missing:8-n,mismatches:[],extra:0},mode+seed);
  assert.equal(found.filter(f=>f.shared).length,mode==='shared'?2:0);
  if(mode==='hidden'&&seed===1){
    // A duplicate reflection can mask a missing fixture in a simple count.
    const faulty=[...found,{...found[0]}];
    faulty[1]={...found[1],start:999};
    assert.deepEqual(rig.audit(faulty),{exact:6,total:8,missing:1,mismatches:[2],extra:1});
  }
  if(mode==='wheel'){
    const stepped=found.filter(f=>f.selector);
    assert.equal(stepped.length,2);
    assert.equal(stepped.filter(f=>f.master).length,1);
    for(const f of stepped){
      // Continuous washes can change colour during two master-zero frames.
      const washStates=new Map();
      const wash=(now,palette,outputPercent,muteSteps=false,unit=f)=>{
        const raw=lab.render([unit],0,'All on',{states:washStates,now,palette,outputPercent,muteSteps});
        return lab.applyMaster([unit],raw,outputPercent,muteSteps);
      };
      const cool=wash(0,'Cool',100)[f.selector];
      assert.equal(wash(30,'Warm',100)[f.selector],cool);
      assert.equal(wash(60,'Warm',0)[f.master||f.selector],f.master?0:f.off);
      assert(washStates.get(f.selector).pending);
      wash(100,'Warm',0);
      assert(!washStates.get(f.selector).pending);
      const warm=wash(140,'Warm',100);
      assert.notEqual(warm[f.selector],cool);
      if(f.master){
        assert.equal(warm[f.master],0);
        assert.equal(wash(400,'Warm',100)[f.master],255);
      }
      wash(500,'Cool',100,true);
      wash(540,'Cool',100,true);
      assert.equal(washStates.get(f.selector).pending,!!f.master);
      if(!f.master){
        assert.equal(wash(900,'Cool',100)[f.selector],cool);
        const noOff={...f,off:null};
        wash(1000,'Warm',0,true,noOff);
        assert.equal(wash(1050,'Warm',0,true,noOff)[f.selector],cool);
        assert(washStates.get(f.selector).pending);
      }
      // At a quarter-pass offset the chase sends a raw dimmer of 16.
      // 3.125% rounds up to byte 1. Just below it, the output is dark.
      const lowStates=new Map();
      const low=(now,outputPercent,palette='Warm')=>{
        const raw=lab.render([f],(f.x/lab.W+.25)%1,'Horizontal',
          {states:lowStates,now,palette,outputPercent});
        return lab.applyMaster([f],raw,outputPercent);
      };
      const before=low(0,100,'Cool')[f.selector];
      low(40,3.125);
      const faint=low(80,3.125);
      assert.equal(faint[f.selector],before);
      if(f.master)assert.equal(faint[f.master],1);
      const firstDark=low(120,3.12);
      assert.equal(firstDark[f.selector],before);
      const secondDark=low(160,3.12);
      if(f.master){
        assert.equal(firstDark[f.master],0);
        assert.notEqual(secondDark[f.selector],before);
        assert.equal(low(459,100)[f.master],0);
        assert.equal(low(460,100)[f.master],16);
      }else{
        assert.equal(secondDark[f.selector],before);
        assert(lowStates.get(f.selector).pending);
      }
      const states=new Map();
      const cue=(offset,now,palette='Warm',policy='Hold')=>lab.render([f],(f.x/lab.W+offset)%1,'Horizontal',{states,now,palette,policy});
      const initial=cue(0,0,'Cool')[f.selector];
      assert.equal(cue(0,20)[f.selector],initial);
      assert.ok(states.get(f.selector).pending);
      if(f.master){
        assert.ok(Math.abs(cue(.125,100)[f.master]-128)<=1);
        assert.equal(cue(.5,200)[f.master],0);
        const changed=cue(.5,240)[f.selector];
        assert.notEqual(changed,initial);
        assert.equal(cue(0,500)[f.master],0);
        assert.equal(cue(0,541)[f.master],255);
        assert.equal(cue(0,550)[f.selector],changed);
      }else{
        assert.equal(cue(.5,100)[f.selector],initial);
        assert.equal(cue(.5,130,'Warm','Cut')[f.selector],f.off);
        assert.equal(cue(.5,160,'Warm','Cut')[f.selector],f.off);
        assert.notEqual(cue(0,600,'Warm','Cut')[f.selector],initial);
        const held=lab.render([{...f,off:null}],(f.x/lab.W+.5)%1,'Horizontal',{policy:'Cut'});
        assert.equal(held[f.selector],initial);
      }
    }
  }
  if(mode==='advanced'){
    assert.equal(found.filter(f=>f.master).length,4);
    assert.equal(found.filter(f=>f.ranges.some(r=>r.dynamic)).length,2);
    for(const f of found){
      if(f.master){
        assert.equal(f.channels[f.map.indexOf('D')],f.master);
        const mid=lab.render(found,f.x/lab.W+.125,'Horizontal');
        assert.ok(Math.abs(mid[f.master]-128)<=1);
        assert.equal(Math.max(...rig.view(mid).find(x=>x.x===f.x).rgb),mid[f.master]);
        mid[f.master]=0;
        assert.deepEqual(rig.view(mid).find(x=>x.x===f.x).rgb,[0,0,0]);
      }
      for(const range of f.ranges){
        const held=lab.slots();
        held[f.start]=(range.lo+range.hi)>>1;
        const rgb=t=>rig.view(held,t).find(x=>x.x===f.x).rgb;
        if(range.dynamic)assert.notDeepEqual(rgb(0),rgb(750));
        else assert.deepEqual(rgb(0),rgb(750));
        if(range.dynamic) for(let step=0;step<100;step++){
          const v=lab.render(found,step/100,'Horizontal')[f.start];
          assert.ok(v<range.lo || v>range.hi);
        }
      }
    }
  }
  for(const f of found){
    const dmx=lab.render(found,f.x/lab.W,'Horizontal');
    const light=rig.view(dmx).find(l=>l.x===f.x);
    assert.equal(Math.max(...light.rgb)>100,f.ready);
  }
  assert.ok(frames<1200);
}
console.log('50 rig scans passed');

// Measure actual channel output for the default rig, including the 06 → 07 handoff.
{
  const rig=lab.createRig(42,'wheel');
  const scan=lab.detect((d,t)=>rig.camera(d,6,t));
  let step; do step=scan.next(); while(!step.done);
  const {found}=step.value;
  const [six,seven]=found.slice(5,7);
  assert.ok(seven.selector && !seven.master);
  for(const timing of ['Spatial','Rhythmic']){
    const plan=lab.chasePlan(found,'Horizontal',timing,174);
    const {duration,cues}=plan;
    const t6=cues[5].center*duration,t7=cues[6].center*duration;
    const on=[],states=new Map();
    for(let ms=0;ms<duration;ms++){
      const frame=lab.render(found,ms/duration,'Horizontal',{plan,policy:'Cut',states,now:ms});
      if(frame[seven.selector]!==seven.off)on.push(ms);
      if(ms===Math.round(t6))assert.equal(Math.max(...six.channels.map(ch=>frame[ch])),255);
    }
    assert.ok(on[0]>t6 && on.at(-1)<cues[7].center*duration);
    assert.ok(Math.abs((on[0]+on.at(-1))/2-t7)<1);
    assert.ok(Math.abs(on.length-duration*.1)<1);
    if(timing==='Rhythmic')assert.ok(Math.abs(t7-t6-60000/174)<.001);
    else assert.equal(t7,4500*seven.x/lab.W);
    console.log(timing,'06 peak',Math.round(t6),'07 on',on[0],'to',on.at(-1),'ms');
  }
  const vertical=lab.chasePlan(found.slice().reverse(),'Vertical','Rhythmic',120);
  assert.equal(vertical.duration,4000);
  vertical.cues.forEach(({center,u},i)=>{
    assert.equal(center,(i+.5)/8);
    if(i)assert.ok(u>=vertical.cues[i-1].u);
  });
  assert.equal(lab.chasePlan([{ready:false},six],'Horizontal','Rhythmic',120).duration,500);
  assert.notEqual(lab.render(found,0,'All on',{policy:'Cut'})[seven.selector],seven.off);
}

function checkArray(rows,cols,shape,type){
  const rig=lab.createRig(42,'array',{rows,cols,shape,type});
  const count=shape==='Checker'?Math.ceil(rows*cols/2):shape==='Border'?
    rows*cols-Math.max(0,rows-2)*Math.max(0,cols-2):rows*cols;
  const units=rig.view(lab.slots());
  assert.equal(units.length,count);
  assert.equal(new Set(units.map(f=>f.x+','+f.y)).size,count);
  return rig;
}
for(let rows=1;rows<=5;rows++)for(let cols=1;cols<=5;cols++){
  for(const shape of ['Grid','Border','Checker'])checkArray(rows,cols,shape,'Mixed');
}
assert.throws(()=>lab.createRig(42,'array',{rows:6}),RangeError);
for(const [rows,cols,shape,type] of [
  ...lab.arrayTypes.map(type=>[5,5,'Grid',type]),
  [1,1,'Grid','MD'],[1,5,'Grid','RGB'],[5,1,'Grid','M'],[3,4,'Border','Mixed'],[5,5,'Checker','Mixed']
]){
  const rig=checkArray(rows,cols,shape,type);
  const it=lab.detect((d,t)=>rig.camera(d,22,t));
  let step,channelsDone,searchFrames=0,isolated,paired;
  do{
    step=it.next();
    if(step.value.stage==='Isolate master dimmers')isolated=step.value.frames;
    if(step.value.stage==='Distinguish selectors and dimmers')paired=step.value.frames;
    if(step.value.stage==='Find channels'){channelsDone=step.value.frames;searchFrames++}
  }while(!step.done);
  const {found}=step.value;
  if(type==='MD'||type==='MDFX'){
    assert.equal(paired-isolated,5);
    assert.equal(step.value.frames-channelsDone,256*3);
    if(found.length===25)assert.deepEqual(new Set(found.map(f=>f.map)),new Set(['DM','MD']));
  }
  if(type==='RGBWAD'||type==='RGB'){
    assert.ok(searchFrames<=40,'Independent spots should share channel probes');
    assert.ok(step.value.frames<130,'Master isolation must batch independent spots');
    const expectedFrames=type==='RGBWAD'?11:6;
    assert.equal(step.value.frames-channelsDone,expectedFrames);
    assert.ok(new Set(found.map(f=>f.map)).size>1);
  }
  const count=rig.view(lab.slots()).length;
  assert.deepEqual(rig.audit(found),{exact:count,total:count,missing:0,mismatches:[],extra:0},[rows,cols,shape,type].join(' '));
  const expected=type.replace(/FX$/,'');
  assert.ok(found.every(f=>f.ready && (type==='Mixed'||f.type===expected)));
  if(type==='RGBA'||type==='RGBAD'){
    // Same footprint as RGBW or RGBWD. Verify the measured emitter, then
    // compare visible output to the target with shuffled channel ordering.
    const plan=lab.chasePlan(found,'Horizontal','Rhythmic',120,true);
    for(const palette of ['Sunset','Red / Blue']){
      const frame=lab.render(found,0,'All on',{plan,palette});
      for(const percent of [100,50,0]){
        const output=lab.applyMaster(found,frame,percent);
        const stage=rig.view(output);
        for(const {f,u} of plan.cues){
          assert.ok(f.map.includes('A')&&!f.map.includes('W'));
          const amber=frame[f.channels[f.map.indexOf('A')]];
          assert.equal(amber>0,palette==='Sunset'&&u<1);
          const rgb=stage.find(p=>p.x===f.x&&p.y===f.y).rgb;
          const target=lab.targetRGB(palette,u);
          assert.ok(rgb.every((v,k)=>Math.abs(v-Math.round(target[k]*percent/100))<=1));
        }
      }
    }
  }
  if(type.endsWith('FX')){
    for(const f of found){
      const cycles=f.ranges.filter(r=>r.dynamic);
      assert.equal(cycles.length,1);
      const held=lab.slots();
      held[f.selector]=cycles[0].lo;
      if(f.master)held[f.master]=255;
      const light=t=>rig.view(held,t).find(p=>p.x===f.x&&p.y===f.y).rgb;
      assert.notDeepEqual(light(0),light(750));
      if(f.master){held[f.master]=0;assert.deepEqual(light(750),[0,0,0])}
    }
    for(const palette of Object.keys(lab.palettes)){
      const output=lab.render(found,0,'All on',{palette});
      for(const f of found){
        const value=output[f.selector];
        assert(f.ranges.some(r=>!r.dynamic&&value>=r.lo&&value<=r.hi));
      }
    }
  }
  if(['RGBD','RGBWD','RGBAD','RGBWAD'].includes(type)){
    const wash=lab.render(found,0,'All on',{palette:'Warm'});
    const half=lab.applyMaster(found,wash,50);
    for(const f of found){
      assert.equal(f.channels[f.map.indexOf('D')],f.master);
      assert.equal(half[f.master],128);
      for(const ch of f.channels)if(ch!==f.master)assert.equal(half[ch],wash[ch]);
    }
  }
  for(const effect of ['Horizontal','Vertical']){
    const plan=lab.chasePlan(found,effect,'Rhythmic',120,true);
    const n=effect==='Horizontal'?cols:rows;
    assert.equal(plan.duration,500*n);
    assert.equal(new Set(plan.cues.map(c=>c.center)).size,n);
  }
}
// An override on one tier must not reshuffle other customised tiers.
{
  const input=lab.slots().map((_,i)=>i*17%256);
  const bottom=(top,lower,independentRows,seed=42)=>{
    const opts={rows:2,cols:4,type:'RGB',rowTypes:[top,lower],independentRows};
    return lab.createRig(seed,'array',opts).view(input).filter(f=>f.y>45).map(f=>f.rgb);
  };
  assert.deepEqual(bottom('MDFX','RGBWAD',undefined),[[93,93,93],[97,97,97],[11,6,7],[219,219,219]]);
  for(const lower of ['RGBWAD','MDFX']){
    const original=bottom('MDFX',lower,true);
    assert.deepEqual(bottom('RGB',lower,true),original);
    assert.deepEqual(bottom(null,lower,true),original);
    assert.notDeepEqual(bottom('MDFX',lower,true,43),original);
  }
}
// Rewire two RGB fixtures across the universe midpoint. Both spots
// respond on both sides and their channels must never be conflated.
{
  const rig=lab.createRig(42,'array',{rows:1,cols:2,type:'RGB',packed:true});
  const wiring=[1,256,257,2,255,512];
  const scan=lab.detect((frame,t)=>{
    const input=lab.slots();
    wiring.forEach((ch,i)=>input[i+1]=frame[ch]);
    return rig.camera(input,22,t);
  });
  let step;do step=scan.next();while(!step.done);
  const {found}=step.value;
  assert.deepEqual(found.map(f=>f.channels).sort((a,b)=>a[0]-b[0]),[[1,256,257],[2,255,512]]);
  assert.ok(found.every(f=>f.ready&&f.type==='RGB'));
}
// Three masters sit next to three emitters of the same fixture. The
// simultaneous cut of 2, 130 and 258 turns that fixture completely off,
// but none of those three emitters should be mistaken for its master.
{
  const rig=lab.createRig(42,'array',{rows:1,cols:3,type:'RGBD',packed:true});
  const wiring=[2,130,258,1,129,131,132,133,257,259,260,261];
  let combined=false;
  const scan=lab.detect((frame,t)=>{
    const input=lab.slots();
    wiring.forEach((ch,i)=>input[i+1]=frame[ch]);
    if(input[4]&&input[5]&&input[9]&&!input[1]&&!input[2]&&!input[3])combined=true;
    return rig.camera(input,22,t);
  });
  let step;do step=scan.next();while(!step.done);
  const {found}=step.value;
  assert(combined);
  assert.deepEqual(found.map(f=>f.master).sort((a,b)=>a-b),[1,129,257]);
  for(const f of found)assert.deepEqual(f.required,[f.master]);
  assert.ok(found.every(f=>f.ready&&f.type==='RGBD'));
}
console.log('75 array layouts and '+(lab.arrayTypes.length+5)+' high-noise array scans passed');

for(const shape of ['Grid','Checker','Border'])for(let cols=1;cols<=5;cols++){
  for(const seed of [42,43]){
    const rig=lab.createRig(seed,'array',{rows:5,cols,shape,mirror:true});
    const lights=rig.view(lab.slots().fill(255));
    for(const f of lights)assert.ok(lights.some(g=>g.x===lab.W-f.x&&g.y===f.y));
  }
}
{
  const rig=lab.createRig(43,'array',{rows:5,cols:4,mirror:true});
  const it=lab.detect((d,t)=>rig.camera(d,22,t));
  let step;do step=it.next();while(!step.done);
  const {found}=step.value;
  assert.equal(rig.audit(found).exact,20);
  for(const f of found){
    const g=found.find(h=>h.x===lab.W-f.x&&h.y===f.y);
    assert.equal(f.map,g.map);
    assert.notEqual(f.start,g.start);
  }
  const plan=lab.chasePlan(found,'Horizontal','Rhythmic',150,true);
  const advance=new Map();
  for(const pass of [0,1]){
    const samples=[];
    for(let ms=0;ms<plan.duration;ms+=20){
      const phase=ms/plan.duration;
      const frame=p=>lab.render(found,p,'Horizontal',{policy:'Cut',plan,advance});
      const d=frame(phase),late=frame((phase+1-100/plan.duration)%1);
      found.forEach((f,i)=>{if(i%2)for(const ch of f.channels)d[ch]=late[ch]});
      samples.push(lab.cameraSample(plan,rig.camera(d,22,ms),phase));
    }
    for(const {f,ms} of lab.measureCycle(plan,samples)){
      assert.ok(ms!==null && Math.abs(ms-(!pass&&found.indexOf(f)%2?100:0))<22,ms);
      if(!pass && ms>50)advance.set(f,ms);
    }
  }
  const still=rig.camera(lab.slots(),22);
  assert.ok(lab.measureCycle(plan,Array.from({length:30},(_,i)=>lab.cameraSample(plan,still,i/30))).every(r=>r.ms===null));
}
console.log('Mirroring, camera delay measurement and correction passed');

// Packing must change only addresses. Compare visible output by stage position.
for(const type of ['Mixed','RGBWAD','MDFX']){
  const fixtures=[false,true].map(packed=>{
    const rig=lab.createRig(83,'array',{rows:5,cols:5,mirror:true,type,packed});
    const scan=lab.detect((d,t)=>rig.camera(d,22,t));
    let step;do step=scan.next();while(!step.done);
    const {found}=step.value;
    assert.deepEqual(rig.audit(found),{exact:25,total:25,missing:0,mismatches:[],extra:0});
    assert(found.every(f=>f.ready));
    const channels=found.flatMap(f=>f.channels).sort((a,b)=>a-b);
    if(packed)assert(channels.every((ch,i)=>ch===i+1));
    else assert(found.some(f=>f.start===481));
    const plan=lab.chasePlan(found,'Centre out','Rhythmic',174,true);
    return [0,.25,.5,.75].map(phase=>rig.view(lab.render(found,phase,'Centre out',
      {plan,palette:'Sunset',policy:'Cut'})));
  });
  assert.deepEqual(fixtures[0],fixtures[1]);
}
console.log('Packed mixed, six-channel and cycling arrays match spaced rig output');

// Compare the rendered light, not just channel values, across shuffled maps.
for(const mode of ['mixed','advanced']){
  const rig=lab.createRig(42,mode);
  const it=lab.detect((d,t)=>rig.camera(d,6,t));
  let result;
  do result=it.next();while(!result.done);
  const {found}=result.value;
  const used=new Set();
  for(const f of found.filter(f=>f.ready&&!f.selector)){
    for(const palette of Object.keys(lab.palettes))for(let step=0;step<=20;step++){
      const u=step/20;
      const plan={duration:4500,cues:[{f,u,center:0}]};
      for(const phase of [0,.125,.25,.5]){
        const frame=lab.render(found,phase,'Horizontal',{plan,palette});
        const light=rig.view(frame).find(x=>x.x===f.x);
        const level=Math.exp(-((phase/.15)**2));
        const want=lab.targetRGB(palette,u).map(v=>Math.round(v*(f.master?frame[f.master]/255:level)));
        // A fractional amber contribution is scaled before final rounding
        // on lamps with a separate master. Allow one green code in that case.
        const tolerance=f.master&&f.map.includes('A')?1:0;
        assert.ok(light.rgb.every((v,k)=>Math.abs(v-want[k])<=(k===1?tolerance:0)),
          mode+' '+f.map+' '+palette+' '+u+' '+light.rgb+' expected '+want);
        for(const key of ['W','A']){
          if(f.map.includes(key)&&frame[f.channels[f.map.indexOf(key)]])used.add(key);
        }
      }
    }
  }
  assert.deepEqual(used,new Set(['W','A']));
}
console.log('White and amber mixing reproduced palette targets on shuffled fixtures');

// At four and eight times normal speed the endpoints of each 750 ms
// probe match. Test only through camera pixels, including a reused buffer.
for(const [type,speed] of [['MFX',4],['MDFX',8]]){
  const rig=lab.createRig(17,'array',{rows:2,cols:3,type,mirror:true});
  let buffer;
  const scan=lab.detect((dmx,time)=>{
    const pixels=rig.camera(dmx,22,time*speed);
    if(!buffer)buffer=pixels.slice();
    else buffer.set(pixels);
    return buffer;
  });
  let step;do step=scan.next();while(!step.done);
  const {found}=step.value;
  assert.deepEqual(rig.audit(found),{exact:6,total:6,missing:0,mismatches:[],extra:0});
  for(const f of found){
    const cycle=f.ranges.find(r=>r.dynamic);
    assert(cycle);
    const dmx=lab.slots();
    dmx[f.selector]=cycle.lo;
    if(f.master)dmx[f.master]=255;
    const at=t=>rig.view(dmx,t*speed).find(p=>p.x===f.x&&p.y===f.y).rgb;
    assert.deepEqual(at(0),at(750));
    assert.notDeepEqual(at(0),at(290));
  }
}
console.log('Synchronized colour cycles detected inside the hold interval');

// Tie two LED inputs to a single continuous dimmer. A slowly drifting
// response has no stepped colour slots and no verified off range.
for(const noise of [0,6,22]){
  const rig=lab.createRig(1,'array',{rows:1,cols:1,type:'RGB',packed:true});
  const scan=lab.detect((dmx,time)=>rig.camera(lab.slots().fill(dmx[1],1,3),noise,time));
  let result;do result=scan.next();while(!result.done);
  const {found}=result.value;
  assert.equal(found.length,1);
  const [spot]=found;
  assert.equal(spot.type,'Unknown');
  assert.equal(spot.ready,false);
  assert.equal(spot.selector,undefined);
  assert.equal(spot.off,undefined);
  assert.deepEqual(spot.ranges,[]);
  assert.equal(lab.chasePlan(found,'Horizontal','Rhythmic',174).cues.length,0);
}
console.log('Unsupported coloured dimmers excluded from stepped colour playback');

// Adjacent single-channel fixtures can have completely different behaviour.
{
  const rig=lab.createRig(42,'array',{rows:2,cols:3,type:'W',rowTypes:[null,'M'],packed:true,mirror:true});
  const scan=lab.detect((dmx,time)=>rig.camera(dmx,22,time));
  let step;do step=scan.next();while(!step.done);
  const {found}=step.value;
  assert.equal(rig.audit(found).exact,6);
  const whites=found.filter(f=>f.type==='W');
  assert.equal(whites.length,3);
  const plan=lab.chasePlan(found,'Vertical','Rhythmic',120,true);
  for(const phase of [.25,.4,.75]){
    const frame=lab.render(found,phase,'Vertical',{plan,palette:'Red / Blue'});
    const output=lab.applyMaster(found,frame,50,true);
    const stage=rig.view(output);
    for(const f of whites){
      assert(!f.master&&!f.selector&&f.ready);
      const value=phase===.25?128:phase===.4?47:0;
      assert.deepEqual(stage.find(p=>p.x===f.x&&p.y===f.y).rgb,[value,value,value]);
    }
    for(const wheel of found.filter(f=>f.selector))assert.equal(output[wheel.selector],wheel.off);
  }
}
console.log('White dimmers follow chase intensity alongside muted single-slot wheels');

// A border leaves a hole in the second row. The address order must skip
// that hole while keeping the same spatial IDs and seeded channel maps.
{
  const layout={rows:3,cols:3,type:'RGB',shape:'Border',mirror:true,firstAddress:11};
  const expected={Rows:[0,3,5,1,6,2,4,7],'Snake rows':[0,4,5,1,6,2,3,7],Columns:[0,1,2,3,4,5,6,7]};
  let reference;
  for(const [addressOrder,ranks] of Object.entries(expected)){
    const rig=lab.createRig(13,'array',{...layout,addressOrder});
    const scan=lab.detect((d,t)=>rig.camera(d,22,t));
    let step;do step=scan.next();while(!step.done);
    const {found}=step.value;
    assert.equal(rig.audit(found).exact,8);
    assert.deepEqual(found.map(f=>f.start),ranks.map(rank=>11+rank*20));
    const signature=found.map(f=>[f.x,f.y,f.map]);
    reference??=signature;
    assert.deepEqual(signature,reference);
  }
}
console.log('Row, snake and column addressing preserve spatial IDs across gaps');
