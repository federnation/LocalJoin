'use strict'
const {spawn}=require('node:child_process'),path=require('node:path')
const {valid}=require('./privacy.cjs')
const id='LocalJoin/Protected-Qwen2.5-0.5B-Q4_K_M'
const check=x=>{if(!x)throw Error('Protected worker unavailable')}
class Gateway{
 constructor(){this.phase='Off';this.ready=false}
 available(model){check(model===id&&this.ready&&!this.pending&&this.child)}
 async start(policy){
  check(!this.child&&process.platform==='win32'&&policy?.allowed('target'))
  this.phase='Verifying and loading Qwen2.5'
  const child=this.child=spawn(path.join(process.env.SystemRoot,'System32','wsl.exe'),['-d','Debian','--exec','/bin/bash','start-linux.sh','--worker99',policy.security.enabled?'scan':'off'],{cwd:__dirname,windowsHide:true,stdio:['pipe','pipe','ignore']})
  const fail=()=>{if(child===this.child)this.stop('Stopped · check Debian, isolation and Qwen2.5')}
  child.on('error',fail);child.once('exit',fail);child.stdin.on('error',fail)
  let buf=''
  child.stdout.setEncoding('utf8').on('data',part=>{
   if(child!==this.child)return
   try{
    buf+=part;check(this.pending&&Buffer.byteLength(buf)<=65536)
    if(!buf.includes('\n'))return
    check(buf.indexOf('\n')===buf.length-1)
    const result=this.ready?valid(JSON.parse(buf),8192):buf.trim()
    if(!this.ready)check(result==='READY')
    const p=this.pending;this.pending=null;clearTimeout(p.timer);buf='';p.resolve(result)
   }catch{fail()}
  })
  await this.wait()
  check(child===this.child);this.phase='Ready · offline CPU';this.ready=true
 }
 wait(){
  return new Promise((resolve,reject)=>{
   this.pending={resolve,reject,timer:setTimeout(()=>this.stop('Worker timed out'),this.ready?300000:780000)}
  })
 }
 async ask(model,text){
  this.available(model)
  const frame=JSON.stringify(valid(text))+'\n',reply=this.wait()
  this.child.stdin.write(frame)
  return reply
 }
 stop(reason='Off'){
  const c=this.child,p=this.pending
  this.phase=reason;this.child=null;this.pending=null;this.ready=false
  if(p){clearTimeout(p.timer);p.reject(Error('Worker stopped'))}
  if(c){c.stdin.end();c.kill()}
 }
 state(){return {id,phase:this.phase,ready:this.ready,started:!!this.child,busy:!!this.pending}}
}
module.exports={Gateway,id}
