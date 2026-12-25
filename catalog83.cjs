'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto')
const MiB=1048576
const catalog=[
 {id:'q25',repo:'Qwen/Qwen2.5-0.5B-Instruct-GGUF',rev:'9217f5db79a29953eb74d5343926648285ec7e67',file:'qwen2.5-0.5b-instruct-q4_k_m.gguf',size:491400032,sha:'74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db',prefix:'6af65a09645329e32461476e9a311b48f8ce38e101c07995b1ca378d6808fa9a',arch:'qwen2',tensors:291,keys:26,ctx:32768,quant:630,ram:2048},
 {id:'q35',repo:'unsloth/Qwen3.5-9B-GGUF',rev:'3885219b6810b007914f3a7950a8d1b469d598a5',file:'Qwen3.5-9B-Q4_K_M.gguf',size:5680522464,sha:'03b74727a860a56338e042c4420bb3f04b2fec5734175f4cb9fa853daf52b7e8',prefix:'80575271e8fe80b0f8c15004b6ab23fe65d249ca114642e4d653cd01be71a038',arch:'qwen35',tensors:427,keys:46,ctx:262144,quant:10942810,ram:10240}
]
catalog.push(...require('./reviewed85.json'))
for(const m of catalog)m.format=({7:'Q8_0',15:'Q4_K_M',17:'Q5_K_M'})[m.ftype??15]
function check(ok,msg){if(!ok)throw Error(msg)}
function header(m,b,q){
 check(b.length===65536&&b.toString('ascii',0,4)==='GGUF'&&b.readUInt32LE(4)===3,'Unsupported GGUF format or version')
 check(b.readBigUInt64LE(8)===BigInt(m.tensors)&&b.readBigUInt64LE(16)===BigInt(m.keys),'Unexpected GGUF counts')
 check(b.indexOf('general.architecture')===32&&b.readBigUInt64LE(56)===BigInt(m.arch.length)&&b.toString('ascii',64,64+m.arch.length)===m.arch,'Unsupported architecture')
 const k=m.arch+'.context_length',i=b.indexOf(k)
 check(i>0&&b.readUInt32LE(i+k.length+4)===m.ctx&&m.ctx>=8192,'Context mismatch')
 check(q.length===25&&q.toString('ascii',0,17)==='general.file_type'&&q.readUInt32LE(17)===4&&q.readUInt32LE(21)===(m.ftype??15),'Unsupported quantization')
 check(crypto.createHash('sha256').update(b).digest('hex')===m.prefix,'Header differs from reviewed revision')
}
function safe(p,dir=false){
 check(typeof p==='string'&&path.isAbsolute(p)&&!/^[/\\]{2}/.test(p)&&!p.includes('\0')&&!p.split(/[\\/]/).some(v=>v==='..'||v==='.')&&path.resolve(p)===p,'Use a canonical absolute local path')
 if(process.platform==='win32')check(/^[A-Za-z]:\\/.test(p)&&!p.slice(3).includes(':')&&!/[ .](\\|$)/.test(p),'Local drive paths only')
 for(let f=p;;f=path.dirname(f)){
  const s=fs.lstatSync(f)
  check(!s.isSymbolicLink()&&(f!==p||dir?s.isDirectory():s.isFile()&&s.nlink===1),'Links and special files are blocked')
  if(path.dirname(f)===f)break
 }
 check(fs.realpathSync.native(p)===p,'Path resolution changed')
 return p
}
function local(p){
 check(/\.gguf$/i.test(p),'Unsupported file type')
 const size=fs.statSync(safe(p)).size,m=catalog.find(x=>x.size===size)
 check(m,'Unverified size or unsupported split. Choose a catalogue file.')
 const fd=fs.openSync(p,'r')
 try{
  const read=(i,n)=>{let b=Buffer.alloc(n);check(fs.readSync(fd,b,0,n,i)===n,'Truncated header');return b}
  header(m,read(0,65536),read(m.quant,25));return m
 }finally{fs.closeSync(fd)}
}
async function verify(p,m,signal,progress=()=>{}){
 const h=crypto.createHash('sha256');let n=0
 for await(const b of fs.createReadStream(safe(p),{signal,highWaterMark:MiB})){n+=b.length;check(n<=m.size,'Oversize');h.update(b);progress(n)}
 check(n===m.size&&h.digest('hex')===m.sha,'SHA-256 mismatch. File not registered.')
}
function budget(m,free,disk,bytes,reserve){
 check(free>=m.ram+reserve,'Insufficient available RAM including reserve')
 check(disk>=bytes+512*MiB,'Insufficient storage including 512 MiB margin')
}
function allowed(u){
 const x=new URL(u)
 check(x.protocol==='https:'&&!x.port&&!x.username&&!x.password&&['huggingface.co','cdn-lfs.huggingface.co','cdn-lfs.hf.co','cdn-lfs-us-1.hf.co','cas-bridge.xethub.hf.co','us.aws.cdn.hf.co'].includes(x.hostname),'Untrusted redirect')
 return x
}
async function get(url,signal,range){
 for(let i=0;i<5;i++){
  const r=await fetch(allowed(url),{redirect:'manual',signal,headers:{'accept-encoding':'identity',...(range?{Range:'bytes='+range.start+'-'+range.end}:{})}})
  if([301,302,303,307,308].includes(r.status)){await r.body?.cancel();url=new URL(r.headers.get('location'),url);continue}
  if(range?r.status!==206||r.headers.get('content-range')!=='bytes '+range.start+'-'+range.end+'/'+range.size:r.status!==200){
   await r.body?.cancel();throw Error('Missing metadata or unsafe range response '+r.status)
  }
  return r
 }
 throw Error('Redirect limit')
}
async function bounded(r,max){
 let n=0;const chunks=[]
 for await(const b of r.body){n+=b.length;check(n<=max,'Metadata too large');chunks.push(b)}
 return Buffer.concat(chunks)
}
const url=m=>'https://huggingface.co/'+m.repo+'/resolve/'+m.rev+'/'+m.file
async function remote(m,signal){
 const s=AbortSignal.any([signal,AbortSignal.timeout(60000)])
 const h=JSON.parse(await bounded(await get('https://huggingface.co/api/models/'+m.repo+'/revision/'+m.rev+'?blobs=true',s),MiB))
 const f=h.siblings.find(x=>x.rfilename===m.file)
 check(h.id===m.repo&&h.sha===m.rev&&h.cardData?.license==='apache-2.0'&&h.gguf?.architecture===m.arch&&f?.size===m.size&&f.lfs?.sha256===m.sha,'Repository, card, licence or digest changed')
 const range=async(start,end)=>bounded(await get(url(m)+'?download=true&check='+start,s,{start,end,size:m.size}),end-start+1)
 const b=await range(0,65535)
 header(m,b,m.quant<65500?b.subarray(m.quant,m.quant+25):await range(m.quant,m.quant+24))
}
async function transfer(m,root,signal,progress,request=get){
 const target=path.join(safe(root,true),m.file),part=target+'.part',receipt=part+'.origin'
 if(fs.existsSync(receipt)){
  check(fs.statSync(safe(receipt)).size<=128&&fs.readFileSync(receipt,'utf8')===m.sha,'Partial file belongs to another revision')
 }else{
  check(!fs.existsSync(part),'Unrecognized partial file. Choose a clean storage root.')
  fs.writeFileSync(receipt,m.sha,{flag:'wx',mode:0o600})
 }
 check(!fs.existsSync(target),'Destination exists. Import it instead.')
 let n=fs.existsSync(part)?fs.statSync(safe(part)).size:0
 check(n<=m.size,'Oversize partial file')
 progress(n)
 if(n<m.size){
  const fd=fs.openSync(part,fs.existsSync(part)?'r+':'wx',0o600)
  try{
   while(n<m.size){
    const end=Math.min(n+32*MiB,m.size)-1
    const r=await request(url(m)+'?download=true&part='+n,AbortSignal.any([signal,AbortSignal.timeout(180000)]),{start:n,end,size:m.size})
    for await(const b of r.body){
     signal.throwIfAborted();check(n+b.length<=end+1,'Oversize response')
     check(fs.writeSync(fd,b,0,b.length,n)===b.length,'Short disk write');n+=b.length;progress(n)
    }
    check(n===end+1,'Interrupted. Resume to continue.')
   }
  }finally{fs.closeSync(fd)}
 }
 try{await verify(part,m,signal)}catch(e){
  if(!signal.aborted&&/SHA-256/.test(e.message))fs.renameSync(safe(part),part+'.rejected-'+crypto.randomUUID())
  throw e
 }
 signal.throwIfAborted();fs.linkSync(safe(part),target);fs.unlinkSync(part);fs.unlinkSync(safe(receipt))
 return target
}
module.exports={get,bounded,url,MiB,catalog,check,header,safe,local,verify,budget,allowed,remote,transfer}
