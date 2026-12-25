'use strict'
const http=require('node:http')
const {randomUUID}=require('node:crypto')
function check(ok){if(!ok)throw Error('Privacy check refused')}
function valid(text,max=2048){
 check(typeof text==='string'&&text.trim()&&Buffer.byteLength(text)<=max&&!/<\||\0/u.test(text))
 // Basic additional checks only. These patterns cannot detect all secrets.
 check(!/(?:-----BEGIN [\w ]*PRIVATE KEY|Bearer\s+\S+|sk-[a-zA-Z0-9_-]{16,}|(?:password|api[_-]?key)\s*[:=]\s*\S+)/i.test(text))
 return text
}
function local(port=8000){
 check(Number.isInteger(port)&&port>0&&port<=65535)
 return (op,input_text)=>new Promise((resolve,reject)=>{
  check(op==='classify'||op==='redact')
  const request_id=randomUUID(),abort=()=>reject(Error('Claudia unavailable'))
  const req=http.request({host:'127.0.0.1',port,path:'/v1/'+op,method:'POST',agent:false,headers:{'content-type':'application/json'}},async res=>{
   try{
    check(res.statusCode===200)
    let n=0,parts=[]
    for await(const part of res){n+=part.length;check(n<=65536);parts.push(part)}
    const x=JSON.parse(Buffer.concat(parts).toString())
    check(x.request_id===request_id&&x.api_version==='v1'&&x.schema_version==='v1')
    resolve(x)
   }catch{res.destroy();abort()}
  })
  const timer=setTimeout(()=>req.destroy(Error('deadline')),30000)
  req.on('error',abort).on('close',()=>clearTimeout(timer))
  req.end(JSON.stringify({request_id,input_text,profile:'normal',api_version:'v1',schema_version:'v1'}))
 })
}
function guard(call=local()){
 const classify=async t=>{
  const x=await call('classify',t)
  check(typeof x.contains_personal_data==='boolean'&&typeof x.identifiability==='string'&&x.identifiability.trim()&&Array.isArray(x.categories))
  check(x.contains_personal_data?x.categories.length>0&&x.identifiability!=='NONE':!x.categories.length&&x.identifiability==='NONE')
  if(!x.contains_personal_data)check(!/\S@\S/u.test(t))
  return x.contains_personal_data
 }
 return async(text,max=2048)=>{
  valid(text,max)
  if(!await classify(text))return text
  const x=await call('redact',text)
  check(x.redaction_policy==='CLAUDIA-REDACT-CATEGORY-TOKEN-V1'&&Array.isArray(x.plan)&&x.plan.length>0)
  const source=Array.from(text)
  let pos=0,rebuilt='',wire=''
  for(const p of x.plan){
   check(p.action==='REDACT'&&p.locator_status==='EXACT_UNIQUE'&&p.policy_id===x.redaction_policy&&p.replacement_strategy==='CATEGORY_TOKEN')
   check(Number.isInteger(p.start)&&Number.isInteger(p.end)&&p.start>=pos&&p.end>p.start&&p.end<=source.length)
   check(p.entity_text===source.slice(p.start,p.end).join('')&&Array.isArray(p.categories)&&p.categories.length&&p.categories.every(t=>typeof t==='string'&&/^[a-zA-Z0-9_ -]{1,64}$/.test(t)))
   check(p.replacement==='['+p.categories.join('+')+']')
   const unchanged=source.slice(pos,p.start).join('')
   rebuilt+=unchanged+p.replacement
   // Render only verified EMAIL spans. The literal input is never globally rewritten.
   if(p.replacement==='[EMAIL]')check(/^[^\s@]+@[^\s@]+$/u.test(p.entity_text))
   wire+=unchanged+(p.replacement==='[EMAIL]'?'the intended recipient':p.replacement)

   pos=p.end
  }
  const suffix=source.slice(pos).join('')
  check(rebuilt+suffix===x.redacted_text)
  const clean=valid(wire+suffix,max)
  for(const part of x.plan)check(!clean.includes(part.entity_text))
  check(clean!==text&&!await classify(clean))
  return clean
 }
}
module.exports={guard,local,valid}
