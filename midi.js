'use strict';
// Complete three-byte simulated messages only. No device access or output.
const MidiDesk=(()=>{
  const notes=['Look 1','Look 2','Look 3','Look 4','Look 5','Look 6','Look 7','Look 8','Tap','Blackout'];
  function create(){
    const held=new Set();
    let previous=null,engaged=false;
    function reset(){
      held.clear();
      previous=null;
      engaged=false;
    }
    function input(bytes,master){
      if(!bytes||bytes.length!==3)return null;
      const [status,id,value]=bytes;
      if(![id,value].every(n=>Number.isInteger(n)&&n>=0&&n<=127))return null;
      if(status===0xb0 && id===7){
        const next=Math.round(value*100/127);
        // A software fader move requires pickup again. The first sample
        // establishes position without jumping across an unknown interval.
        if(master!==previous)engaged=false;
        if(next===master || (previous!==null && (previous-master)*(next-master)<=0))engaged=true;
        previous=next;
        return engaged?{action:'level',value:next}:{action:'pickup',direction:next<master?'up':'down'};
      }
      if((status!==0x90 && status!==0x80)||id<36||id>45)return null;
      if(status===0x80||value===0){held.delete(id);return null}
      if(held.has(id))return null;
      held.add(id);
      if(id===45)return {action:'blackout'};
      if(id===44)return {action:'tap'};
      return {action:'recall',index:id-36};
    }
    return {reset,input};
  }
  return {create,notes};
})();
if(typeof module!=='undefined')module.exports=MidiDesk;
