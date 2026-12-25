'use strict'
const run=require('node:util').promisify(require('node:child_process').execFile)
function plan(list,mode){
 const gpus=[...list.matchAll(/^\s*(Vulkan\d+): (.+) \((\d+) MiB, (\d+) MiB free\)/gm)]
 const eligible=gpus.filter(g=>/AMD Radeon RX|NVIDIA GeForce|NVIDIA RTX|Intel.*Arc.* A\d/i.test(g[2])&&+g[4]>=3072)
 eligible.sort((a,b)=>Number(/RX 7600M XT/i.test(b[2]))-Number(/RX 7600M XT/i.test(a[2]))||+b[4]-a[4])
 const card=eligible[0]
 if(!card)throw Error('No eligible Vulkan device with 3 GiB free. Choose CPU.')
 const [_,id,name,total,free]=card
 const hybrid=mode==='hybrid'
 const args=['-lv','4','--device',id,'--fit','on','--fit-target','1024']
 if(hybrid)args.push('-ngl',String(Math.min(16,Math.floor((free-1024)/240))))
 return {id,name,free:+free,mode,args,gpu:true}
}
async function select(runtime,mode){
 const {stdout,stderr}=await run(runtime.exe,['--list-devices'],{...runtime.opts,timeout:20000})
 return plan(stdout+'\n'+stderr,mode)
}
function confirm(d,logs){
 const m=logs.match(/offloaded (\d+)\/(\d+) layers to GPU/i)
 if(!m||+m[1]<1||!logs.includes(d.id+' model buffer size')||+m[1]>+m[2])throw Error('GPU offload not confirmed. Choose CPU.')
 const hybrid=+m[1]<+m[2]
 return {...d,layers:+m[1],total:+m[2],label:(hybrid?'Hybrid':'Vulkan')+' · '+d.name+' · '+m[1]+'/'+m[2]+' layers'}
}
module.exports={plan,select,confirm}

