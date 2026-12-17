'use strict';
// Import only settings. Recreate the simulated hardware and re-scan its pixels.
// The untrusted patch table never controls playback or supplies HTML.
const Show=(()=>{
  const engine=typeof module!=='undefined'?require('./engine.js'):Lab;
  const paletteNames=Object.keys(engine.palettes);
  const effects=['Horizontal','Vertical','Centre out','Outside in','Diagonal right','Diagonal left','Ripple','All on'];
  const defaults={effect:'Horizontal',timing:'Rhythmic',policy:'Cut',palette:'Cool',bpm:174};
  function choice(value,allowed){
    if(!allowed.includes(value))throw new Error('Unsupported show setting');
    return value;
  }
  function integer(value,min,max){
    if(!Number.isInteger(value)||value<min||value>max)throw new Error('Show setting outside range');
    return value;
  }
  function look(c){
    if(!c)throw new Error('Missing playback settings');
    const reverse=c.reverse===undefined?false:choice(c.reverse,[true,false]);
    return {...(reverse&&c.effect!=='All on'?{reverse:true}:{}),effect:choice(c.effect,effects),
      timing:choice(c.timing,['Rhythmic','Spatial']),policy:choice(c.policy,['Hold','Cut']),
      palette:choice(c.palette,paletteNames)};
  }
  function lookLabel(value){
    if(typeof value!=='string'||value.length>24)throw Error('Use a look label up to 24 characters');
    return name(value);
  }
  function bank(slots){
    if(!Array.isArray(slots)||slots.length!==8)throw new Error('Expected eight preset slots');
    return slots.map(slot=>{
      if(slot===null)return null;
      const preset=look(slot);
      const label=slot.label===undefined?'':lookLabel(slot.label);
      if(label)preset.label=label;
      return preset;
    });
  }
  function name(value){
    if(typeof value!=='string'||value.length>48)throw Error('Use a show name up to 48 characters');
    return value.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim();
  }
  function filename(title,seed){
    const slug=name(title).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
    return 'selecta-sim-'+(slug?slug+'-':'')+seed+'.json';
  }
  // Both rehearsal paths use the demo pad in each empty slot.
  function rehearsalRig(show,demo){
    const presets=demo.presets.map((fallback,i)=>show.presets?.[i]??fallback);
    return {...show,presets,levels:show.levels??{master:100,muteSteps:false}};
  }
  function mixPads(pads=[1,2,3,4]){
    if(!Array.isArray(pads)||pads.length!==4)throw Error('Expected four mix pad assignments');
    return pads.map(pad=>integer(pad,1,8));
  }
  function mood(settings){
    const names=settings?.names;
    if(!Array.isArray(names)||names.length<1||names.length>3||new Set(names).size!==names.length)
      throw Error('Choose one to three distinct mood colours');
    const allowed=['Red','Blue','Green','Purple','Amber','Cyan','Pink','White'];
    return {names:names.map(n=>choice(n,allowed)),style:choice(settings.style,['Travel','Split','Blend']),
      duration:choice(settings.duration,[30,120,300,600,1200]),dwell:integer(settings.dwell,0,70)};
  }
  function parse(text){
    if(typeof text!=='string'||text.length>1_000_000)throw new Error('Invalid show size');
    const data=JSON.parse(text);
    if(data?.simulationOnly!==true || ![undefined,1].includes(data.version))throw new Error('Choose a DMX Selecta simulation file');
    const scenario=choice(data.scenario,['array','wheel','advanced','mixed','hidden','shared']);
    const show={simulationOnly:true,version:1,seed:integer(data.seed,0,4294967295),scenario,noise:choice(data.noise,[6,22])};
    if(scenario==='array'){
      const a=data.array;
      if(!a)throw new Error('Missing array settings');
      show.array={rows:integer(a.rows,1,5),cols:integer(a.cols,1,5),
        type:choice(a.type,engine.arrayTypes),
        shape:choice(a.shape,['Grid','Border','Checker']),
        mirror:choice(a.mirror===undefined?false:a.mirror,[true,false])};
      if(a.rowTypes!==undefined){
        if(!Array.isArray(a.rowTypes)||a.rowTypes.length!==show.array.rows)
          throw Error('Expected one fixture setting per row');
        if(a.independentRows!==undefined)show.array.independentRows=choice(a.independentRows,[true,false]);
        const profiles=engine.arrayTypes.filter(type=>type!=='Mixed');
        show.array.rowTypes=a.rowTypes.map(type=>type===null?null:choice(type,profiles));
      }
      if(a.packed!==undefined)show.array.packed=choice(a.packed,[true,false]);
      if(a.addressOrder!==undefined)show.array.addressOrder=choice(a.addressOrder,engine.addressOrders);
      if(a.firstAddress!==undefined){
        show.array.firstAddress=integer(a.firstAddress,1,512);
        // Validate the final footprint after row overrides, packing and mirroring.
        engine.createRig(show.seed,scenario,show.array);
      }
    }
    const c=data.version===undefined?defaults:data.playback;
    show.playback={...look(c),bpm:integer(c.bpm,60,200)};
    if(data.levels!==undefined){
      show.levels={master:integer(data.levels?.master,0,100),muteSteps:choice(data.levels?.muteSteps,[true,false])};
    }
    if(data.wheelTravelMs!==undefined)show.wheelTravelMs=choice(data.wheelTravelMs,[300,500,750,1000]);
    if(data.name!==undefined)show.name=name(data.name);
    if(data.mood!==undefined)show.mood=mood(data.mood);
    if(data.mixPads!==undefined)show.mixPads=mixPads(data.mixPads);
    if(data.recall!==undefined)show.recall=choice(data.recall,['Now','Next beat','Next bar']);
    if(data.presets!==undefined)show.presets=bank(data.presets);
    return show;
  }
  // Count each observed slot once, including shared and unverified fixtures.
  function patchUsage(found){
    const used=new Set(found.flatMap(f=>f.channels));
    let run=0,longest=0,end=null;
    for(let slot=1;slot<=512;slot++){
      run=used.has(slot)?0:run+1;
      if(run>longest){longest=run;end=slot}
    }
    return {used:used.size,longest,start:longest?end-longest+1:null,end};
  }
  // Require three consecutive measurements of the same direction and similar size.
  function summarize(passes){
    if(!passes.length)return [];
    return passes.at(-1).map(({f,ms},i)=>{
      const values=passes.slice(-3).map(p=>p[i]?.f===f?p[i].ms:null);
      if(values.length<3)return {f,ms,stable:false};
      if(!values.every(Number.isFinite))return {f,ms,stable:false,reason:'unclear pulse'};
      values.sort((a,b)=>a-b);
      const stable=values[2]-values[0]<=40;
      const aligned=stable&&values[0]>=-50&&values[2]<=50;
      const adjustable=stable&&values[0]>50&&values[2]<=200;
      const reason=aligned||adjustable?'':!stable?'spread exceeds 40 ms':
        values[2]>200?'delay exceeds 200 ms limit':
        values[2]<-50?'early pulse, advance would worsen timing':
        'readings cross the ±50 ms threshold';
      return {f,ms:values[1],stable,aligned,adjustable,reason};
    });
  }
  // Deterministic rehearsal cues. Each section starts on a 4/4 downbeat.
  const rehearsal=[
    {bar:1,name:'Intro',effect:'Horizontal',palette:'Cool'},
    {bar:5,name:'Build',effect:'Outside in',palette:'Sunset'},
    {bar:9,name:'Drop',effect:'Centre out',palette:'Neon'},
    {bar:13,name:'Breakdown',effect:'Ripple',palette:'Forest'}
  ];
  function rehearsalCue(beat){
    const position=Math.floor(beat+1e-9);
    const bar=Math.floor(position/4)%16+1;
    const section=rehearsal[Math.floor((bar-1)/4)];
    return {...section,bar,at:Math.floor(position/16)*16,remaining:16-position%16};
  }
  return {parse,mood,lookLabel,patchUsage,name,filename,mixPads,rehearsalRig,summarize,look,bank,effects,rehearsalCue};
})();
if(typeof module!=='undefined')module.exports=Show;
