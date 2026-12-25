'use strict'
const assert=require('node:assert/strict'),{Router,rank}=require('./routes.cjs'),{model}=require('./engine.cjs')
const m={ready:true,model,free:13000,threads:4,load:20,device:'cpu'}
const t={v:1,total:32768,free:13000,reserve:3072,threads:4,load:20,busy:false,ready:true,cards:[{total:8192,used:512}]}
const input='A'.repeat(410)
const calls=[]
function peer(id,device='cpu'){
 const row={id,name:id,local:false,allowed:true,metrics:{...m,device},rtt:10,
 grant:{model,available:()=>true,live:()=>true,group:{id,name:id}},probes:0,
 probe:async()=>{row.probes++;return {...row.metrics,telemetry94:row.report94}},
 run:async()=>{calls.push(id);return 'answer'}}
 return row
}
async function test(){
 const a=peer('A','amd'),b=peer('B')
 a.at=Date.now();a.report94=t
 const pick=()=>rank([a,b],'Cluster',input)[0]?.id
 assert.equal(pick(),'A')
 a.report94={...t,cards:[{total:8192,used:8000}]}
 assert.equal(pick(),'B')
 a.at=Date.now()-16000
 assert.equal(pick(),'B')
 a.at=Date.now()
 a.report94={...t,reserve:12288};assert.equal(pick(),'B')
 a.report94=t;a.rtt=1900;assert.equal(pick(),'B')
 a.rtt=1;a.grant.disabled=true;assert.equal(pick(),'B');a.grant.disabled=false
 const r=new Router({reserve:3072,metrics:()=>({...m,load:89}),ask:async()=>{calls.push('local');return 'local'}})
 r.mode='Automatic';r.rows=[a,b]
 assert.equal((await r.ask(input,false)).text,'local')
 assert.equal(a.probes+b.probes,0)
 r.mode='Cluster'
 const prep=fn=>{a.probes=0;a.probe=async()=>++a.probes===1?{...a.metrics,telemetry94:t}:fn()}
 const fallback=async fn=>{prep(fn);const result=await r.ask(input,true);assert.equal(result.name,'B');assert.equal(a.probes,2);assert(!JSON.stringify(result.decision95).includes(input))}
 await fallback(()=>({...a.metrics,load:92}))
 await fallback(()=>({...a.metrics,telemetry94:{...t,busy:true,ready:false}}))
 await fallback(()=>({...a.metrics,telemetry94:{...t,cards:[{total:8192,used:8100}]}}))
 await fallback(()=>({...a.metrics,telemetry94:{v:2}}))
 await fallback(()=>({...a.metrics,model:'other'}))
 await fallback(()=>{a.grant.disabled=true;return a.metrics})
 assert.deepEqual(calls,['local','B','B','B','B','B','B'])
 a.grant.disabled=false
 prep(()=>{r.hold=true;return a.metrics})
 await assert.rejects(r.ask(input,true))
 assert.equal(calls.length,7)
 r.hold=false
 prep(()=>a.metrics)
 a.run=async()=>{calls.push('failed');throw Error('uncertain')}
 await assert.rejects(r.ask(input,true),/uncertain/)
 assert.equal(calls.length,8);assert.equal(r.running94,null)
 console.log('PASS RC95 dynamic load, busy change, VRAM, latency, expiry, reserve, malformed report, model mismatch, consent, PACT and no replay')
}
test().catch(e=>{console.error(e);process.exitCode=1})