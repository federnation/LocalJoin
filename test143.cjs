'use strict'
const {Resident,frame,selectThreads}=require('./tria143.cjs')
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
async function test(){
 for(const [idle,want] of [[0,1],[9,1],[10,2],[21,2],[22,3],[34,3],[35,4],[100,4]]){
  assert.equal(selectThreads(4,{idle:0,total:0},{idle,total:100}),want)
  assert.equal(selectThreads(2,{idle:0,total:0},{idle,total:100}),Math.min(2,want))
 }
 console.log('PASS adaptive load bands and resource ceiling')
 const session=randomUUID(),other=randomUUID(),r=new Resident(),ctl=new AbortController()
 const run=(text,limit=1,extra={})=>r.run({project:'test',threads:4,mode:limit?'generate':'count',text,limit,...extra},ctl.signal,()=>{},3072,()=>true)
 for(const n of [257,0.5,-1,Infinity])assert.throws(()=>frame('hi',n))
 for(const t of ['','\0','a'.repeat(8193),' abc'.repeat(6145),'\ud800'])assert.throws(()=>frame(t,1))
 await assert.rejects(run('bad',1,{threads:5}))
 await assert.rejects(run('bad',1,{session:'bad'}))
 await assert.rejects(r.run({},ctl.signal,()=>{},3072,()=>false))
 console.log('PASS route, session, thread, input and output limits')
 if(!process.argv.includes('--live'))return
 try{
  const prose=await run(' apple'.repeat(3000),0)
  assert(prose.input.length<=4096)
  console.log('PASS 18000-byte local text',prose.input.length)
  const x=await run('1'.repeat(4096),0)
  assert.equal(x.input.length,4096)
  await assert.rejects(run('1'.repeat(4097),0),/4,096/)
  await assert.rejects(run('1'.repeat(3841),256),/4,096/)
  const pid=r.child.pid
  const a=await run('The capital of France is',3)
  assert(a.decodeRate>0);assert.deepEqual(a.output,[6993,1046]);console.log('France',a.ms,a.kernel,a.threads)
  function coverage(r){
   assert.equal(r.batches.reduce((a,b)=>a+b,0),r.input.length-r.cached)
   assert(r.batches.every(b=>b>=1&&b<=r.threads*(r.kernel==='avx2'?2:1)))
  }
  coverage(a)
  let ref
  for(const threads of [1,2,3,4]){
   const y=await run('1'.repeat(9),2,{threads})
   coverage(y)
   if(ref)assert.deepEqual(y.output,ref)
   ref=y.output
   console.log('PASS adaptive replay',threads,y.batches.join('+'))
  }
  if(a.kernel==='avx2'){
   const digits='1'.repeat(16)
   const warm=await run(digits,16)
   const plain=await run(digits,16,{predict:false})
   assert(warm.prediction.accepted>0);assert(!plain.prediction)
   assert.deepEqual(warm.output,plain.output)
   console.log('PASS verified predictions and opt-out',warm.prediction)
  }
  const b=await run('The capital of Italy is')
  assert.equal(b.text,' Rome');console.log('Italy',b.ms)
  const msg='Remember my code word BLUE.'
  const one=await run(msg,5,{session})
  console.log('Turn 1',one.text,one.input.length)
  assert.equal(one.turns,1)
  await assert.rejects(run('test',1,{session:other}),/Another conversation/)
  const query='What is my code word?'
  const baseline=await run(query,0)
  const count=await run(query,0,{session})
  assert.equal(count.turns,1)
  assert(count.input.length>baseline.input.length+one.input.length)
  assert.equal(r.context({text:query,session}),'User: '+msg+'\nAssistant:'+one.text+'\nUser: '+query+'\nAssistant:')
  const transcript=r.context({session,text:query})
  const two=await run(query,8,{session,threads:3})
  coverage(two);assert.equal(two.threads,3)
  assert(two.cached>=one.input.length)
  assert.match(two.text,/BLUE/i)
  console.log('Turn 2',two.text,two.input.length,'recall',/\bBLUE\b/i.test(two.text))
  assert.deepEqual(two.input,count.input);assert.equal(two.turns,2)
  const fresh=await run(transcript,8,{threads:3})
  assert.deepEqual(fresh.input,two.input)
  assert.deepEqual(fresh.output,two.output)
  assert.equal(fresh.cached,0)
  console.log('PASS identical follow-up',two.cached,'reused of',two.input.length,'cached ms',two.ms,'fresh ms',fresh.ms)
  const miss=await run('Repeat the code word.',4,{session,threads:'auto'})
  assert.equal(miss.cached,0)
  console.log('PASS uncached replay and auto',miss.threads)
  r.forget()
  const reset=await run(msg,1,{session:other,threads:2})
  assert.equal(reset.cached,0);assert.equal(reset.turns,1)
  r.forget()
  assert.equal((await run(query,0,{session})).turns,0)
  assert.equal(pid,r.child.pid)
  const pending=run('test',8)
  await assert.rejects(run('second'),/idle/)
  ctl.abort();await assert.rejects(pending)
  assert(!r.active&&!r.history)
  console.log('PASS boundary, thread selection, context reconstruction, session refusal, reset, cancellation')
 }finally{r.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})