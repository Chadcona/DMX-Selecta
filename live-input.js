'use strict';
// One explicit capture request. The caller can cancel even while a browser
// permission prompt is open. A late result must release every track.
function openLiveInput({deviceId,moduleURL,onData,onLoss,frames=512,staleAfterMs=Infinity},host=window){
  const ctx=new host.AudioContext();
  let stream,node,timer,closed=false;
  function close(){
    if(closed)return;
    closed=true;
    ctx.onstatechange=null;
    host.clearInterval(timer);
    if(node)node.port.onmessage=null;
    stream?.getTracks().forEach(track=>track.stop());
    ctx.close().catch(()=>{});
  }
  function lose(reason){
    if(closed)return;
    close();
    onLoss(reason);
  }
  const audio={channelCount:{ideal:2},echoCancellation:false,noiseSuppression:false,autoGainControl:false};
  if(deviceId)audio.deviceId={exact:deviceId};
  // Track flags can change before their events run. Don't accept a
  // queued attack while waiting for the browser's loss notification.
  function available(track){
    if(closed)return false;
    // A packet can beat the statechange event during an OS interruption.
    if(ctx.state!=='running')lose('Audio processing interrupted. Reconnect in Setup.');
    else if(!track||track.readyState!=='live')lose('Input disconnected.');
    else if(track.enabled===false)lose('Audio input disabled. Reconnect in Setup.');
    else if(track.muted)lose('Input muted by the device.');
    return !closed;
  }
  async function start(){
    const capture=host.navigator.mediaDevices.getUserMedia({audio,video:false}).then(result=>{
      if(closed)result.getTracks().forEach(track=>track.stop());
      else{
        stream=result;
        const track=stream.getAudioTracks()[0];
        if(!track||track.readyState!=='live'||track.muted)throw Error('Input unavailable');
        track.onended=()=>lose('Input disconnected.');
        track.onmute=()=>lose('Input muted by the device.');
      }
    });
    await Promise.all([capture,ctx.resume(),ctx.audioWorklet.addModule(moduleURL)]);
    if(closed)return;
    const track=stream.getAudioTracks()[0];
    if(!available(track))return;
    ctx.onstatechange=()=>available(track);
    node=new host.AudioWorkletNode(ctx,'stream-capture',{outputChannelCount:[2],processorOptions:{silent:true,frames}});
    node.onprocessorerror=()=>lose('Audio processor stopped.');
    // A queued message can run before the watchdog after a main-thread
    // stall. Check the old deadline before letting any packet renew it.
    let lastPacket;
    function active(now){
      if(!available(track))return false;
      const gap=now-lastPacket;
      if(gap<0||gap>=staleAfterMs)lose('Audio stalled. Reconnect in Setup.');
      else if(gap>2000)lose('Audio packets stopped.');
      return !closed;
    }
    node.port.onmessage=({data})=>{
      const now=host.performance.now();
      if(!active(now))return;
      lastPacket=now;
      onData(data);
    };
    // The worklet emits silence. A zero gain also isolates the output.
    const mute=ctx.createGain();
    mute.gain.value=0;
    ctx.createMediaStreamSource(stream).connect(node).connect(mute).connect(ctx.destination);
    lastPacket=host.performance.now();
    timer=host.setInterval(()=>active(host.performance.now()),250);
    return track.label||'Live input';
  }
  const ready=start().catch(error=>{close();throw error});
  function setFrames(value){
    if(closed||(value!==256&&value!==512))return;
    frames=value;
    node?.port.postMessage(value);
  }
  return {ready,close,setFrames,rate:ctx.sampleRate};
}
if(typeof module!=='undefined')module.exports=openLiveInput;
