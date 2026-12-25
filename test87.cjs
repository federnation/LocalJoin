'use strict'
const assert=require('node:assert/strict')
const {catalog}=require('./catalog83.cjs'),{estimate,assess,ranked,route}=require('./fit87.js')
const {sample,normalize}=require('./telemetry87.cjs')
async function test(){
 const s={free:20000,reserve:3072,disk:50*1024**3,installed:['q35'],supported:true}
 for(const m of catalog){
  assert.equal(estimate(m,8192),m.ram)
  for(const ctx of [2048,4096,6144,8192]){
   const r=assess(m,ctx,s)
   assert(r.fit&&Number.isFinite(r.ram))
   assert(r.ram>=Math.ceil(m.size/1048576)+1024)
   if(ctx<8192)assert(r.ram<estimate(m,ctx+2048))
   assert.equal(assess(m,ctx,{...s,free:r.ram+s.reserve}).headroom,0)
   assert.match(assess(m,ctx,{...s,free:r.ram+s.reserve-1}).reason,/Short/)
   assert.match(assess(m,ctx,{...s,disk:r.space-1}).reason,/model drive/)
  }
  for(const ctx of [0,1,'8192',8193,NaN])assert.throws(()=>estimate(m,ctx))
 }
 assert.equal(ranked(catalog,8192,s,'local')[0].m.id,'q35')
 assert.equal(ranked(catalog,8192,s,'small')[0].m.id,'q25')
 assert.equal(ranked(catalog,8192,s,'precision')[0].m.format,'Q8_0')
 assert.match(assess(catalog[1],8192,{...s,free:13200}).reason,/6144/)
 assert(!ranked(catalog,8192,{...s,free:3000},'small').some(r=>r.fit))
 assert(!assess(catalog[0],8192,{...s,disk:null}).fit)
 assert(assess(catalog[0],8192,{...s,paused:[{id:'q25',bytes:490000000}],disk:540000000}).fit)
 const m='fake',peer={name:'Peer',at:Date.now(),eligible87:true,rtt:14,model:m,metrics:{model:m,ready:true},group:{id:'g'}}
 const x={rows:[{metrics:{ready:true}},peer],model:m,mode:'Automatic',screened:true,shared:true}
 assert.match(route(x,m),/Prefer local/)
 x.mode='Cluster';assert.match(route(x,m,'g'),/Peer/)
 assert(!route(x,m,'other').includes('Peer'))
 for(const patch of [{active:true},{pact:{hold:true}},{shared:false},{screened:false},{mode:'Local'}])assert(!route({...x,...patch},m).includes('Peer'))
 for(const patch of [{eligible87:false},{at:Date.now()-21000},{rtt:5100},{model:'other'},{metrics:null}])assert(!route({...x,rows:[x.rows[0],{...peer,...patch}]},m).includes('Peer'))
 assert.match(route(x,m,'g',true),/Local CPU/)
 assert.equal(normalize([{name:'mock',total:100,used:60,shared:8000}])[0].free,40)
 assert.deepEqual(normalize([{name:'mock',total:1,used:-1}]),[])
 console.log('PASS 64 model/context combinations, reserve and storage boundaries, ranking, consent and route filters')
 const gpu=normalize(await sample().catch(()=>[]))
 console.log('Dedicated VRAM samples',gpu.map(g=>[g.name,g.total,g.used]))
}
test().catch(e=>{console.error(e);process.exitCode=1})