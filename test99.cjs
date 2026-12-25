'use strict'
const {Gateway,id}=require('./gateway99.cjs'),{Extra}=require('./externalScanner104.cjs')
const assert=require('node:assert/strict')
async function run(){
 const g=new Gateway()
 assert.throws(()=>g.available(id))
 let sent=0
 g.child={stdin:{write(){sent++},end(){}},kill(){}}
 g.ready=true
 await assert.rejects(g.ask('other','hello'))
 await assert.rejects(g.ask(id,'A'.repeat(2049)))
 await assert.rejects(g.ask(id,'password=123'))
 assert.equal(sent,0)
 const job=g.ask(id,'test')
 await assert.rejects(g.ask(id,'second'))
 assert.equal(sent,1)
 g.stop()
 await assert.rejects(job)
 assert(!g.ready)
 const e=new Extra()
 e.phase='Update failed'
 assert.throws(()=>e.enable())
 e.phase='Ready';e.enable()
 assert.throws(()=>e.check(5680522464));e.check(491400032)
 console.log('PASS model scope, text limits, single request, revocation and secondary scanner policy')
}
run().catch(e=>{console.error(e);process.exitCode=1})
