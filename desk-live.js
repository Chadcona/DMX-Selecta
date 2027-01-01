'use strict';
const DeskLive=(()=>{
  // The legend follows the same cyclic index as the blend, including the
  // return leg. Remaining time counts only active, unlocked playback.
  // Suppress floating-point noise at exact display boundaries without
  // rounding a partial display unit (seconds or tenths) down to zero.
  function countdown(units){
    return units>0?Math.max(1,Math.ceil(units-1e-9)):0;
  }
  function leg(names,phase,duration){
    const index=Math.floor(phase),progress=phase-index;
    return {from:names[index%names.length],to:names[(index+1)%names.length],
      percent:Math.min(99,Math.floor(progress*100+1e-9)),seconds:countdown((1-progress)*duration)};
  }
  // Spend active seconds at the stop first. Carry excess frame time into
  // the next stop, even if a delayed frame spans several whole fades.
  // Round up to a stop before adding one. Otherwise 1 + epsilon can
  // round back to the previous final colour when changing from Loop.
  const finalPhase=(phase,count)=>Math.ceil((Math.ceil(phase)+1)/count)*count-1;
  function secondsToFinal(phase,remaining,fade,dwell,count){
    const end=finalPhase(phase,count);
    if(phase===end)return 0;
    const futureHolds=end-Math.floor(phase)-1;
    return countdown(remaining+(end-phase)*fade+futureHolds*dwell);
  }
  function advancePalette(phase,remaining,seconds,fade,dwell,stopCount=0){
    const next=advanceLoop(phase,remaining,seconds,fade,dwell);
    if(stopCount>=2){
      // During the return fade, finish that leg and stop on the next pass.
      const end=finalPhase(phase,stopCount);
      if(next.phase>=end)return {phase:end,remaining:0};
    }
    return next;
  }
  function advanceLoop(phase,remaining,seconds,fade,dwell){
    if(seconds<remaining)return {phase,remaining:remaining-seconds};
    const index=Math.floor(phase);
    const elapsed=seconds-remaining;
    const untilNext=(1-(phase-index))*fade;
    if(elapsed<untilNext){
      // A sum can round to the next stop even when subtraction says the
      // fade is still in progress. Enter its hold exactly once.
      const next=phase+elapsed/fade;
      return {phase:next,remaining:next===index+1?dwell:0};
    }
    const extra=elapsed-untilNext,period=dwell+fade;
    const offset=extra%period;
    const stop=index+1+Math.floor(extra/period);
    const next=stop+Math.max(0,offset-dwell)/fade;
    return {phase:next,remaining:next===stop+1?dwell:Math.max(0,dwell-offset)};
  }
  function blend(stops,phase){
    const i=Math.floor(phase),t=phase-i,w=t*t*(3-2*t);
    return stops[i%stops.length].map((v,k)=>v*(1-w)+stops[(i+1)%stops.length][k]*w);
  }
  // A queued packet cannot renew an expired beat clock after a UI stall.
  const staleAfterMs=350;
  function freshPacket(sample,age){
    return !!sample&&Number.isFinite(age)&&age>=0&&age<staleAfterMs;
  }
  function timing(sample,age){
    return freshPacket(sample,age) && sample.gain>0 && !sample.held && !sample.aligning && Number.isFinite(sample.beat);
  }
  function previewSeconds(sample,age,beats){
    if(!timing(sample,age)||!Number.isFinite(sample.bpm)||sample.bpm<1)return null;
    // Match the fractional tempo used by the beat clock over long chases.
    return beats*60/sample.bpm;
  }
  function beatLabel(count,secondsPerBeat){
    return secondsPerBeat===null?String(count):count+' · ≈ '+Number((count*secondsPerBeat).toFixed(2))+' s';
  }
  // Match the rehearsal desk without loading its simulator into the sender.
  const tapTimeoutMs=1050;
  // Allow hand jitter but keep dotted and straight taps (3:2) separate.
  const maxTapRatio=1.4;
  function limitedTapBpm(bpm){
    return bpm===null?null:Math.min(200,Math.max(60,bpm));
  }
  function tapTempo(taps,now){
    const gap=now-taps.at(-1);
    if(gap<240)return null;
    if(gap>tapTimeoutMs)taps.length=0;
    taps.push(now);
    if(taps.length>7)taps.shift();
    if(taps.length<3)return null;
    // A missed beat in the first pair of intervals can turn 120 BPM into 80.
    // Keep the latest pair and wait for a second comparable interval.
    if(taps.length===3){
      const first=taps[1]-taps[0];
      if(Math.max(first,gap)>maxTapRatio*Math.min(first,gap)){
        taps.shift();
        return null;
      }
    }
    return limitedTapBpm(tapEstimate(taps));
  }
  function tapEstimate(taps){
    const gaps=taps.slice(1).map((t,i)=>t-taps[i]).sort((a,b)=>a-b);
    const mid=Math.floor(gaps.length/2);
    // Equal support for two distant tempos. Keep the existing clock until
    // another tap breaks the tie instead of inventing an intermediate rate.
    const lower=gaps[gaps.length-1-mid];
    if(gaps[mid]>maxTapRatio*lower)return null;
    const interval=(gaps[mid]+lower)/2;
    return Math.round(60000/interval);
  }
  function tapHint(taps){
    if(taps.length<2)return '';
    const measured=tapEstimate(taps),limited=limitedTapBpm(measured);
    if(measured===null)return 'Mixed tap speeds · Keeping current tempo. Tap again.';
    if(measured!==limited){
      const limit=taps.length===2?'Tap again to set':'Tempo limited to';
      return 'Taps ≈ '+measured+' BPM · '+limit+' '+limited+' BPM';
    }
    if(taps.length===2)return '≈ '+measured+' BPM · Tap once more to set tempo';
    return '';
  }
  const displayBpm=value=>Math.round(value*10)/10;
  function autoEstimate(sample,age){
    if(!sample?.manual&&!sample?.tempoLocked)return '';
    if(!freshPacket(sample,age)||!(sample.gain>0)||!(sample.detectedBpm>0)||!Number.isFinite(sample.detectedBpm))
      return 'No current auto estimate. Releasing may pause the chase.';
    const detected=displayBpm(sample.detectedBpm),delta=displayBpm(detected-displayBpm(sample.bpm));
    return 'Auto estimate · '+detected+' BPM · '+(delta?(delta>0?'+':'')+delta+' BPM':'same tempo');
  }
  function tempoControl(sample,age){
    const locked=!!(sample?.tempoLocked||sample?.manual);
    const available=timing(sample,age)&&Number.isFinite(sample.bpm);
    return {locked,disabled:!locked&&!available,
      label:locked?'Release '+displayBpm(sample.bpm)+' BPM':available?'Lock '+displayBpm(sample.bpm)+' BPM':'Lock BPM'};
  }
  function cycleReadout(ms,seconds,beat,secondsPerBeat=null){
    if(!Number.isFinite(ms)||ms<0)return null;
    const position=(ms%5000)/5000;
    // Keep the countdown on the current division until the next downbeat.
    const duration=beat?secondsPerBeat*beat.length:seconds;
    const timeLeft=Number.isFinite(duration)&&duration>0?
      (countdown((5000-ms%5000)*duration/500)/10).toFixed(1)+'s':'';
    const label=beat?'Beat '+beat.position+' / '+beat.length+(timeLeft?' · ≈ '+timeLeft:''):
      'Next cycle · '+timeLeft;
    return {position,label};
  }
  function freeClock(){
    let origin=0,offset=0,seconds=5;
    function read(now){return offset+(now-origin)*5/seconds}
    function set(now,duration,position=read(now)){
      offset=position%5000;origin=now;
      seconds=[3,5,10,20].includes(duration)?duration:5;
    }
    return {read,set};
  }
  // Apply length changes at the next completed cycle, even when a packet
  // arrives just past the boundary. The tracker owns the beat clock.
  function chaseClock(){
    let origin=null,length=16,previous=null;
    function reset(){origin=previous=null}
    function read(beat,requested){
      const target=[8,16,32,64].includes(requested)?requested:16;
      if(!Number.isFinite(beat)){reset();return null}
      if(origin===null||beat<previous){
        origin=Math.floor(beat/target)*target;
        length=target;
      }
      previous=beat;
      if(beat-origin>=length){
        origin+=length;
        length=target;
        origin+=Math.floor((beat-origin)/length)*length;
      }
      const elapsed=beat-origin;
      return {ms:elapsed*5000/length,length,position:Math.floor(elapsed)+1};
    }
    return {read,reset};
  }
  function drumLevels(sample,age){
    return [0,1,2].map(i=>{
      const hit=freshPacket(sample,age)?sample.hits?.[i]:null;
      const count=Number.isSafeInteger(hit?.count)&&hit.count>=0?hit.count:null;
      const active=sample?.gain>0&&count>0&&hit.age>=0&&Number.isFinite(hit.pulse);
      return {count,level:active?Math.max(0,Math.min(1,hit.pulse)):0};
    });
  }
  function monitor(sample,age,levels){
    const fresh=freshPacket(sample,age);
    const meters=[0,1].map(i=>{
      const level=fresh?levels?.[i]:null;
      const db=Number.isFinite(level?.db)?level.db:null;
      return {db,percent:db===null?0:Math.max(0,Math.min(100,(db+60)*100/60)),full:!!level?.full};
    });
    // The full-scale flag lasts a second. Keep the current peak readable
    // while reporting which channel reached the limit.
    const [left,right]=meters;
    const clipped=left.full?(right.full?'Both channels':'Left'):right.full?'Right':'';
    const warnings=[];
    if(clipped)warnings.push(clipped+' reached full scale · check input gain');
    if(fresh&&sample.quietSide)warnings.push(sample.quietSide+' very quiet · check stereo routing');
    const warning=warnings.join(' / ');
    const hint=!sample?'Connect audio in Setup':!fresh?'Waiting for audio packets':
      !sample.gain?'No usable signal · check input levels':sample.aligning?'Aligning beat':
      timing(sample,age)?'Following the beat':'Finding tempo · check the range in Setup';
    const known=fresh&&(sample.detectedBpm||sample.manual||sample.tempoLocked)&&Number.isFinite(sample.bpm);
    const tempoText=!fresh?'Waiting for input':(known?displayBpm(sample.bpm)+' BPM · ':'')+
      sample.tempoState+(sample.tempoLocked&&!sample.gain?' · No signal':'');
    return {meters,warning,hint,fresh,tempoText};
  }
  function paletteNames(tones){
    const names=[...tones];
    for(const a of tones)for(const b of tones)if(a!==b){
      names.push(a+' '+b);
      for(const c of tones)if(c!==a&&c!==b)names.push(a+' '+b+' '+c);
    }
    return names;
  }
  function readStars(raw,allowed){
    try{
      const data=JSON.parse(raw);
      return Array.isArray(data)?[...new Set(data.filter(value=>allowed.includes(value)))]:[];
    }catch{return []}
  }
  function paletteFile(raw,allowed){
    const data=JSON.parse(raw);
    if(data?.format!=='selecta-palettes'||data.version!==1||!Array.isArray(data.palettes)||
      !data.palettes.length||data.palettes.length>allowed.length||
      !data.palettes.every(value=>allowed.includes(value)))throw Error('Invalid palette bank');
    return [...new Set(data.palettes)];
  }
  // Keep patch order intact. Each virtual head retains its playback level
  // when sorted by the camera's horizontal axis for a single-row preview.
  function beamRow(points,levels){
    const count=points.length||7;
    return Array.from({length:count},(_,i)=>i)
      .sort((a,b)=>points.length?points[a].x-points[b].x||points[a].y-points[b].y||points[a].start-points[b].start:a-b)
      .map((index,rank)=>({
        start:points[index]?.start,
        offset:count===1?0:rank/(count-1)*2-1,
        level:levels?Math.max(0,Math.min(1,levels[index]||0)):1
      }));
  }
  function previewRow(points,levels,size){
    const row=beamRow(points,levels);
    if(![1,2,3,5,6,7,10,12,20,24].includes(size))return row;
    // Repeat the nearest camera-ordered level without inventing DMX addresses.
    return Array.from({length:size},(_,i)=>{
      const position=size===1?.5:i/(size-1);
      return {offset:position*2-1,level:row[Math.round(position*(row.length-1))].level};
    });
  }
  // Shift only the virtual heads. The palette phase remains shared so
  // locking colour also freezes the accents during a fade.
  function beamColour(mode,rank,count,stops,phase,base){
    if(stops.length<2||count<2)return base;
    // Each head fades for 40% of the leg. The last one starts at 60%,
    // so every head reaches the same stop before the next hold.
    if(mode==='travel'||mode==='reverse'||mode==='converge'||mode==='outward'){
      const opposite=count-1-rank;
      const edge=Math.min(rank,opposite);
      const centre=Math.floor((count-1)/2);
      const distance=mode==='travel'?rank/(count-1):
        mode==='reverse'?opposite/(count-1):
        (mode==='outward'?centre-edge:edge)/Math.max(1,centre);
      const start=Math.floor(phase);
      const local=Math.max(0,Math.min(1,(phase-start-.6*distance)/.4));
      const rgb=blend(stops,start+local).map(v=>Math.round(v*255));
      return 'rgb('+rgb.join(',')+')';
    }
    const step=mode==='alternate'?rank:mode==='mirror'?Math.min(rank,count-1-rank):0;
    if(step%stops.length===0)return base;
    const rgb=blend(stops,phase+step).map(v=>Math.round(v*255));
    return 'rgb('+rgb.join(',')+')';
  }
  function splitDrums(count,first,mirror,assign){
    if(!count)return;
    // Orders 0–2 cycle forward from the first drum, 3–5 cycle backward.
    const stride=first<3?1:2;
    const width=mirror?Math.ceil(count/2):count;
    for(let i=0;i<Math.max(width,3);i++){
      const rank=mirror?width-1-i%width:i%width;
      const lane=(i*stride+first)%3;
      assign(rank,lane);
      if(mirror&&count-1-rank!==rank)assign(count-1-rank,lane);
    }
  }
  function drumAssignments(heads,first=0,mirror=false){
    const groups=[[],[],[]];
    splitDrums(heads.length,first,mirror,(rank,lane)=>groups[lane].push(heads[rank].start??rank+1));
    return (heads[0]?.start?'Mapped addresses':'Virtual heads')+' · '+
      ['Kick','Snare','Hi-hat'].map((name,i)=>name+' '+groups[i].join(', ')).join(' · ');
  }
  function drumRow(sample,age,count,source,first=0,mirror=false){
    const hits=drumLevels(sample,age).map(hit=>hit.level);
    const solo=['kick','snare','hat'].indexOf(source);
    if(solo>=0)return Array(count).fill(hits[solo]);
    // A three-light rig gets a distinct drum per head. Repeat the
    // assignment in camera order and combine lanes only on smaller rigs.
    const row=Array(count).fill(0);
    splitDrums(count,first,mirror,(rank,lane)=>{row[rank]=Math.max(row[rank],hits[lane])});
    return row;
  }
  function spectrumBands(count,bass,length,visit){
    const mirrored=bass==='centre'||bass==='edges';
    const width=mirrored?Math.ceil(count/2):count;
    for(let rank=0;rank<count;rank++){
      const distance=mirrored?Math.min(rank,count-1-rank):rank;
      const i=bass==='centre'||bass==='right'?width-1-distance:distance;
      const first=Math.floor(i*length/width);
      visit(rank,first,Math.max(first+1,Math.floor((i+1)*length/width)));
    }
  }
  function spectrumAssignments(heads,bass){
    const low=[],high=[];
    spectrumBands(heads.length,bass,10,(rank,first,end)=>{
      const id=heads[rank].start??rank+1;
      if(first===0)low.push(id);
      if(end===10)high.push(id);
    });
    return (heads[0]?.start?'Mapped addresses':'Virtual heads')+
      ' · Lowest band '+low.join(', ')+' · Highest band '+high.join(', ');
  }
  function spectrumRoutes(heads,bass,centres){
    const groups=new Map();
    spectrumBands(heads.length,bass,10,(rank,first,end)=>{
      if(!groups.has(first))groups.set(first,{rank,end,ids:[]});
      groups.get(first).ids.push(heads[rank].start??rank+1);
    });
    const unit=heads[0]?.start?'DMX':'Virtual';
    return [...groups].sort(([a],[b])=>a-b).map(([first,{rank,end,ids}])=>{
      const range=first+1===end?'Band '+end:'Bands '+(first+1)+'–'+end;
      const frequencies=centres.slice(first,end).map(Math.round);
      return {rank,text:range+' → '+unit+' '+ids.join(', ')+(frequencies.length?' · '+frequencies.join(', ')+' Hz':'')};
    });
  }
  function spectrumRow(sample,age,count,bass='left'){
    const bands=sample?.spectrum;
    if(!freshPacket(sample,age)||!(sample.gain>0)||!bands?.length)return Array(count).fill(0);
    const row=[];
    spectrumBands(count,bass,bands.length,(rank,first,end)=>{
      let value=0;
      for(let j=first;j<end;j++)if(Number.isFinite(bands[j]))value=Math.max(value,bands[j]);
      row[rank]=Math.min(1,value);
    });
    return row;
  }
  function beamRadius(count,zoom,angle){
    const open=Math.min(40,310/count);
    const tight=Math.max(4,open*.2);
    if(zoom==='tight')return tight;
    if(zoom==='breathe')return tight+(open-tight)*(.5-.5*Math.cos(angle));
    return open;
  }
  function beamMotion(now,ms,rate,reduced,pose=25,cycle=null){
    if(rate===-1)return {angle:pose/100*2*Math.PI,status:'Manual · '+pose+'%'};
    if(reduced)return {angle:1,status:'Reduced motion'};
    if(rate===-2)return {angle:(now%30000)/30000*2*Math.PI,status:'Slow · 30s'};
    if(rate!==1&&rate!==2&&rate!==4)return {angle:now/1500,status:''};
    if(!Number.isFinite(ms))return {angle:0,status:'Waiting for chase'};
    const period=cycle?.beats?cycle.beats/rate+' beats':cycle?.seconds?cycle.seconds/rate+'s':'';
    return {angle:(ms%5000)/5000*2*Math.PI*rate,status:rate+'× chase'+(period?' · '+period+' per movement':'')};
  }
  // Horizontal target on the 900px preview, leaving room for beam width.
  function beamTarget(mode,offset,angle,rank=0,count=7){
    const x=450+offset*276;
    switch(mode){
      case 'Fan':return 450+offset*393;
      case 'Cross':return 450-offset*315;
      case 'Sweep':return x+122*Math.sin(angle);
      case 'Focus':return 450+65*Math.sin(angle);
      case 'Wings':return 450+offset*(105+290*Math.sin(angle));
      case 'Wave':
      case 'Reverse wave':{
        // Give a pair a quarter-cycle lead and a trio three distinct phases.
        const direction=mode==='Wave'?1:-1;
        const delay=offset*Math.PI*(count===2?1/4:count===3?2/3:1);
        return x+direction*122*Math.sin(angle-direction*delay);
      }
      case 'Scissor':return x+(rank%2?-122:122)*Math.sin(angle);
      case 'Surge':
      case 'Echo':{
        // Keep the centre fixed and mirror the wave across the row.
        const delay=(mode==='Surge'?Math.abs(offset):1-Math.abs(offset))*Math.PI;
        return x+122*offset*Math.sin(angle-delay);
      }
    }
  }
  function create(el,readPreview,onPreviewSpeed=()=>{},onPlaybackReason=()=>{}){
    let previousSpeed=null,previousBeat=null,previousLength=null;
    const journey=el('journey'),hold=el('hold'),sync=el('sync'),listen=el('listen');
    const cycle=chaseClock(),beats=el('cycleBeats');
    const free=freeClock(),speed=el('cycleSeconds');
    speed.onchange=()=>free.set(performance.now(),Number(speed.value));
    let progress=null;
    function clearCycle(){cycle.reset();progress=null}
    let phase=0,remaining=0,last=null,locked=false,stops=[],input,clock,received=0;
    const status=text=>{el('audioStatus').hidden=false;el('audioStatus').textContent=text};
    const groups={Single:Mood.decks.Solo,Duo:[...Mood.decks.Duo,'Amber Cyan','Blue White','Red Amber',
        'Blue Purple','Red Pink','Purple Pink','Green Cyan','Amber White','Green White',
        'Blue Amber','Red Cyan','Green Pink','Purple Green',
        'Red Purple','Blue Cyan','Blue Pink','Purple Cyan','Green Amber','Amber Pink',
        'Red White','Purple White','Cyan White','Pink White'],
      Trio:[...Mood.decks.Trio,'Blue Purple Pink','Amber Pink Purple','Green Cyan Blue',
        'Red Pink White','Amber White Cyan','Green White Cyan','Purple Cyan Pink',
        'Red Cyan White','Blue Amber White','Green Purple Pink','Purple White Blue',
        // Give every Duo at least two distinct third-colour options.
        'Green Blue Amber','Red Green Pink','Amber Cyan Red','Purple Green White',
        'Purple Cyan Red','Pink Cyan White','Blue Pink White','Amber Purple Red','Amber Pink Green']};
    for(const name of [...groups.Duo,...groups.Trio])
      journey.add(new Option(name.split(' ').join(' → '),name));
    const selected=()=>journey.value||el('colour').value;
    // Save palette names only. Recalling a colour never restores output state.
    const star=el('star'),key='selecta.live.paletteStars.v1';
    let visibleBank,stars=[],temporary=false;
    try{stars=readStars(localStorage.getItem(key),paletteNames(groups.Single))}
    catch{temporary=true}
    groups.Saved=stars;
    const transfer=el('transferStatus'),fileInput=el('importStars');
    const exportMatches=el('exportMatches');
    el('exportStars').onclick=()=>exportBank(stars,'selecta-palettes.json');
    function exportBank(palettes,filename){
      if(!palettes.length)return;
      const link=document.createElement('a');
      const json=JSON.stringify({format:'selecta-palettes',version:1,palettes},null,2);
      const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
      link.href=url;
      link.download=filename;
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),10000);
    };
    const undoImport=el('undoImport');
    let importedCount=0;
    undoImport.onclick=()=>{
      if(!importedCount)return;
      stars.splice(-importedCount);
      persistStars();
      transfer.textContent='Import undone. Previous favourites restored.';
      fileInput.focus();
    };
    fileInput.onchange=async()=>{
      const file=fileInput.files[0];
      if(!file)return;
      fileInput.disabled=undoImport.disabled=true;
      try{
        if(file.size>32768)throw Error('Too large');
        const values=paletteFile(await file.text(),paletteNames(groups.Single));
        const additions=values.filter(value=>!stars.includes(value));
        if(additions.length){
          stars.push(...additions);
          persistStars(null,additions.length);
        }
        transfer.textContent=additions.length?'Added '+additions.length+' to Saved.':'All palettes already saved.';
      }catch{transfer.textContent='Choose a Selecta palette file up to 32 KB.'}
      finally{fileInput.value='';fileInput.disabled=undoImport.disabled=false}
    };
    const choice=el('savedChoice'),findPlaying=el('findPlaying');
    function updateFindPlaying(){
      findPlaying.hidden=!stars.includes(selected())||choice.value===selected();
    }
    findPlaying.onclick=()=>{
      if(!stars.includes(selected()))return;
      choice.value=selected();
      choice.onchange();
      choice.focus();
    };
    function refreshChoice(){
      const previous=choice.value;
      choice.replaceChildren(new Option("Choose a favourite",""));
      for(const name of stars)choice.add(new Option(name.split(' ').join(' → '),name));
      if(stars.includes(previous))choice.value=previous;
      choice.onchange();
    }
    const destination=el('moveStarPosition'),moveHere=el('moveStarHere');
    destination.oninput=()=>{
      moveHere.disabled=!choice.value||!destination.validity.valid||destination.valueAsNumber===choice.selectedIndex;
      const hint=el('moveHint');
      hint.hidden=el('moveStarRow').hidden||destination.valueAsNumber===choice.selectedIndex;
      hint.textContent='';
      if(hint.hidden)return;
      if(moveHere.disabled){
        hint.textContent='Enter a whole number from 1 to '+stars.length+'.';
        return;
      }
      const other=stars.filter(value=>value!==choice.value);
      const index=destination.valueAsNumber-1;
      const before=other[index-1],after=other[index];
      hint.textContent=[before&&'After '+before.split(' ').join(' → '),
        after&&'Before '+after.split(' ').join(' → ')].filter(Boolean).join(' · ');
    };
    moveHere.onclick=()=>moveStar(destination.valueAsNumber-1);
    choice.onchange=()=>{
      updateFindPlaying();
      const position=choice.selectedIndex;
      el('moveStarRow').hidden=!position||stars.length<3;
      destination.max=stars.length;
      destination.value=position||'';
      destination.oninput();
      el('savedPosition').textContent=choice.value?'Position '+position+' of '+stars.length+' in all Saved':'';
      el('earlierStar').disabled=el('promoteStar').disabled=position<=1;
      el('laterStar').disabled=!choice.value||position===stars.length;
      el('removeStar').disabled=el('copyStar').disabled=!choice.value;
    };
    const undoStarMove=el('undoStarMove'),redoStarMove=el('redoStarMove');
    let moves=[],redos=[];
    function replayMove(redo){
      const history=redo?redos:moves;
      if(!history.length)return;
      const {value,index}=history.pop();
      const current=stars.indexOf(value);
      (redo?moves:redos).push({value,index:current});
      stars.splice(index,0,...stars.splice(current,1));
      choice.value=value;
      persistStars(null,0,moves,redos);
      const button=redo?redoStarMove:undoStarMove;
      (history.length?button:choice).focus();
    }
    undoStarMove.onclick=()=>replayMove(false);
    redoStarMove.onclick=()=>replayMove(true);
    function moveStar(target){
      const index=stars.indexOf(choice.value);
      if(!Number.isInteger(target)||index<0||target<0||target>=stars.length||index===target)return;
      const move={value:choice.value,index};
      stars.splice(target,0,...stars.splice(index,1));
      persistStars(null,0,[...moves.slice(-31),move]);
    }
    el('promoteStar').onclick=()=>moveStar(0);
    el('earlierStar').onclick=()=>moveStar(choice.selectedIndex-2);
    el('laterStar').onclick=()=>moveStar(choice.selectedIndex);
    el('removeStar').onclick=()=>{
      if(stars.includes(choice.value)){
        updateStars(choice.value,true);
        if(stars.length)choice.focus();
        else el('banks').lastElementChild.focus();
      }
    };
    const undoUnsave=el('undoUnsave');
    let removals=[];
    undoUnsave.onclick=()=>{
      const removed=removals.pop();
      if(!removed)return;
      stars.splice(removed.index,0,removed.value);
      persistStars(removals);
      (removals.length?undoUnsave:star).focus();
    };
    function updateStars(value,remove=false){
      const index=stars.indexOf(value);
      if(index<0)stars.unshift(value);
      else if(remove)stars.splice(index,1);
      else return;
      persistStars(index>=0?[...removals,{value,index}]:null);
    }
    function persistStars(history=null,added=0,moveHistory=[],redoHistory=[]){
      undoCollect.hidden=true;
      moves=moveHistory;
      redos=redoHistory;
      for(const [button,action,move] of [[undoStarMove,'Undo',moves.at(-1)],[redoStarMove,'Redo',redos.at(-1)]]){
        button.hidden=!move;
        button.textContent=move?action+' move · '+move.value.split(' ').join(' → ')+' to position '+(move.index+1):'';
      }
      // Imports append only. Any other bank mutation invalidates this range.
      if(added||importedCount){
        const review=el('addedPalettes');
        review.hidden=!added;
        review.open=false;
        el('addedList').replaceChildren(...stars.slice(stars.length-added).map(value=>{
          const item=document.createElement('li'),chips=document.createElement('span');
          chips.className='historyChips';
          chips.setAttribute('aria-hidden','true');
          const tones=value.split(' ');
          item.append(chips,tones.join(' → '));
          paintChips(item,tones);
          return item;
        }));
      }
      importedCount=added;
      undoImport.hidden=!added;
      undoImport.textContent=added?'Undo import · '+added+' added':'';
      transfer.textContent='';
      removals=history||[];
      const removed=removals.at(-1);
      undoUnsave.hidden=!removed;
      undoUnsave.textContent=removed?'Undo removal · '+removed.value.split(' ').join(' → '):'';
      try{localStorage.setItem(key,JSON.stringify(stars));temporary=false}
      catch{temporary=true}
      updateBoostSave();
      if(visibleBank==='Saved')bank('Saved');
      else mark();
      draft();
    }
    star.onclick=()=>updateStars(selected(),stars.includes(selected()));
    function paintChips(button,tones){
      button.querySelector('[aria-hidden="true"]').replaceChildren(...tones.map(name=>{
        const chip=document.createElement('i');
        chip.style.backgroundColor=Mood.colours[name];
        return chip;
      }));
    }
    const nextSaved=el('nextSaved'),prevSaved=el('prevSaved');
    for(const step of [prevSaved,nextSaved])step.onclick=()=>{
      if(visibleBank==='Saved'&&!locked&&step.value)applyPalette(step.value);
    };
    const reviewEnding=el('reviewEnding'),endingHint=el('endingHint');
    reviewEnding.onclick=()=>{
      const menu=el('paletteEnd');
      menu.closest('details').open=true;
      menu.focus({preventScroll:true});
      menu.scrollIntoView({block:'center'});
    };
    const collectLooks=el('collectLooks');
    const undoCollect=el('undoCollect');
    let collecting=false;
    undoCollect.onclick=event=>{
      if(!locked||!collecting||undoCollect.hidden||stars[0]!==undoCollect.value)return;
      const restored=stars.shift();
      persistStars();
      // Keyboard users can continue browsing at the card they just restored.
      const card=event.detail===0&&Array.from(el('looks').children).find(b=>b.value===restored&&!b.disabled);
      if(card)card.focus();
      else collectLooks.focus({preventScroll:true});
    };
    collectLooks.onclick=()=>{
      collecting=!collecting;
      mark();
    };
    function mark(){
      savePrevious.hidden=!previousPalette;
      if(previousPalette){
        savePrevious.disabled=stars.includes(previousPalette.value);
        savePrevious.textContent=savePrevious.disabled?
          (temporary?'★ Previous saved this session':'★ Previous in Saved'):'☆ Save previous';
        savePrevious.setAttribute('aria-description',previousPalette.value.split(' ').join(' → '));
      }
      collectLooks.hidden=!locked||visibleBank==='Saved';
      if(collectLooks.hidden)collecting=false;
      if(!collecting)undoCollect.hidden=true;
      collectLooks.setAttribute('aria-pressed',String(collecting));
      collectLooks.textContent=collecting?'Done saving · colour locked':'Save by tapping cards';
      updateFindPlaying();
      const showEnding=(el('endTone').checked||routeStops.checked)&&Array.from(el('looks').children).some(b=>b.value.includes(' '));
      endingHint.hidden=!showEnding;
      reviewEnding.hidden=!showEnding||locked;
      if(showEnding){
        const colour=routeStops.checked&&startTone.checked?alsoTone.value:el('savedTone').value;
        endingHint.textContent=el('paletteEnd').value==='once'?
          'These fades will hold '+colour+'.':'Loop is on. After '+colour+', each fade returns to its first colour.';
      }
      const visible=visibleBank==='Saved'?Array.from(el('looks').children,b=>b.value):[];
      el('savedSteps').hidden=visible.length<2;
      const current=visible.indexOf(selected());
      prevSaved.hidden=visible.length<3;
      prevSaved.disabled=locked;
      prevSaved.value=prevSaved.hidden?'':visible.at(Math.max(current,0)-1);
      prevSaved.setAttribute('aria-label','Previous saved · '+prevSaved.value.split(' ').join(' → '));
      nextSaved.disabled=locked;
      const nextIndex=visible.length<2?-1:(current+1)%visible.length;
      nextSaved.value=visible[nextIndex]||'';
      if(nextIndex>=0){
        const names=nextSaved.value.split(' ');
        el('nextName').textContent='Next saved · '+names.join(' → ');
        el('nextPosition').textContent=(nextIndex+1)+' of '+visible.length+
          (visible.length===stars.length?' saved':' matches')+(locked?' · Colour locked':'');
      }
      for(const step of [prevSaved,nextSaved]){
        const tones=step.value?step.value.split(' '):[];
        paintChips(step,tones);
      }
      const extend=el('extendDuo'),tones=selected().split(' ');
      extend.hidden=!isBlendBank(visibleBank)||tones.length!==2;
      if(!extend.hidden)extend.textContent=(visibleBank==='Duo'?'Add a third colour to ':'Build from ')+tones.join(' + ');
      const bridge=el('bridgeDuo');
      const destination=tones.at(-1);
      const sameRoute=routeStops.checked&&(startTone.checked?
        toneFilter.value===tones[0]&&alsoTone.value===destination:
        alsoTone.value===tones[0]&&toneFilter.value===destination);
      bridge.hidden=visibleBank!=='Trio'||tones.length<2||sameRoute;
      if(!bridge.hidden)bridge.textContent=(tones.length===3?'Compare middle colours':'Find a middle colour')+
        ' · '+tones[0]+' → '+destination;
      const match=el('matchSingle');
      const lastTone=tones.at(-1);
      const savedStart=visibleBank==='Saved'&&stars.some(value=>{
        const parts=value.split(' ');
        return parts[0]===lastTone&&parts.length>1&&(!size.value||parts.length===Number(size.value));
      });
      const fromSingle=visibleBank==='Single'&&tones.length===1;
      match.hidden=!fromSingle&&(!isBlendBank(visibleBank)&&!savedStart)||(tones.length>1&&el('paletteEnd').value!=='once')||
        (toneFilter.value===lastTone&&startTone.checked);
      if(!match.hidden)match.textContent=fromSingle?'Explore blends from '+lastTone:(tones.length>1?'Browse from final colour · ':'Browse from ')+lastTone;
      const saved=stars.includes(selected());
      star.setAttribute('aria-pressed',String(saved));
      star.textContent=saved?'★':'☆';
      star.setAttribute('aria-label',(saved?'Unsave ':'Save ')+selected()+' palette');
      star.title=star.dataset.tip=(saved?'Remove ':'Add ')+selected()+(saved?' from':' to')+' Saved palettes.';
      el('starWarning').hidden=!temporary;
      for(const b of el('looks').children){
        const favourite=visibleBank!=='Saved'&&stars.includes(b.value);
        b.classList.toggle('favourite',favourite);
        if(favourite)b.setAttribute('aria-description',temporary?'Saved this session':'In Saved');
        else b.removeAttribute('aria-description');
        b.setAttribute('aria-pressed',String(b.value===selected()));
        if(collecting&&!favourite)b.setAttribute('aria-description','Save without applying');
        b.disabled=locked&&(!collecting||favourite);
      }
      const progress=el('collectionStatus'),grid=el('looks');
      // Filtering and browsing other banks leave the current look running.
      const outside=el('outsidePalette');
      outside.hidden=!!grid.querySelector('[aria-pressed="true"]');
      const locate=el('locatePalette');
      const exact=[visibleBank,...Object.keys(groups)].find(name=>groups[name]?.includes(selected()));
      // The curated bank stores one ordering. Restore a rotated Duo or
      // a reordered Trio by rebuilding the matching start and end filters.
      const home=exact||['Duo','Trio'].find(name=>groups[name].some(value=>{
        const members=value.split(' ');
        return members.length===tones.length&&members.every(t=>tones.includes(t));
      }));
      locate.hidden=outside.hidden||!home||collecting;
      if(!locate.hidden){
        locate.textContent='Show active in '+home;
        locate.onclick=()=>{
          size.value=toneFilter.value='';
          if(exact)bank(home);
          else{
            bank(home);
            toneFilter.value=tones[0];
            startTone.checked=true;
            endTone.checked=false;
            bank(home,tones[2]);
          }
          const card=grid.querySelector('button[aria-pressed="true"]');
          if(card&&!card.disabled)card.focus();
          else el('banks').querySelector('button[aria-pressed="true"]')?.focus();
        };
      }
      if(!outside.hidden&&outside.dataset.value!==selected()){
        const names=selected().split(' ');
        outside.dataset.value=selected();
        outside.replaceChildren(...names.map(name=>{
          const chip=document.createElement('i');
          chip.style.backgroundColor=Mood.colours[name];
          return chip;
        }),'Active · '+names.join(' → '));
      }
      const total=grid.childElementCount;
      progress.hidden=!collecting||!total;
      if(!progress.hidden){
        const count=grid.querySelectorAll('.favourite').length;
        const summary=count===total?'All visible palettes saved':count+' of '+total+' visible palettes saved';
        progress.textContent=summary+' · '+stars.length+(temporary?' this session':' in Saved');
      }
    }
    const returnPalette=el('returnPalette');
    let previousPalette=null;
    const savePrevious=el('savePrevious');
    savePrevious.onclick=()=>{
      if(previousPalette)updateStars(previousPalette.value);
    };
    returnPalette.onclick=()=>{
      if(previousPalette)applyPalette(previousPalette.value,previousPalette);
    };
    function applyPalette(value,resume=null){
      if(locked)return;
      if(value!==selected()){
        previousPalette={value:selected(),phase,remaining,dwell:dwell.value,fade:el('duration').value,ending:ending.value};
        returnPalette.hidden=false;
        const copyPrevious=el('copyPrevious'),prior=previousPalette.value.split(' ');
        copyPrevious.hidden=false;
        paintChips(copyPrevious,prior);
        copyPrevious.setAttribute('aria-description',prior.join(' → '));
        el('returnName').textContent='Return to '+previousPalette.value.split(' ').join(' → ');
        el('returnChip').style.backgroundColor=previewColour;
        const position=el('returnPosition');
        position.hidden=names.length<2;
        if(names.length>1){
          const step=leg(names,phase,Number(previousPalette.fade));
          const final=previousPalette.ending==='once'&&phase%names.length===names.length-1;
          const mode=previousPalette.ending==='once'?'Once':'Loop';
          const detail=remaining>0?step.from+' · '+time(countdown(remaining))+' hold before '+step.to:
            step.from+' → '+step.to+' · '+step.percent+'% · '+time(step.seconds)+' left';
          position.textContent=final?'Final colour · '+step.from:mode+' · '+detail;
        }
      }
      if(!value.includes(' ')){
        el('colour').value=value;
        journey.value='';
      }else{
        journey.value=value;
        if(!journey.value){
          journey.add(new Option(value.split(' ').join(' → '),value));
          journey.value=value;
        }
      }
      reset(resume);
    }
    const picks=['mixFirst','mixNext','mixThird'].map(el);
    const slide=el('draftSlide'),layout=el('draftLayout'),row=el('draftRow');
    const beamColours=el('beamColours'),useLayout=el('useBeamLayout');
    for(const option of beamColours.options)layout.add(option.cloneNode(true));
    const oppositeFade={travel:'reverse',reverse:'travel',converge:'outward',outward:'converge'};
    const flipDraft=el('flipDraftFade');
    flipDraft.onclick=()=>{
      const next=oppositeFade[layout.value];
      if(!next)return;
      layout.value=next;
      previewDraft();
    };
    let boosted=false,boostNames=[];
    function updateLayoutButton(){
      const matches=!boosted&&beamColours.value===layout.value;
      useLayout.disabled=matches;
      useLayout.textContent=boosted?'End boost and use layout on virtual beams':matches?'Layout active on virtual beams':'Use layout on virtual beams';
    }
    beamColours.addEventListener('change',updateLayoutButton);
    useLayout.onclick=()=>{
      setBoost(false);
      beamColours.value=layout.value;
      updateLayoutButton();
      markBeamLook();
    };
    const draftSize=el('draftSize');
    for(let i=1;i<=25;i++)draftSize.add(new Option(String(i),String(i)));
    const mappedSize=new Option('Mapped row · scan first','mapped');
    mappedSize.disabled=true;
    draftSize.add(mappedSize,0);
    let draftPoints=null,originalSize='';
    const restoreSize=el('restoreDraftSize');
    function endSizeComparison(){
      originalSize='';
      restoreSize.hidden=true;
    }
    function syncDraftRow(points){
      if(points===draftPoints)return;
      if(originalSize==='mapped')endSizeComparison();
      draftPoints=points;
      mappedSize.disabled=!points.length;
      mappedSize.textContent=points.length?'Mapped row · '+points.length:'Mapped row · scan first';
      if(draftSize.value==='mapped'){
        if(!points.length)draftSize.value='7';
        previewDraft();
      }
    }
    draftSize.value='7';
    draftSize.onchange=()=>{endSizeComparison();previewDraft()};
    restoreSize.onclick=()=>{
      if(!originalSize)return;
      draftSize.value=originalSize;
      endSizeComparison();
      previewDraft();
      draftSize.focus({preventScroll:true});
    };
    const expandDraft=el('expandDraft'),draftLimit=el('draftLimit');
    expandDraft.onclick=()=>{
      originalSize ||= draftSize.value;
      restoreSize.textContent=originalSize==='mapped'?'Return to mapped draft row':
        'Return to '+originalSize+' sample light'+(originalSize==='1'?'':'s');
      draftSize.value=expandDraft.value;
      previewDraft();
      draftSize.focus({preventScroll:true});
    };
    const draftValues=el('draftValues');
    draftValues.ontoggle=previewDraft;
    layout.onchange=previewDraft;
    const stopButtons=picks.map((_,i)=>{
      const button=document.createElement('button');
      button.dataset.tip='Jump to this exact colour in the draft without changing playback.';
      button.onclick=()=>{slide.value=100*i;previewDraft()};
      el('draftStops').append(button);
      return button;
    });
    const fadeButtons=Array.from({length:3},(_,i)=>{
      const button=document.createElement('button');
      button.value=100*i+50;
      button.dataset.tip='Preview halfway through this fade. Playback stays unchanged.';
      button.append(document.createElement('i'),document.createElement('span'));
      button.onclick=()=>{slide.value=button.value;previewDraft()};
      el('draftFades').append(button);
      return button;
    });
    const draftPace=el('draftPace');
    const previewPaces=Array.from(el('palettePace').children);
    for(const button of previewPaces){
      const {hold,fade}=button.dataset;
      draftPace.add(new Option(button.textContent+' · '+hold+'s hold / '+fade+'s fade',button.textContent));
    }
    const reviewPace=el('reviewPace');
    reviewPace.onclick=()=>{
      const target=previewPaces[draftPace.selectedIndex-1];
      if(!target||locked)return;
      target.closest('details').open=true;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'center'});
    };
    draftPace.onchange=draftClock;
    function draftClock(){
      const pace=previewPaces[draftPace.selectedIndex-1]?.dataset;
      const note=el('draftPaceNote');
      note.hidden=!pace;
      const liveFade=Number(el('duration').value),livePause=Number(el('dwell').value);
      const at=Number(slide.value),fade=Number(pace?.fade??liveFade),pause=Number(pace?.hold??livePause);
      reviewPace.hidden=!pace||locked||(fade===liveFade&&pause===livePause);
      if(!reviewPace.hidden)reviewPace.textContent='Review '+draftPace.value+' in Fine tune';
      const once=el('paletteEnd').value==='once';
      // Each fade starts after a hold. At an exact stop show arrival time.
      const seconds=Math.round(at*fade/100)+Math.ceil(at/100)*pause;
      const total=Number(slide.max)/100*(pause+fade);
      const stamp=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
      if(pace){
        const liveTotal=Number(slide.max)/100*(livePause+liveFade);
        const delta=total-liveTotal;
        const difference=delta===0?(liveFade===fade?'Same timing':'Same duration, different hold and fade'):
          stamp(Math.abs(delta))+(delta>0?' longer':' shorter');
        const summary='At live pace · '+stamp(liveTotal)+' total. Preview · '+difference+'. Apply palette keeps the live pace.';
        if(note.textContent!==summary)note.textContent=summary;
      }
      const text='Draft · '+stamp(seconds)+' of '+stamp(total)+(once?' to final colour':' loop');
      const clock=el('draftClock');
      if(clock.textContent!==text)clock.textContent=text;
      const track=el('draftTimeline');
      const tones=picks.map(p=>p.value).filter(Boolean);
      const key=[...tones,fade,pause,once].join('/');
      if(track.dataset.plan!==key){
        track.dataset.plan=key;
        track.replaceChildren();
        for(let i=0;i<tones.length-Number(once);i++){
          const segment=(duration,background)=>{
            const bar=document.createElement('i');
            bar.style.flex=String(duration);
            bar.style.background=background;
            track.append(bar);
          };
          if(pause)segment(pause,Mood.colours[tones[i]]);
          segment(fade,fadeGradient([tones[i],tones[(i+1)%tones.length]],1));
        }
      }
      const elapsed=at*fade/100+Math.ceil(at/100)*pause;
      track.style.setProperty('--elapsed',elapsed/total*100+'%');
    }
    function previewDraft(){
      updateLayoutButton();
      const tones=picks.map(p=>p.value).filter(Boolean);
      const once=el('paletteEnd').value==='once';
      const last=once?tones.length-1:tones.length;
      slide.max=100*last;
      draftClock();
      stopButtons.forEach((button,i)=>{
        button.hidden=i>=tones.length;
        if(button.hidden){button.removeAttribute("aria-pressed");return}
        if(button.textContent!==tones[i]){
          button.textContent=tones[i];
          button.style.borderTopColor=Mood.colours[tones[i]];
          button.setAttribute('aria-label','Preview stop '+(i+1)+' · '+tones[i]);
        }
        button.setAttribute('aria-pressed',String(Number(slide.value)%(100*tones.length)===100*i));
      });
      fadeButtons.forEach((button,i)=>{
        button.hidden=i>=last;
        const percent=Number(slide.value)-100*i;
        if(!button.hidden&&percent>0&&percent<100){
          button.setAttribute('aria-current','step');
          button.style.setProperty('--fade-position',percent+'%');
        }else{
          button.removeAttribute('aria-current');
          button.style.removeProperty('--fade-position');
        }
        if(button.hidden){button.removeAttribute('aria-pressed');return}
        const from=tones[i],to=tones[(i+1)%tones.length];
        const route=from+' → '+to;
        if(button.lastElementChild.textContent!==route){
          button.lastElementChild.textContent=route;
          button.firstElementChild.style.backgroundImage=fadeGradient([from,to],1);
          button.setAttribute('aria-label','Preview '+route+' at 50%');
        }
        button.setAttribute('aria-pressed',String(slide.value===button.value));
      });
      const position=Number(slide.value)/100;
      const compare=el('compareFade'),fraction=Number(slide.value)%100;
      compare.hidden=last<2||fraction===0;
      if(!compare.hidden){
        const next=(Math.floor(position)+1)%last;
        compare.textContent='Compare '+tones[next]+' → '+tones[(next+1)%tones.length]+' at '+fraction+'%';
        compare.onclick=()=>{
          slide.value=next*100+fraction;
          previewDraft();
        };
      }
      const direct=el('directFade');
      direct.hidden=tones.length!==3||new Set(tones).size!==3;
      if(!direct.hidden){
        direct.textContent='Skip '+tones[1]+' · '+tones[0]+' → '+tones[2];
        direct.onclick=()=>{
          // Compress the outbound legs and preserve the loop's return leg.
          const at=Number(slide.value);
          editDraft([tones[0],tones[2]],at<=200?Math.round(at/2):at-100);
          slide.focus({preventScroll:true});
        };
      }
      const keep=el('keepFade');
      keep.hidden=tones.length!==3;
      if(!keep.hidden){
        const index=Math.min(Math.floor(position),last-1);
        const pair=[tones[index],tones[(index+1)%tones.length]];
        keep.textContent='Keep Duo · '+pair.join(' → ');
        keep.onclick=()=>{
          editDraft(pair,Number(slide.value)-100*index);
          slide.focus({preventScroll:true});
        };
      }
      const rgb=blend(tones.map(name=>Mood.rgb(name)),position).map(Math.round);
      const step=leg(tones,position,1);
      const label=position===last?(once?tones.at(-1)+' · hold':tones[0]+' · return'):
        step.from+' → '+step.to+' · '+(Number(slide.value)%100)+'%';
      const base='rgb('+rgb.join(',')+')';
      el('draftSample').style.backgroundColor=base;
      el('draftSample').hidden=layout.value!=='together';
      row.hidden=!el('draftSample').hidden;
      el('draftSizeRow').hidden=row.hidden;
      restoreSize.hidden=row.hidden||!originalSize;
      const mapped=!row.hidden&&draftSize.value==='mapped'&&draftPoints?.length;
      const nextDirection=oppositeFade[layout.value];
      const size=mapped||Number(draftSize.value);
      // The centre and edges coincide on a pair, so radial reversal has no effect.
      const radial=['outward','converge'].includes(layout.value);
      const minimum=radial?3:nextDirection?2:layout.value==='mirror'?2*tones.length-1:
        layout.value==='alternate'?tones.length:1;
      flipDraft.hidden=!nextDirection||size<minimum;
      expandDraft.hidden=draftLimit.hidden=row.hidden||size>=minimum;
      if(!draftLimit.hidden){
        const hint=radial?'A centre and two edges need three lights.':
          nextDirection?'A travelling fade needs two lights.':
          'Showing every palette stop at once needs '+minimum+' lights in this layout.';
        if(draftLimit.textContent!==hint)draftLimit.textContent=hint;
        expandDraft.value=String(minimum);
        expandDraft.textContent='Try '+minimum+' sample lights';
      }
      if(!flipDraft.hidden)flipDraft.textContent='Compare fade · '+layout.querySelector('[value="'+nextDirection+'"]').textContent.replace(/^Fade · /,'');
      const order=el('draftAddresses');
      order.hidden=!mapped;
      const addresses=mapped?beamRow(draftPoints).map(h=>h.start):[];
      order.textContent=mapped?'Left to right · '+addresses.join(' → '):'';
      draftValues.hidden=!mapped;
      const swatches=el('draftSwatches');
      if(!mapped||!draftValues.open)swatches.replaceChildren();
      if(!row.hidden){
        if(row.childElementCount!==size)row.replaceChildren(...Array.from({length:size},()=>document.createElement('i')));
        const colours=tones.map(name=>Mood.rgb(name).map(v=>v/255));
        Array.from(row.children).forEach((dot,i)=>{
          const colour=beamColour(layout.value,i,row.children.length,colours,position,base);
          dot.style.backgroundColor=colour;
          if(mapped&&draftValues.open){
            let line=swatches.children[i];
            if(!line){
              line=document.createElement('div');
              line.append(document.createElement('i'),document.createElement('span'));
              swatches.append(line);
            }
            line.firstChild.style.backgroundColor=colour;
            const hex=colour.match(/\d+/g).map(v=>Number(v).toString(16).padStart(2,'0')).join('').toUpperCase();
            line.lastChild.textContent='DMX '+addresses[i]+' · #'+hex;
          }
        });
      }
      while(swatches.childElementCount>addresses.length)swatches.lastChild.remove();
      el('draftLeg').textContent=label;
      slide.setAttribute('aria-valuetext',label);
    }
    slide.oninput=previewDraft;
    slide.onkeydown=event=>{
      if(!event.shiftKey||event.altKey||event.ctrlKey||event.metaKey||
        !['ArrowLeft','ArrowRight'].includes(event.key))return;
      event.preventDefault();
      const max=Number(slide.max),next=Number(slide.value)+(event.key==='ArrowRight'?100:-100);
      if(el('paletteEnd').value==='once'){
        if(next<0||next>max)return;
        slide.value=next;
      }else slide.value=(next+max)%max;
      previewDraft();
    };
    const middleAccent=el('middleAccent');
    middleAccent.onchange=()=>suggestAccents(picks.map(p=>p.value).filter(Boolean));
    function suggestAccents(tones){
      const choices=el('accentChoices');
      choices.replaceChildren();
      // A repeated Trio has one replaceable stop. Keep both distinct
      // colours in place even if the previous draft used another layout.
      const repair=tones.length===3&&new Set(tones).size===2;
      const middle=repair?tones[0]===tones[1]:middleAccent.checked;
      middleAccent.closest('label').hidden=repair;
      const pair=middle?[tones[0],tones.at(-1)]:tones.slice(0,2);
      const current=tones.length===3?tones[middle?1:2]:null;
      const heading=repair?'Replace the repeat and keep the Trio':middle?(current?'Swap the middle colour':'Insert a middle colour'):
        current?'Swap the third colour':'Complete a Trio palette';
      el('accentHeading').textContent=heading;
      choices.setAttribute('aria-label',heading);
      if(new Set(pair).size===2){
        const accents=new Set();
        for(const trio of groups.Trio){
          const names=trio.split(' ');
          if(pair.every(name=>names.includes(name)))accents.add(names.find(name=>!pair.includes(name)));
        }
        accents.delete(current);
        for(const accent of accents){
          const button=document.createElement('button');
          button.textContent=(current?'Try ':'+ ')+accent;
          const trio=middle?[pair[0],accent,pair[1]]:[...pair,accent],chips=document.createElement('span');
          chips.className='historyChips';
          chips.setAttribute('aria-hidden','true');
          button.prepend(chips);
          paintChips(button,trio);
          button.setAttribute('aria-description',trio.join(' → '));
          button.dataset.tip=current?'Replace '+current+' with '+accent+' at the same preview position. Playback stays unchanged.':
            middle?'Insert '+accent+' between '+pair.join(' and ')+'. Playback stays unchanged.':
            'Add '+accent+' to the draft. Keep the first two colours in order and leave playback unchanged.';
          button.onclick=()=>{
            const at=Number(slide.value);
            const expanded=at<=100?2*at:at+100;
            editDraft(trio,current?at:middle?expanded:200);
            picks[middle?1:2].focus({preventScroll:true});
          };
          choices.append(button);
        }
      }
      el('draftAccents').hidden=!choices.childElementCount;
    }
    function draft(){

      const tones=picks.map(p=>p.value).filter(Boolean);
      const distinct=[...new Set(tones)];
      const repeat=distinct.length!==tones.length;
      const conflict=el('mixConflict');
      const labels=['First','Next','Third'];
      const duplicates=[];
      picks.forEach((pick,i)=>{
        const invalid=!!pick.value&&tones.indexOf(pick.value)<i;
        if(invalid){
          duplicates.push(i);
          pick.setAttribute('aria-invalid','true');
          pick.setAttribute('aria-errormessage','mixConflict');
        }else{
          pick.removeAttribute('aria-invalid');
          pick.removeAttribute('aria-errormessage');
        }
      });
      conflict.hidden=!repeat;
      const repeated=tones[duplicates[0]];
      conflict.textContent=repeat?'Change '+duplicates.map(i=>labels[i]).join(' and ')+'. '+
        repeated+' already appears in '+labels[tones.indexOf(repeated)]+'.':'';
      suggestAccents(tones);
      const repair=el('repairDraft');
      repair.hidden=!repeat||distinct.length!==2;
      if(!repair.hidden){
        repair.textContent='Remove repeat · '+distinct.join(' → ');
        repair.onclick=()=>{
          editDraft(distinct,0);
          picks[2].focus({preventScroll:true});
        };
      }
      for(const p of picks)p.style.borderTopColor=Mood.colours[p.value]||'';
      el('reversePalette').hidden=tones.length!==3;
      el('draftPreview').hidden=repeat;
      if(!repeat)previewDraft();
      el('applyMix').disabled=locked||repeat;
      el('applyMix').textContent='Apply '+tones.join(' → ');
      const saved=stars.includes(tones.join(' '));
      el('saveDraft').disabled=repeat||saved;
      el('saveDraft').textContent=saved?(temporary?'★ Saved this session':'★ In Saved'):'☆ Save without applying';
      el('mixHint').textContent=repeat?'':
        locked?'Colour locked. You can still save a draft.':'Leave Third empty for a duo.';
    }
    el('saveDraft').onclick=()=>{
      const tones=picks.map(p=>p.value).filter(Boolean);
      if(new Set(tones).size===tones.length)updateStars(tones.join(' '));
    };
    picks.forEach((p,i)=>{
      for(const name of groups.Single)p.add(new Option(name,name));
      p.value=['Red','Blue',''][i];
      p.onchange=()=>editDraft(picks.map(pick=>pick.value).filter(Boolean));
    });
    const undoDraft=el('undoDraft'),redoDraft=el('redoDraft');
    const past=[],future=[];
    let draftTones=picks.map(p=>p.value).filter(Boolean);
    const snapshotDraft=()=>({tones:draftTones,position:slide.value});
    function restoreDraft({tones,position}){
      draftTones=tones;
      for(const [button,history] of [[undoDraft,past],[redoDraft,future]]){
        const tones=history.at(-1)?.tones||[];
        button.disabled=!tones.length;
        paintChips(button,tones);
        if(tones.length)button.setAttribute('aria-label',button.textContent+' · '+tones.join(' → '));
        else button.removeAttribute('aria-label');
      }
      picks.forEach((pick,i)=>{pick.value=tones[i]||''});
      draft();
      // Restore the scrubber after the new stop count sets its range.
      slide.value=position;
      if(!el('draftPreview').hidden)previewDraft();
    }
    function editDraft(tones,position=slide.value){
      const before=snapshotDraft();
      if(tones.join(' ')===draftTones.join(' ')&&String(position)===before.position)return;
      past.push(before);
      if(past.length>32)past.shift();
      future.length=0;
      restoreDraft({tones,position});
    }
    undoDraft.onclick=()=>{
      if(!past.length)return;
      future.push(snapshotDraft());
      restoreDraft(past.pop());
    };
    redoDraft.onclick=()=>{
      if(!future.length)return;
      past.push(snapshotDraft());
      restoreDraft(future.pop());
    };
    function copyToBuilder(value){
      const tones=value.split(' ');
      // Keep the chosen accent for a solid unless it duplicates the base.
      if(tones.length===1)tones.push(picks[1].value!==tones[0]?picks[1].value:
        groups.Single.find(name=>name!==tones[0]));
      editDraft(tones,0);
    }
    el('copyPalette').onclick=()=>copyToBuilder(selected());
    el('copyPrevious').onclick=()=>{
      if(previousPalette)copyToBuilder(previousPalette.value);
    };
    el('extendDuo').onclick=()=>{
      copyToBuilder(selected());
      el('mix').open=true;
      const target=el('accentChoices').firstElementChild||picks[2];
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'center'});
    };
    el('copyStar').onclick=()=>{
      if(!choice.value)return;
      copyToBuilder(choice.value);
      el('mix').open=true;
      picks[0].focus();
    };
    el('rotatePalette').onclick=()=>{
      const tones=picks.map(p=>p.value).filter(Boolean);
      // A loop retains every transition. Keep the inspected fade in view.
      // At the start, show the newly chosen first colour instead.
      const position=Number(slide.value),cycle=tones.length*100;
      const next=position&&el('paletteEnd').value==='loop'?
        ((position+cycle-100)%cycle||cycle):position;
      editDraft([...tones.slice(1),tones[0]],next);
    };
    el('reversePalette').onclick=()=>{
      // Mirror A→B→C within the first two fades and C→A within the return.
      const position=Number(slide.value);
      editDraft(picks.map(p=>p.value).reverse(),(position>200?500:200)-position);
    };
    el('applyMix').onclick=()=>applyPalette(picks.map(p=>p.value).filter(Boolean).join(' '));
    const size=el('savedSize'),toneFilter=el('savedTone');
    for(const name of groups.Single)toneFilter.add(new Option(name,name));
    const startTone=el('startTone'),endTone=el('endTone');
    startTone.onchange=()=>{endTone.checked=false;bank(visibleBank)};
    endTone.onchange=()=>{startTone.checked=false;bank(visibleBank)};
    const alsoTone=el('alsoTone');
    alsoTone.onchange=()=>bank(visibleBank);
    const swapStops=el('swapStops'),routeStops=el('routeStops');
    routeStops.onchange=()=>bank(visibleBank);
    swapStops.onchange=size.onchange=toneFilter.onchange=()=>bank(visibleBank);
    const sizeLabels=Array.from(size.options,option=>option.textContent);
    const isBlendBank=name=>name==='Duo'||name==='Trio';
    el('bridgeDuo').onclick=()=>{
      const tones=selected().split(' '),from=tones[0],to=tones.at(-1);
      toneFilter.value=from;
      startTone.checked=true;
      endTone.checked=false;
      bank('Trio',to);
      routeStops.focus({preventScroll:true});
    };
    el('matchSingle').onclick=()=>{
      if(visibleBank==='Single')bank('Duo');
      toneFilter.value=selected().split(' ').at(-1);
      endTone.checked=false;
      startTone.checked=true;
      bank(visibleBank);
      toneFilter.focus({preventScroll:true});
    };
    const findSavedTone=el('findSavedTone');
    findSavedTone.onclick=()=>{
      size.value='';
      startTone.checked=endTone.checked=false;
      bank(visibleBank);
      toneFilter.focus({preventScroll:true});
    };
    el('clearFilters').onclick=()=>{
      size.value=toneFilter.value='';
      bank(visibleBank);
      (size.hidden?toneFilter:size).focus({preventScroll:true});
    };
    function fadeGradient(names,legs){
      const stops=names.map(name=>Mood.rgb(name));
      const samples=Array.from({length:legs*8+1},(_,i)=>
        'rgb('+blend(stops,i/8).map(Math.round).join(',')+')');
      return 'linear-gradient(to right, '+samples.join(',')+')';
    }
    function renderFadeStrip(strip){
      const names=strip.parentElement.value.split(' ');
      strip.style.backgroundImage=fadeGradient(names,names.length-(el('paletteEnd').value==='once'?1:0));
    }
    function saveCard(button,keyboard){
      const grid=button.parentElement;
      if(collecting){
        if(stars.includes(button.value))return;
        updateStars(button.value);
        undoCollect.value=button.value;
        undoCollect.textContent='Undo save · '+button.value.split(' ').join(' → ');
        undoCollect.hidden=false;
      }else updateStars(button.value,stars.includes(button.value));
      if(!keyboard||!collecting)return;
      // Saving disables this card. Keep the keyboard in the grid without moving touch users.
      const cards=Array.from(grid.children),start=cards.indexOf(button)+1;
      const next=cards.slice(start).concat(cards.slice(0,start)).find(card=>!card.disabled);
      (next||collectLooks).focus();
    }
    function bank(name,destinationTone){
      const blends=isBlendBank(name);
      if(name!==visibleBank&&!(blends&&isBlendBank(visibleBank)))size.value=toneFilter.value='';
      visibleBank=name;
      const savedBank=name==='Saved'&&stars.length>0;
      el('savedFilters').hidden=!savedBank&&!blends;
      size.hidden=!savedBank;
      if(!savedBank&&!blends)size.value=toneFilter.value='';
      el('clearFilters').hidden=!size.value&&!toneFilter.value;
      const firstOnly=savedBank&&toneFilter.value&&startTone.checked;
      const lastOnly=savedBank&&toneFilter.value&&endTone.checked;
      const anchor=name==='Trio'?toneFilter.value:'';
      el('alsoToneRow').hidden=!anchor;
      if(alsoTone.dataset.anchor!==anchor){
        alsoTone.dataset.anchor=anchor;
        alsoTone.replaceChildren(new Option('Any other colour',''));
        if(anchor)for(const tone of groups.Single){
          if(tone===anchor)continue;
          const matches=groups.Trio.filter(value=>{
            const tones=value.split(' ');
            return tones.includes(anchor)&&tones.includes(tone);
          });
          if(!matches.length)continue;
          const accents=new Set(matches.map(value=>value.split(' ').find(c=>c!==tone&&c!==anchor)));
          alsoTone.add(new Option(tone+' ('+matches.length+') · '+[...accents].join(' / '),tone));
        }
      }
      if(destinationTone){
        alsoTone.value=destinationTone;
        routeStops.checked=true;
      }
      const counts=[0,0,0,0],toneCounts=new Map();
      const visible=groups[name].filter(value=>{
        const tones=value.split(' ');
        const fitsSize=!size.value||tones.length===Number(size.value);
        // Saved stops have fixed positions. Curated blends can rotate any stop.
        const eligible=lastOnly?[tones.at(-1)]:firstOnly?[tones[0]]:tones;
        if(fitsSize)for(const tone of new Set(['',...eligible]))
          toneCounts.set(tone,(toneCounts.get(tone)||0)+1);
        if(toneFilter.value&&!eligible.includes(toneFilter.value))return false;
        counts[0]++;
        counts[tones.length]++;
        return fitsSize&&(!anchor||!alsoTone.value||tones.includes(alsoTone.value));
      });
      if(savedBank||blends)for(const option of toneFilter.options){
        const label=option.value||'Any colour';
        option.textContent=label+' ('+(toneCounts.get(option.value)||0)+')';
      }
      // Show the result of switching sizes without losing the colour filter.
      if(savedBank)for(const [i,label] of sizeLabels.entries()){
        const option=size.options[i];
        option.textContent=label+' ('+counts[Number(option.value)]+')';
      }
      const canStart=toneFilter.value&&(savedBank||blends&&visible.length);
      el('startToneRow').hidden=!canStart;
      if(!canStart)startTone.checked=endTone.checked=false;
      const paired=anchor&&alsoTone.value&&(startTone.checked||endTone.checked);
      el('routeRow').hidden=!paired;
      if(!paired)routeStops.checked=false;
      const from=startTone.checked?anchor:alsoTone.value,to=startTone.checked?alsoTone.value:anchor;
      if(paired)el('routeLabel').textContent='Compare fades from '+from+' to '+to;
      if(routeStops.checked){
        swapStops.checked=false;
        const routes=new Set(visible.map(value=>{
          const via=value.split(' ').find(t=>t!==from&&t!==to);
          return [from,via,to].join(' ');
        }));
        visible.splice(0,visible.length,...routes);
      }
      const canSwap=name==='Trio'&&!routeStops.checked&&(startTone.checked||endTone.checked);
      el('swapStopsRow').hidden=!canSwap;
      if(!canSwap)swapStops.checked=false;
      el('endToneRow').hidden=!canStart;
      el('endToneRow').dataset.tip=savedBank?'Filter by the final colour without reordering saved palettes.':
        'Rotate the choices to finish on this colour. Select Hold last colour in Fine tune to stay there.';
      el('endToneLabel').textContent=(savedBank?'Only favourites ending with ':'End with ')+toneFilter.value;
      el('startToneLabel').textContent=(savedBank?'Only favourites starting with ':'Start with ')+toneFilter.value;
      const missingTone=savedBank&&!visible.length&&toneFilter.value;
      const alternatives=missingTone?stars.filter(value=>value.split(' ').includes(missingTone)).length:0;
      findSavedTone.hidden=!alternatives;
      if(alternatives)findSavedTone.textContent='Show all with '+missingTone+' ('+alternatives+')';
      const emptyMessage=alternatives?'No matches with these filters.':
        missingTone?'No saved palettes contain '+missingTone+'.':'No matches. Try All sizes.';
      el('filterCount').textContent=savedBank?
        (visible.length?visible.length+' of '+stars.length+' saved':emptyMessage):
        !toneFilter.value?'':visible.length?visible.length+' of '+groups[name].length+' palettes':'No matches. Try Any colour.';
      el('paletteFiles').hidden=name!=='Saved';
      el('exportStars').disabled=!stars.length;
      exportMatches.hidden=!savedBank||visible.length===stars.length;
      exportMatches.disabled=!visible.length;
      exportMatches.textContent='Export matches ('+visible.length+')';
      exportMatches.onclick=savedBank?()=>exportBank(visible,'selecta-selection.json'):null;
      el('manageStars').hidden=!savedBank;
      if(el('manageStars').hidden)el('manageStars').open=false;
      else refreshChoice();
      el('noStars').hidden=name!=='Saved'||stars.length>0;
      for(const b of el('banks').children)b.setAttribute('aria-pressed',String(b.textContent===name));
      el('looks').replaceChildren();
      for(const original of visible){
        const b=document.createElement('button'),strip=document.createElement('i');
        const tones=original.split(' ');
        const first=blends&&(startTone.checked||endTone.checked)?
          tones.indexOf(toneFilter.value)+(endTone.checked?1:0):0;
        const names=tones.slice(first).concat(tones.slice(0,first));
        if(canSwap&&swapStops.checked){
          const i=startTone.checked?1:0;
          [names[i],names[i+1]]=[names[i+1],names[i]];
        }
        const value=names.join(' ');
        b.value=value;
        for(const tone of names){
          const chip=document.createElement('span');
          chip.style.background=Mood.colours[tone];strip.append(chip);
        }
        strip.setAttribute('aria-hidden','true');
        b.append(strip);
        if(names.length>1){
          const fade=document.createElement('span');
          fade.className='fadeStrip';
          fade.setAttribute('aria-hidden','true');
          b.append(fade);
          renderFadeStrip(fade);
        }
        b.append(names.join(' · '));
        b.dataset.tip=names.length===1?'Hold a single colour.':'The thin strip previews each fade, including the return when looping. Set timing in Fine tune.';
        if(name!=='Saved'){
          b.setAttribute('aria-keyshortcuts','F');
          b.dataset.tip+=' Press F on this card to toggle its favourite star without playing it.';
          b.onkeydown=event=>{
            if(event.key!=='f'||event.repeat||event.isComposing||event.defaultPrevented||
              event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
            event.preventDefault();
            saveCard(b,true);
          };
        }
        b.onclick=event=>{
          if(collecting&&locked)saveCard(b,event.detail===0);
          else applyPalette(value);
        };
        el('looks').append(b);
      }
      mark();
    }
    for(const name of Object.keys(groups)){
      const b=document.createElement('button');b.textContent=name;
      b.onclick=()=>bank(name);el('banks').append(b);
    }
    bank('Single');
    const canvas=el('beamView'),ctx=canvas.getContext('2d');
    let chaseMs=null,beam='Fan',previewColour=Mood.colours.Blue;
    const boost=el('beamBoost');
    const saveBoost=el('saveBoost');
    function updateBoostSave(){
      saveBoost.hidden=!boosted;
      saveBoost.disabled=stars.includes(boostNames.join(' '));
      saveBoost.textContent=saveBoost.disabled?(temporary?'★ Saved this session':'★ In Saved'):'☆ Save trio colours';
    }
    saveBoost.onclick=()=>{
      if(boosted)updateStars(boostNames.join(' '));
    };
    function setBoost(active){
      boosted=active;
      updateLayoutButton();
      markBeamLook();
      updateBoostSave();
      boost.setAttribute('aria-pressed',String(active));
      boost.textContent=active?'End boost · '+boostNames.join(' / '):'Trio boost';
    }
    boost.onclick=()=>setBoost(!boosted);
    beamColours.addEventListener('change',()=>setBoost(false));
    const beamLooks=[],swapBeam=el('swapBeam');
    const restoreBeam=el('restoreBeam');
    let previousBeam,lastQuickLook,pinnedBeam;
    const pinBeam=el('pinBeam'),recallBeam=el('recallBeam'),clearBeamPin=el('clearBeamPin');
    const beamPinKey='selecta.live.beamPin.v1';
    const undoBeamPin=el('undoBeamPin');
    let priorPin;
    function rememberBeam(look,undo=false){
      priorPin=undo?null:pinnedBeam;
      undoBeamPin.hidden=!priorPin;
      if(priorPin)undoBeamPin.textContent=(look?'Undo replacement':'Undo unpin')+' · '+priorPin.shape;
      pinnedBeam=look;
      const warning=el('beamPinWarning');
      try{
        if(look)localStorage.setItem(beamPinKey,JSON.stringify(look));
        else localStorage.removeItem(beamPinKey);
        warning.hidden=true;
      }catch{
        warning.textContent='Storage unavailable. Pin changes last until reload.';
        warning.hidden=false;
      }
      markBeamLook();
    }
    pinBeam.onclick=()=>{
      if(!boosted)rememberBeam({shape:beam,width:el('beamZoom').value,colours:beamColours.value});
    };
    clearBeamPin.onclick=()=>{
      rememberBeam(null);
      undoBeamPin.focus({preventScroll:true});
    };
    undoBeamPin.onclick=()=>{
      if(!priorPin)return;
      rememberBeam(priorPin,true);
      clearBeamPin.focus({preventScroll:true});
    };
    recallBeam.onclick=event=>{
      if(!pinnedBeam)return;
      auditionBeam(pinnedBeam);
      // Recall hides itself. Keep keyboard users next to the comparison.
      if(event.detail===0)(swapBeam.hidden?el('beamBoost'):swapBeam).focus({preventScroll:true});
    };
    restoreBeam.onclick=()=>{if(lastQuickLook)auditionBeam(lastQuickLook)};
    const sameBeam=look=>look.shape===beam&&look.width===el('beamZoom').value&&look.colours===beamColours.value;
    function auditionBeam(look){
      if(!sameBeam(look))previousBeam={shape:beam,width:el('beamZoom').value,colours:beamColours.value};
      setBoost(false);
      el('beamZoom').value=look.width;
      beamColours.value=look.colours;
      selectBeam(look.shape);
      updateLayoutButton();
    }
    swapBeam.onclick=()=>{if(previousBeam)auditionBeam(previousBeam)};
    const flipBeamFade=el('flipBeamFade');
    flipBeamFade.onclick=()=>{
      const next=oppositeFade[beamColours.value];
      if(boosted||!next)return;
      beamColours.value=next;
      beamColours.dispatchEvent(new Event('change',{bubbles:true}));
    };
    function beamSummary(){
      const next=oppositeFade[beamColours.value];
      flipBeamFade.hidden=boosted||!next;
      if(next)flipBeamFade.textContent='Flip fade · '+beamColours.querySelector('[value="'+next+'"]').textContent.replace(/^Fade · /,'');
      const colours=boosted?'Trio boost':beamColours.selectedOptions[0].textContent;
      el('beamSummary').textContent=[colours,el('beamZoom').selectedOptions[0].textContent,
        el('beamRate').selectedOptions[0].textContent].join(' / ');
    }
    function markBeamLook(){
      beamSummary();
      const active=boosted?null:beamLooks.find(sameBeam);
      for(const look of beamLooks)look.button.setAttribute('aria-pressed',String(look===active));
      const label=boosted?beam+' · Trio boost':active?active.button.textContent+' · '+beam:beam;
      el('activeBeam').textContent=label+' · '+el('beamSource').selectedOptions[0].textContent;

      const pinned=pinnedBeam&&!boosted&&sameBeam(pinnedBeam);
      pinBeam.disabled=!!(boosted||pinned);
      pinBeam.textContent=pinned?'Beam look pinned':pinnedBeam?'Replace beam pin':'Pin beam look';
      clearBeamPin.hidden=!pinnedBeam;
      recallBeam.hidden=!pinnedBeam||!!pinned;
      if(!recallBeam.hidden){
        const {shape,width,colours}=pinnedBeam;
        recallBeam.textContent='Recall · '+[shape,
          el('beamZoom').querySelector('[value="'+width+'"]').textContent.split(' · ')[0],
          beamColours.querySelector('[value="'+colours+'"]').textContent].join(' / ');
      }
      restoreBeam.hidden=boosted||!lastQuickLook||sameBeam(lastQuickLook);
      if(!restoreBeam.hidden)restoreBeam.textContent='Restore look · '+lastQuickLook.button.textContent;
      swapBeam.hidden=!previousBeam||sameBeam(previousBeam);
      if(!swapBeam.hidden){
        const preset=beamLooks.find(({shape,width,colours})=>shape===previousBeam.shape&&
          width===previousBeam.width&&colours===previousBeam.colours);
        const {shape,width,colours}=previousBeam;
        const description=preset?preset.button.textContent:[
          shape,el('beamZoom').querySelector('[value="'+width+'"]').textContent.split(' · ')[0],
          beamColours.querySelector('[value="'+colours+'"]').textContent
        ].join(' / ');
        swapBeam.textContent='Swap back · '+description;
      }
    }
    const beamSource=el('beamSource'),showAll=el('showAllBeams');
    let returnFeed='playback';
    const firstDrum=el('firstDrum'),mirrorDrums=el('mirrorDrums');
    const bassPosition=el('bassPosition');
    firstDrum.onchange=paint;
    function updateFeed(){
      el('backToBeams').hidden=el('followChase').hidden=['playback','steady'].includes(beamSource.value);
      el('spectrumOrder').hidden=beamSource.value!=='spectrum';
      el('bandMap').hidden=beamSource.value!=='spectrum';
      el('splitOrder').hidden=beamSource.value!=='split';
      if(beamSource.value!=='steady')returnFeed=beamSource.value;
      const previous=Array.from(beamSource.options).find(option=>option.value===returnFeed);
      showAll.textContent=beamSource.value==='steady'?'Resume · '+previous.textContent:'Show all beams · preview only';
      markBeamLook();
    }
    beamSource.addEventListener('change',()=>{updateFeed();paint()});
    showAll.onclick=()=>{
      beamSource.value=beamSource.value==='steady'?returnFeed:'steady';
      updateFeed();
      paint();
    };
    el('beamZoom').addEventListener('change',markBeamLook);
    beamColours.addEventListener('change',markBeamLook);
    function selectBeam(name){
      beam=name;
      markBeamLook();
      for(const item of el('beamChoices').children)item.setAttribute('aria-pressed',String(item.textContent===name));
      paint();
    }
    // A held Enter generates native button clicks even when shortcuts ignore
    // repeats. Step once per press, including when focus moves after a click.
    document.addEventListener('keydown',event=>{
      if(document.body.dataset.page==='live'&&event.key==='Enter'&&event.repeat&&
        !event.isComposing&&event.target.closest?.('button:not(#dark)'))event.preventDefault();
    });
    // Browsing must never apply a live look. Leave activation to native button keys.
    for(const grid of [el('looks'),el('chaseCards'),el('beamLooks'),el('beamChoices')]){
      // Native focus scrolling can leave a keyboard selection behind the sticky desk.
      grid.addEventListener('focusin',event=>{
        if(!event.target.matches('button:focus-visible'))return;
        const top=document.querySelector('body > header').getBoundingClientRect().bottom+8;
        const rect=event.target.getBoundingClientRect();
        if(rect.top<top)window.scrollBy(0,Math.floor(rect.top-top));
      });
      grid.addEventListener('keydown',event=>{
        if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.isComposing)return;
        const items=Array.from(grid.children),index=items.indexOf(event.target);
        if(index>=0&&event.key.toLowerCase()==='a'){
          event.preventDefault();
          grid.querySelector('button[aria-pressed="true"]:not(:disabled):not([hidden])')?.focus();
          return;
        }
        if(index<0||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
        event.preventDefault();
        const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns,Home:1,End:-1}[event.key];
        let target=event.key==='Home'?0:event.key==='End'?items.length-1:index+step;
        // Prefer the same column, then the nearest selectable card in
        // that row. Skip a whole row only when every card is disabled.
        if(event.key==='ArrowUp'||event.key==='ArrowDown'){
          const column=index%columns;
          for(let start=index-column+step;start>=0&&start<items.length;start+=step){
            let nearest=-1;
            for(let i=0;i<columns&&start+i<items.length;i++){
              if(items[start+i].disabled)continue;
              if(nearest<0||Math.abs(i-column)<Math.abs(nearest-column))nearest=i;
            }
            if(nearest>=0){items[start+nearest].focus();break}
          }
          return;
        }
        while(items[target]?.disabled)target+=step;
        items[target]?.focus();
      });
    }
    const motionTips={
      Fan:'Beams spread outward and hold their aim.',
      Cross:'Beams cross the centre and hold their aim on the opposite side.',
      Sweep:'All beams swing side to side together, staying parallel.',
      Focus:'All beams meet at one point that moves side to side.',
      Wings:'Both sides open and close together, crossing through the centre.',
      Wave:'Each beam follows its neighbour in a wave from left to right.',
      'Reverse wave':'Each beam follows its neighbour from right to left.',
      Scissor:'Neighbouring beams sweep in opposite directions.',
      Surge:'A mirrored wave travels from the centre to the edges.',
      Echo:'A mirrored wave travels from both edges to the centre.'
    };
    for(const name of Object.keys(motionTips)){
      const b=document.createElement('button');b.textContent=name;
      b.setAttribute('aria-pressed',String(name===beam));
      b.dataset.tip=motionTips[name];
      b.setAttribute('aria-description',motionTips[name]);
      b.onclick=()=>selectBeam(name);
      el('beamChoices').append(b);
    }
    // Static silhouettes share the preview geometry and need no animation loop.
    function beamThumbnail(shape,width){
      const tile=document.createElement('canvas');
      tile.width=216;tile.height=88;
      tile.setAttribute('aria-hidden','true');
      const pen=tile.getContext('2d');
      const phase=shape==='Wings'?Math.PI*1.5:Math.PI/2;
      const radius=beamRadius(7,width,phase)*.24;
      pen.globalCompositeOperation='lighter';
      const light=pen.createLinearGradient(0,10,0,88);
      light.addColorStop(0,'#adffe9');
      light.addColorStop(.65,'#42e8bfaa');
      light.addColorStop(1,'#42e8bf18');
      for(let i=0;i<7;i++){
        const offset=i/3-1,x=108+offset*66.24;
        const end=.24*beamTarget(shape,offset,phase,i);
        pen.fillStyle=light;
        pen.beginPath();pen.moveTo(x-1.5,11);pen.lineTo(x+1.5,11);
        pen.lineTo(end+radius,88);pen.lineTo(end-radius,88);pen.fill();
        pen.fillStyle='#dbfff7';pen.fillRect(x-4,5,8,4);
      }
      return tile;
    }
    for(const [title,shape,width,colours,tip] of [
      ['Canopy','Fan','open','mirror','Wide fan with colours mirrored from both edges.'],
      ['Lattice','Cross','tight','alternate','Tight crossed beams with alternating colours.'],
      ['Tide','Wave','breathe','travel','A breathing wave with colour fades travelling left to right.'],
      ['Ebb','Reverse wave','breathe','reverse','A breathing wave with colour fades travelling right to left.'],
      ['Curtain','Sweep','open','reverse','Wide parallel sweep with colour fades travelling right to left.'],
      ['Prism','Focus','tight','converge','Narrow beams meet at a moving point as colours flow inward.'],
      ['Bloom','Wings','breathe','outward','Mirrored wings breathe from narrow to wide as colours spread from the centre.'],
      ['Weave','Scissor','tight','alternate','Narrow beams swing past their neighbours in alternating colours.'],
      ['Outflow','Surge','open','outward','A broad mirrored wave carries colour from the centre to both edges.'],
      ['Vortex','Echo','tight','converge','Tight mirrored waves and colours travel inward from both sides.']
    ]){
      const button=document.createElement('button');
      button.textContent=title;
      button.dataset.tip=tip;
      button.setAttribute('aria-description',tip);
      button.prepend(beamThumbnail(shape,width));
      const look={button,shape,width,colours};
      button.onclick=()=>{
        lastQuickLook=look;
        auditionBeam(look);
      };
      beamLooks.push(look);
      el('beamLooks').append(button);
    }
    // Restore the shortcut only. Starting a preview remains an explicit action.
    try{
      const {shape,width,colours}=JSON.parse(localStorage.getItem(beamPinKey)||'{}');
      if(Object.keys(motionTips).includes(shape)&&
        Array.from(el('beamZoom').options).some(o=>o.value===width)&&
        Array.from(beamColours.options).some(o=>o.value===colours))
        pinnedBeam={shape,width,colours};
    }catch{}
    markBeamLook();
    const beamRate=el('beamRate'),pose=el('beamPose');
    const capturePose=el('capturePose'),restorePose=el('restorePose');
    let capturedPhase=null;
    function describePose(){
      const forward=(Number(pose.value)-Number(capturedPhase)+100)%100;
      const difference=capturedPhase===null?'':forward===0?'At captured position':
        forward===50?'Opposite captured position':
        Math.min(forward,100-forward)+'% of a cycle '+(forward<50?'ahead of':'behind')+' capture';
      restorePose.hidden=capturedPhase===null||forward===0;
      el('poseReadout').textContent=pose.value+'%'+(difference?' · '+difference:'');
    }
    function updatePose(){
      describePose();
      paint();
    }
    pose.oninput=updatePose;
    restorePose.onclick=()=>{
      if(capturedPhase===null)return;
      pose.value=capturedPhase;
      updatePose();
      pose.focus({preventScroll:true});
    };
    let drawnAngle=null,resumeRate=beamRate.value==='-1'?'0':beamRate.value;
    function showMotion(){
      const manual=beamRate.value==='-1';
      el('beamPoseControl').hidden=!manual;
      if(!manual){
        resumeRate=beamRate.value;
        capturedPhase=null;
      }
      describePose();
      capturePose.textContent=manual?'Resume motion':'Capture position';
      capturePose.disabled=!manual;
      drawnAngle=null;
      beamSummary();
    }
    beamRate.onchange=showMotion;
    for(const step of el('poseSteps').children)step.onclick=()=>{
      pose.value=(Number(pose.value)+Number(step.value)+100)%100;
      updatePose();
    };
    capturePose.onclick=()=>{
      if(beamRate.value==='-1'){
        beamRate.value=resumeRate;
      }else{
        if(drawnAngle===null)return;
        resumeRate=beamRate.value;
        pose.value=Math.round((drawnAngle%(2*Math.PI))*50/Math.PI);
        capturedPhase=pose.value;
        restorePose.textContent='Back to captured position · '+capturedPhase+'%';
        beamRate.value='-1';
      }
      showMotion();
      paint();
    };
    const compareWave=el('compareWave'),beamCount=el('beamCount');
    const mirroredSpectrum=()=>['centre','edges'].includes(bassPosition.value);
    const spectrumHeads=()=>mirroredSpectrum()?20:10;
    const drumHeads=()=>mirrorDrums.checked?5:3;
    let previousRow=null;
    // Only resize temporary audio comparisons. Manual and wave rows keep their size.
    bassPosition.onchange=()=>{
      if(previousRow!==null&&['10','20'].includes(beamCount.value))beamCount.value=String(spectrumHeads());
      paint();
    };
    mirrorDrums.onchange=()=>{
      if(previousRow!==null&&['3','5'].includes(beamCount.value))beamCount.value=String(drumHeads());
      paint();
    };
    beamCount.onchange=()=>{previousRow=null;paint()};
    function restorePreviewRow(){
      if(previousRow===null)return;
      beamCount.value=previousRow;
      previousRow=null;
      compareWave.hidden=true;
      compareWave.textContent='';
    }
    compareWave.onclick=()=>{
      if(previousRow===null){
        previousRow=beamCount.value;
        beamCount.value=compareWave.value;
      }else restorePreviewRow();
      paint();
    };
    let lastBandMap='',bandCentres=[],bandMeters=[];
    el('bandMap').ontoggle=()=>{
      if(el('bandMap').open)paint();
      else{
        lastBandMap='';
        bandMeters=[];
        el('bandRows').replaceChildren();
      }
    };
    // This preview has no reference to the DMX transport or detector frames.
    function paint(){
      if(!el('beams').open||document.hidden||document.body.dataset.page!=='live')return;
      const {angle,status}=beamMotion(performance.now(),chaseMs,Number(beamRate.value),
        matchMedia('(prefers-reduced-motion: reduce)').matches,Number(pose.value),
        // A queued beat length takes effect only at the next chase boundary.
        progress?{beats:progress.length}:{seconds:Number(speed.value)});
      drawnAngle=angle;
      if(capturePose.disabled)capturePose.disabled=false;
      ctx.fillStyle='#080b12';ctx.fillRect(0,0,900,210);
      ctx.save();ctx.globalCompositeOperation='lighter';
      const size=Number(beamCount.value);
      const feed=el('beamSource').value;
      const {points,levels,stripLevels}=readPreview(feed==='playback'?size:0);
      const heads=previewRow(points,levels,size);
      if(feed==='spectrum'&&el('bandMap').open){
        const key=bassPosition.value+':'+heads.map(h=>h.start??'v').join(',');
        if(key!==lastBandMap){
          lastBandMap=key;
          bandMeters=[];
          el('bandRows').replaceChildren(...spectrumRoutes(heads,bassPosition.value,bandCentres).map(({rank,text})=>{
            const row=document.createElement('div');
            const meter=document.createElement('progress');
            meter.setAttribute('aria-label',text);
            meter.value=0;
            row.append(text,meter);
            bandMeters.push({rank,meter});
            return row;
          }));
        }
      }
      const routes=el('drumAssignments');
      const first=Number(firstDrum.value);
      const assignments=feed==='split'?drumAssignments(heads,first,mirrorDrums.checked):
        feed==='spectrum'?spectrumAssignments(heads,bassPosition.value):'';
      if(routes.textContent!==assignments){
        routes.textContent=assignments;
        routes.hidden=!assignments;
      }
      // Offer a wider comparison row for small rigs, especially mirrored waves.
      // Mirrored pairs share a palette stop, including the innermost pair.
      const mirrorShort=!boosted&&beamColours.value==='mirror'&&Math.ceil(heads.length/2)<stops.length;
      const alternateShort=!boosted&&beamColours.value==='alternate'&&heads.length<stops.length;
      const missingAccent=boosted&&heads.length<3;
      const needsPair=heads.length===1&&['Fan','Cross','Wings','Scissor'].includes(beam);
      const smallWave=heads.length<=3&&(beam==='Surge'||beam==='Echo'||beam==='Wave'||beam==='Reverse wave');
      const drumSize=drumHeads();
      const shared=feed==='split'&&heads.length<drumSize;
      const mirroredBass=mirroredSpectrum();
      const spectrumSize=spectrumHeads();
      const grouped=feed==='spectrum'&&(mirroredBass?Math.ceil(heads.length/2):heads.length)<10;
      const action=previousRow!==null?'Return to '+(previousRow==='0'?'mapped row':previousRow==='1'?'1 virtual head':previousRow+' virtual heads'):
        grouped?'Separate bands on '+spectrumSize+' virtual heads':
        shared?'Separate drums on '+drumSize+' virtual heads':
        missingAccent?'See all boost colours on 6 virtual heads':
        needsPair?'Compare '+beam+' on 2 virtual heads':smallWave?'See wave on 7 virtual heads':
        mirrorShort?'Compare mirrored colours on 6 virtual heads':
        alternateShort?'Compare alternating colours on 6 virtual heads':'';
      if(compareWave.textContent!==action){
        compareWave.value=grouped?String(spectrumSize):shared?String(drumSize):missingAccent?'6':needsPair?'2':smallWave?'7':'6';
        compareWave.dataset.tip=previousRow!==null?'Restore the original preview row. Playback stays unchanged.':
          grouped?'Preview each of the ten spectrum bands on its own head or mirrored pair. The patch stays unchanged.':
          shared?'Some heads share hits. Preview kick, snare and hi-hat separately without changing the patch.':
          missingAccent?'Your row has fewer than three heads. Preview the full trio twice without changing playback.':
          needsPair?'Show how two heads aim relative to each other. The patch stays unchanged.':
          smallWave?'Compare wave direction on seven virtual heads without changing the patch or playback.':
          'This row cannot show every palette stop at once. Preview the full layout without changing the patch.';
        compareWave.textContent=action;
        compareWave.hidden=!action;
      }
      let amplitudes=stripLevels,needsInput=false;
      const rowLabel=size||!points.length?heads.length+' virtual':heads.length+' mapped';
      let source=stripLevels?'Full row chase':levels?'Following playback':'Preview';
      if(feed==='steady'){
        source='Steady · preview only';
      }else if(feed!=='playback'){
        const sample=clock?.read(),age=performance.now()-received;
        needsInput=!freshPacket(sample,age);
        amplitudes=feed==='spectrum'?spectrumRow(sample,age,heads.length,bassPosition.value):drumRow(sample,age,heads.length,feed,first,mirrorDrums.checked);
        source=!sample?(inputLoss||'Connect audio in Setup'):!freshPacket(sample,age)?'Waiting for audio':
          sample.gain>0?el('beamSource').selectedOptions[0].textContent:'Quiet input';
      }
      if(feed==='spectrum'&&el('bandMap').open){
        // All heads in a band group share the same preview brightness.
        for(const {rank,meter} of bandMeters){
          const value=Math.round(amplitudes[rank]*100)/100;
          if(meter.value!==value)meter.value=value;
        }
      }
      const setup=el('beamAudioSetup');
      if(setup.hidden!==!needsInput)setup.hidden=!needsInput;
      const label=rowLabel+' · '+source+(status?' · '+status:'');
      if(el('beamStatus').textContent!==label)el('beamStatus').textContent=label;
      const radius=beamRadius(heads.length,el('beamZoom').value,angle);
      const distribution=el('beamColours').value;
      for(const [rank,{offset,level,start}] of heads.entries()){
        const x=450+offset*276;
        const end=beamTarget(beam,offset,angle,rank,heads.length);
        const g=ctx.createLinearGradient(0,18,0,210);
        const colour=boosted?Mood.colours[boostNames[rank%3]]:beamColour(distribution,rank,heads.length,stops,phase,previewColour);
        // Preview assigned colours even when the chase has dimmed these heads.
        ctx.save();
        ctx.globalCompositeOperation='source-over';
        ctx.fillStyle=colour;
        ctx.fillRect(Math.round(x)-10,2,20,7);
        ctx.restore();
        g.addColorStop(0,colour);
        g.addColorStop(1,'transparent');
        const intensity=feed==='steady'?1:amplitudes?amplitudes[rank]:level;
        ctx.globalAlpha=intensity;
        ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x-4,18);ctx.lineTo(x+4,18);
        ctx.lineTo(end+radius,210);ctx.lineTo(end-radius,210);ctx.fill();
        ctx.globalAlpha=1;
        ctx.fillStyle=intensity>.1?'#eef8ff':'#596475';ctx.fillRect(x-6,13,12,6);
        if(start&&heads.length<=10){
          ctx.fillStyle='#c7d3e4';ctx.textAlign='center';ctx.font='20px monospace';
          ctx.fillText(String(start),x,201);
        }
      }
      ctx.restore();
    }
    // Draw before the first visible frame, then tick only while Live shows the preview.
    let paintTimer=null;
    function syncPreview(){
      const visible=el('beams').open&&!document.hidden&&document.body.dataset.page==='live';
      if(visible&&paintTimer===null){
        paint();
        paintTimer=setInterval(paint,50);
      }else if(!visible&&paintTimer!==null){
        clearInterval(paintTimer);
        paintTimer=null;
      }
    }
    const visibility=new MutationObserver(syncPreview);
    visibility.observe(el('beams'),{attributes:true,attributeFilter:['open']});
    visibility.observe(document.body,{attributes:true,attributeFilter:['data-page']});
    document.addEventListener('visibilitychange',syncPreview);
    syncPreview();
    let names=[],lastLegend='';
    const fadeNow=el('fadeNow'),ending=el('paletteEnd');
    const paces=el('palettePace').children,customPace=el('customPace');
    let priorPace;
    customPace.onclick=()=>{
      if(locked||!priorPace)return;
      el('duration').value=priorPace.fade;
      dwell.value=priorPace.hold;
      dwell.onchange();
      dwell.focus({preventScroll:true});
    };
    for(const button of paces)button.onclick=()=>{
      if(locked||button.getAttribute('aria-pressed')==='true')return;
      if(!el('palettePace').querySelector('[aria-pressed=true]')){
        priorPace={hold:dwell.value,fade:el('duration').value};
        const pause=Number(priorPace.hold);
        customPace.textContent='Restore custom · '+(pause?time(pause)+' hold':'Continuous')+' · '+time(Number(priorPace.fade))+' fade';
      }
      el('duration').value=button.dataset.fade;
      dwell.value=button.dataset.hold;
      dwell.onchange();
    };
    const time=s=>s%60===0?s/60+'m':s<60?s+'s':Math.floor(s/60)+'m '+s%60+'s';
    for(const button of paces){
      const {hold,fade}=button.dataset;
      const detail=document.createElement('small');
      detail.textContent=(Number(hold)?time(Number(hold))+' hold · ':'')+time(Number(fade))+' fade';
      button.setAttribute('aria-label',button.textContent);
      button.setAttribute('aria-description',detail.textContent);
      button.append(detail);
    }
    function showPalettePlan(refreshPace=true){
      if(refreshPace)draftClock();
      const fade=Number(el('duration').value),hold=Number(el('dwell').value);
      const once=ending.value==='once';
      const total=once&&names.length>=2?secondsToFinal(phase,remaining,fade,hold,names.length):(fade+hold)*names.length;
      if(refreshPace)customPace.hidden=!priorPace||(Number(priorPace.hold)===hold&&Number(priorPace.fade)===fade);
      if(refreshPace)for(const button of paces){
        button.setAttribute('aria-pressed',String(Number(button.dataset.hold)===hold&&Number(button.dataset.fade)===fade));
      }
      if(once&&names.length>1&&total===0){
        const route=names.slice(0,-1).reverse().join(' → ');
        const back=secondsToFinal(0,0,fade,hold,names.length);
        const label='Fade back to '+route+' · '+time(back);
        if(fadeBack.textContent!==label)fadeBack.textContent=label;
      }
      const plan=el('palettePlan');
      const text=names.length<2?'':(hold?time(hold)+' hold · ':'')+time(fade)+' fade · '+
        (once?(total?time(total)+' to final colour':'Final colour'):time(total)+' loop');
      if(plan.textContent!==text)plan.textContent=text;
    }
    ending.onchange=()=>{
      lastLegend='';legend();draft();showPalettePlan();mark();
      el('looks').querySelectorAll('.fadeStrip').forEach(renderFadeStrip);
    };
    fadeNow.onclick=()=>{
      if(locked||remaining<=0||names.length<2)return;
      remaining=0;
      last=null;
      legend();
    };
    const fadeBack=el('fadeBack');
    function atLastColour(){
      return names.length>1&&ending.value==='once'&&phase%names.length===names.length-1;
    }
    fadeBack.onclick=()=>{
      if(locked||!atLastColour())return;
      applyPalette([...names].reverse().join(' '),{
        phase:0,remaining:0,dwell:dwell.value,fade:el('duration').value,ending:'once'
      });
    };
    function legend(){
      el('leg').hidden=names.length<2;
      const finished=atLastColour();
      if(fadeBack.hidden !== !finished)fadeBack.hidden=!finished;
      const hidden=finished||names.length<2||Number(dwell.value)===0;
      if(fadeNow.hidden!==hidden)fadeNow.hidden=hidden;
      if(names.length<2)return;
      if(finished){
        const key='finished'+locked;
        if(lastLegend===key)return;
        lastLegend=key;
        showPalettePlan();
        fadeBack.disabled=locked;
        el('legName').textContent='Holding '+names.at(-1);
        el('legTime').textContent='Final colour';
        el('phase').textContent=locked?'Locked':'Done';
        return;
      }
      const step=leg(names,phase,Number(el('duration').value));
      const label=remaining>0?'Holding '+step.from:step.from+' → '+step.to;
      if(remaining>0)step.seconds=countdown(remaining);
      const key=label+':'+step.percent+':'+step.seconds+':'+locked;
      if(lastLegend===key)return;
      lastLegend=key;
      if(ending.value==='once')showPalettePlan(false);
      fadeNow.disabled=locked||remaining<=0;
      fadeNow.textContent=(remaining>0?'Start fade to ':'Fade target · ')+step.to;
      el('legName').textContent=label;
      el('legTime').textContent=time(step.seconds)+' left'+(remaining>0?' · Next '+step.to:'');
      el('phase').textContent=locked?'Locked':remaining>0?'Hold':step.percent+'%';
    }
    el('duration').onchange=()=>{legend();showPalettePlan()};
    const dwell=el('dwell');
    dwell.onchange=()=>{
      if(Number.isInteger(phase))remaining=Number(dwell.value);
      showPalettePlan();
      legend();
    };
    function showLock(){
      mark();
      const solid=!stops.length;
      draft();
      returnPalette.disabled=el('duration').disabled=dwell.disabled=ending.disabled=locked;
      customPace.disabled=locked;
      for(const button of paces)button.disabled=locked;
      el('timingLockNote').hidden=!locked;
      el('timingLockNote').textContent=(solid?'Unlock':'Resume')+' colour to edit palette timing.';
      hold.setAttribute('aria-pressed',String(locked));
      const jump=document.querySelector('[data-jump="levelStrip"]');
      jump.dataset.locked=String(locked);
      jump.setAttribute('aria-description',locked?'Colour locked. Shift+L to unlock.':'Shift+L to lock colour.');
      hold.textContent=locked?(solid?'Unlock colour':'Resume colour'):'Lock colour';
      el('lockHint').textContent=locked?
        (solid?'Unlock':'Resume')+' colour to change palettes or timing. Chase controls stay available.':
        'Lock protects the current colour while the chase continues.';
      if(solid)el('phase').textContent=locked?'Locked':'Solid';
      legend();
    }
    function reset(resume=null){
      boostNames=[...new Set([...selected().split(' '),'Purple','Cyan','Amber'])].slice(0,3);
      setBoost(false);
      previewColour=Mood.colours[selected().split(' ')[0]];
      names=journey.value?journey.value.split(' '):[];
      stops=names.map(name=>Mood.rgb(name).map(x=>x/255));
      phase=0;remaining=Number(dwell.value);last=null;locked=false;
      if(resume){
        phase=resume.phase;remaining=resume.remaining;
        dwell.value=resume.dwell;ending.value=resume.ending;el('duration').value=resume.fade;
        el('looks').querySelectorAll('.fadeStrip').forEach(renderFadeStrip);
        if(stops.length)previewColour='rgb('+blend(stops,phase).map(c=>Math.round(c*255)).join(',')+')';
      }
      lastLegend='';showLock();showPalettePlan();
      el('colourName').textContent=selected().split(' ').join(' → ');
      // Before the first frame, show the same colour as the virtual heads.
      el('ribbon').style.background=previewColour;
      el('ribbon').setAttribute('aria-describedby',stops.length?'leg phase':'phase');
      el('ribbon').setAttribute('aria-label','Colour preview · '+el('colourName').textContent);
    }
    journey.onchange=()=>reset();
    hold.onclick=()=>{
      locked=!locked;last=null;
      showLock();
    };
    const master=el('master');
    master.oninput=()=>{
      const zero=Number(master.value)===0;
      el('percent').textContent=master.value+'%';
      master.setAttribute('aria-valuetext',master.value+'% of test limit');
      el('levelStrip').classList.toggle('zero',zero);
      el('levelHint').textContent=zero?
        'Playback at zero · use Blackout to disarm. Scan levels stay fixed.':
        'Percentage of test limit · scan levels stay fixed';
    };
    master.oninput();
    let inputLoss='',openingAudio=false;
    const openingHint='Opening audio. Check browser permission or cancel in Setup.';
    function disconnect(reason,lost=false){
      openingAudio=false;
      inputLoss=lost?reason:'';
      taps.length=0;
      input?.close();input=clock=null;received=0;clearCycle();
      countBase=null;
      labelSpectrum();
      listen.textContent='Connect audio';listen.disabled=!!el('audioDevice').selectedOptions[0]?.disabled;
      el('audioDevice').disabled=false;refreshInputs.disabled=false;status(reason);updateMonitor();
    }
    const menu=el('audioDevice'),refreshInputs=el('refreshInputs'),notice=el('inputNotice');
    let deviceRequest=0;
    async function devices(manual=false){
      const request=++deviceRequest;
      refreshInputs.disabled=true;
      if(manual)notice.textContent='Checking inputs…';
      try{
        const list=await navigator.mediaDevices.enumerateDevices();
        if(request!==deviceRequest)return;
        const selected=menu.value;
        menu.replaceChildren(new Option('Default mic / line',''));
        for(const d of list)if(d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default')
          menu.add(new Option(d.label||'Input '+menu.length,d.deviceId));
        menu.value=selected;
        if(menu.selectedIndex<0){
          const missing=new Option('Unavailable input',selected);
          missing.disabled=true;
          menu.add(missing);
          menu.value=selected;
          notice.textContent='Selected input unavailable. Refresh or choose another input.';
        }else notice.textContent=manual?'Input list updated.':'';
        if(!input)listen.disabled=menu.selectedOptions[0].disabled;
      }catch{
        if(request===deviceRequest&&manual)notice.textContent='Could not refresh inputs. Check browser permissions.';
      }finally{
        if(request===deviceRequest)refreshInputs.disabled=!!input;
      }
    }
    menu.onchange=()=>{notice.textContent='';listen.disabled=false};
    refreshInputs.onclick=()=>devices(true);
    devices();
    listen.onclick=async()=>{
      if(input)return disconnect('Audio disconnected');
      inputLoss='';
      try{
        const capture=openLiveInput({staleAfterMs,deviceId:el('audioDevice').value,moduleURL:'./desk-capture.js',
          onData:data=>{
            if(input!==capture)return;
            clock.push(data);received=performance.now();
          },onLoss:reason=>{if(input===capture)disconnect(reason,true)}});
        input=capture;refreshInputs.disabled=true;
        listen.textContent='Cancel audio';el('audioDevice').disabled=true;
        clock=createStreamClock(capture.rate,2,{minBpm:Number(el('tempo').value)});
        labelSpectrum(capture.rate);
        openingAudio=true;updateMonitor();
        try{await capture.ready}catch(err){if(input===capture)disconnect(err.message,true);return}
        if(input!==capture)return;
        openingAudio=false;updateMonitor();
        listen.textContent='Disconnect audio';devices();
      }catch(err){disconnect(err.message,true)}
    };
    el('tempo').onchange=()=>clock?.setTempoRange(Number(el('tempo').value));
    window.addEventListener('pagehide',()=>disconnect('Audio disconnected'));
    function showCycle(value){
      const wrap=el('cycleReadout');
      const peaks=el('roomPeaks'),room=el('depthDemo');
      if(value&&!room.hidden&&room.open&&!peaks.hidden&&document.body.dataset.page==='live'){
        peaks.classList.add('tracking');
        peaks.style.setProperty('--playhead',(value.position*100).toFixed(2)+'%');
      }else if(peaks.style.getPropertyValue('--playhead')){
        peaks.classList.remove('tracking');
        peaks.style.removeProperty('--playhead');
      }
      if(wrap.hidden!==!value)wrap.hidden=el('captureCycle').hidden=!value;
      if(!value)return;
      el('cycleBar').value=value.position;
      if(el('cycleLabel').textContent!==value.label)el('cycleLabel').textContent=value.label;
    }
    const holdBpm=el('holdBpm'),tapBeat=el('tapBeat'),taps=[];
    const canHold=()=>sync.value==='music'&&el('mode').value==='demo';
    function releaseTempo(){
      taps.length=0;
      if(clock?.read().manual)clock.tapRate(null);
    }
    tapBeat.onclick=()=>{
      const now=performance.now();
      if(!canHold()||!clock||!freshPacket(clock.read(),now-received))return;
      const bpm=tapTempo(taps,now);
      if(bpm)clock.tapRate(bpm);
      updateMonitor();
    };
    document.addEventListener('keydown',event=>{
      if(event.defaultPrevented||event.repeat||event.isComposing||event.altKey||event.metaKey||event.ctrlKey||
        !event.shiftKey||event.key.toLowerCase()!=='t'||document.body.dataset.page!=='live'||!canHold()||tapBeat.disabled)return;
      if(event.target.isContentEditable||event.target.closest?.('input,select,textarea,[role="textbox"]'))return;
      event.preventDefault();
      tapBeat.click();
    });
    holdBpm.onclick=()=>{
      if(!canHold()||!clock)return;
      const state=tempoControl(clock.read(),performance.now()-received);
      if(state.locked)releaseTempo();
      else if(!state.disabled&&clock.lockTempo())taps.length=0;
      updateMonitor();
    };
    el('mode').addEventListener('change',()=>{releaseTempo();updateMonitor()});
    const spectrumBars=Array.from({length:10},(_,i)=>{
      const bar=document.createElement('i');
      bar.setAttribute('role','meter');
      bar.setAttribute('aria-label','Band '+(i+1)+' of 10');
      bar.setAttribute('aria-valuenow','0');
      el('inputSpectrum').append(bar);
      return bar;
    });
    function labelSpectrum(rate){
      const centres=rate?Reactive.bandCentres(rate):[];
      bandCentres=centres;
      lastBandMap='';
      spectrumBars.forEach((bar,i)=>{
        const band='Band '+(i+1)+' of '+spectrumBars.length;
        const label=rate?band+' · '+Math.round(centres[i])+' Hz centre':band;
        bar.setAttribute('aria-label',label);
        bar.title=label;
      });
      el('trebleLabel').textContent=rate?'Treble · '+Number((centres.at(-1)/1000).toFixed(2))+' kHz':'Treble';
      el('bassLabel').textContent=rate?'Bass · '+centres[0]+' Hz':'Bass';
    }
    let countBase=null;
    const countFromHere=el('countFromHere');
    countFromHere.onclick=()=>{
      if(countBase)countBase=null;
      else{
        const sample=clock?.read();
        const hits=drumLevels(sample,performance.now()-received);
        if(hits.some(hit=>hit.count===null))return;
        countBase={time:sample.time,counts:hits.map(hit=>hit.count)};
      }
      updateMonitor();
    };
    const drumBars=Reactive.names.map(name=>{
      const label=document.createElement('label'),bar=document.createElement('progress'),count=document.createElement('span');
      bar.max=1;bar.value=0;count.textContent='—';
      label.append(name,bar,count);el('drumReadout').append(label);
      return {bar,count};
    });
    const cancelDivision=el('cancelDivision');
    function cancelQueuedLength(focusTarget){
      // A downbeat may have committed the request since the last UI refresh.
      if(sync.value!=='music'||!progress||progress.length===Number(beats.value))return;
      beats.value=String(progress.length);
      beats.dispatchEvent(new Event('change',{bubbles:true}));
      focusTarget.focus({preventScroll:true});
    }
    cancelDivision.onclick=()=>cancelQueuedLength(beats);
    el('cancelNext').onclick=()=>cancelQueuedLength(el('cycleReadout'));
    function monitorVisibility(id,visible){
      const node=el(id);
      if(node.hidden!==!visible)node.hidden=!visible;
    }
    function updateMonitor(){
      const sample=clock?.read(),age=received?performance.now()-received:Infinity;
      const {meters,warning,hint:signalHint,fresh,tempoText}=monitor(sample,age,clock?.inputLevels());
      const hint=openingAudio?openingHint:inputLoss||signalHint;
      if(el('drumMonitor').open&&document.body.dataset.page==='live'){
        spectrumRow(sample,age,spectrumBars.length).forEach((level,i)=>{
          const bar=spectrumBars[i],percent=String(Math.round(100*level));
          if(bar.getAttribute('aria-valuenow')===percent)return;
          bar.setAttribute('aria-valuenow',percent);
          bar.style.setProperty('--level',percent+'%');
        });
        const hits=drumLevels(sample,age);
        const unavailable=!countBase&&hits.some(hit=>hit.count===null);
        if(countFromHere.disabled!==unavailable)countFromHere.disabled=unavailable;
        const action=countBase?'Show connection totals':'Count from now';
        if(countFromHere.textContent!==action)countFromHere.textContent=action;
        hits.forEach(({count,level},i)=>{
          if(countBase&&count!==null)count=Math.max(0,count-countBase.counts[i]);
          if(drumBars[i].bar.value!==level)drumBars[i].bar.value=level;
          const text=count===null?'—':count+(count===1?' hit':' hits');
          if(drumBars[i].count.textContent!==text)drumBars[i].count.textContent=text;
        });
        if(el('drumSetup').hidden!==fresh)el('drumSetup').hidden=fresh;
        let note=openingAudio?openingHint:inputLoss||(sample?'Waiting for audio packets.':'Connect audio in Setup. These estimates do not control lights.');
        if(fresh){
          const seconds=Math.max(0,Math.floor(sample.time-(countBase?.time??0)));
          const elapsed=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
          note='Estimated hits since '+(countBase?'your mark':'connection')+' · '+elapsed+' of audio · Monitor only.';
        }
        if(el('drumHint').textContent!==note)el('drumHint').textContent=note;
      }
      const holdAvailable=canHold();
      monitorVisibility('tempoHold',holdAvailable);
      if(holdAvailable){
        if(!fresh||performance.now()-taps.at(-1)>tapTimeoutMs)taps.length=0;
        tapBeat.disabled=!fresh;
        const prompt=taps.length&&taps.length<3?'Tap '+taps.length+'/3':'Tap tempo';
        if(tapBeat.textContent!==prompt)tapBeat.textContent=prompt;
        const preview=el('tapPreview');
        const provisional=tapHint(taps);
        if(preview.textContent!==provisional){
          preview.textContent=provisional;
          preview.hidden=!provisional;
        }
        const estimate=autoEstimate(sample,age),note=el('autoEstimate');
        if(note.textContent!==estimate){
          note.textContent=estimate;
          note.hidden=!estimate;
        }
        const control=tempoControl(sample,age);
        holdBpm.disabled=control.disabled;
        holdBpm.setAttribute('aria-pressed',String(control.locked));
        if(holdBpm.textContent!==control.label)holdBpm.textContent=control.label;
      }
      if(openingAudio&&el('audioStatus').textContent!==openingHint)status(openingHint);
      monitorVisibility('meters',sample&&!openingAudio);
      if(sample&&!openingAudio){
        if(el('audioStatus').textContent!==tempoText)status(tempoText);
        meters.forEach(({db,percent,full},i)=>{
          const bar=el('meter'+i),readout=el('peak'+i);
          bar.value=percent;
          const value=db===null?'−∞':String(db);
          readout.textContent=value;
          const label=fresh?value+' dBFS':'Waiting for input';
          if(bar.getAttribute('aria-valuetext')!==label)bar.setAttribute('aria-valuetext',label);
          readout.classList.toggle('full',full);
        });
        if(el('signalWarning').textContent!==warning)el('signalWarning').textContent=warning;
      }
      monitorVisibility('cycleSetting',sync.value!=='free');
      monitorVisibility('freeSetting',sync.value==='free');
      const secondsPerBeat=sync.value==='music'?previewSeconds(sample,age,1):null;
      if(previousBeat!==secondsPerBeat){
        previousBeat=secondsPerBeat;
        for(const option of beats.options)option.textContent=beatLabel(Number(option.value),secondsPerBeat);
      }
      const cardLength=secondsPerBeat===null?null:(progress?.length??Number(beats.value));
      const cardSeconds=cardLength===null?null:secondsPerBeat*cardLength;
      if(previousSpeed!==cardSeconds||previousLength!==cardLength){
        previousSpeed=cardSeconds;
        previousLength=cardLength;
        onPreviewSpeed(cardSeconds,cardLength);
      }
      const valid=sync.value==='free'||(progress&&timing(sample,age));
      const readout=valid?cycleReadout(chaseMs,Number(speed.value),progress,secondsPerBeat):null;
      const queued=progress&&progress.length!==Number(beats.value);
      const pending=valid&&queued&&sync.value==='music';
      const upcoming=pending?'Next · '+beats.value+' beats'+
        (secondsPerBeat?' · ≈ '+Number((Number(beats.value)*secondsPerBeat).toFixed(2))+' s':''):'';
      const nextCycle=el('nextCycle');
      if(nextCycle.textContent!==upcoming)nextCycle.textContent=upcoming;
      showCycle(el('effect').value==='Wash'?null:readout);
      if(cancelDivision.hidden!==!pending)cancelDivision.hidden=el('cancelNext').hidden=!pending;
      if(pending){
        const label='Cancel change · keep '+progress.length+' beats';
        if(cancelDivision.textContent!==label)cancelDivision.textContent=label;
      }
      const detail=progress&&readout?readout.label+
        (secondsPerBeat?' left':'')+(pending?' → '+beats.value+' beats next cycle':''):hint;
      const help=sync.value==='free'?'Independent of audio · speed changes keep position':
        timing(sample,age)?detail:hint+' · playback dark';
      const reason=Number(master.value)===0?'Brightness at zero':
        sync.value==='music'&&!timing(sample,age)?hint:'';
      onPlaybackReason(reason);
      if(el('syncHint').textContent!==help)el('syncHint').textContent=help;
    }
    sync.onchange=()=>{
      if(sync.value==='free')releaseTempo();
      if(sync.value==='free'&&progress)free.set(performance.now(),Number(speed.value),progress.ms);
      clearCycle();updateMonitor();
    };
    beats.onchange=updateMonitor;
    // Use the same change handlers as the menus for phase and preview timing.
    const paceMenu=()=>sync.value==='music'?beats:speed;
    const steps=[['slowerChase','Slower',1],['fasterChase','Faster',-1]];
    function showPaceSteps(){
      const menu=paceMenu(),unit=menu===beats?' beats':'s';
      for(const [id,label,delta] of steps){
        const button=el(id),target=menu.options[menu.selectedIndex+delta];
        button.disabled=!target;
        button.textContent=target?label+' · '+target.value+unit:label;
      }
    }
    for(const [id,,delta] of steps)el(id).onclick=()=>{
      const menu=paceMenu(),next=menu.selectedIndex+delta;
      if(!menu.options[next])return;
      menu.selectedIndex=next;
      menu.dispatchEvent(new Event('change',{bubbles:true}));
    };
    for(const menu of [speed,beats,sync])menu.addEventListener('change',showPaceSteps);
    showPaceSteps();
    setInterval(updateMonitor,125);
    reset();
    function frame(now,solid){
      const sample=clock?.read(),music=sync.value==='music';
      const active=!music||timing(sample,now-received);
      if(music&&active)progress=cycle.read(sample.beat,Number(beats.value));
      else clearCycle();
      const delta=last===null?0:Math.max(0,now-last);
      last=now;
      if(active&&!locked&&stops.length){
        ({phase,remaining}=advancePalette(phase,remaining,delta/1000,Number(el('duration').value),Number(dwell.value),ending.value==='once'?stops.length:0));
        legend();
      }
      const colour=stops.length?blend(stops,phase):solid;
      if(stops.length){
        previewColour='rgb('+colour.map(c=>Math.round(c*255)).join(',')+')';
        el('ribbon').style.background=previewColour;
      }
      const ms=progress?progress.ms:free.read(now);
      chaseMs=active?ms:null;
      return {colour,ms,
        level:active?Number(el('master').value)/100:0};
    }
    function capturePosition(){
      // The countdown display refreshes at 8 Hz. Use the latest rendered frame.
      if(chaseMs===null||el('effect').value==='Wash')return null;
      if(sync.value==='music'&&(!progress||!timing(clock?.read(),performance.now()-received)))return null;
      return (chaseMs%5000)/5000;
    }
    return {frame,capturePosition,syncDraftRow,start(){last=null;clearCycle();free.set(performance.now(),Number(speed.value),0)},stop(){restorePreviewRow();taps.length=0;bassPosition.value='left';firstDrum.value='0';mirrorDrums.checked=false;beamSource.value='playback';updateFeed();setBoost(false);chaseMs=null;clearCycle();showCycle(null)}};
  }
  return {blend,leg,secondsToFinal,advancePalette,staleAfterMs,timing,previewSeconds,beatLabel,tempoControl,autoEstimate,tapTempo,tapHint,cycleReadout,freeClock,chaseClock,monitor,drumLevels,paletteNames,readStars,paletteFile,beamRow,previewRow,beamTarget,beamMotion,beamRadius,beamColour,spectrumRow,drumRow,drumAssignments,create};
})();
if(typeof module!=='undefined')module.exports=DeskLive;
