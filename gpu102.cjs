'use strict'
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process')
function percent(raw){
 if(!/^(?:\d{1,2}|100)$/.test(String(raw).trim()))return null
 return Number(raw)
}
async function linux(){
 const root='/sys/class/drm/'
 const cards=(await fs.promises.readdir(root)).filter(n=>/^card\d+$/.test(n)).slice(0,16)
 const loads=await Promise.all(cards.map(async c=>{
  try{return percent(await fs.promises.readFile(root+c+'/device/gpu_busy_percent','utf8'))}catch{return null}
 }))
 const metrics=loads.filter(n=>n!==null)
 return metrics.length?Math.max(...metrics):null
}
function meter(){
 let child=null,pending=false,last=0,at=0,value=null,timer,closed=false
 function end(v){
  clearTimeout(timer);pending=false;at=Date.now();value=v
 }
 function close(){
  closed=true;clearTimeout(timer);if(child){child.stdin.end();child.kill();child=null}
 }
 function request(){
  if(!child){
   const exe=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
   const c=child=spawn(exe,['-NoLogo','-NoProfile','-NonInteractive','-File',path.join(__dirname,'gpu102.ps1')],{windowsHide:true,stdio:['pipe','pipe','ignore']})
   const fail=()=>{if(child===c){child=null;end(null);c.kill()}}
   c.on('error',fail);c.on('exit',fail);c.stdin.on('error',fail)
   let buf=''
   c.stdout.setEncoding('utf8').on('data',s=>{
    if(child!==c)return
    buf+=s
    if(buf.length>32)return fail()
    if(buf.endsWith('\n')){end(percent(buf));buf=''}
   })
  }
  timer=setTimeout(()=>{if(child)child.kill();child=null;end(null)},10000)
  child.stdin.write('sample\n')
 }
 function read(){
  if(!closed&&!pending&&Date.now()-last>=2500){
   pending=true;last=Date.now()
   if(process.platform==='win32'){try{request()}catch{end(null)}}
   else if(process.platform==='linux')linux().then(end,()=>end(null))
   else end(null)
  }
  return Date.now()-at<=9000?value:null
 }
 return {read,close}
}
module.exports={meter,percent,linux}