'use strict';
// Optional private recording regression check. Read embedded JSON only.
// Never execute the generated page, play audio or write fixture output.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {analyse,samples}=require('./mix-analysis');
const frame=require('./mix-clock');
const Show=require('./show');
const Lab=require('./engine');
const Mood=require('./mood');
const {timestamp}=frame;

// Inspect final bytes independently of the renderer’s internal wheel state.
function wheelMonitor(found,settleMs=300){
  const wheels=found.flatMap((f,i)=>f.ready&&f.selector?
    [{f,id:i+1,colour:null,darkFrames:0,until:0}]:[]);
  let changes=0;
  return (output,now)=>{
    for(const w of wheels){
      const {f}=w;
      const value=output[f.selector];
      const closed=f.master?output[f.master]===0:value===f.off;
      const fail=reason=>{throw Error('Fixture '+w.id+' at '+timestamp(now/1000)+' · '+reason)};
      if(!f.ranges.some(r=>!r.dynamic&&r.lo<=value&&value<=r.hi))
        fail('Unverified or cycling selector value');
      // An off pulse on a one-slot lamp hides the colour until it relights.
      if(f.master||!closed){
        if(w.colour!==null&&value!==w.colour){
          if(f.master){
            if(!closed||!w.darkFrames)fail('Wheel moved without two dark samples');
            if(now<w.until)fail('Wheel moved again before settling');
            w.until=now+settleMs;
          }else if(w.darkFrames<2)fail('Colour changed without two off samples');
          changes++;
        }
        w.colour=value;
      }
      if(!closed&&now<w.until)fail('Dimmer opened before wheel settled');
      w.darkFrames=closed?w.darkFrames+1:0;
    }
    return changes;
  };
}

function checkMix(data,customText){
  const result=checkFrames(data.show,customText,data.levels.length*3,t=>frame(data,t),true);
  checkSeeks(data);
  return result;
}

// Both clocks drive the same virtual patch and independent output checks.
function checkFrames(settings,customText,frames,readFrame,hasPreview=false){
  const demo=Show.parse(JSON.stringify(settings));
  const show=customText===undefined?demo:Show.rehearsalRig(Show.parse(customText),demo);
  const pads=Show.mixPads(show.mixPads);
  const mood=show.mood&&Mood.create(show.mood);
  const rig=Lab.createRig(show.seed,show.scenario,show.array);
  const detector=Lab.detect((dmx,t)=>rig.camera(dmx,show.noise,t));
  let step;
  do step=detector.next();while(!step.done);
  const {found}=step.value;
  const audit=rig.audit(found);
  assert.equal(audit.exact,audit.total,'Incomplete patch. Check visibility and detected channel maps.');
  assert(found.every(f=>f.ready),'Shared or unverified fixture. Review the patch in Setup.');
  assert.equal(audit.extra,0);
  const settleMs=show.wheelTravelMs??300;
  const observeWheels=wheelMonitor(found,settleMs);
  let wheelChanges=0;
  // Match the stage numbering even when fixture creation order differs.
  const ids=rig.view(Lab.slots()).map(unit=>
    found.findIndex(f=>Math.hypot(unit.x-f.x,unit.y-f.y)<2)+1);
  assert(!ids.includes(0)&&new Set(ids).size===found.length);
  const unlit=new Set(ids);
  let heldFrames=0,heldRun=0,heldRuns=0,longestHold=0,holdEnd=0;
  let darkFrames=0,darkRun=0,longestDarkRun=0;
  let activeDarkFrames=0,runStart=null,longest=null;
  const states=new Map();
  let beat=-Infinity,previous=null,plan,changes=0;
  for(let i=0;i<frames;i++){
    const t=i/30;
    const current=readFrame(t,found);
    assert(current.beat>beat&&current.gain>=0&&current.gain<=1);
    beat=current.beat;
    // Count playback time, including a partial final analysis window.
    if(current.held){
      heldFrames++;
      if(!heldRun)heldRuns++;
      if(++heldRun>longestHold){
        longestHold=heldRun;
        holdEnd=i+1;
      }
    }else heldRun=0;
    const look=show.presets[pads[current.slot]-1];
    if(previous?.slot!==current.slot||previous.bpm!==current.bpm){
      plan=Lab.chasePlan(found,look.effect,look.timing,current.bpm,show.scenario==='array',look.reverse);
    }
    if(previous&&previous.scene!==current.scene){
      changes++;
      if(hasPreview){
        assert.equal(previous.next.scene,current.scene);
        assert(Math.abs(current.beat-previous.next.beat)<.12);
      }
    }
    const phase=look.timing==='Rhythmic'?(beat+.5)/plan.count:t*1000/plan.duration;
    const outputPercent=show.levels.master*current.gain;
    const raw=Lab.render(found,((phase%1)+1)%1,look.effect,{...look,states,plan,settleMs,layer:current.layer,mood:mood?.frame(found,i?1/30:0),
      outputPercent,muteSteps:show.levels.muteSteps,now:t*1000});
    const output=Lab.applyMaster(found,raw,outputPercent,show.levels.muteSteps);
    wheelChanges=observeWheels(output,t*1000);
    // Selector and emitter bytes may be nonzero behind a closed dimmer.
    const stage=rig.view(output,t*1000);
    let lit=false;
    for(let j=0;j<stage.length;j++){
      if(stage[j].rgb.some(v=>v>0)){
        lit=true;
        unlit.delete(ids[j]);
      }
    }
    if(lit)darkRun=0;
    else{
      darkFrames++;
      longestDarkRun=Math.max(longestDarkRun,++darkRun);
    }
    // Separate silence in the analysis from a dark rig during positive
    // mix gain. Include intentional desk mutes so the report explains them.
    if(lit||current.gain===0)runStart=null;
    else{
      activeDarkFrames++;
      runStart??={index:i,scene:current.scene,pad:pads[current.slot]};
      const length=i+1-runStart.index;
      if(!longest||length>longest.length)longest={...runStart,length};
    }
    previous=current;
  }
  const longestActiveDark=longest&&{
    start:timestamp(longest.index/30),end:timestamp((longest.index+longest.length)/30),
    durationMs:Math.round(longest.length*1000/30),startScene:longest.scene,startPad:longest.pad
  };
  const tempoHolds={
    count:heldRuns,durationMs:Math.round(heldFrames*1000/30),
    percent:Math.round(heldFrames*10000/frames)/100,
    longest:longestHold?{start:timestamp((holdEnd-longestHold)/30),end:timestamp(holdEnd/30),
      durationMs:Math.round(longestHold*1000/30)}:null
  };
  return {frames,changes,wheelChanges,tempoHolds,fixtures:found.length,darkFrames,activeDarkFrames,longestActiveDark,
    longestDarkMs:Math.round(longestDarkRun*1000/30),unlitIds:[...unlit].sort((a,b)=>a-b)};
}

function checkSeeks(data){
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
    const result=checkMix(readMix(),customText);
    console.log('Silent rehearsal complete',result);
    if(result.unlitIds.length)console.warn('Some fixtures stayed dark. Check master brightness, step mute and assigned looks.');
  }catch(err){
    // Avoid printing local paths or malformed JSON excerpts.
    console.error(err instanceof SyntaxError?'Invalid rehearsal or show JSON':
      err.path?'Cannot read the local rehearsal or show file':err.message);
    process.exitCode=1;
  }
}
module.exports=Object.assign(checkMix,{readMix,wheelMonitor,checkFrames});
