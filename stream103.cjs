'use strict'
const http=require('node:http')
function stream(url,key,data,signal,emit){
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(url))throw Error('Local worker only')
 return new Promise((resolve,reject)=>{
  const body=Buffer.from(JSON.stringify({...data,stream:true,return_tokens:true}))
  const fail=e=>reject(signal.aborted?signal.reason:e)
  const req=http.request(url+'/completion',{method:'POST',agent:false,signal,headers:{authorization:'Bearer '+key,'content-type':'application/json','content-length':body.length}},res=>{
   res.on('error',fail)
   if(res.statusCode!==200){res.destroy();return fail(Error('Native request failed'))}
   let buffer='',text='',tokens=0,total=0,end=null
   function line(l){
    if(!l.startsWith('data:'))return
    const raw=l.slice(5).trim()
    if(raw==='[DONE]')return
    const q=JSON.parse(raw)
    if(q.error||end||typeof q.content!=='string')throw Error('Invalid generation event')
    text+=q.content
    tokens+=Array.isArray(q.tokens)?q.tokens.length:0
    if(q.stop)end=q
    if(text.length>131072||tokens>data.n_predict)throw Error('Output bound')
    if(q.content)emit(text,tokens)
   }
   res.setEncoding('utf8')
   res.on('data',s=>{
    try{
     total+=s.length;if(total>2097152)throw Error('Stream bound')
     buffer+=s;const lines=buffer.split('\n');buffer=lines.pop()
     for(const l of lines)line(l)
    }catch(e){fail(e);res.destroy()}
   })
   res.on('end',()=>{
    try{
     signal.throwIfAborted();if(buffer)line(buffer)
     if(!end||!Number.isInteger(end.tokens_predicted)||end.tokens_predicted>data.n_predict)throw Error('Incomplete stream')
     resolve({...end,content:text})
    }catch(e){fail(e)}
   })
  })
  req.on('error',fail);req.end(body)
 })
}
module.exports={stream}