'use strict';
const fs=require('node:fs');

function readWave(wav){
  if(wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,12)!=='WAVE')throw Error('Expected WAV');
  let rate,channels;
  for(let p=12;p+8<=wav.length;){
    const name=wav.toString('ascii',p,p+4),n=wav.readUInt32LE(p+4);
    p+=8;
    if(p+n>wav.length)break;
    if(name==='fmt '){
      if(n<16||wav.readUInt16LE(p)!==1||wav.readUInt16LE(p+14)!==16)
        throw Error('Expected PCM16 WAV');
      channels=wav.readUInt16LE(p+2);
      rate=wav.readUInt32LE(p+4);
      if(![1,2].includes(channels)||wav.readUInt16LE(p+12)!==channels*2||rate<8000||rate>192000)
        throw Error('Expected mono or stereo PCM16 WAV');
    }
    if(name==='data'&&rate&&n>=rate*channels*2&&n%(2*channels)===0)
      return {pcm:new Int16Array(wav.buffer,wav.byteOffset+p,n/2),rate,channels};
    p+=n+(n%2);
  }
  throw Error('Expected at least one second of complete WAV frames');
}
function samples(wav){
  const {rate,channels,pcm}=readWave(wav);
  if(rate!==11025||channels!==1)throw Error('Use 11025 Hz mono PCM16 WAV of at least one second');
  return pcm;
}

const grid=require('./tempo-grid');

function analyse(pcm,{highBandOnly=false}={}){
  const flux=[],levels=[];
  let low=0,mid=0,prev=[0,0,0],power=0,bass=0;
  for(let i=0,p=0;p<pcm.length;i++){
    const end=Math.min(pcm.length,Math.round((i+1)*110.25));
    let l=0,m=0,h=0;
    for(;p<end;p++){
      const v=pcm[p]/32768;
      low+=.095*(v-low);mid+=.73*(v-mid);
      l+=low*low;m+=(mid-low)**2;h+=(v-mid)**2;
    }
    const bands=[l,m,h].map(v=>Math.log1p(100*v));
    // The offline comparison changes only the onset signal, leaving levels intact.
    flux.push(highBandOnly?Math.max(0,bands[2]-prev[2]):bands.reduce((sum,v,j)=>sum+Math.max(0,v-prev[j]),0));
    prev=bands;power+=l+m+h;bass+=l;
    if(i%10===9||p===pcm.length){
      levels.push([Math.sqrt(power),Math.sqrt(bass)]);
      power=bass=0;
    }
  }
  for(const j of [0,1]){
    const sorted=levels.map(a=>a[j]).sort((a,b)=>a-b),ref=sorted[Math.floor(sorted.length*.96)]||1;
    for(const a of levels)a[j]=Math.min(100,Math.round(100*a[j]/ref));
  }
  const cues=[];
  for(let i=0;i<levels.length;i+=80){
    const last=cues.at(-1);
    const start=i*10,end=Math.min(start+1600,flux.length);
    const silent=flux[start]===0&&flux.slice(start,start+800).every(v=>v===0);
    let estimate=grid(flux,start,silent?start:end);
    // The next track can dominate a 16-second window before its first
    // beat. Keep the current section's own grid if it still clearly
    // supports the previous tempo. Never infer a change from silence.
    if(!silent&&last&&end-start>800&&Math.abs(estimate.bpm-last.bpm)>=2){
      const local=grid(flux,start,start+800);
      if(Math.abs(local.bpm-last.bpm)<=1&&local.strength>=.12&&
         local.strength>=estimate.strength*1.3)estimate=local;
    }
    const {bpm,strength,offset}=estimate;
    const part=levels.slice(i,i+80);
    const energy=Math.round(part.reduce((s,[e,b])=>s+.55*e+.45*b,0)/part.length);
    const tempo=strength<.08?last?.bpm||174:bpm;
    const expected=last?last.beat+8*last.bpm/60:0;
    const beat=strength<.08?expected:Math.round(expected+offset)-offset;
    cues.push({bpm:tempo,beat,energy,held:strength<.08,confidence:Math.round(strength*100)});
  }
  return {levels,cues};
}

module.exports={analyse,samples,readWave};
if(require.main===module){
  const data=analyse(samples(fs.readFileSync('.local-mix/test.wav')));
  fs.accessSync('.local-mix/preview.m4a');
  const show=require('./examples/mirrored-dnb.json');
  const title=process.argv[2]||'Local mix';
  const json=JSON.stringify({title,show,...data}).replaceAll('<','\\u003c');
  const html=fs.readFileSync('index.html','utf8').replace('</html>',()=>
    '<script>const mixData='+json+'</script><script src="mix-clock.js"></script><script src="mix-player.js"></script></html>');
  fs.writeFileSync('Mix.local.html',html);
  console.log(data.cues.length,'sections ready in Mix.local.html');
}
