'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const run=require('node:util').promisify(require('node:child_process').execFile)
const {safe,local,verify,check}=require('./catalog83.cjs')
const win=process.platform==='win32'
const valid=(at,now=Date.now())=>Number.isSafeInteger(at)&&at>0&&at<=now
function stamp(p){
 const s=fs.lstatSync(p,{bigint:true})
 check(s.isFile(),'Missing scan input')
 return [s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join('/')
}
function key(sec,p,m){
 const d=win?sec.extra.db:'/definitions'
 const files=['daily','main','bytecode'].map(n=>['cld','cvd'].map(e=>path.join(d,n+'.'+e)).find(f=>fs.existsSync(f)))
 const engines=[sec.tool.exe].map(f=>{
  const st=fs.lstatSync(f)
  check(st.isFile()&&st.size<=128*1048576,'Scanner executable unavailable')
  return [f,crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')]
 })
 const fields=['RC102-ClamAV',process.platform,process.env.LJ_MODE,p,stamp(safe(p)),m.id,m.rev,m.sha,(sec.definition?sec.definition():sec.policy.db).version,engines,...files.map(f=>[f,stamp(f)])]
 return crypto.createHash('sha256').update(JSON.stringify(fields)).digest('hex')
}
async function receipt(mode,id,version,signal){
 const shell=''
 const exe=fs.existsSync(shell)?shell:path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
 const {stdout}=await run(exe,['-NoProfile','-NonInteractive','-File',path.join(__dirname,'receipt102.ps1'),mode,id,...(version?[version]:[])],{signal,timeout:30000,windowsHide:true,maxBuffer:16384})
 return mode==='read'?JSON.parse(stdout):null
}
class Cache{
 constructor(){this.session=new Map()}
 async inspect(sec,p,signal,report,full,force=false){
  if(!sec.policy||!p.toLowerCase().endsWith('.gguf'))return full()
  const lut=require('./lut104.cjs')
  const m=win&&p===lut.file?lut.model:local(p)
  sec.policy.refresh()
  check(sec.policy.healthy(),'Security unavailable')
  const id=key(sec,p,m)
  report?.('Checking trusted scan record…')
  let record
  if(win){
   try{record=await receipt('read',id,null,signal)}catch{signal?.throwIfAborted();return full()}
  }else record={at:this.session.get(id)}
  if(force){
   if(win)await receipt('clear',id,null,signal)
   this.session.delete(id)
  }
  const hit=!force&&valid(record.at)
  if(hit)report?.('Previous scan found · verifying full SHA-256…')
  else await full()
  signal?.throwIfAborted()
  await verify(p,m,signal)
  signal?.throwIfAborted()
  sec.policy.refresh()
  check(sec.policy.healthy()&&key(sec,p,m)===id,'File or scanner changed. Retry verification.')
  if(hit){
   check(valid(record.at),'Invalid scan date. Retry verification.')
   sec.log('Trusted scan reused · full SHA-256 matched')
  }else{
   if(win){
    try{await receipt('write',id,record.version,signal)}
    catch{signal?.throwIfAborted();throw Error('Scan record could not be confirmed. Check local storage and retry.')}
   }else this.session.set(id,Date.now())
   sec.log('Fresh scan recorded · full SHA-256 matched')
  }
  return hit?'hit':'fresh'
 }
}
module.exports={Cache,valid,key,stamp}