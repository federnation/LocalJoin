'use strict'
const fs=require('node:fs'),os=require('node:os')
function enforce(worker=false){
 const mode=process.env.LJ_MODE
 const requireSafe=ok=>{if(!ok)throw Error('Protected profile unavailable. Isolation check failed.')}
 requireSafe(process.platform==='linux'&&(mode==='private'||(!worker&&mode==='connected')))
 const status=fs.readFileSync('/proc/self/status','utf8')
 requireSafe(/^NoNewPrivs:\s+1$/m.test(status)&&/^CapEff:\s+0+$/m.test(status))
 if(mode==='private')requireSafe(Object.keys(os.networkInterfaces()).every(n=>n==='lo'))
 for(const p of ['/mnt/c','/etc/shadow','/run/dbus',...(worker?['/bridge']:[])])requireSafe(!fs.existsSync(p))
 const mounts=fs.readFileSync('/proc/self/mountinfo','utf8').split('\n').map(l=>l.split(' '))
 for(const p of ['/app',...(worker?['/weights/model.gguf']:[])]){
  requireSafe(fs.existsSync(p)&&mounts.filter(a=>a[4]===p).at(-1)?.[5].split(',').includes('ro'))
 }
}
module.exports={enforce}