'use strict'
const {spawn}=require('node:child_process'),fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto'),{createInterface}=require('node:readline')
const {Core}=require('./core.cjs'),{Projects}=require('./projects.cjs'),{Router}=require('./routes.cjs'),{teams}=require('./teams.cjs')
const {qualify,shared}=require('./qualify.cjs')
const model='qwen2.5-0.5b-instruct-q4_k_m.gguf'
const sha='74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db'
const prompts=['Reply with just the number. What is 2 + 3?','Reply with just the number. What is 7 + 4?']
function check(ok,reason='Worker protocol error'){if(!ok)throw Error(reason)}
const folder=path.resolve(__dirname,'../CellExtra-Models')
async function hash(file){
 const h=createHash('sha256')
 for await(const b of fs.createReadStream(file))h.update(b)
 return h.digest('hex')
}
async function verify(){
 const win=process.platform==='win32'
 check(await hash(path.join(folder,model))===sha,'Model checksum mismatch')
 check(await hash(path.join(__dirname,win?'qwen76.exe':'qwen76-linux'))===(win?'890697c5d27685760b5a7302e2e1e363ee1aaf6e23ada7abd7218135603bde52':'ad85fbd7d9b74bffc4c4b650f0c3c27d74f52b79321deab5f47b4bd7c033bc7a'),'Worker checksum mismatch')
}
function pipe(cmd,args,cwd){
 const child=spawn(cmd,args,{cwd,windowsHide:true,stdio:['pipe','pipe','pipe'],env:{...process.env,OMP_NUM_THREADS:'2',OMP_THREAD_LIMIT:'2'}})
 const done=new Promise(resolve=>{child.once('close',resolve);child.once('error',resolve)})
 child.stdin.on('error',()=>{});child.stderr.resume()
 const it=createInterface({input:child.stdout})[Symbol.asyncIterator]()
 async function read(line){
  let t
  if(line!==undefined)child.stdin.write(line+'\n')
  try{
   const r=await Promise.race([it.next(),new Promise((_,no)=>{t=setTimeout(()=>no(Error('Cell timeout')),25000)})])
   check(!r.done,'Cell disconnected')
   return r.value
  }finally{clearTimeout(t)}
 }
 return {read,kill:()=>child.kill(),close:async()=>{
  child.stdin.end()
  const t=setTimeout(()=>child.kill(),3000)
  try{await done}finally{clearTimeout(t)}
 }}
}
async function worker(first,end){
 const p=pipe(path.join(__dirname,process.platform==='win32'?'qwen76.exe':'qwen76-linux'),[model,String(first),String(end),'2'],folder)
 try{check(await p.read()==='READY '+first+' '+end+' 896');return p}
 catch(e){await p.close();throw e}
}
// Fixed synthetic plan over local pipes or the one-use paired RC77 transport.
const {plan,mib}=require('./adaptive.cjs')
async function sampleLayers(linux){
 const p=await worker(linux?16:0,linux?24:8)
 try{
  const cmd='prefill '+(linux?'0000803f'.repeat(896):'20')
  const times=[]
  for(let i=0;i<6;i++){
   const start=performance.now(),reply=await p.read(cmd)
   check(linux?reply==='ok':reply.startsWith('hidden '))
   if(i)times.push((performance.now()-start)/8)
  }
  return times
 }finally{await p.close()}
}
class PipeCore extends Core{
 constructor(owner,reserve=3072){
  super(new Projects(new Router({threads:2,reserve}),teams()))
  this.p.select('this computer Qwen fixture',true)
  this.adaptive=true
  this.mode=owner?'owner':'editor';this.links=[{slot:1,pipe:true}]
 }
 live(l){return this.links.includes(l)&&l.pipe===true}
 act(action,extra={}){this.pact.command({action,project:this.p.current.id,confirm:true,...extra})}
 grant(){this.act('pledge',{mib:Math.min(1024,this.pact.measure().free),threads:2})}
 confirm(value){
  const x=this.p.exchange
  return x({action:'confirm',value,confirmed:x({action:'review',value}).peer}).out
 }
 reserved(){
  this.pact.watch()
  check(this.pact.phase==='reserved'&&this.r.hold,'Lease released')
  const d=this.pact.plan.data,p=d.parts.find(x=>x.slot===this.pact.slot)
  check(d.model==='Qwen2.5'&&d.layers===24&&d.required===1792&&p.mib===mib(p.last-p.first+1)&&p.threads===2&&p.first===(this.pact.slot?d.cut:0)&&p.last===(this.pact.slot?23:d.cut-1))
  return p
 }
}
async function guest(wire){
 check(process.platform==='linux'&&process.arch==='x64'&&/\bavx_vnni\b/.test(fs.readFileSync('/proc/cpuinfo','utf8')),'Unsupported CPU')
 const core=new PipeCore(false,wire?.reserve)
 let p,seq=0,finished=false,sampled=false,probes=0
 const send=x=>wire?wire.send(x):process.stdout.write(JSON.stringify(x)+'\n')
 try{
  await verify()
  send({sha,card:core.p.exchange({action:'card'}).out,cap:qualify(undefined,undefined,wire?.reserve),platform:process.platform})
  for await(const line of wire?wire.lines:createInterface({input:process.stdin})){
   check(line.length<10000)
   const q=JSON.parse(line)
   if(wire)check(wire.live()&&q.op!=='fault'&&seq<=108)
   if(q.op==='probe'){
    check(!sampled&&++probes<=10&&(q.pad===''||q.pad==='0'.repeat(7168)))
    send({probes})
   }else if(q.op==='sample'){
    check(!sampled&&probes===10&&core.pact.measure().free>=768&&require('node:os').availableParallelism()>=2)
    sampled=true
    send({times:await sampleLayers(true),free:core.pact.measure().free})
   }else if(q.op==='local'){
    check(sampled&&!core.pact.local&&!p);finished=true;return
   }else if(q.op==='pair'){
    check(sampled&&!core.pact.local)
    const ack=core.confirm(q.invite);core.grant();send({ack,vote:core.pact.packet()})
   }else if(q.op==='plan'){
    core.pact.accept(q.msg)
    if(core.pact.phase==='review'){
     const d=core.pact.plan.data
     check(d.model==='Qwen2.5'&&Number.isInteger(d.cut)&&d.required===1792&&d.layers===24&&d.members.length===2&&d.until<=Date.now()+240000)
     core.act('approve',{hash:core.pact.plan.hash})
    }
    send(core.pact.packet())
   }else if(q.op==='start'){
    const part=core.reserved()
    check(!p);p=await worker(part.first,part.last+1);send({first:part.first,last:part.last})
   }else if(q.op==='step'){
    core.reserved()
    check(q.seq===seq++&&/^[a-f0-9]{7168}$/.test(q.hex)&&q.hash===core.pact.plan.hash)
    const result=await p.read((q.predict?'step ':'prefill ')+q.hex)
    send({result,seq:q.seq})
   }else if(q.op==='fault'){
    p.kill();await p.close();p=null;send({stopped:true});return
    }else if(q.op==='finish'&&wire&&p&&seq>0){finished=true;return}
   else if(q.op==='stop'&&!wire)return
   else throw Error('Unknown command')
  }
 }finally{core.close();if(p)await p.close();if(finished)send({released:!core.r.hold})
  if(!wire)process.stdin.destroy()}
}
async function generate(front,question,tail){
 const start=performance.now()
 const ids=(await front.read('encode '+question)).split(' ')
 check(ids.shift()==='ids'&&ids.length>0&&ids.length<100)
 const prefix=ids.length,tokens=[],bytes=[]
 let first,steps=0
 for(let j=0;j<ids.length&&tokens.length<8;j++){
  const predict=j>=prefix-1
  let line=await front.read((predict?'step ':'prefill ')+ids[j])
  if(tail){check(line.startsWith('hidden '));line=await tail(line.slice(7),predict,j)}
  steps++
  if(!predict){check(line==='ok');continue}
  first??=Math.round(performance.now()-start)
  const [,id,hex]=line.split(' ')
  check(/^token [0-9]+ [0-9a-f]+$/.test(line))
  tokens.push(+id)
  if([151645,151643].includes(+id))break
  bytes.push(Buffer.from(hex,'hex'));ids.push(id)
 }
 return {tokens,text:Buffer.concat(bytes).toString().trim(),steps,firstMs:first,ms:Math.round(performance.now()-start)}
}
async function run(index=0,fault=false,progress=()=>{},wire,mode='compare',reserve=3072){
 check(['auto','compare'].includes(mode))
 check(process.platform==='win32'&&[0,1].includes(index))
 const core=new PipeCore(true,wire?.reserve??reserve),prompt=prompts[index]
 let front,linux,baseline
 try{
  progress('Verifying weights and workers')
  await verify()
  linux=wire||pipe('wsl.exe',['-d','Debian','--exec','node','split76.cjs','--guest'],__dirname)
  const rpc=async q=>JSON.parse(await linux.read(q===undefined?undefined:JSON.stringify(q)))
  const hello=await rpc()
  const capacity=()=>shared(qualify(undefined,undefined,wire?.reserve??reserve),hello.cap,768)&&(!wire||wire.live())
  check(hello.platform==='linux'&&hello.sha===sha&&capacity(),'Capacity or model mismatch')
  progress('Measuring link and per-layer CPU time')
  const small=[],large=[]
  for(let i=0;i<10;i++){
   const pad=i%2?'0'.repeat(7168):'',start=performance.now()
   check((await rpc({op:'probe',pad})).probes===i+1)
   const results=i%2?large:small
   results.push(performance.now()-start)
  }
  const guest=await rpc({op:'sample'})
  const frontTimes=await sampleLayers(false)
  const decision=plan(frontTimes,guest.times,small,large,core.pact.measure().free,guest.free)
  let cut=decision.cut
  const transport=wire?'TLS 1.3':'WSL pipe'
  const localOnly=mode==='auto'&&decision.route==='local'
  let reference
  if(localOnly)check((await rpc({op:'local'})).released)
  if(localOnly||mode==='compare'){
  progress(localOnly?'Selected Windows only':'Running the Windows reference')
  baseline=await worker(0,24)
  reference=await generate(baseline,prompt)
  await baseline.close();baseline=null
  check(reference.text===(index?'11':'5'),'Unexpected arithmetic result')
  if(localOnly)return {decision,mode,reference,model,transport,route:'local',release:true,logicalActivationBytes:0}
  }
  progress('Pairing Windows and Linux · PACT')
  const {ack,vote}=await rpc({op:'pair',invite:core.confirm(hello.card)})
  core.confirm(ack);core.grant()
  const l=core.links[0]
  core.pact.receive(l,vote)
  const updated=plan(frontTimes,guest.times,small,large,core.pact.local.mib,vote.offer.mib)
  if(updated.cut!==cut){
   if(mode==='auto')check(updated.route==='split','Capacity changed before dispatch')
   decision.previousCut=cut;Object.assign(decision,updated);cut=updated.cut
  }
  core.act('propose',{required:1792,cut,layers:24,model:'Qwen2.5',seconds:240})
  core.act('approve',{hash:core.pact.plan.hash})
  let msg=core.pact.receive(l,vote)
  async function pulse(){
   const report=await rpc({op:'plan',msg})
   msg=core.pact.receive(l,report)
  }
  await pulse();await pulse();await pulse()
  const a=core.reserved(),b=await rpc({op:'start'})
  check(a.last+1===cut&&b.first===cut&&b.last===23)
  front=await worker(a.first,a.last+1)
  progress('Windows layers 0–'+(cut-1)+' → Linux layers '+cut+'–23')
  const split=await generate(front,prompt,async(hex,predict,seq)=>{
   core.reserved()
   if(seq%5===0){await pulse();check(capacity(),'Host budget changed')}
   if(fault&&seq===2){const reply=await rpc({op:'fault'});check(!reply.stopped,'Linux worker stopped during execution')}
   if(wire)check(wire.live())
   const result=await rpc({op:'step',seq,hex,predict,hash:core.pact.plan.hash})
   check(result.seq===seq);return result.result
  })
  if(reference)check(JSON.stringify(split.tokens)===JSON.stringify(reference.tokens),'Token mismatch')
  check(split.text===(index?'11':'5'),'Unexpected arithmetic result')
  if(wire)check((await rpc({op:'finish'})).released)
  return {decision,mode,route:'split',reference,split,model,windowsLayers:[0,cut-1],linuxLayers:[cut,23],guestMiB:hello.cap.ram,logicalActivationBytes:split.steps*896*4,transport:wire?"TLS 1.3":"WSL pipe",sharedRam:wire?null:true,release:true}
 }finally{
  core.close()
  await Promise.all([front?.close(),baseline?.close(),linux?.close()])
  check(!core.r.hold,'Release failed')
 }
}
module.exports={run,guest,verify,worker,generate}
if(require.main===module){
 const main=process.argv.includes('--guest')?guest():run(process.argv.includes('--second')?1:0,process.argv.includes('--fault'),console.error,undefined,process.argv.includes('--auto')?'auto':'compare').then(x=>console.log(JSON.stringify(x)))
 main.catch(e=>{console.error(e.message);process.exitCode=1})
}
