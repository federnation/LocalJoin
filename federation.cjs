'use strict'
// A group is anchored to the verified relay key, never its display name.
function check(ok){if(!ok)throw Error('Federation policy refused')}
function label(name,slot){
 check(typeof name==='string'&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,31}$/.test(name)&&name.trim()===name)
 check(Number.isInteger(slot)&&slot>=1&&slot<=4)
 return {name,slot}
}
function describe(rows){
 const [,gateway,target]=rows
 const {name,slot}=label(gateway.cluster??gateway.name.slice(0,32),gateway.lane??1)
 return {id:gateway.team,name,slot,worker:target.team,host:gateway.host,cert:gateway.fingerprint}
}
function compatible(existing,group){
 check(group)
 for(const x of existing){
  const g=x.grant?.group
  check(g&&g.worker!==group.worker&&g.worker!==group.id&&g.id!==group.worker)
  if(g.id===group.id)check(g.name===group.name&&g.host===group.host&&g.cert===group.cert&&g.slot!==group.slot)
  else check(g.host!==group.host&&g.cert!==group.cert)
 }
}
function summary(rows){
 const groups=new Map()
 for(const x of rows){
  const g=x.grant?.group
  if(!g)continue
  if(!groups.has(g.id))groups.set(g.id,{id:g.id,name:g.name,host:g.host,workers:0,ready:0,completed:0})
  const item=groups.get(g.id)
  item.workers++
  if(x.metrics?.ready&&x.grant.live())item.ready++
  item.completed+=x.completed||0
 }
 return [...groups.values()]
}
function scope(rows,selected,group,allowed){
 if(group)check(typeof group==='string'&&rows.some(x=>x.grant?.group?.id===group))
 if(allowed!==undefined)check(Array.isArray(allowed)&&allowed.length<=4&&allowed.every(id=>typeof id==='string'))
 return rows.filter(x=>(!group||x.grant?.group?.id===group)&&(!allowed||allowed.includes(x.id))&&(!x.grant||x.grant.model===selected&&x.grant.live()))
}
// On close scores, rotate between gateways before reusing a busy one.
function balance(choices,rows){
 const counts=new Map(summary(rows).map(g=>[g.id,g.completed]))
 const best=choices[0]?.score
 const near=choices.filter(x=>best-x.score<=6)
 const count=x=>counts.get(x.grant?.group?.id)||0
 near.sort((a,b)=>count(a)-count(b)||(a.completed||0)-(b.completed||0)||b.score-a.score)
 return [...near,...choices.slice(near.length)]
}
module.exports={label,describe,compatible,summary,scope,balance}
