'use strict'
const assert=require('node:assert/strict')
const notebook=require('./workspace.js')
const {start}=require('./app.cjs')
async function test(){
 const n={id:1,name:'Client',kind:'Client',x:10,y:15,requirement:'Stay private 🪴',decision:'Use loopback',status:'Accepted'}
 const graph={version:1,nodes:[n,{...n,id:2,x:250,name:'Worker',kind:'Worker'}],edges:[{from:1,to:2,label:'local'}]}
 const old={name:'Trial',shared:true,notes:'Test',answer:''},pass='Local test passphrase 81'
 const record={...old,architecture:graph}
 for(const p of [old,record]){
  const data=await notebook.save(p,pass)
  assert.deepEqual(await notebook.open(data,pass),p)
  assert(!Buffer.from(data).includes(n.requirement))
 }
 for(const change of [{version:4},{nodes:[n,n]},{nodes:[{...n,x:-1}]},{edges:[...graph.edges,...graph.edges]},{edges:[{from:1,to:8,label:''}]},{edges:[{from:1,to:1,label:''}]},{nodes:[{...n,credentials:'bad'}]},{nodes:Array(25).fill(n)}]){
  assert.throws(()=>notebook.architecture({...graph,...change}))
 }
 console.log('PASS legacy and current encrypted projects, malformed diagrams and unsupported fields')
 const app=await start()
 try{
  await app.boot
  async function send(op,args={},expected=200){
   const r=await fetch(app.url+'/control',{method:'POST',headers:{origin:app.url,'x-link':app.token},body:JSON.stringify({op,...args})})
   assert.equal(r.status,expected,op);return r.json()
  }
  const {project}=await send('status')
  const s=await send('architecture',{project,revision:0,graph})
  assert.equal(s.revision,1)
  await send('architecture',{project,revision:0,graph},409)
  await send('architecture',{project,revision:1,graph:{...graph,token:'secret'}},409)
  const other=await send('project',{name:'Other',shared:true})
  assert.equal(other.architecture.nodes.length,0)
  await send('architecture',{project,revision:1,graph},409)
  const restored=await send('restore',{project:other.project,record})
  assert.deepEqual(restored.architecture,graph)
  assert.equal(restored.mode,'Local')
  const orig=await send('project',{id:project})
  assert.deepEqual(orig.architecture,graph)
  assert.equal(orig.revision,1)
  console.log('PASS revision conflict, project boundaries, session recall and restore')
 }finally{app.stop()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
