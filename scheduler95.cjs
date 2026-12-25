'use strict'
const {parse}=require('./telemetry94.cjs')
// Only shift scores within bounded limits. No telemetry changes grant or model scope.
function evaluate(row,long,now=Date.now()){
 const m=row.metrics
 if(!m||row.grant&&(row.grant.disabled||!row.grant.available()))return null
 const fresh=Number.isFinite(row.at)&&row.at<=now&&now-row.at<15000
 if(!row.local&&row.at!==undefined&&!fresh)return null
 const t=fresh?parse(row.report94):null
 if(t&&(t.busy||!t.ready))return null
 const reserve=t?.reserve??row.localReserve95
 const ram=Number.isSafeInteger(reserve)?Math.min(t?.free??m.free,m.free)-reserve:null
 if(ram!==null&&ram<4096&&m.device!=='api')return null
 let delta=0
 if(ram!==null&&m.device!=='api'){
  // Replace the previous fixed reserve in the RAM contribution.
  delta=Math.round(Math.min(16,(ram-4096)/1024)-Math.min(16,(m.free-7168)/1024))
 }
 let gpu=''
 if(long&&['amd','intel'].includes(m.device)&&t?.cards.length){
  // Reports omit adapter identities. Never add cards together or assume which is active.
  const ample=t.cards.filter(g=>g.total-g.used>=Math.max(1536,g.total/4)).length
  if(!ample){delta-=32;gpu='Low GPU headroom'}
  else if(ample===t.cards.length){delta+=6;gpu='GPU headroom available'}
  else gpu='Mixed GPU headroom'
 }
 return {delta,ram,gpu,extended:!!t}
}
function explain(row,choices,mode){
 const d=row.fit95
 const factors=[mode==='Cluster'?'Remote':mode,row.local?'Local Cell':Math.round(row.rtt)+' ms RTT',
  row.metrics.load+'% CPU',d.ram===null?row.metrics.free+' MiB free':row.local?d.ram+' MiB after reserve':'RAM reserve checked',
  d.gpu,row.penalty95?'History −'+row.penalty95:'',row.local?'':d.extended?'Shared telemetry':'Basic metrics',
  choices.length>1&&row.score<Math.max(...choices.map(x=>x.score))?'Gateway rotation':''].filter(Boolean)
 return {name:row.local?row.name:row.presence91?.path?.[2]?.name||row.name,model:row.metrics.model,score:row.score,candidates:choices.length,reason:factors.join(' · ')}
}
module.exports={evaluate,explain}