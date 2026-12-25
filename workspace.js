'use strict'
// Portable encrypted notebooks. Only the browser sees the file passphrase.
const Notebook=(()=>{
 const utf8=new TextEncoder(),magic=utf8.encode('SLP1')
 function check(ok){if(!ok)throw Error('Invalid project file')}
 function architecture(g){
  const keys=(o,list)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join()===list
  const text=(s,n)=>typeof s==='string'&&s.length<=n
  check(keys(g,'edges,nodes,version')&&g.version===1&&Array.isArray(g.nodes)&&Array.isArray(g.edges)&&g.nodes.length<=24&&g.edges.length<=48)
  const ids=new Set(),pairs=new Set()
  for(const n of g.nodes){
   check(keys(n,'decision,id,kind,name,requirement,status,x,y'))
   check(Number.isSafeInteger(n.id)&&n.id>0&&n.id<=99999&&!ids.has(n.id))
   ids.add(n.id)
   check(['Client','Service','Storage','Model','Gateway','Worker'].includes(n.kind)&&['Proposed','Accepted','Rejected'].includes(n.status))
   check(text(n.name,40)&&n.name.trim()&&text(n.requirement,360)&&text(n.decision,480))
   check(Number.isInteger(n.x)&&n.x>=0&&n.x<=1280&&Number.isInteger(n.y)&&n.y>=0&&n.y<=1200)
  }
  for(const e of g.edges){
   check(keys(e,'from,label,to')&&ids.has(e.from)&&ids.has(e.to)&&e.from!==e.to&&text(e.label,34))
   const pair=e.from+'-'+e.to
   check(!pairs.has(pair));pairs.add(pair)
  }
  check(utf8.encode(JSON.stringify(g)).length<=36000)
  return g
 }
 function validate(p){
  check(p&&['answer,name,notes,shared','answer,architecture,name,notes,shared'].includes(Object.keys(p).sort().join()))
  check(typeof p.shared==='boolean'&&typeof p.name==='string'&&/^[A-Za-z0-9][A-Za-z0-9 _.-]{0,39}$/.test(p.name)&&p.name===p.name.trim())
  for(const [text,limit] of [[p.notes,2048],[p.answer,8192]])check(typeof text==='string'&&utf8.encode(text).length<=limit)
  if(Object.hasOwn(p,'architecture'))architecture(p.architecture)
  return p
 }
 async function derive(pass,salt,usage){
  check(typeof pass==='string'&&pass.trim().length>=12&&pass.length<=256)
  const k=await crypto.subtle.importKey('raw',utf8.encode(pass),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},k,{name:'AES-GCM',length:256},false,[usage])
 }
 async function save(record,pass){
  const payload=utf8.encode(JSON.stringify(validate(record)))
  check(payload.length<=65488)
  const header=crypto.getRandomValues(new Uint8Array(32))
  header.set(magic)
  const key=await derive(pass,header.slice(4,20),'encrypt')
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv:header.slice(20),additionalData:header},key,payload)
  const result=new Uint8Array(32+data.byteLength)
  result.set(header);result.set(new Uint8Array(data),32)
  return result
 }
 async function open(bytes,pass){
  check(bytes instanceof Uint8Array&&bytes.length>=48&&bytes.length<=65536&&magic.every((x,i)=>x===bytes[i]))
  const header=bytes.slice(0,32)
  const key=await derive(pass,header.slice(4,20),'decrypt')
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:header.slice(20),additionalData:header},key,bytes.slice(32))
  return validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data)))
 }
 return {save,open,validate,architecture}
})()
if(typeof module!=='undefined')module.exports=Notebook
