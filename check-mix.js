'use strict';
// Optional private recording regression check. Read embedded JSON only.
// Never execute the generated page, play audio or write fixture output.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {analyse,samples}=require('./mix-analysis');
const frame=require('./mix-clock');
const Show=require('./show');
const Lab=require('./engine');

function checkMix(data,customText){
  const demo=Show.parse(JSON.stringify(data.show));
  const show=customText===undefined?demo:Show.rehearsalRig(Show.parse(customText),demo);
  const pads=Show.mixPads(show.mixPads);
  const rig=Lab.createRig(show.seed,show.scenario,show.array);
  const detector=Lab.detect((dmx,t)=>rig.camera(dmx,show.noise,t));
  let step;
  do step=detector.next();while(!step.done);
  const {found}=step.value;
  const audit=rig.audit(found);
  assert.equal(audit.exact,audit.total,'Incomplete patch. Check visibility and detected channel maps.');
  assert(found.every(f=>f.ready),'Shared or unverified fixture. Review the patch in Setup.');
  assert.equal(audit.extra,0);
  const wheels=found.filter(f=>f.ready&&f.selector);
  const states=new Map();
  let beat=-Infinity,previous=null,plan,changes=0;
  const frames=data.levels.length*3;
  for(let i=0;i<frames;i++){
    const t=i/30;
    const current=frame(data,t);
    assert(current.beat>beat&&current.gain>=0&&current.gain<=1);
    beat=current.beat;
    const look=show.presets[pads[current.slot]-1];
    if(previous?.slot!==current.slot||previous.bpm!==current.bpm){
      plan=Lab.chasePlan(found,look.effect,look.timing,current.bpm,show.scenario==='array');
    }
    if(previous&&previous.scene!==current.scene){
      changes++;
      assert.equal(previous.next.scene,current.scene);
      assert(Math.abs(current.beat-previous.next.beat)<.12);
    }
    const phase=look.timing==='Rhythmic'?(beat+.5)/plan.count:t*1000/plan.duration;
    const outputPercent=show.levels.master*current.gain;
    const raw=Lab.render(found,((phase%1)+1)%1,look.effect,{...look,states,plan,
      outputPercent,muteSteps:show.levels.muteSteps,now:t*1000});
    const output=Lab.applyMaster(found,raw,outputPercent,show.levels.muteSteps);
    for(const f of wheels){
      const value=output[f.selector];
      assert(f.ranges.some(r=>!r.dynamic&&r.lo<=value&&value<=r.hi));
    }
    previous=current;
  }
  for(const delay of [-250,0,250]){
    let t=0;
    for(;;){
      const {next}=frame(data,t,delay);
      if(!next)break;
      assert(next.time>t);
      t=next.time+.01;
      const landed=frame(data,t,delay);
      assert.equal(landed.scene,next.scene);
      const before=frame(data,landed.replayTime,delay);
      assert.equal(before.next.time,next.time);
      assert(Math.abs(next.beat-before.beat-4)<1e-8);
    }
  }
  return {frames,changes,fixtures:found.length};
}

function readMix(){
  const page=fs.readFileSync('Mix.local.html','utf8');
  const match=page.match(/<script>const mixData=([^<]+)<\/script>/);
  assert(match,'Regenerate Mix.local.html before checking the rehearsal');
  const data=JSON.parse(match[1]);
  const fresh=analyse(samples(fs.readFileSync('.local-mix/test.wav')));
  for(const key of ['levels','cues']){
    assert(JSON.stringify(fresh[key])===JSON.stringify(data[key]),'Rebuild stale mix analysis');
  }
  return data;
}
if(require.main===module){
  try{
    let customText;
    if(process.argv.length>3)throw Error('Supply one saved show JSON file');
    if(process.argv[2]){
      const file=process.argv[2];
      const stat=fs.statSync(file);
      if(!stat.isFile()||stat.size>1_000_000)
        throw Error('Choose a saved show file up to 1 MB');
      customText=fs.readFileSync(file,'utf8');
    }
    console.log('Silent rehearsal passed',checkMix(readMix(),customText));
  }catch(err){
    // Avoid printing local paths or malformed JSON excerpts.
    console.error(err instanceof SyntaxError?'Invalid rehearsal or show JSON':
      err.path?'Cannot read the local rehearsal or show file':err.message);
    process.exitCode=1;
  }
}
module.exports=Object.assign(checkMix,{readMix});
