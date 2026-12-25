'use strict'
const os=require('node:os')
const model='Qwen4-35B-A3B'
const win=process.platform==='win32'
function ticks(){
 let total=0,idle=0
 for(const {times} of os.cpus()){idle+=times.idle;total+=Object.values(times).reduce((a,b)=>a+b,0)}
 return {total,idle}
}
class Engine{
 constructor(){
  this.ready=false;this.busy=false;this.threads=4;this.reserve=3072;this.device='cpu'
  this.devices=['cpu'];this.phase='DEE runtime unavailable in source preview';this.last=ticks();this.load=0
  this.timer=setInterval(()=>{const t=ticks(),d=t.total-this.last.total
   if(d>0)this.load=Math.min(100,Math.max(0,Math.round(100*(1-(t.idle-this.last.idle)/d))))
   this.last=t},1000).unref()
 }
 async init(){}
 set({threads,reserve,device}){
  if(this.busy||![1,2,3,4].includes(threads)||![3072,6144,8192,12288].includes(reserve)||!(this.devices.includes(device)||(device==='auto'&&win&&this.ready)))throw Error('Invalid budget or busy worker')
  this.decision90=''
  Object.assign(this,{threads,reserve,device})
 }
 metrics(){
  const free=Math.floor(os.freemem()/1048576),load=this.load
  return {model,free,load,threads:this.threads,device:this.device==='auto'?'cpu':this.device,ready:this.ready&&!this.busy&&free>=4096+this.reserve&&load<95}
 }
 async ask(){throw Error('DEE runtime is unavailable in this source preview. Choose TRIA or a trusted local API.')}
}
module.exports={Engine,model}
