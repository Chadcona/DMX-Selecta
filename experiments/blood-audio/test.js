'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {performance}=require('node:perf_hooks');
const original=require('../../reactive');
const processBlock=require(process.argv[2]);

// Build a disposable variant of the same detector. Only the filter accumulation
// changes. Both implementations run the production gate, envelope and onset code.
const source=fs.readFileSync(require.resolve('../../reactive'),'utf8');
const start=source.indexOf('    function add(pcm,start,end){');
const end=source.indexOf('    function tick(time,quiet){',start);
assert(start>=0 && end>start,'Review adapter after reactive.js changes');
// Control for the stereo loop change separately from the native boundary.
function stereoBlock(pcm,state){
  for(let k=0;k<80;k+=8){
    const gain=state[k],a=state[k+1],b=state[k+2];
    let l1=state[k+3],l2=state[k+4],r1=state[k+5],r2=state[k+6],left=0,right=0;
    for(let i=0;i<pcm.length;i+=2){
      const x=pcm[i]*gain,z=pcm[i+1]*gain,l=x+l1,r=z+r1;
      l1=l2+a*l;r1=r2+a*r;
      l2=b*l-x;r2=b*r-z;
      left+=l*l;right+=r*r;
    }
    state[k+3]=l1;state[k+4]=l2;state[k+5]=r1;state[k+6]=r2;
    state[k+7]=left+right;
  }
}
function variant(name,implementation){
  const file=path.join(path.dirname(process.argv[2]),name+'.js');
  fs.writeFileSync(file,source.slice(0,start)+`
    const processBlock=${implementation};
    const state=new Float64Array(80);
    filters.forEach((q,i)=>state.set([q.b/32768,q.a,q.c],8*i));
    function add(pcm,start,end){
      if(start===end)return;
      samples+=end-start;
      processBlock(start===0&&end===pcm.length?pcm:pcm.subarray(start,end),state);
      for(let i=0;i<10;i++)filters[i].power[0]+=state[i*8+7];
    }
`+source.slice(end));
  return require(file);
}
const native=variant('native',"require('./bands.node')");
const stereo=variant('stereo',stereoBlock.toString());
const state=new Float64Array(80);
for(const pcm of [new Int16Array(3),new Float32Array(2),new Int16Array(state.buffer)]){
  assert.throws(()=>processBlock(pcm,state),TypeError);
}
assert.throws(()=>processBlock(new Int16Array(2),state.subarray(1)),TypeError);

// Isolated synthetic transients, silence, stereo cancellation and a low noise floor.
function signal(rate){
  const pcm=new Int16Array(rate*2*6);
  let seed=43;
  for(let i=rate;i<5*rate;i++){
    const t=i/rate,burst=Math.floor(t*4),age=t-burst/4;
    const frequency=[65,650,8500][burst%3];
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const x=Math.round(22000*Math.sin(2*Math.PI*frequency*age)*Math.exp(-age*45)+(seed/2**32-.5)*16);
    pcm[i*2]=burst%4===0?0:x;
    pcm[i*2+1]=burst%4===1?0:-x;
  }
  return pcm;
}
function replay(engine,rate,pcm,sizes,quiet=()=>false){
  const detector=engine.detector(rate,2),history=[];
  const hop=rate/100;
  const blocks=Array.isArray(sizes)?sizes:[sizes];
  let size;
  for(let start=0,n=0;start<pcm.length/2;start+=size,n++){
    size=blocks[n%blocks.length];
    const block=pcm.subarray(start*2,(start+size)*2);
    for(let i=0;i<block.length/2;){
      const end=Math.min(block.length/2,i+hop-(start+i)%hop);
      detector.add(block,2*i,2*end);
      i=end;
      if((start+i)%hop===0){
        const time=(start+i)/rate;
        detector.tick(time,quiet(time));
        history.push(detector.read(time));
      }
    }
  }
  return history;
}
function compare(a,b){
  assert.equal(a.length,b.length);
  let error=0;
  for(let i=0;i<a.length;i++){
    assert.deepEqual(a[i].hits,b[i].hits);
    for(let k=0;k<10;k++)error=Math.max(error,Math.abs(a[i].spectrum[k]-b[i].spectrum[k]));
  }
  assert(error<1e-10,'Spectrum mismatch '+error);
  return error;
}
function benchmark(engine,rate,pcm){
  const d=engine.detector(rate,2),hop=rate/100;
  const blocks=Array.from({length:400},(_,i)=>pcm.subarray((100+i)*2*hop,(101+i)*2*hop));
  const times=new Float64Array(4000);
  for(let i=0;i<4800;i++){
    const block=blocks[i%blocks.length],t=performance.now();
    d.add(block,0,block.length);
    d.tick((i+1)/100,false);
    d.read((i+1)/100);
    if(i>=800)times[i-800]=(performance.now()-t)*1000;
  }
  times.sort();
  return [times[2000],times[3960],times.at(-1)].map(n=>n.toFixed(2)).join(' / ');
}
for(const rate of [44100,48000]){
  // Two simultaneous line inputs must keep independent filter histories.
  // Use opposite full-scale extremes at a callback boundary and alternate
  // which detector runs first. Each stream must match its isolated replay.
  const hop=rate/100;
  const streams=[0,1].map(channel=>{
    const pcm=new Int16Array(2*rate);
    pcm[2*(hop-1)+channel]=-32768;
    pcm[2*hop+channel]=32767;
    if(channel===1)pcm[2*50*hop+channel]=32767;
    return {pcm,detector:native.detector(rate,2),history:[]};
  });
  for(let n=0;n<100;n++){
    for(const index of [n%2,1-n%2]){
      const {pcm,detector,history}=streams[index];
      detector.add(pcm,2*n*hop,2*(n+1)*hop);
      const time=(n+1)/100;
      detector.tick(time,false);
      history.push(detector.read(time));
    }
  }
  for(const {pcm,history} of streams){
    compare(replay(original,rate,pcm,128),history);
    assert(history[1].spectrum.some(level=>level>0));
  }
  const [left,right]=streams.map(stream=>stream.history);
  compare(left.slice(0,50),right.slice(0,50));
  assert(right[50].spectrum.some((level,i)=>level>left[50].spectrum[i]));
  const pcm=signal(rate),expected=replay(original,rate,pcm,rate/100);
  assert.equal(expected.length,600);
  const counts=expected.at(-1).hits.map(h=>h.count);
  assert(counts.every(n=>n>0));
  assert(expected[99].hits.every(h=>h.count===0));
  assert.deepEqual(expected[549].hits.map(h=>h.count),counts);
  // Simulate a one-second input mute while callback sizes keep changing.
  // Gate decisions here are supplied explicitly, independent of the filters.
  const muted=pcm.slice();
  muted.fill(0,rate*2*2,rate*2*3);
  const gate=t=>t>2&&t<=3;
  const reference=replay(original,rate,muted,rate/100,gate);
  const variable=[128,511,64,1024,257,480];
  const recovered=reference.findIndex((frame,i)=>i>=300&&frame.hits.some(h=>Number.isFinite(h.age)));
  assert(recovered>=300&&recovered<310);
  for(const engine of [native,stereo]){
    const frames=replay(engine,rate,muted,variable,gate);
    compare(reference,frames);
    for(const frame of frames.slice(200,300)){
      assert(frame.spectrum.every(level=>level===0));
      assert(frame.hits.every(h=>h.age===Infinity&&h.pulse===0));
    }
    const cut=muted.slice();
    cut.fill(0,rate*2*3);
    assert.deepEqual(replay(engine,rate,cut,variable,gate).slice(0,300),frames.slice(0,300));
  }
  console.log(rate+' Hz | first hit after simulated mute '+(recovered-299)*10+' ms');
  let maxError=0;
  for(const engine of [native,stereo])for(const size of [128,512,rate/100]){
    const result=replay(engine,rate,pcm,size);
    maxError=Math.max(maxError,compare(expected,result));
    const changed=pcm.slice();
    changed.fill(0,rate*2*3);
    assert.deepEqual(replay(engine,rate,changed,size).slice(0,300),result.slice(0,300));
  }
  console.log(rate+' Hz | kick/snare/hat '+counts.join('/')+' | max spectrum error '+maxError);
  console.log('Detector µs per 10 ms hop (median / p99 / max)');
  const engines=[['Current JS',original],['Stereo JS',stereo],['Blood + JS',native]];
  for(let round=0;round<engines.length;round++){
    for(const [name,engine] of engines)console.log(name.padEnd(12)+benchmark(engine,rate,pcm));
    engines.push(engines.shift());
  }
}

// Simulate audio callback arrival on the Node event loop without any device.
async function paced(rate,size){
  const pcm=signal(rate),d=native.detector(rate,2),hop=rate/100;
  const history=[],delays=[],frames=pcm.length/2;
  const start=performance.now();
  let late=0,max=0,maxBuffer=0;
  for(let offset=0;offset<frames;offset+=size){
    // The final partial block still arrives on the full callback boundary.
    const due=start+(offset+size)*1000/rate;
    while(performance.now()<due)await new Promise(resolve=>setTimeout(resolve,Math.ceil(due-performance.now())));
    const end=Math.min(offset+size,frames);
    for(let i=offset;i<end;){
      const next=Math.min(end,i+hop-i%hop);
      d.add(pcm,i*2,next*2);
      i=next;
      if(i%hop!==0)continue;
      d.tick(i/rate,false);
      history.push(d.read(i/rate));
      const buffer=(offset+size-i)*1000/rate;
      maxBuffer=Math.max(maxBuffer,buffer);
      delays.push(buffer+(performance.now()-due));
    }
    const elapsed=performance.now()-due;
    if(elapsed>=size*1000/rate)late++;
    max=Math.max(max,elapsed);
  }
  compare(replay(original,rate,pcm,hop),history);
  assert.equal(delays.length,600);
  assert(maxBuffer<size*1000/rate);
  if(size===hop)assert.equal(maxBuffer,0);
  delays.sort((a,b)=>a-b);
  const p99=delays[Math.ceil(.99*delays.length)-1];
  console.log(rate+' Hz paced simulation | '+size+' frames | missed next deadline '+late+'/'+Math.ceil(frames/size)+
    ' | worst scheduling + processing '+max.toFixed(2)+' ms | max buffering '+maxBuffer.toFixed(2)+
    ' ms | p99 hop end to read '+p99.toFixed(2)+' ms');
  return {maxBuffer,p99,late};
}
async function timingRuns(){
  await paced(48000,480);
  for(const rate of [44100,48000]){
    const large=await paced(rate,512);
    const small=await paced(rate,128);
    // Only the sample alignment is deterministic. Timer load can reverse a p99 gain.
    assert(small.maxBuffer<large.maxBuffer);
    console.log(rate+' Hz | 128 vs 512 frames | max buffering saved '+
      (large.maxBuffer-small.maxBuffer).toFixed(2)+' ms | observed p99 change '+
      (small.p99-large.p99).toFixed(2)+' ms | missed deadlines '+small.late+' vs '+large.late);
  }
}
timingRuns().catch(error=>{console.error(error);process.exitCode=1});
