'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {catalog,check,safe,local,remote,transfer}=require('./catalog83.cjs')
class Downloads{
 constructor(owner){this.owner=owner;this.message='Choose a file and check compatibility.'}
 partial(m){
  const t=path.join(this.owner.root,m.file),p=t+'.part',r=p+'.origin'
  try{
   if(fs.existsSync(t)||!fs.existsSync(r)||fs.statSync(safe(r)).size>128||fs.readFileSync(r,'utf8')!==m.sha)return
   const bytes=fs.existsSync(p)?fs.statSync(safe(p)).size:0
   if(bytes<=m.size)return bytes
  }catch{}
 }
 state(){
  return {id:this.id,active:!!this.active,phase:this.phase,message:this.message,speed:this.speed,bytes:this.bytes||0,preview:this.preview,paused:catalog.flatMap(m=>{
   if(this.active&&this.id===m.id)return []
   const bytes=this.partial(m)
   return bytes===undefined?[]:[{id:m.id,bytes}]
  })}
 }
 pause(){this.active?.abort()}
 async command(q){
  const a=q.action,owner=this.owner,context=q.context??8192
  if(a==='pause'){this.pause();return this.state()}
  if(this.active)return {error:'One transfer at a time.'}
  const m=catalog.find(x=>x.id===q.id)
  if(!m||owner.job&&owner.action!=='ask')return {error:'Finish the current library operation first.'}
  const controller=this.active=new AbortController(),s=controller.signal
  this.speed=0;this.id=m.id;this.bytes=this.partial(m)??0
  this.phase='checking';this.message='Checking model and runtime…'
  try{
   check(!owner.pending101?.has(m.id)&&!owner.records.has(m.id),'Already in the library. Use Model Manager.')
   owner.security.preflight(m.size)
   const info=owner.resources(m,true,context)
   await owner.worker.ready();s.throwIfAborted()
   if(a==='check'){
    this.preview=null
    await remote(m,s);s.throwIfAborted()
    this.preview={id:m.id,context,nonce:crypto.randomUUID(),expires:Date.now()+600000}
    this.message='Compatible (preflight only) · '+info;this.phase='ready'
   }else{
    check(q.confirm===true,'Select Download or Resume to confirm.')
    if(a==='resume'){
     check(this.partial(m)!==undefined,'No verified partial download found.')
     await remote(m,s);s.throwIfAborted();owner.resources(m,true,context)
    }else check(a==='download'&&this.preview?.id===m.id&&this.preview.context===context&&this.preview.nonce===q.nonce&&Date.now()<this.preview.expires,'Run preflight and confirm first.')
    owner.resources(m,true,context);this.preview=null;this.phase='running';this.message='Downloading'
    const start=Date.now(),offset=this.bytes
    const p=await transfer(m,owner.root,s,n=>{
     this.bytes=n
     this.speed=(n-offset)/Math.max(1,(Date.now()-start)/1000)
     if(n===m.size){this.phase='verifying';this.message='Verifying SHA-256'}
    })
    check(local(p)===m,'Unexpected model header')
    {
     if(owner.security.enabled)await owner.security.inspect(p,s,msg=>this.message=msg)
     this.message='Checking model integrity'
     await require('./catalog83.cjs').verify(p,m,s);s.throwIfAborted()
    }
    owner.records.set(m.id,p)
    try{owner.save()}catch(e){owner.records.delete(m.id);throw e}
    this.phase='complete';this.message='Verified and registered. Choose Load when ready.'
   }
  }catch(e){
   this.preview=null
   this.phase=this.partial(m)!==undefined?'paused':'stopped'
   this.message=s.aborted?(this.phase==='paused'?'Paused · progress saved':'Check stopped'):
    (/Unsupported/.test(e.message)?'Unsupported':'Unverified')+' · '+(e.code?'Check connection and storage.':e.message.slice(0,160))
   return {error:this.message}
  }finally{this.active=null}
  return this.state()
 }
}
module.exports={Downloads}