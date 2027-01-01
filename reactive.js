'use strict';
// Frequency-selective onset estimates, independent of tempo or scene labels.
const Reactive=(()=>{
  const names=['Kick','Snare','Hi-hat'];
  const routes=['Off','All','Centre','Edges','Top row','Bottom row','Alternate sides','Outward wave','Inward wave','Column chase','Bounce','Mirror bounce'];
  const defaults=['Outward wave','Edges','Top row'];
  const patterns={
    'Outward wave':{targets:defaults,peak:[100,100,100],decay:[140,110,75]},
    'Inward wave':{targets:['Inward wave','Centre','Off'],peak:[100,85,60],decay:[140,110,75]},
    'Pulse & chase':{targets:['All','Edges','Column chase'],peak:[90,100,65],decay:[160,110,55]},
    'Side to side':{targets:['Alternate sides','Centre','Bounce'],peak:[100,85,60],decay:[180,120,70]},
    'Mirror bounce':{targets:['Bottom row','Mirror bounce','Top row'],peak:[90,100,40],decay:[150,90,55]},
    'Slow glow':{targets:['All','Top row','Off'],peak:[85,65,60],decay:[360,240,75]}
  };
  const standard=patterns['Outward wave'];
  // Step on detected attacks only. Reflect at the ends without repeating them.
  function chase(count,cols,bounce){
    if(cols===1)return 0;
    const step=Math.max(0,count-1);
    if(!bounce)return step%cols;
    const edge=cols-1;
    return edge-Math.abs(step%(2*edge)-edge);
  }
  function bandCentres(rate){
    // Constant-peak bandpass filters. Low-rate replay has less treble
    // available than the browser, so compress the upper bands below Nyquist.
    const upper=Math.min(10000,rate*.45);
    return [60,110,220,440,880,1500,...[1,2,3,4].map(i=>1500*(upper/1500)**(i/4))];
  }
  function detector(rate,channels,gateDb=[0,0,0],timing={}){
    const hz=bandCentres(rate);
    const filters=hz.map(freq=>{
      const w=2*Math.PI*freq/rate,alpha=Math.sin(w)/(2*1.65);
      return {b:alpha/(1+alpha),a:2*Math.cos(w)/(1+alpha),c:(alpha-1)/(1+alpha),
        d1:[0,0],d2:[0,0],power:[0,0]};
    });
    const spectrum=hz.map(()=>0);
    let reference=.02;
    const history=names.map(()=>({time:null,count:0,mean:0,prev:0,prior:[],blockedAt:-Infinity,blockedDb:0}));
    // A sustained 20–35 Hz note can have large RMS swings between
    // adjacent 10 ms hops. Keep the previous 100 ms of bass peaks so
    // the next crest of that same note does not retrigger the chase.
    const bassPeaks=Array(10).fill(0);
    let bassIndex=0;
    // At bass frequencies a 10 ms window covers too few cycles for
    // exact envelope matching. Look for two comparable rises at the
    // same short spacing, with a real valley before each crest.
    function repeatingBass(value){
      for(let lag=2;lag<=4;lag++){
        let repeats=true;
        for(let n=1;n<=2;n++){
          const i=(bassIndex+10-n*lag)%10;
          const crest=bassPeaks[i],valley=Math.min(bassPeaks[(i+9)%10],bassPeaks[(i+8)%10]);
          if(Math.abs(crest-value)>value*.16||valley>crest*.5){
            repeats=false;
            break;
          }
        }
        if(repeats)return true;
      }
      return false;
    }
    // Closely spaced sustained tones can beat against one another much
    // faster than any accepted roll. Compare the current rise and recent
    // envelope against repetitions 20–60 ms back, before retriggering.
    const envelopes=[null,[],[]];
    function repeating(values){
      const end=values.length-1;
      if(end<10)return false;
      const tolerance=values[end]*.04;
      for(let lag=2;lag<=6;lag++){
        let same=true;
        for(let j=end;j>end-5;j--){
          if(Math.abs(values[j]-values[j-lag])>tolerance){same=false;break}
        }
        if(same)return true;
      }
      return false;
    }
    let samples=0;
    function add(pcm,start,end){
      samples+=end-start;
      for(const q of filters){
        // Advance both independent filters together, retaining each channel's
        // summation order across callback boundaries.
        if(channels===2){
          const gain=q.b/32768,a=q.a,b=q.c;
          let [l1,r1]=q.d1,[l2,r2]=q.d2,[left,right]=q.power;
          for(let i=start;i<end;i+=2){
            const x=pcm[i]*gain,z=pcm[i+1]*gain,l=x+l1,r=z+r1;
            l1=l2+a*l;r1=r2+a*r;
            l2=b*l-x;r2=b*r-z;
            left+=l*l;right+=r*r;
          }
          q.d1[0]=l1;q.d1[1]=r1;q.d2[0]=l2;q.d2[1]=r2;
          q.power[0]=left;q.power[1]=right;
          continue;
        }
        for(let ch=0;ch<channels;ch++){
          let a=q.d1[ch],b=q.d2[ch],sum=q.power[ch];
          for(let i=start+ch;i<end;i+=channels){
            const x=pcm[i]*(q.b/32768),y=x+a;
            a=b+q.a*y;
            b=q.c*y-x;
            sum+=y*y;
          }
          q.d1[ch]=a;q.d2[ch]=b;q.power[ch]=sum;
        }
      }
    }
    function tick(time,quiet){
      const rms=filters.map(q=>{
        const value=Math.sqrt((q.power[0]+q.power[1])/samples);
        q.power[0]=q.power[1]=0;
        return value;
      });
      reference=quiet ? .02 : Math.max(.02,reference*.997,...rms);
      for(let i=0;i<rms.length;i++){
        const target=Math.sqrt(rms[i]/reference);
        spectrum[i]=quiet?0:Math.max(target,spectrum[i]*.93);
      }
      samples=0;
      const low=Math.max(rms[0],rms[1]);
      const mid=Math.max(...rms.slice(2,7)),high=Math.max(...rms.slice(7));
      const strongest=Math.max(low,mid,high);
      // Keep attacks with upper-band energy, a new high or a quiet gap.
      const freshBass=Math.max(rms[1],mid,high)>low*.75||
        low>Math.max(...bassPeaks)*1.1||Math.min(...bassPeaks)<low*.3;

      for(const [i,value] of [low,mid,high].entries()){
        const state=history[i],envelope=envelopes[i];
        if(envelope){
          if(quiet)envelope.length=0;
          else{
            envelope.push(value);
            if(envelope.length>11)envelope.shift();
          }
        }
        if(quiet){state.blockedAt=-Infinity;state.mean=state.prev=0;state.time=null;state.prior.length=0;continue}
        const rise=value-state.prev;
        // Bass energy spills into the lower midrange. Require a stronger
        // midrange attack there before labelling the same note a snare.
        const isolated=value>strongest*[.58,.57,.48][i]&&(i!==1||value>low*.95);
        // Subtracting two hop timestamps can round an exact 130 or
        // 110 ms interval just below its threshold. Allow 1 ns of error.
        // DnB sixteenths are 81–91 ms apart. Allow a hop of onset jitter
        // only when the operator opts into faster snare retriggers.
        const spacing=i===1&&timing.fastSnare ? .07 : [.13,.11,.065][i];
        const ready=state.time===null||time-state.time+1e-9>=spacing;
        // Gate offsets are live controls. Only new triggers use the
        // threshold, leaving the rolling history and existing tails intact.
        const threshold=gateDb[i] ? .004*10**(gateDb[i]/20) : .004;
        const candidate=ready&&(i!==0||freshBass)&&isolated&&value>.004&&
          value>state.mean*1.45&&rise>Math.max(.002,value*.22)&&!(envelope?repeating(envelope):repeatingBass(value));
        if(candidate&&value<=threshold){
          state.blockedAt=time;
          state.blockedDb=gateDb[i];
        }else if(candidate){
          state.blockedAt=-Infinity;
          // Even the fastest route accepts hits at least 65 ms apart.
          // Three previous hits cover the 160 ms trip and its fading tail.
          if(state.time!==null){
            state.prior.unshift(state.time);
            if(state.prior.length>3)state.prior.pop();
          }
          state.time=time;
          state.count++;
        }
        state.mean+=.05*(value-state.mean);
        state.prev=value;
      }
      bassPeaks[bassIndex]=quiet?0:low;
      bassIndex=(bassIndex+1)%bassPeaks.length;
    }
    function read(time){
      return {spectrum:spectrum.slice(),hits:history.map(({time:last,count,prior,blockedAt,blockedDb},i)=>{
        const age=last===null?Infinity:time-last;
        // Hold the indication across renders. A later accepted attack
        // cancels it even if the same sound began below the gate.
        const gated=blockedDb===gateDb[i]&&time-blockedAt<.35;
        return {count,age,gated,prior:prior.map(t=>time-t),pulse:Math.exp(-age*1000/standard.decay[i])};
      })};
    }
    return {add,tick,read};
  }
  // Map camera positions once. DMX address order never determines geography.
  function layout(found){
    const ready=found.filter(f=>f.ready);
    const axis=key=>[...new Set(ready.map(f=>f[key]))].sort((a,b)=>a-b);
    const xs=axis('x'),ys=axis('y');
    const positions=new Map(ready.map(f=>[f,{col:xs.indexOf(f.x),row:ys.indexOf(f.y)}]));
    return {positions,cols:xs.length,rows:ys.length};
  }
  function layer(rig,frame,mode,targets=defaults,depth=.7,shape=standard){
    if(mode==='Off'||!depth)return null;
    const {cols,rows,positions}=rig;
    const {spectrum,hits}=frame;
    const drums=mode==='Drums'||mode==='Both';
    const pulses=drums?hits.map((hit,i)=>shape.peak[i]/100*Math.exp(-hit.age*1000/shape.decay[i])):null;
    // Fold physical columns into pairs before assigning frequency bands
    // so mirrored rigs still include the whole spectrum.
    const {bass='Left'}=shape;
    const mirrored=bass==='Centre'||bass==='Edges';
    const groups=mirrored?Math.ceil(cols/2):cols;
    const bands=mode==='Drums'?null:Array.from({length:groups},(_,i)=>{
      const start=Math.floor(i*spectrum.length/groups);
      const end=Math.max(start+1,Math.floor((i+1)*spectrum.length/groups));
      return Math.max(...spectrum.slice(start,end));
    });
    return (fixture,base)=>{
      const pos=positions.get(fixture);
      if(!pos||fixture.selector&&!fixture.master)return base;
      const {row,col}=pos;
      const x=cols===1?0:2*col/(cols-1)-1;
      let target=-1;
      if(mode==='Spectrum'||mode==='Both'){
        const index=mirrored?Math.min(col,cols-1-col):col;
        const band=bass==='Right'||bass==='Centre'?groups-1-index:index;
        target=Math.min(1,Math.max(0,bands[band]*rows-(rows-row-1)));
      }
      if(drums){
        for(let i=0;i<hits.length;i++){
          const hit=hits[i];
          if(!shape.peak[i])continue;
          let pulse=pulses[i];
          switch(targets[i]){
            case 'All':break;
            case 'Centre':if(cols>2&&Math.abs(x)>.5)continue;break;
            case 'Edges':if(cols>1&&Math.abs(x)<.75)continue;break;
            case 'Top row':if(row!==0)continue;break;
            case 'Bottom row':if(row!==rows-1)continue;break;
            // The route owns all columns it visits. An inactive step
            // contributes zero so a bright base look cannot mask motion.
            case 'Alternate sides':
              if(cols>1&&x===0)continue;
              if(cols>1&&(hit.count%2?x>0:x<0))pulse=0;
              break;
            case 'Mirror bounce':
              // One step per attack, with the two halves sharing a step.
              // An odd centre is visited once before the pair separates.
              if(Math.min(col,cols-1-col)!==chase(hit.count,Math.ceil(cols/2),true))pulse=0;
              break;
            case 'Column chase':
            case 'Bounce':
              if(col!==chase(hit.count,cols,targets[i]==='Bounce'))pulse=0;
              break;
            case 'Outward wave':
            case 'Inward wave':{
              // On even rigs the middle pair shares one arrival time.
              const radius=Math.floor((cols-1)/2);
              const edge=Math.min(col,cols-1-col);
              const distance=targets[i]==='Inward wave'?edge:radius-edge;
              const delay=radius ? .16*distance/radius : 0;
              // A new pulse must not erase one still travelling.
              // Use the most recent hit that has reached this column.
              let age=hit.age;
              if(age+1e-9<delay)age=hit.prior?.find(a=>a+1e-9>=delay)??Infinity;
              pulse=shape.peak[i]/100*Math.exp(-Math.max(0,age-delay)*1000/shape.decay[i]);
              break;
            }
            default:continue;
          }
          target=Math.max(target,pulse);
        }
      }
      return target<0?base:base*(1-depth)+target*depth;
    };
  }
  return {names,routes,defaults,patterns,bandCentres,detector,layout,layer};
})();
if(typeof module!=='undefined')module.exports=Reactive;
