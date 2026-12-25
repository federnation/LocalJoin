'use strict'
const os=require('node:os')
const {randomUUID,createHash}=require('node:crypto')
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b
function check(x){if(!x)throw Error('PACT refused')}
function capacity(r){
 const reserve=r.engine.reserve||3072
 return {total:Math.floor(os.totalmem()/1048576),free:Math.max(0,Math.floor(os.freemem()/1048576)-reserve),
  reserve,threads:Math.min(os.availableParallelism(),r.engine.threads||4),busy:!!(r.active||r.engine.busy)}
}
function offer(o){
 check(o&&int(o.mib,256,1048576)&&int(o.threads,1,128)&&typeof o.token==='string'&&/^[a-f0-9-]{36}$/.test(o.token))
 return {mib:o.mib,threads:o.threads,token:o.token}
}
// Equal-sized logical layer groups for planning only. No tensor data on the control channel.
function partition(members,required,layers){
 check(int(required,256,3145728)&&int(layers,members.length,4096))
 const caps=members.map(m=>Math.floor(m.mib*layers/required))
 check(caps.every(n=>n>0)&&caps.reduce((a,b)=>a+b,0)>=layers)
 const counts=caps.map(()=>1)
 for(let left=layers-members.length;left>0;left--){
  const ratios=caps.map((n,i)=>(n-counts[i])/n)
  counts[ratios.indexOf(Math.max(...ratios))]++
 }
 let start=0
 return counts.map((n,i)=>{
  const part={slot:members[i].slot,first:start,last:start+n-1,mib:Math.ceil(required*n/layers),threads:members[i].threads}
  start+=n
  return part
 })
}
function assignment(core,data){
 if(data.cut===undefined)return partition(data.members,data.required,data.layers)
 check(core.adaptive===true&&data.model==='Qwen2.5'&&data.layers===24&&data.required===1792)
 return require('./adaptive.cjs').parts(data.members,data.cut)
}
class Pact{
 constructor(core,measure=capacity){
  this.c=core;this.r=core.r;this.measure=()=>measure(this.r);this.reset()
 }
 reset(reason='Idle'){
  if(this.policy&&this.r.hold)reason+=' · local scheduling restored'
  this.policy=null
  this.r.hold=false;this.plan=null;this.phase='idle';this.reason=reason
  this.vote=false;this.local=null;this.peers=new Map();this.last=0;this.ready=false
 }
 get slot(){return this.c.mode==='owner'||!this.c.links.length?0:this.c.links[0].slot}
 members(){
  return [{slot:0,...offer(this.local)},...this.c.links.map(l=>{
   const peer=this.peers.get(l.slot)
   check(peer&&Date.now()-peer.at<18000&&this.c.live(l))
   return {slot:l.slot,...offer(peer.offer)}
  })].sort((a,b)=>a.slot-b.slot)
 }
 arm(q,cap){
  const limit=require('./qualify.cjs').qualify(cap.total*1048576,cap.free*1048576,cap.reserve).limit
  check(!this.policy&&!this.local&&!this.plan&&!this.c.adaptive)
  check(int(q.mib,256,limit)&&int(q.threads,1,cap.threads)&&int(q.seconds,30,900)&&int(q.required,256,3145728)&&int(q.layers,1,4096))
  check(['Synthetic','Qwen2.5','Qwen4','DeepSeek'].includes(q.model)&&this.c.links.every(l=>this.c.live(l)))
  const target={model:q.model,required:q.required,layers:q.layers,seconds:q.seconds}
  this.policy={target,mib:q.mib,threads:q.threads,expires:Date.now()+120000,project:q.project}
  this.reason='Waiting for matching contributions'
  this.advance()
 }
 refreshOffer(){
  const p=this.policy,cap=this.measure()
  const mib=Math.min(p.mib,Math.floor(cap.free/64)*64),threads=Math.min(p.threads,cap.threads)
  if(mib<256||threads<1){this.local=null;this.reason='Waiting for available capacity';return}
  if(!this.local||this.local.mib!==mib||this.local.threads!==threads)this.local=offer({mib,threads,token:randomUUID()})
 }
 negotiate(){
  const p=this.policy,t=p.target
  if(!this.local||!this.c.links.every(l=>{
   const info=this.peers.get(l.slot)
   return info?.offer&&info.intent===digest(t)&&Date.now()-info.at<18000&&this.c.live(l)
  })){this.reason='Waiting for matching contributions';return}
  const members=this.members()
  if(t.layers<members.length||members.some(m=>m.mib*t.layers<t.required)||members.reduce((n,m)=>n+Math.floor(m.mib*t.layers/t.required),0)<t.layers){
   this.reason='Waiting for enough memory for all groups';return
  }
  const data={version:'0.1',id:randomUUID(),...t,members,until:Date.now()+t.seconds*1000,automatic:true}
  data.parts=assignment(this.c,data)
  this.plan={data,hash:digest(data)};this.phase='review';this.vote=true;this.reason='Waiting for matching votes'
 }
 command(q){
  this.watch()
  const cap=this.measure()
  check(q.confirm===true&&q.project===this.c.p.current.id&&!this.c.connecting)
  if(q.action==='release'){this.reset('Released locally');return}
  if(q.action==='negotiate')return this.arm(q,cap)
  check(!this.policy)
  if(q.action==='pledge'){
   const limit=require('./qualify.cjs').qualify(cap.total*1048576,cap.free*1048576,cap.reserve).limit
   check(!this.plan&&int(q.mib,256,limit)&&int(q.threads,1,cap.threads))
   this.local=offer({mib:q.mib,threads:q.threads,token:randomUUID()})
   this.reason='Pledged';return
  }
  if(q.action==='propose'){
   check(this.slot===0&&!this.plan&&int(q.seconds,30,900)&&['Qwen2.5','Qwen4','DeepSeek','Synthetic'].includes(q.model))
   const members=this.members()
   const data={version:'0.1',id:randomUUID(),model:q.model,required:q.required,layers:q.layers,members,
    ...(this.c.adaptive?{cut:q.cut}:{}),until:Date.now()+q.seconds*1000}
   data.parts=assignment(this.c,data);this.plan={data,hash:digest(data)};this.phase='review';this.reason='Waiting for all Cells'
   return
  }
  check(q.action==='approve'&&this.phase==='review'&&this.plan?.hash===q.hash&&this.local)
  this.vote=true;this.advance()
 }
 watch(){
  if(this.policy){
   if(this.policy.project!==this.c.p.current.id||this.c.links.some(l=>!this.c.live(l)))return this.reset('Session changed')
   if(!this.plan){
    if(Date.now()>=this.policy.expires)return this.reset('Negotiation expired')
    this.refreshOffer()
   }
  }
  if(!this.plan)return
  const now=Date.now()
  if(now>=this.plan.data.until)return this.reset('Lease expired')
  if(this.c.links.some(l=>!this.c.live(l)))return this.reset('Link closed')
  if(this.slot!==0?now-this.last>18000:this.c.links.some(l=>now-(this.peers.get(l.slot)?.at||0)>18000))return this.reset('Heartbeat lost')
  if(!this.r.hold)return
  const cap=this.measure(),part=this.plan.data.parts.find(m=>m.slot===this.slot)
  if(cap.busy&&!this.ready){this.reason='Finishing current job';return}
  if(cap.busy||cap.free<part.mib||cap.threads<part.threads)return this.reset('Capacity changed')
  this.ready=true
  this.reason=this.phase==='reserved'?'DEE assignment reserved':'Waiting for readiness'
 }
 advance(){
  this.watch()
  if(this.policy&&!this.plan&&this.slot===0)this.negotiate()
  if(!this.plan||this.slot!==0)return
  const peers=this.c.links.map(l=>this.peers.get(l.slot))
  if(this.phase==='review'&&this.vote&&peers.every(p=>p.hash===this.plan.hash&&p.vote)){
   this.phase='drain';this.r.hold=true;this.watch()
  }
  if(this.plan&&this.phase==='drain'&&this.ready&&peers.every(p=>p.hash===this.plan.hash&&p.ready)){
   this.phase='reserved';this.reason='DEE assignment reserved'
  }
 }
 packet(){
  this.watch()
  return {intent:this.policy?digest(this.policy.target):'',offer:this.local,hash:this.plan?.hash||'',vote:this.vote,ready:this.ready}
 }
 receive(l,q){
  check(this.c.mode==='owner'&&this.c.live(l))
  this.watch()
  const o=q.offer?offer(q.offer):null
  const previous=this.peers.get(l.slot)
  if(this.plan){
   const expected=this.plan.data.members.find(m=>m.slot===l.slot)
   if(!o||!expected||expected.token!==o.token||expected.mib!==o.mib||expected.threads!==o.threads||
      (previous?.vote&&(!q.vote||q.hash!==this.plan.hash))||
      (this.phase!=='review'&&(q.hash!==this.plan.hash||q.vote!==true)))this.reset('A Cell withdrew')
  }
  this.peers.set(l.slot,{offer:o,intent:q.intent,hash:q.hash,vote:q.vote===true,ready:q.ready===true&&this.phase!=='review',at:Date.now()})
  this.advance()
  return {plan:this.plan,phase:this.phase}
 }
 accept(msg){
  this.watch()
  check(this.slot!==0)
  if(!msg.plan){if(this.plan)this.reset('Coordinator released');return}
  const {data,hash}=msg.plan
  if(!this.local)return
  check(hash===digest(data)&&data.version==='0.1'&&data.until>Date.now()&&data.until<=Date.now()+900000&&Number.isSafeInteger(data.until))
  check(['Qwen2.5','Qwen4','DeepSeek','Synthetic'].includes(data.model)&&Array.isArray(data.members)&&int(data.members.length,2,3))
  const slots=data.members.map(x=>x.slot)
  check(slots[0]===0&&new Set(slots).size===slots.length&&slots.every(n=>int(n,0,2)))
  data.members.forEach(offer)
  const mine=data.members.find(m=>m.slot===this.slot)
  check(mine&&digest(offer(mine))===digest(this.local)&&digest(data.parts)===digest(assignment(this.c,data)))
  if(this.policy){
   const t=this.policy.target
   check(data.automatic===true&&data.cut===undefined&&Object.keys(t).every(k=>t[k]===data[k])&&data.until<=Date.now()+t.seconds*1000)
   check(data.members.length>=2&&this.measure().free>=data.parts.find(m=>m.slot===this.slot).mib)
   this.vote=true
  }else check(!data.automatic)
  if(!this.plan){check(msg.phase==='review');this.plan=msg.plan;this.phase='review';this.reason='Review proposal'}
  check(this.plan.hash===hash)
  if(msg.phase==='drain'||msg.phase==='reserved'){
   check(this.vote&&(msg.phase==='drain'||this.ready))
   this.phase=msg.phase;this.r.hold=true
  }else check(msg.phase==='review'&&this.phase==='review')
  this.last=Date.now();this.watch()
 }
 state(){
  this.advance()
  return {policy:this.policy,cap:this.measure(),local:this.local,slot:this.slot,phase:this.phase,reason:this.reason,hold:!!this.r.hold,
   vote:this.vote,ready:this.ready,plan:this.plan,peers:[...this.peers].map(([slot,p])=>({slot,offer:p.offer,online:Date.now()-p.at<18000,vote:p.vote,ready:p.ready}))}
 }
}
module.exports={Pact,partition}
