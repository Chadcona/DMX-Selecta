'use strict';
const http=require('node:http'),udp=require('node:dgram'),os=require('node:os');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const Bench=require('./bench-core');
const host='127.0.0.1:8794',origin='http://'+host;
function packet(slots,universe,sequence){
  if(!Number.isInteger(universe)||universe<1||universe>32768||slots.length!==512)throw Error('Invalid universe');
  const data=Buffer.alloc(530);
  data.write('Art-Net',0);
  data.writeUInt16LE(0x5000,8);
  data.writeUInt16BE(14,10);
  data[12]=sequence;
  data.writeUInt16LE(universe-1,14);
  data.writeUInt16BE(512,16);
  data.set(slots,18);
  return data;
}
function localAddress(ip,interfaces=Object.values(os.networkInterfaces()).flat()){
  const number=s=>s.split('.').reduce((n,v)=>n*256+Number(v),0);
  if(typeof ip!=='string'||!Bench.privateNode(ip))
    throw Error('Enter the private IPv4 address of the node.');
  const a=number(ip);
  if(interfaces.some(i=>i.address===ip))throw Error('Choose the node address, not the Mac.');
  for(const i of interfaces){
    if(i.internal||i.family!=='IPv4')continue;
    const mask=number(i.netmask);
    if((a&mask)!==(number(i.address)&mask))continue;
    if(!(a&~mask)||(a&~mask)===~mask)continue;
    return i.address;
  }
  throw Error('No matching local subnet. Check Ethernet and the node IP.');
}
function sender(send,now=()=>performance.now()){
  let active=null,sequence=0;
  function write(slots){
    const data=packet(slots,active.universe,sequence=sequence%255+1);
    send(data,active.ip);
  }
  function dark(){
    if(!active)return;
    active.key=null;active.remaining=6;
    write(new Uint8Array(512));
  }
  function tick(){
    if(!active)return;
    if(active.key&&now()>=active.deadline){dark();return}
    if(active.key)write(active.slots);
    else if(active.remaining-->0)write(new Uint8Array(512));
    else active=null;
  }
  function arm({ip,universe,patch,approved}){
    if(active)throw Error('Output busy. Black out and wait one second.');
    if(approved!==true)throw Error('Check the isolated test rig first.');
    const lamps=Bench.patch(patch);
    const slots=new Uint8Array(512);
    packet(slots,universe,1);
    active={ip,universe,lamps,slots,key:crypto.randomUUID(),deadline:now()+400};
    write(slots);
    return active.key;
  }
  function update({key,levels,colour}){
    if(!key||active?.key!==key)throw Error('Output disarmed. Check the rig and re-arm.');
    if(now()>=active.deadline){dark();throw Error('Control heartbeat lost. Re-arm.')}
    if(!Array.isArray(levels)||levels.length!==active.lamps.length||!Array.isArray(colour)||colour.length!==3||
      ![...levels,...colour].every(x=>Number.isFinite(x)&&x>=0&&x<=1)){
      dark();throw Error('Invalid levels. Output disarmed.');
    }
    active.slots=Bench.frame(active.lamps,levels,colour);
    active.deadline=now()+400;
  }
  return {arm,update,dark,tick,busy:()=>!!active};
}
// Keep the socket only for the armed session and its blackout tail.
// A wildcard socket left idle before the first send hit EPIPE on macOS.
function transport(fail,resolve=localAddress,create=()=>udp.createSocket('udp4')){
  let socket;
  function send(data,ip){
    try{
      if(!socket){
        const address=resolve(ip);
        const next=socket=create();
        next.on('error',err=>{if(next===socket)fail(err)});
        next.bind(6454,address);
      }
      const current=socket;
      current.send(data,6454,ip,err=>{if(err&&current===socket)fail(err)});
    }catch(err){fail(err)}
  }
  function close(){
    const old=socket;socket=null;
    try{old?.close()}catch(err){if(err.code!=='ERR_SOCKET_DGRAM_NOT_RUNNING')fail(err)}
  }
  return {send,close};
}
function start(){
  let fault=false;
  function lost(error){
    if(fault)return;
    fault=true;console.error('UDP error. Verify physical blackout.',error.message);
    output.dark();
  }
  const link=transport(lost);
  const output=sender((data,ip)=>{if(!fault)link.send(data,ip)});
  const timer=setInterval(()=>{
    output.tick();
    if(!output.busy())link.close();
  },40);
  const files=['timing.html', 'engine.js', 'timing-lab.js', 'timing-page.js',
    'bench.html', 'bench-core.js', 'mood.js', 'tempo-grid.js', 'reactive.js', 'stream-analysis.js', 'live-input.js', 'desk-live.js', 'bench.js', 'desk-capture.js'];
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'");
    const file=req.url==='/'?'bench.html':req.url.slice(1);
    if(req.headers.host!==host){res.writeHead(403).end();return}
    if(req.method==='GET'&&files.includes(file)){
      res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'text/html; charset=utf-8');
      res.end(fs.readFileSync(path.join(__dirname,file)));return;
    }
    if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json'){
      res.writeHead(403).end();return;
    }
    try{
      let body='';
      for await(const chunk of req){body+=chunk;if(body.length>4096)throw Error('Request too large')}
      const data=JSON.parse(body);
      if(req.url==='/dark')output.dark();
      if(fault)throw Error('UDP fault. Check physical blackout and restart the bench.');
      let result={};
      if(req.url==='/arm'){
        const local=localAddress(data.ip);
        result={key:output.arm(data),local};
      }else if(req.url==='/frame')output.update(data);
      else if(req.url!=='/dark')throw Error('Unknown action');
      res.end(JSON.stringify(result));
    }catch(error){res.writeHead(400).end(JSON.stringify({error:error.message}))}
  });
  server.listen(8794,'127.0.0.1',()=>{
    console.log('Open '+origin+' · simulation by default. No output until armed.');
  });
  function stop(){
    server.close();output.dark();
    setTimeout(()=>{clearInterval(timer);process.exit()},350);
  }
  process.once('SIGINT',stop);process.once('SIGTERM',stop);
}
if(require.main===module)start();
module.exports={packet,localAddress,sender,transport};
