'use strict';
// A colour-only override. No transport commands, preset writes or scene
// changes are needed to start, pause or release it.
(()=>{
  const panel=document.createElement('section');
  panel.id='moodPanel';
  panel.className='liveOnly';
  panel.innerHTML=`<style>
    #moodPanel{padding:12px 18px;border-bottom:1px solid #334052;background:#101720}
    #moodPanel [hidden]{display:none!important}
    #moodPanel button,#moodPanel select{font:500 14px system-ui;letter-spacing:0;text-transform:none;padding:8px 10px}
    #moodPanel button[aria-pressed=true],#moodPanel button[aria-expanded=true],#moodPanel .primary{background:#81efc6;color:#0b241e}
    #moodPanel .row{gap:6px;flex-wrap:wrap}
    #moodPanel .row>*{flex:auto}
    #moodPanel .row+div,#moodPanel .row+p,#moodPanel details{margin-top:10px}
    #moodPanel p{font-size:13px;margin:9px 0}
    #moodPanel summary{cursor:pointer;color:#81efc6}
    #moodPanel input{width:100%;accent-color:#81efc6}
    #moodPanel button:disabled{opacity:.55}
    #moodPanel select{max-width:100%;min-width:0}
    #moodPresets{display:grid;grid-template-columns:1fr 1fr;gap:6px}
    #moodPresets button{text-align:left;min-width:0}
    #moodEditor{border-top:1px solid #334052;padding-top:12px}
    #moodPanel #moodOpen{text-align:left}
    #moodPanel #moodTime{text-align:right;font-size:12px}
    #moodPanel #moodProgress{margin-top:9px;appearance:none;border:0;border-radius:5px;overflow:hidden}
    #moodProgress::-webkit-progress-bar{background:#2b3948}
    #moodProgress::-webkit-progress-value{background:#81efc6}
    #moodPanel .fine{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:12px 0}
    #moodPanel .fine select{width:100%;margin-top:5px}
    #moodPanel .fine label{min-width:0}
    #moodSetup{padding:0 16px;color:#81efc6;font-size:13px}
  </style>
  <div class="row">
    <button id="moodOpen" aria-controls="moodEditor" aria-expanded="false">Colour mood ＋</button>
    <span id="moodTime" class="mono"></span>
  </div>
  <div id="moodRunning" hidden>
    <div class="row"><button id="moodHold">Hold colour</button><button id="moodBoost">Trio boost</button><button id="moodExit">Follow looks</button></div>
    <progress id="moodProgress" max="1" value="0" aria-label="Colour progress"></progress>
  </div>
  <div id="moodEditor" hidden>
    <div class="row" id="moodTabs" role="group" aria-label="Palette size"></div>
    <div id="moodPresets" role="group" aria-label="Start a mood"></div>
    <p>Tap a palette to start. Patterns keep playing.</p>
    <div class="row">
      <select id="moodStyle" aria-label="Colour transition"><option>Travel</option><option>Split</option><option>Blend</option></select>
      <select id="moodDuration" aria-label="Total colour time"><option value="30">30 seconds</option><option value="120">2 minutes</option><option selected value="300">5 minutes</option><option value="600">10 minutes</option><option value="1200">20 minutes</option></select>
    </div>
    <details><summary>Fine tune</summary>
      <div class="fine" id="moodStops"></div>
      <label for="moodDwell">Stay on each starting colour · <span id="moodPercent">25%</span></label>
      <input id="moodDwell" type="range" min="0" max="70" step="5" value="25">
      <div id="moodSeekRow"><label for="moodSeek">Preview and hold</label>
      <input id="moodSeek" type="range" min="0" max="1000" value="0"></div>
    </details>
    <p id="moodNote" role="status"></p>
    <div class="row"><button id="moodApply" class="primary">Start mood</button><button id="moodClose">Close</button></div>
  </div>`;
  $('levels').after(panel);
  const setup=document.createElement('p');
  setup.id='moodSetup';setup.className='setupOnly';
  panel.after(setup);
  const editor=$('moodEditor'),open=$('moodOpen'),duration=$('moodDuration'),style=$('moodStyle');
  const dwell=$('moodDwell'),seek=$('moodSeek'),hold=$('moodHold'),boost=$('moodBoost');
  const stops=['First','Second','Third'].map((name,i)=>{
    const label=document.createElement('label'),select=document.createElement('select');
    label.textContent=name;
    select.id='mood'+name;
    if(i)select.add(new Option('None',''));
    for(const colour of Object.keys(Mood.colours))select.add(new Option(colour,colour));
    label.append(select);$('moodStops').append(label);
    return select;
  });
  const defaults={names:['Red','Blue'],style:'Travel',duration:300,dwell:25};
  const stamp=seconds=>Math.floor(seconds/60)+':'+num(seconds%60);
  function selectNames(names){
    stops.forEach((select,i)=>select.value=names[i]||'');
  }
  function browse(tab){
    for(const b of $('moodTabs').children)b.setAttribute('aria-pressed',String(tab===b.textContent));
    $('moodPresets').replaceChildren();
    for(const preset of Mood.decks[tab]){
      const names=preset.split(' '),button=document.createElement('button');
      button.textContent=names.join(' / ');
      button.prepend(paletteBar('',names.map(name=>Mood.colours[name])));
      button.onclick=()=>{selectNames(names);apply()};
      $('moodPresets').append(button);
    }
  }
  for(const tab of Object.keys(Mood.decks)){
    const button=document.createElement('button');
    button.textContent=tab;
    button.onclick=()=>{
      browse(tab);
      selectNames(Mood.decks[tab][0].split(' '));
      updateDraft();
    };
    $('moodTabs').append(button);
  }
  function updateDraft(){
    const names=stops.map(s=>s.value).filter(Boolean);
    const fixed=names.length===1||style.value==='Split';
    duration.disabled=dwell.disabled=fixed;
    style.disabled=names.length===1;
    $('moodApply').textContent='Start '+names.join(style.value==='Split'?' / ':' → ');
    $('moodNote').textContent='';
  }
  style.onchange=updateDraft;
  for(const s of stops)s.onchange=updateDraft;
  function edit(show){
    editor.hidden=!show;
    open.setAttribute('aria-expanded',String(show));
    if(!show)return;
    const settings=moodSettings||defaults;
    selectNames(settings.names);
    browse(['Solo','Duo','Trio'][settings.names.length-1]);
    duration.value=String(settings.duration);
    style.value=settings.style;
    dwell.value=String(settings.dwell);
    dwell.oninput();
    updateDraft();
  }
  function apply(){
    const names=stops.map(s=>s.value).filter(Boolean);
    if(new Set(names).size!==names.length){
      $('moodNote').textContent='Choose different colours or select None.';
      return;
    }
    setMood(Show.mood({names,style:style.value,duration:+duration.value,dwell:+dwell.value}));
    controls();
  }
  function tick(){
    if(!live)return;
    const m=activeMood;
    const fixed=!m||m.boosted||moodSettings.names.length===1||moodSettings.style==='Split';
    const done=!fixed&&m.progress>=1;
    const time=open.disabled?'No colour fixtures':!m?'Follow looks':m.boosted?'Trio boost':fixed?'Fixed':done?'Complete':
      (m.held?'Held · ':dark||!playing?'Paused · ':'')+stamp(Math.ceil((1-m.progress)*moodSettings.duration))+' left';
    if($('moodTime').textContent!==time)$('moodTime').textContent=time;
    if(hold.disabled!==done)hold.disabled=done;
    if(!fixed){
      $('moodProgress').value=m.progress;
      seek.value=Math.round(m.progress*1000);
    }
  }
  function sync(){
    const m=liveMood();
    const fixed=!m||m.boosted||moodSettings.names.length===1||moodSettings.style==='Split';
    const available=found.some(f=>f.ready&&f.map!=='W');
    open.disabled=!available&&!m;
    $('moodRunning').hidden=!m;
    $('quickPalette').style.display=m?'none':'';
    paletteLock.hidden=!!m;
    setup.hidden=!moodSettings;
    setup.textContent=moodSettings?'Live mood paused · '+moodSettings.names.join(' / ')+'. Save JSON includes this mood.':'';
    open.textContent=m?m.label+'  ▾':'Colour mood ＋';
    if(m)open.prepend(paletteBar('',m.names.map(n=>Mood.colours[n])));
    hold.hidden=$('moodProgress').hidden=$('moodSeekRow').hidden=fixed;
    hold.textContent=m?.held?'Resume colour':'Hold colour';
    hold.setAttribute('aria-pressed',String(!!m?.held));
    boost.textContent=m?.boosted?'Return to mood':'Trio boost';
    boost.setAttribute('aria-pressed',String(!!m?.boosted));
    if(!live)edit(false);
    tick();
  }
  open.onclick=()=>edit(editor.hidden);
  $('moodApply').onclick=apply;
  $('moodClose').onclick=()=>edit(false);
  $('moodExit').onclick=()=>{setMood(null);controls()};
  hold.onclick=()=>{activeMood.hold();sync()};
  boost.onclick=()=>{activeMood.boost();controls()};
  dwell.oninput=()=>$('moodPercent').textContent=dwell.value+'%';
  seek.oninput=()=>{activeMood.seek(+seek.value/1000);sync()};
  moodPanel={tick,sync,reset:()=>edit(false)};
  if(moodSettings&&!activeMood)setMood(moodSettings);
  sync();
})();
