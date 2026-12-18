'use strict';
(()=>{
  const descriptions={
    deskHelp:'Hover over a control or focus it with Tab to see what it does. Escape hides the tip. Click Help again to turn tips off.',
    setupMode:'Build and scan the rig, check individual channels and edit your saved looks.',
    liveMode:'Perform with quick effects, palettes and pads. Scan a rig, exit solo and remove test delays first.',
    play:'Start or pause playback. Play also releases blackout and restores the staged look.',
    off:'Cut all simulated output immediately. Press B for blackout or use Play to restore output.',
    scenario:'Choose a demo rig or a custom layout. Scan again after changing the rig.',
    shuffle:'Generate another rig with the same layout settings. Scan again to discover its patch.',
    scan:'Probe the simulated lights and use virtual camera pixels to find their positions and channels. Clears timing corrections.',
    mirror:'Keep matching fixture types on the left and right when building or shuffling the array.',
    packed:'Assign consecutive DMX addresses without unused gaps between fixtures.',
    addressOrder:'Choose how DMX addresses run through the array. Chases still follow stage positions.',
    firstAddress:'Set the starting DMX slot. The whole rig must fit within 512 slots.',
    addressLabels:'Switch stage labels between fixture numbers and starting DMX addresses.',
    effect:'Choose the path the light follows across the rig.',
    timing:'Rhythmic moves one group per beat. Spatial uses physical spacing over a 4.5 second pass.',
    bpm:'Set the manual chase tempo from 60 to 200 beats per minute.',
    halfTempo:'Halve the tempo if you tapped twice per beat. The minimum is 60 BPM.',
    doubleTempo:'Double the tempo if you tapped every other beat. The maximum is 200 BPM.',
    tap:'Tap at least three times in time with the music to set the manual tempo.',
    first:'Align the first chase peak and beat one to this instant. Cancels a queued look.',
    policy:'For wheels without dimmers, Cut switches between colour and off. Hold keeps the colour lit.',
    wheelTravel:'Keep the dimmer closed while a wheel moves. Increase this if you see unwanted colours during changes.',
    palette:'Choose the colours used along the chase.',
    moodOpen:'Choose a colour mood that continues through changes to patterns and automatic scenes. Tap a palette to begin.',
    moodHold:'Pause or resume the colour change while the chase and audio reactions keep playing.',
    moodBoost:'Temporarily split the rig into three colours. Return to mood restores the previous progress and hold state.',
    moodExit:'Release the mood and use the current look’s palette again. This removes the mood from your next show export.',
    moodStyle:'Travel changes mirrored pairs first. Blend fades mixing lights together. Split keeps colours side by side.',
    moodDuration:'Total playing time for the complete sequence. The last colour stays on until you choose another mood.',
    moodDwell:'Choose how much of each transition stays entirely in its starting colour.',
    moodSeek:'Drag to a point in the current colour transition and hold it. Resume colour continues from there.',
    moodApply:'Start the chosen colours and timing from the beginning. This releases a palette lock.',
    moodClose:'Close the editor without applying pending timing or colour edits.',
    paletteLock:'Keep the current colours when changing looks. You can still choose a new palette manually.',
    reverseChase:'Reverse travel from the current position. Takes manual control and cancels queued looks.',
    master:'Scale brightness across the rig. Lights without dimmers remain at full output until zero.',
    muteSteps:'Silence stepped lights without dimmers while the rest of the rig keeps playing.',
    demo:'Run or stop a scripted 16-bar rehearsal at the current tempo. No audio input is needed.',
    clearLook:'Choose a filled pad to empty it. The current stage look keeps playing.',
    undoStore:'Restore the pad changed by your last store or clear. Recall it to change the stage.',
    store:'Capture the current effect, direction, timing, wheel policy and palette. Choose a pad to save or replace.',
    launch:'Recall pads immediately or wait for the next beat or bar during a running rhythmic chase.',
    lookLabel:'Give the look a short name so you can find it during a set.',
    midiFader:'Move the virtual MIDI fader through the current master level to take control without a brightness jump.',
    noise:'Change the amount of simulated camera noise, then scan to test detection.',
    testDelay:'Choose a simulated response lag. Changing it on a delayed fixture restarts calibration.',
    lag:'Add or remove a delay on the selected fixture. Test several lights together and watch their measured offsets.',
    clearDelays:'Remove all simulated delays and corrections so you can return to Live.',
    adjust:'After three stable passes, advance lights consistently late by over 50 ms and up to 200 ms. Click again to clear corrections.',
    showName:'Name the rig for the stage display and downloaded show file.',
    save:'Download the rig, settings, looks and mix assignments as JSON. Test delays and corrections are temporary.',
    load:'Replace the current show from a JSON file. The virtual camera rescans in blackout.',
    importLooks:'Replace all eight pads and mix assignments from a saved show while keeping this rig and playback.',
    undoImport:'Restore the bank from before the last import without interrupting playback.',
    previousShow:'Return to the previous rig and settings. Rescans in blackout. Only one previous show is kept.',
    patchSort:'Sort the patch table by stage ID or DMX address. Fixture order on stage stays the same.',
    resume:'Exit channel solo and return to the previous chase state.',
    replayMix:'Seek four beats before the current scene to review the transition.',
    jumpMix:'Skip to the next detected scene change in the recording.',
    seekMix:'Move through the recording. The coloured sections show estimated scenes.',
    followMix:'Switch between automatic scene changes and manual control of the lighting.',
    autoNext:'Schedule a return to automatic lighting at the next scene change. Click again to cancel.',
    streamSource:'Switch in blackout between a local recording and a microphone or line input. Changing source releases the current audio.',
    inputDevice:'Choose an audio input. More names may appear after you grant permission. Disconnect to change devices.',
    inputConnect:'Request audio access and watch the meters in blackout. Disconnect stops capture and turns the simulated lights off.',
    streamFile:'Choose a local recording for real-time analysis. Press Blackout to switch tracks.',
    layerBypass:'Compare the base look with your drum or spectrum layer. Click again to rejoin the current rhythm. Meters, Auto looks and playback keep running.',
    audioDetails:'Switch between compact meters and full audio controls. The current pattern, blend and fine tuning stay active.',
    streamTap:'Click or press T on three or more beats to set 60–200 BPM. The chase gradually aligns to your taps. Drum detection keeps running.',
    tempoRange:'Choose the BPM range for automatic tracking. A change starts a fresh search while the chase, tap tempo and locks continue.',
    tempoLock:'While Tracking, press L to keep the current BPM and phase through a break. Use A to resume automatic tempo.',
    tempoAuto:'Click or press A to release a locked or tapped tempo. Use the detected BPM now, or keep the current rate until detection resumes.',
    packetFrames:'Choose the analysis packet size. A smaller packet can deliver an attack sooner but increases browser work. The change takes effect after the current packet.',
    reactMode:'Drums routes hits to fixture groups. Spectrum builds columns of light by frequency. Both takes the brighter response. Off leaves the normal look intact.',
    bassPosition:'Place the lowest frequencies on the left, right, centre or edges of the stage. Centre and Edges mirror the columns. The input meter always reads low to high.',
    reactDepth:'Blend the current chase with the audio layer on dimmable fixtures. At 100% the audio layer sets brightness on its targets.',
    drumPattern:'Try a preset, then choose Custom to recall your last edited routes, peaks and decays. A new edit replaces Custom until you reload the page.',
    fastSnare:'Let closely spaced snare hits advance the lights during fast rolls. Disable if one sound triggers twice.',
    resetHits:'Start counting detected kicks, snares and hi-hats from zero. Chase positions and tempo keep running.',
    drumPreview:'Watch one drum route over the base look while tuning. Full mix restores the other routes and spectrum. Audio and meters keep running.',
    drumEdit:'Adjust the peak brightness and decay time of each estimated drum hit independently.',
    streamAuto:'Use the incoming audio to choose looks. Select a pad or effect to take manual control.',
    streamVolume:'Raise this to hear the recording. Listening volume does not affect lighting.',
    mixVolume:'Set recording volume independently of lighting brightness.',
    muteMix:'Mute or restore the recording while the light show continues.',
    reviewTime:'Enter a recording time such as 2:15.500. Press Enter to jump there.',
    goReview:'Jump directly to the typed recording time.',
    leadReview:'Start your review four estimated beats before the typed time.',
    mixLoad:'While blacked out, load a saved rig for this recording. Empty pads use demo looks.',
    mixRestore:'While blacked out, return to the original rehearsal rig.',
    lightsEarlier:'Move lighting cues 10 milliseconds earlier relative to the recording.',
    lightsLater:'Move lighting cues 10 milliseconds later relative to the recording.',
    resetOffset:'Remove the lighting timing adjustment without seeking the audio.'
  };
  const groups={
    moodTabs:'Browse one, two or three colours without changing the current lighting.',
    moodPresets:'Start this palette now using the selected style and duration.',
    moodStops:'Choose the colours in order, then apply to restart. Select None to omit a colour.',
    rowKeys:'Set the number of rows, then scan the new layout.',
    colKeys:'Set the number of columns, then scan the new layout.',
    shapeKeys:'Choose a full grid, an outside border or alternating checkerboard positions.',
    typeKeys:'Choose the fixture profile for the entire array. This clears individual row choices.',
    rowTypes:'Override the fixture type for this row. Default follows the array setting.',
    quickEffects:'Switch the chase path immediately and take manual control. Cancels any queued look.',
    quickPalette:'Change the chase colours. Lock the palette to keep your choice across look changes.',
    mixAssignments:'Choose which pad Auto looks uses for this scene. An empty pad uses its demo look.',
    detail:'Preview this channel or wheel range by itself. Click again to return to the chase.',
    sceneKey:'Jump to the next occurrence of this scene type in the recording.',
    rows:'Select this fixture to inspect its channels and test its timing.'
  };
  const instruments={kickRoute:'Kick',snareRoute:'Snare',hatRoute:'Hi-hat'};
  const motions={
    Off:'Hits still register on the meter but add no light.',
    All:'Each hit pulses every dimmable fixture together.',
    Centre:'Pulse the middle columns. On one or two columns the whole rig responds.',
    Edges:'Pulse the outside columns on both sides together.',
    'Top row':'Pulse only the highest row of lights.',
    'Bottom row':'Pulse only the lowest row of lights.',
    'Alternate sides':'Switch between left and right on each hit. An odd middle column stays with the base look or another layer.',
    'Outward wave':'Each hit travels from the centre to both edges in 160 ms.',
    'Inward wave':'Each hit travels from both edges to the centre in 160 ms.',
    'Column chase':'Step one column to the right per hit, then wrap back to the left.',
    Bounce:'Step one column per hit and reverse at each edge without repeating the end column.',
    'Mirror bounce':'Step both sides toward the centre and back, one step per hit. The middle pair moves together on even rigs.'
  };
  function explain(control){
    if(Object.hasOwn(instruments,control.id)){
      const name=instruments[control.id];
      if(control.disabled)return 'Choose Drums or Both in Audio layer to edit the '+name+' route.';
      if(Object.hasOwn(motions,control.value))
        return name+' · '+control.value+'. '+motions[control.value];
      return 'Choose where estimated '+name+' hits pulse the rig.';
    }
    if(Object.hasOwn(descriptions,control.id))return descriptions[control.id];
    if(control.closest('#drumTune')&&control.id.endsWith('Gate'))
      return 'Raise the minimum attack level for this drum to ignore quieter hits. Zero dB restores normal sensitivity. Gates stay set when you change patterns.';
    if(control.closest('#drumTune'))return control.id.endsWith('Peak')?
      'Set the peak brightness of this pulse before Blend and Master. Zero removes this drum from the layer.':
      'Time for this pulse to fade to about 37% of its peak. Shorten for crisp attacks or lengthen for a softer glow.';
    if(control.closest('#presets')){
      if($('store').getAttribute('aria-pressed')==='true')return 'Store the current look here, replacing any previous look on this pad.';
      if($('clearLook')?.getAttribute('aria-pressed')==='true')return 'Clear this pad. Undo clear restores the previous look.';
      if(control.getAttribute('data-queued')==='true')return 'This look is queued. Press again to cancel the launch.';
      return control.disabled?'Use Store look in Setup to fill an empty pad. Exit solo before recalling looks.':'Recall this look using the selected timing. In blackout it is staged until Play.';
    }
    if(control.closest('#midiPads')){
      const index=[...$('midiPads').children].indexOf(control);
      return index===9?descriptions.off:index===8?descriptions.tap:'Simulate MIDI note '+(36+index)+' to recall look '+(index+1)+'.';
    }
    for(const [id,text] of Object.entries(groups))if(control.closest('#'+id))return text;
  }
  const toggle=document.createElement('button'),tip=document.createElement('div');
  toggle.id='deskHelp';
  toggle.type='button';
  toggle.textContent='? Help';
  toggle.setAttribute('aria-pressed','false');
  tip.id='deskTip';
  tip.hidden=true;
  tip.setAttribute('role','tooltip');
  const style=document.createElement('style');
  style.textContent=`
    #transport #deskHelp{min-width:0}
    #deskHelp[aria-pressed=true]{background:#80f2cd;color:#09221c;border-color:#80f2cd}
    #deskTip{position:fixed;z-index:30;pointer-events:none;width:min(298px,calc(100vw - 20px));
      background:#142635;color:#f1f8ff;border:1px solid #80f2cd;border-radius:10px;
      padding:11px 14px;box-shadow:0 6px 26px #0009;font:14px/1.45 system-ui,sans-serif}
  `;
  document.head.append(style);
  $('transport').prepend(toggle);
  document.body.append(tip);
  let enabled=false,active=null,title,description;
  function hide(){
    if(!active)return;
    if(description===null)active.removeAttribute('aria-describedby');
    else active.setAttribute('aria-describedby',description);
    if(title&&!active.hasAttribute('title'))active.setAttribute('title',title);
    active=null;
    tip.hidden=true;
  }
  function show(control){
    if(!enabled||active===control)return;
    hide();
    if(!control)return;
    const text=explain(control);
    if(!text)return;
    active=control;
    title=control.getAttribute('title');
    if(title)control.removeAttribute('title');
    description=control.getAttribute('aria-describedby');
    control.setAttribute('aria-describedby',[description,tip.id].filter(Boolean).join(' '));
    tip.textContent=text;
    tip.hidden=false;
    const rect=control.getBoundingClientRect();
    const x=rect.left+(rect.width-tip.offsetWidth)/2;
    tip.style.left=Math.max(10,Math.min(x,innerWidth-tip.offsetWidth-10))+'px';
    const y=rect.bottom+tip.offsetHeight+18<=innerHeight?rect.bottom+8:rect.top-tip.offsetHeight-8;
    tip.style.top=Math.max(10,y)+'px';
  }
  toggle.onclick=()=>{
    enabled=!enabled;
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.textContent=enabled?'Help on':'? Help';
    if(enabled)show(toggle);
    else hide();
  };
  for(const type of ['pointerover','focusin'])document.addEventListener(type,event=>{
    if(enabled)show(event.target.closest('button,select,input,#rows tr'));
  },true);
  for(const type of ['pointerout','focusout'])document.addEventListener(type,event=>{
    if(active&&active.contains(event.target)&&!active.contains(event.relatedTarget))hide();
  },true);
  document.addEventListener('change',event=>{
    // A focused select can change by keyboard without another focus event.
    if(active===event.target&&Object.hasOwn(instruments,active.id)){
      hide();
      show(event.target);
    }
  });
  document.addEventListener('click',hide,true);
  document.addEventListener('keydown',event=>{
    if(active&&event.key==='Escape'){
      event.stopImmediatePropagation();
      hide();
    }
  },true);
  window.addEventListener('scroll',hide,true);
  window.addEventListener('resize',hide);
  window.addEventListener('blur',hide);
})();
