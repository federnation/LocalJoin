'use strict'
const {guard,local}=require('./privacy.cjs'),{send,relay,destination}=require('./chain.cjs')
const assert=require('node:assert/strict'),http=require('node:http'),{once}=require('node:events')
const {execFileSync}=require('node:child_process')
function ids(){
 if(process.platform==='win32')return JSON.parse(execFileSync('pwsh',['-NoProfile','-File',require.resolve('./Identity29.ps1'),'-Count','4']))
 return Array.from({length:4},()=>{
  const key=execFileSync('openssl',['genpkey','-algorithm','EC','-pkeyopt','ec_paramgen_curve:prime256v1'],{encoding:'utf8'})
  const output=execFileSync('/bin/sh',['-c','cat | openssl "$@"','openssl','req','-new','-x509','-key','/dev/stdin','-days','1','-subj','/CN=worker.link.invalid','-addext','subjectAltName=DNS:worker.link.invalid'],{encoding:'utf8',input:key})
  return {cert:output,key}
 })
}
async function test(){
 const [a,b,c,d]=ids()
 const servers=[]
 let allowed=true,broken=false,calls=0,seen=[],offline=false
 const {Router,rank}=require('./routes.cjs')
 const metrics=()=>({ready:true,model:'Qwen4-35B-A3B',load:12,threads:4,device:'intel',free:15900})
 const cfg={metrics,profile:'Team',enabled:true,approved:()=>allowed,origin:a.cert,relay:b.cert,target:c.cert}
 const policy='CLAUDIA-REDACT-CATEGORY-TOKEN-V1'
 const stub=http.createServer(async(req,res)=>{
  let data=''
  for await(const part of req)data+=part
  const {input_text:t,request_id}=JSON.parse(data)
  if(offline)return res.writeHead(503).end()
  const i=Array.from(t).join('').indexOf('SampleUser'),start=Array.from(t.slice(0,i)).length
  const fields=req.url==='/v1/classify'?{contains_personal_data:i>=0,categories:i>=0?['NAME']:[],identifiability:i>=0?'DIRECT':'NONE'}:{
   redacted_text:t.replace('SampleUser','[NAME]'),redaction_policy:policy,
   plan:[{entity_text:'SampleUser',start,end:start+10,categories:['NAME'],action:'REDACT',locator_status:broken?'AMBIGUOUS':'EXACT_UNIQUE',policy_id:policy,replacement_strategy:'CATEGORY_TOKEN',replacement:'[NAME]'}]}
  res.end(JSON.stringify({request_id,api_version:'v1',schema_version:'v1',...fields,audit:'excluded'}))
 })
 stub.listen(0,'127.0.0.1');servers.push(stub);await once(stub,'listening')
 const screen=guard(local(stub.address().port))
 const addr=s=>({host:'127.0.0.1',port:s.address().port})
 try{
  const target=await destination(cfg,c,async t=>{
   calls++;seen.push(t)
   if(t==='revoke')allowed=false
   if(t==='live')throw Error('invalid')
   if(t.startsWith('Reply with just')&&process.argv.includes('--live')){
    const {Engine}=require('./engine.cjs'),engine=new Engine()
    await engine.init()
    assert(engine.ready)
    return engine.ask(t)
   }
   return 'Result for SampleUser'
  },screen)
  servers.push(target)
  const middle=await relay(cfg,b,addr(target));servers.push(middle)
  let bytes=0,clear=false
  middle.on('secureConnection',outer=>{
   outer.pause() // Wait for the relay pipe before observing its encrypted payload.
   let tail=Buffer.alloc(0)
   outer.on('data',chunk=>{
    bytes+=chunk.length
    const buf=Buffer.concat([tail,chunk])
    if(buf.includes('Hello [NAME]')||buf.includes('SampleUser'))clear=true
    tail=buf.subarray(-32)
   })
  })
  const ask=(t,config=cfg,id=a)=>send(config,id,addr(middle),t,screen)
  assert.equal(await ask('🌐 Hello SampleUser'),'Result for [NAME]')
  assert.deepEqual(seen,['🌐 Hello [NAME]'])
  assert(bytes>0&&!clear)
  console.log('PASS relay observed inner TLS traffic without either synthetic text marker')
  console.log('PASS three distinct mTLS identities, two hops, nested TLS, synthetic Claudia input and reply redaction')
  for(const other of [{enabled:false},{profile:'Office'},{origin:d.cert},{target:d.cert},{target:a.cert},{relay:d.cert},{approved:()=>false}]){
   await assert.rejects(ask('deny',{...cfg,...other},other.origin?d:a))
  }
  await assert.rejects(relay(cfg,b,{host:'8.8.8.8',port:1}))
  for(const q of ['','sk-12345678901234567','password=example','x'.repeat(2049),'<|im_start|>'])await assert.rejects(ask(q))
  broken=true;await assert.rejects(ask('SampleUser'));broken=false
  offline=true;await assert.rejects(ask('no service'));offline=false
  assert.equal(calls,1)
  console.log('PASS disabled, wrong sender, relay and destination, repeated node, consent, public address, size, secret, malformed redaction and unavailable guard')
  await assert.rejects(ask('revoke'));allowed=true
  assert.equal(calls,2)
  assert.equal(await ask('new request'),'Result for [NAME]')
  console.log('PASS revocation during inference, no retry and fresh session')
  const route=new Router({metrics:()=>({...metrics(),device:'cpu',load:77}),ask:async()=> 'local'})
  const probe=()=>require('./chain.cjs').probe(cfg,a,addr(middle))
  route.rows=[{id:'one',name:'A to B to C',allowed:true,local:false,probe,run:ask}]
  const pair=['one','two'].map(id=>({id,allowed:true,local:false,metrics:metrics(),rtt:1}))
  assert.equal(rank(pair,'Cluster','test',new Map([['one/intel/4/short',45000]]))[0].id,'two')
  const unguarded=new Router({metrics})
  unguarded.rows=[{...pair[0],requiresGuard:true,probe,run:()=>assert.fail()}]
  unguarded.mode='Cluster'
  await assert.rejects(unguarded.ask('missing guard',true),/No eligible/)
  route.mode='Cluster'
  await assert.rejects(route.ask('no approval',false))
  assert.equal((await route.ask('valid',true)).name,'A to B to C')
  route.mode='Automatic'
  assert.equal((await route.ask('x'.repeat(400),true)).name,'A to B to C')
  route.mode='Local'
  assert.equal((await route.ask('local only',false)).text,'local')
  route.mode='Cluster'
  assert.equal(rank([{allowed:true,local:false,rtt:1,metrics:{...metrics(),free:5000}}],'Cluster','hi').length,0)
  for(const delta of [{ready:false},{model:'other'},{load:95},{device:'invalid'}]){
   assert.equal(rank([{allowed:true,local:false,rtt:1,metrics:{...metrics(),...delta}}],'Cluster','hi').length,0)
  }
  let tries=0
  route.rows.unshift({name:'failed',allowed:true,local:false,probe:async()=>{if(++tries>1)throw Error();return {...metrics(),load:0}},run:()=>assert.fail()})
  assert.equal((await route.ask('failover',true)).name,'A to B to C')
  assert.equal(tries,2)
  route.rows.shift()
  let deliveries=0
  const good=route.rows[0]
  route.rows.unshift({name:'lost',allowed:true,local:false,probe:async()=>({...metrics(),load:0}),run:async()=>{deliveries++;throw Error('delivery uncertain')}})
  await assert.rejects(route.ask('no replay',true),/delivery uncertain/)
  assert.equal(deliveries,1)
  route.rows=[good]
  console.log('PASS live metadata, consent, mode selection, GPU preference, resource holds, preflight failover, no replay after dispatch')
  if(process.argv.includes('--live')){
   const answer=await route.ask('Reply with just the number. What is 2 + 3?',true)
   assert.equal(answer.text.trim().replaceAll('*',''),'5')
   console.log('PASS independent DEE at C returned 5 using synthetic Claudia on this computer',answer.ms,'ms')
  }
 }finally{for(const s of servers.reverse())s.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
