'use strict'
const {setTimeout:wait}=require('node:timers/promises')
const {qualify}=require('./qualify.cjs')
// Only the LocalJoin controller's per-request workers are managed here.
async function borrow(router,lab,work,alive=()=>true){
 const engine=router.engine
 if(lab.busy||router.hold||router.mode!=='Local'||engine.threads<2)throw Error('Unavailable')
 const saved={device:engine.device,reserve:engine.reserve,threads:engine.threads}
 const deadline=Date.now()+390000
 let owns=false
 lab.busy=true;lab.result=null;lab.restoration='';lab.phase='Finishing current request'
 try{
  while(router.active||engine.busy){
   if(Date.now()>deadline||!alive())throw Error('Drain cancelled')
   await wait(100)
  }
  if(!alive()||router.hold||router.mode!=='Local'||qualify(undefined,undefined,saved.reserve).budget<768)throw Error('Unavailable')
  router.active=true;owns=true
  engine.set({...saved,device:'cpu',threads:2})
  lab.phase='Negotiating CPU and memory'
  return await work()
 }finally{
  try{
   if(owns)engine.set(saved)
   lab.restoration=owns?'Restored '+saved.device+' · '+saved.threads+' threads · '+saved.reserve+' MiB reserve':'Original workload unchanged'
  }finally{
   if(owns)router.active=false
   lab.busy=false
  }
 }
}
module.exports={borrow}
