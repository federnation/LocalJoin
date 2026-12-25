'use strict'
const {identity,ips,networks}=require('./routes.cjs')
const {listen,dial,bind}=require('./chain.cjs')
const {createHash,X509Certificate}=require('node:crypto')
const {run,guest,verify}=require('./split76.cjs')
const loop='127.0.0.1',port=19777
function check(ok){if(!ok)throw Error('Pairing or session refused')}
function available(host){return host===loop||ips().includes(host)}
async function invitation(host,platform=process.platform){
 const ports=new (require('./ports84.cjs').Ports)(available)
 const endpoint=await ports.reserve('test',host,platform==='linux'?port:0,300000)
 try{return {...ticket(host,platform,endpoint),ports}}catch(e){ports.clear();throw e}
}
function ticket(host,platform=process.platform,endpoint){
 check(available(host)&&['win32','linux'].includes(platform))
 const id=identity(),end=Date.now()+300000
 const card=Buffer.from(JSON.stringify({v:endpoint?84:78,endpoint,host,platform,end,cert:id.cert})).toString('base64url')
 return {endpoint,id,host,platform,end,card}
}
function review(me,raw){
 check(typeof raw==='string'&&raw.length>50&&raw.length<4096&&/^[\w-]+$/.test(raw))
 const peer=JSON.parse(Buffer.from(raw,'base64url').toString())
 if(me.endpoint)require('./ports84.cjs').verify(peer.endpoint,peer.platform==='linux')
 check(peer.v===(me.endpoint?84:78)&&peer.platform===(me.platform==='win32'?'linux':'win32'))
 check(available(me.host)&&Number.isSafeInteger(peer.end)&&Math.min(me.end,peer.end)>Date.now()&&peer.end<=Date.now()+330000)
 check(require('node:net').isIPv4(peer.host))
 check(me.host===loop?peer.host===loop:peer.host!==me.host&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(peer.host))
 const cert=new X509Certificate(peer.cert)
 check(cert.toString().trim()===peer.cert.trim()&&cert.fingerprint256!==new X509Certificate(me.id.cert).fingerprint256)
 const digest=createHash('sha256').update([me.card,raw].sort().join('.')).digest('hex')
 return {port:me.endpoint?(me.platform==='linux'?me.endpoint.port:peer.endpoint.port):port,host:peer.host,cert:peer.cert,end:Math.min(me.end,peer.end),digest,code:digest.slice(0,20).match(/.{4}/g).join(' ')}
}
async function *frames(s){
 let buf=''
 for await(const chunk of s.iterator({destroyOnReturn:false})){
  buf+=chunk.toString('utf8')
  check(buf.length<=16384)
  const n=buf.indexOf('\n')
  if(n<0)continue
  check(n===buf.length-1)
  yield buf.slice(0,n)
  buf=''
 }
 throw Error('Disconnected')
}
function channel(s,reserve,live){
 const lines=frames(s)
 s.setNoDelay(true);s.setTimeout(45000,()=>s.destroy())
 return {lines,reserve,live:()=>live()&&!s.destroyed,
  send:x=>s.write(JSON.stringify(x)+'\n'),
  async read(line){
   check(live()&&!s.destroyed)
   if(line!==undefined)s.write(line+'\n')
   const item=await lines.next()
   check(!item.done&&live())
   return item.value
  },
  close:async()=>s.destroy()}
}
function session(me,raw,digest,reserve=3072){
 const peer=review(me,raw)
 check(digest===peer.digest)
 let socket,server,closed=false,reject,accepted=false
 const live=()=>!closed&&Date.now()<peer.end&&available(me.host)
 function stop(){
  if(closed)return
  closed=true;me.ports?.clear();clearTimeout(timer);clearInterval(refresh);server?.close();socket?.destroy();reject?.(Error('Cancelled'))
 }
 const timer=setTimeout(stop,Math.max(1,peer.end-Date.now()))
 const refresh=setInterval(async()=>{if(me.host!==loop)await networks();if(!live())stop()},9000)
 async function serve(ready=()=>{}){
  try{
   check(me.platform==='linux'&&live())
   await verify()
   check(live())
   await new Promise((ok,no)=>{
    reject=no
    server=listen(me.id,peer.cert,async s=>{
     if(!live()||accepted||s.remoteAddress!==peer.host)return s.destroy()
     accepted=true;socket=s;server.close()
     try{
      const wire=channel(s,reserve,live)
      check(await wire.read()===digest)
      await guest(wire)
      await new Promise(resolve=>s.end(resolve))
      ok()
     }catch(e){no(e)}
    })
    server.on('error',no)
    bind({host:me.host,privateNetwork:true,port:peer.port,binding:me.ports?{ports:me.ports,endpoint:me.endpoint}:null},server).then(bound=>{server=bound;if(!live())server.close();else ready()},no)
   })
  }finally{stop()}
 }
 async function start(sample,progress,mode){
  try{
   check(me.platform==='win32'&&live())
   socket=await dial(me.id,peer.cert,{host:peer.host,localAddress:me.host,port:peer.port})
   check(live())
   socket.write(digest+'\n')
   const result=await run(sample,false,progress,channel(socket,reserve,live),mode)
   return {...result,peer:peer.host,sharedRam:me.host===loop?true:null}
  }finally{stop()}
 }
 return {serve,start,stop,port:peer.port}
}
module.exports={invitation,ticket,review,session,frames}
