'use strict'
const Dashboard93=(()=>{
 const el=id=>document.getElementById(id)
 let selected='local',current,project,disconnected=false
 const node=(type,text,cls)=>{const n=document.createElement(type);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
 const gib=m=>(m/1024).toFixed(1)+' GiB'
 let saving94=false
 function summary94(net,cells){
  const area=el('totals94'),t=net.totals94
  area.replaceChildren()
  if(t){
   for(const [name,value] of [['Reporting Cells',t.count],['RAM after reserves',gib(t.available)],['Dedicated VRAM free',t.adapters?gib(t.vram):'No readings'],['Workers busy',t.busy+' / '+t.count]]){
    const box=node('div');box.append(node('span',name),node('b',value));area.append(box)
   }
  }
  const route=net.routes.find(r=>r.control94),control=route?.control94
  el('sharing94').hidden=!control
  if(control){
   el('recipient94').textContent='Share telemetry with '+cells.get(route.path[0]).name+' via '+cells.get(route.path[1]).name
   const check=el('allow94')
   if(!saving94)check.checked=control.on
   check.disabled=saving94||(!control.on&&!control.canShare)
   check.dataset.route=control.id
  }
 }
 el('allow94').onchange=async e=>{
  const check=e.target,id=check.dataset.route,on=check.checked
  if(saving94||!current)return
  saving94=true;check.disabled=true
  try{
   const next=await api('share94',{project:current.project,id,on})
   saving94=false;draw(next)
   tip(on?'Telemetry sharing enabled for this route':'Telemetry sharing stopped')
  }catch{saving94=false;check.checked=!on;check.disabled=false;tip('Could not confirm the change. Check the route and try again.');await status()}
 }
 const latency=r=>Number.isFinite(r.rtt)?Math.round(r.rtt)+' ms RTT':'RTT unavailable'
 function paint(x){
  if(disconnected||el('networkPane81').hidden||!x?.network93)return
  const net=x.network93,map=el('map93'),side=el('inspector93')
  const local={id:'local',name:x.rows[0].name,roles:['This Cell'],online:true}
  const cells=new Map([local,...net.cells].map(c=>[c.id,c]))
  if(project!==x.project||!cells.has(selected))selected='local'
  project=x.project;current=x
  summary94(net,cells)
  const d=x.last?.decision95
  el('winner95').textContent=d?d.name+' · '+d.model:'No routed requests in this session.'
  el('reason95').textContent=d?d.reason+' · Score '+d.score+' · '+d.candidates+' eligible':'Automatic compares approved Cells. Local GGUF and loopback API requests stay outside the scheduler.'
  const n=x.core.connected91||1
  el('summary93').textContent=el('tier').textContent
  el('summary93').dataset.tier=n<=3?'Core':n<=6?'Pod':'Cluster'
  el('status93').textContent=net.routes.filter(r=>r.online).length+' of '+net.routes.length+' routes online · Updated '+new Date().toLocaleTimeString()
  el('mode93').textContent=x.mode==='Cluster'?'Remote':x.mode
  el('note93').textContent=(n>cells.size?'Some Core members are visible only as a count. ':'')+'Each route runs from sender through relay to target. Repeated Cells count once. RTT measures the whole route.'
  el('empty93').hidden=net.cells.length!==0||n>1
  const active=map.contains(document.activeElement)?document.activeElement.dataset.key:null
  const buttons=[]
  function chip(c,role,key){
   const b=node('button',null,'quiet cell93')
   b.dataset.key=key
   b.setAttribute('aria-pressed',String(selected===c.id))
   b.append(node('small',role),node('b',c.name),node('span',c.online?'● Online':'○ No recent contact',c.online?'up93':''))
   b.onclick=()=>{selected=c.id;paint(current);if(innerWidth<861)side.focus()}
   buttons.push(b);return b
  }
  const frag=document.createDocumentFragment(),row=node('div',null,'line93')
  row.append(chip(local,'This Cell','local'))
  for(const c of net.cells)if(c.core)row.append(chip(c,'Core · '+c.core.role,'core-'+c.id))
  frag.append(node('h4','Local and Core'),row)
  net.routes.forEach((r,i)=>{
   const name=r.group?r.group+' · '+r.slot:'Route '+(i+1)
   const state94=r.running94?'Sending':r.report94?.busy?'Busy':r.report94?.ready?'Ready':r.report94?'On hold':''
   const progress=r.role==='origin'?' · '+(r.completed94||0)+' completed':''
   frag.append(node('h4',name+'   /   '+(r.online?latency(r):'No recent contact')+(state94?' · '+state94:'')+progress))
   const line=node('div',null,'line93 path93')
   r.path.forEach((id,j)=>line.append(chip(cells.get(id),['Sender','Relay','Target'][j]+(id==='local'?' · here':''),r.path.join('-')+'-'+j)))
   frag.append(line)
  })
  if(map.innerHTML!==Array.from(frag.children,v=>v.outerHTML).join(''))map.replaceChildren(frag)
  if(active&&buttons[0].isConnected)(buttons.find(b=>b.dataset.key===active)||buttons[0]).focus({preventScroll:true})
  const c=cells.get(selected),here=c.id==='local'
  const routes=net.routes.filter(r=>r.path.includes(selected))
  const target=routes.find(r=>r.path[2]===selected&&r.online&&r.metrics)
  const t=routes.find(r=>r.path[2]===selected&&r.report94)?.report94
  const metrics=here?x.rows[0].metrics:t||target?.metrics
  const panel=document.createDocumentFragment()
  function line(k,v){
   const row=node('div',null,'stat93')
   row.append(node('span',k),node('b',v));panel.append(row)
  }
  function meter(k,value,max,label){
   line(k,label)
   if(Number.isFinite(value)&&Number.isFinite(max)&&max>0){
    const m=node('meter');m.max=max;m.value=value;m.setAttribute('aria-label',k);panel.append(m)
   }
  }
  panel.append(node('small',c.roles.join(' · ').toUpperCase()),node('h2',c.name))
  line('Connection',here?'This computer':c.online?'Online':'No recent contact')
  if(!here)line('Extended telemetry',t?'Shared':'Not shared')
  if(t){line('Worker',t.busy?'Busy':t.ready?'Ready':'On hold');line('RAM reserve',gib(t.reserve))}
  meter('CPU load',metrics?.load,100,metrics?metrics.load+'% · '+metrics.threads+' threads':'Not shared')
  meter('Free RAM',metrics?.free,here?x.pact.cap.total:t?.total,metrics?gib(metrics.free):'Not shared')
  const cards=here?x.live87?.gpu||[]:(t?.cards||[]).map((g,i)=>({name:'GPU '+(i+1),total:g.total*1048576,used:g.used*1048576}))
  if(!cards.length)line('GPU memory',here||t?'Unavailable':'Not shared')
  if(!here&&target?.metrics)line('Reported device',({cpu:'CPU',amd:'AMD Vulkan',intel:'Intel Vulkan',api:'API'})[target.metrics.device]||'Not shared')
  const mib=bytes=>Math.round(bytes/1048576).toLocaleString('en-US')
  for(const g of cards){
   meter(g.name.replace(/\s*\(\d+GB\)$/,''),g.used,g.total,mib(g.used)+' / '+mib(g.total)+' MiB dedicated')
   if(Number.isFinite(g.shared))line('Shared memory used',mib(g.shared)+' MiB')
  }
  panel.append(node('h4','Models and capacity'))
  line('Loaded GGUF',here?(net.loaded?net.loaded.file+' · '+net.loaded.context+' tokens':'None'):'Not shared')
  if(here)line('DEE',x.phase+' · '+x.rows[0].metrics.model)
  const offer=here?x.pact.local:c.core?.online&&x.core.role==='owner'?x.pact.peers.find(p=>p.online&&p.slot===c.core.slot)?.offer:null
  line('PACT pledge',offer?offer.mib+' MiB · '+offer.threads+' threads':here?'None':'None reported')
  if(here)line('PACT state',x.pact.phase)
  panel.append(node('h4','Access'))
  if(here)line('Local privacy',x.privacy)
  if(c.core)line('Core role',c.core.role+(c.core.online?'':' · offline'))
  if(!routes.length)line('Inference routes','None')
  for(const r of routes){
   const role=['Sender','Relay','Target'][r.path.indexOf(c.id)]
   line(r.group||'Route',role+' · '+(r.online?latency(r):'Offline'))
   line('Target offer',r.model)
   if(r.role==='origin')line('Target status',!r.online?'Offline':r.report94?.busy?'Busy':r.metrics?'Ready':r.report94?'On hold':'No ready report')
   line('Route grant',!r.enabled?'Inactive':Number.isInteger(r.remaining)?r.remaining+' jobs left':'Active')
   line('Notes',r.notes&&r.enabled?'Allowed':'Off')
   if(r.expires)line('Expires',new Date(r.expires).toLocaleString())
  }
  side.replaceChildren(panel)
 }
 function offline(){
  disconnected=true;current=null;selected='local'
  for(const id of ['map93','inspector93','note93','mode93','status93'])el(id).replaceChildren()
  el('winner95').replaceChildren();el('reason95').replaceChildren();el('totals94').replaceChildren();el('sharing94').hidden=true
  el('empty93').hidden=true
  el('summary93').textContent='Waiting for local status'
 }
 el('refresh93').onclick=()=>set('probe',{},'Route status refreshed')
 el('join93').onclick=()=>{el('compute81').click();el('compute81').focus()}
 return {paint,offline,update(x){disconnected=false;paint(x)}}
})()