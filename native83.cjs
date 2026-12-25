'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),net=require('node:net')
const {execFile,spawn}=require('node:child_process'),run=require('node:util').promisify(execFile)
const {check,verify,safe}=require('./catalog83.cjs')
const win=process.platform==='win32'
const cpuArchive=win?['win-cpu-x64.zip','9a0ff002897762f7b34addbd3db21062c21d794197024d5fc8156325374348be']:['ubuntu-x64.tar.gz','d1e44bf679332f12a788d4bd10206e906450feccfdfdfe1c046895f321b47b40']
async function prepare(gpu=false){
 const archive=gpu?['win-vulkan-x64.zip','c34fe372c6ff1917e379fdc6a6a1577e1fd833064efb4731f43ce807aa79ebd0']:cpuArchive
 check((win||process.platform==='linux')&&process.arch==='x64','CPU runtime requires x64 Windows or Linux')
 const a=path.join(__dirname,'llama-b13665-bin-'+archive[0])
 await verify(a,{size:fs.statSync(a).size,sha:archive[1]})
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'LocalJoin83-'))
 const env={PATH:win?process.env.SystemRoot+'\\System32':'/usr/bin:/bin',OMP_NUM_THREADS:'4',...(win?{SystemRoot:process.env.SystemRoot,TEMP:temp,TMP:temp}:{HOME:temp})}
 const cwd=win?temp:path.join(temp,'llama-b13665')
 await run(win?path.join(env.PATH,'tar.exe'):'/usr/bin/tar',['-xf',a,'-C',temp],{env,windowsHide:true,timeout:30000})
 if(!win&&process.env.LOCALJOIN_GOMP){
  const lib=fs.readFileSync(process.env.LOCALJOIN_GOMP)
  check(crypto.createHash('sha256').update(lib).digest('hex')==='6456b504ac347bd50c419667440b691f6966ad8aff5309d2f06c977fe2f9debe','Unexpected Debian library')
  fs.writeFileSync(path.join(cwd,'libgomp.so.1'),lib,{flag:'wx'})
  env.LD_LIBRARY_PATH=cwd
 }
 const exe=path.join(cwd,win?'llama-server.exe':'llama-server')
 const opts={env,cwd,windowsHide:true}
 const v=await run(exe,['--version'],{...opts,timeout:10000})
 check((v.stdout+v.stderr).includes('build 13665, commit 868803eb5'),'Wrong llama.cpp build')
 return {exe,opts,temp}
}
const pause=n=>new Promise(r=>setTimeout(r,n))
class Worker{
 async ready(){
  try{return this.runtime??=await prepare()}catch{throw Error('CPU runtime unavailable. Check x64, tar, temporary storage and Linux libgomp1.')}
 }
 close(){this.child?.kill();this.child=null;this.model=null;this.device103=null}
 async dispose(){
  this.close()
  for(const r of [this.runtime,this.vulkan])if(r){
   const t=r.temp
   if(path.dirname(t)===path.resolve(os.tmpdir())&&/^LocalJoin83-\w{6}$/.test(path.basename(t))&&!fs.lstatSync(t).isSymbolicLink())
    await fs.promises.rm(t,{recursive:true,force:true,maxRetries:5}).catch(()=>{})
  }
 }
 async request(route,data,timeout=10000,stop,emit){
  const deadline=AbortSignal.timeout(timeout)
  const signal=stop?AbortSignal.any([deadline,stop]):deadline
  if(route==='/completion'&&emit)return require('./stream103.cjs').stream(this.url,this.key,data,signal,emit)
  if(route==='/completion'&&stop)return require('./completion102.cjs').completion(this.url,this.key,data,signal)
  const r=await fetch(this.url+route,{method:data?'POST':'GET',signal,redirect:'error',headers:{authorization:'Bearer '+this.key,'content-type':'application/json'},body:JSON.stringify(data)})
  check(r.ok,'Native request failed '+r.status);return r.json()
 }
 async load(m,p,threads,signal,context=8192,mode='cpu'){
  check(['auto','cpu','vulkan','hybrid'].includes(mode),'Unsupported device')
  if(win&&mode!=='cpu'){
   try{
    const rt=this.vulkan??=await prepare(true)
    const device=await require('./devices103.cjs').select(rt,mode)
    return await this.launch(m,p,threads,signal,context,rt,device)
   }catch(e){
    signal.throwIfAborted();if(mode!=='auto')throw Error('Vulkan unavailable or insufficient VRAM. Choose CPU.')
   }
  }
  check(win||mode==='cpu'||mode==='auto','Protected mode uses CPU')
  return this.launch(m,p,threads,signal,context,await this.ready(),{gpu:false,args:['-ngl','0'],label:mode==='auto'&&win?'CPU · Vulkan unavailable':'CPU'})
 }
 async launch(m,p,threads,signal,context,runtime,device){
  check([2048,4096,6144,8192].includes(context),'Invalid context length')
  check(!this.child,'Unload first')
  const {exe,opts}=runtime
  const sock=net.createServer()
  await new Promise((ok,no)=>sock.once('error',no).listen(0,'127.0.0.1',ok))
  const port=String(sock.address().port);sock.close()
  this.url='http://127.0.0.1:'+port;this.key=crypto.randomBytes(32).toString('hex')
  signal.throwIfAborted()
  const child=this.child=spawn(exe,['--host','127.0.0.1','--port',port,'--offline','--no-webui','--no-slots','--cache-ram','0','--no-mmproj','--reasoning-budget','0',...device.args,'-np','1','-t',String(threads),'-c',String(context),'--alias',m.id,'-m',safe(p)],{...opts,env:{...opts.env,LLAMA_API_KEY:this.key},stdio:['ignore','ignore','pipe']})
  let logs='';child.stderr.setEncoding('utf8').on('data',t=>{if(!this.model)logs=(logs+t).slice(-60000)})
  const done=()=>{if(child===this.child)this.close()}
  child.once('error',done);child.once('exit',done)
  try{
   for(let i=0;i<720&&this.child;i++){
    await pause(250);signal.throwIfAborted()
    try{const x=await this.request('/v1/models');if(x.data[0].id===m.id&&(await this.request('/health')).status==='ok'){const props=await this.request('/props');check(props.default_generation_settings.n_ctx===context,'Context mismatch');this.device103=device.gpu?require('./devices103.cjs').confirm(device,logs):device;this.context=context;this.model=m;return}}catch(e){if(e.message.includes('offload'))throw e}
   }
   throw Error('Could not load local model. Check memory and runtime.')
  }catch(e){this.close();throw e}
 }
 async ask(text,limit,stop,emit,prior){
  check(this.model&&typeof text==='string'&&text.trim()&&Buffer.byteLength(text)<=32768&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]|<\|/.test(text),'Use plain text up to 32 KiB without special control sequences.')
  check([64,256,512,1024].includes(limit),'Invalid output limit')
  const start=Date.now()
  const {prompt}=await this.request('/apply-template',{messages:prior?[{role:'user',content:text},{role:'assistant',content:prior},{role:'user',content:'Continue from the exact stopping point without repeating earlier text or adding a preamble.'}]:[{role:'user',content:text}],chat_template_kwargs:{enable_thinking:false}},10000,stop)
  const {tokens}=await this.request('/tokenize',{content:prompt,add_special:true,parse_special:true},10000,stop)
  check(Array.isArray(tokens)&&tokens.length+limit+8<=this.context,'Prompt plus output exceeds '+this.context.toLocaleString('en-US')+' tokens. Shorten text or output.')
  const result=await this.request('/completion',{prompt:tokens,n_predict:limit,temperature:0,seed:83,cache_prompt:false,stop:['<|im_end|>','<|endoftext|>']},stop?Math.max(300000,limit*300000/256):300000,stop,emit)
  check(result.content?.trim()&&!result.truncated,'Empty or truncated input. Try a shorter prompt.')
  const clean=v=>v.trim().replace(/\s+/gu,' ').toLowerCase()
  const reply=clean(result.content),input=clean(text)
  const repeated=reply.length>=100&&(input===reply||input.startsWith(reply))
  return {decode:result.timings?.predicted_per_second,repeated,text:result.content,ms:Date.now()-start,input:tokens.length,output:result.tokens_predicted,limited:result.stop_type==='limit'}
 }
}
module.exports={Worker}