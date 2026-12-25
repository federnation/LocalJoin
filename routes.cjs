'use strict'
const os=require('node:os'),net=require('node:net')
const {X509Certificate,randomUUID}=require('node:crypto')
const {execFileSync}=require('node:child_process')
const transport=require('./chain.cjs'),{guard,valid}=require('./privacy.cjs'),{model}=require('./engine.cjs')
const scheduler95=require('./scheduler95.cjs')
const fed=require('./federation.cjs')
const privateIP=h=>net.isIPv4(h)&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)
let approvedHosts=[],expires=0
async function networks(){
 if(process.platform!=='win32')return
 try{
  const {stdout}=await require('node:util').promisify(require('node:child_process').execFile)('pwsh',['-NoProfile','-NonInteractive','-File',require.resolve('./profiles62.ps1')],{timeout:10000,windowsHide:true})
  approvedHosts=JSON.parse(stdout).filter(p=>['Private','DomainAuthenticated'].includes(p.category)).map(p=>p.host)
  expires=Date.now()+25000
 }catch{approvedHosts=[];expires=0}
}
const ips=()=>Object.values(os.networkInterfaces()).flat().filter(x=>!x.internal&&privateIP(x.address)&&(process.platform!=='win32'||Date.now()<expires&&approvedHosts.includes(x.address))).map(x=>x.address)
const pin=cert=>new X509Certificate(cert).fingerprint256
function identity(){
 if(process.platform==='win32')return JSON.parse(execFileSync('pwsh',['-NoProfile','-File',require.resolve('./Identity29.ps1'),'-Count','2'],{windowsHide:true}))[0]
 const key=execFileSync('openssl',process.platform==='darwin'?['ecparam','-name','prime256v1','-genkey','-noout']:['genpkey','-algorithm','EC','-pkeyopt','ec_paramgen_curve:prime256v1'],{encoding:'utf8'})
 const cert=execFileSync('/bin/sh',['-c','cat | openssl "$@"','openssl','req','-new','-x509','-key','/dev/stdin','-days','1','-subj','/CN=worker.link.invalid',...(process.platform==='darwin'?[]:['-addext','subjectAltName=DNS:worker.link.invalid'])],{encoding:'utf8',input:key})
 return {cert,key}
}
function check(x){if(!x)throw Error('Invalid settings')}
function card(raw){
 check(typeof raw==='string'&&raw.length<4096)
 const x=JSON.parse(Buffer.from(raw,'base64').toString('utf8'))
 check(((x.v===70&&x.endpoint===undefined)||(x.v===84&&x.endpoint))&&privateIP(x.host)&&/^[A-Za-z0-9._-]{1,63}$/.test(x.name)&&typeof x.cert==='string')
 const cert=new X509Certificate(x.cert)
 check(cert.toString().trim()===x.cert.trim()&&Date.parse(cert.validTo)>Date.now())
 return {endpoint:x.endpoint,port:x.endpoint?.port,name:x.name,host:x.host,cert:cert.toString(),fingerprint:pin(x.cert)}
}
function score(m,rtt,long,expected=model){
 if(!m||m.model!==expected||m.ready!==true||!Number.isInteger(m.free)||m.free<7168||!Number.isInteger(m.load)||m.load<0||m.load>=95||![1,2,3,4].includes(m.threads)||!(expected===model?['cpu','intel','amd']:['api']).includes(m.device)||!Number.isFinite(rtt)||rtt<0||rtt>5000)return -Infinity
 return Math.round(100-m.load+Math.min(16,(m.free-7168)/1024)+m.threads*4+(long&&['intel','amd'].includes(m.device)?20:0)-rtt/12)
}
function timingKey(x,prompt){return [x.id,x.metrics?.device,x.metrics?.threads,Buffer.byteLength(prompt)>=384?'long':'short'].join('/')}
function rank(rows,mode,prompt,times=new Map()){
 check(['Local','Cluster','Automatic'].includes(mode))
 return rows.filter(x=>x.allowed===true&&(mode==='Automatic'||x.local===(mode==='Local')))
 .map(x=>{
   const long=Buffer.byteLength(prompt)>=384
   const base=score(x.metrics,x.rtt,long,x.grant?.model)
   const fit95=Number.isFinite(base)&&scheduler95.evaluate(x,long)
   const penalty95=Math.min(60,Math.round((times.get(timingKey(x,prompt))||0)/1500))
   return {...x,fit95,penalty95,score:fit95?base+fit95.delta+(x.local?8:0)-penalty95:-Infinity}
 })
 .filter(x=>Number.isFinite(x.score)).sort((a,b)=>b.score-a.score)
}
async function bounded(fn,ms=5000){
 let timer
 try{return await Promise.race([fn(),new Promise((_,no)=>{timer=setTimeout(()=>no(Error('Probe timed out')),ms)})])}
 finally{clearTimeout(timer)}
}
function safeError(e){
 return /^Claudia (classify|redact) HTTP [0-9]{3} [A-Z_]{1,60}$/.test(e?.message)?e.message:'Screening refused or unavailable'
}
async function qualify(service){
 const safe=await service.check('Please send the receipt to maria.rossi@example.org.')
 check(safe==='Please send the receipt to the intended recipient.')
}
class Router{
 constructor(engine){this.gateway=new (require('./gateway99.cjs').Gateway)();this.security=new (require('./security97.cjs').Security)();this.ports=new (require("./ports84.cjs").Ports)(h=>ips().includes(h));this.engine=engine;this.times=new Map();this.rows=[];this.mode='Local';this.profile='Home';this.hosting=[];this.active=false;this.last=null;this.refusal='';this.rev=0;this.privacy='Off';this.service=null}
 async enablePrivacy(kind){
  check(!this.active&&!this.configuring&&this.privacy==='Off')
  this.refusal=''
  check(kind==='localhost'||(kind==='isolated'&&process.platform==='win32'&&os.freemem()>=20*2**30&&!this.engine.busy))
  const rev=this.rev
  this.privacy='Starting'
  let service
  try{
   service=kind==='localhost'?{check:guard(),stop:()=>{}}:await require('./claudia.cjs').isolated()
   check(rev===this.rev)
   this.privacy='Testing redaction'
   await qualify(service)
   check(rev===this.rev)
   this.service=service
   this.privacy=kind==='localhost'?'Local API · tested':'EXP06 · tested'
   service.end?.then(()=>{if(this.service===service)this.stopPrivacy()})
  }catch(e){
   if(service)await service.stop()
   if(rev===this.rev)this.refusal=safeError(e)
   this.privacy='Off'
   throw Error('Claudia unavailable')
  }
 }
 stopPrivacy(){
  const old=this.service;this.service=null;this.privacy='Off'
  if(old)void old.stop()
 }
 async screen(t,max){
  const guard=this.service
  check(guard)
  try{
   const safe=await guard.check(t,max)
   check(guard===this.service)
   return safe
  }catch(e){
   if(guard===this.service){
    this.refusal=safeError(e)
   }
   throw Error('Screening refused')
  }
 }
 local(){return {id:'local',name:os.hostname(),local:true,allowed:true,metrics:this.engine.metrics(),rtt:0}}
 publicCard(host,endpoint){
  check(ips().includes(host))
  this.id??=identity()
  const name=os.hostname().replace(/[^a-zA-Z0-9._-]/g,'-').slice(0,63)
  return Buffer.from(JSON.stringify({v:endpoint?84:70,endpoint,name,host,cert:this.id.cert})).toString('base64')
 }
 async connect(q){
  check(!this.active&&!this.configuring&&q.confirm===true&&this.id&&['origin','relay','target'].includes(q.role))
  this.configuring=true
  try{
   const [a,b,c]=q.cards.map(card)
   check(q.cards.length===3&&new Set([a.host,b.host,c.host]).size===3&&new Set([a.fingerprint,b.fingerprint,c.fingerprint]).size===3)
   const mine={origin:a,relay:b,target:c}[q.role]
   check(mine.fingerprint===pin(this.id.cert)&&ips().includes(mine.host))
   const profile=this.profile,rev=this.rev,approved=()=>rev===this.rev&&profile===this.profile&&ips().includes(mine.host)
   const guard97=q.role==='target'?this.security.target(randomUUID(),q.grant?.sender97||a.fingerprint,a.name+' · '+(q.grant?.sender97||a.fingerprint).slice(0,8),!!q.grant?.receive):null
   const grant=q.grant,live=()=>!this.security.locked&&!guard97?.blocked&&approved()&&(!grant||(!grant.disabled&&grant.live()))
   const group=grant?.group,port=b.port??(19701+2*((group?.slot||1)-1)),targetPort=c.port??19702
   if(a.endpoint||b.endpoint||c.endpoint){
    check(grant&&a.endpoint&&b.endpoint&&c.endpoint)
    for(const x of [a,b,c])require('./ports84.cjs').verify(x.endpoint,x!==a)
   }
   const binding=mine.endpoint?{ports:this.ports,endpoint:mine.endpoint}:null
   const provider=grant?.model===require('./gateway99.cjs').id?this.gateway:require('./provider.cjs')
   const offered=()=>{
    const m=this.engine.metrics()
    if(grant?.external)return {...m,model:grant.model,threads:1,device:'api',ready:!this.hold&&!this.engine.busy&&m.load<95&&m.free>=4096+this.engine.reserve}
    return m
   }
   const presence91={live,id94:randomUUID(),share94:false,path:[a,b,c].map(v=>v===mine?null:{name:v.name,fingerprint:v.fingerprint}),peers:[a,b,c].filter(v=>v!==mine).map(v=>v.fingerprint)}
   const cfg={guard97,seen91:()=>{presence91.at=Date.now()},receive:grant?.receive,scope:grant?.scope,host:mine.host,profile,privateNetwork:true,enabled:true,approved:live,origin:a.cert,relay:b.cert,target:c.cert,metrics:async()=>{if(grant?.external)await provider.available(grant.model);const m=offered()
     const ready=guard97?.jobs!==false&&!this.hold&&!!this.service&&(!grant||grant.available())&&m.ready
     const result={...m,ready}
     if(presence91.share94&&this.service&&live()&&grant?.available()){
      try{const t=require('./telemetry94.cjs').report(this,m,ready);if(t)result.telemetry94=t}catch{}
     }
     return result}}
   const name=[a,b,c].map(x=>x.name+' ('+x.host+(x.port?':'+x.port:'')+')').join(' → ')
   if(q.role==='origin'){
    check(!this.hosting.length&&this.rows.length<4&&!this.rows.some(r=>r.name===name))
    if(group)fed.compatible(this.rows,group)
    const next={host:b.host,port},id=this.id
    this.rows.push({presence91,name,grant,requiresGuard:true,id:randomUUID(),local:false,allowed:true,note:grant?.notes?t=>transport.note(cfg,id,next,t,(text,max)=>this.screen(text,max)):null,probe:()=>transport.probe(cfg,id,next),run:t=>transport.send(cfg,id,next,t,(text,max)=>this.screen(text,max))})
   }else{
    check(!this.rows.length&&(!this.hosting.length||q.role==='relay'&&this.hosting.length<4&&this.hosting.every(h=>h.role==='relay'&&h.grant?.group?.id===group?.id)))
    if(group)fed.compatible(this.hosting,group)
    if(q.role==='target'&&!grant?.external)check(this.engine.ready)
    const s=q.role==='relay'?await transport.relay({...cfg,port,binding},this.id,{host:c.host,port:targetPort}):
     await transport.destination({...cfg,port:targetPort,binding},this.id,async t=>{
      check(!this.hold)
      if(!grant?.external){if(grant)grant.spend();return this.engine.ask(t)}
      await provider.available(grant.model)
      check(guard97.permit(false)&&!this.hold&&live()&&offered().ready)
      grant.spend();this.engine.busy=true
      try{return await provider.ask(grant.model,t)}finally{this.engine.busy=false}
     },(text,max)=>this.screen(text,max))
    if(!live()){s.close();throw Error('Route revoked')}
    this.hosting.push({guard97,presence91,s,name,role:q.role,grant})
   }
  }finally{this.configuring=false}
 }
 dropGroup(id){
  check(!this.active&&!this.configuring&&typeof id==='string'&&this.rows.some(x=>x.grant?.group?.id===id))
  for(const x of this.rows)if(x.grant?.group?.id===id)x.grant.disabled=true
  this.prune()
 }
 prune(){
  this.ports.prune()
  const keep=x=>!x.grant||(!x.grant.disabled&&x.grant.live())
  for(const x of this.hosting)if(!keep(x))x.s.close()
  for(const x of this.rows)if(!keep(x)){
   for(const key of this.times.keys())if(key.startsWith(x.id+'/'))this.times.delete(key)
  }
  this.hosting=this.hosting.filter(keep)
  this.rows=this.rows.filter(keep)
 }
 off(){
  this.gateway.stop()
  this.ports.clear()
  this.onClose?.()
  this.rev++;this.times.clear();this.mode='Local';this.rows=[]
  for(const x of this.hosting)x.s.close()
  this.hosting=[];this.last=null
 }
 async refresh(){
  if(this.refreshing)return this.refreshing
  this.refreshing=Promise.all(this.rows.map(async x=>{
   const start=Date.now()
   try{
    const m=await bounded(x.probe)
    if(x.presence91)x.presence91.at=Date.now()
    x.rtt=Date.now()-start
    x.report94=m?.model===x.grant?.model&&x.grant&&x.rtt<=5000?require('./telemetry94.cjs').parse(m.telemetry94):null
    x.metrics=Number.isFinite(score(m,x.rtt,false,x.grant?.model))?{ready:true,model:m.model,threads:m.threads,device:m.device,free:m.free,load:m.load}:null
   }catch{x.metrics=null;x.report94=null;if(x.presence91)x.presence91.at=undefined}
   x.at=Date.now()
  }))
  try{await this.refreshing}finally{this.refreshing=null}
 }
 async ask(prompt,confirm,selected=model,group,allowed){
  valid(prompt)
  check(!this.hold&&!this.active&&!this.configuring)
  const mode=this.mode==='Automatic'&&confirm!==true?'Local':this.mode,rev=this.rev
  if(mode!=='Local')check(confirm===true)
  if(group)check(mode==='Cluster')
  if(mode==='Cluster')check(this.rows.length>0)
  this.active=true
  try{
   const plan=await this.plan95(prompt,mode,rev,selected,group,allowed)
   if(!plan)throw Error('No eligible route')
   return await this.deliver95(prompt,plan,rev)
  }finally{this.active=false}
 }
 async plan95(prompt,mode,rev,selected,group,allowed,allowLocal=true){
   const eligible=fed.scope(this.rows,selected,group,allowed)
   const permitted=x=>this.rows.includes(x)&&x.allowed===true&&(!x.requiresGuard||!!this.service)&&
    (x.grant?.model??model)===selected&&(!x.grant||!x.grant.disabled&&x.grant.available())
   const candidates=mode==='Local'?[]:eligible.filter(permitted)
   // Metadata only. Rank again after bounded checks so a change in load can change the winner.
   const checked=await Promise.all(candidates.map(async x=>{
    try{
     let device,threads
     for(let round=0;round<2;round++){
      if(rev!==this.rev||this.hold||!permitted(x))return null
      const start=Date.now(),m=await bounded(x.probe),at=Date.now(),rtt=at-start
      if(!Number.isFinite(score(m,rtt,false,selected)))return null
      if(round&&(device!==m.device||threads!==m.threads))return null
      device=m.device;threads=m.threads
      const report94=x.grant?require('./telemetry94.cjs').parse(m.telemetry94):null
      if(x.grant&&m.telemetry94!==undefined&&!report94)return null
      if(report94&&(report94.busy||!report94.ready))return null
      if(round)return {...x,source95:x,at,rtt,report94,metrics:{model:m.model,ready:true,device,threads,load:m.load,free:m.free}}
     }
    }catch{return null}
   }))
   check(rev===this.rev&&!this.hold)
   const local={...this.local(),localReserve95:this.engine.reserve}
   const inputs=checked.filter(x=>x&&permitted(x.source95))
   if(allowLocal&&mode!=='Cluster'&&selected===model)inputs.unshift(local)
   const ranked=rank(inputs,mode,prompt,this.times)
   const choices=mode==='Cluster'?fed.balance(ranked,eligible):ranked
   for(const x of choices){
    if(!x.local&&!permitted(x.source95))continue
    check(rev===this.rev&&!this.hold)
    return {x,decision95:scheduler95.explain(x,choices,mode),permitted}
   }
 }
 async deliver95(prompt,{x,decision95,permitted},rev){
    check(rev===this.rev&&!this.hold&&(x.local||permitted(x.source95)))
    this.running96??=new Set()
    this.running96.add(x.id)
    try{
    const start=Date.now()
    this.running94=x.id
    const text=await (x.local?this.engine.ask(prompt,true):x.run(prompt))
    check(rev===this.rev)
    const source=this.rows.find(row=>row.id===x.id)
    if(source)source.completed=(source.completed||0)+1
    this.last={decision95,group:x.grant?.group?.id,cluster:x.grant?.group?.name,name:x.name,ms:Date.now()-start,device:x.local?this.engine.actual:x.metrics.device,score:x.score}
    const key=timingKey(x,prompt)
    this.times.set(key,Math.round((this.times.get(key)??this.last.ms)*0.6+this.last.ms*0.4))
    return {text:valid(text,8192),...this.last}
    }finally{this.running96.delete(x.id);this.running94=null}
 }
 status(){
  return {reserved:[...this.ports.pending.values()].filter(x=>x.endpoint.port).map(x=>x.endpoint.port),groups:fed.summary(this.rows),privacy:this.privacy,screened:!!this.service,refusal:this.refusal,mode:this.mode,profile:this.profile,active:this.active||this.engine.busy,last:this.last,addresses:ips(),threads:this.engine.threads,reserve:this.engine.reserve,device:this.engine.device,devices:this.engine.devices,phase:this.engine.phase,hosting:this.hosting.map(({role,name,grant})=>({role,name,group:grant?.group,remaining:grant?.remaining(),expires:grant?.expires})),rows:[this.local(),...this.rows.map(({name,id,at,metrics,rtt,grant,allowed})=>({eligible87:allowed===true&&(!grant||grant.available()),name,id,group:grant?.group,model:grant?.model??model,at,metrics:Date.now()-at<=20000?metrics:null,rtt}))]}
 }
}
module.exports={ips,qualify,safeError,Router,rank,score,card,identity,networks}
