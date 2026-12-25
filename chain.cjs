'use strict'
// A fixed route per listener. B has only B's private key and no inference protocol.
const tls=require('node:tls'),net=require('node:net')
const {X509Certificate,randomUUID}=require('node:crypto')
const {once}=require('node:events')
const {guard,valid}=require('./privacy.cjs')
const pin=cert=>new X509Certificate(cert).fingerprint256
function requireOK(ok){if(!ok)throw Error('Route unavailable')}
function route(c){
 requireOK(c.enabled===true&&typeof c.approved==='function'&&c.approved()===true)
 const pins=[c.origin,c.relay,c.target].map(pin)
 requireOK(new Set(pins).size===3)
 requireOK(['Home','Office','Team'].includes(c.profile))
 return (c.scope?c.scope+'/':'')+c.profile+'/'+pins.join('/')
}
function host(c,h){
 requireOK(h==='127.0.0.1'||(c.privateNetwork===true&&net.isIPv4(h)&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)))
 return h
}
function watch(s){
 s.on('error',()=>s.destroy())
 const t=setTimeout(()=>s.destroy(),420000)
 s.once('close',()=>clearTimeout(t))
 return s
}
const base=(id,cert)=>({key:id.key,cert:id.cert,ca:[cert],minVersion:'TLSv1.3',rejectUnauthorized:true})
function listen(id,cert,fn){
 const server=tls.createServer({...base(id,cert),requestCert:true,handshakeTimeout:6000},s=>{
  watch(s)
  if(!s.authorized||s.getPeerCertificate().fingerprint256!==pin(cert))return s.destroy()
  Promise.resolve().then(()=>fn(s)).catch(()=>s.destroy())
 })
 server.maxConnections=8
 return server
}
async function dial(id,cert,opts){
 const s=watch(tls.connect({...base(id,cert),...opts,servername:'worker.link.invalid',
  checkServerIdentity:(name,x)=>x.fingerprint256===pin(cert)?tls.checkServerIdentity(name,x):Error('Identity mismatch')}))
 const timeout=setTimeout(()=>s.destroy(Error('Handshake timeout')),8000)
 try{
  await once(s,'secureConnect')
  requireOK(s.authorized&&s.getPeerCertificate().fingerprint256===pin(cert))
  return s
 }catch(e){s.destroy();throw e}finally{clearTimeout(timeout)}
}
function address(c,remote){
 requireOK(Number.isInteger(remote.port)&&remote.port>0&&remote.port<=65535)
 return {host:host(c,remote.host),port:remote.port,...(c.privateNetwork?{localAddress:host(c,c.host)}:{})}
}
async function bind(c,server){
 const port=c.port??0
 requireOK(Number.isInteger(port)&&port>=0&&port<=65535)
 if(c.binding)return c.binding.ports.take(host(c,c.host),c.binding.endpoint,server)
 server.listen(port,host(c,c.host??'127.0.0.1'))
 await once(server,'listening')
 return server
}
async function relay(c,id,target){
 const key=route(c),addr=address(c,target)
 requireOK(pin(id.cert)===pin(c.relay))
 return bind(c,listen(id,c.origin,async a=>{
  requireOK(route(c)===key)
  const b=await dial(id,c.target,addr)
  if(a.destroyed)return b.destroy()
  a.once('close',()=>b.destroy());b.once('close',()=>a.destroy())
  // Forward only opaque inner TLS records to the locally configured target.
  const timer=setInterval(()=>{try{requireOK(route(c)===key)}catch{a.destroy();b.destroy()}},500)
  a.once('close',()=>clearInterval(timer))
  c.seen91?.()
  a.pipe(b).pipe(a)
 }))
}
function read(s){
 return new Promise((resolve,reject)=>{
  let n=0,parts=[]
  const fail=()=>{s.destroy();reject(Error('Incomplete or invalid frame'))}
  s.once('close',fail)
  function data(b){
   n+=b.length
   if(n>65536)return fail()
   parts.push(b)
   if(b.includes(10)){
    s.off('data',data);s.off('close',fail);s.pause()
    try{resolve(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts))))}catch{fail()}
   }
  }
  s.on('data',data)
 })
}
function frame(q,key,field){
 requireOK(q&&Object.keys(q).sort().join()===['id','route','v',field].sort().join()&&
  q.route===key&&q.v===70&&typeof q.id==='string'&&/^[0-9a-f-]{36}$/.test(q.id))
}
async function destination(c,id,run,screen=guard()){
 const key=route(c)
 requireOK(pin(id.cert)===pin(c.target))
 let busy=false
 const inner=listen(id,c.origin,async s=>{
  const g=c.guard97
  let q,note,probe
  try{
   q=await read(s)
   probe=q.probe===true;note=Object.hasOwn(q,'note')
   frame(q,key,probe?'probe':note?'note':'prompt')
   if(!probe)valid(note?q.note:q.prompt)
  }catch(e){g?.reject('Invalid request');throw e}
  g?.enter(q,note,probe)
  if(probe){
   requireOK(route(c)===key&&typeof c.metrics==='function')
   c.seen91?.()
   s.end(JSON.stringify({v:70,id:q.id,route:key,metrics:await c.metrics()})+'\n')
   return
  }

  if(note)requireOK(typeof c.receive==='function')
  requireOK(!busy&&route(c)===key)
  busy=true
  try{
   const raw=valid(note?q.note:q.prompt)
   if(g){
    try{await require('./security97.cjs').isolate(raw)}
    catch(e){g.reject('Text filter refused');throw e}
    requireOK(g.permit(note)&&route(c)===key)
   }
   const prompt=await screen(raw)
   if(g){requireOK(g.permit(note));g.admit()}
   requireOK(!s.destroyed&&route(c)===key)
   if(note){
    c.receive(valid(prompt))
    s.end(JSON.stringify({v:70,id:q.id,route:key,accepted:true})+'\n')
    return
   }
   const result=await run(valid(prompt))
   requireOK(!g||g.permit(false))
   const text=await screen(valid(result,8192),8192)
   requireOK(!g||g.permit(false))
   requireOK(route(c)===key)
   s.end(JSON.stringify({v:70,id:q.id,route:key,text:valid(text,8192)})+'\n')
  }finally{busy=false}
 })
 return bind(c,listen(id,c.relay,s=>{
  requireOK(route(c)===key)
  inner.emit('connection',s)
 }))
}
async function exchange(c,id,next,prompt,screen,probe,note=false){
 const key=route(c),addr=address(c,next)
 requireOK(pin(id.cert)===pin(c.origin))
 const text=probe?null:valid(await screen(valid(prompt)))
 requireOK(route(c)===key)
 const outer=await dial(id,c.relay,addr)
 try{
  const s=await dial(id,c.target,{socket:outer})
  const request=randomUUID()
  requireOK(route(c)===key)
  s.write(JSON.stringify({v:70,id:request,route:key,...(probe?{probe:true}:note?{note:text}:{prompt:text})})+'\n')
  const result=await read(s)
  frame(result,key,probe?'metrics':note?'accepted':'text')
  requireOK(result.id===request&&route(c)===key)
  if(probe)return result.metrics
  if(note){requireOK(result.accepted===true);return true}
  const reply=valid(await screen(valid(result.text,8192),8192),8192)
  requireOK(route(c)===key)
  return reply
 }finally{outer.destroy()}
}
const send=(c,id,next,prompt,screen=guard())=>exchange(c,id,next,prompt,screen,false)
const probe=(c,id,next)=>exchange(c,id,next,null,null,true)
module.exports={listen,dial,read,bind,note:(c,id,next,text,screen)=>exchange(c,id,next,text,screen,false,true),send,relay,destination,probe}
