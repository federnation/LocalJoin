'use strict'
const {budget,run}=require('./tria111.cjs')
const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const path=require('node:path')
async function test(){
 const gib=2**30
 assert.throws(()=>budget(11*gib,3072))
 assert.throws(()=>budget(16*gib,8192))
 assert.throws(()=>budget(Infinity,NaN))
 budget(16*gib,3072)
 const ac=new AbortController()
 await assert.rejects(run(ac.signal,()=>{},3072,()=>false))
 await assert.rejects(run(ac.signal,()=>{},3072,()=>true,'../other'))
 ac.abort()
 await assert.rejects(run(ac.signal,()=>{},3072,()=>true),{name:'AbortError'})
 if(process.argv.includes('--cancel-live')){
  const live=new AbortController()
  let at
  await assert.rejects(run(live.signal,percent=>{
   if(percent>=1&&!at){at=Date.now();live.abort()}
  },3072,()=>true),{name:'AbortError'})
  assert(at&&Date.now()-at<5000)
  console.log('PASS active worker cancellation in',Date.now()-at,'ms')
 }
 const x=spawnSync(path.join(__dirname,process.platform==='win32'?'loader.exe':'loader-linux'),[],{input:Buffer.from('GGUF'),timeout:5000})
 assert.equal(x.status,1)
 assert.equal(x.stdout.length,0)
 console.log('PASS reserve, inactive session, pre-cancel and truncated payload')
}
test().catch(e=>{console.error(e);process.exitCode=1})