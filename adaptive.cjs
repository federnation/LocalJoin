'use strict'
const {strict:assert}=require('node:assert')
const mib=n=>512+32*n
function parts(members,cut){
 assert(Number.isInteger(cut)&&cut>=8&&cut<=16&&members.length===2)
 return members.map((m,i)=>{
  const size=mib(i?24-cut:cut)
  assert(m.slot===i&&m.threads===2&&m.mib>=size&&m.mib<=1024)
  return {slot:i,first:i?cut:0,last:i?23:cut-1,mib:size,threads:2}
 })
}
function median(a){
 assert(a.length===5&&a.every(x=>Number.isFinite(x)&&x>=0&&x<25000))
 return [...a].sort((a,b)=>a-b)[2]
}
function plan(front,back,small,large,owner,guest){
 const w=median(front),l=median(back),rtt=median(small),frame=Math.max(rtt,median(large))
 assert(w>0&&l>0&&Number.isSafeInteger(owner)&&Number.isSafeInteger(guest))
 const choices=[]
 for(let cut=8;cut<=16;cut++){
  if(mib(cut)>Math.min(owner,1024)||mib(24-cut)>Math.min(guest,1024))continue
  choices.push({cut,estimated:w*cut+l*(24-cut)+frame+rtt/5})
 }
 assert(choices.length,'No feasible split')
 const best=Math.min(...choices.map(x=>x.estimated))
 // Near ties favor a balanced split to avoid reacting to minor timing noise.
 const choice=choices.filter(x=>x.estimated<=best*1.02).sort((a,b)=>Math.abs(a.cut-12)-Math.abs(b.cut-12))[0]
 const local=24*w
 const spread=a=>{const s=[...a].sort((a,b)=>a-b);return s[3]-s[1]}
 const margin=Math.max(local*0.1,(spread(front)+spread(back))*(24-choice.cut)+spread(large))
 const reason=frame>100?'Slow link':local-choice.estimated<=margin?'Saving below safety margin':'Lower predicted time'
 return {...choice,margin,local,rtt,frame,w,l,reason,route:reason==='Lower predicted time'?'split':'local'}
}
module.exports={plan,mib,parts}
