'use strict';
const fs=require('node:fs');
const frame=require('./mix-clock');
const {timestamp}=frame;

// Match by elapsed time, including when the tempo changes between anchors.
// A nearest-grid score measures alignment, not missed or duplicated beats.
function validate(data,marks){
  const duration=data.levels.length/10;
  if(!Array.isArray(marks)||!marks.length||marks.some((t,i)=>
    !Number.isFinite(t)||t<0||t>=duration||(i>0&&t<=marks[i-1])))
    throw Error('Supply increasing marker times in seconds within the recording');
  return duration;
}
function median(sorted){
  const n=sorted.length;
  return Math.round((sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2)||0;
}
function alignment(events){
  const signed=events.map(e=>e.offset).sort((a,b)=>a-b);
  const errors=signed.map(Math.abs).sort((a,b)=>a-b);
  const count=events.length;
  return {count,medianMs:median(errors),p95Ms:Math.round(errors[Math.ceil(count*.95)-1]),
    signedMedianMs:median(signed)};
}
function beatReport(data,marks,spacing=1){
  const duration=validate(data,marks);
  const events=marks.map(time=>{
    const {beat,held}=frame(data,time);
    const left=Math.floor(beat/spacing)*spacing;
    const candidates=[left,left+spacing].map(b=>frame.timeAtBeat(data,b))
      .filter(t=>t>=0&&t<duration);
    if(!candidates.length)throw Error('No matching grid position in recording');
    const grid=candidates.reduce((a,b)=>Math.abs(b-time)<Math.abs(a-time)?b:a);
    return {time,grid,held,offset:1000*(grid-time)};
  });
  const {signedMedianMs,...summary}=alignment(events);
  // Group by the clock state at the independent mark, even when the
  // closest grid point falls on the other side of a tempo boundary.
  const byTempo=[];
  for(const held of [false,true]){
    const group=events.filter(event=>event.held===held);
    if(group.length)byTempo.push({tempo:held?'held':'tracked',...alignment(group)});
  }
  const worst=events.sort((a,b)=>Math.abs(b.offset)-Math.abs(a.offset)).slice(0,3)
    .map(({time,grid,held,offset})=>({marker:timestamp(time),grid:timestamp(grid),
      offsetMs:Math.round(offset)||0,tempo:held?'held':'tracked'}));
  return {summary,signedMedianMs,byTempo,worst};
}
function score(data,marks,spacing=1){
  return beatReport(data,marks,spacing).summary;
}

// Peak entries are separated by at least two 16-beat sections. Their
// one-beat matching windows cannot overlap. Ignore a mix already at Peak.
function dropReport(data,marks,reviewed=[[0,data.levels.length/10]]){
  const duration=data.levels.length/10;
  if(!Array.isArray(reviewed)||!reviewed.length||reviewed.some((range,i)=>
    !Array.isArray(range)||range.length!==2||!range.every(Number.isFinite)||
    range[0]<0||range[1]>duration||range[0]>=range[1]||
    (i>0&&range[0]<reviewed[i-1][1])))
    throw Error('Use sorted, non-overlapping drop review intervals in seconds within the recording');
  const covered=t=>reviewed.some(([start,end])=>start<=t&&t<end);
  if(!Array.isArray(marks)||marks.length)validate(data,marks);
  if(!marks.every(covered))throw Error('Every drop marker must fall inside a reviewed interval');
  const beats=marks.map(t=>frame(data,t).beat);
  const result={matched:0,early:0,late:0,onTime:0,missed:marks.length,extra:0};
  const events=[],paired=new Set();
  let cursor=0;
  for(let t=0;t<duration;){
    const {next}=frame(data,t);
    if(!next)break;
    t=next.time+.001;
    if(next.scene!=='Peak')continue;
    while(cursor<beats.length&&beats[cursor]<next.beat-1-1e-8)cursor++;
    let best=-1;
    while(cursor<beats.length&&beats[cursor]<=next.beat+1+1e-8){
      if(best<0||Math.abs(marks[cursor]-next.time)<Math.abs(marks[best]-next.time))best=cursor;
      cursor++;
    }
    // An early or late cue just outside the review can match an inside
    // marker. Only unmatched cues inside the reviewed audio count as extras.
    if(best<0){
      if(covered(next.time)){
        result.extra++;
        events.push({status:'extra',peak:next.time,drop:null,offsetMs:null});
      }
      continue;
    }
    result.matched++;
    result.missed--;
    const ms=Math.round(1000*(next.time-marks[best]));
    const status=ms<0?'early':ms>0?'late':'onTime';
    result[status]++;
    paired.add(best);
    events.push({status,peak:next.time,drop:marks[best],offsetMs:ms||0});
  }
  marks.forEach((drop,i)=>{
    if(!paired.has(i))events.push({status:'missed',peak:null,drop,offsetMs:null});
  });
  events.sort((a,b)=>(a.drop??a.peak)-(b.drop??b.peak));
  const reviewedSeconds=reviewed.reduce((sum,[a,b])=>sum+b-a,0);
  const predictions=result.matched+result.extra;
  const rates={
    reviewedSeconds,
    precision:predictions?result.matched/predictions:null,
    recall:marks.length?result.matched/marks.length:null,
    extrasPerHour:result.extra*3600/reviewedSeconds
  };
  return {counts:result,rates,events};
}
function scoreDrops(data,marks,reviewed){
  return dropReport(data,marks,reviewed).counts;
}
// Build and breakdown taps are optional spot checks, so an unmarked
// scene cannot count as a false trigger.
function sceneChecks(data,marks){
  const rows=[];
  for(const [kind,expected] of [['builds','Rise'],['breaks','Break']]){
    if(marks[kind]===undefined)continue;
    validate(data,marks[kind]);
    for(const time of marks[kind]){
      const {scene}=frame(data,time);
      rows.push({time,expected,scene,match:scene===expected});
    }
  }
  return rows.sort((a,b)=>a.time-b.time);
}

// Match the player's tolerance for preview encoding and 100 ms analysis bins.
// Exclude trailing padding from reviewed time without moving any marked event.
function reviewForMix(data,marks){
  if(marks.duration===undefined)return marks;
  const duration=data.levels.length/10;
  if(!Number.isFinite(marks.duration)||marks.duration<=0||Math.abs(marks.duration-duration)>.25)
    throw Error('Marker duration differs from this mix. Check the recording before scoring.');
  for(const kind of ['beats','downbeats','drops','builds','breaks']){
    if(Array.isArray(marks[kind])&&marks[kind].some(t=>t>=marks.duration))
      throw Error('Marker falls outside the reviewed recording');
  }
  if(marks.dropReview===undefined&&Array.isArray(marks.drops))
    return {...marks,dropReview:[[0,Math.min(duration,marks.duration)]]};
  if(!Array.isArray(marks.dropReview))return marks;
  const dropReview=marks.dropReview.map(range=>{
    if(!Array.isArray(range)||range.length!==2||!range.every(Number.isFinite)||range[1]>marks.duration)
      throw Error('Invalid passage in marker file');
    return [range[0],Math.min(range[1],duration)];
  });
  return {...marks,dropReview};
}

function run(){
  const file='.local-mix/markers.json';
  if(!fs.existsSync(file))throw Error('Create .local-mix/markers.json using the example in README.md');
  let marks;
  try{marks=JSON.parse(fs.readFileSync(file,'utf8'))}
  catch{throw Error('Check that markers.json is readable and contains valid JSON')}
  if(!marks||(!marks.beats&&!marks.downbeats&&!marks.drops&&!marks.builds&&!marks.breaks))throw Error('Supply beats, downbeats, drops, builds or breaks');
  const data=require('./check-mix').readMix();
  marks=reviewForMix(data,marks);
  const checks=sceneChecks(data,marks);
  const beats=marks.beats&&beatReport(data,marks.beats);
  const bars=marks.downbeats&&beatReport(data,marks.downbeats,4);
  if(marks.dropReview!==undefined&&!Array.isArray(marks.drops))
    throw Error('Include a drops list for the reviewed intervals');
  if(marks.drops){
    const {counts,rates,events}=dropReport(data,marks.drops,marks.dropReview);
    const percent=value=>value===null?'n/a':(value*100).toFixed(1)+'%';
    console.log('Peak entries against marked drops',counts);
    console.log('Reviewed',timestamp(rates.reviewedSeconds),'· precision',percent(rates.precision),
      '· recall',percent(rates.recall),'· extra Peaks/hour',rates.extrasPerHour.toFixed(2));
    if(events.length)console.table(events.map(e=>({
      status:e.status,drop:timestamp(e.drop),peak:timestamp(e.peak),offsetMs:e.offsetMs??'—'
    })));
  }
  if(checks.length){
    console.log('Build and breakdown spot checks',checks.filter(row=>row.match).length,'of',checks.length,'matched');
    console.table(checks.map(row=>({...row,time:timestamp(row.time)})));
  }
  for(const [name,report] of [['Beat',beats],['Downbeat',bars]]){
    if(!report)continue;
    console.log(name+' alignment',{...report.summary,signedMedianMs:report.signedMedianMs});
    console.table(report.byTempo);
    console.log(name+' marks with the largest offsets (negative = early grid)');
    console.table(report.worst);
  }
}
if(require.main===module){
  try{run()}catch(error){
    console.error(error.message);
    process.exitCode=1;
  }
}
module.exports=Object.assign(score,{alignment,beatReport,scoreDrops,dropReport,timestamp,reviewForMix,sceneChecks});
