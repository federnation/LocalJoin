'use strict'
;(()=>{
 // Trim tall desktop windows once. Browser tabs may refuse resizeTo.
 const initialWidth=Math.min(window.outerWidth,screen.availWidth)
 const chromeHeight=Math.max(0,window.outerHeight-window.innerHeight)
 const initialHeight=Math.min(window.outerHeight,screen.availHeight,innerWidth>=981?1000+chromeHeight:Infinity)
 if(initialWidth>0&&initialHeight>0&&(initialWidth<outerWidth||initialHeight<outerHeight))window.resizeTo(initialWidth,initialHeight)
 const right=$('right83'),[about,qual,pact,core,notes,resources]=right.querySelectorAll(':scope>section')
 const privacy=$('privacy').closest('section')
 right.append(privacy)
 const panels=[['Fit',$('advisor87')],['Project',notes,core],['Models',$('modal83')],['Resources',resources],['Privacy',privacy],['PACT',pact],['Tests',qual],['About',about]]
 for(const [name,...items] of panels){
  const btn=document.createElement('button');btn.id='tab'+name+'83';btn.textContent=name
  const wrapper=document.createElement('div')
  wrapper.append(...items);right.append(wrapper);$('tabs83').append(btn)
  btn.onclick=()=>{
   for(const e of $('tabs83').children){e.className=e===btn?'':'quiet';e.setAttribute('aria-pressed',String(e===btn))}
   for(const d of right.children)if(d!==$('tabs83'))d.hidden=d!==wrapper
   right.scrollTop=0
  }
 }
 $('tabFit83').click()
 $('tools832').onclick=$('project832').onclick=()=>{$('tabProject83').click();$('notes').focus()}
 const slider=$('slider832')
 function context(){
  const target=Number(slider.value)
  $('tokens832').textContent=target.toLocaleString('en-US')
  slider.setAttribute('aria-valuetext',target+' tokens')
  $('active832').textContent=data?.loaded?data.context.toLocaleString('en-US')+' tokens active'+(target===data.context?'':' · Reload to apply'):'Applies on Load · DEE uses its own 4,096-token setting'
  $('reload832').hidden=!data?.loaded
  $('reload832').disabled=target===data?.context||working||pending||data?.busy||data?.downloads.active
 }
 slider.oninput=()=>{context();if(data)details()}
 $('reload832').onclick=()=>run('reload',{id:data.loaded,context:Number(slider.value)})
 const box=$('modal83'),choice=$('choice83')
 let running112=false,lutBusy104=false,lastPrompt103='',data,last='',working=false,transferPending=false,previous='tabFit83',opener
 const call=(action,args={})=>api('models83',{action,project:state?.project,...args})
 const term=$('term85')
 let serial=0,searching=false
 function filter(repo){
  if(!data)return
  const old=choice.value
  const list=data.catalog.filter(m=>repo?m.repo===repo:(m.repo+' '+m.file+' '+m.format).toLowerCase().includes(term.value.trim().toLowerCase()))
  choice.replaceChildren(...list.map(m=>new Option(m.file,m.id)))
  if(list.some(m=>m.id===old))choice.value=old
  $('count85').textContent=list.length?list.length+' of '+data.catalog.length+' reviewed files'+(repo?' · '+repo:''):'No reviewed file matches. Other files are unverified and cannot be downloaded.'
  $('match85').hidden=!list.length
  details()
 }
 term.oninput=()=>{serial++;$('results85').replaceChildren();filter()}
 $('clear85').onclick=()=>{term.value='';term.oninput();term.focus()}
 $('search85').onclick=async()=>{
  if(searching||!data)return
  const target=$('results85'),query=term.value.trim(),seq=++serial
  if(!/^[a-z0-9][a-z0-9._ -]{1,63}$/i.test(query)||query.includes('..')){target.textContent='Type a public model name above (2–64 characters).';term.focus();return}
  searching=true;$('search85').disabled=true;target.textContent='Searching…'
  try{
   const r=await call('search85',{term:query})
   if(seq!==serial)return
   if(r.error){target.textContent=r.error;return}
   target.textContent=r.results.length?'Hugging Face · '+r.results.length+' repositories. Only reviewed revisions are selectable.':'No GGUF repositories found.'
   for(const hit of r.results){
    const row=document.createElement(hit.ids.length?'button':'div')
    row.textContent=hit.repo+(hit.ids.length?' · '+hit.ids.length+' reviewed':' · Unverified')
    if(hit.ids.length){row.className='quiet';row.onclick=()=>{filter(hit.repo);choice.focus()}}
    target.append(row)
   }
  }catch{if(seq===serial)target.textContent='Online search unavailable. Offline filtering still works.'}
  finally{searching=false;$('search85').disabled=false}
 }
 let pauseKey=''
 const ctx87=()=>Number(slider.value)
 function snapshot87(){
  if(!state?.live87||!data)return
  return {...state.live87,free:state.rows[0].metrics.free,reserve:state.reserve,installed:data.installed,paused:data.downloads.paused}
 }
 const mb87=v=>Math.floor(v).toLocaleString('en-US')+' MiB'
 const planner=$('plan89'), model89=$('model89')
 planner.ontoggle=()=>{if(planner.open)paint87()}
 model89.onchange=paint87
 function compare89(s,preferred,hold){
  if(!planner.open)return
  if(!model89.options.length){
   for(const m of data.catalog)model89.add(new Option(m.file,m.id))
   model89.value=data.loaded||preferred
  }
  const m=data.catalog.find(v=>v.id===model89.value)
  if(!m)return
  const {options,largest}=fit87.plan(m,s)
  const fmt=n=>n.toLocaleString('en-US')
  $('limit89').textContent=(largest?'Largest fit · '+fmt(largest)+' tokens':'No context fits')+' · '+(s.installed.includes(m.id)?'Verified':'Needs preflight')
  $('why89').textContent=options.find(r=>!r.fit)?.reason||''
  const table=$('levels89')
  for(const [i,r] of options.entries()){
   let row=table.rows[i]
   if(!row){
    row=table.insertRow()
    const b=document.createElement('button')
    b.className='quiet'
    b.textContent=fmt(r.tokens)
    b.setAttribute('aria-label','Set slider to '+fmt(r.tokens)+' tokens')
    b.onclick=()=>{
     const live=snapshot87()
     if(!live||!fit87.assess(data.catalog.find(v=>v.id===model89.value),r.tokens,live).fit)return paint87()
     slider.value=String(r.tokens)
     slider.dispatchEvent(new Event('input',{bubbles:true}))
    }
    row.insertCell().append(b);row.insertCell();row.insertCell()
   }
   const b=row.cells[0].firstChild
   b.disabled=!r.fit||hold||slider.disabled
   b.setAttribute('aria-pressed',String(ctx87()===r.tokens))
   row.cells[1].textContent=mb87(r.ram)
   row.cells[2].textContent=Number.isFinite(r.headroom)?mb87(r.headroom):'Unknown'
   row.title=r.reason
  }
  while(table.rows.length>options.length)table.deleteRow(-1)
 }
 function paint87(){
  const s=snapshot87()
  if(!s)return
  const ctx=ctx87(),rows=fit87.ranked(data.catalog,ctx,s,$('goal87').value)
  const target=rows.find(r=>r.fit),available=Math.max(0,s.free-s.reserve)
  const picked=rows.filter(r=>r.fit).slice(0,3)
  if(!picked.length)picked.push(rows.reduce((a,b)=>a.ram<b.ram?a:b))
  const locked=state.mode!=='Local'||state.core.role||state.rows.length>1||state.hosting.length||state.pact.policy||state.pact.local||state.pact.plan||state.active||state.lab.busy
  const hold=!!(working||pending||data.busy||data.downloads.active||transferPending)
  compare89(s,picked[0].m.id,hold)
  $('snapshot87').textContent=mb87(s.free)+' free · '+mb87(s.reserve)+' reserved · '+ctx.toLocaleString('en-US')+' tokens'
  $('meter87').value=Math.min(1,picked[0].ram/Math.max(1,available))
  $('meter87').title='First estimate against '+mb87(available)+' after reserve'
  const box=$('picks87')
  const ids=picked.map(r=>r.m.id).join()
  if(box.dataset.items!==ids){
   box.dataset.items=ids;box.replaceChildren()
   for(const {m} of picked){
    const row=document.createElement('div'),title=document.createElement('b'),info=document.createElement('span'),btn=document.createElement('button')
    title.textContent=m.file.replace(/\.gguf$/i,'')
    btn.className='quiet'
    btn.onclick=()=>{
     if(data.installed.includes(m.id))return run('load',{id:m.id,context:ctx87()})
     show('hf83');term.value='';term.oninput();choice.value=m.id;details();choice.focus()
    }
    row.append(title,info,btn);box.append(row)
   }
  }
  picked.forEach((r,i)=>{
   const [,info,btn]=box.children[i].children,loaded=data.loaded===r.m.id
   info.textContent=mb87(r.ram)+' est. · '+(r.reason|| (loaded?'Already loaded':r.installed?'Verified':'Needs preflight'))
   btn.textContent=loaded?'Active':r.installed?'Load':'Review'
   btn.setAttribute('aria-label',btn.textContent+' '+r.m.file)
   btn.disabled=!r.fit||hold||loaded||!!(r.installed&&(locked||data.loaded))
  })
  const note=!target?'No file fits now. ':data.loaded?'Unload to switch. ':locked?'GGUF loading needs Local mode with no routes, active jobs or PACT holds. ':''
  $('route87').textContent=note+(data.loaded?(data.device103?.label||'CPU')+' · Private on this Cell.':fit87.route(state,$('selected').value,state.mode==='Cluster'?$('group80').value:'',!!data.loaded))
  $('gpu87').textContent=s.gpu.length?s.gpu.map(g=>g.name.replace(/\s*\(\d+GB\)$/,'')+' · '+mb87(g.free/1048576)+' of '+mb87(g.total/1048576)+' dedicated free'+(g.shared==null?'':' · '+mb87(g.shared/1048576)+' shared used')).join('\n'):(s.pending?'Reading adapters…':'VRAM unavailable on this host. Shared RAM is never added to the budget.')
  for(const btn of document.querySelectorAll('#installed83 button[data-load87]')){
   const r=rows.find(v=>v.m.id===btn.dataset.load87)
   if(!r)continue
   btn.disabled=hold||!r.fit||!!locked
   btn.title=r.reason||('Estimated '+mb87(r.ram)+' at '+ctx+' tokens')
   btn.parentElement.querySelector('b').textContent=(r.reason||(data.pending101?.includes(r.m.id)?'Unchecked':'Verified'))+' · '+r.m.file
  }
  const enrolled=data.catalog.find(m=>m.id===choice.value)
  if(enrolled){
   const r=rows.find(x=>x.m.id===enrolled.id)
   const fallback=rows.filter(v=>v.fit&&v.ram<r.ram).sort((a,b)=>Number(b.m.repo===enrolled.repo)-Number(a.m.repo===enrolled.repo)||b.ram-a.ram)[0]
   $('fitNote87').textContent=r.reason||(r.installed?'Already verified in Model Manager.':'Estimated fit · '+mb87(r.headroom)+' remaining after reserve. Preflight required.')
   const alt=$('alternative87')
   alt.hidden=!fallback||r.installed
   if(fallback){
    alt.textContent='Smaller · '+fallback.m.file
    alt.disabled=hold
    alt.onclick=()=>{term.value='';term.oninput();choice.value=fallback.m.id;details()}
   }
   if(!r.fit||r.installed)$('download83').disabled=$('check83').disabled=true
  }
 }
 $('goal87').onchange=paint87

 function details(){
  const m=data.catalog.find(v=>v.id===choice.value)||data.catalog[0]
  $('evidence83').textContent=m.repo+' · Apache-2.0\n'+m.file+' · '+m.size.toLocaleString()+' bytes\nGGUF v3 · '+m.arch+' · '+m.format+' · one file · text only, no projector\nllama.cpp b13665 · CPU or Windows Vulkan · up to 8,192 tokens · '+fit87.estimate(m,ctx87())+' MiB estimated RAM · GPU fit checked at load\nRevision '+m.rev+'\nSHA-256 '+m.sha
  const d=data.downloads,ready=d.preview?.id===m.id&&d.preview.context===ctx87()&&d.preview.expires>Date.now()
  const partial=d.paused.find(x=>x.id===m.id)
  const risk104=(m.size>=2000000000?'Large file · Outside the documented Hugging Face ClamAV size limit. ':'Downloads can contain harmful data. ')+'Check the publisher and revision. SHA-256 confirms identity only. '+(state?.security97?.requireScan?'ClamAV on · no scan guarantees safety.':'ClamAV off · enable it in Security.')
  if($('risk104').textContent!==risk104)$('risk104').textContent=risk104
  $('spec83').textContent=m.repo+' · '+(m.size/1e9).toFixed(2)+' GB · '+m.format+' · local · '+fit87.estimate(m,ctx87())+' MiB RAM estimate · text only'
  $('checkStatus83').textContent=d.id===m.id&&(!d.preview||ready)?d.message:'Unverified · Check the selected file.'
  $('choice83').disabled=$('check83').disabled=transferPending||d.active
  $('download83').disabled=transferPending||d.active||(!ready&&!partial)
  $('download83').textContent=(partial?'Resume ':'Download ')+(m.size/1e9).toFixed(2)+' GB'
  paint87()
  const pk=JSON.stringify(d.paused)
  if(pk!==pauseKey){
   pauseKey=pk
   const area=$('paused85');area.replaceChildren();area.hidden=!d.paused.length
   for(const v of d.paused){
    const file=data.catalog.find(x=>x.id===v.id),b=document.createElement('button')
    b.className='quiet';b.textContent='Paused · '+file.file+' · '+(100*v.bytes/file.size).toFixed(1)+'%'
    b.onclick=()=>{term.value='';term.oninput();choice.value=v.id;details();choice.focus()}
    area.append(b)
   }
  }
  const item=d.active?d:(partial||d.paused[0])
  $('transfer83').hidden=!item
  if(item){
   const f=data.catalog.find(v=>v.id===item.id),pct=Math.min(100,100*item.bytes/f.size)
   $('summary83').textContent=f.file+' · '+(d.active?d.message:'Paused')+' · '+pct.toFixed(1)+'%'+(d.active&&d.phase==='running'&&d.speed?' · '+(d.speed/1048576).toFixed(1)+' MiB/s · ~'+Math.ceil((f.size-item.bytes)/d.speed)+' s left':'')
   $('progress83').value=pct
   $('pause83').hidden=!d.active;$('pause83').textContent=d.phase==='checking'?'Stop check':'Pause'
   $('resume83').hidden=d.active;$('resume83').disabled=transferPending
   $('resume83').onclick=()=>requestDownload('resume',item.id)
  }
 }
 choice.onchange=details
 window.paint83=()=>{
  if(!data||!state)return
  const m=data.catalog.find(x=>x.id===data.loaded)
  window.native83=m
  $('default83').hidden=!!m;$('limit83').hidden=!m
  context();details();$('prompt').oninput()
  if(m){
   $('localApi').hidden=true
   const node=$('nodes').firstElementChild
   if(node){node.querySelector('b').textContent=m.file+' · '+state.rows[0].name+' · This computer';node.lastChild.textContent='Loaded · '+(data.device103?.label||'CPU')+' · '+(state.rows[0].metrics.free/1024).toFixed(1)+' GiB free'}
   $('engineName').textContent=m.file+' · llama.cpp '+(data.device103?.label||'CPU')
   $('phase').textContent=pending?'Generating…':'Loaded locally'
   $('send').disabled=working||pending||data.busy
   $('send').textContent=pending?'Generating…':'Send locally'
   $('project').disabled=$('createProject').disabled=$('apply').disabled=true
   for(const b of $('modes').children)b.disabled=true
   $('hint').textContent='Private local session. Unload to switch project, route or engine.'
  }
 }
 function render(x){
  data=x
  const win104=$('runtime104').value==='windows',available104=win104?x.win104:x.lut104
  $('runtime104').disabled=lutBusy104
  $('lutInfo104').textContent=available104?'Private CPU job · 2,048 context · 4,096 input bytes. Each run verifies, loads and releases the model.':'Requires Windows Preview and the selected legacy CPU provider installation.'
  $('run104').disabled=!available104||!!(pending||working||x.loaded||x.busy||x.downloads.active)
  $('load112').disabled=!!(pending||working||x.loaded||x.busy||x.downloads.active)
  $('hybrid125').parentElement.hidden=!x.windows125
  $('hybrid125').disabled=!!(working||pending||x.busy)
  $('assist127').parentElement.hidden=!x.windows125
  $('assist127').disabled=!!(working||pending||x.busy)
  const threads=$('threads114')
  for(const opt of threads.options)opt.disabled=Number(opt.value)>x.cap114
  if(Number(threads.value)>x.cap114)threads.value='auto'
  threads.options[0].textContent='Auto · up to '+x.cap114
  threads.disabled=!!(working||pending||x.busy)
  $('clear114').disabled=$('memory114').disabled=!!(working||pending||x.busy)
  if(!working&&!x.resident112&&turns114){turns114=0;show114()}
  $('resident112').textContent=x.resident112?'In memory':'Unloaded'
  $('predict120').disabled=!!(working||pending||x.busy)
  $('weight119').disabled=!!(x.resident112||working||pending||x.busy)
  $('load112').hidden=!!x.resident112
  $('unload112').hidden=!x.resident112
  for(const action of ['count','generate','unload','limit'])$(action+'112').disabled=!!(pending||working||x.loaded||x.busy||x.downloads.active)
  if(running112&&x.busy)$('result112').textContent=x.message+(x.progress?' '+x.progress+'%':'')
  if(lutBusy104)$('status104').textContent=x.message
  $('device103').disabled=!!(x.loaded||x.busy||working||pending)
  if(x.platform103!=='win32'){$('device103').value='cpu';$('device103').disabled=true}
  $('continue103').hidden=!x.canContinue103||pending||lastPrompt103!==$('prompt').value
  if(pending&&x.partial103&&$('answer').textContent!==x.partial103.text)$('answer').textContent=x.partial103.text

  context();$('total832').textContent=x.installed.length+' verified model'+(x.installed.length===1?'':'s')
  if(!choice.dataset.initialized){
   choice.dataset.initialized=1
   filter()
   $('existing83').hidden=!x.found
   $('root83').textContent='Storage · '+x.root+' · Set LOCALJOIN_MODELS to change.'
  }
  $('trust102').textContent='SHA-256 required · ClamAV '+(state?.security97?.requireScan?'on':'off')
  const unchecked=x.pending101||[]
  const key=x.installed.join()+':'+x.loaded+':'+unchecked.join()
  if(key!==last){
   last=key
   const list=$('installed83');list.replaceChildren()
   if(!x.installed.length&&!unchecked.length)list.textContent=x.found?'Qwen2.5 found on disk. Choose Import models to verify it.':'Choose an existing GGUF or a reviewed download.'
   for(const m of x.catalog.filter(v=>x.installed.includes(v.id)||unchecked.includes(v.id))){
    const line=document.createElement('div'),label=document.createElement('b'),active=x.loaded===m.id
    label.textContent=(active?'Loaded':unchecked.includes(m.id)?'Unchecked':'Verified')+' · '+m.file
    line.className='row83';line.append(label)
    const button=(name,action)=>{
     const b=document.createElement('button');b.textContent=name;b.className='quiet';if(action==='load')b.dataset.load87=m.id
     b.onclick=()=>{if(action!=='remove'||confirm('Remove '+m.file+' from the library? The file will stay on disk.'))run(action,{id:m.id,confirm:true,context:Number(slider.value)})}
     line.append(b)
    }
    if(!x.loaded||active)button(active?'Unload':'Load',active?'unload':'load')
    if(!active)button('Remove','remove')
    list.append(line)
   }
  }
  $('managed83').textContent=x.message+(x.busy&&x.progress>0?' '+x.progress+'%':'')
  $('managed83').hidden=x.message.startsWith('Import a file')
  $('cancel101').hidden=$('cancel83').hidden=!x.cancellable
  for(const id of ['register83','browse83'])$(id).disabled=working||x.busy||x.downloads.active
  details();if(state)draw(state)
 }
 async function refresh(){try{render(await call('status'))}catch{}}
 async function run(a,args){
  if(working)return
  if(['load','reload','import','batch'].includes(a))args={...args,device103:$('device103').value}
  working=true

  try{
   const r=await call(a,args)
   if(r.error)tip(r.error)
   else if(a==='browse'&&r.path)$('path83').value=r.path
   else if(a==='batch')$('report832').textContent=r.results.join('\n')
  }catch{tip('Model operation unavailable. Finish active tasks first.')}
  finally{working=false;await refresh()}
 }
 function back(){
  $(previous).click()
  $(opener||'hf83').focus()
 }
 function show(id){
  const current=$('tabs83').querySelector('[aria-pressed=true]')
  if(current&&current.id!=='tabModels83')previous=current.id
  opener=id
  $('local83').hidden=id!=='open83';$('online83').hidden=id==='open83'
  $('title83').textContent=id==='open83'?'Import a model':'Downloads'
  $('tabModels83').click()
  $(id==='open83'?'path83':'term85').focus()
  refresh()
 }
 $('local83').hidden=true
 for(const id of ['open83','hf83'])$(id).onclick=()=>show(id)
 $('close83').onclick=back
 box.addEventListener('keydown',e=>{if(e.key==='Escape')back()})
 async function requestDownload(action,id){
  if(transferPending||!data)return
  if(!id)return
  if(!Array.from(choice.options).some(o=>o.value===id)){term.value='';term.oninput()}
  transferPending=true;choice.value=id;details()
  $('checkStatus83').textContent='Checking…'
  try{
   const r=await call(action,{id,context:ctx87(),nonce:data.downloads.preview?.nonce,confirm:action!=='check'})
   if(r.error&&$('tabModels83').getAttribute('aria-pressed')!=='true')tip(r.error)
  }catch{tip('Transfer interrupted. Reopen Downloads to check progress.')}
  finally{transferPending=false;await refresh()}
 }
 $('cancel101').onclick=$('cancel83').onclick=()=>call('cancel')
 $("check83").onclick=()=>requestDownload("check",choice.value)
 $("download83").onclick=()=>requestDownload(data.downloads.paused.some(v=>v.id===choice.value)?"resume":"download",choice.value)
 $("pause83").onclick=async()=>{await call("pause");await refresh()}
 $("browse83").onclick=()=>run("browse")
 $("existing83").onclick=()=>{$("path83").value=[$("path83").value.trim(),data.found].filter(Boolean).join("\n")}
 $("register83").onclick=()=>run("batch",{context:ctx87(),paths:$("path83").value.split(/\r?\n/).map(s=>s.trim().replace(/^"(.*)"$/,'$1')).filter(Boolean)})
 $('stop102').onclick=async()=>{try{await call('cancel')}catch{tip('Could not reach the local worker.')}}
  $('continue103').onclick=()=>window.nativeAsk83(true)
 function suggest(){const v=$('prompt').value;$('suggest103').textContent=v?' · try '+(/implement|website|detailed|write code/i.test(v)||v.length>1500?1024:v.length>300?512:256):'';if(v!==lastPrompt103)$('continue103').hidden=true}
 $('prompt').addEventListener('input',suggest);suggest()
 window.nativeAsk83=async(resume=false)=>{
  if(pending||working)return
  lastPrompt103=$('prompt').value;$('continue103').hidden=true;pending=true;window.paint83();$('answer').textContent=''
  const started=Date.now(),cap=Number($('max83').value)
  const update=()=>{const p=data.partial103;$('meta').textContent='Generating · '+(p&&p.ms?p.count+' tokens · '+(1000*p.count/p.ms).toFixed(2)+' t/s overall · ':'')+Math.floor((Date.now()-started)/1000)+' s · up to '+cap+' tokens · '+Math.max(5,cap*5/256)+' min maximum'}
  $('stop102').hidden=false;$('max83').disabled=true;update();const timer=setInterval(update,1000)
  try{
   const r=await call('ask',{continue103:resume===true,id:window.native83.id,text:$('prompt').value,limit:Number($('max83').value)})
   $('answer').textContent=r.text||''
   $('meta').textContent=localResult102(r)
  }catch{$('meta').textContent='No answer. Check the local worker and retry.'}
  finally{clearInterval(timer);pending=false;$('stop102').hidden=true;$('max83').disabled=false;await refresh()}
 }
 $('runtime104').onchange=()=>refresh()
 $('stop104').onclick=()=>call('cancel')
 let session114=null,turns114=0
 function show114(){
  $('history114').hidden=!turns114
  if(!turns114){$('history114').open=false;$('transcript114').replaceChildren()}
  $('turns114').textContent=session114?turns114+(turns114===1?' turn':' turns')+' · RAM only · Cleared on unload':'Fresh context · Memory off'
  $('prompt112').placeholder=session114?'Ask a question…':'Start a sentence…'
 }
 async function forget114(){
  if(working||pending)return
  working=true
  try{
   const r=await call('clear114')
   if(!r.ok)throw Error()
   turns114=0
   session114=$('memory114').checked?crypto.randomUUID():null
   $('completion112').replaceChildren()
   $('result112').textContent='Memory cleared.'
  }catch{$('memory114').checked=!!session114;$('result112').textContent='Unable to clear. Unload the worker.'}
  finally{working=false;show114();await refresh()}
 }
 $('clear114').onclick=forget114
 $('memory114').onchange=()=>{
  if(!$('memory114').checked)return forget114()
  session114=crypto.randomUUID();turns114=0;show114()
 }
 $('cancel112').onclick=()=>call('cancel').catch(()=>tip('Could not cancel.'))
 async function tria112(mode){
  if(working||pending||!state||data?.busy)return
  const prompt=$('prompt112').value
  if(['generate','count'].includes(mode)&&!prompt.trim()){$('prompt112').focus();return}
  const stream=crypto.randomUUID()
  let finished=false,fetching=false,lastText=''
  const poll=mode==='generate'?setInterval(async()=>{
   if(fetching||finished)return
   fetching=true
   try{
    const r=await call('stream113',{stream})
    if(!finished&&r.text&&r.text!==lastText){
     const answer=document.createElement('strong')
     answer.textContent=lastText=r.text
     $('completion112').replaceChildren(session114?prompt+'\n':prompt,answer)
    }
   }catch{}finally{fetching=false}
  },80):null
  running112=working=true
  $('clear114').disabled=$('memory114').disabled=$('threads114').disabled=true
  $('cancel112').hidden=mode==='unload'
  $('predict120').disabled=$('weight119').disabled=$('prompt112').disabled=true
  $('completion112').replaceChildren()
  $('result112').textContent='Checking local resources…'
  try{
   const r=mode==='unload'?await call('unload112'):await call('tria112',{mode,stream,predict:$('predict120').value==='auto'?'auto':$('predict120').value==='eager',assist:$('assist127').value==='head',matrix:['matrix','fixed'].includes($('assist127').value),adaptiveMatrix:$('assist127').value==='matrix',expert:$('assist127').value==='expert',hybrid:$('hybrid125').checked,weightCache:$('weight119').checked,session:session114,threads:$('threads114').value==='auto'?'auto':Number($('threads114').value),text:mode==='load'?'':prompt,limit:Number($('limit112').value)})
   if(r.error){$('result112').textContent=r.error;return}
   if(mode==='unload'){$('result112').textContent='Model released.';return}
   if(session114&&mode==='generate'&&r.text&&!r.unsaved&&r.turns){
    if(r.turns===1)$('transcript114').replaceChildren()
    const pair=document.createElement('p')
    pair.textContent='You · '+prompt+'\nTRIA · '+r.text
    $('transcript114').append(pair)
   }
   turns114=r.turns||0;show114()
   const info=[r.reused?'Reused model':'Loaded model',(r.ms/1000).toFixed(1)+' s']
   if(r.kernel)info.push(r.kernel.toUpperCase())
   if(r.decodeRate)info.unshift('Decode '+r.decodeRate.toFixed(2)+' tokens/s')
   if(r.promptRate)info.unshift('Prompt '+r.promptRate.toFixed(2)+' tokens/s')
   if(r.batches?.length)info.push('Peak batch '+Math.max(...r.batches))
   if(r.cacheMiB!=null)info.push(r.cacheMiB?'Expert cache '+r.cacheMiB+' MiB':'Expert cache off')
   if(r.prediction)info.push(r.prediction.proposed?'Predictions '+r.prediction.accepted+'/'+r.prediction.proposed+' accepted':'No predictions')
   if(r.firstMs)info.push('First token '+(r.firstMs/1000).toFixed(1)+' s')
   if(r.unsaved)info.push('Turn too large to retain')
   if(r.output?.length)info.push(r.cores?'Preferred pool · '+r.cores+' P-cores':r.released?'System placement · load relief':'System placement')
   if(r.matrices){
    const m=r.matrices
    if(m.prefillVectors)info.push('Prefill projections · '+m.prefillVectors+' vectors')
    if(m.pairs)info.push('Fused pairs · '+m.pairs)
    if(m.overlaps)info.push('Overlap · '+m.overlaps+' tiles · '+(m.waitUs/1000).toFixed(1)+' ms residual wait')
    if(m.trials)info.push('Auto matrices · '+m.trials+' trials · '+m.switches+' preference changes')
    if(m.retainedPlans)info.push('Reused timing plans · '+m.retainedPlans)
    if(m.decodeCPU||m.decodeGPU)info.push('Decode projections · CPU '+m.decodeCPU+' · GPU '+m.decodeGPU)
    if(m.cache)info.push('Matrix cache · '+(m.cache===2?'reused':'uploaded')+' · 286 MiB')
    if(m.passes)info.push('GPU projections · '+m.passes+' · '+m.checked+' CPU values checked')
    if(m.fallback)info.push('Matrix CPU fallback · '+['','VRAM or setup','device or nonfinite result','CPU mismatch'][m.fallback])
   }
   if(r.experts){
    if(r.experts.cpuAttention||r.experts.attention)info.push('Adaptive attention · CPU '+r.experts.cpuAttention+' layer positions · '+r.experts.trials+' GPU trials · '+r.experts.holds+' batches kept on CPU during cooldown')
    if(r.experts.residentTiles)info.push('Resident softmax · '+r.experts.residentTiles+' tiles · '+(r.experts.savedBytes/1048576).toFixed(1)+' MiB score transfers avoided')
    if(r.experts.attention)info.push('GPU attention · '+r.experts.attention+' layer positions · '+r.experts.samples+' CPU checks')
    if(r.experts.attFallback)info.push('Attention CPU fallback · '+['','VRAM or setup','device or nonfinite result','CPU mismatch'][r.experts.attFallback])

    if(r.experts.cache && [r.experts.reusedExperts,r.experts.predictionHits,r.experts.forecasts].every(Number.isInteger))info.push('Expert reuse · '+r.experts.reusedExperts+' slots · '+r.experts.predictionHits+'/'+r.experts.forecasts+' next-batch hits')
    if(r.experts.prefetch)info.push('Expert prefetch · '+r.experts.prefetch.applied+'/'+r.experts.prefetch.scheduled+' used')
    if(r.experts.routed)info.push('Expert balance · '+r.experts.dual+' dual batches · '+r.experts.holds139+' reduced budgets · '+r.experts.evictions+' replacements')
    if(r.experts.prefetch)info.push('Expert prefetch · '+r.experts.prefetch.applied+'/'+r.experts.prefetch.scheduled+' used')
    if(r.experts.routed)info.push('Routed experts · '+r.experts.routed+' vectors · '+r.experts.routedChecks+' CPU checks · '+r.experts.routedLoads+' loads')
    if(r.experts.tiles)info.push('GPU prompt · '+r.experts.tiles+' layer batches · '+r.experts.prompt+' shared passes')
    if(r.experts.cache)info.push('GPU cache 137 MiB · '+(r.experts.cache===2?'reused':'uploaded')+' · 137 MiB routed capacity')
    if(r.experts.transfers)info.push('Transfer wait '+(r.experts.waitUs/r.experts.transfers/1000).toFixed(3)+' ms/transfer')
    const why=['','unsupported platform','device, VRAM or driver unavailable','OpenCL failure','CPU comparison differed']
    info.push('Radeon · '+r.experts.executed+' shared expert passes · '+r.experts.checked+' CPU checks'+(r.experts.fallback?' · CPU fallback · '+why[r.experts.fallback]:''))
   }else if(r.gpu){
    const why=['','unsupported platform','device, VRAM or driver unavailable','low VRAM','OpenCL failure','score mismatch','CPU faster']
    info.push('Radeon · '+r.gpu.verified+' of '+r.gpu.attempts+' projections checked'+(r.gpu.fallback?' · CPU fallback · '+why[r.gpu.fallback]:''))
   }else if(r.output?.length)info.push('CPU scoring')
   if(r.changes)info.push('Started at '+r.initialThreads+' · '+r.changes+' CPU adjustments')
   if(r.threads)info.push((r.auto?'Auto · ':'')+r.threads+(r.threads===1?' CPU thread':' CPU threads'))
   if(mode==='generate'&&session114)info.push(r.cached?r.cached+' tokens reused':'Fresh cache')
   if(r.input)info.push((4096-r.input.length-(r.output?.length||0))+' positions left')
   if(r.input)info.unshift(r.input.length+' in')
   if(mode==='generate'){
    info.splice(1,0,r.output.length+' out',({limit:'Output limit',eos:'End of text',control:'Control token'})[r.reason])
    const answer=document.createElement('strong')
    answer.textContent=r.text
    $('completion112').replaceChildren(session114?prompt+'\n':prompt,answer)
   }
   $('result112').textContent=info.join(' · ')
  }catch{$('result112').textContent='Request refused. Check project and worker status.'}
  finally{finished=true;clearInterval(poll);running112=working=false;$('prompt112').disabled=false;$('cancel112').hidden=true;await refresh()}
 }
 for(const action of ['load','unload','count','generate'])$(action+'112').onclick=()=>tria112(action)
 $('run104').onclick=async()=>{
  if(working||pending||!state||data?.busy)return
  lutBusy104=working=true;$('reply104').textContent='';$('status104').textContent='Checking…';$('run104').disabled=true;$('stop104').hidden=false;
  const limit=Number($('limit104').value)
  try{const r=await call('lut104',{backend:$('runtime104').value,text:$('prompt104').value,limit,threads:Number($('threads104').value)})
   $('reply104').textContent=r.text||''
   $('status104').textContent=r.error||[r.backend,r.threads+' threads',r.input+' in',r.output+' generated',r.decode?r.decode+' t/s decode':'',r.rss?r.rss+' MiB RSS':'',(r.verifyMs/1000).toFixed(1)+' s checks',(r.ms/1000).toFixed(1)+' s worker',r.output===limit?'Token cap reached':''].filter(Boolean).join(' · ')
  }catch{$('status104').textContent='No local result. Check the worker.'}
  finally{lutBusy104=working=false;$('stop104').hidden=true;await refresh()}
 }
 run('restore')
 setInterval(()=>{if($('computePane81')?.hidden===false&&(working||transferPending||data?.busy||data?.resident112||data?.loaded||data?.downloads.active))refresh()},900)
})()




;(()=>{
 const tips={
 tokens:['Output tokens','This caps the reply. Try 256 for a short section. Local generation allows 5 minutes for 64 or 256 tokens, 10 for 512 and 20 for 1,024. Choose Stop to cancel.','The prompt, formatting and reply share the context window. Changes apply to the next request. Each request starts fresh, so include needed facts again.'],
 compute81:['Compute','Choose a model, set the context length, then load it. The model stays on this Cell in Local mode.','Use the question marks beside each heading for guidance. Select a side tab and open Help for its controls.'],
 network81:['Network','Check which Cells are connected and review their available resources before sharing a workload.','Open Cells & routes in Compute to invite a Cell. Check fingerprints through a separate trusted channel.'],
 jobs81:['Jobs','Enter one independent request per line. Check the destination and resource limits before starting a batch.','Stopping a batch cannot recall text that has already reached a Cell.'],
 design81:['Architect','Describe the project and add components. Connect dependencies to show how data moves through your design.','Review proposed changes before exporting. Keep private details out of shared briefs.'],
 security81:['Security','Review permissions and signed identities. No antivirus scan is required.','Disconnect all Cells blocks sharing until restart. A signed card cannot guarantee peer safety.'],
 routes:['Cells & routes','Local keeps the request on this computer. Remote targets an approved route. Automatic can choose an eligible Cell.','To share, choose a shared project and check Claudia and Cell admission in Security.'],
 cache:['Model integrity','LocalJoin checks the complete model against its expected SHA-256. ClamAV is optional under Security.','Review the publisher, source and license before downloading. Only use models and computers you trust.'],
 ask:['Choose an engine','Imported GGUF models use the local runtime. Unload the active model to switch to DEE or a trusted local server.','Use Copy answer for the reply alone. Local servers receive the prompt and can keep logs. Check the address before sending.'],
 Fit:['Model fit','Choose a model in Compute. Compare memory estimates with free RAM after your reserve. Reduce context to use less memory.','The slider applies to managed GGUF models. Use Reload to apply changes to a loaded model.'],
 Project:['Project files','Keep work private or choose a shared project to invite Cells. Save an encrypted project file before closing.','Keep the passphrase separately. Switching projects closes existing routes.'],
 Models:['Import or download','Choose one or more catalogue GGUF files. Import leaves the originals in place. For downloads, check compatibility and confirm the exact revision.','Pause and resume from this panel. Load always checks the digest. Remove only forgets the library entry.'],
 Resources:['Resources','The GPU meter shows system activity across apps. Windows reports the busiest engine. N/A means no recent counter is available.','Device controls apply to DEE. Choose GGUF acceleration before loading. Auto tries Windows Vulkan with a 1 GiB target reserve and falls back to CPU. Unload to change device.'],
 Privacy:['Privacy','Check the text screening service before opening a shared route. Review all recipients before sending.','Keep secrets out of shared prompts even when screening is active.'],
 PACT:['PACT','Pledge only the capacity you can spare. Review the proposed workload and lease before agreeing.','A pledge reserves capacity for planning. It does not merge physical memory across machines.'],
 Tests:['Tests','Run qualification while the Cell is idle. Check prerequisites before starting a paired test.','Local demonstrations do not establish physical network performance.'],
 About:['About','Review the preview version, runtime and component licenses.','Model weights and application code have separate terms.']
 }
 const pop=$('guide102')
 for(const b of document.querySelectorAll('[popovertarget="guide102"]:not([popovertargetaction])')){
  b.addEventListener('click',()=>{
   const page=document.querySelector('#switch81 [aria-pressed=true]')?.id||'compute81'
   const tab=document.querySelector('#tabs83 [aria-pressed=true]')?.textContent
   const k=b.dataset.guide||(page==='compute81'&&tab?tab:page)
   const t=tips[k]||tips.compute81
   ;['topic102','answer102','hint102'].forEach((id,i)=>$(id).textContent=t[i])
   const r=b.getBoundingClientRect()
   pop.style.setProperty('--help-top',Math.max(8,Math.min(innerHeight*.28,r.bottom+9))+'px')
   pop.style.setProperty('--help-right',Math.max(12,Math.min(innerWidth-367,innerWidth-r.right))+'px')
  })
 }
 $('slider832').title='More context keeps more tokens in memory. Reload to apply changes.'
})()
function localResult102(r){
 if(r.error)return 'No answer · '+r.error
 const sec=r.ms/1000,minutes=Math.floor(sec/60)
 const duration=minutes?minutes+"m "+Math.floor(sec%60)+"s":sec.toFixed(1)+"s"
 const rate=sec>0?" · "+(r.output/sec).toFixed(2)+" out/s overall":""
 const advice=r.limited?(sec>=225?" · Output limit reached. Ask for a shorter section to finish sooner.":" · Output limit reached."):""
 return (r.device||"CPU")+(r.first?" · first "+(r.first/1000).toFixed(1)+" s":"")+(r.decode?" · "+r.decode.toFixed(2)+" t/s decode":"")+(r.incomplete?" · Open code block":"")+" · "+r.input+" in · "+r.output+" out · "+duration+rate+advice+(r.repeated?" · Reply repeats the prompt. Ask for one specific deliverable.":"")
}
;(()=>{
 const answer=$('answer'),bar=$('answerBar102')
 new MutationObserver(()=>{
  const first=bar.hidden;bar.hidden=!answer.textContent;if(!first&&pending)return
  if(bar.hidden)return
  answer.scrollTop=0
  requestAnimationFrame(()=>{if(!bar.hidden&&answer.getClientRects().length)answer.scrollIntoView({block:'nearest',inline:'nearest'})})
 }).observe(answer,{childList:true,characterData:true,subtree:true})
 $('copy102').onclick=async()=>{
  if(!answer.textContent)return
  try{await navigator.clipboard.writeText(answer.textContent);tip('Answer copied')}
  catch{answer.focus();const range=document.createRange();range.selectNodeContents(answer);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);tip('Answer selected. Use the copy shortcut.')} 
 }
})()

// Short control help. Delegate so that late-created model and route buttons work too.
;(()=>{
 const hints={
 compute81:'Choose a model, manage Cells or send a prompt.',network81:'Inspect connected Cells, routes and recent resource reports.',jobs81:'Queue independent requests and review their results.',design81:'Draw a project and review proposed architecture changes.',security81:'Review protection settings and prerequisites for sharing.',
 help102:'Open the guide for the current workspace.',exit:'Close LocalJoin and end this session. Save your work first.',stop97:'Disconnect all peers and stop sharing.',prepare99:'Prepare an isolated worker for incoming jobs.',net97:'Review network and Cell access.',settings96:'Return to Compute to choose a model and routes.',start96:'Submit the queued prompts with the current routing rules.',stop96:'Cancel queued requests that have not started.',copy96:'Copy the batch results to your clipboard.',clear96:'Clear the current batch and results.',refresh93:'Update the list of connected Cells and their status.',join93:'Open Compute to invite or join a Cell.',
 undo81:'Reverse the last design edit.',redo81:'Reapply the last undone design edit.',save81:'Keep the design in this session. Use an encrypted file for later.',file81:'Open the encrypted project file tools.',generate82:'Draft an architecture from your brief for review.',apply82:'Apply the proposed changes to your design.',preview82:'Inspect the specification before exporting.',export82:'Save the generated OpenSpec files as a ZIP.',add81:'Add a component to the diagram.',layout81:'Reposition components automatically.',example81:'Load a sample architecture into the editor.',link81:'Connect the selected components.',delete81:'Remove the selected component and its links.',
 probe:'Check which local resources and routes are available.',project832:'Open notes and encrypted project files.',createProject:'Switch to this project. Current routes will close.',drop80:'End connections to the selected cluster.',release84:'Free ports reserved for unused invitations.',newCard:'Prepare a signed invitation for this Cell.',reviewTeam:'Check the invitation and compare the code with the sender.',copyTeam:'Copy the invitation code for a trusted recipient.',saveQr:'Save an image of the invitation for another Cell to scan.',resetTeam:'Replace this Cell identity. Existing trust may need to be established again.',make:'Copy a signed invitation to the clipboard.',approve:'Inspect the route and permissions before accepting.',forget:'End all approved routes for this session.',
 clear114:'Forget the conversation and release cached state. Keep the model loaded.',count112:'Count the prompt and remembered turns without generating a reply.',generate112:'Generate locally. With memory on, matching earlier tokens are reused.',load112:'Verify the model and keep it in RAM for later requests.',unload112:'Release the model, conversation and cache from memory.',cancel112:'Stop TRIA and release its model and conversation.',run104:'Run one private request with the separate CPU provider.',stop104:'Interrupt this CPU request.',
 open83:'Verify local GGUF files and register them in place.',hf83:'Browse Hugging Face files and check compatibility before downloading.',reload832:'Reload the current model with the selected context size.',cancel101:'Stop the current model operation.',pause83:'Pause the transfer and keep the partial file.',resume83:'Continue the partial download after checking it.',close83:'Return to the previous panel.',browse83:'Select one or more local GGUF files.',existing83:'Select the existing local Qwen2.5 file.',register83:'Check the selected files before adding them to the library.',cancel83:'Leave this step without registering files.',clear85:'Show all available files.',alternative87:'Review the suggested alternative model.',check83:'Check model format, size and resources before downloading.',download83:'Download the selected model and verify its contents.',search85:'Send your search terms to Hugging Face.',
 detect:'List models offered by the chosen local server.',sample:'Fill in an example prompt without sending it.',stop102:'Interrupt the current generation.',continue103:'Continue a response that reached the output limit.',copy102:'Copy just the generated answer.',tools832:'Open the project tools panel.',run76:'Check whether this Cell can participate in the Core test.',make77:'Create a temporary pairing invitation that expires in five minutes.',review77:'Verify the displayed pairing codes on both machines.',start77:'Start the paired execution test.',stop77:'End the paired test.',pledge:'Offer the selected CPU and memory budget for a proposed job.',propose:'Prepare a resource plan for participants to review.',auto79:'Run one negotiation using the current pledges.',pApprove:'Allow the agreed workload switch.',pRelease:'Withdraw the pledge or release reserved resources.',makeCore:'Create an invitation to the shared workspace.',joinCore:'Inspect the workspace invitation before joining.',useRevision:'Replace the draft with the selected revision.',merge:'Keep your draft while using the latest revision as its base.',publish:'Review the draft before sharing it with the workspace.',disconnect:'Disconnect from the shared workspace.',saveNote:'Keep the note in this session only.',useNote:'Put the note in the prompt box for review.',handoff:'Review the note before sharing.',download:'Save an encrypted copy of the project.',restore:'Open a previously encrypted project file.',apply:'Apply the chosen device, CPU and reserved memory settings.',
 tabFit83:'Compare model sizes with available memory.',tabProject83:'Review project notes and encrypted files.',tabModels83:'Manage imports and downloads.',tabResources83:'Choose a device, CPU budget and memory reserve.',tabPrivacy83:'Review the privacy settings for shared routes.',tabPACT83:'Plan and approve shared compute capacity.',tabTests83:'Open qualification and pairing tests.',tabAbout83:'View the release, runtimes and license terms.'
 }
 const labels={Local:'Run only on this computer.',Remote:'Use an approved remote route.',Automatic:'Let LocalJoin choose an eligible route.',Load:'Load this verified model into memory.',Unload:'Release this model from memory.',Remove:'Remove the library entry. The file stays on disk.',Review:'Check compatibility and requirements before proceeding.',Revoke:'Withdraw permission for this route.',Quarantine:'Block this Cell from further sharing.',Close:'Dismiss the guide.',Active:'This model is already loaded.'}
 const tip=document.createElement('div')
 tip.id='hint115';tip.setAttribute('role','tooltip');tip.hidden=true;document.body.append(tip)
 let current,timer,oldTitle,described
 function hide(){
  clearTimeout(timer)
  if(current){
   if(oldTitle&&!current.title)current.title=oldTitle
   if(described)current.setAttribute('aria-describedby',described)
   else current.removeAttribute('aria-describedby')
  }
  current=null;tip.hidden=true
 }
 function explain(b){
  const name=b.textContent.trim()
  const msg=hints[b.id]||labels[name]||(
   b.id==='theme'?'Switch to the '+name.toLowerCase()+' theme.':
   b.id==='send'?'Submit your message using the selected model and route.':
   b.id==='enable'?(name==='Enable'?'Activate the selected privacy guard.':'Stop the guard and revoke access.'):
   name.startsWith('Paused')?'Review this paused download.':
   name.startsWith('×')?'Remove this connection from the design.':
   /^(Allow|Pause) /.test(name)?'Change this Cell’s permission for the selected activity.':
   /^\d[\d,]*$/.test(name)?'Set this context size. Load or reload to apply it.':
   b.closest('#issues')?'Select this component to review the issue.':oldTitle||b.getAttribute('aria-label')||name)
  if(!b.disabled&&b.getAttribute('aria-disabled')!=='true')return msg
  const reason=oldTitle||(b.dataset.load87?b.closest('[title]')?.title:'')||
   (['Remote','Automatic'].includes(name)?'Connect and approve a route first.':
   b.id==='forget'?'No routes can be revoked right now.':
   b.id==='reload832'?'Load a model and choose a different context size first.':
   b.closest('#tria106')?'Wait for the active job to finish or unload the other model.':'Unavailable in the current state.')
  return msg===reason?reason:msg+' '+reason
 }
 function show(b,delay){
  if(current===b)return
  hide()
  if(!b)return
  current=b;oldTitle=b.title;described=b.getAttribute('aria-describedby')
  if(oldTitle)b.removeAttribute('title')
  tip.textContent=explain(b)
  b.setAttribute('aria-describedby',((described||'')+' hint115').trim())
  timer=setTimeout(()=>{
   if(!b.isConnected||!b.getClientRects().length)return hide()
   const r=b.getBoundingClientRect()
   tip.hidden=false
   const x=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,r.left+(r.width-tip.offsetWidth)/2))
   const y=r.bottom+tip.offsetHeight+12<=innerHeight?r.bottom+6:Math.max(6,r.top-tip.offsetHeight-6)
   tip.style.left=x+'px';tip.style.top=y+'px'
  },delay)
 }
 document.addEventListener('pointerover',e=>{
  if(e.pointerType==='touch'||e.target===tip)return
  const hover=e.target.closest('button')
  if(hover)show(hover,330)
 },true)
 document.addEventListener('pointerout',e=>{
  if(current&&(!e.relatedTarget||(!current.contains(e.relatedTarget)&&e.relatedTarget!==tip)))hide()
 },true)
 document.addEventListener('focusin',e=>show(e.target.closest('button'),90),true)
 document.addEventListener('focusout',hide,true)
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!tip.hidden)e.stopPropagation();hide()}},true)
 for(const event of ['pointerdown','click','scroll','resize','blur'])window.addEventListener(event,hide,event!=='blur')
})()
