'use strict';
// Fold positive band changes onto a trial beat grid. A concentrated first
// harmonic rewards repeated attacks at the same point in successive beats.
function grid(flux,start,end,minBpm=165){
  if(minBpm!==115&&minBpm!==165)throw RangeError('Unsupported tempo range');
  let best={strength:0,bpm:minBpm===115?125:174,offset:0},weight=0;
  // A lone attack lines up perfectly with every trial tempo. Require
  // evidence spread across at least three effective seconds. Squaring
  // each second's share discounts tiny tails after a dominant attack.
  let squares=0;
  for(let i=start;i<end;i+=100){
    let total=0;
    for(let j=i;j<Math.min(i+100,end);j++)total+=flux[j];
    weight+=total;
    squares+=total*total;
  }
  if(!weight||weight*weight<3*squares)return best;
  for(let k=2*minBpm;k<=2*(minBpm+20);k++){
    const bpm=k/2,w=Math.PI*2*bpm/6000,c=Math.cos(w),s=Math.sin(w);
    let x=1,y=0,a=0,b=0;
    for(let i=start;i<end;i++){
      a+=flux[i]*x;b+=flux[i]*y;
      [x,y]=[x*c-y*s,x*s+y*c];
    }
    const strength=Math.hypot(a,b)/weight;
    if(strength>best.strength)best={bpm,strength,offset:Math.atan2(b,a)/(2*Math.PI)};
  }
  return best;
}

if(typeof module!=='undefined')module.exports=grid;
