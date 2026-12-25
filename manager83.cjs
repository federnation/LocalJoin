'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto')
const {MiB,catalog,check,safe,local,verify,budget,remote,transfer}=require('./catalog83.cjs')
const {Worker}=require('./native83.cjs')
const run=require('node:util').promisify(require('node:child_process').execFile)
const win=process.platform==='win32'
async function browse(){
 const exe=win?path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'):'/usr/bin/zenity'
 const args=win?['-NoProfile','-STA','-Command',"[Console]::OutputEncoding=[Text.Encoding]::UTF8;Add-Type -AssemblyName System.Windows.Forms;$d=New-Object Windows.Forms.OpenFileDialog;$d.Multiselect=$true;$d.Filter='GGUF model|*.gguf';if($d.ShowDialog() -eq 'OK'){$d.FileNames}"]:['--file-selection','--multiple','--separator=\n','--file-filter=*.gguf']
 try{return (await run(exe,args,{windowsHide:true,timeout:120000})).stdout.trim()}catch{throw Error('Picker unavailable. Paste the absolute file path.')}
}
class Manager{
 constructor(engine,root=process.env.LOCALJOIN_MODELS||path.join(os.homedir(),'LocalJoin-Models')){
  this.tria=new (require('./tria143.cjs').Resident)();this.security=new (require('./security97.cjs').Security)();this.blocked=new Set()
  this.downloads=new (require('./downloads.cjs').Downloads)(this);this.engine=engine;this.root=root;this.worker=new Worker();this.records=new Map();this.pending101=new Map()
  this.message='Choose a verified model or import a GGUF file.'
  this.index=path.join(root,'localjoin-83.json')
  this.suggest=path.resolve(__dirname,'../CellExtra-Models',catalog[0].file)
 }
 init(){
  const p=this.root
  check(path.isAbsolute(p)&&path.resolve(p)===p&&!p.toLowerCase().startsWith(__dirname.toLowerCase())&&!/[/\\]LocalJoin-RC\d+/i.test(p)&&!/^[/\\]{2}/.test(p),'Use a dedicated local model directory outside releases.')
  if(!fs.existsSync(p)){safe(path.dirname(p),true);fs.mkdirSync(p,{mode:0o700})}
  safe(p,true)
 }
 save(){
  this.init()
  if(fs.existsSync(this.index))safe(this.index)
  const tmp=this.index+'.'+crypto.randomUUID()
  fs.writeFileSync(tmp,JSON.stringify([...new Set([...this.records.values(),...this.blocked,...this.pending101.values()])]),{flag:'wx',mode:0o600})
  fs.renameSync(tmp,this.index)
 }
 async restore(signal){
  if(fs.existsSync(this.index)){
   this.init()
   check(fs.statSync(safe(this.index)).size<131072,'Registry too large')
   const rows=JSON.parse(fs.readFileSync(this.index,'utf8'))
   for(const p of rows.slice(0,catalog.length)){
    try{
     const m=local(p)
     if(m.id==='q35'){this.pending101.set(m.id,p);continue}
     this.blocked.add(p)
     if(signal.aborted)continue
     this.message='Checking model integrity…'

     if(this.security.enabled)await this.security.inspect(p,signal,msg=>this.message=msg);await verify(p,m,signal);signal.throwIfAborted()
     this.pending101.delete(m.id);this.blocked.delete(p);this.records.set(m.id,p)
    }catch{this.message='A previous file failed verification.'}
   }
   if(this.blocked.size)this.message='Blocked · '+this.blocked.size+' models failed integrity checks.'
   else if(this.pending101.size)this.message='Large model on disk. Load verifies the file before use.'
   else if(this.records.size)this.message='Verified installed models.'
  }
 }
 state(){
  return {windows125:process.platform==='win32',threads114:this.tria?.loaded?this.tria.threads:null,cap114:Math.min(4,os.availableParallelism(),this.engine.threads||1),resident112:!!this.tria?.loaded,win104:require('./lut104.cjs').native(),lut104:require('./lut104.cjs').installed(),partial103:this.partial103,device103:this.worker.device103,canContinue103:!!this.worker.model&&!!this.turn103,platform103:process.platform,catalog,pending101:[...this.pending101.keys()],root:this.root,found:fs.existsSync(this.suggest)?this.suggest:'',installed:[...this.records.keys()],context:this.worker.model?this.worker.context:null,loaded:this.worker.model?.id,busy:!!this.job,cancellable:!!this.job&&this.cancellable,progress:this.progress,message:this.message,downloads:this.downloads.state()}
 }
 resources(m,download,ctx=8192){
  const ram=require("./fit87.js").estimate(m,ctx)
  this.init()
  const stat=fs.statfsSync(this.root),disk=stat.bavail*stat.bsize,free=Math.floor(os.freemem()/MiB),reserve=this.engine.reserve
  let bytes=0
  if(download){
   const t=path.join(this.root,m.file)
   check(!fs.existsSync(t),'Already in storage. Import the file instead.')
   bytes=m.size-(fs.existsSync(t+'.part')?fs.statSync(safe(t+'.part')).size:0)
   check(bytes>=0,'Oversize partial file')
  }
  budget({ram},free,disk,bytes,reserve)
  return free+' MiB RAM free · '+ram+' MiB estimate + '+reserve+' MiB reserved · '+Math.floor(disk/MiB)+' MiB disk free'
 }
 async control(q,canRun){
  const a=q.action
  if(a==='clear114'){
   if(this.job||!canRun()||(this.tria.active&&this.tria.owner!==q.project))return {error:'Wait for the local worker to finish.'}
   this.tria.forget();return {ok:true}
  }
  if(a==='stream113'){
   const live=this.live113
   return live&&live.id===q.stream&&live.project===q.project&&this.job&&!this.job.signal.aborted&&canRun()?{text:live.text}:{}
  }
  if(a==='unload112'){
   if(this.job)return {error:'Cancel the active operation first.'}
   this.tria.close();this.message='TRIA unloaded.';return {ok:true}
  }
  if(this.tria?.active&&!['status','tria112','cancel'].includes(a))return {error:'Unload TRIA before switching models.'}
  if(a==='search85'){
   if(this.searching)return {error:'Search already in progress.'}
   this.searching=true
   try{return {results:await require('./search85.cjs').search(q.term)}}
   catch{return {error:'Search unavailable. Check your connection or use the offline list.'}}
   finally{this.searching=false}
  }
  if(a==='status')return this.state()
  if(['check','download','resume','pause'].includes(a))return this.downloads.command(q)
  if(this.downloads.active&&!['ask','cancel','unload'].includes(a))return {error:'Pause the transfer before changing the library.'}
  if(a==='cancel'){if(this.job&&this.cancellable)this.job.abort();return this.state()}
  if(this.job)return {error:'Wait for the current model operation.'}
  this.action=a
  const job=this.job=new AbortController(),s=job.signal
  this.cancellable=['tria112','lut104','ask','restore','download','import','batch','check','load','reload'].includes(a);this.progress=0
  this.message='Checking…'
  try{
   if(a==='tria112'){
    check(!this.worker.child&&!this.worker.model&&canRun(),'Unload the managed model and disconnect peers first.')
    this.message='Reading Nemotron and verifying SHA-256…'
    if(q.mode==='generate'&&typeof q.stream==='string'&&/^[a-f0-9-]{36}$/.test(q.stream))this.live113={id:q.stream,project:q.project,text:''}
    const capacity=Math.min(4,os.availableParallelism(),this.engine.threads||1)
    check(q.threads==='auto'||(Number.isInteger(q.threads)&&q.threads>=1&&q.threads<=capacity),'Choose fewer CPU threads in Resources.')
    const result=await this.tria.run({...q,capacity},s,(msg,p,text)=>{this.progress=p;this.message=msg;if(this.live113&&typeof text==='string')this.live113.text=text},this.engine.reserve,canRun)
    this.message='TRIA finished locally.'
    return result
   }
   if(a==='lut104'){
    check(!this.worker.child&&!this.worker.model&&canRun(),'Unload the managed model and disconnect peers first.')
    this.message='Checking Legacy CPU provider SHA-256…'
    const answer=await require('./lut104.cjs').run(q,this.security,s,msg=>this.message=msg,canRun,this.engine.reserve)
    this.message='Legacy CPU provider finished · memory released.';return answer
   }
   if(a==='restore'){if(this.restored)return this.state();this.restored=true;await this.restore(s);if(this.message==='Checking…')this.message=this.records.size?'Verified installed models.':'Import a file or check a download.'}
   else if(a==='browse'){this.message='Choose a file for verification.';return {path:await browse()}}
   else if(a==='batch'){
    check(Array.isArray(q.paths)&&q.paths.length>=1&&q.paths.length<=16&&q.paths.every(p=>typeof p==='string'&&p.length<=1024),'Choose 1–16 local files.')
    const results=[]
    for(const [i,p] of q.paths.entries()){
     s.throwIfAborted()
     const name=path.basename(p).slice(0,100)
     try{
      const m=local(p)
      if(this.records.has(m.id)){results.push(name+' · already registered');continue}
      this.resources(m,false,q.context??8192)
      await this.worker.ready();s.throwIfAborted()
      this.message='Checking '+(i+1)+' of '+q.paths.length+' · '+name
      if(this.security.enabled)await this.security.inspect(p,s,msg=>this.message=msg);this.message='Checking SHA-256…'
      await verify(p,m,s,n=>this.progress=Math.floor(100*n/m.size))
      s.throwIfAborted()
      this.pending101.delete(m.id);this.blocked.delete(p);this.records.set(m.id,p)
      try{this.save()}catch(e){this.records.delete(m.id);throw e}
      results.push(name+' · verified')
     }catch(e){s.throwIfAborted();results.push(name+' · '+(e.code?'Check file access':e.message.slice(0,110)))}
    }
    this.message='Import complete · '+this.records.size+' verified in library'
    return {results}
   }
   else if(a==='unload'){this.turn103=null;this.worker.close();this.message='Worker stopped.'}
   else if(a==='ask'){
    check(canRun()&&this.worker.model?.id===q.id,'Use local mode without peers, PACT or outstanding tasks.')
    check(os.freemem()/MiB>this.engine.reserve+256,'Memory reserve reached')
    const turn=q.continue103?this.turn103:null
    if(q.continue103)check(turn&&turn.project===q.project&&turn.id===q.id&&turn.text===q.text,'Use the same project and prompt')
    const prior=turn?.reply||'',start=Date.now();let first
    if(!turn)this.turn103=null;this.message='Generating locally…'
    const result=await this.worker.ask(q.text,q.limit,s,(text,count)=>{
     first??=Date.now()-start;this.partial103={text:prior+text,count,ms:Date.now()-start}
    },prior)
    s.throwIfAborted();check(canRun(),'Resource ownership changed')
    this.turn103=null;result.first=first;result.text=prior+result.text;result.device=this.worker.device103?.label||'CPU'
    result.incomplete=(result.text.split(String.fromCharCode(96).repeat(3)).length%2===0)
    if((result.limited||result.incomplete)&&result.text.length<65536&&!result.repeated)this.turn103={id:q.id,project:q.project,text:q.text,reply:result.text}
    this.message='Completed locally.';return result
   }else{
    const m=a==='import'?local(q.path):catalog.find(x=>x.id===q.id)
    check(m,'Unsupported model. Choose a catalogue entry.')
    const progress=n=>this.progress=Math.floor(100*n/m.size)
    if(a==='remove'){
     check(q.confirm===true&&this.worker.model?.id!==m.id,'Unload and confirm removal.')
     this.pending101.delete(m.id);this.records.delete(m.id);this.save();this.message='Removed from library. File kept on disk.'
    }else{
     const reload=a==='reload',loading=a==='load'||reload,ctx=q.context??8192
     if(loading)this.turn103=null
     if(loading)check([2048,4096,6144,8192].includes(ctx),'Invalid context length')
     check(!this.records.has(m.id)||loading,'Already registered. Remove the entry before replacing it.')
     const info=this.resources(m,false,q.context??8192)
     await this.worker.ready();s.throwIfAborted()
     {
      let p
      if(a==='import')p=q.path
      else if(loading){check(canRun()&&(reload?this.worker.model?.id===m.id:!this.worker.child),'Unload first and use Local mode without peers or PACT.');p=this.records.get(m.id)||this.pending101.get(m.id)}
      else throw Error('Unsupported action')
      check(p&&local(p)===m,'Wrong model')
      if(this.security.enabled)await this.security.inspect(p,s,msg=>this.message=msg);this.message='Checking SHA-256…'
      await verify(p,m,s,progress);s.throwIfAborted()
      if(loading){
       this.resources(m,false,q.context??8192);check(canRun(),'Resource ownership changed')
       this.message='Loading local worker…'
       if(reload){const child=this.worker.child;check(child&&this.worker.model?.id===m.id,'Model stopped');const ended=require('node:events').once(child,'exit');this.worker.close();await ended;s.throwIfAborted()}
       await this.worker.load(m,p,this.engine.threads,s,ctx,q.device103)
       if(this.pending101.delete(m.id))this.records.set(m.id,p)
       this.message=(this.security.enabled?(this.security.last102==='hit'?'Clean result reused · ':'ClamAV passed · '):'')+'SHA-256 verified · Loaded locally · '+ctx.toLocaleString('en-US')+' tokens · '+(this.worker.device103?.label||'CPU')
      }else{
       this.pending101.delete(m.id);this.blocked.delete(p);this.records.set(m.id,p);this.save();this.message='Verified and registered · '+info
      }
     }
    }
   }
  }catch(e){
   if(a==='tria112'){
    this.message=s.aborted?'TRIA cancelled. Memory released.':e.code?'Check the native worker and local Nemotron model.':e.message.slice(0,160)
    return {error:this.message}
   }
   if(a==='lut104'){this.message=s.aborted?'Legacy CPU provider stopped.':e.code?'Legacy CPU provider unavailable. Check the local installation.':e.message.slice(0,160);return {error:this.message}}
   if(a==='ask'){
    const timed=e.name==='TimeoutError'||e.code==='ETIMEDOUT'||e.cause?.code==='UND_ERR_HEADERS_TIMEOUT'
    this.message=s.aborted?'Generation stopped.':timed?'Generation timed out. Ask for one shorter section or reduce the prompt.':
     /^(Prompt plus output|Use plain text|Memory reserve|Use local mode|Empty or truncated|Invalid output)/.test(e.message)?e.message:'Local model did not respond. Check the worker and retry.'
    return {error:this.message}
   }
   if(a==='load'&&/SHA-256|header|format|size|counts|architecture|quantization/i.test(e.message))this.records.delete(q.id)
   this.message=s.aborted?'Cancelled. Resume a partial download by checking it again.':(/Unsupported/.test(e.message)?'Unsupported':'Unverified')+' · '+(e.code?'Check file access, storage and prerequisites.':e.message.slice(0,160))
   return {error:this.message}
  }finally{this.live113=null;this.partial103=null;this.job=null;this.action=null}
  return this.state()
 }
 close(){this.tria?.close();this.downloads.pause();this.job?.abort();void this.worker.dispose()}
}
module.exports={Manager}
