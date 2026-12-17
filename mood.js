'use strict';
// Each rank is a horizontal mirror pair or a single centre fixture.
// The first accent is one outer pair. Keep the centre until late in the leg.
const Mood=(()=>{
  const clamp=x=>Math.max(0,Math.min(x,1));
  const ease=x=>x*x*(3-2*x);
  function rank(i){
    const column=i%5,row=Math.floor(i/5);
    return Math.min(column,4-column)*5+[2,4,0,3,1][row];
  }
  function mix(a,b,t){
    return a.map((v,i)=>Math.round(v+(b[i]-v)*t));
  }
  function colour(i,stops,progress,style='Travel',dwell=.25){
    if(stops.length===1)return stops[0];
    const r=rank(i);
    if(style==='Split')return stops[r%stops.length];
    const path=clamp(progress)*(stops.length-1);
    const leg=Math.min(stops.length-2,Math.floor(path));
    const t=clamp((path-leg-dwell)/(1-dwell));
    // Stagger short local fades so saturated endpoints coexist on stage.
    const start=r===0?0:.16+.785*(r-1)/13;
    const weight=style==='Blend'?ease(t):ease(clamp((t-start)/.055));
    return mix(stops[leg],stops[leg+1],weight);
  }
  function advance(progress,elapsed,duration,held){
    return held?progress:clamp(progress+elapsed/duration);
  }
  return {rank,colour,advance};
})();
if(typeof module!=='undefined')module.exports=Mood;
