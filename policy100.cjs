'use strict'
const fs=require('node:fs'),path=require('node:path')
const {id}=require('./gateway99.cjs'),{model}=require('./engine.cjs')
const HOUR=3600000,MAX=72*HOUR
function check(ok){if(!ok)throw Error('Cell admission refused')}
function fresh(a,now=Date.now()){return !!a&&a.v===104&&a.malwareScan===false&&!('db' in a)&&Number.isSafeInteger(a.checked)&&a.checked>0&&a.checked<=now+60000&&now-a.checked<=HOUR+90000}
function definitions(dir){
 for(const name of ['main','bytecode','daily']){
  const file=['cld','cvd'].map(ext=>path.join(dir,name+'.'+ext)).find(f=>fs.existsSync(f))
  check(file&&fs.lstatSync(file).isFile())
  const b=Buffer.alloc(512),fd=fs.openSync(file,'r')
  try{check(fs.readSync(fd,b)===512)}finally{fs.closeSync(fd)}
  const fields=b.toString('ascii').trim().split(':')
  check(fields[0]==='ClamAV-VDB')
  if(name==='daily'){
   const version=Number(fields[2]),stamp=1000*Number(fields[8])
   check(Number.isSafeInteger(version)&&version>0&&Number.isSafeInteger(stamp)&&stamp>0)
   return {version,stamp}
  }
 }
}
class Policy{
 constructor(r){this.r=r;this.security=r.security;this.checked=0;this.platform=process.platform;this.mode=process.platform==='win32'?'native':process.env.LJ_MODE;this.problem='Checking platform'}
 async init(){this.refresh();this.security.log(this.problem||'Platform checked · optional scanning off')}
 refresh(){this.checked=Date.now();this.problem=(this.platform==='win32'&&this.mode==='native'||this.platform==='linux'&&['private','connected'].includes(this.mode))?'':'Use the desktop launcher'}
 healthy(){return !this.problem&&this.checked>0&&Date.now()-this.checked<90000&&Date.now()>=this.checked}
 network(){return this.healthy()&&!this.security.locked&&['native','connected'].includes(this.mode)}
 allowed(role){return this.network()&&(role==='relay'||!!this.r.service)}
 issue(role,offered){
  check(this.allowed(role))
  const worker=role==='target'?(offered===id?'private':!offered||offered===model?'dee':'denied'):'none'
  check(worker!=='denied')
  if(role==='target'){
   check(this.platform==='win32')
   if(worker==='private')this.r.gateway.available(id)
   else check(this.r.engine.ready&&!this.r.gateway.child)
  }
  return {v:104,role,worker,mode:this.mode,malwareScan:false,checked:this.checked}
 }
 verify(card){
  const a=card.admission100,now=Date.now()
  check(fresh(a,now)&&a.role===card.role)
  check(['native','connected'].includes(a.mode))
  if(card.role==='target')check(a.mode==='native'&&((card.model===id&&a.worker==='private'&&!card.notes)||(card.model===model&&a.worker==='dee')))
  else check(a.worker==='none')
  if(card.mine)check(this.allowed(card.role)&&a.mode===this.mode)
  return true
 }
 monitor(core){
  this.refresh()
  const r=this.r

  if(!this.network()&&(r.rows.length||r.hosting.length||core.links.length||r.gateway.child)||!r.service&&(r.rows.length||r.hosting.some(h=>h.role==='target')||core.links.length||r.gateway.child)){
   r.off();this.security.log('Sharing closed · security requirements changed')
  }
 }
 state(){
  return {version:104,healthy:this.healthy(),network:this.network(),screened:!!this.r.service,mode:this.mode,problem:this.problem,malwareScan:false,checked:this.checked}
 }
}
module.exports={Policy,fresh,definitions}