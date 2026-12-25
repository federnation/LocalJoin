'use strict'
const os=require('node:os')
const MiB=1048576
const valid=(v,max=16777216)=>Number.isSafeInteger(v)&&v>=0&&v<=max
function parse(t){
 if(!t||t.v!==1||!valid(t.total)||!t.total||!valid(t.free,t.total)||!valid(t.reserve)||!valid(t.load,100)||!valid(t.threads,1024)||!t.threads||typeof t.busy!=='boolean'||typeof t.ready!=='boolean'||(t.busy&&t.ready)||!Array.isArray(t.cards)||t.cards.length>8)return null
 const cards=[]
 for(const g of t.cards){
  if(!g||!valid(g.total,1048576)||!g.total||!valid(g.used,g.total))return null
  cards.push({total:g.total,used:g.used})
 }
 return {v:1,total:t.total,free:t.free,reserve:t.reserve,load:t.load,threads:t.threads,ready:t.ready,busy:t.busy,cards}
}
function report(router,m,ready){
 const cards=[]
 for(const g of (router.gpu94?.()||[]).slice(0,8)){
  if(Number.isSafeInteger(g.total)&&Number.isSafeInteger(g.used)&&g.total>=MiB&&g.used>=0&&g.used<=g.total)
   cards.push({total:Math.floor(g.total/MiB),used:Math.floor(g.used/MiB)})
 }
 return parse({v:1,total:Math.floor(os.totalmem()/MiB),free:m.free,reserve:router.engine.reserve,load:m.load,threads:m.threads,busy:!!router.engine.busy,ready:!!ready,cards})
}
function consent(r,id,on){
 const host=r.hosting.find(x=>x.role==='target'&&x.grant&&x.presence91?.id94===id)
 if(!host||typeof id!=='string'||typeof on!=='boolean'||(on&&(!r.service||!host.presence91.live()||!host.grant.available())))throw Error('Inactive telemetry route')
 host.presence91.share94=on
}
function totals(local,routes){
 const seen=new Set(['local']),all=[local]
 for(const r of routes){
  const id=r.path[2]
  if(r.role!=='origin'||!r.online||!r.enabled||!r.report94||seen.has(id))continue
  seen.add(id);all.push(r.report94)
 }
 const sum=fn=>all.reduce((a,t)=>a+fn(t),0)
 return {count:all.length,available:sum(t=>Math.max(0,t.free-t.reserve)),busy:sum(t=>+t.busy),ready:sum(t=>+t.ready),adapters:sum(t=>t.cards.length),vram:sum(t=>t.cards.reduce((s,c)=>s+c.total-c.used,0))}
}
module.exports={parse,report,consent,totals}