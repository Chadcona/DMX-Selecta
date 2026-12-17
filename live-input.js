'use strict';
// One explicit capture request. The caller can cancel even while a browser
// permission prompt is open. A late result must release every track.
function openLiveInput({deviceId,moduleURL,onData,onLoss},host=window){
  const ctx=new host.AudioContext();
  let stream,node,timer,closed=false,lastPacket=null;
  function close(){
    if(closed)return;
    closed=true;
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
    node=new host.AudioWorkletNode(ctx,'stream-capture',{outputChannelCount:[2],processorOptions:{silent:true}});
    node.onprocessorerror=()=>lose('Audio processor stopped.');
    node.port.onmessage=({data})=>{
      if(closed)return;
      lastPacket=host.performance.now();
      onData(data);
    };
    // The worklet emits silence. A zero gain also isolates the output.
    const mute=ctx.createGain();
    mute.gain.value=0;
    ctx.createMediaStreamSource(stream).connect(node).connect(mute).connect(ctx.destination);
    const startTime=host.performance.now();
    timer=host.setInterval(()=>{
      if(host.performance.now()-(lastPacket??startTime)>2000)lose('Audio packets stopped.');
    },250);
    return track.label||'Live input';
  }
  const ready=start().catch(error=>{close();throw error});
  return {ready,close,rate:ctx.sampleRate};
}
if(typeof module!=='undefined')module.exports=openLiveInput;
