'use strict'
// Local-only set of certificate identities. Only the Core size travels on a Core poll.
function count(core,includeRoutes=true,now=Date.now()){
 const peers=new Set()
 const fresh=(t,limit)=>Number.isFinite(t)&&t<=now&&now-t<limit
 let reported=1
 for(const l of core.links){
  if(!fresh(l.last,18000)||!core.live(l))continue
  peers.add(l.peer.fingerprint)
  if(core.mode!=='owner'&&l.coreSize===3)reported=3
 }
 if(includeRoutes){
  for(const x of [...core.r.rows,...core.r.hosting]){
   const p=x.presence91
   if(!p||!fresh(p.at,20000)||!p.live())continue
   for(const id of p.peers)peers.add(id)
  }
 }
 // The third Core member can also be on a route. Never add an anonymous identity twice.
 return Math.max(reported,1+peers.size)
}
module.exports={count}