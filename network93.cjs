'use strict'
// A local view only. Opaque keys survive polls, but no certificates leave this module.
const keys=new WeakMap()
function snapshot(core,worker={},now=Date.now()){
 const r=core.r, previous=keys.get(r)||new Map(),current=new Map()
 const cells=[],routes=[]
 function add(peer,online,role){
  const key=peer.fingerprint
  if(!current.has(key)){
   const id=previous.get(key)||require('node:crypto').randomUUID()
   current.set(key,id)
   cells.push({id,name:peer.name,online:false,roles:[]})
  }
  const cell=cells.find(c=>c.id===current.get(key))
  if(online)cell.online=true
  if(!cell.roles.includes(role))cell.roles.push(role)
  return cell
 }
 const fresh=(t,ttl)=>Number.isFinite(t)&&t<=now&&now-t<ttl
 for(const l of core.links){
  const online=fresh(l.last,18000)&&core.live(l)
  const role=core.mode==='owner'?l.role:'owner'
  const c=add(l.peer,online,role)
  c.core={slot:l.slot,role,online}
 }
 for(const x of [...r.rows,...r.hosting]){
  const p=x.presence91
  if(!p?.path)continue
  const online=fresh(p.at,20000)&&p.live()
  const path=p.path.map((v,i)=>v?add(v,online,['sender','relay','target'][i]).id:'local')
  const g=x.grant
  const enabled=!!(online&&(!g||g.available())&&x.allowed!==false)
  const control94=x.role==='target'&&g?{id:p.id94,on:p.share94,canShare:!!(r.service&&p.live()&&g.available())}:null
  const report94=enabled&&fresh(x.at,15000)&&!x.role?x.report94||null:null
  routes.push({path,online,report94,control94,completed94:x.completed||0,running94:!!x.id&&!!r.running96?.has(x.id),role:x.role||'origin',group:g?.group?.name,slot:g?.group?.slot,
   remaining:g?.remaining?.(),expires:g?.expires,model:g?.model||require('./engine.cjs').model,
   notes:!!g?.notes,enabled,
   rtt:online&&Number.isFinite(x.rtt)?x.rtt:null,metrics:online&&x.metrics?{load:x.metrics.load,free:x.metrics.free,device:x.metrics.device,threads:x.metrics.threads}:null})
 }
 keys.set(r,current)
 const telemetry=require('./telemetry94.cjs')
 const m=r.engine?.metrics?.()
 const local=m&&telemetry.report(r,m,m.ready&&!r.hold&&!worker.model)
 if(local&&r.localBusy94?.()){local.busy=true;local.ready=false}
 const totals94=local?telemetry.totals(local,routes):null
 return {cells,routes,totals94,loaded:worker.model?{file:worker.model.file,context:worker.context}:null}
}
module.exports={snapshot}