'use strict'
// Explicit local deadline even when a long completion produces no headers until it ends.
const http=require('node:http')
async function completion(url,key,data,signal){
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(url))throw Error('Local worker only')
 const payload=Buffer.from(JSON.stringify(data))
 return new Promise((resolve,reject)=>{
  const fail=e=>reject(signal.aborted?signal.reason:e)
  const req=http.request(url+'/completion',{method:'POST',agent:false,signal,headers:{
   authorization:'Bearer '+key,'content-type':'application/json','content-length':payload.length
  }},res=>{
   res.on('error',fail)
   if(res.statusCode!==200){res.destroy();return fail(Error('Native request failed'))}
   const chunks=[];let size=0
   res.on('data',b=>{
    size+=b.length
    if(size>2097152){res.destroy();return fail(Error('Oversized model response'))}
    chunks.push(b)
   })
   res.on('end',()=>{try{signal.throwIfAborted();resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))}catch(e){fail(e)}})
  })
  req.on('error',fail);req.end(payload)
 })
}
module.exports={completion}