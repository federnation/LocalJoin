'use strict'
const assert=require('node:assert/strict')
const {parse,propose}=require('./proposal.cjs')
const {build,zip}=require('./handoff.cjs')
async function run(){
 const purpose='Keep all note search and storage on this computer when the network is unavailable.'
 const raw='Client:Notes > Service:Search > Storage:Index'
 const graph=parse(raw,purpose)
 assert.equal(graph.edges.length,2)
 for(const line of ['broken','Tool:shell > Model:Test','Client:Notes > Service:Notes','Client:X\nService:Y'])assert.throws(()=>parse(line,purpose))
 const snap={format:'LocalJoin-82',change:'add-local-search',purpose,graph}
 assert.throws(()=>build(snap))
 for(const n of graph.nodes){n.status='Accepted';n.decision='Keep it local.'}
 assert.equal(Object.keys(build(snap)).length,4)
 assert(zip(snap).length>1000)
 assert.throws(()=>zip({...snap,change:'../outside'}))
 assert.throws(()=>build({...snap,notes:'Private'}))
 const r={engine:{ask:async()=>raw},mode:'Local'},p={current:{id:'shared'}}
 const q={provider:'dee',text:purpose,project:'shared',confirm:true}
 await assert.rejects(propose(r,p,{...q,project:'other'}))
 await assert.rejects(propose(r,p,{...q,confirm:false}))
 await assert.rejects(propose({...r,mode:'Automatic'},p,q))
 await assert.rejects(propose({...r,hold:true},p,q))
 assert.equal((await propose(r,p,q)).graph.nodes.length,3)
 r.engine.ask=async()=> 'Unexpected answer'
 await assert.rejects(propose(r,p,q))
 assert.equal(r.active,false)
 console.log('PASS proposal schema, project, mode, consent and hold checks, approved-only handoff, safe filenames and cleanup')
}
run().catch(e=>{console.error(e);process.exitCode=1})
