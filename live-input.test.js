'use strict';
const assert=require('node:assert/strict');
const open=require('./live-input');
function setup(staleAfterMs){
  const permission=Promise.withResolvers();
  const log={loss:[],packets:[],now:0,closed:0,stopped:0};
  const track={readyState:'live',label:'Test line',stop(){log.stopped++}};
  const stream={getTracks:()=>[track],getAudioTracks:()=>[track]};
  function connect(next){return next}
  const host={
    navigator:{mediaDevices:{getUserMedia(options){log.options=options;return permission.promise}}},
    performance:{now:()=>log.now},
    setInterval(fn){log.poll=fn;return 1},
    clearInterval(){log.poll=null},
    AudioContext:class{
      constructor(){log.context=this}
      state='running';
      sampleRate=48000;
      audioWorklet={addModule:async()=>{}};
      async resume(){}
      async close(){log.closed++}
      createMediaStreamSource(input){assert.equal(input,stream);return {connect}}
      createGain(){return log.mute={connect,gain:{value:1}}}
    },
    AudioWorkletNode:class{
      port={postMessage:value=>log.frames=value};
      connect=connect;
      constructor(ctx,name,options){
        assert.equal(name,'stream-capture');
        assert.equal(options.processorOptions.silent,true);
        log.initialFrames=options.processorOptions.frames;
        log.node=this;
      }
    }
  };
  const session=open({staleAfterMs,deviceId:'line',moduleURL:'test',onData:data=>log.packets.push(data),
    onLoss:reason=>log.loss.push(reason)},host);
  return {session,track,log,allow:()=>permission.resolve(stream),deny:()=>permission.reject(Error('Denied'))};
}
(async()=>{
  // The unified desk has a shorter freshness window than rehearsal.
  for(const started of [false,true])for(const first of ['timer','packet']){
    const {session,log,allow}=setup(require('./desk-live').staleAfterMs);
    allow();await session.ready;
    const send=log.node.port.onmessage;
    if(started){
      log.now=349;
      send({data:1});
    }
    log.now+=350;
    if(first==='timer')log.poll();
    send({data:2});
    send({data:3});
    assert.deepEqual(log.packets,started?[1]:[]);
    assert.deepEqual(log.loss,['Audio stalled. Reconnect in Setup.']);
    assert.equal(log.closed,1);
    assert.equal(log.stopped,1);
  }
  const pending=setup();
  pending.session.close();
  pending.allow();
  await pending.session.ready;
  assert.equal(pending.log.stopped,1);
  assert.equal(pending.log.node,undefined);
  const changed=setup();
  changed.session.setFrames(256);
  changed.allow();
  await changed.session.ready;
  assert.equal(changed.log.initialFrames,256);
  changed.session.setFrames(512);
  changed.session.setFrames(12);
  assert.equal(changed.log.frames,512);
  changed.session.close();
  changed.session.setFrames(256);
  assert.equal(changed.log.frames,512);
  const denied=setup();
  denied.deny();
  await assert.rejects(denied.session.ready,/Denied/);
  assert.equal(denied.log.closed,1);
  // After a busy main thread, a queued packet may run before the timer.
  // It must not revive expired input, even on the very first delivery.
  for(const started of [false,true]){
    const {session,log,allow}=setup();
    log.now=5000; // Time waiting for permission is outside the watchdog.
    allow();
    await session.ready;
    const send=log.node.port.onmessage,poll=log.poll;
    if(started){
      log.now+=2000;
      send({data:0}); // The exact boundary is valid, including silence.
      assert.deepEqual(log.packets,[0]);
    }
    log.now+=2001;
    send({data:1});
    send({data:2});
    poll();
    assert.deepEqual(log.packets,started?[0]:[]);
    assert.deepEqual(log.loss,['Audio packets stopped.']);
    assert.equal(log.closed,1);
    assert.equal(log.stopped,1);
    assert.equal(log.poll,null);
  }
  // An interrupted context can still have a live, unmuted input track.
  for(const state of ['interrupted','suspended','closed'])for(const first of ['event','packet','timer']){
    const {session,log,allow}=setup(350);
    allow();
    await session.ready;
    const send=log.node.port.onmessage,notify=log.context.onstatechange;
    send({data:1});
    log.now=10;
    log.context.state=state;
    if(first==='timer')log.poll();
    if(first==='event')notify();
    send({data:2});
    notify();
    assert.deepEqual(log.packets,[1]);
    assert.deepEqual(log.loss,['Audio processing interrupted. Reconnect in Setup.']);
    assert.equal(log.context.onstatechange,null);
    assert.equal(log.stopped,1);
    assert.equal(log.closed,1);
    assert.equal(log.poll,null);
  }
  // The device state may already have changed when a packet, timer
  // or setup continuation runs ahead of the corresponding event.
  for(const loss of ['mute','ended','disabled'])for(const first of ['setup','packet','timer']){
    const {session,log,allow,track}=setup();
    allow();
    if(first==='setup')await Promise.resolve();
    else await session.ready;
    assert.equal(typeof track.onended,'function');
    if(loss==='disabled')track.enabled=false;
    else if(loss==='mute')track.muted=true;
    else track.readyState='ended';
    if(first==='setup'){
      assert.equal(await session.ready,undefined);
      assert.equal(log.node,undefined);
    }else{
      const send=log.node.port.onmessage;
      if(first==='timer')log.poll();
      else send({data:1});
      assert.equal(log.closed,1);
      send({data:2});
    }
    if(loss!=='disabled')track['on'+loss]();
    assert.deepEqual(log.loss,[loss==='disabled'?'Audio input disabled. Reconnect in Setup.':
      loss==='mute'?'Input muted by the device.':'Input disconnected.']);
    assert.deepEqual(log.packets,[]);
    assert.equal(log.stopped,1);
    assert.equal(log.closed,1);
    assert.equal(log.poll??null,null);
  }
  for(const trigger of ['ended','mute','timeout','processorerror']){
    const {session,track,log,allow}=setup();
    allow();
    assert.equal(await session.ready,'Test line');
    assert.equal(session.rate,48000);
    assert.equal(log.options.video,false);
    assert.deepEqual(log.options.audio.deviceId,{exact:'line'});
    assert.equal(log.mute.gain.value,0);
    const send=log.node.port.onmessage;
    log.now=1900;
    send({data:1});
    log.now=3100;
    log.poll();
    assert.equal(log.loss.length,0);
    if(trigger==='timeout'){log.now=4000;log.poll()}
    else if(trigger==='processorerror')log.node.onprocessorerror();
    else track['on'+trigger]();
    track.onended();
    session.close();
    send({data:2});
    assert.deepEqual(log.packets,[1]);
    assert.equal(log.loss.length,1);
    assert.equal(log.stopped,1);
    assert.equal(log.closed,1);
    assert.equal(log.poll,null);
  }
  console.log('Live audio selection, mute, release, permission races, lost packets and processor errors passed');
})().catch(error=>{console.error(error);process.exitCode=1});
