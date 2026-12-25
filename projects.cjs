'use strict'
const {card}=require('./routes.cjs'),{model}=require('./engine.cjs')
const {createHash,randomUUID}=require('node:crypto')
const provider=require('./provider.cjs')
const federation=require('./federation.cjs')
const roles=['origin','relay','target']
function check(ok){if(!ok)throw Error('Project access refused')}
class Projects{
 constructor(router,exchange){
  this.r=router;this.exchange=exchange;this.list=new Map();this.spent=new Map()
  this.select('Personal',false)
 }
 select(name,shared){
  check(!this.r.active&&!this.r.configuring&&!this.r.engine.busy&&typeof name==='string'&&/^[A-Za-z0-9][A-Za-z0-9 _.-]{0,39}$/.test(name)&&name===name.trim()&&typeof shared==='boolean')
  const id=(shared?'Shared':'Private')+' · '+name
  check(this.list.has(id)||this.list.size<32)
  if(!this.list.has(id))this.list.set(id,{id,name,shared,notes:'',answer:'',inbox:[]})
  if(this.current?.id===id)return
  this.r.off();this.r.id=null
  this.current=this.list.get(id)
 }
 restore(record,expected){
  const p=require('./workspace.js').validate(record)
  check(expected===this.current.id)
  const base=p.name,prefix=p.shared?'Shared · ':'Private · '
  let name=base
  for(let i=2;this.list.has(prefix+name);i++){
   const suffix=' - '+i
   name=base.slice(0,40-suffix.length).trimEnd()+suffix
  }
  this.select(name,p.shared)
  this.current.notes=p.notes
  this.current.answer=p.answer
  if(p.architecture)this.current.architecture=p.architecture
 }
 state(){
  return {architecture:this.current.architecture||{version:1,nodes:[],edges:[]},revision:this.current.revision||0,project:this.current.id,shared:this.current.shared,projects:[...this.list.keys()],model}
 }
 async invitation(q){
  const {role,host}=q,lane=q.lane??1
  check(this.current.shared&&roles.includes(role))
  if(role==='relay')federation.label(q.cluster??'Cluster',lane)
  const key='route/'+role+'/'+(role==='relay'?lane:1)
  const endpoint=await this.r.ports.reserve(key,host,role==='target'?19702:role==='relay'?19701+2*(lane-1):0)
  try{return {value:this.issue(q,endpoint),port:endpoint.port}}catch(e){this.r.ports.clear(key);throw e}
 }
 issue({host,role,limit=1,notes=false,offer='',cluster='Cluster',lane=1},endpoint){
  check(this.current.shared&&roles.includes(role)&&Number.isInteger(limit)&&limit>=1&&limit<=20)
  if(role==='relay')federation.label(cluster,lane)
  const admission100=this.r.policy?.issue(role,offer)
  if(admission100?.worker==="private")check(!notes)
  return this.exchange.signRoute({admission100,...(role==='relay'?{cluster,lane}:{}),project:this.current.id,profile:this.r.profile,role,model:role==='target'&&offer?provider.modelId(offer):model,notes:role==='target'&&notes===true,limit:role==='target'?limit:0,
   expires:Date.now()+3600000,nonce:randomUUID(),tls:this.r.publicCard(host,endpoint)})
 }
 inspect(codes,role){
  check(this.current.shared&&Array.isArray(codes)&&codes.length===3&&roles.includes(role))
  const rows=codes.map((code,i)=>{
   const x=this.exchange.verifyRoute(code)
   this.r.policy?.verify(x)
   check(x.mine===(role===roles[i])&&x.role===roles[i]&&(x.model===model||(i===2&&provider.modelId(x.model)))&&x.project===this.current.id&&x.profile===this.r.profile)
   check(Number.isSafeInteger(x.expires)&&x.expires>Date.now()&&x.expires<=Date.now()+3600000)
   check(Number.isInteger(x.limit)&&(i===2?x.limit>=1&&x.limit<=20:x.limit===0))
   return {...x,...card(x.tls)}
  })
  if(this.r.adaptive||rows.some(x=>x.endpoint))rows.forEach((x,i)=>require('./ports84.cjs').verify(x.endpoint,i!==0))
  check(new Set(rows.map(x=>x.team)).size===3)
  federation.describe(rows)
  return rows
 }
 async approve({cards,role,confirm}){
  const rows=this.inspect(cards,role)
  const scope=createHash('sha256').update(JSON.stringify(cards)).digest('hex')
  const expires=Math.min(...rows.map(x=>x.expires)),owner=rows[2]
  const remaining=()=>owner.limit-(this.spent.get(owner.nonce)||0)
  const live=()=>Date.now()<expires&&(!this.r.policy||this.r.policy.allowed(role)&&rows.every(x=>require("./policy100.cjs").fresh(x.admission100)))
  const p=this.current
  const external=owner.model!==model
  if(role==='target'&&external){
   const rev=this.r.rev
   if(owner.model===require('./gateway99.cjs').id){check(this.r.service&&!owner.notes);this.r.gateway.available(owner.model)}else await provider.available(owner.model)
   check(rev===this.r.rev&&this.current===p&&live())
  }
  const grant={sender97:rows[0].team,group:federation.describe(rows),model:owner.model,external,notes:owner.notes===true,scope,expires,live,remaining,available:()=>live()&&remaining()>0,
   spend:()=>{check(live()&&remaining()>0);this.spent.set(owner.nonce,owner.limit-remaining()+1)}}
  if(grant.notes)grant.receive=text=>{
   check(this.current===p&&p.inbox.length<20)
   grant.spend()
   p.inbox.push({from:rows[0].team,text})
  }
  check(grant.available())
  await this.r.connect({cards:rows.map(x=>x.tls),role,confirm,grant})
 }
 async sendNote({project,route,text,confirm}){
  const r=this.r,p=this.current,rev=r.rev
  const x=r.rows.find(x=>x.id===route)
  check(p.shared&&project===p.id&&confirm===true&&text===p.notes&&text.trim()&&x?.note&&r.service&&!r.active&&!r.configuring&&r.mode==='Cluster')
  r.active=true
  try{await x.note(text);check(rev===r.rev)}finally{r.active=false}
 }
 async local({project,selected,port,prompt,confirm}){
  const r=this.r,p=this.current,started=Date.now()
  check(!r.hold&&confirm===true&&p.id===project&&r.mode==='Local'&&!r.active&&!r.configuring&&!r.engine.busy&&[1234,11434].includes(port))
  r.active=true
  try{
   await provider.available(selected,port)
   check(p===this.current&&r.mode==='Local')
   const text=await provider.ask(selected,prompt,port)
   check(p===this.current)
   p.answer=text
   return {text,device:'Local API',name:selected,ms:Date.now()-started}
  }finally{r.active=false}
 }
 async ask({project,prompt,confirm,selected=model,group,allowed}){
  const p=this.current
  check(project===p.id&&(p.shared||this.r.mode==='Local'))
  check(selected===model||(this.r.mode==='Cluster'&&this.r.rows.some(x=>x.grant?.model===selected)))
  const result=await this.r.ask(prompt,confirm,selected,group,allowed)
  check(this.current===p)
  p.answer=result.text
  return result
 }
}
module.exports={Projects}
