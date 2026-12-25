'use strict'
const {execFile}=require('node:child_process')
const {valid}=require('./privacy.cjs')
const fs=require('node:fs'),path=require('node:path')
const check=x=>{if(!x)throw Error('Security policy refused')}
// Fixed program. Untrusted text is supplied exclusively on stdin.
const filter=String.raw`
if(!process.permission||['fs.read','fs.write','child','worker'].some(k=>process.permission.has(k)))process.exit(2)
let t=''
process.stdin.setEncoding('utf8')
process.stdin.on('data',s=>{t+=s;if(Buffer.byteLength(t)>2048)process.exit(3)})
process.stdin.on('end',()=>{
 if(!t.trim()||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(t))process.exit(4)
 process.stdout.write('accepted')
})`
async function isolate(text){
 valid(text)
 const flag=Number(process.versions.node.split('.')[0])>=22?'--permission':'--experimental-permission'
 return new Promise((resolve,reject)=>{
  const child=execFile(process.execPath,[flag,'--max-old-space-size=32','-e',filter],
   {windowsHide:true,env:process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{},timeout:5000,maxBuffer:4096},
   (err,out)=>!err&&out==='accepted'?resolve():reject(Error('Text isolation failed')))
  child.stdin?.on('error',()=>{});child.stdin?.end(text)
 })
}
function scanner(){
 const win=process.platform==='win32'
 const exe=win?path.join(new (require('./externalScanner104.cjs').Extra)().bin,'clamscan.exe'):fs.existsSync('/security/clamscan')?'/security/clamscan':'/usr/bin/clamscan'
 return {win,exe,available:fs.existsSync(exe),name:'ClamAV'}
}
async function scan(file,signal,tool=scanner(),run=require('node:util').promisify(execFile)){
 try{
  check(tool.available&&path.isAbsolute(file))
  const args=[...(process.env.LJ_MODE?['--database=/definitions','--official-db-only=yes','--fail-if-cvd-older-than=3']:[]),'--max-scantime=0','--max-filesize=2047M','--max-scansize=2047M','--alert-exceeds-max=yes','--',file]
  const {stdout,stderr}=await run(tool.exe,args,{...(tool.exe==='/security/clamscan'?{env:{LD_LIBRARY_PATH:'/security/lib',LC_ALL:'C',PATH:'/usr/bin:/bin'}}:{}),windowsHide:true,timeout:600000,signal,maxBuffer:65536})
  check(!stderr?.trim()&&!/\b(?:skipped|failed|excluded|error|warning)\b/i.test(stdout))
  check(/^Scanned files:\s*1\s*$/m.test(stdout)&&/^Infected files:\s*0\s*$/m.test(stdout))
 }catch{throw Error('Scanner did not confirm a clean result. File blocked.')}
}
class Security{
 constructor(){this.cache=new (require("./cache102.cjs").Cache)();this.extra=new (require("./externalScanner104.cjs").Extra)();this.events=[];this.banned=new Set();this.locked=false;this.tool=scanner();this.enabled=false;this.changing=false;this.notice=""}
 log(event,name='This Cell'){
  this.events.unshift({at:Date.now(),event,name})
  this.events.length=Math.min(32,this.events.length)
 }
 definition(){
  const d=require('./policy100.cjs').definitions(this.tool.win?this.extra.db:'/definitions')
  check(d&&d.stamp<=Date.now()&&Date.now()-d.stamp<72*3600000);return d
 }
 async toggle(on){
  check(typeof on==='boolean'&&!this.changing);this.changing=true;this.notice='';this.last102=null
  try{if(on){check(this.tool.available);if(this.tool.win){this.extra.checkLocal();this.extra.enable()}this.definition()}
   this.enabled=on;this.log('Optional scanning '+(on?'on':'off'))
  }catch{this.notice='Could not enable ClamAV. Check installation and definitions.';throw Error(this.notice)}finally{this.changing=false}
 }
 preflight(size){
  if(!this.enabled)return;this.definition()
  if(this.policy&&!this.policy.healthy())throw Error('Security checks incomplete. See Security.')
  const large=require("./large101.cjs")
  if(size>large.limit){if(!this.policy)throw Error("Large scan limit requires admission checks");large.reserve(size,this.tool.win)}else this.extra.check(size)
  if(process.env.LJ_UPDATE==='failed')throw Error('Check antivirus protection and signature updates, then restart.')
  if(this.tool.win&&(!this.extra.active||this.extra.phase!=='Ready'))throw Error('ClamAV unavailable. Check your separate installation.')
  if(!this.tool.available)throw Error(this.tool.name+' unavailable. Install or repair the scanner and restart LocalJoin.')
 }
 async inspect(p,signal,report,force=false){
  this.preflight(fs.statSync(p).size)
  this.last102=null
  if(!this.enabled)return
  return this.last102=await this.cache.inspect(this,p,signal,report,()=>this.scanFull(p,signal,report),force)
 }
 async scanFull(p,signal,report){
  this.preflight(fs.statSync(p).size)
  signal?.throwIfAborted()
  try{
   const large=require('./large101.cjs')
   if(fs.statSync(p).size>large.limit){await large.inspectLarge(this,p,signal,report);this.log('Pinned SHA-256 and overlapping section checks passed');return}
   if(this.tool.win)await this.extra.inspect(p,signal);else await scan(p,signal,this.tool);this.log('Scanner reported no threats')}
  catch(e){this.log('Model blocked or scan incomplete');throw e}
 }
 target(id,peer,name,notes){
  check(!this.locked&&!this.banned.has(peer))
  const g={id,name,peer,jobs:true,notes:!!notes,canNote:!!notes,blocked:false,strikes:[],recent:[],ids:new Set(),accepted:0}
  g.block=()=>{
   if(g.blocked)return
   g.blocked=true;this.banned.add(peer);this.log('Sender quarantined for this session',name)
  }
  g.reject=reason=>{
   if(g.blocked)return
   const now=Date.now()
   this.log(reason,name)
   g.strikes=g.strikes.filter(t=>now-t<60000);g.strikes.push(now)
   if(g.strikes.length>=3)g.block()
  }
  g.permit=note=>!this.locked&&!g.blocked&&(note?g.notes:g.jobs)
  g.enter=(q,note,probe)=>{
   check(!this.locked&&!g.blocked)
   const now=Date.now()
   g.recent=g.recent.filter(t=>now-t<10000)
   if(g.recent.length>=24){g.reject('Rate limit');check(false)}
   g.recent.push(now)
   if(probe)return
   if(!g.permit(note)){g.reject('Permission denied');check(false)}
   if(g.ids.has(q.id)||g.ids.size>=256){g.reject('Duplicate or exhausted request ID');check(false)}
   g.ids.add(q.id)
  }
  g.admit=()=>{g.accepted++;this.log('Screened request admitted',name)}
  this.log('Approved sender connected',name)
  return g
 }
 control(r,q){
  const g=r.hosting.find(h=>h.guard97?.id===q.id&&q.id)?.guard97
  check(g&&!g.blocked&&!this.locked)
  if(q.kind==='block'){g.block();return}
  check(typeof q.on==='boolean'&&(q.kind==='jobs'||q.kind==='notes'&&g.canNote))
  g[q.kind]=q.on
  this.log((q.kind==='notes'?'Notes':'Jobs')+(q.on?' allowed':' paused'),g.name)
 }
 state(r){
  return {sandbox:process.env.LJ_MODE,locked:this.locked,events:this.events,requireScan:this.enabled,changing:this.changing,notice:this.notice,
   blocked:this.banned.size,senders:r.hosting.filter(h=>h.guard97).map(({guard97:g})=>({
    id:g.id,name:g.name,jobs:g.jobs,notes:g.notes,canNote:g.canNote,blocked:g.blocked,accepted:g.accepted
   }))}
 }
}
module.exports={Security,isolate}