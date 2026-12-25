'use strict'
const {valid}=require('./privacy.cjs')
const {architecture}=require('./workspace.js')
const kinds=['Client','Service','Storage','Gateway','Worker','Model']
function prompt(text){
 valid(text,900)
 if(text.length>340)throw Error('Shorten requirement')
 return 'Design a small software architecture. Return ONLY one line with 2 to 5 components in call order. Format Type:Name > Type:Name > Type:Name. Allowed types Client, Service, Storage, Gateway, Worker, Model. Names under 30 characters. No explanation. Requirement: '+text
}
function parse(raw,text){
 prompt(text)
 const rows=raw.replace(/[`*]/g,'').trim().split(/\s*(?:->|>|→)\s*/)
 if(rows.length<2||rows.length>5)throw Error('Invalid proposal')
 const nodes=rows.map((r,i)=>{
  const m=/^([A-Za-z]+)\s*:\s*([^<>:\r\n]{1,40})$/.exec(r)
  const kind=m&&kinds.find(k=>k.toLowerCase()===m[1].toLowerCase())
  if(!kind)throw Error('Unknown component')
  return {id:i+1,name:m[2].trim(),kind,x:20+(i<3?i:5-i)*232,y:i<3?24:170,requirement:text,decision:'',status:'Proposed'}
 })
 if(new Set(nodes.map(n=>n.name.toLowerCase())).size!==nodes.length)throw Error('Duplicate component')
 return architecture({version:1,nodes,edges:nodes.slice(1).map((_,i)=>({from:i+1,to:i+2,label:''}))})
}
async function propose(r,projects,q){
 const p=projects.current
 if(q.project!==p.id||q.confirm!==true||r.mode!=='Local'||r.active||r.hold||r.engine.busy||r.configuring)throw Error('Busy')
 const request=prompt(q.text)
 r.active=true
 try{
  let raw
  if(q.provider==='dee')raw=await r.engine.ask(request)
  else{
   if(q.provider!=='loopback'||![1234,11434].includes(q.port))throw Error('Unknown provider')
   const client=require('./provider.cjs')
   await client.available(q.model,q.port)
   if(r.hold||projects.current!==p)throw Error('Session changed')
   raw=await client.ask(q.model,request,q.port)
  }
  if(projects.current!==p||r.mode!=='Local'||r.hold)throw Error('Session changed')
  return {graph:parse(raw,q.text)}
 }finally{r.active=false}
}
module.exports={prompt,parse,propose}
