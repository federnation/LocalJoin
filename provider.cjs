'use strict'
// Explicit host opt-in only. No configured proxy, credentials, DNS, redirects or model downloads.
const http=require('node:http')
const {valid}=require('./privacy.cjs')
const {model}=require('./engine.cjs')
function check(ok){if(!ok)throw Error('Local model unavailable')}
function modelId(id){
 check(typeof id==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,95}$/.test(id)&&id!==model)
 return id
}
function request(path,body,port=1234){
 check(port===1234||port===11434)
 return new Promise((resolve,reject)=>{
  const fail=()=>reject(Error('Local model unavailable'))
  const req=http.request({host:'127.0.0.1',port,path:'/v1/'+path,method:body?'POST':'GET',agent:false,headers:{'Content-Type':'application/json'}},res=>{
   if(res.statusCode!==200){res.destroy();return fail()}
   let n=0,all=[]
   res.on('error',fail).on('data',b=>{if((n+=b.length)>262144){res.destroy();fail()}else all.push(b)})
   res.on('end',()=>{try{resolve(JSON.parse(Buffer.concat(all).toString()))}catch{fail()}})
  })
  const timer=setTimeout(()=>req.destroy(Error('timeout')),body?90000:3000)
  req.on('close',()=>clearTimeout(timer)).on('error',fail)
  req.end(body?JSON.stringify(body):undefined)
 })
}
async function available(id,port=1234){
 modelId(id)
 const x=await request('models',null,port)
 check(Array.isArray(x.data)&&x.data.some(m=>m.id===id))
}
async function ask(id,text,port=1234){
 modelId(id)
 const data=await request('chat/completions',{model:id,stream:false,max_tokens:512,messages:[{role:'user',content:valid(text)}]},port)
 check(data.model===id&&data.choices?.length===1)
 return valid(data.choices[0].message?.content,8192)
}
async function list(port){
 const x=await request('models',null,port)
 check(Array.isArray(x.data))
 return [...new Set(x.data.map(m=>m.id).filter(id=>{try{return !!modelId(id)}catch{return false}}))].slice(0,64)
}
module.exports={available,ask,modelId,list}
