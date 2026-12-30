'use strict'
const $=id=>document.getElementById(id)
const secret=(async()=>{
 const ticket=location.hash.slice(1)
 history.replaceState(null,'',location.pathname)
 const res=await fetch('/claim',{method:'POST',headers:{'x-launch':ticket}})
 if(!res.ok)throw Error('Launch expired. Reopen LocalJoin.')
 return (await res.json()).token
})()
let apiModels=[],apiPort=11434
let testPort84,digest77
let state,pending=false,timer,loaded=false
async function api(op,args={}){
 const r=await fetch('/control',{method:'POST',headers:{'x-link':await secret,'content-type':'application/json'},body:JSON.stringify({op,...args})})
 if(!r.ok)throw Error('Request refused')
 return r.json()
}
function tip(msg){
 const o=document.querySelector('output');o.textContent=msg;o.hidden=false;clearTimeout(timer);timer=setTimeout(()=>o.hidden=true,5500)
}
function options(id,values){
 const s=$(id),prev=s.value
 if([...s.options].filter(o=>!o.disabled).map(x=>x.value).join()===values.join())return
 s.replaceChildren(...values.map(x=>new Option(id==='device'?({cpu:'CPU only',auto:'Auto · CPU / Vulkan',intel:'Intel Vulkan',amd:'AMD Vulkan'})[x]||x:x,x)))
 if(id==='device'){const no=new Option('NVIDIA CUDA · unavailable','cuda');no.disabled=true;s.add(no)}
 if(values.includes(prev))s.value=prev
}
function summary78(x){
 const d=x.decision,actual=x.split||x.reference
 const detail=['Answer '+actual.text+(x.split&&x.reference?' · token match':''),x.transport+' · '+(x.peer||'this computer'),
 x.split?'Windows 0–'+(d.cut-1)+' → Linux '+d.cut+'–23':'Windows only · Linux released after calibration',
 'Suggested '+(d.route==='local'?'Windows':'split')+' · '+d.reason,
 'Per layer · Windows '+d.w.toFixed(2)+' ms · Linux '+d.l.toFixed(2)+' ms',
 'Round trip '+d.rtt.toFixed(2)+' ms · frame '+d.frame.toFixed(2)+' ms',
 'Estimated ms/position · Windows '+d.local.toFixed(1)+' · split '+d.estimated.toFixed(1)+' · margin '+d.margin.toFixed(1)]
 if(x.reference)detail.push('Windows '+x.reference.ms+' ms')
 if(x.split)detail.push('Split '+x.split.ms+' ms')
 detail.push('First token '+actual.firstMs+' ms · '+x.logicalActivationBytes+' activation bytes')
 return detail.join('\n')
}
function federation80(x){
 const sel=$('group80'),groups=x.groups||[]
 const previous=state?.project===x.project?sel.value:''
 $('federation80').hidden=!x.shared||x.mode!=='Cluster'
 $('groupCount').textContent=groups.length+' clusters'
 $('groupStatus').replaceChildren()
 if(!groups.length)$('groupStatus').textContent='Approve a route to connect a gateway.'
 for(const g of groups){
  const line=document.createElement('span')
  line.textContent=g.name+' · '+g.id.slice(0,8)+' · '+g.ready+'/'+g.workers+' ready · '+g.completed+' completed'
  $('groupStatus').append(line,document.createElement('br'))
 }
 const found=groups.some(g=>g.id===previous)
 const choices=[new Option('All approved clusters',''),...groups.map(g=>new Option(g.name+' · '+g.id.slice(0,8),g.id))]
 if(previous&&!found)choices.push(new Option('Disconnected · choose a destination',previous))
 if([...sel.options].map(o=>o.value).join('|')!==choices.map(o=>o.value).join('|'))sel.replaceChildren(...choices)
 sel.value=previous
 sel.disabled=pending||x.active
 $('drop80').disabled=!found||sel.disabled
 return x.mode==='Cluster'?previous:''
}
$('group80').onchange=()=>draw(state)
$('drop80').onclick=()=>{
 const group=$('group80').value
 if(group&&confirm('Disconnect all routes to this cluster on this computer? Other clusters remain connected.'))set('drop-group',{group,project:state.project,confirm:true})
}
function draw(x){
 if(state&&state.project!==x.project){
  document.dispatchEvent(new Event('workflow-project-changed'))
  for(const id of ['prompt','own','a','b','c'])$(id).value=''
  clearPass();$('fileStatus').textContent='';$('importFile').value=''
  $('bytes').textContent='0 / 2,048 bytes'
  $('meta').textContent='Fresh context · project switched'
 }
 if(!state||state.project!==x.project){
  $('notes').value=x.notes
  $('answer').textContent=x.answer
 }
 options('project',x.projects);$('project').value=x.project
 $('project').disabled=$('createProject').disabled=pending||x.active
 $('setup').hidden=!x.shared
 $('quota').hidden=$('role').value!=='target'
 draw99(x)
 $('inbox').textContent=x.inbox.map(m=>'From '+m.from+'\n'+m.text).join('\n\n')
 $('handoffs').hidden=!x.recipients.length
 const dest=$('recipient')
 if([...dest.options].map(o=>o.value).join()!==x.recipients.map(r=>r.id).join())dest.replaceChildren(...x.recipients.map(r=>new Option(r.name,r.id)))
 $('handoff').disabled=x.active||!x.screened||x.mode!=='Cluster'||!x.notes||x.notes!==$('notes').value
 const desktop=x.platform==='win32'
 $('localApi').hidden=x.mode!=='Local'
 if(!loaded&&!desktop){
  $('localApi').open=false;$('guard').value='localhost';$('guard').options[0].disabled=true
  $('guard').previousElementSibling.textContent='For shared data, use a qualified Claudia service on this computer at port 8000. Local model testing works without Claudia.'
  const panel=$('apply').closest('section');for(const e of panel.querySelectorAll('label,button'))e.hidden=true;panel.querySelector('p').textContent='Managed models use CPU only, four threads and up to 8,192 context tokens. Memory and reserve are checked before loading.'
 }
 $('gateway80').hidden=$('role').value!=='relay'
 const group=federation80(x)
 const models=x.mode==='Local'?[...(desktop?[x.model]:[]),...apiModels]:[...new Set([x.model,...x.rows.slice(1).filter(n=>!group||n.group?.id===group).map(n=>n.model)])]
 options('selected',models)
 const localApi=x.mode==='Local'&&apiModels.includes($('selected').value)
 $('engineName').textContent=localApi?$('selected').value+' · local server':desktop?'Qwen4-35B-A3B · Dynamic Engram Engine':'Import GGUF, connect a local API or select a remote host'
 $('selected').disabled=pending||x.active
 drawCore(x)
 drawPact(x.pact,x.qualification.limit)
 const q=x.qualification
 $('qTier').textContent=q.tier
 $('qDetails').textContent=(q.ram/1024).toFixed(1)+' GiB visible · '+q.budget.toLocaleString()+' MiB after reserve. '+(q.tier==='Test'?'Test pledges up to 2 GiB.':q.tier==='Compute'?'Eligible for compute pledges.':'Local projects and client access only.')
 $('pledge').disabled||=!q.limit
 $('splitLab').hidden=x.platform!=='win32'
 const locked=x.pact.policy||x.mode!=='Local'||x.active||x.privacy!=='Off'||x.core.role||x.pact.local||x.rows.length>1||x.hosting.length
 $('run76').disabled=!!(x.lab.busy||x.mode!=='Local'||x.privacy!=='Off'||x.core.role||x.pact.local||x.pact.policy||x.rows.length>1||x.hosting.length||x.threads<2||!q.limit)
 $('run76').textContent=(pending||x.active)&&!x.lab.busy?'Run after current job':'Run Core test'
 $('restored79').textContent=x.lab.restoration||''
 $('phase76').textContent=locked&&!x.lab.busy&&$('run76').disabled?'Use Local mode, disconnect peers and release Claudia and PACT before testing.':x.lab.phase
 const split=x.lab.result
 const linux77=x.platform==='linux'
 $('lan77').hidden=!linux77&&x.platform!=='win32'
 const host77=$('ip77')
 const last77=host77.value
 options('ip77',[...x.addresses,'127.0.0.1'])
 if(last77&&last77!==host77.value)clear77()
 host77.lastElementChild.textContent='127.0.0.1 · same host only'
 $('ask77').hidden=linux77; $('method77').hidden=linux77
 $('make77').disabled=!!locked
 $('review77').disabled=!!locked||!$('own77').value
 $('start77').textContent=linux77?'Listen once':'Run encrypted test'
 $('start77').disabled=!!locked||!digest77
 $('stop77').disabled=!x.lab.network
 $('progress77').textContent=locked&&!x.lab.busy?'Disconnect peers, release PACT and Claudia and choose Local mode.':x.lab.phase
 $('answer77').textContent=split?.peer?summary78(split):''
 $('result76').textContent=split&&!split.peer?summary78(split):''
 state=x
 Architect.sync(x)
 Dashboard93.update(x);Jobs96.paint(x);Security97.paint(x)
 $('privacy').textContent=x.privacy
 $('refusal').textContent=x.refusal||''
 $('enable').textContent=x.privacy==='Off'?'Enable':'Stop and revoke'
 $('enable').disabled=(!x.screened&&x.privacy!=='Off')||x.active
 const local=x.rows[0].metrics
 const hold=x.phase==='Ready'&&!local.ready
 $('phase').textContent=x.pact.hold&&!x.active?'Reserved for PACT':x.active?'Processing request…':localApi?'Local model selected':hold?(local.free<4096+x.reserve?'Waiting for memory':'CPU busy'):x.phase
 $('load').value=x.rows[0].metrics.load
 $('cpu').textContent=$('load').value+'%'
 const gpu102=x.gpuBusy102,known102=Number.isInteger(gpu102)&&gpu102>=0&&gpu102<=100
 $('gpuMeter102').value=known102?gpu102:0
 $('gpuMeter102').style.visibility=known102?'visible':'hidden'
 $('gpuValue102').textContent=known102?gpu102+'%':'N/A'
 $('gpuValue102').title=known102?'System activity, including other programs':'No recent GPU counter available'
 $('ram').textContent=(x.rows[0].metrics.free/1024).toFixed(1)+' GiB free'+(desktop&&!localApi?' · '+x.threads+' CPU threads':'')
 $('profile').value=x.profile
 options('host',x.addresses);options('device',x.auto90?[...x.devices,'auto']:x.devices)
 $('adaptive90').textContent=x.auto90?(x.device==='auto'?'Auto active. '+(x.decision90||'Waiting for local DEE input.'):'Auto checks dedicated GPU memory for local DEE inputs of 384 bytes or more.'):'Auto requires a ready Windows DEE worker.'
 if(!loaded){for(const k of ['threads','reserve','device'])$(k).value=x[k];loaded=true}
 $('make').disabled=!x.addresses.length||!x.policy100.network||!x.shared||(!x.screened&&$('role').value!=='relay')
 if(!x.addresses.length)$('own').placeholder='Checking for an eligible private IPv4 interface. Windows public networks are excluded.'
 for(const b of $('modes').children){b.classList.toggle('chosen',(b.dataset.mode||b.textContent)===x.mode);b.disabled=x.active||pending||(!x.shared&&b.textContent!=='Local')}
 $('hint').textContent={Local:'Only this computer receives your message.',Cluster:'Only approved routes are eligible. No fallback to this computer.',Automatic:'Compare ready Cells by CPU load, RAM, GPU headroom, latency and history. Review the last decision in Network.'}[x.mode]
 const ports=[...(x.reserved||[]),x.splitPort].filter(Boolean)
 $('held84').hidden=!ports.length
 $('reserved84').textContent='Reserved for pending cards · TCP '+ports.join(', ')
 $('hosting').textContent=x.hosting.map(h=>(h.group?h.group.name+' / '+h.group.slot+' · ':'')+h.role+' · '+h.name+(h.role==='target'?' · '+h.remaining+' jobs left':'')).join(' ')
 $('nodes').replaceChildren()
 for(const n of x.rows){
  const item=document.createElement('div'),b=document.createElement('b'),m=n.metrics
  item.className='node';b.textContent=(n.group?n.group.name+' · '+n.group.id.slice(0,8)+' / '+n.group.slot+' · ':'')+(n.local&&localApi?$('selected').value:n.local&&!desktop?'Local server':n.model||x.model)+' · '+n.name+(n.local?' · This computer':'')
  if(n.local&&(localApi||!desktop))item.append(b,localApi?'Listed on port '+apiPort+' · checked again at send':'No local server selected')
  else item.append(b,m?(n.local&&x.pact.hold?'PACT hold':m.ready?'Ready':n.local&&x.phase==='Ready'&&local.free<4096+x.reserve?'Needs '+((4096+x.reserve)/1024)+' GiB free':'On hold')+' · '+m.device.toUpperCase()+' · '+(m.free/1024).toFixed(1)+' GiB free'+(n.local?'':' · '+n.rtt+' ms'):'Unavailable · awaiting live status')
  $('nodes').append(item)
 }
 const remote=x.mode!=='Local'
 if(remote&&x.rows.length===1)$('hint').textContent+=x.mode==='Automatic'?' Only local execution is available.':' Add a route to continue.'
 if(remote&&!x.screened)$('hint').textContent+=' Claudia is off. Remote delivery is blocked.'
 $('send').textContent=pending?'Working…':remote&&x.screened&&x.rows.length>1?'Review and send':'Send locally'
 $('send').disabled=x.pact.hold||pending||x.active||!$('selected').value||(!localApi&&!(x.mode!=='Cluster'&&x.rows[0].metrics.ready)&&!(remote&&x.screened&&x.rows.length>1))||!!(group&&!x.rows.some(n=>n.group?.id===group&&n.model===$('selected').value))
 $('forget').disabled=!x.core.role&&!x.hosting.length&&x.rows.length===1
  $('apply').disabled=!!x.pact.plan||x.active||pending
 window.paint83?.()
}
async function status(){try{draw(await api('status'))}catch{Dashboard93.offline();$('phase').textContent='Session ended';$('send').disabled=true}}
async function set(op,args,success){try{draw(await api(op,args));if(success)tip(success)}catch{tip(window.native83?'Unload the managed model first.':'Could not apply. Check settings, route permissions and worker availability.')}}
for(const b of $('modes').children)b.onclick=()=>set('mode',{mode:b.dataset.mode||b.textContent})
$('profile').onchange=()=>set('profile',{profile:$('profile').value})
$('probe').onclick=()=>set('probe',{},'Status refreshed')
$('forget').onclick=()=>set('forget',{},'All routes revoked')
$('enable').onclick=async()=>{
 const kind=state.privacy==='Off'?$('guard').value:'off'
 if(kind==='isolated'&&state.rows[0].metrics.free<20480)return tip('Claudia needs at least 20 GiB free. Leave local DEE active.')
 if(kind==='localhost'&&!confirm('Only continue if you control the Claudia service on 127.0.0.1 port 8000. This HTTP service can read the original text. Its identity is not verified.'))return
 $('enable').disabled=true
 await set('privacy',{kind})
}
$('apply').onclick=()=>set('budget',{device:$('device').value,threads:+$('threads').value,reserve:+$('reserve').value},'Local limits applied')
$('setup').ontoggle=()=>{if($('setup').open)set('interfaces',{})}
$('release84').onclick=async()=>{
 try{draw(await api('release84'));for(const id of ['own','myCore','own77'])$(id).value='';clear77();tip('Unused reservations released. Create new cards.')}catch{tip('Finish the active trial first.')}
}
$('make').onclick=async()=>{
 try{
  $('own').value=(await api('card',{cluster:$('name80').value.trim(),lane:Number($('lane80').value),host:$('host').value,role:$('role').value,limit:Number($('limit').value),notes:$('allowNotes').checked,offer:$('offer').value.trim()})).value
  await navigator.clipboard.writeText($('own').value);tip('Signed card copied · check the agreed ports before approval')
 }catch{tip('Select and copy the public card manually.')}
}
$('approve').onclick=async()=>{
 const cards=['a','b','c'].map(k=>$(k).value.trim()),role=$('role').value
 try{
  const peers=await api('preview',{cards,role})
  if(confirm((peers[1].cluster||peers[1].name)+' · slot '+(peers[1].lane||1)+' · gateway '+peers[1].team+'\n'+state.project+' · '+peers[2].model+' · '+peers[2].limit+' jobs · notes '+(peers[2].notes?'allowed':'off')+'\nApprove this '+state.profile+' route as '+role+' until '+new Date(Math.min(...peers.map(p=>p.expires))).toLocaleTimeString()+'?\n\n'+peers.map(p=>p.name+' · '+p.host+(p.port?' · TCP '+p.port:'')+'\nCell '+p.team+'\nTLS '+p.fingerprint).join('\n\n')+'\n\nRC104 admission checked. Confirm only after verifying all three fingerprints.'))
   await set('approve',{cards,role,confirm:true},'Route approved')
 }catch{tip('Check all three public cards.')}
}
$('prompt').oninput=()=>$('bytes').textContent=new TextEncoder().encode($('prompt').value).length+(window.native83?' / 32,768 bytes · '+$('active832').textContent.split(' · ')[0]:' / 2,048 bytes')
$('send').onclick=async()=>{
 if(window.native83)return window.nativeAsk83()
 const prompt=$('prompt').value,selected=$('selected').value
 if(state.mode==='Cluster'&&!state.screened)return tip('Enable Claudia before sending to a remote computer.')
 if(!prompt.trim()||new TextEncoder().encode(prompt).length>2048)return tip('Enter a message up to 2,048 bytes.')
 const localApi=state.mode==='Local'&&apiModels.includes(selected)
 if(localApi&&!confirm('Send this original prompt to '+selected+' on 127.0.0.1:'+apiPort+'? Only proceed if you trust this local server.'))return
 const group=state.mode==='Cluster'?$('group80').value:''
 const candidates=state.rows.filter(n=>!n.local&&n.model===selected&&(!group||n.group?.id===group))
 if(state.mode==='Cluster'&&!candidates.length)return tip('No matching destination. Select another cluster or model.')
 const remote=state.mode!=='Local'&&state.screened&&state.rows.length>1
 if(remote&&!confirm('Allow one delivery for '+selected+' to an eligible destination?\n'+[...(state.mode==='Automatic'?[state.rows[0]]:[]),...candidates].map(n=>n.group?n.group.name+' · '+n.group.id.slice(0,8)+' · '+n.name:n.name).join('\n')+'\nRemote delivery requires Claudia. No retry after dispatch.'))return
 pending=true;draw(state);$('answer').textContent='';$('meta').textContent='Checking resources…'
 try{
  const r=await api(localApi?'local-model':'ask',{project:state.project,prompt,selected,group,allowed:candidates.map(n=>n.id),port:apiPort,confirm:remote||localApi})
  state.answer=r.text
  $('answer').textContent=r.text
  $('meta').textContent=(r.cluster?r.cluster+' · ':'')+r.name+' · '+r.device+' · '+(r.ms/1000).toFixed(1)+' s'+(r.score===undefined?'':' · score '+r.score)+(r.decision95?' · Details in Network':'')
 }catch{$('meta').textContent='No answer. Check available resources, route permissions and Claudia for remote requests. No automatic replay.'}
 finally{pending=false;status()}
}
function theme(on){document.body.classList.toggle('dark',on);$('theme').textContent=on?'Light':'Dark'}
theme(matchMedia('(prefers-color-scheme: dark)').matches)
$('theme').onclick=()=>theme(!document.body.classList.contains('dark'))
$('exit').onclick=async()=>{if(!Architect.leave())return;try{await api('exit');clearInterval(loop);document.querySelector('main').textContent='Session closed. You can close this window.';window.close()}catch{tip('Wait for the current request to finish.')}}
$('send').disabled=true
status();const loop=setInterval(status,2500)


// Signed session cards travel through a channel selected by the operator.
function drawCode(matrix){
 const canvas=$('qr'),ctx=canvas.getContext('2d')
 canvas.width=canvas.height=(matrix.length+8)*8
 ctx.fillStyle='white'
 ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.fillStyle='black'
 matrix.forEach((row,y)=>[...row].forEach((v,x)=>{if(v==='1')ctx.fillRect((x+4)*8,(y+4)*8,8,8)}))
}
$('saveQr').onclick=()=>{
 const link=document.createElement('a')
 link.href=$('qr').toDataURL('image/png')
 link.download='Symphony-Team-'+Date.now()+'.png'
 link.click()
}
async function exchange(action,extra={}){
 if($('outgoing').hidden===false)$('outgoing').hidden=true
 const x=await api('team',{action,...extra})
 if(x.matrix)drawCode(x.matrix)
 $('mine').textContent=x.mine
 $('pairs').replaceChildren()
 for(const key of x.peers){
  const button=document.createElement('button')
  button.textContent='Revoke'
  button.onclick=async()=>{
   if(!confirm('Revoke this Cell locally? Send the signed notice to the other desktop within ten minutes. All local routes will close.\n'+key))return
   try{
    await exchange('revoke',{confirmed:key})
    $('teamMessage').textContent='Revoked locally. Send this notice for review on the other desktop within 10 minutes.'
   }catch{tip('Could not revoke. Check this session.')}
  }
  $('pairs').append(key+'\n',button,'\n')
 }
 $('outgoing').hidden=!x.out
 $('code').value=x.out||''
 $('incoming').value=''
 $('teamNote').textContent=x.peers.length+' verified locally · no inference permissions'
}
$('invitations').ontoggle=()=>{if($('invitations').open&&!$('mine').textContent)exchange('status').catch(()=>tip('Session unavailable'))}
$('newCard').onclick=()=>exchange('card').then(()=>$('teamMessage').textContent='Send this card to the inviter.').catch(()=>tip('Cannot create card'))
$('copyTeam').onclick=async()=>{try{await navigator.clipboard.writeText($('code').value);tip('Copied')}catch{$('code').select();tip('Use the copy shortcut')}}
$('resetTeam').onclick=()=>{if(confirm('Forget local Cell identities and invalidate incoming invitations? All local routes will close.'))exchange('reset').catch(()=>tip('Cannot reset'))}
$('reviewTeam').onclick=async()=>{
 const value=$('incoming').value.trim()
 try{
  const {peer,kind,end}=await api('team',{action:'review',value})
  const verb={card:'Invite this Cell',invite:'Accept this invitation',accept:'Finish pairing',revoke:'Apply signed revocation'}[kind]
  if(!confirm(verb+'?\n\nVerify this fingerprint independently first.\n'+peer+'\n\nExpires '+new Date(end).toLocaleTimeString()+' · no inference access'))return
  await exchange('confirm',{value,confirmed:peer})
  if(kind==='revoke')return tip('Revocation applied. Local routes closed.')
  $('teamMessage').textContent=kind==='card'?'Send this invitation to the card owner.':'Return this signed acceptance to the inviter to finish.'
 }catch{tip('Invalid, expired, already used or intended for another session.')}
}
$('project').onchange=()=>{const id=$('project').value;if(leaveProject())set('project',{id});else $('project').value=state.project}
function leaveProject(){
 return (!dirty&&!state.core.role&&!$('prompt').value&&$('notes').value===state.notes&&!state.hosting.length&&state.rows.length===1)||confirm('Switch projects? Unsaved notes, Core drafts and history, the prompt and all routes will be cleared.')
}
$('createProject').onclick=()=>leaveProject()&&set('project',{name:$('projectName').value.trim(),shared:$('access').value==='Shared'})
$('role').onchange=()=>{$('gateway80').hidden=$('role').value!=='relay';$('quota').hidden=$('role').value!=='target';$('own').value=''}
$('saveNote').onclick=()=>set('notes',{project:state.project,text:$('notes').value},'Saved locally in this session')
$('useNote').onclick=()=>{$('prompt').value=$('notes').value;$('prompt').oninput();$('prompt').focus()}
$('handoff').onclick=async()=>{
 const route=$('recipient').value,text=$('notes').value,project=state.project
 if(!text.trim()||text!==state.notes)return tip('Save the note first.')
 if(confirm('Send this screened note to '+$('recipient').selectedOptions[0].text+' for '+project+'?\n\n'+text)){
  try{await api('handoff',{project,route,text,confirm:true});tip('Note delivered')}
  catch{tip('Delivery unconfirmed. Check with the recipient before retrying.')}
 }
}
function clearPass(){
 $('pass').value='';$('repeat').value=''
}
function fileBusy(value){
 for(const id of ['download','restore','pass','repeat','importFile'])$(id).disabled=value
}
$('files').ontoggle=()=>{if(!$('files').open)clearPass()}
$('download').onclick=async()=>{
 const pass=$('pass').value,info=$('fileStatus')
 if(pass.trim().length<12||pass!==$('repeat').value){info.textContent='Enter the same passphrase twice, at least 12 characters.';return}
 if(!state||pending||state.active){info.textContent='Wait for the current request.';return}
 const record={name:state.project.split(' · ')[1],shared:state.shared,notes:$('notes').value,answer:state.answer,architecture:Architect.graph()}
 fileBusy(true);clearPass()
 try{
  const data=await Notebook.save(record,pass)
  const url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}))
  const link=document.createElement('a')
  link.download='LocalJoin-'+Date.now()+'.slp';link.href=url
  link.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
  info.textContent='Download requested. Check your downloads before closing.'
 }catch{info.textContent='Cannot save. Check component names and reduce the diagram or notebook size.'}
 finally{fileBusy(false)}
}
$('restore').onclick=async()=>{
 const file=$('importFile').files[0],pass=$('pass').value,info=$('fileStatus')
 if(!file||file.size>65536||pass.trim().length<12){info.textContent='Choose a project file and enter its passphrase.';return}
 if(!state||pending||state.active){info.textContent='Wait for the current request.';return}
 const project=state.project
 fileBusy(true);clearPass()
 try{
  const record=await Notebook.open(new Uint8Array(await file.arrayBuffer()),pass)
  if(!confirm('Open '+(record.shared?'shared':'private')+' project “'+record.name+'” in Local mode? Current routes close. Unsaved edits and the prompt will be cleared.'))return
  const restored=await api('restore',{project,record})
  draw(restored);$('importFile').value=''
  info.textContent='Opened '+restored.project+' · Local mode'
 }catch{info.textContent='Could not open. Check the passphrase, file and available project slots.'}
 finally{fileBusy(false)}
}
let draftBase='',dirty=false
function paintTier91(count){
 const n=Number.isSafeInteger(count)&&count>0?count:1
 const [tier,capacity]=n<=3?['Core',3]:n<=6?['Pod',6]:['Cluster',9]
 const full=n===capacity,el=$('tier')
 const text=tier+' · '+n+(n===1?' Cell':' Cells')+(full?' ✓':'')
 if(el.dataset.count===String(n))return
 el.dataset.count=String(n)
 el.dataset.tier=tier
 el.classList.toggle('full91',full)
 el.textContent=text
 el.title=text+' · '+(full?'Complete':n>capacity?'Beyond one Cluster':(capacity-n)+' more to complete')+' · Recent connections including this Cell'
 el.setAttribute('aria-label',tier+', '+n+' connected, '+capacity+' capacity'+(full?', complete':''))
}
function drawCore(x){
 const c=x.core,changed=!state||state.project!==x.project||state.core.role!==c.role
 $('core').hidden=!x.shared
 paintTier91(c.connected91)
 $('sync').textContent=c.role?c.role+' · '+c.label:c.label
 $('board').hidden=!c.role
 options('coreHost',x.addresses)
 $('makeCore').disabled=!x.addresses.length||!x.policy100.network||!x.screened
 if(changed){
  dirty=false;$('draft').value=''
  for(const id of ['myCore','ownerCard','guestCard'])$(id).value=''
 }
 const latest=c.history.at(-1)
 if(!dirty){draftBase=c.head;$('draft').value=latest?.text||''}
 const conflict=dirty&&draftBase!==c.head
 $('merge').hidden=!conflict
 $('conflict').textContent=conflict?'Another Cell published a revision. Your draft is intact. Review the latest text above and merge your changes before publishing.':''
 const sel=$('revisions')
 if(changed||state.core.head!==c.head){
  sel.replaceChildren(...c.history.map((item,i)=>new Option((i+1)+' · '+item.author+' · '+item.id.slice(0,8),item.id)).reverse())
 }
 $('published').textContent=c.history.find(i=>i.id===sel.value)?.text||''
 $('publish').disabled=conflict||c.busy||!x.screened||c.role==='viewer'||!dirty
 $('draft').readOnly=c.role==='viewer'||c.busy
 $('useRevision').disabled=!latest||c.role==='viewer'
}
$('draft').oninput=()=>{dirty=true;drawCore(state)}
$('revisions').onchange=()=>drawCore(state)
$('merge').onclick=()=>{if(confirm('Use your edited draft as the next revision of the latest text? Nothing is sent until you publish.')){draftBase=state.core.head;drawCore(state)}}
$('useRevision').onclick=()=>{
 if(dirty&&!confirm('Replace your current draft with this revision?'))return
 $('draft').value=$('published').textContent;dirty=true;draftBase=state.core.head;drawCore(state)
}
$('join').ontoggle=()=>{if($('join').open)set('interfaces',{})}
$('makeCore').onclick=async()=>{
 try{
  $('myCore').value=(await api('core-card',{host:$('coreHost').value,slot:+$('slot').value,role:$('coreRole').value})).value
  $('myCore').select()
 }catch{tip('Select an eligible private address first.')}
}
$('joinCore').onclick=async()=>{
 const codes=[$('ownerCard').value.trim(),$('guestCard').value.trim()]
 try{
  const members=await api('core-review',{codes})
  if(confirm('Approve slot '+members[0].slot+' in '+state.project+' for up to one hour? Published revisions will sync automatically.\n\n'+members.map(m=>m.role+' · '+m.name+' · '+m.host+(m.port?' · TCP '+m.port:'')+'\n'+m.team).join('\n\n')))
   await set('core-connect',{codes,confirm:true},'Workspace approved')
 }catch{tip('Check pairing, project, slots and both cards.')}
}
$('disconnect').onclick=()=>{if(confirm('Disconnect all workspace peers and clear the shared history and draft?'))set('core-close',{})}
$('publish').onclick=async()=>{
 const text=$('draft').value,project=state.project,version=draftBase
 if(!text.trim()||!confirm('Publish this screened revision to all approved workspace members, including those joining later?\n\n'+text))return
 try{
  const next=await api('core-publish',{project,version,text,confirm:true})
  if($('draft').value===text)dirty=false
  draw(next)
 }catch{tip('Publish unconfirmed. Check the latest revision and Claudia before retrying.');status()}
}
$('selected').onchange=()=>draw(state)
$('apiPort').onchange=()=>{apiModels=[];$('serverStatus').textContent='';draw(state)}
$('detect').onclick=async()=>{
 const port=Number($('apiPort').value)
 $('detect').disabled=true
 try{
  const {models}=await api('local-list',{port})
  if(port!==Number($('apiPort').value))return
  apiPort=port;apiModels=models;draw(state)
  if(models.length){$('selected').value=models.find(m=>/qwen2[.]5.*1[.]5b/i.test(m))||models[0];draw(state)}
  $('serverStatus').textContent=models.length+' models listed on this computer.'
 }catch{apiModels=[];draw(state);$('serverStatus').textContent='No local server responded. Check the port and server settings.'}
 finally{$('detect').disabled=false}
}
$('sample').onclick=()=>{
 if(!$('prompt').value||confirm('Replace the current prompt?')){
  $('prompt').value='Reply with the number only. What is 7 + 4?';$('prompt').oninput()
 }
}
function drawPact(p,limit){
 const cap=p.cap,d=p.plan?.data
 $('pPhase').textContent=p.phase
 $('pMemory').textContent=(cap.total/1024).toFixed(1)+' GiB installed · '+cap.free.toLocaleString()+' MiB available now · '+cap.reserve+' MiB protected · '+cap.threads+' threads'
 $('pReason').textContent=p.reason+(p.hold?' · new inference paused':'')+(p.local?' · pledged '+p.local.mib+' MiB and '+p.local.threads+(p.local.threads===1?' thread':' threads'):'')
 $('pOwner').hidden=!!d
 $('propose').hidden=p.slot!==0
 $('auto79').disabled=!!p.policy||!!p.local||!limit
 for(const key of ['pModel','pRequired','pLayers','pSeconds','pMib','pThreads'])$(key).disabled=!!p.policy||!!d
 if(p.policy){
  $('pPhase').textContent=d?p.phase:'Negotiating'
  $('pReason').textContent+=' · '+p.policy.target.model+' · '+(d?'lease ends ':'authorize until ')+new Date(d?.until||p.policy.expires).toLocaleTimeString()
 }
 $('pledge').disabled=!!d||!!p.policy
 $('pRelease').disabled=!d&&!p.local&&!p.policy
 $('pApprove').disabled=!d||p.vote||p.phase!=='review'
 $('pPeers').textContent=p.peers.map(x=>'Cell '+x.slot+' · '+(!x.online?'offline':!x.offer?'no pledge':x.offer.mib+' MiB · '+x.offer.threads+(x.offer.threads===1?' thread · ':' threads · ')+(x.ready?'ready':x.vote?'approved':'waiting'))).join('\n')
 $('propose').disabled=!!p.policy||!p.local||p.peers.some(x=>!x.online||!x.offer)
 $('pPlan').textContent=d?[d.model+' · '+d.required+' MiB · until '+new Date(d.until).toLocaleTimeString(),...d.parts.map(x=>(x.slot?'Cell '+x.slot:'Owner')+(p.slot===x.slot?' (you)':'')+' · groups '+x.first+'–'+x.last+' · '+x.mib+' MiB · '+x.threads+(x.threads===1?' thread':' threads')),'Plan '+p.plan.hash.slice(0,16)].join('\n'):''
}
async function pactAction(action,extra={}){
 try{draw(await api('pact',{action,project:state.project,confirm:true,...extra}))}
 catch{tip('Check capacity, lease, layer groups and all connected pledges. Refresh the plan if it changed.')}
}
$('auto79').onclick=()=>{
 const offer={mib:Number($('pMib').value),threads:Number($('pThreads').value),model:$('pModel').value,required:Number($('pRequired').value),layers:Number($('pLayers').value),seconds:Number($('pSeconds').value)}
 if(confirm('Approve one '+offer.model+' reservation in '+state.project+' within two minutes? Up to '+offer.mib+' MiB and '+offer.threads+' threads here. New work pauses for up to '+offer.seconds+' seconds. No project data is sent.'))pactAction('negotiate',offer)
}
$('pledge').onclick=()=>pactAction('pledge',{mib:Number($('pMib').value),threads:Number($('pThreads').value)})
$('propose').onclick=()=>pactAction('propose',{model:$('pModel').value,required:Number($('pRequired').value),layers:Number($('pLayers').value),seconds:Number($('pSeconds').value)})
$('pRelease').onclick=()=>pactAction('release')
$('pApprove').onclick=()=>{
 const hash=state.pact.plan?.hash
 if(hash&&confirm('Approve this exact reservation? After unanimous approval new inference will pause until release or expiry.\n\n'+$('pPlan').textContent))pactAction('approve',{hash})
}
function clear77(){
 digest77=null;$('code77').textContent='';$('start77').disabled=true;$('own77').value=''
}
$('lan77').ontoggle=()=>{if($('lan77').open)set('interfaces',{})}
$('ip77').onchange=clear77
$('peer77').oninput=()=>{digest77=null;$('start77').disabled=true;$('code77').textContent=''}
$('make77').onclick=async()=>{
 clear77()
 try{$('own77').value=(await api('card77',{host:$('ip77').value})).card;status()}
 catch{tip('Refresh interfaces and check Local mode and thread settings.')}
}
$('review77').onclick=async()=>{
 try{
  const p=await api('review77',{raw:$('peer77').value.trim()})
  $('code77').textContent=p.host+' · TCP '+p.port+' · '+p.code;testPort84=p.port;digest77=p.digest;status()
 }catch{tip('Check both cards, platforms and expiry.')}
}
$('stop77').onclick=()=>api('cancel77').catch(()=>tip('Could not stop the test.'))
$('start77').onclick=async()=>{
 if(!digest77||!confirm('Both codes match? Trust this peer for one synthetic Qwen test on TCP '+testPort84+'?'))return
 const q={execution:$('exec77').value,raw:$('peer77').value.trim(),digest:digest77,sample:Number($('question77').value),confirm:true}
 clear77();$('peer77').value=''
 try{await api('start77',q)}catch{tip('Check your cards, Local mode and resource settings.')}
 status()
}
$('run76').onclick=async()=>{
 if(!confirm('Start two temporary test Cells on this computer? Both allow calibration and up to 1 GiB each for split execution. No notebook data is used.'))return
 $('run76').disabled=true
 await set('split',{execution:$('exec76').value,sample:Number($('sample76').value),confirm:true})
}


const Jobs96=(()=>{
 let project,busy=false
 const lines=()=>$('prompts96').value.split('\n').map(s=>s.trim()).filter(Boolean)
 function config(x){
  const mode=x.mode,selected=$('selected').value,group=mode==='Cluster'?$('group80').value:''
  const routes=x.rows.filter(n=>mode!=='Local'&&!n.local&&n.model===selected&&n.eligible87&&n.group&&(!group||n.group.id===group))
  const names=routes.map(n=>n.group.name+' · '+n.group.id.slice(0,8)+' · '+n.name)
  if(mode!=='Cluster')names.unshift('Local Cell')
  return {mode,selected,group,routes,names}
 }
 function paint(x){
  if(!x)return
  if(project!==x.project){project=x.project;$('prompts96').value='';$('results96').value=''}
  if($('jobsPane81').hidden)return
  const b=x.batch96,{mode,selected,routes,names}=config(x),jobs=b?.jobs||[]
  const active=jobs.filter(j=>j.status==='Running').length
  const waiting=jobs.filter(j=>['Queued','Checking'].includes(j.status)).length
  const done=jobs.length-waiting-active
  $('summary96').textContent=b?done+' of '+jobs.length+' finished · '+active+' running · '+waiting+' waiting':'Independent jobs'
  $('scope96').textContent=((b?.mode||mode)==='Cluster'?'Remote':b?.mode||mode)+' · '+(b?.selected||selected||'Choose a model')+(b?' · '+b.limit+(b.limit===1?' Cell at a time':' Cells at a time'):'')
  $('progress96').max=jobs.length||1;$('progress96').value=done
  const prompts=lines()
  const reason=b?.active?'Batch running.':b?'Clear the finished batch before starting another.':window.native83||!selected||mode!=='Cluster'&&selected!==x.model?'Choose the DEE model in Compute and unload managed GGUF.':mode!=='Local'&&(!x.screened||!routes.length)?'Enable Claudia and approve matching routes in a shared project.':x.active||busy?'Worker busy.':prompts.length>6||prompts.some(t=>new TextEncoder().encode(t).length>2048)?'Shorten this batch.':''
  $('info96').textContent=b?(b.mode==='Local'?'Local DEE · jobs run in sequence.':'Only confirmed destinations can receive these jobs.'):mode==='Local'?'Local DEE · jobs run in sequence.':'Eligible destinations · '+names.join(' / ')
  $('hint96').textContent=reason||prompts.length+' of 6 jobs entered'
  $('start96').disabled=!!reason||!prompts.length
  if(b||mode==='Local')$('limit96').value=String(b?.limit||1)
  $('limit96').disabled=!!b||busy||mode==='Local'
  $('prompts96').readOnly=!!b||busy
  $('stop96').hidden=!waiting;$('stop96').disabled=busy
  $('clear96').disabled=!b||b.active||busy
  const list=$('list96')
  list.textContent=b?'':'No jobs yet.'
  for(const j of jobs){
   const row=document.createElement('div'),label=document.createElement('b'),detail=document.createElement('span')
   row.className='job96 '+j.status.toLowerCase()
   label.textContent='#'+j.number+' · '+j.status
   detail.textContent=[j.cell,j.device,j.started?((j.ms??(Date.now()-j.started))/1000).toFixed(1)+' s':''].filter(Boolean).join(' · ')
   row.append(label,detail);list.append(row)
  }
  const output=jobs.filter(j=>j.status==='Done').map(j=>'#'+j.number+' · '+j.cell+'\n'+j.text).join('\n\n')
  if($('results96').value!==output)$('results96').value=output
  $('copy96').disabled=!output
 }
 async function act(op,extra={}){
  if(busy)return
  busy=true;paint(state)
  try{
   await api(op,{project,id:state.batch96?.id,...extra})
   if(op==='clear96')$('prompts96').value=''
  }catch{tip('Batch refused. Check prompt privacy, route approvals and worker availability.')}
  finally{busy=false;await status()}
 }
 $('settings96').onclick=()=>$('compute81').click()
 $('prompts96').oninput=()=>paint(state)
 $('start96').onclick=()=>{
  const {mode,selected,group,routes,names}=config(state),prompts=lines()
  if(mode!=='Local'&&!confirm('Allow one delivery per job for '+prompts.length+' prompts using '+selected+'?\n'+names.join('\n')+'\nEach job may go to any listed destination. Remote jobs require Claudia.'))return
  act('batch96',{mode,selected,group,prompts,limit:mode==='Local'?1:+$('limit96').value,allowed:routes.map(n=>n.id),confirm:mode!=='Local'})
 }
 $('stop96').onclick=()=>act('cancel96')
 $('clear96').onclick=()=>act('clear96')
 $('copy96').onclick=async()=>{try{await navigator.clipboard.writeText($('results96').value);tip('Results copied.')}catch{$('results96').select();tip('Press Ctrl+C to copy.')}}
 return {paint}
})()

const Security97=(()=>{
 let last='',busy=false
 async function command(kind,id,on){
  if(busy)return
  busy=true
  try{await api('security97',{project:state.project,kind,id,on})}
  catch{tip('Change refused. Check the sender, or finish the model operation and unload first.')}
  finally{busy=false;last='';await status()}
 }
 $('av104').onchange=()=>command('scan',null,$('av104').checked)
 $('net97').onclick=()=>$('network81').click()
 $('stop97').onclick=()=>command('disconnect')

 function row(label){
  const el=document.createElement('div'),b=document.createElement('b')
  el.className='job96';b.textContent=label;el.append(b)
  return el
 }
 function paint(x){
  const a=x?.security97
  if(!a)return
  $('security81').classList.toggle('alert97',!!a.blocked||a.locked)
  $('security81').textContent=a.locked?'Locked':a.blocked?'Security !':'Security'
  if($('securityPane81').hidden)return
  const routes=x.rows.length-1+x.hosting.length
  $('summary97').textContent=a.locked?'Sharing locked':routes||x.core.slots.length?'Sharing configured':'No shared routes'
  $('detail97').textContent=routes+' inference routes · '+x.core.slots.length+' Core links · Claudia '+(x.screened?'on':'off')
  $('stop97').disabled=a.locked
  $('count97').textContent=a.senders.length+' senders'
  $('blocked97').textContent=a.blocked+' quarantined'
  $('protection98').textContent=a.sandbox==='private'?'Linux sandbox · offline':a.sandbox==='connected'?'Linux sandbox · host network':'Native desktop · host network'
  $('av104').checked=!!a.requireScan;$('av104').disabled=!!(busy||a.changing||x.gateway99?.started||window.native83)
  $('update98').textContent=a.notice||''
  $('scanner97').textContent=a.changing?'Checking ClamAV…':a.requireScan?'On for this session':'Off · SHA-256 verification stays on'
  $('scanHint97').textContent='Applies to subsequent managed model loads and imports on this Cell. Unload before changing. Shared text and external providers are outside this check.'
  const events=$('events97')
  events.textContent=a.events.length?'':'No events this session.'
  for(const entry of a.events){
   const el=row(entry.event),info=document.createElement('span')
   info.textContent=entry.name+' · '+new Date(entry.at).toLocaleTimeString()
   el.append(info);events.append(el)
  }
  const key=JSON.stringify(a.senders)
  if(last===key)return
  last=key
  const box=$('permissions97')
  box.textContent=a.senders.length?'':'No incoming sender. Approve a target route in Compute to see controls here.'
  for(const g of a.senders){
   const el=row(g.name+' · '+g.accepted+' admitted')
   if(g.blocked)el.append('Quarantined')
   else for(const kind of ['jobs','notes','block']){
    if(kind==='notes'&&!g.canNote)continue
    const btn=document.createElement('button')
    btn.className='quiet'
    btn.textContent=kind==='block'?'Quarantine':(g[kind]?'Pause ':'Allow ')+kind
    btn.onclick=()=>command(kind,g.id,!g[kind])
    el.append(btn)
   }
   box.append(el)
  }
 }
 return {paint}
})()
function draw99(x){
 const g=x.gateway99
 $('gatewayPanel99').hidden=x.platform!=='win32'
 $('dualStatus99').textContent='Managed models require a matching SHA-256.'
 $('scan102').textContent=''
 const p=x.policy100
 $('health100').textContent=!p.healthy?'Check required':!p.network?'Local only':'Checks passed'
 $('reason100').textContent=p.problem||(!p.network?'Sharing is disabled in this session.':!x.shared?'Choose a shared project to connect.':!x.screened?'Enable Claudia for inference or Core access. Only opaque relay traffic is eligible.':'Confirm the signed cards before connecting.')
 const checks=$('checks100');checks.replaceChildren()
 for(const [name,value] of [
  ['Peer policy','RC104 · No scan attestation'],
  ['Last local check',p.checked?new Date(p.checked).toLocaleTimeString():'Pending'],
  ['Sharing profile',p.mode==='private'?'Offline':p.mode==='connected'?'Linux sandbox':'Native gateway']
 ]){
  const row=document.createElement('div'),b=document.createElement('b')
  row.className='job96';b.textContent=value;row.append(name,b);checks.append(row)
 }
 $('prepare99').textContent=g.started?'Stop protected worker':'Prepare isolated worker'
 $('prepare99').disabled=!g.started&&(!p.network||!x.shared||!x.screened||x.security97.locked||x.active||!!x.hosting.length||x.rows.length>1)
 $('gatewayStatus99').textContent=g.phase+(g.ready?' · '+g.id:'')
 if(g.started){
  $('offer').value=g.id;$('allowNotes').checked=false
  $('role').value='target';$('quota').hidden=false;$('gateway80').hidden=true
 }else if($('offer').value===g.id)$('offer').value=''
 for(const key of ['role','offer','allowNotes'])$(key).disabled=g.started
}
$('prepare99').onclick=async()=>{
 const stop=state.gateway99.started
 if(stop&&!confirm('Stop the isolated worker and revoke active routes?'))return
 try{await api('gateway99',{project:state.project,confirm:true,stop});await status()}catch{tip('Check project, Claudia, memory and active workers.')}
}
