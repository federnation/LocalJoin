'use strict'
const {valid}=require('./privacy.cjs')
const {model}=require('./engine.cjs')
const {scope}=require('./federation.cjs')
const {randomUUID}=require('node:crypto')
function check(ok){if(!ok)throw Error('Batch unavailable')}
const identity=x=>x.local?'local':x.presence91?.path?.[2]?.fingerprint||x.grant?.group?.worker||x.id
class Queue{
 constructor(projects){this.projects=projects;this.r=projects.r;this.batches=new WeakMap()}
 state(){
  const b=this.batches.get(this.projects.current)
  return b?{id:b.id,active:b.active,mode:b.mode,selected:b.selected,limit:b.limit,jobs:b.jobs}:null
 }
 stop(q){
  const b=this.batches.get(this.projects.current)
  check(b&&q.project===this.projects.current.id&&q.id===b.id)
  b.cancel=true
  for(const j of b.jobs)if(['Queued','Checking'].includes(j.status))j.status='Cancelled'
 }
 clear(q){
  const b=this.state()
  check(b&&!b.active&&q.id===b.id&&q.project===this.projects.current.id)
  this.batches.delete(this.projects.current)
 }
 start(q){
  const p=this.projects.current,r=this.r
  check(!this.state()&&q.project===p.id&&q.mode===r.mode&&!r.active&&!r.engine.busy&&!r.hold&&!r.configuring)
  check(Array.isArray(q.prompts)&&q.prompts.length>0&&q.prompts.length<=6)
  const prompts=q.prompts.map(t=>valid(t))
  const {mode,selected,group,allowed}=q
  check(['Local','Cluster','Automatic'].includes(mode)&&(!group||mode==='Cluster'))
  check(selected===model||mode==='Cluster'&&r.rows.some(x=>x.grant?.model===selected))
  check(Number.isInteger(q.limit)&&q.limit>=1&&q.limit<=4)
  check(Array.isArray(allowed)&&new Set(allowed).size===allowed.length)
  const routes=scope(r.rows,selected,group,allowed)
  if(mode==='Local')check(!allowed.length)
  else check(p.shared&&q.confirm===true&&r.service&&allowed.length>0&&routes.length===allowed.length&&routes.every(x=>x.grant?.available()&&x.allowed&&!x.grant.disabled))
  const size=new Set(routes.map(identity)).size+(mode==='Cluster'?0:1)
  const b={id:randomUUID(),mode,selected,active:true,limit:Math.min(size,q.limit,prompts.length),jobs:prompts.map((_,i)=>({number:i+1,status:'Queued'}))}
  this.batches.set(p,b)
  r.active=true
  const rev=r.rev
  const live=()=>!b.cancel&&this.projects.current===p&&rev===r.rev&&!r.hold&&r.mode===mode&&(mode==='Local'||!!r.service)
  const running=new Map()
  const run=async()=>{
   try{
    for(const j of b.jobs){
     while(live()){
      if(running.size>=b.limit){await Promise.race(running.values());continue}
      j.status='Checking'
      const text=prompts[j.number-1]
      const ids=routes.filter(x=>!running.has(identity(x))).map(x=>x.id)
      const pending=[...running.values()]
      const plan=await r.plan95(text,mode,rev,selected,group,ids,!running.has('local'))
      if(!live())break
      if(!plan){
       if(pending.length){j.status='Queued';await Promise.race(pending);continue}
       j.status='Blocked';break
      }
      const key=identity(plan.x)
      check(!running.has(key))
      j.status='Running';j.cell=plan.decision95.name;j.started=Date.now()
      const done=r.deliver95(text,plan,rev).then(result=>{
       j.status='Done';j.text=result.text;j.device=result.device
      }).catch(()=>{j.status='Failed'}).finally(()=>{
       j.ms=Date.now()-j.started;running.delete(key)
      })
      running.set(key,done)
      break
     }
     if(!live())break
    }
   }finally{
    for(const j of b.jobs)if(['Queued','Checking'].includes(j.status))j.status='Cancelled'
    prompts.fill('')
    await Promise.allSettled([...running.values()])
    b.active=false;r.active=false
   }
  }
  this.finished=run().catch(()=>{})
 }
}
module.exports={Queue}