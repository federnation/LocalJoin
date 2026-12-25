'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {spawn}=require('node:child_process')
const {safe,check,MiB}=require('./catalog83.cjs')
function budget(free,reserve){
 check(Number.isFinite(reserve)&&reserve>=0&&free>=size+(Math.max(reserve,3072)+384)*MiB,'Free more memory before loading Nemotron.')
}
const size=9472656320
const home=path.join(os.homedir(),'LocalJoin-Models')
const primary=path.join(home,'TRIA','nemotron.gguf')
function frame(text,limit){
 check(typeof text==='string'&&text.trim()&&Buffer.byteLength(text)<=24576&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\p{Cs}]/u.test(text),'Enter plain text up to 24 KiB.')
 check(Number.isInteger(limit)&&limit>=0&&limit<=256,'Choose 0–256 output tokens.')
 const segments=text.match(/'(?:s|t|re|ve|m|ll|d)|[^\r\n\p{L}\p{N}]?\p{L}+|\p{N}| ?[^\s\p{L}\p{N}]+[\r\n]*|\s*[\r\n]+|\s+(?!\S)|\s/giu)
 check(segments&&segments.join('')===text,'Unsupported text.')
 check(segments.every(s=>Buffer.byteLength(s)<=8192),'Split long unbroken text into smaller pieces.')
 return limit+' '+segments.map(s=>Buffer.from(s).toString('hex')).join(' ')+'\n'
}
function snapshot(){
 let idle=0,total=0
 for(const {times} of os.cpus()){
  idle+=times.idle
  total+=times.idle+times.user+times.nice+times.sys+times.irq
 }
 return {idle,total}
}
function selectThreads(cap,a,b){
 const available=b.idle-a.idle,elapsed=b.total-a.total
 if(!(elapsed>0&&available>=0&&available<=elapsed))return 1
 const ratio=available/elapsed
 return Math.min(cap,ratio<0.10?1:ratio<0.22?2:ratio<0.35?3:4)
}
class Resident {
 forget(){
  this.history=null
  if(this.loaded&&!this.pending)this.child.stdin.write('reset\n')
 }
 context(q){
  if(q.mode==='load')return null
  frame(q.text,0)
  if(q.session===undefined||q.session===null)return q.text
  check(typeof q.session==='string'&&/^[a-f0-9-]{36}$/.test(q.session),'Invalid session.')
  const prior=this.history
  check(!prior||prior.session===q.session,'Another conversation is active. Clear memory to start over.')
  return (prior?.text||'')+'User: '+q.text+'\nAssistant:'
 }
 get loaded(){return !!this.child&&this.ready}
 get active(){return !!this.child}
 close(){
  this.history=null;clearInterval(this.guard)
  const c=this.child
  this.child=null;this.ready=false;this.owner=null
  if(c&&!c.killed)c.kill()
 }
 async run(q,signal,update,reserve,canRun){
  check(!this.pending&&canRun(),'Use an idle private project with no routes.')
  check(['load','count','generate'].includes(q.mode),'Choose a TRIA operation.')
  const limit=q.mode==='count'?0:q.limit
  if(q.mode==='generate')check(Number.isInteger(limit)&&limit>0,'Choose an output length.')
  const capacity=Math.min(4,os.availableParallelism(),q.capacity??4)
  check(Number.isInteger(capacity)&&capacity>=1,'Invalid CPU budget.')
  const auto=q.threads==='auto'
  const hybrid=q.hybrid!==false&&process.platform==="win32"
  const assist=process.platform==="win32"&&q.assist===true&&q.mode==="generate"
  const matrix=process.platform==='win32'&&q.matrix===true&&q.mode!=='count'
  const expert=matrix||(process.platform==='win32'&&q.expert===true&&q.mode!=='count')
  check(!(assist&&expert),'Choose one GPU mode.')
  let gpu,experts,matrices,prefetch
  let cores=0,placementSeen=false,released=false
  let changes=0,initialThreads
  let threads=auto?1:q.threads??1
  check(Number.isInteger(threads)&&threads>=1&&threads<=capacity,'Choose a thread count within Resources.')
  if(this.owner!==q.project)this.close()
  check(!this.loaded||this.capacity===capacity,'Unload before changing CPU threads.')
  const before=auto?snapshot():null
  const prompt=this.context(q)
  const request=prompt===null?null:frame(prompt,limit)
  const reused=this.loaded,start=Date.now()
  this.pending=true
  let timer
  const stop=()=>this.close()
  signal.addEventListener('abort',stop,{once:true})
  try{
   signal.throwIfAborted()
   if(auto&&reused){
    await new Promise(resolve=>setTimeout(resolve,200))
    signal.throwIfAborted()
    check(this.loaded&&canRun(),'TRIA session changed.')
   }
   if(!reused){
    budget(os.freemem(),reserve)
    const file=primary
    const st=fs.lstatSync(safe(file))
    check(st.size===size,'Wrong Nemotron model size.')
    const fd=fs.openSync(file,'r')
    try{
     const cur=fs.fstatSync(fd)
     check(cur.dev===st.dev&&cur.ino===st.ino&&cur.size===size&&canRun(),'Model or project changed.')
     const env=process.platform==='win32'?{SystemRoot:process.env.SystemRoot,PATH:path.join(process.env.SystemRoot,'System32')}:{PATH:'/usr/bin:/bin'}
     this.capacity=capacity
     env.TRIA_THREADS=String(capacity)
     env.TRIA_CACHE=(q.weightCache!==true&&process.env.TRIA_CACHE!=='1')||os.freemem()<size+(Math.max(reserve,3072)+544)*MiB?'0':'1'
     this.cacheMiB=0
     const worker=path.join(__dirname,process.platform==='win32'?'loader.exe':'loader-linux')
     const c=this.child=spawn(worker,['--resident'],{windowsHide:true,env,stdio:['pipe','pipe','pipe',fd]})
     this.owner=q.project
     let tail='',err=''
     c.stdout.setEncoding('ascii').on('data',chunk=>{
      if(this.child!==c)return
      const lines=(tail+chunk).split('\n');tail=lines.pop()
      if(tail.length>32768)return stop()
      for(const row of lines){
       if(!this.receive||row.length>32768)return stop()
       this.receive(row.trim())
      }
     })
     c.stderr.on('data',chunk=>{
      const lines=(err+chunk).split('\n');err=lines.pop()
      if(err.length>128)return stop()
      for(const line of lines)if(this.child===c&&!this.ready&&Number(line)<=100)update('Verifying weights',Number(line))
     })
     c.stdin.on('error',()=>{if(this.child===c)stop()})
     c.on('error',()=>{if(this.child===c)stop()})
     c.once('close',()=>{
      if(this.child===c)this.close()
      if(this.waiting===c)this.fail?.(Error('TRIA stopped. Check model integrity and available RAM.'))
     })
     this.guard=setInterval(()=>{
      if(this.child===c&&((!this.pending&&Date.now()-this.last>600000)||os.freemem()<Math.max(3072,reserve)*MiB))stop()
     },1000)
     this.guard.unref()
    }finally{fs.closeSync(fd)}
   }
   timer=setTimeout(stop,3600000)
   const result=await new Promise((resolve,reject)=>{
    this.waiting=this.child;this.fail=reject
    let prediction=null,ids,output=[],parts=[],seen=0,batches=[],firstMs,beginDecode,promptStart,promptRate,decodeRate,cached=0
    const decoder=new TextDecoder()
    let partial=''
    const send=()=>{
     if(!this.child||!canRun()||signal.aborted){stop();return}
     if(auto)threads=selectThreads(capacity,before,snapshot())
     initialThreads=this.threads=threads
     if(!request){
      if(expert){update('Preparing Radeon expert cache',0);this.child.stdin.write(matrix?'warm matrices\n':'warm experts\n');return}
      resolve({});return
     }
     update('Tokenizing',0)
     const mode=q.session&&limit?(this.history?'C':'N'):'F'
     const predict=limit>2&&q.predict!==false&&this.kernel==='avx2'&&os.freemem()>=(Math.max(reserve,3072)+256)*MiB
     this.child.stdin.write((matrix?(q.adaptiveMatrix===false?"M":"J"):expert?"E":assist?"G":"")+(hybrid&&limit?'H':'')+(auto&&limit?'D':'')+(predict?(q.predict===true?'S':'A'):'')+mode+threads+request)
    }
    this.receive=line=>{
     if(!this.ready&&/^weights (0|46) [0-9]+$/.test(line)){
      this.cacheMiB=Math.round(Number(line.split(' ')[2])/MiB);return
     }
     if(/^ready (avx2|scalar)$/.test(line)&&!this.ready){this.kernel=line.slice(6);this.ready=true;send();return}
     if(line==='reject'){reject(Error('The prompt and requested reply exceed 4,096 tokens. Shorten the prompt, reduce output or clear memory.'));return}
     if(/^input( \d+){1,4096}$/.test(line)&&!ids){
      promptStart=performance.now();ids=line.split(' ').slice(1).map(Number)
      update('Processing '+ids.length+' input tokens',0);return
     }
     if(ids&&q.session&&limit&&seen===0&&/^cached \d+$/.test(line)&&Number(line.slice(7))<ids.length){
      seen=cached=Number(line.slice(7))
      update('Reused '+cached+' of '+ids.length+' input tokens',0);return
     }
     if(hybrid&&limit&&/^placement (0|[1-9]\d?)$/.test(line)){
      const n=Number(line.slice(10))
      if(n>64||(n&&n<threads)||(placementSeen&&(!auto||!cores||n||!ids))){stop();return}
      released=placementSeen;cores=n;placementSeen=true
      update(cores?'Preferred pool · '+cores+' performance cores':'System CPU placement',0)
      return
     }
     if(auto&&ids&&limit&&/^workers [1-4]$/.test(line)){
      const target=Number(line.slice(8))
      if(target>capacity||Math.abs(threads-target)!==1||++changes>ids.length+limit){stop();return}
      this.threads=threads=target
      update('Auto · '+threads+' CPU threads · '+(threads>initialThreads?'capacity available':'load adjusted'),0)
      return
     }
     const batch=/^prefill ([1-9]\d*) ([1-8])$/.exec(line)
     if(ids&&limit&&batch&&Number(batch[1])===seen+Number(batch[2])&&Number(batch[1])<=ids.length){
      seen+=Number(batch[2]);batches.push(Number(batch[2]))
      promptRate=1000*(seen-cached)/Math.max(1,performance.now()-promptStart)
      
       update((auto?'Auto '+threads+'T · ':'')+'Reading prompt · '+seen+' of '+ids.length+' · Batch '+batch[2]+' · '+promptRate.toFixed(2)+' tokens/s',0)
      return
     }
     const m=/^piece (\d+) ([0-9a-f]+)$/.exec(line)
     if(m&&ids&&seen===ids.length&&output.length<limit&&Number(m[1])<131072&&m[2].length%2===0){
      output.push(Number(m[1]));parts.push(Buffer.from(m[2],'hex'))
      firstMs??=Date.now()-start
      const now=performance.now()
      beginDecode??=now
      if(output.length>1&&now>beginDecode)decodeRate=1000*(output.length-1)/(now-beginDecode)
      partial+=decoder.decode(parts.at(-1),{stream:true})
      update((auto?'Auto '+threads+'T · ':'')+'Generated '+output.length+' of '+limit+(decodeRate?' · '+decodeRate.toFixed(2)+' tokens/s':''),0,partial);return
     }
     const spec=/^draft (\d{1,3}) (\d{1,3}) ([012])$/.exec(line)
     if(spec&&ids&&!prediction&&seen===ids.length&&+spec[1]<=limit+6&&+spec[2]<=+spec[1]&&+spec[2]<=output.length){
      prediction={proposed:+spec[1],accepted:+spec[2],rollbacks:+spec[3]};return
     }
     const mp=/^matrices ([012]) (\d{1,7}) (\d{1,8}) ([0-3]) (\d{1,7}) (\d{1,7}) (\d{1,7}) (\d{1,7}) (\d{1,7}) (\d{1,7}) (\d{1,15}) (\d{1,7}) (\d{1,7}) (\d{1,4})$/.exec(line)
     if(matrix&&mp&&!matrices&&+mp[3]===8*mp[2]&&+mp[8]<=+mp[2]&&+mp[9]<=+mp[5]&&2*mp[12]<=+mp[2]&&+mp[13]<=+mp[2]&&+mp[14]<=4*8*6&&(!+mp[14]||cached>0)){
      matrices={cache:+mp[1],passes:+mp[2],checked:+mp[3],fallback:+mp[4],cpu:+mp[5],trials:+mp[6],switches:+mp[7],decodeGPU:+mp[8],decodeCPU:+mp[9],overlaps:+mp[10],waitUs:+mp[11],pairs:+mp[12],prefillVectors:+mp[13],retainedPlans:+mp[14]};return
     }
     if(matrix&&!matrices&&/^(warm|experts) /.test(line)){stop();return}
     const warm=/^warm ([012]) ([0-4])$/.exec(line)
     if(warm&&expert&&!request&&!experts){
      experts={cache:+warm[1],fallback:+warm[2],executed:0,checked:0,transfers:0,waitUs:0}
      resolve({});return
     }
     const ahead=/^prefetch ([1-9]\d?) (\d{1,2})$/.exec(line)
     if(ahead&&expert&&ids&&!experts&&!prefetch&&+ahead[1]<=23&&+ahead[2]<=+ahead[1]){
      prefetch={scheduled:+ahead[1],applied:+ahead[2]};return
     }
     const shared=/^experts (\d{1,6}) (\d{1,6}) ([0-4]) ([012]) (\d{1,6}) (\d{1,12}) (\d{1,6}) (\d{1,6}) (\d{1,6}) (\d{1,6}) ([0-3]) (\d{1,6}) (\d{1,6}) (\d{1,6}) (\d{1,7}) (\d{1,15}) (\d{1,7}) (\d{1,7}) (\d{1,2}) (\d{1,7}) (\d{1,7}) (\d{1,2}) (\d{1,2}) (\d{1,7}) (\d{1,7})$/.exec(line)
     if(shared&&expert&&!experts&&ids&&+shared[1]<=4096*23+200&&+shared[2]<=+shared[1]+1&&+shared[7]<=+shared[1]&&+shared[8]<=+shared[5]&&+shared[7]<=8*shared[8]&&+shared[17]<=2*shared[7]&&+shared[19]<=69&&+shared[20]<=+shared[8]&&+shared[22]<=23&&+shared[23]<=46&&+shared[25]<=+shared[24]&&(!+shared[23]||cached>0)){
      experts={prefetch,executed:+shared[1],checked:+shared[2],fallback:+shared[3],cache:+shared[4],transfers:+shared[5],waitUs:+shared[6],prompt:+shared[7],tiles:+shared[8],attention:+shared[9],samples:+shared[10],attFallback:+shared[11],cpuAttention:+shared[12],trials:+shared[13],holds:+shared[14],residentTiles:+shared[15],savedBytes:+shared[16],routed:+shared[17],routedChecks:+shared[18],routedLoads:+shared[19],dual:+shared[20],holds139:+shared[21],evictions:+shared[22],reusedExperts:+shared[23],forecasts:+shared[24],predictionHits:+shared[25]};return
     }
     if(expert&&line.startsWith('done ')&&!experts){stop();return}
     const stats=/^gpu (\d{1,3}) (\d{1,3}) ([0-6])$/.exec(line)
     if(stats&&assist&&!gpu&&ids&&+stats[1]<=limit&&+stats[2]<=+stats[1]){
      gpu={attempts:+stats[1],verified:+stats[2],fallback:+stats[3]};return
     }
     if(assist&&line.startsWith('done ')&&!gpu){stop();return}
     if(ids&&/^done (count|limit|control|eos)$/.test(line)){
      resolve({input:ids,prediction,cached,batches,promptRate,decodeRate,firstMs,output,text:Buffer.concat(parts).toString('utf8'),reason:line.slice(5)});return
     }
     stop()
    }
    if(reused)send()
   })
   signal.throwIfAborted()
   check(this.loaded&&canRun(),'TRIA session changed.')
   if(q.mode==='generate'&&q.session&&result.text){
    const text=prompt+result.text+'\n'
    if(Buffer.byteLength(text)<=24576&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text))
     this.history={session:q.session,text,turns:(this.history?.turns||0)+1}
    else result.unsaved=true
   }
   const turns=q.session&&q.session===this.history?.session?this.history.turns:0
   return {...result,cacheMiB:this.cacheMiB,auto,threads,gpu,experts,matrices,cores,released,initialThreads,changes,turns,kernel:this.kernel,reused,ms:Date.now()-start}
  }finally{
   clearTimeout(timer);signal.removeEventListener('abort',stop)
   this.receive=null;this.fail=null;this.waiting=null;this.pending=false;this.last=Date.now()
   if(!this.ready||signal.aborted||!canRun())this.close()
  }
 }
}
module.exports={Resident,frame,selectThreads}