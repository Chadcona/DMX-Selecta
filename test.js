const lab=require('./engine.js'),assert=require('node:assert/strict');
for(const mode of ['mixed','shared','hidden']) for(let seed=1;seed<=10;seed++){
  const rig=lab.createRig(seed,mode);
  const it=lab.detect(d=>rig.camera(d,seed%2?22:6));
  let result; do result=it.next(); while(!result.done);
  const {found,frames}=result.value;
  const n=mode==='hidden'?7:8;
  assert.deepEqual(rig.audit(found),{exact:n,total:8,extra:0},mode+seed);
  assert.equal(found.filter(f=>f.shared).length,mode==='shared'?2:0);
  for(const f of found){
    const dmx=lab.render(found,f.x/lab.W,'Horizontal');
    const light=rig.view(dmx).find(l=>l.x===f.x);
    assert.equal(Math.max(...light.rgb)>100,f.ready);
  }
  assert.ok(frames<1200);
}
console.log('30 rig scans passed');
