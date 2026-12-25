'use strict'
// Process-local fixtures only. No real model, scanner database or system cache is modified.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const c=require('./catalog83.cjs')
const win=process.platform==='win32'
const root=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'LocalJoin102-')))
const model=path.join(root,'model.gguf'),exe=path.join(root,'clamscan.exe')
const m={id:'fixture',rev:'test',size:4,sha:crypto.createHash('sha256').update('good').digest('hex')}
const policy={healthy:()=>true,refresh(){},db:{version:1}}
const sec={extra:{db:root,bin:root},tool:{exe},policy,log(){}}
const records=new Map()
let format='1',calls=0
const cp=require('node:child_process'),original=cp.execFile
cp.execFile=(_exe,args,_opts,done)=>{
 const [op,key,version]=args.slice(4)
 if(op==='clear')records.delete(key)
 if(op==='write'){assert.equal(version,format);records.set(key,{at:Date.now(),version})}
 const r=records.get(key)
 done(null,{stdout:JSON.stringify(r&&r.version===format?r:{version:format,at:0})})
}
c.local=()=>m
const {Cache,valid}=require('./cache102.cjs')
cp.execFile=original
async function main(){
 const now=Date.now()
 assert(valid(now,now));assert(!valid(now+1,now));assert(valid(now-86400000,now));assert(valid(now-7*86400000,now));assert(!valid(NaN));assert(!valid(0))
 for(const f of ['daily.cvd','main.cvd','bytecode.cvd','clamscan.exe'])fs.writeFileSync(path.join(root,f),'x')
 fs.writeFileSync(model,'good')
 const exists=fs.existsSync,lstat=fs.lstatSync
 const map=p=>typeof p==='string'&&p.startsWith('/definitions/')?path.join(root,path.basename(p)):p
 fs.existsSync=p=>exists(map(p))
 fs.lstatSync=(p,...args)=>lstat(map(p),...args)
 try{
 let cache=new Cache()
 const run=(force=false,full=async()=>{calls++},signal)=>cache.inspect(sec,model,signal,null,full,force)
 assert.equal(await run(),'fresh');assert.equal(await run(),'hit');assert.equal(calls,1)
 if(win)for(const r of records.values())r.at=now-7*86400000
 cache=new Cache()
 assert.equal(await run(),win?'hit':'fresh')
 await assert.rejects(run(true,async()=>{throw Error('interrupted')}),/interrupted/)
 assert.equal(await run(),'fresh')
 assert.equal(await run(true),'fresh')
 policy.db.version++
 assert.equal(await run(),'fresh')
 fs.appendFileSync(exe,'new engine')
 assert.equal(await run(),'fresh')
 if(win){format='2';assert.equal(await run(),'fresh')}
 const fail=async()=>{throw Error('scanner unavailable')}
 fs.appendFileSync(path.join(root,'daily.cvd'),'new')
 await assert.rejects(run(false,fail),/unavailable/)
 await assert.rejects(run(false,fail),/unavailable/)
 fs.writeFileSync(model,'evil')
 await assert.rejects(run(),/SHA-256/)
 fs.writeFileSync(model,'good')
 const abort=new AbortController()
 await assert.rejects(run(false,async()=>abort.abort(),abort.signal),/abort/i)
 await assert.rejects(run(false,fail),/unavailable/)
 await assert.rejects(run(false,async()=>{policy.db.version++}),/changed/)
 policy.healthy=()=>false
 await assert.rejects(run(),/unavailable/)
 console.log('PASS cache reuse, restart scope, reuse after seven days with unchanged security state, future timestamp rejection, full rescan, modified file, scanner updates, interruption, failed checks and policy health')
 }finally{fs.existsSync=exists;fs.lstatSync=lstat}
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{for(const f of fs.readdirSync(root))fs.unlinkSync(path.join(root,f));fs.rmdirSync(root)})