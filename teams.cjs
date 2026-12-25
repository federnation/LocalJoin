'use strict'
const {generateKeyPairSync,sign,verify,createPublicKey,randomBytes,createHash}=require('node:crypto')
const prefix='symphony-team:71:', ttl=600000
const fingerprint=key=>createHash('sha256').update(key).digest('hex').match(/.{8}/g).join(' ')
function requireValid(value){if(!value)throw Error('Invalid Team exchange')}
function read(value){
 requireValid(typeof value==='string'&&value.length<=2048&&value.startsWith(prefix))
 const [body,sig,...rest]=value.slice(prefix.length).split('.')
 requireValid(!rest.length&&sig&&sig.length===86&&/^[\w-]+$/.test(sig))
 const data=Buffer.from(body,'base64url')
 requireValid(data.toString('base64url')===body)
 const [kind,from,to,id,end]=JSON.parse(data)
 requireValid(['card','invite','accept','revoke'].includes(kind)&&typeof from==='string'&&from.length===59)
 const key=createPublicKey({key:Buffer.from(from,'base64url'),type:'spki',format:'der'})
 requireValid(key.asymmetricKeyType==='ed25519'&&key.export({type:'spki',format:'der'}).toString('base64url')===from)
 const signature=Buffer.from(sig,'base64url')
 requireValid(signature.toString('base64url')===sig&&verify(null,Buffer.from(prefix+body),key,signature))
 requireValid(typeof id==='string'&&/^[a-f0-9]{32}$/.test(id)&&Number.isSafeInteger(end)&&end>Date.now()&&end<=Date.now()+ttl)
 return {kind,from,to,id,end}
}
function teams(){
 const pair=generateKeyPairSync('ed25519'),self=pair.publicKey.export({type:'spki',format:'der'}).toString('base64url')
 const revoked=new Set(),peers=new Set(),pending=new Map(),used=new Map()
 function issue(kind,to='',id=randomBytes(16).toString('hex'),end=Date.now()+ttl){
  const payload=prefix+Buffer.from(JSON.stringify([kind,self,to,id,end])).toString('base64url')
  return payload+'.'+sign(null,Buffer.from(payload),pair.privateKey).toString('base64url')
 }
  function forget(key){
  peers.delete(key)
  revoked.add(key)
  for(const [id,p] of pending)if(p.from===key)pending.delete(id)
 }
 const exchange=({action,value,confirmed})=>{
  for(const [id,end] of used)if(end<=Date.now())used.delete(id)
  for(const [id,p] of pending)if(p.end<=Date.now())pending.delete(id)
  const status=()=>({mine:fingerprint(self),peers:[...peers].map(fingerprint)})
  if(action==='status')return status()
  if(action==='card')return {...status(),out:issue('card')}
  if(action==='revoke'){
   const key=[...peers].find(k=>fingerprint(k)===confirmed)
   requireValid(key)
   const out=issue('revoke',key)
   forget(key)
   return {...status(),out}
  }
  const {kind,from,to,id,end}=read(value),peer=fingerprint(from)
  requireValid(!revoked.has(from))
  if(kind==='revoke'){
   requireValid(to===self&&(peers.has(from)||[...pending.values()].some(p=>p.from===from)))
   if(action==='review')return {kind,peer,end}
   requireValid(action==='confirm'&&confirmed===peer)
   forget(from)
   return status()
  }
  requireValid(from!==self&&!peers.has(from)&&!used.has(id)&&to===(kind==='card'?'':self))
  if(kind==='accept')requireValid(pending.get(id)?.from===from&&pending.get(id).end===end)
  if(action==='review')return {kind,peer,end}
  requireValid(action==='confirm'&&confirmed===peer&&used.size<256&&pending.size<64)
  used.set(id,end)
  if(kind==='card'){
   const nonce=randomBytes(16).toString('hex')
   pending.set(nonce,{from,end})
   return {...status(),out:issue('invite',from,nonce,end)}
  }
  peers.add(from)
  if(kind==='accept')pending.delete(id)
  return {...status(),out:kind==='invite'?issue('accept',from,id,end):''}
 }
 exchange.signRoute=payload=>{
  const body=Buffer.from(JSON.stringify({from:self,...payload})).toString('base64url')
  return body+'.'+sign(null,Buffer.from('route72/'+body),pair.privateKey).toString('base64url')
 }
 exchange.verifyRoute=code=>{
  requireValid(typeof code==='string'&&code.length<4600&&/^[\w-]+\.[\w-]{86}$/.test(code))
  const [body,sig]=code.split('.'),data=JSON.parse(Buffer.from(body,'base64url'))
  requireValid(data.from===self||peers.has(data.from))
  const key=createPublicKey({key:Buffer.from(data.from,'base64url'),type:'spki',format:'der'})
  requireValid(verify(null,Buffer.from('route72/'+body),key,Buffer.from(sig,'base64url')))
  return {...data,team:fingerprint(data.from),mine:data.from===self}
 }
 return exchange
}
module.exports={teams}
