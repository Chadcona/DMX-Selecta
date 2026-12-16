'use strict';
// Lightweight controller test. The clock advances manually and the real
// detector runs synchronously against the simulated camera, without a DOM library.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const Lab=require('./engine'),Show=require('./show');
class Element {
  constructor(tagName='DIV'){
    this.tagName=tagName;this.children=[];this.style={setProperty(){}};const classes=new Set();
    this.classList={toggle(){},contains:key=>classes.has(key),add:key=>classes.add(key),remove:key=>classes.delete(key)};
  }
  addEventListener(name,listener){this[name+'Listener']=listener}
  get valueAsNumber(){return Number(this.value)}
  set textContent(v){this.text=v;this.children=[]}
  set innerHTML(v){this.children=[]}
  append(child){this.children.push(child)}
  prepend(child){this.children.unshift(child)}
  getContext(){return {}}
  setAttribute(name,value){this[name]=value}
  removeAttribute(name){delete this[name]}
  click(){if(!this.disabled)this.onclick?.()}
}
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const elements={};
for(const [,tag,id] of html.matchAll(/<(\w+)[^>]*\sid="([^"]+)"/g))elements[id]=new Element(tag.toUpperCase());
for(const [,id,options] of html.matchAll(/<select[^>]* id="([^"]+)"[^>]*>(.*?)<\/select>/gs)){
  const list=[...options.matchAll(/<option([^>]*)>([^<]+)<\/option>/g)];
  const [,args,label]=list.find(o=>o[1].includes('selected'))||list[0];
  elements[id].value=args.match(/value="([^"]+)"/)?.[1]||label;
}
elements.bpm.value=174;elements.master.value=100;
elements.master.type=elements.midiFader.type='range';
const events={};
let clock=0,increment=0;
const queue=[];
let saved;
const document={
  getElementById:id=>elements[id],createElement:tag=>new Element(tag.toUpperCase()),
  querySelectorAll:()=>[],querySelector:selector=>selector==='.solo'?elements.detail.children.find(el=>el.classList.contains('solo')):null,addEventListener(name,fn,capture){
    const prev=events[name];
    events[name]=prev&&capture?event=>{fn(event);prev(event)}:fn;
  }
};
const context=vm.createContext({
  Lab,Show,MidiDesk:require('./midi'),document,performance:{now:()=>clock+=increment},requestAnimationFrame(fn){if(fn.name==='batch')queue.push(fn)},Blob,setTimeout(){},
  URL:{createObjectURL:blob=>{saved=blob;return 'blob:test'}}
});
const driver=vm.runInContext(fs.readFileSync(__dirname+'/app.js','utf8')+'\n;draw=()=>{};showBeat=()=>{};({tickBeat,loop,currentPlan,phase:()=>phase,beat:()=>beat,patch:()=>found,meters:()=>channelMeters})',context);
const key=(key,target=elements.stage)=>events.keydown({key,target});
async function run(){
  const {store,presets,effect,bpm,palette,count,file}=elements;
  assert.equal(presets.children.length,8);
  const paletteNames=Object.keys(Lab.palettes);
  assert.deepEqual(elements.quickPalette.children.map(b=>b.text),paletteNames);
  const paletteOptions=html.match(/id="palette"[^>]*>(.*?)<\/select>/s)[1];
  assert.deepEqual([...paletteOptions.matchAll(/<option>([^<]+)<\/option>/g)].map(m=>m[1]),paletteNames);
  assert.deepEqual(elements.quickEffects.children.map(button=>button.text),Show.effects);
  const choices=html.match(/id="effect"[^>]*>(.*?)<\/select>/s)[1];
  assert.deepEqual([...choices.matchAll(/<option>([^<]+)<\/option>/g)].map(m=>m[1]),Show.effects);
  assert.ok(store.disabled);
  const {liveMode,setupMode,desk,quickEffects,quickPalette,play,lag}=elements;
  assert.ok(liveMode.disabled);
  elements.scan.click();
  assert.ok(!liveMode.disabled);
  lag.click();assert.ok(liveMode.disabled);lag.click();
  play.click();
  liveMode.click();
  assert.equal(desk['data-mode'],'live');
  assert.equal(play.text,'Play');
  assert.ok(store.disabled);
  setupMode.click();assert.equal(play.text,'Play');play.click();
  assert.ok(!store.disabled);
  effect.value='Centre out';palette.value='Warm';
  store.click();presets.children[7].click();
  effect.value='Vertical';bpm.value=128;palette.value='Cool';
  key('8',bpm);assert.equal(effect.value,'Vertical');
  store.click();key('8');key('Escape');
  assert.equal(effect.value,'Vertical');
  elements.master.value=37;elements.master.oninput();
  elements.muteSteps.click();
  key('b',elements.master);key('8',elements.master);
  assert.equal(elements.masterValue.text,'37%');
  assert.equal(elements.muteSteps['aria-pressed'],'true');
  assert.equal(effect.value,'Centre out');
  assert.equal(palette.value,'Warm');
  assert.equal(bpm.value,128);
  assert.equal(count.text,'Blackout');
  elements.save.click();
  const data=Show.parse(await saved.text());
  assert.equal(data.presets[7].effect,'Centre out');
  assert.deepEqual(data.levels,{master:37,muteSteps:true});
  elements.master.value=99;elements.master.oninput();elements.muteSteps.click();
  effect.value='All on';store.click();presets.children[7].click();
  file.files=[saved];await file.onchange();
  assert.equal(elements.masterValue.text,'37%');
  assert.equal(elements.muteSteps['aria-pressed'],'true');
  assert.equal(count.text,'Blackout');
  effect.value='Vertical';presets.children[7].click();
  assert.equal(effect.value,'Centre out');
  assert.equal(count.text,'Blackout');
  store.click();
  liveMode.click();
  assert.ok(store.disabled);
  assert.equal(store['aria-pressed'],'false');
  assert.equal(count.text,'Blackout');
  elements.master.value=0;elements.master.oninput();
  assert.equal(elements.masterValue.text,'0%');
  elements.master.value=82;elements.master.oninput();
  assert.equal(count.text,'Blackout');
  quickEffects.children[6].click();assert.equal(effect.value,'Ripple');
  assert.equal(count.text,'Blackout');
  quickEffects.children[3].click();quickPalette.children[0].click();
  assert.equal(effect.value,'Outside in');assert.equal(palette.value,'Cool');
  assert.equal(count.text,'Blackout');
  key('8');assert.equal(effect.value,'Centre out');
  assert.equal(quickEffects.children[2]['aria-pressed'],'true');
  assert.equal(count.text,'Blackout');
  setupMode.click();assert.equal(count.text,'Blackout');
  assert.equal(desk['data-mode'],'setup');
  const soloPads=()=>elements.detail.children.filter(e=>e.className==='range');
  assert.ok(soloPads().length && soloPads().every(e=>e.disabled));
  soloPads()[0].click();
  assert.equal(count.text,'Blackout');
  elements.shuffle.click();
  assert.equal(count.text,'Blackout');
  elements.scan.click();
  assert.equal(count.text,'Blackout');
  assert.ok(soloPads().every(e=>e.disabled));
  play.click();
  assert.ok(soloPads().every(e=>!e.disabled));
  soloPads()[0].click();soloPads()[1].click();
  assert(liveMode.disabled);
  elements.resume.click();
  assert.equal(play.text,'Pause');
  play.click();
  const pausedPhase=driver.phase();
  soloPads()[0].click();soloPads()[1].click();soloPads()[1].click();
  assert.equal(play.text,'Play');
  assert(elements.resume.hidden);
  soloPads()[0].click();elements.rows.children[0].click();
  assert.equal(play.text,'Play');
  assert.equal(driver.phase(),pausedPhase);
  soloPads()[0].click();elements.off.click();
  assert.equal(count.text,'Blackout');
  assert(elements.resume.hidden);
  play.click();
  console.log('Solo restores the prior transport across channel and fixture changes');
  key('b',bpm);assert.equal(play.text,'Pause');
  store.click();key('b');key('b');
  assert.equal(count.text,'Blackout');
  assert.equal(store['aria-pressed'],'false');
  play.click();
  increment=13;
  elements.scan.click();
  assert.equal(queue.length,1);
  assert.ok(play.disabled);
  elements.off.click();
  assert.equal(elements.off['aria-pressed'],'true');
  increment=0;queue.shift()();
  assert.equal(count.text,'Blackout');
  assert.equal(play.text,'Play');
  play.click();assert.equal(play.text,'Pause');
  // Use a manual clock to hit exact 4/4 boundaries without waiting on the browser.
  const {launch,first}=elements;
  effect.value='Vertical';elements.timing.value='Rhythmic';bpm.value=120;
  store.click();presets.children[1].click();
  effect.value='Horizontal';
  liveMode.click();first.click();
  launch.value='Next bar';key('8');
  assert.equal(presets.children[7]['data-queued'],'true');
  key('2');
  assert.equal(presets.children[7]['data-queued'],'false');
  assert.equal(presets.children[1]['data-queued'],'true');
  assert.equal(driver.tickBeat(1999,120),false);
  assert.equal(effect.value,'Horizontal');
  assert.equal(driver.tickBeat(2,120),true);
  assert.equal(effect.value,'Vertical');
  assert.ok(Math.abs(driver.phase()-.502/8)<1e-8);
  launch.value='Next beat';key('8');key('8');
  assert.equal(driver.tickBeat(500,120),false);
  key('8');key('Escape');
  assert.equal(driver.tickBeat(500,120),false);
  key('8');assert.equal(driver.tickBeat(499,120),true);
  assert.equal(effect.value,'Centre out');
  key('2');elements.off.click();
  assert.equal(presets.children[1]['data-queued'],'false');
  assert.equal(driver.tickBeat(500,120),false);
  key('2');assert.equal(effect.value,'Vertical');
  assert.equal(count.text,'Blackout');
  play.click();key('8');setupMode.click();
  assert.equal(driver.tickBeat(500,120),false);
  assert.equal(effect.value,'Vertical');
  const pads=elements.midiPads.children;
  assert.equal(pads.length,10);
  store.click();pads[7].click();assert.equal(effect.value,'Vertical');
  store.click();pads[7].click();assert.equal(effect.value,'Centre out');
  pads[9].click();pads[1].click();
  assert.equal(effect.value,'Vertical');assert.equal(count.text,'Blackout');
  const simulateCC=n=>{elements.midiFader.value=n;elements.midiFader.oninput()};
  simulateCC(1);assert.equal(elements.master.value,82);
  simulateCC(110);assert.equal(elements.master.value,87);
  assert.equal(count.text,'Blackout');
  const {demo,sectionInfo}=elements;
  liveMode.click();assert.ok(demo.disabled);
  play.click();demo.click();
  assert.equal(demo['aria-pressed'],'true');
  assert.equal(effect.value,'Horizontal');
  assert.equal(driver.tickBeat(8000,120),true);
  assert.match(sectionInfo.text,/Build/);assert.equal(effect.value,'Outside in');
  driver.tickBeat(8000,120);assert.equal(effect.value,'Centre out');
  assert.equal(palette.value,'Neon');
  driver.tickBeat(8000,120);assert.equal(effect.value,'Ripple');
  driver.tickBeat(8000,120);assert.equal(effect.value,'Horizontal');
  assert.equal(elements.master.value,87);
  quickEffects.children[1].click();driver.tickBeat(8000,120);
  assert.equal(effect.value,'Vertical');assert.equal(demo['aria-pressed'],'false');
  demo.click();key('8');assert.equal(demo['aria-pressed'],'false');
  demo.click();elements.off.click();driver.tickBeat(8000,120);
  assert.ok(demo.disabled);assert.equal(demo['aria-pressed'],'false');
  assert.equal(count.text,'Blackout');
  play.click();assert.equal(demo['aria-pressed'],'false');
  demo.click();setupMode.click();assert.equal(demo['aria-pressed'],'false');
  // At 120 BPM a skipped 2.5 seconds advances five full beats.
  liveMode.click();first.click();
  const before=driver.phase();
  clock+=2500;driver.loop(clock);
  assert.equal(driver.beat(),5);
  assert.equal(driver.phase(),(before+5/8)%1);
  play.click();const paused=driver.phase();
  clock+=30000;play.click();clock+=250;driver.loop(clock);
  assert.equal(driver.beat(),5.5);
  assert.equal(driver.phase(),(paused+.5/8)%1);
  // If a queued scene boundary passes while rendering stalls, land at its
  // current phase, skipping full revolutions instead of replaying old cues.
  launch.value='Next beat';key('8');
  clock+=5000;driver.loop(clock);
  assert.equal(driver.beat(),15.5);
  assert.equal(effect.value,'Centre out');
  assert.equal(driver.phase(),.5);
  demo.click();clock+=23000;driver.loop(clock);
  assert.match(sectionInfo.text,/Drop/);
  assert.equal(driver.phase(),.625);
  console.log('Delayed frames, pause exclusion and late scene alignment passed');
  setupMode.click();
  const example=fs.readFileSync(__dirname+'/examples/mirrored-dnb.json','utf8');
  file.files=[new Blob([example])];await file.onchange();
  assert.equal(count.text,'Blackout');
  assert.match(elements.result.text,/25 \/ 25 exact maps/);
  assert.equal(elements.masterValue.text,'75%');
  assert.equal(Number(bpm.value),174);
  liveMode.click();
  const exampleBank=Show.parse(example).presets;
  assert.equal(new Set(exampleBank.map(s=>s.effect)).size,8);
  exampleBank.forEach((slot,i)=>{
    key(String(i+1));
    assert.equal(effect.value,slot.effect);
    assert.equal(palette.value,slot.palette);
    assert.equal(count.text,'Blackout');
    if(i<4){
      const cue=Show.rehearsalCue(i*16);
      assert.equal(slot.effect,cue.effect);assert.equal(slot.palette,cue.palette);
    }
  });
  setupMode.click();
  const patch=driver.patch();
  const plan=driver.currentPlan('Ripple','Rhythmic',174);
  const tick=()=>driver.loop(clock+=50);
  play.click();effect.value='Ripple';elements.timing.value='Rhythmic';
  for(let i=0;i<60;i++)tick();
  assert.equal(driver.currentPlan('Ripple','Rhythmic',174),plan);
  const slower=driver.currentPlan('Ripple','Rhythmic',120);
  assert(slower.duration>plan.duration);
  const spatial=driver.currentPlan('Ripple','Spatial',120);
  assert.equal(spatial.duration,4500);
  assert.notEqual(driver.currentPlan('Horizontal','Spatial',120),spatial);
  elements.off.click();
  const inspect=map=>{
    const index=patch.findIndex(f=>f.type===map);
    assert(index>=0);
    elements.rows.children[index].click();
    return patch[index];
  };
  const values=()=>driver.meters().map(m=>Number(m.readout.text));
  const additive=inspect('RGBWA');
  clock+=50;driver.loop(clock);
  assert.deepEqual([...values()],[0,0,0,0,0]);
  play.click();effect.value='All on';palette.value='Warm';
  clock+=50;driver.loop(clock);
  assert.deepEqual([...driver.meters()].map(m=>m.channel),additive.channels);
  const warm=Lab.applyMaster(patch,Lab.render(patch,0,'All on',{
    palette:'Warm',plan:Lab.chasePlan(patch,'All on','Rhythmic',174,true)
  }),75);
  assert.deepEqual([...values()],additive.channels.map(ch=>warm[ch]));
  assert(values().some(v=>v>0));
  palette.value='Cool';tick();
  const gatedIds=patch.flatMap((f,i)=>f.selector&&f.master?[String(i+1).padStart(2,'0')]:[]);
  assert(gatedIds.length);
  assert.match(elements.cue.text,/Colour queued/);
  assert.match(elements.cue.text,/master to 0%/);
  assert(gatedIds.some(id=>elements.cue.text.includes(id)));
  elements.master.value=0;elements.master.oninput();clock+=50;driver.loop(clock);
  assert.deepEqual([...values()],[0,0,0,0,0]);
  const stepped=inspect('MD');
  clock+=50;driver.loop(clock);
  assert.equal(values()[stepped.map.indexOf('D')],0);
  assert.match(elements.cue.text,/Dimmer closed for colour change/);
  assert.doesNotMatch(elements.cue.text,/Colour queued/);
  for(let i=0;i<6;i++)tick();
  assert.doesNotMatch(elements.cue.text,/Dimmer closed/);
  elements.off.click();clock+=50;driver.loop(clock);
  assert.deepEqual([...values()],[0,0]);
  assert.equal(elements.cue.text,'');
  console.log('Setup channel output follows mapped slots, master and blackout');
  await testMixPlayer(JSON.parse(example));
  console.log('Bundled DnB show scanned all 25 lights and recalled eight looks in blackout');
  console.log('Rehearsal cues, operator takeover, master and blackout passed');
  console.log('Virtual MIDI pads, pickup and blackout passed');
  console.log('Beat and bar launch, replacement and cancellation passed');
  console.log('Blackout survives solo attempts, shuffle and asynchronous scanning');
  console.log('Setup and live switching, quick cues and blackout preservation passed');
  console.log('Preset recall, input focus, blackout and show file round-trip passed');
}
async function testMixPlayer(show){
  // Exercise the real player against a silent media clock. No local mix files
  // or browser permissions are required for the integration test.
  const player=fs.readFileSync(__dirname+'/mix-player.js','utf8');
  for(const [,id] of player.matchAll(/id="(\w+)"/g))elements[id]=new Element();
  elements.seekMix.tagName='INPUT';
  elements.seekMix.type='range';
  const audio={
    currentTime:0,paused:true,muted:true,
    play(){this.paused=false;this.onplaying();return Promise.resolve()},
    pause(){this.paused=true}
  };
  context.Audio=class {constructor(){return audio}};
  vm.runInContext(fs.readFileSync(__dirname+'/mix-clock.js','utf8'),context);
  context.mixData={title:'Test',show,cues:[{beat:0,bpm:180}],
    levels:Array.from({length:100},(_,i)=>i<53?[10,10]:[85,85])};
  const step=()=>driver.loop(clock+=50);
  const {play,count,effect,followMix,seekMix,jumpMix,mixAhead,mixError}=elements;
  vm.runInContext(player,context);
  const {mixVolume,mixVolumeValue,muteMix}=elements;
  assert.equal(mixVolumeValue.text,'40%');
  assert.equal(muteMix.text,'Unmute audio');
  mixVolume.value=23;
  mixVolume.oninput();
  assert.equal(audio.volume,.23);
  assert(audio.muted);
  assert.equal(mixVolume['aria-valuetext'],'23 percent, muted');
  assert.equal(elements.masterValue.text,'75%');
  audio.onerror();
  step();
  assert.equal(mixError.hidden,false);
  assert.match(mixError.text,/Audio unavailable/);
  audio.duration=15;
  audio.onloadedmetadata();play.click();step();
  assert.match(mixError.text,/Audio length differs/);
  assert(audio.paused);
  assert.equal(count.text,'Blackout');
  audio.duration=9.93;
  audio.ondurationchange();
  assert.equal(count.text,'Blackout');
  assert.match(mixAhead.text,/Peak.*16 beats/);
  const originalBar=seekMix.style.backgroundImage;
  assert.match(originalBar,/linear-gradient.*0% 53\.33.*53\.33.*100%/);
  assert.match(seekMix['aria-valuetext'],/0:00:00 · Break/);
  for(let i=0;i<30;i++)elements.lightsLater.click();
  assert(elements.lightsLater.disabled);
  assert.equal(elements.syncOffset.text,'250 ms late');
  assert.match(seekMix.style.backgroundImage,/0% 55\.83/);
  assert.equal(audio.currentTime,0);
  const sceneButtons=elements.sceneKey.children;
  assert.deepEqual(sceneButtons.map(b=>b.disabled),[true,true,true,false]);
  const nextPeak=sceneButtons.find(b=>b['aria-label']==='Next Peak');
  nextPeak.click();step();
  assert(nextPeak.disabled);
  assert.equal(count.text,'Blackout');
  assert(audio.paused && jumpMix.disabled);
  assert(Math.abs(audio.currentTime-(16/3+.25+.01))<1e-8);
  assert.equal(seekMix.value,audio.currentTime);
  elements.replayMix.click();step();
  assert.equal(audio.currentTime,4.25);
  assert(audio.paused && elements.replayMix.disabled);
  assert.equal(count.text,'Blackout');
  assert.match(mixAhead.text,/Peak.*4 beats/);
  assert(!nextPeak.disabled);
  jumpMix.click();step();
  elements.resetOffset.click();step();
  assert.equal(elements.syncOffset.text,'Original');
  assert.equal(seekMix.style.backgroundImage,originalBar);
  assert.match(seekMix['aria-valuetext'],/Peak/);
  assert.equal(count.text,'Blackout');
  assert.equal(effect.value,show.presets[2].effect);
  play.click();step();
  assert.equal(mixError.hidden,true);
  assert(!audio.paused);
  elements.launch.value='Now';
  for(const flag of ['ctrlKey','altKey','metaKey','shiftKey','repeat','isComposing']){
    events.keydown({key:'5',target:seekMix,[flag]:true});
    events.keydown({key:'b',target:seekMix,[flag]:true});
  }
  key('5',elements.bpm);
  key('5',elements.launch);
  assert.equal(followMix['aria-pressed'],'true');
  assert(!audio.paused);
  key('b',seekMix);step();
  assert(audio.paused);
  assert.equal(count.text,'Blackout');
  play.click();step();
  key('5',seekMix);
  assert.equal(followMix['aria-pressed'],'false');
  seekMix.value=0;seekMix.oninput();step();
  assert.equal(effect.value,show.presets[4].effect);
  nextPeak.click();step();
  assert.equal(effect.value,show.presets[4].effect);
  assert(nextPeak.disabled && !audio.paused);
  seekMix.value=0;seekMix.oninput();step();
  followMix.click();step();
  assert.equal(effect.value,show.presets[3].effect);
  // At 180 BPM the next bar starts at 4/3 s, off the 5-column cycle.
  elements.launch.value='Next bar';
  key('1');
  audio.currentTime=1.3;step();
  assert.equal(effect.value,show.presets[3].effect);
  audio.currentTime=1.4;step();
  assert.equal(effect.value,'Horizontal');
  assert(Math.abs(driver.phase()-.7/5)<1e-8);
  audio.currentTime=1.5;step();
  assert(Math.abs(driver.phase()-1/5)<1e-8);
  elements.launch.value='Next beat';
  key('7');
  audio.currentTime=1.8;step();
  assert.equal(effect.value,'Vertical');
  assert(Math.abs(driver.phase()-(1.8-5/3)/4.5)<1e-8);
  audio.currentTime=2;step();
  assert(Math.abs(driver.phase()-(2-5/3)/4.5)<1e-8);
  seekMix.value=1;seekMix.oninput();step();
  assert(Math.abs(driver.phase()-1/4.5)<1e-8);
  followMix.click();step();
  elements.launch.value='Now';
  play.click();step();
  assert(audio.paused);
  jumpMix.click();step();
  assert.equal(play.text,'Play');
  assert.equal(effect.value,show.presets[2].effect);
  play.click();
  audio.duration=8;
  audio.ondurationchange();step();
  assert(audio.paused && !mixError.hidden);
  assert.equal(count.text,'Blackout');
  audio.duration=10;
  play.click();
  audio.onpause();step();
  assert.equal(play.text,'Pause');
  const interruptedAt=audio.currentTime;
  audio.pause();audio.onpause();step();
  assert.equal(play.text,'Play');
  assert.equal(audio.currentTime,interruptedAt);
  assert.notEqual(count.text,'Blackout');
  play.click();step();
  assert(!audio.paused);
  audio.onended();step();
  audio.paused=false;audio.onplaying();step();
  assert.equal(play.text,'Play');
  assert(audio.paused);
  assert.equal(count.text,'Blackout');
  const {mixFile,mixRestore,mixLoad,mixRigStatus}=elements;
  const priorPlan=driver.currentPlan('Horizontal','Rhythmic',180);
  const savedTime=audio.currentTime;
  const custom={...show,array:{...show.array,rows:2,cols:3},
    levels:{master:43,muteSteps:true},presets:Array(8).fill(null)};
  custom.presets[2]=show.presets[5];
  mixFile.files=[new Blob([JSON.stringify(custom)])];
  await mixFile.onchange();step();
  assert.match(elements.result.text,/6 \/ 6 exact maps/);
  const newPlan=driver.currentPlan('Horizontal','Rhythmic',180);
  assert.notEqual(priorPlan,newPlan);
  assert.equal(newPlan.cues.length,6);
  assert(newPlan.cues.every(c=>driver.patch().includes(c.f)));
  assert.equal(elements.masterValue.text,'43%');
  assert.equal(audio.volume,.23);
  assert(audio.muted);
  assert.equal(effect.value,show.presets[5].effect);
  assert.equal(audio.currentTime,savedTime);
  assert.equal(count.text,'Blackout');
  assert(audio.paused);
  seekMix.value=0;seekMix.oninput();step();
  assert.equal(effect.value,show.presets[3].effect);
  mixFile.files=[new Blob(['{}'])];
  await mixFile.onchange();step();
  assert.match(mixRigStatus.text,/Load failed/);
  assert.equal(elements.masterValue.text,'43%');
  play.click();step();
  assert(mixLoad.disabled && mixRestore.disabled);
  key('b',elements.midiFader);step();
  assert(audio.paused);
  mixRestore.click();step();
  assert.match(elements.result.text,/25 \/ 25 exact maps/);
  assert.equal(count.text,'Blackout');
  assert.equal(elements.masterValue.text,'75%');
  console.log('Saved mix rig, sparse preset bank, failed import and demo restore passed');
  console.log('Silent mix transport, seek, manual takeover, errors and end blackout passed');
}
run().catch(e=>{console.error(e);process.exitCode=1});
