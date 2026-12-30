'use strict'
// Trusted host side. Only forward bytes to a private per-launch socket.
// No command, URL or pathname is accepted from the sandbox.
const fs=require('node:fs'),net=require('node:net'),{spawn}=require('node:child_process'),crypto=require('node:crypto')
const {LJ_BIN:bin,LJ_LIB:lib,LJ_BASE:base,HOME:home}=process.env
const opts=process.argv.slice(2)
if(!bin||opts.some(v=>!['--connected','--headless','--self-test'].includes(v)))throw Error('Use start-linux.sh [--connected]')
const online=opts.includes('--connected'),test=opts.includes('--self-test')
const workflowDir=process.env.LOCALJOIN_WORKFLOW_HOME||home+'/.local/share/localjoin-workflow144'
if(!test){
 if(!require('node:path').isAbsolute(workflowDir))throw Error('Use an absolute Workflow Lab data path')
 fs.mkdirSync(workflowDir,{recursive:true,mode:0o700})
 if(fs.realpathSync(workflowDir)!==workflowDir||(fs.statSync(workflowDir).mode&0o077)!==0||fs.statSync(workflowDir).uid!==process.getuid())throw Error('Workflow Lab needs a private data folder')
}
const ticket=crypto.randomBytes(32).toString('hex')
const dir=fs.mkdtempSync('/tmp/localjoin-'),socket=dir+'/app.sock'
const gateway=net.createServer(client=>{
 if(!fs.existsSync(socket)||!fs.lstatSync(socket).isSocket())return client.destroy()
 const peer=net.connect(socket)
 for(const s of [client,peer]){
  s.on('error',()=>s.destroy())
  s.once('close',()=>{client.destroy();peer.destroy()})
 }
 client.pipe(peer).pipe(client)
})
gateway.maxConnections=32
gateway.listen(0,'127.0.0.1',()=>{
 const addr='127.0.0.1:'+gateway.address().port
 const args=['--die-with-parent','--new-session','--unshare-all','--unshare-user','--disable-userns','--cap-drop','ALL','--clearenv',
  '--ro-bind','/usr','/usr','--tmpfs','/usr/local','--proc','/proc','--dev','/dev','--tmpfs','/tmp','--tmpfs','/home',
  '--dir','/home/cell','--ro-bind',__dirname,'/app','--chdir','/app','--bind',dir,'/bridge',
  '--bind',home+'/LocalJoin-Models','/home/cell/LocalJoin-Models',
  '--setenv','HOME','/home/cell','--setenv','PATH','/usr/bin:/bin','--setenv','LANG','C.UTF-8',
  '--setenv','LJ_MODE',online?'connected':'private','--setenv','LJ_ADDRESS',addr]
 for(const name of ['bin','sbin','lib','lib64']){
  const p='/'+name
  if(fs.existsSync(p))args.push(...(fs.lstatSync(p).isSymbolicLink()?['--symlink',fs.readlinkSync(p),p]:['--ro-bind',p,p]))
 }
 for(const p of ['/etc/ld.so.cache','/etc/ssl/certs','/etc/ssl/openssl.cnf','/etc/ca-certificates','/etc/pki','/etc/localtime',...(online?['/etc/resolv.conf','/etc/hosts','/etc/nsswitch.conf']:[])])
  if(fs.existsSync(p))args.push('--ro-bind',p,p)
 if(!test)args.push('--bind',workflowDir,'/workflow144')
 if(online)args.push('--share-net')
 if(lib){
  args.push('--ro-bind',lib,'/security/libgomp.so.1','--setenv','LOCALJOIN_GOMP','/security/libgomp.so.1')
 }
 const db=process.env.LJ_DB
 if(!test&&db&&fs.existsSync(db)&&fs.existsSync(bin+'/clamscan')){
  args.push('--ro-bind',db,'/definitions','--ro-bind',bin+'/clamscan','/security/clamscan')
  if(lib)args.push('--ro-bind',require('path').dirname(lib),'/security/lib')
 }
 args.push('--','/usr/bin/node','--disable-proto=throw','--disallow-code-generation-from-strings',test?'sandbox-test.cjs':'inside98.cjs')
 const child=spawn(bin+'/bwrap',args,{stdio:['pipe','ignore','inherit']})
 child.stdin.on('error',()=>{});child.stdin.end(ticket)
 const start=Date.now()
 const timer=setInterval(()=>{
  if(Date.now()-start>(test?180000:30000)){clearInterval(timer);child.kill();return}
  if(test||!fs.existsSync(socket))return
  clearInterval(timer)
  const url='http://'+addr+'/#'+ticket
  if(opts.includes('--headless'))console.log(url)
  else{
   const wsl=fs.existsSync('/mnt/c/Windows/System32/rundll32.exe')&&/microsoft/i.test(require('node:os').release())
   const viewer=spawn(wsl?'/mnt/c/Windows/System32/rundll32.exe':'/usr/bin/xdg-open',wsl?['url.dll,FileProtocolHandler',url]:[url],{stdio:'ignore'})
   viewer.on('error',()=>{console.error('No browser available. Use --headless locally.');child.kill()})
   viewer.unref()
  }
 },100)
 child.on('exit',code=>{
  clearInterval(timer);gateway.close()
  try{if(fs.lstatSync(socket).isSocket())fs.unlinkSync(socket)}catch{}
  try{fs.rmdirSync(dir)}catch{}
  process.exitCode=code??1
 })
})
