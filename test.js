const lab=require('./engine.js'),assert=require('node:assert/strict');
for(const mode of ['wheel','advanced','mixed','shared','hidden']) for(let seed=1;seed<=10;seed++){
  const rig=lab.createRig(seed,mode);
  const it=lab.detect((d,t)=>rig.camera(d,seed%2?22:6,t));
  let result; do result=it.next(); while(!result.done);
  const {found,frames}=result.value;
  const n=mode==='hidden'?7:8;
  assert.deepEqual(rig.audit(found),{exact:n,total:8,extra:0},mode+seed);
  assert.equal(found.filter(f=>f.shared).length,mode==='shared'?2:0);
  if(mode==='wheel'){
    const stepped=found.filter(f=>f.selector);
    assert.equal(stepped.length,2);
    assert.equal(stepped.filter(f=>f.master).length,1);
    for(const f of stepped){
      const states=new Map();
      const cue=(offset,now,palette='Warm',policy='Hold')=>lab.render([f],(f.x/lab.W+offset)%1,'Horizontal',{states,now,palette,policy});
      const initial=cue(0,0,'Cool')[f.selector];
      assert.equal(cue(0,20)[f.selector],initial);
      assert.ok(states.get(f.selector).pending);
      if(f.master){
        assert.ok(Math.abs(cue(.125,100)[f.master]-128)<=1);
        assert.equal(cue(.5,200)[f.master],0);
        const changed=cue(.5,240)[f.selector];
        assert.notEqual(changed,initial);
        assert.equal(cue(0,500)[f.master],0);
        assert.equal(cue(0,541)[f.master],255);
        assert.equal(cue(0,550)[f.selector],changed);
      }else{
        assert.equal(cue(.5,100)[f.selector],initial);
        assert.equal(cue(.5,130,'Warm','Cut')[f.selector],f.off);
        assert.equal(cue(.5,160,'Warm','Cut')[f.selector],f.off);
        assert.notEqual(cue(0,600,'Warm','Cut')[f.selector],initial);
        const held=lab.render([{...f,off:null}],(f.x/lab.W+.5)%1,'Horizontal',{policy:'Cut'});
        assert.equal(held[f.selector],initial);
      }
    }
  }
  if(mode==='advanced'){
    assert.equal(found.filter(f=>f.master).length,4);
    assert.equal(found.filter(f=>f.ranges.some(r=>r.dynamic)).length,2);
    for(const f of found){
      if(f.master){
        assert.equal(f.channels[f.map.indexOf('D')],f.master);
        const mid=lab.render(found,f.x/lab.W+.125,'Horizontal');
        assert.ok(Math.abs(mid[f.master]-128)<=1);
        assert.equal(Math.max(...rig.view(mid).find(x=>x.x===f.x).rgb),mid[f.master]);
        mid[f.master]=0;
        assert.deepEqual(rig.view(mid).find(x=>x.x===f.x).rgb,[0,0,0]);
      }
      for(const range of f.ranges){
        const held=lab.slots();
        held[f.start]=(range.lo+range.hi)>>1;
        const rgb=t=>rig.view(held,t).find(x=>x.x===f.x).rgb;
        if(range.dynamic)assert.notDeepEqual(rgb(0),rgb(750));
        else assert.deepEqual(rgb(0),rgb(750));
        if(range.dynamic) for(let step=0;step<100;step++){
          const v=lab.render(found,step/100,'Horizontal')[f.start];
          assert.ok(v<range.lo || v>range.hi);
        }
      }
    }
  }
  for(const f of found){
    const dmx=lab.render(found,f.x/lab.W,'Horizontal');
    const light=rig.view(dmx).find(l=>l.x===f.x);
    assert.equal(Math.max(...light.rgb)>100,f.ready);
  }
  assert.ok(frames<1200);
}
console.log('50 rig scans passed');
