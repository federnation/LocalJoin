'use strict'
const fs=require('node:fs'),path=require('node:path'),{execFile}=require('node:child_process'),run=require('node:util').promisify(execFile)
const {safe}=require('./catalog83.cjs')
async function sample(){
 if(process.platform==='win32'){
  const r=await run(path.join(__dirname,'VideoMemory87.exe'),[],{windowsHide:true,timeout:4800,maxBuffer:16384})
  return JSON.parse(r.stdout)
 }
 if(process.platform!=='linux')return []
 const list=[]
 for(const card of (await fs.promises.readdir('/sys/class/drm')).filter(x=>/^card\d+$/.test(x))){
  const get=async key=>Number((await fs.promises.readFile('/sys/class/drm/'+card+'/device/mem_info_vram_'+key,'utf8')).trim())
  try{list.push({name:card,total:await get('total'),used:await get('used')})}catch{}
 }
 return list
}
function normalize(rows){
 return rows.filter(x=>typeof x.name==='string'&&Number.isSafeInteger(x.total)&&x.total>0&&Number.isSafeInteger(x.used)&&x.used>=0).map(x=>({...x,free:Math.max(0,x.total-x.used)}))
}
function telemetry(){
 let last=0,pending=false,at=0,gpu=[]
 return manager=>{
  if(!pending&&Date.now()-last>=8000){
   pending=true;last=Date.now()
   sample().then(r=>{gpu=normalize(r);at=Date.now()}).catch(()=>{gpu=[];at=0}).finally(()=>pending=false)
  }
  let disk=null
  try{
   const p=manager.root
   if(path.resolve(p)===p&&!/^[/\\]{2}/.test(p)){
    const st=fs.statfsSync(safe(fs.existsSync(p)?p:path.dirname(p),true))
    disk=st.bavail*st.bsize
   }
  }catch{}
  return {disk,supported:['linux','win32'].includes(process.platform)&&process.arch==='x64',gpu:Date.now()-at<16000?gpu:[],at,pending}
 }
}
module.exports={telemetry,normalize,sample}