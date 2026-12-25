'use strict'
// A pending listener drops every connection. Only verified cards and explicit
// approval can attach an existing mutually authenticated TLS server.
const net=require('node:net'),{once}=require('node:events'),{randomUUID}=require('node:crypto')
function check(ok){if(!ok)throw Error('Port unavailable. Create and review fresh cards.')}
function valid(n){return Number.isInteger(n)&&n>=1024&&n<=65535&&![1234,11434,8000].includes(n)}
function verify(endpoint,receives){
 check(endpoint&&endpoint.version===84&&typeof endpoint.id==='string'&&/^[a-f0-9-]{36}$/.test(endpoint.id))
 check(receives?valid(endpoint.port):endpoint.port===0)
 return endpoint.port
}
class Ports{
 constructor(allowed){this.allowed=allowed;this.pending=new Map();this.generation=0}
 clear(prefix=''){
  this.generation++
  for(const [key,r] of this.pending)if(key.startsWith(prefix))this.release(key,r)
 }
 release(key,r){
  if(this.pending.get(key)!==r)return
  this.pending.delete(key);clearTimeout(r.timer);r.server?.close()
 }
 prune(){for(const [key,r] of this.pending)if(r.end<=Date.now()||!this.allowed(r.host))this.release(key,r)}
 async reserve(key,host,preferred,ms=3600000){
  check(this.allowed(host)&&(!preferred||valid(preferred)))
  const gen=this.generation,old=this.pending.get(key)
  if(old)this.release(key,old)
  const endpoint={version:84,id:randomUUID(),port:0}
  if(!preferred)return endpoint
  check(this.pending.size<8)
  const r={host,endpoint,end:Date.now()+ms}
  this.pending.set(key,r)
  try{
   for(const port of [preferred,0]){
    const server=net.createServer(socket=>{
     if(!r.tls||Date.now()>=r.end||!this.allowed(host))return socket.destroy()
     r.tls.emit('connection',socket)
    })
    server.maxConnections=8
    try{
     server.listen(port,host)
     await once(server,'listening')
    }catch(e){
     server.close()
     if(port&&['EADDRINUSE','EACCES'].includes(e.code))continue
     throw e
    }
    r.server=server
    if(gen!==this.generation||this.pending.get(key)!==r){server.close();throw Error('Reservation cancelled')}
    check(this.allowed(host)&&valid(server.address().port))
    endpoint.port=server.address().port
    server.on('error',()=>this.release(key,r))
    r.timer=setTimeout(()=>this.release(key,r),ms).unref()
    return endpoint
   }
   throw Error('No port available')
  }catch(e){this.release(key,r);throw e}
 }
 take(host,endpoint,tls){
  this.prune()
  verify(endpoint,true)
  const entry=[...this.pending].find(([,x])=>x.endpoint.id===endpoint.id)
  check(entry)
  const [key,r]=entry
  check(r.server?.listening&&host===r.host&&r.server.address().port===endpoint.port)
  clearTimeout(r.timer);this.pending.delete(key)
  r.tls=tls
  return r.server
 }
}
module.exports={Ports,verify,valid}