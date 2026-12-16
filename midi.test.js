'use strict';
const assert=require('node:assert/strict'),midi=require('./midi').create();
for(const bad of [null,[],[0x90,36],[0x91,36,127],[0x90,36,128],[0x90,35,12],[0x90,46,12],[0xb0,8,90],[0xb0,7,-1]])
  assert.equal(midi.input(bad,80),null);
for(let id=36;id<=45;id++){
  const bytes=Uint8Array.of(0x90,id,127);
  const expected=id===45?{action:'blackout'}:id===44?{action:'tap'}:{action:'recall',index:id-36};
  assert.deepEqual(midi.input(bytes),expected);
  assert.equal(midi.input(bytes),null);
  assert.equal(midi.input([0x90,id,0]),null);
  assert.deepEqual(midi.input(bytes),expected);
  assert.equal(midi.input([0x80,id,99]),null);
}
const cc=(n,master)=>midi.input([0xb0,7,n],master);
assert.deepEqual(cc(0,50),{action:'pickup',direction:'up'});
assert.deepEqual(cc(63,50),{action:'level',value:50});
assert.deepEqual(cc(127,50),{action:'level',value:100});
assert.deepEqual(cc(100,30),{action:'pickup',direction:'down'});
assert.deepEqual(cc(20,30),{action:'level',value:16});
midi.reset();
assert.equal(cc(127,16).action,'pickup');
console.log('MIDI filtering, pad releases and pickup tests passed');
