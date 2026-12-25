'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict')
const {plan,limit,stage,confirm,reserve}=require('./large101.cjs')
async function test(){
 const n=5680522464,rows=plan(n)
 assert.equal(rows.length,3);assert.equal(rows.at(-1)[1],n)
 rows.forEach(([a,b],i)=>{assert(b-a<limit);assert.equal(i?rows[i-1][1]-a:a,i?1048576:0)})
 assert.throws(()=>reserve(n+1,true));assert.throws(()=>plan(0))
 assert.throws(()=>require('./isolation101.cjs').enforce(true))
 const root=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'lj-fixture-')))
 const p=path.join(root,'model.gguf'),b=crypto.randomBytes(100)
 const m={size:b.length,sha:crypto.createHash('sha256').update(b).digest('hex')}
 const run=(model,fn,signal)=>stage(p,root,model,plan(m.size,40,8),signal,fn)
 try{
  fs.writeFileSync(p,b)
  await run(m,async files=>{
   assert.deepEqual(files.map(f=>fs.readFileSync(f)),[b.subarray(0,40),b.subarray(32,80),b.subarray(72)])
   const stdout=files.map(f=>f+': OK\n').join('')+'Scanned files: 3\nInfected files: 0'
   confirm({stdout,stderr:''},files)
   for(const bad of [stdout.replace('OK','FOUND'),stdout.replace('files: 3','files: 2'),stdout.replace('files: 0','files: 1'),'WARNING\n'+stdout])assert.throws(()=>confirm({stdout:bad,stderr:''},files))
   assert.throws(()=>confirm({stdout,stderr:'error'},files))
  })
  await assert.rejects(run({...m,sha:'bad'},async()=>{}),/SHA-256/)
  await assert.rejects(run(m,async files=>fs.appendFileSync(files[0],'a')),/changed/)
  await assert.rejects(run(m,async()=>{throw Error('refused')}),/refused/)
  const c=new AbortController()
  await assert.rejects(run(m,async()=>c.abort(),c.signal),/abort/i)
  assert.deepEqual(fs.readdirSync(root),['model.gguf']);assert.deepEqual(fs.readFileSync(p),b)
  console.log('PASS segmentation, overlap, digest, mutation, report rejection, cancellation, cleanup, unsupported size and unsandboxed worker refusal')
 }finally{fs.unlinkSync(p);fs.rmdirSync(root)}
}
test().catch(e=>{console.error(e);process.exitCode=1})