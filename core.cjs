'use strict'
const {createHash,randomUUID}=require('node:crypto')
const {listen,dial,read,bind}=require('./chain.cjs')
const {ips,card}=require('./routes.cjs')
const {valid}=require('./privacy.cjs')
function check(ok){if(!ok)throw Error('Core refused')}
const base='00000000-0000-0000-0000-000000000000'
class Core{
 constructor(projects){
  this.p=projects;this.r=projects.r;this.links=[];this.history=[];this.generation=0
  this.pact=new (require('./pact.cjs').Pact)(this)
  this.r.onClose=()=>this.close()
 }
 close(){
  this.r.ports.clear("core/")
  this.pact.reset();this.generation++
  for(const l of this.links){l.server?.close();l.socket?.destroy();l.control?.destroy()}
  this.links=[];this.history=[];this.mode='';this.label='Disconnected'
 }
 async invitation(q){
  const {host,role,slot}=q
  check(this.p.current.shared&&['owner','editor','viewer'].includes(role)&&[1,2].includes(slot))
  const key='core/'+slot
  const endpoint=await this.r.ports.reserve(key,host,role==='owner'?19740+slot:0)
  try{return {value:this.card(q,endpoint),port:endpoint.port}}catch(e){this.r.ports.clear(key);throw e}
 }
 card({host,role,slot},endpoint){
  check(this.p.current.shared&&['owner','editor','viewer'].includes(role)&&[1,2].includes(slot))
  return this.p.exchange.signRoute({admission100:this.r.policy?.issue(role),kind:'core75',project:this.p.current.id,slot,role,nonce:randomUUID(),expires:Date.now()+3600000,tls:this.r.publicCard(host,endpoint)})
 }
 inspect(codes){
  check(this.p.current.shared&&Array.isArray(codes)&&codes.length===2)
  const [a,b]=codes.map(code=>{
   const x=this.p.exchange.verifyRoute(code)
   this.r.policy?.verify(x)
   check(x.kind==='core75'&&x.project===this.p.current.id&&Number.isSafeInteger(x.expires)&&Date.now()<x.expires&&x.expires<=Date.now()+3600000)
   return {...x,...card(x.tls)}
  })
  check(a.mine!==b.mine&&a.role==='owner'&&['editor','viewer'].includes(b.role)&&[1,2].includes(a.slot)&&a.slot===b.slot&&a.host!==b.host&&a.fingerprint!==b.fingerprint)
  if(this.r.adaptive||a.endpoint||b.endpoint){const ports=require('./ports84.cjs');ports.verify(a.endpoint,true);ports.verify(b.endpoint,false)}
  const mine=a.mine?a:b
  check(this.r.id&&mine.fingerprint===new (require('node:crypto').X509Certificate)(this.r.id.cert).fingerprint256&&ips().includes(mine.host))
  return [a,b]
 }
 async connect({codes,confirm}){
  check(confirm===true&&!this.connecting&&this.r.service&&!this.pact.plan&&!this.pact.policy&&!this.pact.local)
  const [a,b]=this.inspect(codes),owner=a.mine,peer=owner?b:a
  check(!this.links.length||(owner&&this.mode==='owner'&&this.links.every(l=>l.slot!==a.slot&&l.peer.team!==b.team&&l.peer.host!==b.host&&l.peer.fingerprint!==b.fingerprint)))
  const key=createHash('sha256').update(JSON.stringify(codes)).digest('hex')
  const link={key,slot:a.slot,peer,host:owner?a.host:b.host,role:b.role,expires:Math.min(a.expires,b.expires),port:a.port??(19740+a.slot)}
  const gen=this.generation
  this.connecting=true
  try{
   if(owner){
    link.server=await bind({privateNetwork:true,host:a.host,port:link.port,binding:a.endpoint?{ports:this.r.ports,endpoint:a.endpoint}:null},listen(this.r.id,b.cert,s=>this.handle(link,s)))
    if(gen!==this.generation){link.server.close();throw Error('closed')}
   }
   this.links.push(link);this.mode=owner?'owner':b.role
   this.label=owner?'Waiting for peers':'Connecting'
  }finally{this.connecting=false}
 }
 live(l){return (!this.r.policy||this.r.policy.allowed('core')&&require('./policy100.cjs').fresh(l.peer.admission100))&&this.links.includes(l)&&l.expires>Date.now()&&ips().includes(l.host)&&!!this.r.service}
 head(){return this.history.at(-1)?.id||base}
 add(id,text,author){
  this.history.push({id,text,author})
  if(this.history.length>20)this.history.shift()
 }
 async handle(l,s){
  check(this.live(l))
  s.setTimeout(8000,()=>s.destroy())
  const q=await read(s)
  s.setTimeout(0)
  check(this.live(l)&&q.key===l.key)
  if(q.op==='pact'){
   const reply=this.pact.receive(l,q.pact)
   return s.end(JSON.stringify({key:l.key,pact:reply})+'\n')
  }
  check(!l.socket);l.socket=s
  try{
   check(typeof q.base==='string')
   if(q.op==='publish'){
    check(l.role==='editor')
    if(q.base===this.head()){
     const text=await this.r.screen(valid(q.text))
     check(this.live(l)&&!s.destroyed)
     if(q.base===this.head())this.add(randomUUID(),valid(text),'Editor '+l.slot)
     else return s.end(JSON.stringify({key:l.key,conflict:true})+'\n')
    }else return s.end(JSON.stringify({key:l.key,conflict:true})+'\n')
   }else check(q.op==='poll')
   const item=q.base===this.head()?null:this.history.at(-1)
   l.last=Date.now()
   s.end(JSON.stringify({key:l.key,item,coreSize:require('./presence91.cjs').count(this,false)})+'\n')
  }finally{l.socket=null}
 }
 async exchange(l,op,version,text){
  check(this.live(l)&&!l.busy)
  l.busy=true
  try{
   const s=await dial(this.r.id,l.peer.cert,{host:l.peer.host,localAddress:l.host,port:l.port})
   l.socket=s
   check(this.live(l))
   s.write(JSON.stringify({key:l.key,op,base:version,text})+'\n')
   const reply=await read(s)
   check(this.live(l)&&reply.key===l.key&&!reply.conflict&&(!reply.item||typeof reply.item==='object'))
   if(reply.item){
    const it=reply.item
    check(typeof it.id==='string'&&/^[a-f0-9-]{36}$/.test(it.id)&&['Owner','Editor 1','Editor 2'].includes(it.author))
    const clean=await this.r.screen(valid(it.text))
    check(this.live(l)&&this.head()===version)
    this.add(it.id,valid(clean),it.author)
   }
   l.last=Date.now();l.coreSize=reply.coreSize===3?3:2
   this.label='Connected'
  }finally{l.socket?.destroy();l.socket=null;l.busy=false}
 }
 async heartbeat(){
  this.pact.advance()
  if(!this.links.length||this.mode==='owner')return
  const l=this.links[0]
  if(l.polling||!this.live(l))return
  l.polling=true
  try{
   const s=await dial(this.r.id,l.peer.cert,{host:l.peer.host,localAddress:l.host,port:l.port})
   l.control=s;s.setTimeout(8000,()=>s.destroy())
   check(this.live(l))
   s.write(JSON.stringify({key:l.key,op:'pact',pact:this.pact.packet()})+'\n')
   const response=await read(s)
   check(this.live(l)&&response.key===l.key)
   this.pact.accept(response.pact)
  }catch{if(this.live(l)&&this.pact.plan)this.pact.reset('Coordinator unavailable')}
  finally{l.control?.destroy();l.control=null;l.polling=false}
 }
 async tick(){
  if(!this.links.length)return
  if(!this.links.every(l=>this.live(l)))return this.close()
  if(this.mode==='owner'){
   this.label=this.links.filter(l=>Date.now()-l.last<18000).length+' peers online'
   return
  }
  const l=this.links[0]
  if(!l.busy&&!this.publishing&&!this.r.active){
   try{await this.exchange(l,'poll',this.head())}catch{if(this.live(l))this.label='Sync paused · retrying'}
  }
 }
 async publish({project,version,text,confirm}){
  const l=this.links[0]
  check(confirm===true&&this.links.length&&this.live(l)&&!this.publishing&&!l.busy&&project===this.p.current.id&&this.mode!=='viewer'&&version===this.head())
  this.publishing=true
  try{
   const safe=valid(await this.r.screen(valid(text)))
   check(this.live(l)&&this.head()===version)
   if(this.mode==='owner')this.add(randomUUID(),safe,'Owner')
   else await this.exchange(l,'publish',version,safe)
  }finally{this.publishing=false}
 }
 state(){
  return {connected91:require('./presence91.cjs').count(this),role:this.mode||'',label:this.label||'Disconnected',head:this.head(),history:this.history,
   slots:this.links.map(l=>l.slot),busy:!!this.publishing}
 }
}
module.exports={Core}
