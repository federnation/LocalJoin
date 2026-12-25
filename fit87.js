'use strict'
// Shared by the browser and the admission checks. No environment access.
;((root)=>{
 const MiB=1048576,contexts=[2048,4096,6144,8192]
 function estimate(m,ctx){
  if(!contexts.includes(ctx)||ctx>m.ctx||!Number.isSafeInteger(m.ram)||!Number.isSafeInteger(m.size))throw Error('Invalid context or model budget')
  // Planning allowance per 2048 tokens. Anchor at the reviewed 8K envelope.
  const step=m.arch==='qwen35'?128:m.arch==='qwen3'?192:m.arch==='llama'?160:64
  return Math.max(Math.ceil(m.size/MiB)+1024,m.ram-step*((8192-ctx)/2048))
 }
 function assess(m,ctx,s){
  const ram=estimate(m,ctx),installed=s.installed.includes(m.id)
  const left=ram+s.reserve,space=(installed?0:m.size-(s.paused?.find(p=>p.id===m.id)?.bytes||0))+512*MiB
  const deficit=left-s.free
  const smaller=contexts.filter(c=>c<ctx&&estimate(m,c)+s.reserve<=s.free).pop()
  let reason=''
  if(!s.supported)reason='Managed GGUF needs x64 Windows or Linux'
  else if(!Number.isFinite(s.free)||!Number.isFinite(s.reserve))reason='RAM reading unavailable'
  else if(deficit>0)reason='Short by '+deficit+' MiB RAM'+(smaller?' · Try '+smaller+' tokens':' · Free RAM or choose a smaller file')
  else if(!Number.isFinite(s.disk))reason='Storage unavailable · Check model folder'
  else if(s.disk<space)reason='Free another '+Math.ceil((space-s.disk)/MiB)+' MiB on the model drive'
  return {m,ram,installed,reason,fit:!reason,space,headroom:s.free-left}
 }
 function ranked(catalog,ctx,s,goal){
  const rows=catalog.map(m=>assess(m,ctx,s))
  const score=r=>goal==='small'?-r.ram:goal==='precision'?({Q8_0:3,Q5_K_M:2,Q4_K_M:1}[r.m.format]*100000+r.m.size/MiB):Number(r.installed)*1e6-r.ram
  return rows.sort((a,b)=>Number(b.fit)-Number(a.fit)||score(b)-score(a)||a.m.id.localeCompare(b.m.id))
 }
 function route(x,model,group,native){
  if(native)return 'Local CPU · Managed GGUF stays on this Cell.'
  if(x.active||x.pact?.hold||x.lab?.busy)return 'Wait for active work or a PACT reservation to finish.'
  if(x.mode==='Local'&&model&&model!==x.model)return 'Local API · The provider manages memory.'
  const here=x.rows[0].metrics?.ready&&model===x.model
  if(x.mode==='Local'||!x.shared)return here?'Local DEE is ready.':'Local only · Check DEE or choose a local GGUF.'
  if(x.mode==='Automatic'&&here)return 'Prefer local DEE · No remote transfer needed.'
  if(!x.screened)return 'Remote blocked · Enable Claudia and approve a route.'
  const peer=x.rows.slice(1).filter(r=>r.metrics?.ready&&r.metrics.model===model&&r.model===model&&r.eligible87&&(!group||r.group?.id===group)&&Number.isFinite(r.rtt)&&r.rtt>=0&&r.rtt<=5000&&Date.now()-r.at<=20000).sort((a,b)=>a.rtt-b.rtt)[0]
  return peer?'Approved route · '+peer.name+' · '+Math.round(peer.rtt)+' ms RTT. Review before sending.':'No ready approved route for this model. Core membership alone does not grant access.'
 }
 function plan(m,s){
  const options=contexts.filter(c=>c<=m.ctx).map(tokens=>({tokens,...assess(m,tokens,s)}))
  return {options,largest:options.filter(r=>r.fit).at(-1)?.tokens??null}
 }
 const api={plan,estimate,assess,ranked,route}
 if(typeof module!=='undefined')module.exports=api
 else root.fit87=api
})(globalThis)
