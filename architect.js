'use strict'
const Architect=(()=>{
 const el=id=>document.getElementById(id+'81')
 const sessions=new Map(),copy=structuredClone
 let a,drag
 const svg=el('map'),W=164,H=84
 const fields={name:'name',kind:'kind',requirement:'req',decision:'why',status:'statusField'}
 const current=()=>a.g.nodes.find(n=>n.id===a.id)
 const short=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s
 function sync(x){
  const prev=a
  let d=sessions.get(x.project)
  if(!d||(!d.dirty&&!d.saving&&x.revision>d.rev)){
   d={project:x.project,g:copy(x.architecture),rev:x.revision,id:x.architecture.nodes[0]?.id,undo:[],redo:[],dirty:false}
   sessions.set(x.project,d)
  }
  if(x.revision>d.rev&&!d.saving)d.stale=true
  a=d
  el('current').textContent=x.project
  if(prev!==a){drag=null;reset82();render()}
  else status()
 }
 function status(){
  el('status').textContent=(a.saving?'Saving…':a.stale?'Another window saved changes. Export your draft before reopening.':a.dirty?'Edited in this window':'Session revision '+a.rev)+' · Local only. Download an encrypted file to keep your work after exit.'
  el('save').disabled=!a.dirty||a.saving||a.stale
  el('undo').disabled=!a.undo.length
  el('redo').disabled=!a.redo.length
 }
 function view(on,network=false,jobs=false,security=false){
  if(!a)return
  el('architect').hidden=!on;el('computePane').hidden=on||network||jobs||security;el('securityPane').hidden=!security;el('jobsPane').hidden=!jobs;el('networkPane').hidden=!network
  for(const key of ['design','compute','network','jobs','security']){
   const yes=key===(security?'security':jobs?'jobs':network?'network':on?'design':'compute')
   el(key).classList.toggle('quiet',!yes)
   el(key).setAttribute('aria-pressed',String(yes))
  }
  if(on)render()
 }
 el('security').onclick=()=>{view(false,false,false,true);Security97.paint(state)}
 el('jobs').onclick=()=>{view(false,false,true);Jobs96.paint(state)}
 el('network').onclick=()=>{view(false,true);Dashboard93.paint(state)}
 el('design').onclick=()=>view(true)
 el('compute').onclick=()=>view(false)
 el('file').onclick=()=>{view(false);document.getElementById('tabProject83').click();const f=document.getElementById('files');f.open=true;f.scrollIntoView({block:'center'});document.getElementById('pass').focus()}
 function checkpoint(){
  clearBundle()
  a.undo.push({g:copy(a.g),id:a.id})
  if(a.undo.length>40)a.undo.shift()
  a.redo=[];a.dirty=true
 }
 for(const key of ['undo','redo'])el(key).onclick=()=>{
  if(!a[key].length)return
  a[key==='undo'?'redo':'undo'].push({g:a.g,id:a.id})
  clearBundle();Object.assign(a,a[key].pop());a.dirty=true;render()
 }
 function tag(parent,type,attrs,text){
  const item=document.createElementNS(svg.namespaceURI,type)
  for(const [k,v] of Object.entries(attrs))item.setAttribute(k,v)
  if(text!==undefined)item.textContent=text
  parent.append(item);return item
 }
 function edge(e){
  const from=a.g.nodes.find(n=>n.id===e.from),to=a.g.nodes.find(n=>n.id===e.to)
  const dx=to.x-from.x,dy=to.y-from.y
  const offset=1/Math.max(Math.abs(dx)/(W/2),Math.abs(dy)/(H/2),0.001)
  const x=from.x+W/2,y=from.y+H/2
  const line=tag(svg,'path',{d:'M'+(x+dx*offset)+' '+(y+dy*offset)+' L'+(x+dx*(1-offset))+' '+(y+dy*(1-offset)),stroke:'var(--accent81)','stroke-width':1.8,'marker-end':'url(#arrow81)'})
  tag(line,'title',{},from.name+' → '+to.name+' '+e.label)
  if(e.label)tag(svg,'text',{x:x+dx/2,y:y+dy/2-7,'text-anchor':'middle',class:'interface81'},short(e.label,14))
 }
 function draw(){
  svg.replaceChildren()
  const nodes=a.g.nodes
  svg.setAttribute('width',Math.max(668,...nodes.map(n=>n.x+W+24)))
  svg.setAttribute('height',Math.max(430,...nodes.map(n=>n.y+H+28)))
  tag(tag(tag(svg,'defs',{}),'marker',{id:'arrow81',markerWidth:7,markerHeight:7,refX:6.5,refY:3.5,orient:'auto'}),'path',{d:'M0 0 L7 3.5 L0 7Z',fill:'var(--accent81)'})
  if(!nodes.length){
   tag(svg,'text',{x:32,y:65,'font-size':21,'font-weight':600},'Map your system')
   tag(svg,'text',{x:32,y:94},'Add a component or load the example.')
  }
  a.g.edges.forEach(edge)
  for(const n of nodes){
   const g=tag(svg,'g',{transform:'translate('+n.x+' '+n.y+')',role:'button',tabindex:0,'aria-label':n.name,'aria-pressed':n.id===a.id,class:n.id===a.id?'picked81':'','data-id':n.id})
   tag(g,'title',{},n.name+' · '+n.requirement)
   tag(g,'rect',{width:W,height:H,rx:11})
   tag(g,'text',{x:12,y:21,class:'type81'},n.kind.toUpperCase())
   tag(g,'text',{x:12,y:45,'font-size':14,'font-weight':650},short(n.name,18))
   tag(g,'circle',{cx:16,cy:66,r:4,fill:{Accepted:'#48a680',Proposed:'#ce933c',Rejected:'#cc6359'}[n.status]})
   tag(g,'text',{x:26,y:70,class:'small81'},n.status)
   g.onpointerdown=e=>{
    if(e.button!==0||drag)return
    svg.setPointerCapture(e.pointerId)
    drag={n,x:e.clientX-n.x,y:e.clientY-n.y,pointer:e.pointerId}
    a.id=n.id;render()
   }
   g.onclick=e=>{if(e.detail===0)select(n.id)}
   g.onkeydown=e=>{
    if(['Enter',' '].includes(e.key)){e.preventDefault();select(n.id);return}
    const step={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[e.key]
    if(step){e.preventDefault();checkpoint();move(n,n.x+step[0],n.y+step[1]);select(n.id)}
   }
  }
 }
 function move(n,x,y){
  n.x=Math.max(0,Math.min(1280,Math.round(x)))
  n.y=Math.max(0,Math.min(1200,Math.round(y)))
 }
 svg.onpointermove=e=>{
  if(!drag||drag.pointer!==e.pointerId)return
  if(!drag.changed){checkpoint();drag.changed=true}
  move(drag.n,e.clientX-drag.x,e.clientY-drag.y);draw()
 }
 svg.onlostpointercapture=svg.onpointerup=svg.onpointercancel=()=>{if(drag){drag=null;render()}}
 function select(id){
  a.id=id;render()
  svg.querySelector('[data-id="'+id+'"]')?.focus()
 }
 function button(parent,title,action){
  const b=document.createElement('button');b.className='quiet';b.textContent=title;b.onclick=action;parent.append(b)
 }
 function checks(){
  const box=el('issues'),{nodes,edges}=a.g
  box.replaceChildren()
  for(const n of nodes){
   const issues=[]
   if(!n.name.trim())issues.push('missing name')
   if(nodes.some(m=>m!==n&&m.name.toLowerCase()===n.name.toLowerCase()))issues.push('duplicate name')
   if(!n.requirement.trim())issues.push('missing requirement')
   if(!n.decision.trim())issues.push('missing rationale')
   if(nodes.length>1&&!edges.some(e=>[e.from,e.to].includes(n.id)))issues.push('unconnected')
   if(nodes.some(m=>m!==n&&Math.abs(n.x-m.x)<W&&Math.abs(n.y-m.y)<H))issues.push('overlap')
   if(issues.length)button(box,(n.name||'Unnamed')+' · '+issues.join(', '),()=>select(n.id))
  }
  el('health').textContent='Design checks · '+box.childElementCount+' components to review'
 }
 function render(){
  const {nodes,edges}=a.g,n=current()
  draw();checks();status()
  el('count').textContent=nodes.length+' components · '+edges.length+' links'
  el('empty').hidden=!!n;el('edit').hidden=!n
  el('example').disabled=!!nodes.length;el('layout').disabled=!nodes.length;el('add').disabled=nodes.length>=24
  if(!n)return
  for(const [key,id] of Object.entries(fields)){
   const input=el(id)
   input.value=n[key];input.onblur=()=>input.dataset.batch=''
   input.dataset.batch=''
   input.oninput=()=>{
    if(!input.dataset.batch||input.tagName==='SELECT')checkpoint()
    input.dataset.batch='editing'
    n[key]=input.value;draw();checks();status()
   }
  }
  const out=edges.filter(e=>e.from===n.id)
  el('links').replaceChildren()
  for(const e of out)button(el('links'),'×  '+nodes.find(m=>m.id===e.to).name+' · '+(e.label||'Remove link'),()=>{
   checkpoint();edges.splice(edges.indexOf(e),1);render()
  })
  const choices=nodes.filter(m=>m!==n&&!out.some(e=>e.to===m.id))
  el('to').replaceChildren(...choices.map(m=>new Option(m.name,m.id)))
  el('link').disabled=!choices.length||edges.length>=48
  el('label').value=''
 }
 const position=i=>({x:20+i%3*232,y:24+Math.floor(i/3)*146})
 const make=(id,name,kind,i)=>({id,name,kind,requirement:'',decision:'',status:'Proposed',...position(i)})
 el('add').onclick=()=>{
  checkpoint()
  const nodes=a.g.nodes
  let id=1,i=0
  while(nodes.some(n=>n.id===id))id++
  while(i<23&&nodes.some(n=>Math.abs(n.x-position(i).x)<W&&Math.abs(n.y-position(i).y)<H))i++
  nodes.push(make(id,'Component '+id,'Service',i));select(id);el('name').select()
 }
 el('layout').onclick=()=>{checkpoint();a.g.nodes.forEach((n,i)=>Object.assign(n,position(i)));render()}
 el('link').onclick=()=>{
  checkpoint()
  a.g.edges.push({from:a.id,to:Number(el('to').value),label:el('label').value.trim()});render()
 }
 el('delete').onclick=()=>{
  if(!confirm('Remove '+current().name+' and its connections?'))return
  checkpoint()
  a.g.edges=a.g.edges.filter(e=>e.from!==a.id&&e.to!==a.id)
  a.g.nodes=a.g.nodes.filter(n=>n.id!==a.id);a.id=a.g.nodes[0]?.id;render()
 }
 el('example').onclick=()=>{
  checkpoint()
  const rows=[
   ['Desktop','Client',0,'Show the destination before sending.','Ask for confirmation for each remote request.'],
   ['Privacy check','Service',1,'Screen outgoing text.','Refuse delivery if screening is unavailable.'],
   ['Gateway','Gateway',2,'Only relay approved traffic.','Pin the session certificates.'],
   ['Inference host','Worker',5,'Accept one job at a time.','Respect the available memory budget.'],
   ['Qwen2.5','Model',4,'Generate the test answer.','Verify the weights before loading.'],
   ['Local notebook','Storage',3,'Keep private drafts local.','Use encrypted project files.']]
  a.g.nodes=rows.map(([name,kind,i,requirement,decision],j)=>({...make(j+1,name,kind,i),requirement,decision,status:j<3?'Accepted':'Proposed'}))
  a.g.edges=[[1,2,'Check'],[2,3,'Send'],[3,4,'Relay'],[4,5,'Run'],[1,6,'Save']].map(([from,to,label])=>({from,to,label}))
  a.id=1;render()
 }
 el('save').onclick=async()=>{
  const d=a,graph=copy(d.g)
  d.saving=true;status()
  try{
   Notebook.architecture(graph)
   const result=await api('architecture',{project:d.project,revision:d.rev,graph})
   d.rev=result.revision;d.dirty=JSON.stringify(graph)!==JSON.stringify(d.g)
   tip('Saved in this session. Use Encrypted file to keep a copy.')
  }catch{tip('Save refused. Check names, diagram size or a newer revision in another window.')}
  finally{d.saving=false;status()}
 }
 const get=id=>document.getElementById(id+'82')
 let proposal,bundle,project82
 function reset82(){
  project82=a
  for(const id of ['brief','goal','change','model'])get(id).value=''
  for(const id of ['docs','info','response'])get(id).textContent=''
  get('assist').open=get('handoff').open=false
  get('engine').value='dee';get('model').hidden=true
  get('generate').disabled=false
  proposal=bundle=null;get('apply').disabled=get('export').disabled=true
 }
 function invalidate(){
  proposal=null;get('apply').disabled=true;get('response').textContent=''
 }
 get('engine').onchange=()=>{invalidate();get('model').hidden=get('engine').value==='dee'}
 get('brief').oninput=get('model').oninput=invalidate
 get('generate').onclick=async()=>{
  const text=get('brief').value.trim(),d=a,source=get('engine').value
  if(!text)return tip('Describe your requirement first.')
  if(source!=='dee'&&!confirm('Send this requirement to your trusted local server at 127.0.0.1:'+source+'? Verify the model runs offline.'))return
  invalidate()
  const token=proposal={}
  get('generate').disabled=true;get('response').textContent='Waiting for the local model…'
  try{
   const result=await api('propose82',{project:d.project,text,provider:source==='dee'?'dee':'loopback',port:Number(source),model:get('model').value.trim(),confirm:true})
   if(a!==d||token!==proposal)return
   token.g=Notebook.architecture(result.graph)
   get('response').textContent=token.g.nodes.map(n=>n.name+' ('+n.kind+')').join(' → ')
   get('apply').disabled=false
  }catch{if(a===d&&token===proposal)get('response').textContent='No valid proposal. Check Local mode, engine availability and the requirement. Your design is unchanged.'}
  finally{if(a===d)get('generate').disabled=false}
 }
 get('apply').onclick=()=>{
  if(!proposal?.g||project82!==a)return
  if(a.g.nodes.length&&!confirm('Replace this diagram with the proposal? Undo can restore the previous diagram.'))return
  checkpoint();a.g=copy(proposal.g);a.id=a.g.nodes[0].id
  if(!get('goal').value)get('goal').value=a.g.nodes[0].requirement
  invalidate();get('assist').open=false;render()
  tip('Review the proposed components. Refine the requirements and add your decisions.')
 }
 const snapshot=()=>({format:'LocalJoin-82',change:get('change').value.trim(),purpose:get('goal').value.trim(),graph:a.g})
 function clearBundle(){
  bundle=null;get('export').disabled=true;get('docs').textContent='';get('info').textContent=''
 }
 get('change').oninput=get('goal').oninput=clearBundle
 get('preview').onclick=async()=>{
  clearBundle()
  const s=copy(snapshot()),d=a,info=get('info')
  if(!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/.test(s.change)){info.textContent='Use a hyphenated change ID such as add-local-search.';return}
  if(s.purpose.length<50){info.textContent='Write at least 50 characters for the purpose.';return}
  const bad=s.graph.nodes.find(n=>n.status!=='Accepted'||!n.requirement.trim()||!n.decision.trim())
  if(!s.graph.nodes.length||bad){info.textContent=bad?'Complete the requirement, rationale and approval for '+bad.name+'.':'Add a component first.';return}
  const key=JSON.stringify(s)
  try{
   const result=await api('bundle82',{project:d.project,snapshot:s,confirm:true})
   if(a!==d||key!==JSON.stringify(snapshot()))return
   bundle={key,archive:result.archive}
   get('docs').textContent=Object.entries(result.docs).map(([file,text])=>file+'\n\n'+text).join('\n')
   info.textContent='Review four generated documents. The ZIP also includes localjoin.json for MCP. Validate the change before implementation.'
   get('export').disabled=false
  }catch{if(a===d)info.textContent='Check for duplicate names, sensitive text or unsupported diagram content.'}
 }
 get('export').onclick=()=>{
  if(!bundle||bundle.key!==JSON.stringify(snapshot())){clearBundle();return tip('Design changed. Preview the export again.')}
  if(!confirm('Download this design as unencrypted OpenSpec and MCP files?'))return
  const b=Uint8Array.from(atob(bundle.archive),c=>c.charCodeAt(0))
  const link=document.createElement('a')
  link.download=snapshot().change+'.zip';link.href=URL.createObjectURL(new Blob([b],{type:'application/zip'}))
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000)
 }
 return {sync,graph:()=>copy(a.g),leave:()=>![...sessions.values()].some(d=>d.dirty||d.rev>0)||confirm('Exit and discard session designs? Only downloaded files persist.')}
})()
