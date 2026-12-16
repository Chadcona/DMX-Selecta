'use strict';
const assert=require('node:assert/strict'),Show=require('./show.js');
const show={version:1,simulationOnly:true,seed:123,scenario:'array',noise:22,
  array:{rows:4,cols:5,shape:'Checker',mirror:true,type:'Mixed'},
  playback:{timing:'Spatial',effect:'Vertical',policy:'Hold',palette:'Warm',bpm:162}};
const read=obj=>Show.parse(JSON.stringify(obj));
assert.deepEqual(read({...show,found:[{map:'invalid'}]}),show);
assert.equal(read({...show,version:undefined}).playback.bpm,174);
for(const changes of [{version:2},{simulationOnly:false},{seed:-1},{scenario:'bad'},
  {noise:33},{array:null},{array:{...show.array,rows:6}},{array:{...show.array,mirror:1}},
  {playback:{...show.playback,bpm:999}},{playback:{...show.playback,effect:'other'}}])
  assert.throws(()=>read({...show,...changes}));
assert.throws(()=>Show.parse('!'));
assert.throws(()=>Show.parse(' '.repeat(1000001)));
const f={};
const check=(...vals)=>Show.summarize(vals.map(ms=>[{f,ms}]))[0];
assert.equal(check(91,101,112).ms,101);
assert.ok(check(91,101,112).adjustable);
for(const vals of [[99],[99,98],[100,40,98],[120,null,105],[201,205,204],[-100,-101,-102],[49,52,54]])
  assert.ok(!check(...vals).adjustable);
assert.ok(!check(98,175,100).stable);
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
