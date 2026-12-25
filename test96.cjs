'use strict'
const assert=require('node:assert/strict'),{Router}=require('./routes.cjs'),{Queue}=require('./queue96.cjs'),{model}=require('./engine.cjs')
async function test(){
 const metrics=()=>({ready:true,model,threads:4,device:'cpu',free:13000,load:10})
 const r=new Router({reserve:3072,metrics}),p={current:{id:'P',shared:true},r},q=new Queue(p)
 const ids=['a','b','c','d'],calls=[],running=new Set()
 let peak=0
 r.service={};r.mode='Cluster'
 r.rows=ids.map(id=>({id,name:id,local:false,allowed:true,grant:{model,available:()=>true,live:()=>true,group:{id,name:id,worker:id}},
 probe:async()=>metrics(),run:async t=>{
  assert(!running.has(id));running.add(id);calls.push(t);peak=Math.max(peak,running.size)
  await new Promise(resolve=>setTimeout(resolve,t==='A'?100:20));running.delete(id)
  if(t==='C')throw Error()
  return t+' answer'
 }}))
 const input={project:'P',limit:4,mode:r.mode,selected:model,group:'',allowed:ids,confirm:true,prompts:['A','B','C','D','E','F']}
 const key=()=>({project:'P',id:q.state().id})
 for(const bad of [{confirm:false},{limit:5},{group:'z'},{allowed:['z']},{project:'z'},{prompts:['password=abc']},{prompts:['a'.repeat(2049)]},{prompts:Array(7).fill('a')}])assert.throws(()=>q.start({...input,...bad}))
 r.hold=true;assert.throws(()=>q.start(input));r.hold=false
 q.start(input);assert.throws(()=>q.start(input));assert.throws(()=>q.clear(key()))
 await q.finished
 assert.equal(peak,4);assert.deepEqual(calls,input.prompts)
 assert.deepEqual(q.state().jobs.map(j=>j.text),['A answer','B answer',undefined,'D answer','E answer','F answer'])
 assert.equal(q.state().jobs[2].status,'Failed')
 assert.throws(()=>q.start(input));q.clear(key())
 q.start({...input,limit:1})
 await new Promise(resolve=>setImmediate(resolve))
 assert.throws(()=>q.stop({...key(),id:'old'}))
 q.stop(key());await q.finished
 assert.equal(calls.length,7);assert(q.state().jobs.slice(1).every(j=>j.status==='Cancelled'))
 q.clear(key());q.start(input);r.rev++;await q.finished;assert.equal(calls.length,7);assert(!r.active)
 q.clear(key());r.rows.forEach(x=>x.probe=async()=>({...metrics(),ready:false}))
 q.start(input);await q.finished;assert(q.state().jobs.every(j=>j.status==='Blocked'))
 console.log('PASS RC96 bounded parallelism, ordered results, failure isolation, cancellation, privacy and revocation')
}
test().catch(e=>{console.error(e);process.exitCode=1})
