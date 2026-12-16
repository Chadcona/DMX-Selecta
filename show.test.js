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
