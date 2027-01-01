'use strict';
const assert=require('node:assert/strict'),Show=require('./show.js');
const show={version:1,simulationOnly:true,seed:123,scenario:'array',noise:22,
  array:{rows:4,cols:5,shape:'Checker',mirror:true,type:'Mixed'},
  playback:{timing:'Spatial',effect:'Vertical',policy:'Hold',palette:'Warm',bpm:162}};
const read=obj=>Show.parse(JSON.stringify(obj));
assert.deepEqual(read({...show,found:[{map:'invalid'}]}),show);
assert.equal(read({...show,version:undefined}).playback.bpm,174);
for(const changes of [{version:2},{simulationOnly:false},{seed:-1},{scenario:'bad'},
  {noise:33},{array:null},{array:{...show.array,rows:6}},{array:{...show.array,mirror:1}},{array:{...show.array,packed:1}},
  {playback:{...show.playback,bpm:999}},{playback:{...show.playback,effect:'other'}}])
  assert.throws(()=>read({...show,...changes}));
assert.throws(()=>read({...show,array:{...show.array,addressOrder:'Diagonal'}}));
for(const wheelTravelMs of [0,299,301,'750',null,1001])
  assert.throws(()=>read({...show,wheelTravelMs}));
for(const firstAddress of [0,1.5,512,513,'10',null])
  assert.throws(()=>read({...show,array:{...show.array,firstAddress}}));
for(const rowTypes of [null,[],['M'],['Mixed',null,null,null],['RGB',1,null,null]])
  assert.throws(()=>read({...show,array:{...show.array,rowTypes}}));
for(const recall of ['Now','Next beat','Next bar'])assert.equal(read({...show,recall}).recall,recall);
for(const recall of [null,[],42,'Later'])assert.throws(()=>read({...show,recall}));
assert.throws(()=>Show.parse('!'));
assert.throws(()=>Show.parse(' '.repeat(1000001)));
const f={};
const check=(...vals)=>Show.summarize(vals.map(ms=>[{f,ms}]))[0];
assert.equal(check(91,101,112).ms,101);
assert.ok(check(91,101,112).adjustable);
for(const vals of [[99],[99,98],[100,40,98],[120,null,105],[201,205,204],[-100,-101,-102],[49,52,54]])
  assert.ok(!check(...vals).adjustable);
assert.ok(!check(98,175,100).stable);
assert.equal(check(180,190,200).reason,'');
assert.match(check(180,190,201).reason,/200 ms limit/);
assert.match(check(45,51,52).reason,/threshold/);
assert.match(check(-80,-70,-60).reason,/early pulse/);
assert.match(check(98,175,100).reason,/spread/);
assert.match(check(98,null,100).reason,/unclear/);
assert(check(-50,-40,-10).aligned);
assert(check(10,35,50).aligned);
for(const values of [[20,30],[10,null,20],[-25,0,25],[35,45,51],[-51,-49,-47]])
  assert(!check(...values).aligned);
console.log('Show validation and multi-pass timing tests passed');

const Lab=require('./engine.js');
for(const cols of [1,2,3,4,5]){
  const rig=Lab.createRig(42,'array',{cols,rows:3,shape:'Grid',mirror:true});
  const fixtures=rig.view(Lab.slots()).map(f=>({...f,ready:true}));
  for(const effect of ['Centre out','Outside in']){
    assert.equal(read({...show,playback:{...show.playback,effect}}).playback.effect,effect);
    for(const timing of ['Rhythmic','Spatial']){
      const plan=Lab.chasePlan(fixtures,effect,timing,120,true);
      assert.equal(plan.count,Math.ceil(cols/2));
      for(const c of plan.cues){
        const pair=plan.cues.find(p=>p.f.x===160-c.f.x && p.f.y===c.f.y);
        assert.equal(pair.center,c.center);
        assert.equal(pair.u,c.u);
      }
      const first=plan.cues[0],middle=plan.cues[Math.floor(fixtures.length/2)];
      if(cols>=3)assert.equal(first.center<middle.center,effect==='Outside in');
    }
  }
}
// Rehearsal and Live must recover on the same tap, including at DnB tempos.
const liveDesk=require('./desk-live.js');
for(const interval of [300,345,500,750,1000]){
  for(const missed of [1,2]){
    const rehearsal=[],live=[];
    const times=[0,1,2,3,4,5].filter(i=>i!==missed).map(i=>i*interval);
    const rates=times.map(time=>{
      const bpm=Lab.tapTempo(rehearsal,time);
      assert.equal(bpm,liveDesk.tapTempo(live,time));
      assert.deepEqual(rehearsal,live);
      return bpm;
    });
    assert.equal(rates[2],null);
    assert.equal(rates.at(-1),Math.round(60000/interval));
  }
}
// Two skipped beats after a lock must not introduce an 80 BPM detour.
for(const desk of [Lab,liveDesk]){
  // Alternating straight and dotted intervals must not lock to 96 BPM.
  const alternating=[],established=[];
  assert.deepEqual([0,500,1250,1750,2500,3250].map(t=>desk.tapTempo(alternating,t)),
    [null,null,null,null,null,80]);
  assert.deepEqual([0,500,1000,1750,2500,3250].map(t=>desk.tapTempo(established,t)),
    [null,null,120,120,null,80]);
  for(const [next,expected] of [[3500,120],[4000,60]]){
    const history=[];
    assert.deepEqual([0,500,1000,2000,3000,next].map(t=>desk.tapTempo(history,t)),
      [null,null,120,120,null,expected]);
  }
}
const taps=[];
for(const t of [0,345,690,1040,1380])Lab.tapTempo(taps,t);
assert.equal(Lab.tapTempo(taps,1725),174);
assert.equal(Lab.tapTempo(taps,1775),null);
assert.equal(Lab.tapTempo(taps,4000),null);
assert.equal(taps.length,1);
console.log('Paired cue and tap-tempo checks passed');

const bank=Array(8).fill(null);
bank[0]=Show.look({...show.playback,effect:'Centre out'});
bank[7]=Show.look({...show.playback,effect:'Outside in',palette:'Cool'});
assert.ok(!('bpm' in bank[0]));
const recalled=read({...show,presets:bank});
assert.deepEqual(recalled.presets,bank);
const labelled=label=>read({...show,presets:[{...bank[0],label},...bank.slice(1)]}).presets[0];
assert.equal(labelled('  Drop\u202e 1  ').label,'Drop 1');
assert.deepEqual(labelled('  '),bank[0]);
for(const label of [42,null,'x'.repeat(25)])assert.throws(()=>labelled(label));
assert.equal(recalled.playback.bpm,162);
assert.equal(read(show).presets,undefined);
for(const presets of [null,[],[...bank,null],bank.slice(1),bank.map((s,i)=>i===2?{...bank[0],effect:'invalid'}:s)])
  assert.throws(()=>read({...show,presets}));
assert.deepEqual(Show.look({...bank[7],bpm:150,play:true,blackout:false}),bank[7]);
console.log('Eight-slot show preset validation passed');

for(const levels of [null,{}, {master:101,muteSteps:true},{master:20,muteSteps:'no'}])
  assert.throws(()=>read({...show,levels}));
assert.deepEqual(read({...show,levels:{master:0,muteSteps:false}}).levels,{master:0,muteSteps:false});
for(const scenario of ['wheel','advanced']){
  const rig=Lab.createRig(42,scenario);
  const scan=Lab.detect((dmx,t)=>rig.camera(dmx,6,t));
  let step;do step=scan.next();while(!step.done);
  const {found}=step.value;
  const full=Lab.render(found,0,'All on');
  const original=full.slice();
  const half=Lab.applyMaster(found,full,50);
  const mute=Lab.applyMaster(found,full,100,true);
  const zero=Lab.applyMaster(found,full,0);
  assert.deepEqual(full,original);
  assert.deepEqual(Lab.applyMaster(found,full,100),full);
  const atHalf=rig.view(half),atZero=rig.view(zero),atMute=rig.view(mute);
  for(const [i,f] of found.entries()){
    if(f.selector)assert.equal(half[f.selector],full[f.selector]);
    const binary=!!f.selector&&!f.master;
    const peak=view=>Math.max(...view[i].rgb);
    assert.equal(peak(atZero),0);
    assert.ok(Math.abs(peak(atHalf)-peak(rig.view(full))*(binary?1:.5))<=1);
    assert.equal(peak(atMute),binary?0:peak(rig.view(full)));
  }
}
console.log('Master brightness, on/off mute, wheel slots and level validation passed');

for(const effect of ['Diagonal right','Diagonal left','Ripple']){
  const playback={...show.playback,effect};
  const presets=Array(8).fill(null);presets[1]=Show.look(playback);
  assert.equal(read({...show,playback,presets}).presets[1].effect,effect);
  for(const shape of ['Grid','Border','Checker'])for(let cols=1;cols<=5;cols++)for(let rows=1;rows<=5;rows++){
    const rig=Lab.createRig(32,'array',{cols,rows,shape,mirror:true});
    const fixtures=rig.view(Lab.slots()).map(f=>({...f,ready:true}));
    for(const timing of ['Spatial','Rhythmic']){
      const plan=Lab.chasePlan([...fixtures,{ready:false,x:0,y:0}],effect,timing,120,true);
      assert.equal(plan.cues.length,fixtures.length);
      assert.equal(new Set(plan.cues.map(c=>c.rank)).size,plan.count);
      assert.equal(plan.duration,timing==='Rhythmic'?plan.count*500:4500);
      if(shape==='Grid' && effect!=='Ripple')assert.equal(plan.count,rows+cols-1);
      if(shape==='Grid' && rows===5 && cols===5 && effect==='Ripple')assert.equal(plan.count,6);
      for(const {f,rank,center,u} of plan.cues){
        assert.ok(center>0 && center<1 && u>=0 && u<=1);
        if(effect==='Ripple'){
          const pair=plan.cues.find(p=>p.f.x===160-f.x && p.f.y===f.y);
          assert.equal(pair.center,center);assert.equal(pair.u,u);
        }else if(shape==='Grid'){
          const coords=fixtures.indexOf(f);
          const x=Math.floor(coords/rows),y=coords%rows;
          assert.equal(rank,y+(effect==='Diagonal right'?x:cols-1-x));
        }
      }
    }
  }
}
console.log('450 diagonal and ripple layout/timing combinations passed');

for(const [palette,stops] of Object.entries(Lab.palettes)){
  const playback={...show.playback,palette};
  const restored=read({...show,playback,presets:Array(8).fill(playback)});
  assert.equal(restored.playback.palette,palette);
  assert.ok(restored.presets.every(p=>p.palette===palette));
  assert.deepEqual(Lab.targetRGB(palette,0),stops[0]);
  assert.deepEqual(Lab.targetRGB(palette,1),stops.at(-1));
  for(let n=0;n<=100;n++){
    const rgb=Lab.targetRGB(palette,n/100);
    assert.ok(rgb.every(c=>Number.isInteger(c)&&c>=0&&c<=255));
    if(palette==='Red / Blue')assert.deepEqual(rgb,n<50?[255,0,0]:[0,0,255]);
  }
}
assert.throws(()=>read({...show,playback:{...show.playback,palette:'constructor'}}));
console.log('Palette endpoints, split colours and saved presets passed');

for(let beat=0;beat<192;beat++){
  const cue=Show.rehearsalCue(beat+.25);
  assert.equal(cue.at,beat-beat%16);
  assert.equal(cue.bar,1+Math.floor(beat%64/4));
  assert.equal(cue.remaining,16-beat%16);
  assert.equal(cue.name,['Intro','Build','Drop','Breakdown'][Math.floor(beat/16)%4]);
  assert.doesNotThrow(()=>Show.look({...show.playback,effect:cue.effect,palette:cue.palette}));
}
assert.equal(Show.rehearsalCue(15.99).name,'Intro');
assert.equal(Show.rehearsalCue(16).name,'Build');
console.log('Three complete simulated rehearsal cycles passed');

assert.equal(read({...show,name:'  North / Main  '}).name,'North / Main');
assert.equal(Show.filename('../North / Main',42),'selecta-sim-north-main-42.json');
assert.equal(Show.filename('',42),'selecta-sim-42.json');
assert.equal(Show.filename('🎧',42),'selecta-sim-42.json');
assert.equal(Show.name('Hall\nB\u202e'),'HallB');
for(const name of [42,null,'x'.repeat(49)])assert.throws(()=>read({...show,name}));
console.log('Show display names and safe export filenames passed');

for(const type of ['W','RGBA','RGBD','RGBWD','RGBAD','RGBWAD','MFX','MDFX']){
  assert.equal(read({...show,array:{...show.array,type}}).array.type,type);
}
assert.deepEqual(Show.mixPads(),[1,2,3,4]);
assert.deepEqual(read({...show,mixPads:[8,8,2,4]}).mixPads,[8,8,2,4]);
for(const mixPads of [null,[],[1,2,3,9],[0,2,3,4],[1,2,'3',4]])
  assert.throws(()=>read({...show,mixPads}));

assert.throws(()=>Show.look({...show.playback,reverse:'false'}));
for(const effect of Show.effects.filter(e=>e!=='All on')){
  const playback={...show.playback,effect,reverse:true};
  const saved=read({...show,playback,presets:Array(8).fill(playback)});
  assert(saved.playback.reverse&&saved.presets.every(p=>p.reverse));
  const rig=Lab.createRig(42,'array',{rows:3,cols:5});
  const patch=rig.view(Lab.slots()).map(f=>({...f,ready:true}));
  for(const timing of ['Spatial','Rhythmic']){
    const forward=Lab.chasePlan(patch,effect,timing,174,true);
    const reverse=Lab.chasePlan(patch,effect,timing,174,true,true);
    assert.equal(reverse.duration,forward.duration);
    for(const cue of forward.cues){
      const back=reverse.cues.find(c=>c.f===cue.f);
      assert.equal(back.u,cue.u);
      assert.equal(back.rank,forward.count-1-cue.rank);
      assert.equal(back.center,1-cue.center);
    }
  }
}
console.log('Reverse chases preserve spatial colours and saved direction');

assert.deepEqual(Show.patchUsage([{channels:[1,2,512]},{channels:[2,257]}]),
  {used:4,longest:254,start:3,end:256});
assert.deepEqual(Show.patchUsage([{channels:Array.from({length:512},(_,i)=>i+1)}]),
  {used:512,longest:0,start:null,end:null});
