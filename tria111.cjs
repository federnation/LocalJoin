'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {spawn}=require('node:child_process')
const {safe,check,MiB}=require('./catalog83.cjs')
const size=9472656320
function budget(free,reserve){
 check(Number.isFinite(reserve)&&reserve>=0&&free>=size+(Math.max(reserve,3072)+256)*MiB,'Free more memory before loading Nemotron.')
}
const presets=['France','Italy','Japan','Germany','Spain','sequence']
async function run(signal,update,reserve,canRun,country='France'){
 check(presets.includes(country),'Choose a supported local test.')
 const file=path.join(os.homedir(),'LocalJoin-Models','LUTCore','nemotron.gguf')
 const worker=path.join(__dirname,process.platform==='win32'?'loader.exe':'loader-linux')
 signal.throwIfAborted()
 budget(os.freemem(),reserve)
 check(canRun(),'An idle private Cell is required.')
 const st=fs.lstatSync(safe(file))
 check(st.size===size,'Wrong model size. Expected the original Nemotron GGUF.')
 const handle=await fs.promises.open(file,'r')
 const start=Date.now()
 let child,timeout
 const cancel=()=>{if(child&&child.exitCode===null&&!child.killed)child.kill()}
 try{
  const cur=await handle.stat()
  check(cur.dev===st.dev&&cur.ino===st.ino&&cur.size===size&&canRun(),'File or session changed.')
  signal.throwIfAborted()
  const env=process.platform==='win32'?{SystemRoot:process.env.SystemRoot,PATH:path.join(process.env.SystemRoot,'System32')}:{PATH:'/usr/bin:/bin'}
  child=spawn(worker,[country],{windowsHide:true,env,stdio:[handle.fd,'pipe','pipe']})
  const done=new Promise(resolve=>{child.once('error',()=>resolve(-1));child.once('close',resolve)})
  signal.addEventListener('abort',cancel,{once:true})
  if(signal.aborted)cancel()
  timeout=setTimeout(cancel,600000)
  let out='',tail='',last=-1,low=false
  child.stdout.setEncoding('utf8').on('data',b=>{if(out.length+b.length>8192)child.kill();else out+=b})
  child.stderr.on('data',chunk=>{
   const lines=(tail+chunk).split('\n')
   tail=lines.pop()
   for(const line of lines){
    const percent=Number(line)
    if(!Number.isInteger(percent)||percent<=last||percent>100)continue
    last=percent;update(percent)
    if(os.freemem()<Math.max(reserve,3072)*MiB){low=true;child.kill()}
   }
  })
  const code=await done
  signal.throwIfAborted()
  check(!low,'Memory reserve reached. Model released.')
  check(code===0&&last===100,'Load rejected. Check model SHA-256, native worker and format.')
  const result=JSON.parse(out)
  check(result.tensors===401&&result.packed===162&&result.bytes===size&&Math.abs(result.norm42+372.3753159762874)<1e-6,'Model calculation did not match the reference.')
  const expected=[
   [42,[22,15,75,23,42,87],6.2267718892992105,45.86537276264273],
   [0,[108,20,10,8,115,17],8.166178407825983,78.81311436330576],
   [131071,[2,95,33,43,83,86],2.7390697643533253,23.80965525382357]
  ]
  check(result.cases?.length===3&&expected.every(([token,ids,norm,score],i)=>{
   const v=result.cases[i]
   return token===v.token&&JSON.stringify(ids)===JSON.stringify(v.experts)&&Math.abs(v.l2-norm)<1e-8&&Math.abs(v.score-score)<1e-8
  }),'Expert routing or projection disagrees with the reference.')
  const reference=[
   [5,4.126812260903552,-78.44715660779005],
   [12,9.557951092661462,27.86317877675866],
   [19,20.77180265941745,267.08458618565567],
   [26,41.199712382215,-964.8557405344252],
   [33,89.02620095049627,814.918867277415],
   [42,175.58064334187245,2824.378513966706]
  ]
  check(result.attention?.length===6&&reference.every(([block,norm,score],i)=>{
   const a=result.attention[i]
   return a.block===block&&Math.abs(a.norm-norm)<1e-8&&Math.abs(a.score-score)<1e-8
  }),'Attention calculation disagrees with the reference.')
  if(country==='France'||country==='sequence'){
  const expectedLayers=fs.readFileSync(path.join(__dirname,country==='France'?'sequence111.txt':'sequence110.txt'),'utf8').trim().split(/\r?\n/)
  check(result.sequence?.length===52&&expectedLayers.length===52&&expectedLayers.every((row,i)=>{
   const [id,kind,norm,score]=row.split(' '),v=result.sequence[i]
   return Number(id)===i&&Array.isArray(v)&&v.length===2&&Number.isFinite(v[0])&&Number.isFinite(v[1])
    &&Math.abs(v[0]-Number(norm))<1e-7&&Math.abs(v[1]-Number(score))<1e-6
  }),'A block output disagrees with the sequence reference.')
  }
  check(result.sequence?.length===52&&result.sequence.every(v=>v.length===2&&v.every(Number.isFinite)),'Incomplete sequence.')
  check(result.prompt?.length===5&&result.prompt.every(t=>Number.isInteger(t)&&t>=0&&t<131072),'Invalid input tokens.')
  check(result.top?.length===5&&new Set(result.top.map(t=>t.id)).size===5&&result.top.every((t,i)=>
   Number.isInteger(t.id)&&t.id>=0&&t.id<131072&&Number.isFinite(t.score)&&typeof t.piece==='string'&&t.piece.length<=256&&(!i||result.top[i-1].score>=t.score)),'Invalid vocabulary result.')
  return {...result,country,ms:Date.now()-start}
 }finally{
  signal.removeEventListener('abort',cancel)
  clearTimeout(timeout)
  if(child&&child.exitCode===null&&!child.killed)child.kill()
  await handle.close()
 }
}
module.exports={run,budget}
if(require.main===module){
 const controller=new AbortController()
 process.on('SIGINT',()=>controller.abort())
 run(controller.signal,p=>{if(p%10===0)console.error('Load and verify '+p+'%')},3072,()=>true,process.argv[2])
 .then(r=>console.log(JSON.stringify(r)))
 .catch(e=>{console.error(e.code?'Check the local model and worker, or retry after cancellation.':e.message);process.exitCode=1})
}