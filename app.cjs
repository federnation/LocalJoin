'use strict'
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {randomBytes}=require('node:crypto'),{once}=require('node:events')
const {Router,card,networks}=require('./routes.cjs'),{Engine}=require('./engine.cjs')
async function start(ticket,bridge){
 const expiry=Date.now()+60000
 let exchange=require('./teams.cjs').teams()
 const engine=new Engine(),r=new Router(engine),token=randomBytes(32).toString('hex')
 r.adaptive=true
 const projects=new (require('./projects.cjs').Projects)(r,exchange)
 const queue96=new (require('./queue96.cjs').Queue)(projects)
 const core=new (require('./core.cjs').Core)(projects)
 let local77,active77
 const {borrow}=require('./workload.cjs')
 const lab={busy:false,phase:'Ready for qualification',result:null}
 const manager=new (require('./manager83.cjs').Manager)(engine)
 const security=r.security
 manager.security=security
 const policy=r.policy=security.policy=new (require('./policy100.cjs').Policy)(r)
 const admissionReady=policy.init()
 let workflow144
 const workflowControl=() => workflow144 ??= require('./workflow144.cjs').createWorkflow(
  require('./workflow144.cjs').defaultRoot(), projects,
  () => !closing&&!security.locked&&policy.network()&&!r.hold&&!r.gateway.child&&!lab.busy&&!r.active&&!r.configuring&&!engine.busy&&!manager.job&&!manager.worker.child&&!manager.tria?.active&&!core.pact.plan&&!core.pact.policy,
 )

 const unlocked=()=>{if(security.locked)throw Error()}
 const meter102=require('./gpu102.cjs').meter()
 const live87=require('./telemetry87.cjs').telemetry()
 r.localBusy94=()=>manager.action==='ask'
 r.gpu94=()=>live87(manager).gpu
 const assets={'/workflow-ui144.js':'workflow-ui144.js','/dashboard93.js':'dashboard93.js','/fit87.js':'fit87.js','/flight-light.svg':'FederNation-Horizontal-Light.svg','/flight-dark.svg':'FederNation-Horizontal-Dark.svg','/panel83.js':'panel83.js','/architect.js':'architect.js','/architect.css':'architect.css','/workspace.js':'workspace.js','/':'index.html','/ui.js':'ui.js','/style.css':'style.css'}
 let address,seen=Date.now(),closing=false
 const server=http.createServer(async(req,res)=>{
  const reply=(status,x)=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify(x))
  res.setHeader('Cross-Origin-Opener-Policy','same-origin')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), usb=()')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'; script-src 'self'; connect-src 'self'; worker-src 'none'")
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  if(req.headers.host!==address||closing)return reply(403,{})
  if(req.method==='GET'&&Object.hasOwn(assets,req.url)){
   res.setHeader('Content-Type',{'/workflow-ui144.js':'text/javascript; charset=utf-8','/dashboard93.js':'text/javascript; charset=utf-8','/fit87.js':'text/javascript; charset=utf-8','/flight-light.svg':'image/svg+xml','/flight-dark.svg':'image/svg+xml','/panel83.js':'text/javascript; charset=utf-8','/architect.js':'text/javascript; charset=utf-8','/architect.css':'text/css','/workspace.js':'text/javascript; charset=utf-8','/':'text/html; charset=utf-8','/ui.js':'text/javascript; charset=utf-8','/style.css':'text/css'}[req.url])
   return res.end(fs.readFileSync(path.join(__dirname,assets[req.url])))
  }
  if(req.method!=='POST'||req.headers.origin!=='http://'+address||req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return reply(403,{})
  if(req.url==='/claim'){
   if(!ticket||Date.now()>expiry||req.headers['x-launch']!==ticket)return reply(403,{})
   ticket=null
   return reply(200,{token})
  }
  if(req.url!=='/control'||req.headers['x-link']!==token)return reply(403,{})
  try{
   const a=[];let n=0
   for await(const b of req){n+=b.length;if(n>65536)throw Error();a.push(b)}
   const q=JSON.parse(Buffer.concat(a).toString())
   if(n>16384&&q.op!=='batch96'&&!(q.op==='models83'&&(q.action==='ask'||q.action==='tria112'))&&!['restore','architecture','bundle82'].includes(q.op))throw Error()
   seen=Date.now()
   if(q.op==='dual99')throw Error('Required by policy')
   if(['core-card','core-connect','core-publish','card','approve','card77','start77'].includes(q.op)&&!policy.network())throw Error()
   if(q.op==='gateway99'){
    if(q.project!==projects.current.id||q.confirm!==true)throw Error()
    if(q.stop===true){r.off();return reply(200,{ok:true})}
    unlocked()
    if(!policy.allowed("target")||!projects.current.shared||!r.service||r.active||r.configuring||engine.busy||r.rows.length||r.hosting.length||manager.worker.child||manager.tria?.active||manager.job||lab.busy||core.links.length||core.pact.plan||core.pact.policy||engine.metrics().free<engine.reserve+4096)throw Error()
    void r.gateway.start(policy).catch(()=>security.log('Protected worker unavailable'))
    return reply(200,{ok:true})
   }
   if(r.gateway.child){
    if(q.op==='card'&&(q.role!=='target'||q.offer!==require('./gateway99.cjs').id||q.notes||!r.gateway.ready))throw Error()
    if(q.op==='approve'&&(q.role!=='target'||projects.inspect(q.cards,q.role)[2].model!==require('./gateway99.cjs').id))throw Error()
    if(['start77','split','pact','core-connect','budget'].includes(q.op)||q.op==='models83'&&['load','reload'].includes(q.action))throw Error()
   }
   if(security.changing&&!['status','exit'].includes(q.op))throw Error()
   if(q.op==='security97'){
    if(q.kind==='disconnect'){
     security.locked=true
     r.off();r.id=null
     local77?.ports.clear();local77=null;active77?.stop()
     security.log('Sharing locked until restart')
    }else if(q.kind==='scan'){if(q.project!==projects.current.id||manager.job||manager.downloads.active||manager.tria?.active||manager.worker.child||r.gateway.child||r.gateway.pending||r.active||engine.busy)throw Error();await security.toggle(q.on)}else{
     if(q.project!==projects.current.id)throw Error()
     security.control(r,q)
    }
    return reply(200,{ok:true})
   }
   if(['core-card','core-connect','core-publish','card','approve','card77','start77','share94','pact'].includes(q.op)||q.op==='mode'&&q.mode!=='Local')unlocked()
   if(q.op==='workflow144'){
    try{return reply(200,await workflowControl()(q))}
    catch(error){return reply(200,{error:error instanceof require('./workflow144.cjs').WorkflowError?error.message:'Workflow request failed. Refresh the Lab and check local storage.'})}
   }
   if(q.op==='cancel96'||q.op==='clear96'){
    if(q.op==='cancel96')queue96.stop(q);else queue96.clear(q)
    return reply(200,{ok:true})
   }
   if(lab.busy&&!(q.op==='share94'&&q.on===false)&&q.op!=='status'&&q.op!=='cancel77')throw Error()
   if(q.op==='models83'){
    if(['lut104','tria112'].includes(q.action)&&(r.gateway.child||projects.current.shared||active77||queue96.state()?.active||q.project!==projects.current.id))return reply(200,{error:'Use an idle private project on this Cell.'})
    if(q.project!==projects.current.id&&manager.job)return reply(200,{...manager.state(),partial103:null,canContinue103:false})
    if(q.action==='restore')await admissionReady
    if(q.action==='restore'&&manager.restored)return reply(200,manager.state())
    const canRun=()=>!closing&&q.project===projects.current.id&&!engine.busy&&!r.active&&!r.configuring&&!core.links.length&&!core.pact.policy&&!core.pact.local&&!core.pact.plan&&!r.rows.length&&!r.hosting.length&&r.mode==='Local'
    return reply(200,await manager.control(q,canRun))
   }
   if((manager.job||manager.worker.child||manager.tria?.active)&&!['share94','status','exit','notes','architecture','bundle82','forget','release84','probe','interfaces'].includes(q.op))return reply(409,{error:'Unload local model first'})
   if(q.op==='cancel77'){active77?.stop();return reply(200,{ok:true})}
   if(['card77','review77','start77'].includes(q.op)){
    const net=require('./network77.cjs')
    if(!['linux','win32'].includes(process.platform)||r.active||engine.busy||r.configuring||core.links.length||core.pact.policy||core.pact.local||r.rows.length||r.hosting.length||r.privacy!=='Off'||r.mode!=='Local'||engine.threads<2)throw Error()
    if(q.op==='card77'){
     if(lab.creating)throw Error()
     lab.creating=true
     try{local77?.ports?.clear();local77=null;const next=await net.invitation(q.host);if(closing||security.locked){next.ports.clear();throw Error()}local77=next}finally{lab.creating=false}
     return reply(200,{card:local77.card,port:local77.endpoint.port})
    }
    const p=net.review(local77,q.raw)
    if(q.op==='review77')return reply(200,{host:p.host,port:p.port,code:p.code,digest:p.digest})
    if(q.confirm!==true||![0,1].includes(q.sample)||q.digest!==p.digest)throw Error()
    const linux=process.platform==='linux'
    active77=net.session(local77,q.raw,q.digest,engine.reserve);local77=null
    lab.network=true
    lab.phase='Preparing encrypted test'
    try{
     await borrow(r,lab,async()=>{
     if(linux)await active77.serve(()=>lab.phase='Listening for confirmed Windows Cell on TCP '+active77.port)
     else lab.result=await active77.start(q.sample,t=>lab.phase=t,q.execution)
     },()=>!closing&&Date.now()-seen<30000)
     lab.phase=linux?'Linux worker released':(lab.result.reference&&lab.result.split?'Tokens match · workers released':'Execution complete · workers released')
    }catch{lab.phase='Stopped. Check the trusted addresses, expiry, model, CPU and worker. Create new cards to retry.'}
    finally{active77.stop();active77=null;lab.network=false}
    return reply(200,{ok:true})
   }
   switch(q.op){
    case 'split':
     if(process.platform!=='win32'||q.confirm!==true||engine.threads<2||!Number.isInteger(q.sample)||![0,1].includes(q.sample)||r.configuring||core.links.length||core.pact.policy||core.pact.local||r.rows.length||r.hosting.length||r.privacy!=='Off'||r.mode!=='Local')throw Error()
     try{
      await borrow(r,lab,async()=>{
      lab.result=await require('./split76.cjs').run(q.sample,false,t=>lab.phase=t,undefined,q.execution,engine.reserve)
      },()=>!closing&&Date.now()-seen<30000)
      lab.phase=lab.result.reference&&lab.result.split?'Tokens match · workers released':'Execution complete · workers released'
     }catch{lab.phase='Run stopped. Check the RC83 workers, weights, memory and Debian runtime.'}

     break
    case 'team':
     if(q.action==='reset'){r.off();r.id=null;projects.exchange=exchange=require('./teams.cjs').teams();q.action='status'}
     {
      const revoking=q.action==='revoke'||(q.action==='confirm'&&exchange({...q,action:'review'}).kind==='revoke')
      const result=exchange(q)
      if(revoking){r.off();r.id=null}
      if(result.out){
       const QR=require('./vendorindex.js'),qr=new QR(-1,0)
       qr.addData(result.out)
       qr.make()
       result.matrix=qr.modules.map(row=>row.map(Number).join(''))
      }
      return reply(200,result)
     }
    case 'pact':core.pact.command(q);break
    case 'core-card':await networks();unlocked();return reply(200,await core.invitation(q))
    case 'core-review':await networks();unlocked();return reply(200,core.inspect(q.codes).map(({team,name,role,slot,host,port})=>({team,name,role,slot,host,port})))
    case 'core-connect':await networks();unlocked();await core.connect(q);break
    case 'core-close':core.close();break
    case 'core-publish':await core.publish(q);break
    case 'release84':r.ports.clear();local77?.ports?.clear();local77=null;break
    case 'share94':
     if(q.project!==projects.current.id)throw Error()
     require('./telemetry94.cjs').consent(r,q.id,q.on);break
    case 'batch96':
     if(core.pact.plan||core.pact.policy||r.hosting.length)throw Error()
     queue96.start(q);return reply(200,{ok:true})
    case 'status':break
    case 'bundle82':{
     if(q.project!==projects.current.id||q.confirm!==true)throw Error()
     const h=require('./handoff.cjs')
     return reply(200,{docs:h.build(q.snapshot),archive:h.zip(q.snapshot).toString('base64')})
    }
    case 'propose82':return reply(200,await require('./proposal.cjs').propose(r,projects,q))
    case 'architecture':{
     const p=projects.current
     if(p.id!==q.project||(p.revision||0)!==q.revision)throw Error()
     p.architecture=require('./workspace.js').architecture(q.graph)
     p.revision=q.revision+1
     break
    }
    case 'restore':
     projects.restore(q.record,q.project)
     break
    case 'project':
     if(q.id){const p=projects.list.get(q.id);projects.select(p.name,p.shared)}
     else projects.select(q.name,q.shared)
     break
    case 'handoff':await projects.sendNote(q);break
    case 'notes':
     if(q.project!==projects.current.id||typeof q.text!=='string'||Buffer.byteLength(q.text)>2048)throw Error()
     projects.current.notes=q.text;break
    case 'mode':
     if(core.pact.policy||(!projects.current.shared&&q.mode!=='Local')||r.active||!['Local','Cluster','Automatic'].includes(q.mode))throw Error()
     r.mode=q.mode;break
    case 'profile':
     if(r.active||r.configuring||!['Home','Office','Team'].includes(q.profile))throw Error()
     r.off();r.profile=q.profile;break
    case 'privacy':if(q.kind==='off'){r.off();r.stopPrivacy()}else await r.enablePrivacy(q.kind);break
    case 'budget':if(r.active||core.pact.plan||core.pact.policy)throw Error();engine.set(q);break
    case 'interfaces':await networks();unlocked();break
    case 'card':await networks();unlocked();return reply(200,await projects.invitation(q))
    case 'preview':return reply(200,projects.inspect(q.cards,q.role).map(({name,host,port,fingerprint,team,limit,expires,notes,model,cluster,lane})=>({name,host,port,fingerprint,team,limit,expires,notes,model,cluster,lane})))
    case 'approve':await networks();unlocked();await projects.approve(q);await r.refresh();break
    case 'drop-group':if(!projects.current.shared||q.project!==projects.current.id||q.confirm!==true)throw Error();r.dropGroup(q.group);break
    case 'forget':r.off();break
    case 'probe':await r.refresh();break
    case 'local-list':return reply(200,{models:await require('./provider.cjs').list(q.port)})
    case 'local-model':return reply(200,await projects.local(q))
    case 'ask':return reply(200,await projects.ask(q))
    case 'exit':if(engine.busy||r.active)throw Error();reply(200,{closed:true});stop();return
    default:throw Error()
   }
   reply(200,{...r.status(),policy100:policy.state(),gateway99:r.gateway.state(),security97:security.state(r),batch96:queue96.state(),network93:require('./network93.cjs').snapshot(core,manager.worker),auto90:process.platform==='win32'&&engine.ready,decision90:engine.decision90,gpuBusy102:meter102.read(),live87:live87(manager),splitPort:local77?.endpoint?.port,lab,qualification:require('./qualify.cjs').qualify(undefined,undefined,engine.reserve),pact:core.pact.state(),platform:process.platform,core:core.state(),...projects.state(),inbox:projects.current.inbox,recipients:r.rows.filter(x=>x.note).map(({name,id})=>({name,id})),notes:projects.current.notes,answer:projects.current.answer})
  }catch{reply(409,{error:'Request refused'})}
 })
 if(bridge)server.listen('/bridge/app.sock')
 else server.listen(0,'127.0.0.1')
 await once(server,'listening')
 address=bridge||'127.0.0.1:'+server.address().port
 server.headersTimeout=10000;server.requestTimeout=30000;server.maxHeadersCount=64;server.maxConnections=32
 const heartbeat=setInterval(()=>void core.heartbeat(),3000)
 const sync=setInterval(()=>void core.tick(),5000)
 const timer=setInterval(()=>{
  if(queue96.state()?.active&&Date.now()-seen>30000)queue96.stop({...queue96.state(),project:projects.current.id})
  if(active77&&Date.now()-seen>30000)active77.stop()
  if(!r.gateway.pending&&!manager.job&&!manager.downloads.active&&!engine.busy&&!r.active&&Date.now()-seen>90000)return stop()
  if(Date.now()-policy.checked>=30000&&policy.checked){
   policy.monitor(core)
   if(!policy.network()){local77?.ports.clear();local77=null;active77?.stop()}
  }
  r.prune()
  if(local77&&(local77.end<=Date.now()||local77.host!=='127.0.0.1'&&!require('./routes.cjs').ips().includes(local77.host))){local77.ports.clear();local77=null}
  if(r.id||local77&&local77.host!=='127.0.0.1')void networks()
  if(r.rows.length&&!r.active)r.refresh().catch(()=>{})
 },10000)
 function stop(){meter102.close();local77?.ports?.clear();manager.close();active77?.stop();closing=true;clearInterval(heartbeat);clearInterval(sync);clearInterval(timer);r.off();r.stopPrivacy();server.close();server.closeIdleConnections()}
 const boot=engine.init()
 return {url:'http://'+address,token,stop,boot}
}
module.exports={start}
module.exports.open=()=>{const token=randomBytes(32).toString('hex');return start(token).then(({url,stop})=>{
 const address=url+'/#'+token
 if(process.argv.includes('--headless')){console.log(address);return}
 const win=process.platform==='win32'
 const exe=win?path.join(process.env['ProgramFiles(x86)'],'Microsoft','Edge','Application','msedge.exe'):process.platform==='darwin'?'/usr/bin/open':'xdg-open'
 const child=require('node:child_process').spawn(exe,win?['--app='+address]:[address],{windowsHide:false,detached:true,stdio:'ignore'})
 child.on('error',()=>{console.error('Could not open the desktop window');stop()})
 child.unref()
})}
