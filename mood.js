'use strict';
// Each rank is a horizontal mirror pair or a single centre fixture.
// The first accent is one outer pair. Keep the centre until late in the leg.
const Mood=(()=>{
  const colours={Red:'#ff2239',Blue:'#2765ff',Green:'#0cd78a',Purple:'#973bff',Amber:'#ff9c18',Cyan:'#27e6f8',Pink:'#ff3998',White:'#e4ecff'};
  const decks={Solo:['Red','Blue','Purple','Green','Amber','Cyan','Pink','White'],
    Duo:['Red Blue','Green Blue','Red Green','Purple Amber','Pink Cyan'],
    Trio:['Red Purple Blue','Red Green Amber','Blue Cyan White','Purple Pink Amber','Red Blue White']};
  const rgb=name=>colours[name].slice(1).match(/../g).map(v=>parseInt(v,16));
  const clamp=x=>Math.max(0,Math.min(x,1));
  const ease=x=>x*x*(3-2*x);
  function rank(i){
    const column=i%5,row=Math.floor(i/5);
    return Math.min(column,4-column)*5+[3,1,0,2,4][row];
  }
  function mix(a,b,t){
    return a.map((v,i)=>Math.round(v+(b[i]-v)*t));
  }
  function colour(i,stops,progress,style='Travel',dwell=.25){
    return atRank(rank(i),15,stops,progress,style,dwell,false);
  }
  function atRank(r,count,stops,progress,style,dwell,stepped){
    if(stops.length===1)return stops[0];
    if(style==='Split')return stops[r%stops.length];
    const path=clamp(progress)*(stops.length-1);
    const leg=Math.min(stops.length-2,Math.floor(path));
    const t=clamp((path-leg-dwell)/(1-dwell));
    // Stagger short local fades so saturated endpoints coexist on stage.
    const width=Math.min(.28,.825/count);
    const start=r===0?0:count===2?1-width:.16+(1-width-.16)*(r-1)/(count-2);
    const weight=style==='Blend'||count===1?ease(t):ease(clamp((t-start)/width));
    // Wheels request only the two endpoint colours. Lab.render still
    // controls darkness, verified selector slots and mechanical settling.
    if(stepped)return stops[leg+(weight<.5?0:1)];
    return mix(stops[leg],stops[leg+1],weight);
  }
  function advance(progress,elapsed,duration,held){
    return held?progress:clamp(progress+elapsed/duration);
  }
  // Pair lights sharing a row and distance from the camera centre.
  // The default 5 by 5 ordering matches the standalone design study.
  function layout(found,width=160,height=90){
    const usable=found.filter(f=>f.ready&&f.map!=='W');
    const distance=f=>Math.abs(f.x-width/2);
    const row=f=>Math.abs(f.y-height/2);
    usable.sort((a,b)=>distance(b)-distance(a)||row(a)-row(b)||a.y-b.y||a.x-b.x);
    const ranks=new Map();
    let last=null,count=0;
    for(const f of usable){
      if(!last||distance(last)!==distance(f)||last.y!==f.y)count++;
      ranks.set(f,count-1);
      last=f;
    }
    // On a tiny rig, a pair may be the entire stage. Spread a fixed
    // split over individual fixtures when there are too few groups.
    const singles=new Map(usable.sort((a,b)=>a.x-b.x||a.y-b.y).map((f,i)=>[f,i]));
    return {ranks,count,singles};
  }
  function create(settings){
    let progress=0,held=false,boost=false,patch=null,groups=null;
    const base=settings.names.map(rgb);
    const extras=[...new Set([...settings.names,'Purple','Cyan','Amber'])].slice(0,3);
    const trio=extras.map(rgb);
    function frame(found,seconds){
      if(patch!==found){patch=found;groups=layout(found)}
      const style=boost?'Split':settings.style;
      const stops=boost?trio:base;
      const fixed=style==='Split'||stops.length===1;
      progress=advance(progress,seconds,settings.duration,held||fixed);
      const position=progress;
      const ranks=style==='Split'&&groups.count<stops.length?groups.singles:groups.ranks;
      return f=>{
        const r=ranks.get(f);
        if(r===undefined)return null;
        return atRank(r,groups.count,stops,position,style,settings.dwell/100,!!f.selector);
      };
    }
    return {
      frame,
      get names(){return boost?extras:settings.names},
      get label(){return this.names.join(boost||settings.style==='Split'?' / ':' → ')},
      get progress(){return progress},
      get held(){return held},
      get boosted(){return boost},
      hold(){held=!held},
      boost(){boost=!boost},
      seek(value){progress=clamp(value);held=true}
    };
  }
  return {rank,colour,advance,colours,decks,rgb,layout,create};
})();
if(typeof module!=='undefined')module.exports=Mood;
